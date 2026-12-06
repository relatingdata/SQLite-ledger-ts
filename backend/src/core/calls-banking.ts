// The core's frontend API: the business's bank accounts and currencies,
// its cash position and forecast, and bank reconciliation, in the shape
// the screens read (frontend/src/lib/api.ts).
// Docs: docs/pm-core-middleware.md, "The frontend API".

import { splitCsvLine, unescapeAscii } from '../../../shared-fixtures/csv.js';
import { Refused, today, type Instance } from './core.js';
import type { Node } from './store.js';
import * as currency from './currency.js';
import * as reconcile from './reconcile.js';
import * as invoices from './invoices.js';
import * as ops from './ops.js';
import * as recurring from './recurring.js';
import { encodeList } from './calls-session.js';
import { dueDate, outstandingOn } from './calls-invoices.js';
import { type CoreCall, inst, instance } from './context.js';

const SCOPE = 'Bank Scope';
const OVERDRAFT = 'Overdraft Limit';

/** The accounts registered as bank accounts: each with a scope. */
function registered(i: Instance): Node[] {
  const out: Node[] = [];
  const walk = (n: Node) => {
    for (const c of i.core.things(n.id, 'Account')) {
      if (i.core.value(c.id, SCOPE)) out.push(c);
      walk(c);
    }
  };
  walk(i.accountsRoot());
  return out;
}

const currencyOf = (i: Instance, account: Node) => i.unitOf(account.id) || currency.homeCurrency(i);

/** The registered accounts' balances and overdraft limits by currency. */
function cashPosition(i: Instance): { currency: string; balance: number; overdraft: number | undefined }[] {
  const by = new Map<string, { balance: number; overdraft: number | undefined }>();
  for (const a of registered(i)) {
    const code = currencyOf(i, a);
    const t = by.get(code) ?? { balance: 0, overdraft: undefined };
    t.balance += i.balance(a.id);
    const limit = i.core.number(a.id, OVERDRAFT);
    if (limit !== undefined) t.overdraft = (t.overdraft ?? 0) + limit;
    by.set(code, t);
  }
  return [...by.entries()].map(([code, t]) => ({ currency: code, ...t }));
}

function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** A business by the name a call gives, read by the session's user. */
const businessNamed = (name: string, s: Parameters<CoreCall['run']>[1]) => instance(s.user, name || s.business, 'Actual');

