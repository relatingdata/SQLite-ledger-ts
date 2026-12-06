// Bank reconciliation in the core: a bank statement matched against the
// ledger's postings to one bank account, the bank's own items posted, and
// the reconciliation closed. The same rules as the original middleware's
// (docs/pm-reports-reference.md, "Bank reconciliation"), in the core's own
// terms. Docs: docs/pm-core-middleware.md, "Bank reconciliation".
import { Instance, NotFound, Refused } from './core.js';
import type { Node } from './store.js';
import { parseStatement, StatementError, classifyStatementLine, BANK_ITEM_CATEGORY, statementKey, daysBetween, MATCH_WINDOW_DAYS } from '../bank-statement.js';

export interface CoreStatementLine {
  id: number;
  date: string;
  amount: number;
  description: string;
  reference: string;
  /** The entry it is matched to, or undefined. */
  matched: number | undefined;
}

export interface CoreLedgerLine {
  entry: number;
  date: string;
  reference: string;
  description: string;
  amount: number;
}

export interface CoreReconciliation {
  matched: number;
  bankItems: (CoreStatementLine & { account: string })[];
  postings: { account: string; amount: number }[];
  unpresented: (CoreLedgerLine & { ageDays: number })[];
  uncredited: (CoreLedgerLine & { ageDays: number })[];
  ledgerBalance: number;
  statementBalance: number;
  difference: number;
}

/** The node under the business's Bank Statements holding one account's
 * statement lines and reconciliations. */
function statementsOf(inst: Instance, account: string): Node {
  return inst.core.ensure(account, inst.branch('Bank Statements').id, inst.id);
}

