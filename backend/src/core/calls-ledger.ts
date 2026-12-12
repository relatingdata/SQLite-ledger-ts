// The core's frontend API: the ledger's accounts, journal entries staged
// and posted by hand, the batches awaiting approval, and the period lock.
// The replies are in the shape the frontend's API module reads
// (frontend/src/lib/api.ts). Docs: docs/pm-core-middleware.md, "The
// frontend API".

import { NotFound, Refused } from './core.js';
import type { Node } from './store.js';
import { encodeList } from './calls-session.js';
import * as ops from './ops.js';
import * as staging from './staging.js';
import * as currency from './currency.js';
import * as recurring from './recurring.js';
import { accounts, openAccount, renameAccount, closeAccount } from './accounts.js';
import { type CoreCall, type Args, inst } from './context.js';
import type { Instance } from './core.js';

const STAGED_HEADER = ['reference', 'transdate', 'description', 'lines', 'debit_minor', 'credit_minor', 'balanced'];

function stagedRows(i: Instance, keep: (e: staging.CoreStagedEntry) => boolean) {
  return {
    header: STAGED_HEADER,
    rows: staging.stagedEntries(i).filter(keep).map((e) => [e.reference, e.date, e.description, e.lines.length, e.debit, e.credit, String(e.balanced)]),
  };
}

/** A staged entry's lines, their accounts found by name. */
const stagedLines = (i: Instance, e: staging.CoreStagedEntry) => e.lines.map((l) => ({ account: i.accountNamed(l.account).id, amount: l.amount }));

/** Whether an account is a provider's own. */
function isProvider(i: Instance, name: string): boolean {
  const contact = i.existing('Contacts', name);
  const type = contact && i.core.related(contact.id, 'Contact Type');
  return !!type && (i.core.related(type.id, 'Instance Of')?.name ?? type.name) === 'Provider';
}

/** The ledger's posted entries, newest first. */
function entries(i: Instance): Node[] {
  const root = i.store.child(i.ledger.id, 'Entries');
  const date = (n: Node) => i.store.entryDate(n.id) ?? '';
  return (root ? i.core.things(root.id, 'Entry') : []).sort((a, b) => date(b).localeCompare(date(a)) || b.id - a.id);
}

/** An entry as the journal lists it: id, date, reference, description,
 * business, ledger, recurrence, posted by, debits, credits, currency. */
function summary(i: Instance, entry: Node): (string | number)[] {
  const lines = i.store.entryLines(entry.id);
  const debit = lines.filter((l) => l.amount > 0).reduce((t, l) => t + l.amount, 0);
  const credit = -lines.filter((l) => l.amount < 0).reduce((t, l) => t + l.amount, 0);
  return [entry.id, i.store.entryDate(entry.id) ?? '', entry.name, i.core.value(entry.id, 'Description') ?? '', i.business.name, i.ledger.name, recurring.templateOf(i, entry)?.recurrence ?? 'once', '', debit, credit, ''];
}

function entryById(i: Instance, id: string): Node {
  const entry = entries(i).find((e) => String(e.id) === id);
  if (!entry) throw new NotFound(`No entry ${id} in this ledger.`);
  return entry;
}

const ledgerParams = (...rest: string[]) => ['businessName', 'ledger', ...rest];
const amount = (a: Args, field: string) => {
  const n = Number(a[field]);
  if (!Number.isFinite(n)) throw new Refused(`${field} must be a number.`);
  return n;
};

