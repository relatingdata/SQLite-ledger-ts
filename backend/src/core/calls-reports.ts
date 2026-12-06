// The core's frontend API: the Trial Balance, Profit and Loss and Balance
// Sheet in the shape the report screens read (frontend/src/lib/api.ts):
// each statement's lines and its accounts as a tree, the totals rolled up.
// Docs: docs/pm-core-middleware.md, "The frontend API".

import type { Instance } from './core.js';
import type { Node } from './store.js';
import * as reports from './reports.js';
import * as currency from './currency.js';
import { encodeList } from './calls-session.js';
import * as ops from './ops.js';
import { type CoreCall, type Args, inst, instance } from './context.js';

interface TreeNode {
  node: Node;
  own: number;
  children: TreeNode[];
}

const total = (t: TreeNode): number => t.own + t.children.reduce((s, c) => s + total(c), 0);

/** The accounts carrying the balances, as a tree under their type. */
function tree(i: Instance, balances: reports.MoneyBalance[], type: string, keep: (n: Node) => boolean = () => true): TreeNode[] {
  const byId = new Map<number, TreeNode>();
  const roots: TreeNode[] = [];
  const nodeFor = (n: Node): TreeNode | undefined => {
    const found = byId.get(n.id);
    if (found) return found;
    const parent = n.parent === null ? undefined : i.store.get(n.parent);
    const made: TreeNode = { node: n, own: 0, children: [] };
    byId.set(n.id, made);
    const parentType = parent && (i.core.related(parent.id, 'Instance Of')?.name ?? parent.name);
    if (!parent || parentType === type || parent.id === i.accountsRoot().id) roots.push(made);
    else nodeFor(parent)!.children.push(made);
    return made;
  };
  for (const b of balances.filter((x) => x.type === type && keep(x.node))) {
    const own = i.core.related(b.node.id, 'Instance Of')?.name ?? b.node.name;
    if (own === type) continue;
    nodeFor(b.node)!.own += b.amount;
  }
  return roots;
}

/** A statement's lines: each account with a balance, as the type reads it
 * (credit-normal types the other way round). */
function lines(t: TreeNode[]): string {
  const out: string[] = [];
  const walk = (n: TreeNode) => {
    if (n.own !== 0) out.push(encodeList([n.node.name, '', String(n.own > 0 ? n.own : 0), String(n.own < 0 ? -n.own : 0), 'false']));
    n.children.forEach(walk);
  };
  t.forEach(walk);
  return encodeList(out);
}

function encodeTree(t: TreeNode[]): string {
  return encodeList(
    t.map((n) => {
      const sum = total(n);
      return encodeList([n.node.name, '', String(n.children.length === 0), String(sum > 0 ? sum : 0), String(sum < 0 ? -sum : 0), 'false', encodeTree(n.children)]);
    })
  );
}

const sum = (t: TreeNode[]) => t.reduce((s, n) => s + total(n), 0);
const optional = (text: string) => text || undefined;

/** Under Cost of Goods Sold (or the account itself). */
function isCogs(i: Instance, n: Node): boolean {
  for (let at: Node | undefined = n; at; at = at.parent === null ? undefined : i.store.get(at.parent)) {
    if ((i.core.related(at.id, 'Instance Of')?.name ?? at.name) === 'Cost of Goods Sold') return true;
  }
  return false;
}

function profitAndLoss(a: Args, i: Instance): string {
  const balances = reports.moneyBalances(i, { from: optional(a.fromDate), to: optional(a.toDate) }, i.entriesMarked('Closing'));
  const income = tree(i, balances, 'Income');
  const expenses = tree(i, balances, 'Expense');
  const cogs = tree(i, balances, 'Expense', (n) => isCogs(i, n));
  const operating = tree(i, balances, 'Expense', (n) => !isCogs(i, n));
  const totalIncome = -sum(income);
  const totalExpenses = sum(expenses);
  return encodeList([lines(income), lines(expenses), lines(cogs), lines(operating), encodeTree(income), encodeTree(cogs), encodeTree(operating), String(totalIncome), String(totalExpenses), String(totalIncome - sum(cogs)), String(totalIncome - totalExpenses)]);
}

const PERIOD_MONTHS: Record<string, number> = { annual: 12, biannual: 6, quarterly: 3, monthly: 1 };

/** The business's reporting periods from its financial-year start, at its
 * reporting frequency, through the one in progress on the date. */