export const BANK_CALLS: Record<string, CoreCall> = {
  // --- bank accounts --------------------------------------------------------------
  getBankAccounts: {
    params: ['businessName', 'ledger'],
    run: (a, s) => {
      const i = inst(a, s);
      return {
        header: ['name', 'accountnumber', 'balance_minor', 'currency', 'overdraft_limit_minor', 'scope'],
        rows: registered(i).map((acc) => [acc.name, i.core.value(acc.id, 'Account Number') ?? '', i.balance(acc.id), currencyOf(i, acc), i.core.value(acc.id, OVERDRAFT) ?? '', i.core.value(acc.id, SCOPE) ?? '']),
      };
    },
  },
  // An account of the chart registered as a bank account of the business or of a group of it, with its overdraft limit.
  registerBankAccount: {
    params: ['accountName', 'businessName', 'scopeName', 'overdraftLimitMinor'],
    run: (a, s) => {
      const i = inst(a, s);
      if (a.overdraftLimitMinor && !(Number(a.overdraftLimitMinor) >= 0)) throw new Refused('An overdraft limit cannot be negative.');
      i.store.tx(() => {
        const account = i.accountNamed(a.accountName);
        i.core.relate(account.id, SCOPE, a.scopeName, i.id);
        i.core.relate(account.id, OVERDRAFT, a.overdraftLimitMinor || null, i.id);
      });
    },
  },
  unregisterBankAccount: {
    params: ['accountName'],
    run: (a, s) => {
      const i = inst({}, s);
      i.store.tx(() => {
        const account = i.accountNamed(a.accountName);
        i.core.relate(account.id, SCOPE, null, i.id);
        i.core.relate(account.id, OVERDRAFT, null, i.id);
      });
    },
  },
  // A bank account a business banks with (Bank Accounts), with its routing detail and number.
  nominateBankAccount: {
    params: ['businessName', 'bankAccountName', 'routingDetail', 'accountNumber'],
    run: (a, s) => ({ row: [ops.nominateBankAccount(businessNamed(a.businessName, s), a.bankAccountName, a.routingDetail, a.accountNumber).id] }),
  },
  // Cash at Bank, an account for each nominated bank account and currency chosen.
  buildBankCurrencyStructure: {
    params: ['businessName', 'headerName', 'leafKind', 'selections', 'homeCurrency'],
    run: (a, s) => {
      const i = businessNamed(a.businessName, s);
      const picks = splitRecords(a.selections);
      i.store.tx(() => {
        for (const [bank, code] of picks) ops.buildBankCurrencyStructure(i, bank, code);
      });
    },
  },
  // A bank account opened under Cash at Bank in a currency, with its routing detail and number.
  addBankAccount: {
    params: ['businessName', 'bankName', 'currency', 'routingDetail', 'accountNumber'],
    run: (a, s) => {
      const i = inst(a, s);
      const account = i.store.tx(() => {
        const made = currency.addBankAccount(i, a.bankName, a.currency || undefined);
        i.core.relate(made.id, 'Routing Detail', a.routingDetail || null, i.id);
        i.core.relate(made.id, 'Account Number', a.accountNumber || null, i.id);
        return made;
      });
      return { row: [account.name] };
    },
  },

  // --- currencies -------------------------------------------------------------------
  addBusinessCurrency: { params: ['businessName', 'currency'], run: (a, s) => ({ row: [currency.addCurrency(inst(a, s), a.currency)] }) },
  setContactCurrency: { params: ['businessName', 'contactName', 'currency'], run: (a, s) => currency.setContactCurrency(inst(a, s), a.contactName, a.currency || undefined) },
  setCurrencyExchangeRate: {
    params: ['businessName', 'fromCurrency', 'toCurrency', 'buyRate', 'sellRate'],
    run: (a, s) => currency.setExchangeRate(inst(a, s), a.fromCurrency, a.toCurrency, a.buyRate ? Number(a.buyRate) : undefined, a.sellRate ? Number(a.sellRate) : undefined),
  },
  buyCurrency: {
    params: ['businessName', 'ledger', 'currency', 'quantityMinor', 'totalMinor', 'transdate'],
    run: (a, s) => ({ row: [currency.buyCurrency(inst(a, s), a.currency.trim().toUpperCase(), Number(a.quantityMinor), Number(a.totalMinor), a.transdate || undefined).name] }),
  },
  sellCurrency: {
    params: ['businessName', 'ledger', 'currency', 'quantityMinor', 'totalMinor', 'transdate'],
    run: (a, s) => {
      const r = currency.sellCurrency(inst(a, s), a.currency.trim().toUpperCase(), Number(a.quantityMinor), Number(a.totalMinor), a.transdate || undefined);
      return { row: [r.entry.name, r.costMinor, r.gainMinor] };
    },
  },
  // What the year-end translation would post; the home clearing balance it moves is among the postings.
  previewTranslation: {
    params: ['businessName', 'ledger', 'asOfDate'],
    run: (a, s) => {
      const i = inst(a, s);
      const p = i.store.tx(() => currency.previewTranslation(i, a.asOfDate || today()));
      const moved = p.postings.find((x) => x.account.name === 'FX Conversion Clearing');
      return {
        row: [
          encodeList(p.postings.map((x) => encodeList([x.account.name, String(x.amount)]))),
          encodeList(p.lines.map((l) => encodeList([l.currency, String(l.net_assets_minor), String(l.rate), String(l.translated_minor), String(l.posted_minor)]))),
          moved ? moved.amount : 0,
        ],
      };
    },
  },
  translateToReportingCurrency: {
    params: ['businessName', 'ledger', 'asOfDate'],
    run: (a, s) => ({ row: [currency.translate(inst(a, s), a.asOfDate || today())?.name ?? ''] }),
  },
  // The further currencies a location trades in (its tills' currencies follow them).
  getLocationCurrencies: {
    params: ['locationName'],
    run: (a, s) => {
      const i = inst({}, s);
      return { row: [encodeList(locationCurrencies(i, i.location(a.locationName)))] };
    },
  },
  nominateLocationCurrency: {
    params: ['locationName', 'currencyCode'],
    run: (a, s) => {
      const i = inst({}, s);
      const code = a.currencyCode.trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(code)) throw new Refused(`"${a.currencyCode}" is not a currency code (three letters, such as USD).`);
      i.store.tx(() => {
        const location = i.location(a.locationName);
        const held = locationCurrencies(i, location);
        if (held.includes(code) || code === currency.homeCurrency(i)) return;
        if (!currency.currencies(i).includes(code)) currency.addCurrency(i, code);
        i.core.relate(location.id, 'Currencies', [...held, code].join(' '), i.id);
      });
    },
  },

  // --- cash -------------------------------------------------------------------------
  getCashPosition: {
    params: ['businessName', 'ledger'],
    run: (a, s) => ({
      header: ['currency', 'total_balance_minor', 'total_overdraft_limit_minor', 'headroom_minor'],
      rows: cashPosition(inst(a, s)).map((p) => [p.currency, p.balance, p.overdraft ?? '', p.overdraft === undefined ? '' : p.balance + p.overdraft]),
    }),
  },
  // Home-currency cash projected forward: what customers owe coming in and
  // what is owed to providers going out, each on its due date.
  getCashFlowForecast: {
    params: ['businessName', 'ledger', 'asOfDate', 'horizonDays'],
    run: (a, s) => {
      const i = inst(a, s);
      const asOf = a.asOfDate || today();
      const end = addDays(asOf, Number(a.horizonDays) || 90);
      const home = cashPosition(i).find((p) => p.currency === currency.homeCurrency(i));
      const start = home?.balance ?? 0;
      const lines: { date: string; description: string; amount: number; source: string }[] = [];
      for (const type of ['AR', 'AP'] as const) {
        for (const inv of invoices.invoices(i, type, 'all').filter((x) => x.status === 'posted')) {
          const owed = outstandingOn(i, inv, asOf);
          if (owed <= 0) continue;
          const due = dueDate(i, inv);
          const date = due < asOf ? asOf : due;
          if (date > end) continue;
          lines.push({ date, description: `${inv.reference} — ${inv.counterparty}`, amount: type === 'AR' ? owed : -owed, source: type });
        }
      }
      // Recurring entries' future occurrences, for what they move in the registered accounts.
      const banks = new Set(registered(i).filter((acc) => currencyOf(i, acc) === currency.homeCurrency(i)).map((acc) => acc.id));
      for (const r of recurring.recurringJournals(i)) {
        const moved = r.lines.filter((l) => banks.has(i.accountNamed(l.account).id)).reduce((t, l) => t + l.amount, 0);
        if (moved === 0) continue;
        for (const date of recurring.occurrencesBetween(r, addDays(asOf, 1), end)) lines.push({ date, description: r.description || r.reference, amount: moved, source: 'recurring' });
      }
      lines.sort((x, y) => x.date.localeCompare(y.date));
      let running = start;
      let lowest = start;
      let lowestDate = asOf;
      let shortfall: { date: string; amount: number } | undefined;
      const floor = -(home?.overdraft ?? 0);
      for (const l of lines) {
        running += l.amount;
        if (running < lowest) {
          lowest = running;
          lowestDate = l.date;
        }
        if (!shortfall && running < floor) shortfall = { date: l.date, amount: floor - running };
      }
      return {
        row: [asOf, end, start, home?.overdraft ?? '', encodeList(lines.map((l) => encodeList([l.date, l.description, String(l.amount), l.source]))), running, lowest, lowestDate, shortfall?.date ?? '', shortfall?.amount ?? ''],
      };
    },
  },

  // --- reconciliation ---------------------------------------------------------------
  previewReconciliation: {
    params: ['businessName', 'ledger', 'account', 'statementDate', 'statementBalanceMinor'],
    run: (a, s) => {
      const i = inst(a, s);
      const p = i.store.tx(() => reconcile.previewReconciliation(i, a.account, a.statementDate, Number(a.statementBalanceMinor || 0)));
      const ledgerLines = (ls: typeof p.unpresented) => encodeList(ls.map((l) => encodeList([l.date, l.reference, l.description, String(l.amount), String(l.ageDays)])));
      return {
        row: [
          encodeList(p.bankItems.map((b) => encodeList([b.date, b.reference, b.description, String(b.amount), b.account]))),
          encodeList(p.postings.map((x) => encodeList([x.account, String(x.amount)]))),
          ledgerLines(p.unpresented),
          ledgerLines(p.uncredited),
          p.matched,
          p.ledgerBalance,
          p.statementBalance,
          p.difference,
        ],
      };
    },
  },
  postBankItems: {
    params: ['businessName', 'ledger', 'account', 'statementDate'],
    run: (a, s) => {
      const r = reconcile.postBankItems(inst(a, s), a.account, a.statementDate);
      return { row: [r.reference ?? '', r.posted] };
    },
  },
  closeReconciliation: {
    params: ['businessName', 'ledger', 'account', 'statementDate', 'statementBalanceMinor'],
    run: (a, s) => {
      const p = reconcile.closeReconciliation(inst(a, s), a.account, a.statementDate, Number(a.statementBalanceMinor));
      return { row: [p.ledgerBalance, p.unpresented.length, p.uncredited.length] };
    },
  },
};

/** A location's further currencies. */
function locationCurrencies(i: Instance, location: Node): string[] {
  return (i.core.value(location.id, 'Currencies') ?? '').split(/\s+/).filter(Boolean);
}

/** Records sent as one field (encodeRecordList): each record's fields. */
function splitRecords(field: string): string[][] {
  return decodeList(field).map(decodeList);
}

function decodeList(field: string): string[] {
  return field ? splitCsvLine(field).map(unescapeAscii) : [];
}