export const LEDGER_CALLS: Record<string, CoreCall> = {
  getAccounts: {
    params: ledgerParams(),
    run: (a, s) => ({
      header: ['name', 'type', 'parent', 'header', 'postable', 'unit', 'balance_minor'],
      rows: accounts(inst(a, s)).map((x) => [x.name, x.type, x.parent, String(x.header), String(x.postable), x.unit, x.balance]),
    }),
  },
  openAccount: { params: ledgerParams('name', 'parent'), run: (a, s) => void openAccount(inst(a, s), a.name, a.parent) },
  renameAccount: { params: ledgerParams('oldName', 'newName'), run: (a, s) => renameAccount(inst(a, s), a.oldName, a.newName) },
  closeAccount: { params: ledgerParams('name'), run: (a, s) => closeAccount(inst(a, s), a.name) },
  // A line of a journal entry typed by hand, staged until the entry is
  // posted; the line's account id is not needed (accounts are named).
  stageLine: {
    params: ['reference', 'businessName', 'ledger', 'description', 'transdate', 'account', 'accountId', 'amountMinor', 'memo'],
    run: (a, s) => staging.stageLine(inst(a, s), a.reference, { account: a.account, amount: amount(a, 'amountMinor'), memo: a.memo }, { date: a.transdate || undefined, description: a.description || undefined }),
  },
  // A staged entry posted, buying first, at the approved cost, whatever
  // foreign currency it pays out that is not held.
  postJournalEntry: {
    params: ['reference', 'businessName', 'ledger', 'approvedFxCostMinor'],
    run: (a, s) => {
      const i = inst(a, s);
      i.store.tx(() => {
        const staged = staging.stagedEntries(i).find((e) => e.reference === a.reference);
        if (staged) currency.coverShortfalls(i, stagedLines(i, staged), a.approvedFxCostMinor ? Number(a.approvedFxCostMinor) : undefined, a.reference, staged.date || undefined);
        staging.postStaged(i, a.reference);
      });
    },
  },
  // The staged entries that pay out more of a foreign currency than is
  // held: each currency short, what is held, the shortfall, the sell rate
  // and its cost.
  stagedShortfalls: {
    params: ledgerParams(),
    run: (a, s) => {
      const i = inst(a, s);
      return {
        header: ['reference', 'currency', 'held', 'short', 'rate', 'cost'],
        rows: staging.stagedEntries(i).flatMap((e) => currency.entryShortfalls(i, stagedLines(i, e)).map((x) => [e.reference, x.currency, x.held, x.short, x.rate ?? '', x.cost])),
      };
    },
  },
  listStagedEntries: { params: ledgerParams(), run: (a, s) => stagedRows(inst(a, s), () => true) },
  listStagedPayments: {
    params: ledgerParams(),
    run: (a, s) => {
      const i = inst(a, s);
      return stagedRows(i, (e) => e.lines.some((l) => l.amount > 0 && isProvider(i, l.account)));
    },
  },
  discardStagedEntry: { params: ['reference', 'businessName', 'ledger'], run: (a, s) => staging.discardStaged(inst(a, s), a.reference) },

  // --- recurring entries -------------------------------------------------------
  listRecurringJournals: {
    params: ledgerParams(),
    run: (a, s) => {
      const i = inst(a, s);
      recurring.postDue(i);
      return {
        header: ['journal_id', 'reference', 'description', 'start_date', 'recurrence', 'occurrences', 'next_date', 'amount_minor'],
        rows: recurring.recurringJournals(i).map((r) => [r.id, r.reference, r.description, r.start, r.recurrence, r.occurrences ?? '', recurring.nextOccurrence(r) ?? '', r.lines.filter((l) => l.amount > 0).reduce((t, l) => t + l.amount, 0)]),
      };
    },
  },
  // Lines are the request's line items: account, amount, memo.
  createRecurringJournal: {
    params: ledgerParams('reference', 'startDate', 'recurrence', 'description', 'occurrences'),
    run: (a, s, _t, lines) =>
      void recurring.createRecurring(inst(a, s), {
        reference: a.reference,
        start: a.startDate,
        recurrence: a.recurrence,
        description: a.description || undefined,
        occurrences: a.occurrences ? Number(a.occurrences) : undefined,
        lines: lines.map(([account, amountMinor, memo]) => ({ account, amount: Number(amountMinor), memo: memo ?? '' })),
      }),
  },

  // --- posted entries ----------------------------------------------------------
  listJournalEntries: {
    params: ledgerParams('limit', 'offset'),
    run: (a, s) => {
      const i = inst(a, s);
      recurring.postDue(i);
      const all = entries(i);
      const offset = Number(a.offset) || 0;
      const page = all.slice(offset, offset + (Number(a.limit) || 100));
      const header = ['journal_id', 'occurrence_date', 'reference', 'description', 'business', 'ledger', 'recurrence', 'posted_by', 'total_debit_minor', 'total_credit_minor', 'currency', 'totalCount'];
      return { header, rows: page.length > 0 ? page.map((e) => [...summary(i, e), all.length]) : [['', '', '', '', '', '', '', '', '', '', '', 0]] };
    },
  },
  getJournalEntry: {
    params: ledgerParams('journalId', 'occurrenceDate'),
    run: (a, s) => {
      const i = inst(a, s);
      const entry = entryById(i, a.journalId);
      const lines = i.store.entryLines(entry.id).map((l) => encodeList([i.store.get(l.account).name, '', String(l.amount), '']));
      return { row: [...summary(i, entry), encodeList(lines)] };
    },
  },
  // A posted entry reversed by its reference (for the step runner).
  reverseEntrySimple: {
    params: ledgerParams('reference', 'reversalDate'),
    run: (a, s) => void ops.reverseEntry(inst(a, s), a.reference, a.reversalDate || undefined),
  },
  reverseJournalEntry: {
    params: ledgerParams('journalId', 'occurrenceDate', 'reversalDate'),
    run: (a, s) => {
      const i = inst(a, s);
      void ops.reverseEntry(i, entryById(i, a.journalId).name, a.reversalDate || undefined);
    },
  },

  // --- the period lock -------------------------------------------------------------
  getPeriodStatus: {
    params: ledgerParams(),
    run: (a, s) => {
      const i = inst(a, s);
      return { row: [i.core.value(i.ledger.id, 'Locked Through') ?? '', '', ''] };
    },
  },
  closePeriod: { params: ledgerParams('throughDate'), run: (a, s) => ops.lockLedger(inst(a, s), a.throughDate) },
  reopenPeriod: { params: ledgerParams(), run: (a, s) => ops.lockLedger(inst(a, s), null) },
};