function reportingPeriods(i: Instance, asOf?: string): { label: string; start: string; end: string }[] {
  const start = i.core.value(i.business.id, 'Financial Year Start');
  const frequency = i.core.value(i.business.id, 'Reporting Frequency') ?? 'annual';
  const months = PERIOD_MONTHS[frequency];
  if (!start || !months) return [];
  const fyStart = new Date(`${start}T00:00:00Z`);
  const limit = new Date(`${asOf ?? new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  const fyLabel = (at: Date) => {
    const before = at.getUTCMonth() < fyStart.getUTCMonth() || (at.getUTCMonth() === fyStart.getUTCMonth() && at.getUTCDate() < fyStart.getUTCDate());
    const year = at.getUTCFullYear() - (before ? 1 : 0);
    return fyStart.getUTCMonth() === 0 ? String(year) : `${year}-${String((year + 1) % 100).padStart(2, '0')}`;
  };
  const out: { label: string; start: string; end: string }[] = [];
  let cursor = fyStart;
  let n = 1;
  for (let guard = 0; guard < 1000; guard += 1) {
    const next = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + months, cursor.getUTCDate()));
    const end = new Date(next.getTime() - 86400000);
    const fy = fyLabel(cursor);
    const label =
      frequency === 'annual' ? fy : frequency === 'biannual' ? `H${n} ${fy}` : frequency === 'quarterly' ? `Q${n} ${fy}` : `${end.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })} ${end.getUTCFullYear()}`;
    out.push({ label, start: cursor.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) });
    if (end >= limit) break;
    cursor = next;
    n = n >= 12 / months ? 1 : n + 1;
  }
  return out;
}

const closeParams = ['businessName', 'ledger', 'asOfDate', 'retainedEarningsAccount', 'hierarchyPath'];

export const REPORT_CALLS: Record<string, CoreCall> = {
  // --- the year end ---------------------------------------------------------------
  getReportingPeriods: {
    params: ['businessName', 'asOfDate'],
    run: (a, s) => ({ header: ['label', 'startDate', 'endDate'], rows: reportingPeriods(inst(a, s), optional(a.asOfDate)).map((p) => [p.label, p.start, p.end]) }),
  },
  previewCloseBooks: {
    params: closeParams,
    run: (a, s) => {
      const i = inst(a, s);
      const { lines: closing, net } = ops.closingLines(i, a.asOfDate, a.retainedEarningsAccount);
      return { row: [encodeList(closing.map((l) => encodeList([i.store.get(l.account).name, '', String(l.amount)]))), -net, closing.length - 1, '', ''] };
    },
  },
  // The close posted as a closing entry, which the Profit and Loss leaves out.
  closeBooks: {
    params: closeParams,
    run: (a, s) => {
      const i = inst(a, s);
      const { lines: closing, net } = ops.closingLines(i, a.asOfDate, a.retainedEarningsAccount);
      const entry = ops.closeBooks(i, a.asOfDate, a.retainedEarningsAccount);
      return { row: [entry.name, -net, closing.length - 1, '', ''] };
    },
  },
  createLedger: {
    params: ['businessName', 'ledger'],
    run: (a, s) => {
      ops.createLedger(instance(s.user, a.businessName, 'Actual'), a.ledger);
      return { row: [a.ledger] };
    },
  },
  resolveRolloverLines: {
    params: ['businessName', 'oldLedger', 'newLedger', 'asOfDate'],
    run: (a, s) => {
      const p = ops.previewRollover(instance(s.user, a.businessName, a.oldLedger), a.newLedger, a.asOfDate);
      return { row: [p.reference, encodeList(p.lines.map((l) => encodeList([l.account, String(l.amount)]))), p.lines.length] };
    },
  },
  // The balances carried into the new ledger as its opening entry.
  rolloverToNewPeriod: {
    params: ['businessName', 'oldLedger', 'newLedger', 'asOfDate'],
    run: (a, s) => {
      const entry = ops.rollover(instance(s.user, a.businessName, a.oldLedger), a.newLedger, a.asOfDate);
      return { row: [entry.name] };
    },
  },

  getTrialBalance: {
    params: ['businessName', 'ledger', 'asOfDate'],
    run: (a, s) => {
      const i = inst(a, s);
      const home = currency.homeCurrency(i);
      const groups = [{ code: home, unit: '' }, ...currency.currencies(i).map((c) => ({ code: c, unit: c }))];
      const rows: string[] = [];
      const byCurrency: string[] = [];
      let debit = 0;
      let credit = 0;
      for (const g of groups) {
        const t = reports.trialBalance(i, optional(a.asOfDate), g.unit ? g.code : undefined);
        for (const r of t.rows) rows.push(encodeList(['', r.account, '', String(r.balance_minor > 0 ? r.balance_minor : 0), String(r.balance_minor < 0 ? -r.balance_minor : 0), g.unit, 'false']));
        byCurrency.push(encodeList([g.unit, String(t.total_debit_minor), String(t.total_credit_minor), String(t.total_debit_minor === t.total_credit_minor)]));
        if (!g.unit) {
          debit = t.total_debit_minor;
          credit = t.total_credit_minor;
        }
      }
      return { row: [encodeList(rows), debit, credit, encodeList(byCurrency)] };
    },
  },
  getProfitAndLoss: {
    params: ['businessName', 'ledger', 'fromDate', 'toDate', 'group', 'hierarchyPath', 'hierarchyName'],
    run: (a, s) => ({ row: [profitAndLoss(a, inst(a, s))] }),
  },
  getBalanceSheet: {
    params: ['businessName', 'ledger', 'asOfDate', 'currency'],
    run: (a, s) => {
      const i = inst(a, s);
      const balances = reports.moneyBalances(i, { to: optional(a.asOfDate) }, [], a.currency || undefined);
      const b = reports.balanceSheet(i, optional(a.asOfDate), a.currency || undefined);
      const [assets, liabilities, equity] = ['Asset', 'Liability', 'Equity'].map((type) => tree(i, balances, type));
      return {
        row: [lines(assets), lines(liabilities), lines(equity), encodeTree(assets), encodeTree(liabilities), encodeTree(equity), b.total_assets_minor, b.total_liabilities_minor, b.total_equity_minor + b.current_earnings_minor, String(b.balanced), a.currency || currency.homeCurrency(i)],
      };
    },
  },
};