/** An account's statement lines, by date. */
export function statementLines(inst: Instance, account: string): CoreStatementLine[] {
  const folder = inst.existingBranch('Bank Statements');
  const node = folder && inst.store.child(folder.id, account);
  if (!node) return [];
  return inst.core
    .things(node.id, 'Statement Line')
    .map((l) => ({
      id: l.id,
      date: inst.core.value(l.id, 'Date') ?? '',
      amount: inst.core.number(l.id, 'Amount') ?? 0,
      description: inst.core.value(l.id, 'Description') ?? '',
      reference: inst.core.value(l.id, 'Reference') ?? '',
      matched: inst.core.related(l.id, 'Matched')?.id,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
}

/** Reads a statement (CSV with a header row) and keeps its lines; a line
 * already imported is not imported again. */
export function importStatement(inst: Instance, account: string, csv: string): { imported: number; skipped: number } {
  inst.store.tx(() => inst.accountNamed(account));
  let rows;
  try {
    rows = parseStatement(csv);
  } catch (err) {
    if (err instanceof StatementError) throw new Refused(err.message);
    throw err;
  }
  return inst.store.tx(() => {
    const node = statementsOf(inst, account);
    const existing = new Set(statementLines(inst, account).map((l) => statementKey({ ...l, amount_minor: l.amount })));
    let imported = 0;
    let skipped = 0;
    for (const row of rows) {
      const key = statementKey(row);
      if (existing.has(key)) { skipped++; continue; }
      existing.add(key);
      const line = inst.core.thing(`Line ${inst.core.things(node.id, 'Statement Line').length + 1}`, node.id, 'Statement Line', inst.id);
      inst.core.relate(line.id, 'Date', row.date, inst.id);
      inst.core.relate(line.id, 'Amount', String(row.amount_minor), inst.id);
      if (row.description) inst.core.relate(line.id, 'Description', row.description, inst.id);
      if (row.reference) inst.core.relate(line.id, 'Reference', row.reference, inst.id);
      imported++;
    }
    return { imported, skipped };
  });
}

/** The ledger's postings to the account on or before a date. */
function ledgerLines(inst: Instance, account: Node, upTo: string): CoreLedgerLine[] {
  return inst.store
    .accountLines([account.id])
    .filter((l) => l.date <= upTo)
    .map((l) => ({ entry: l.entry, date: l.date, reference: inst.store.get(l.entry).name, description: inst.core.value(l.entry, 'Description') ?? '', amount: l.amount }));
}

/** The last closed reconciliation's date, or ''. */
function lockedThrough(inst: Instance, account: string): string {
  const folder = inst.existingBranch('Bank Statements');
  const node = folder && inst.store.child(folder.id, account);
  if (!node) return '';
  return inst.core.things(node.id, 'Reconciliation').map((r) => r.name.slice('Reconciled '.length)).sort().pop() ?? '';
}

/** Matches each unmatched statement line on or before the date to an
 * unmatched posting of the same amount within seven days, preferring one
 * whose reference or description the statement quotes. */
export function autoMatch(inst: Instance, account: string, statementDate: string): number {
  const bank = inst.accountNamed(account);
  const locked = lockedThrough(inst, account);
  const lines = statementLines(inst, account);
  const taken = new Set(lines.map((l) => l.matched).filter((m): m is number => m !== undefined));
  const open = ledgerLines(inst, bank, statementDate);
  let matched = 0;
  inst.store.tx(() => {
    for (const s of lines) {
      if (s.matched !== undefined || s.date > statementDate || s.date <= locked) continue;
      const pick = open
        .filter((l) => !taken.has(l.entry) && l.amount === s.amount && Math.abs(daysBetween(l.date, s.date)) <= MATCH_WINDOW_DAYS)
        .map((l) => ({ l, named: s.reference !== '' && (l.reference.includes(s.reference) || l.description.includes(s.reference)) }))
        .sort((a, b) => Number(b.named) - Number(a.named) || Math.abs(daysBetween(a.l.date, s.date)) - Math.abs(daysBetween(b.l.date, s.date)) || a.l.entry - b.l.entry)[0]?.l;
      if (!pick) continue;
      inst.core.relate(s.id, 'Matched', pick.entry, inst.id);
      taken.add(pick.entry);
      matched++;
    }
  });
  return matched;
}

/** Matches, then works out what is left: the bank's own items, what the
 * books have that the bank does not yet, and the difference. */
export function previewReconciliation(inst: Instance, account: string, statementDate: string, statementBalance: number): CoreReconciliation {
  autoMatch(inst, account, statementDate);
  const bank = inst.accountNamed(account);
  const all = statementLines(inst, account);
  const lines = all.filter((l) => l.date <= statementDate);
  const matchedEntries = new Set(all.map((l) => l.matched).filter((m): m is number => m !== undefined));
  const bankItems = lines.filter((l) => l.matched === undefined).map((l) => ({ ...l, account: classifyStatementLine(l.description, l.amount) }));
  const byAccount = new Map<string, number>();
  for (const b of bankItems) byAccount.set(b.account, (byAccount.get(b.account) ?? 0) + b.amount);
  const itemsTotal = bankItems.reduce((t, b) => t + b.amount, 0);
  const postings = bankItems.length === 0 ? [] : [{ account, amount: itemsTotal }, ...[...byAccount].map(([a, amount]) => ({ account: a, amount: -amount }))].filter((p) => p.amount !== 0);
  const posted = ledgerLines(inst, bank, statementDate);
  const open = posted.filter((l) => !matchedEntries.has(l.entry));
  const aged = (l: CoreLedgerLine) => ({ ...l, ageDays: daysBetween(statementDate, l.date) });
  const ledgerBalance = posted.reduce((t, l) => t + l.amount, 0);
  const outstanding = open.reduce((t, l) => t + l.amount, 0);
  return {
    matched: lines.length - bankItems.length,
    bankItems,
    postings,
    unpresented: open.filter((l) => l.amount < 0).map(aged),
    uncredited: open.filter((l) => l.amount > 0).map(aged),
    ledgerBalance,
    statementBalance,
    difference: statementBalance - (ledgerBalance - outstanding + itemsTotal),
  };
}

/** The account a bank's own item goes to: the chart's, or one made under
 * its category (Bank Charges under Expense, and so on). */
function bankItemAccount(inst: Instance, name: string): Node {
  try {
    return inst.chartAccount(name);
  } catch (err) {
    if (!(err instanceof NotFound)) throw err;
    return inst.core.thing(name, inst.chartAccount(BANK_ITEM_CATEGORY[name]).id, 'Account', inst.id);
  }
}

/** Posts the bank's own items (BANK-<date>-<n>) and matches them to it. */
export function postBankItems(inst: Instance, account: string, statementDate: string): { reference: string | undefined; posted: number } {
  const preview = previewReconciliation(inst, account, statementDate, 0);
  if (preview.bankItems.length === 0) return { reference: undefined, posted: 0 };
  return inst.store.tx(() => {
    let n = 1;
    while (inst.entry(`BANK-${statementDate}-${n}`)) n++;
    const reference = `BANK-${statementDate}-${n}`;
    const lines = preview.postings.map((p) => ({ account: p.account === account ? inst.accountNamed(account).id : bankItemAccount(inst, p.account).id, amount: p.amount }));
    const entry = inst.post(reference, lines, { date: statementDate, relations: { Description: `Bank statement items to ${statementDate}` } });
    for (const b of preview.bankItems) inst.core.relate(b.id, 'Matched', entry.id, inst.id);
    return { reference, posted: preview.bankItems.length };
  });
}

/** Records the reconciliation (`Reconciled <date>`, with its Statement
 * Balance), when nothing is left unposted and it agrees. */
export function closeReconciliation(inst: Instance, account: string, statementDate: string, statementBalance: number): CoreReconciliation {
  const preview = previewReconciliation(inst, account, statementDate, statementBalance);
  if (preview.bankItems.length > 0) throw new Refused(`${preview.bankItems.length} of the bank's own items are not posted yet.`);
  if (preview.difference !== 0) throw new Refused(`The reconciliation is out by ${(preview.difference / 100).toFixed(2)}.`);
  inst.store.tx(() => {
    const closed = inst.core.thing(`Reconciled ${statementDate}`, statementsOf(inst, account).id, 'Reconciliation', inst.id);
    inst.core.relate(closed.id, 'Statement Balance', String(statementBalance), inst.id);
  });
  return preview;
}

/** The accounts a statement can be reconciled against: Cash and Bank and
 * the accounts under Cash at Bank. */
export function reconcilableAccounts(inst: Instance): string[] {
  const names = new Set<string>(['Cash and Bank']);
  return inst.store.tx(() => {
    const cash = inst.core.thing('Cash at Bank', inst.chartAccount('Asset').id, 'Account', inst.id);
    for (const a of inst.core.things(cash.id, 'Account')) names.add(a.name);
    return [...names].sort();
  });
}
