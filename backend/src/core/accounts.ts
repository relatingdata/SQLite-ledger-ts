// The business's accounts as one list: every account of its chart (its
// business type, from the application data) and every account the
// business has opened below them, each with what it is under, whether it
// can be posted to, what it counts in and its balance in the ledger.
// Docs: docs/pm-core-middleware.md, "Accounts".

import { ACCOUNT_TYPES, type Instance } from './core.js';
import type { Node } from './store.js';

export interface CoreAccount {
  name: string;
  /** Asset, Liability, Equity, Income or Expense. */
  type: string;
  /** The account it is under, or '' for one of the five types. */
  parent: string;
  header: boolean;
  /** A header (posted to through its one simple posting account) or an
   * account with none below it. */
  postable: boolean;
  /** '' for money, else the unit or currency it counts in. */
  unit: string;
  balance: number;
}

/** The business's accounts, the chart's order: each type, then what is
 * under it. */
export function accounts(inst: Instance): CoreAccount[] {
  const core = inst.core;
  const out: CoreAccount[] = [];
  const opened = new Set<number>();
  const local = (node: Node, type: string, parent: string) => {
    for (const a of core.things(node.id, 'Account')) {
      const prototype = core.related(a.id, 'Instance Of');
      if (prototype) opened.add(prototype.id);
      const below = core.things(a.id, 'Account');
      const header = inst.isHeader(a.id);
      out.push({ name: a.name, type, parent, header, postable: header || below.length === 0, unit: inst.unitOf(a.id), balance: inst.balance(a.id) });
      local(a, type, a.name);
    }
  };
  const chart = (node: Node, type: string, parent: string) => {
    for (const a of core.things(node.id, 'Account')) {
      const below = core.things(a.id, 'Account');
      if (!opened.has(a.id)) {
        const header = core.is(a.id, 'Header');
        out.push({ name: a.name, type, parent, header, postable: header || below.length === 0, unit: core.value(a.id, 'Unit') ?? '', balance: 0 });
      }
      chart(a, type, a.name);
    }
  };
  const root = inst.accountsRoot();
  const tops = new Map(core.things(root.id, 'Account').map((t) => [core.related(t.id, 'Instance Of')?.name ?? t.name, t]));
  for (const type of ACCOUNT_TYPES) {
    const top = tops.get(type);
    out.push({ name: type, type, parent: '', header: false, postable: false, unit: '', balance: 0 });
    if (top) local(top, type, type);
    const prototype = core.findNamed(inst.chartRoot().id, type, 'Account');
    if (prototype) chart(prototype, type, type);
  }
  return out;
}
