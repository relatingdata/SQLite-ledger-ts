// The core's frontend API: the reports that break the business down along
// two axes at once (frontend/src/lib/matrix-api.ts). An axis is Item,
// Location, Consolidated, or one of the business's hierarchies.
// Docs: docs/pm-core-middleware.md, "The frontend API".

import type { Instance } from './core.js';
import type { Node } from './store.js';
import * as reports from './reports.js';
import { encodeList } from './calls-session.js';
import { encodeProfitAndLoss } from './calls-reports.js';
import { type CoreCall, inst } from './context.js';

/** Where a stock row of an item at a location falls along an axis. */
function stockKey(i: Instance, axis: string, item: Node, location: Node): string {
  if (axis === 'Consolidated') return 'Consolidated';
  if (axis === 'Item') return item.name;
  if (axis === 'Location') return location.name;
  return (i.core.related(item.id, axis) ?? i.core.related(location.id, axis))?.name ?? reports.UNASSIGNED;
}

/** The names of an account and of everything it is under, its chart's names included. */
function lineage(i: Instance, account: Node): Set<string> {
  const names = new Set<string>();
  for (let at: Node | undefined = account; at; at = at.parent === null ? undefined : i.store.get(at.parent)) {
    names.add(at.name);
    const prototype = i.core.related(at.id, 'Instance Of');
    if (prototype) names.add(prototype.name);
  }
  return names;
}

type Measure = { name: string; kind: 'postings'; under: string[]; sign: number } | { name: string; kind: 'onHand' | 'stockValue' } | { name: string; kind: 'onHandAt'; price: 'cost' | 'retail' };

/** A measure as configured: name=postings:±Account|Account, name=onHand,
 * name=stockValue or name=onHandAt:cost|retail. */
function measureOf(text: string): Measure {
  const eq = text.indexOf('=');
  const name = text.slice(0, eq);
  const [kind, ...rest] = text.slice(eq + 1).split(':');
  const arg = rest.join(':');
  if (kind === 'postings') return { name, kind, sign: arg.startsWith('-') ? -1 : 1, under: arg.replace(/^[+-]/, '').split('|').filter((u) => u && !u.startsWith('#')) };
  if (kind === 'onHand' || kind === 'stockValue') return { name, kind };
  return { name, kind: 'onHandAt', price: arg === 'cost' ? 'cost' : 'retail' };
}

interface AxisNode {
  key: string;
  balances: reports.MoneyBalance[];
  children: AxisNode[];
}

function encodeNodes(i: Instance, nodes: AxisNode[]): string {
  return encodeList(nodes.map((n) => encodeList([n.key, encodeProfitAndLoss(i, n.balances), encodeNodes(i, n.children)])));
}

function groupBy(i: Instance, balances: reports.MoneyBalance[], axis: string, only?: string): Map<string, reports.MoneyBalance[]> {
  const groups = new Map<string, reports.MoneyBalance[]>();
  for (const b of balances) {
    const key = reports.axisValue(i, b.node, axis);
    if (only && key !== only) continue;
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }
  return new Map([...groups].sort(([x], [y]) => x.localeCompare(y)));
}

/** A cube takes up to twelve measures, one a field after its fixed ones. */
const MEASURE_PARAMS = Array.from({ length: 12 }, (_, n) => `measure${n + 1}`);

export const MATRIX_CALLS: Record<string, CoreCall> = {
  // Each axis with its values, and the side it groups (item or location).
  getAxisValues: {
    params: ['businessName', 'ledger'],
    run: (a, s) => {
      const i = inst(a, s);
      const names = (branch: string, kind: string) => {
        const root = i.existingBranch(branch);
        return root ? i.core.things(root.id, kind).map((n) => n.name) : [];
      };
      const rows: string[][] = [];
      const add = (axis: string, values: string[], group: string) => (values.length ? values.forEach((v) => rows.push([axis, v, group])) : rows.push([axis, '', group]));
      add('Item', names('Items', 'Item'), 'item');
      add('Location', names('Locations', 'Location'), 'location');
      const hierarchies = i.existingBranch('Hierarchy');
      for (const h of hierarchies ? i.core.things(hierarchies.id, 'Hierarchy') : []) add(h.name, i.core.all(h.id, 'Value').map((v) => v.name), ({ Items: 'item', Locations: 'location' } as Record<string, string>)[i.hierarchyKind(h.name) ?? ''] ?? '');
      return { header: ['axis', 'value', 'group'], rows };
    },
  },
  // The Profit and Loss broken down along an outer axis and, within each of
  // its values, an inner one; either narrowed to one value. Closing entries
  // are left out.
  getProfitAndLossByAxis: {
    params: ['businessName', 'ledger', 'outerAxis', 'innerAxis', 'fromDate', 'toDate', 'outerFilter', 'innerFilter', 'currency'],
    run: (a, s) => {
      const i = inst(a, s);
      const balances = reports.moneyBalances(i, { from: a.fromDate || undefined, to: a.toDate || undefined }, i.entriesMarked('Closing'), a.currency || undefined).filter((b) => b.type === 'Income' || b.type === 'Expense');
      const outer = a.outerAxis || 'Consolidated';
      const inner = a.innerAxis || 'Consolidated';
      const nodes: AxisNode[] = [...groupBy(i, balances, outer, a.outerFilter || undefined)].map(([key, rows]) => ({
        key,
        balances: rows,
        children: inner === 'Consolidated' ? [] : [...groupBy(i, rows, inner, a.innerFilter || undefined)].map(([k, r]) => ({ key: k, balances: r, children: [] })),
      }));
      return { row: [encodeNodes(i, nodes)] };
    },
  },
  // The general report cube: for each row value and column value, a total per measure.
  getCube: {
    params: ['businessName', 'ledger', 'rowAxis', 'colAxis', 'fromDate', 'toDate', 'currency', ...MEASURE_PARAMS],
    run: (a, s) => {
      const i = inst(a, s);
      const measures = MEASURE_PARAMS.map((p) => a[p])
        .filter((m) => m && m.includes('='))
        .map(measureOf);
      const cells = new Map<string, Map<string, number>>();
      const add = (row: string, col: string, measure: string, amount: number) => {
        const key = `${row}\u0000${col}`;
        const cell = cells.get(key) ?? new Map(measures.map((m) => [m.name, 0]));
        cell.set(measure, (cell.get(measure) ?? 0) + amount);
        cells.set(key, cell);
      };
      const postings = measures.filter((m): m is Extract<Measure, { kind: 'postings' }> => m.kind === 'postings');
      if (postings.length) {
        for (const b of reports.moneyBalances(i, { from: a.fromDate || undefined, to: a.toDate || undefined }, i.entriesMarked('Closing'), a.currency || undefined)) {
          const names = lineage(i, b.node);
          for (const m of postings) if (m.under.some((u) => names.has(u))) add(reports.axisValue(i, b.node, a.rowAxis), reports.axisValue(i, b.node, a.colAxis), m.name, m.sign * b.amount);
        }
      }
      const stock = measures.filter((m) => m.kind !== 'postings');
      if (stock.length) {
        for (const g of reports.inventoryListing(i)) {
          const location = i.location(g.location);
          for (const r of g.rows) {
            const item = i.item(r.item);
            const value = i.existingProductAccount('Inventory', { item, location });
            const cost = value ? i.balance(value.id) : 0;
            const retail = i.core.number(item.id, 'Retail Price') ?? 0;
            for (const m of stock) {
              const amount = m.kind === 'onHand' ? r.quantity_on_hand : m.kind === 'stockValue' || (m.kind === 'onHandAt' && m.price === 'cost') ? cost : r.quantity_on_hand * retail;
              add(stockKey(i, a.rowAxis, item, location), stockKey(i, a.colAxis, item, location), m.name, amount);
            }
          }
        }
      }
      const rows: (string | number)[][] = [];
      for (const [key, cell] of cells) {
        const [row, col] = key.split('\u0000');
        for (const [measure, value] of cell) rows.push([row, col, measure, value]);
      }
      return { header: ['rowKey', 'colKey', 'measure', 'value'], rows };
    },
  },
};
