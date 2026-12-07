// Shipping in the core: a delivery against a sales order shipped with a
// carrier, tracked, its freight paid, and delivered. The same rules as
// the original middleware's (docs/pm-core-middleware.md, "Shipping").
// Docs: docs/pm-core-middleware.md, "Shipping".
import { Instance, NotFound, Refused } from './core.js';
import { orderDeliveries } from './invoices.js';

export interface CoreShipment {
  dispatch: string;
  customer: string;
  carrier: string;
  tracking: string;
  shipped: string;
  status: 'shipped' | 'delivered';
  delivered: string;
  freight: number;
}

/** The business's shipments (kind `Shipment`, under Shipments, named by
 * their dispatch), newest first. */
export function shipments(inst: Instance): CoreShipment[] {
  const root = inst.existingBranch('Shipments');
  if (!root) return [];
  const customers = new Map(orderDeliveries(inst).map((d) => [d.reference, d.customer]));
  return inst.core
    .things(root.id, 'Shipment')
    .map((n) => {
      const value = (r: string) => inst.core.value(n.id, r) ?? '';
      return { dispatch: n.name, customer: customers.get(n.name) ?? '', carrier: value('Carrier'), tracking: value('Tracking'), shipped: value('Shipped'), status: (value('Delivered') ? 'delivered' : 'shipped') as CoreShipment['status'], delivered: value('Delivered'), freight: inst.core.number(n.id, 'Freight') ?? 0 };
    })
    .sort((a, b) => b.shipped.localeCompare(a.shipped) || b.dispatch.localeCompare(a.dispatch));
}

/** Ships a delivery once: its carrier, tracking and date; freight paid is
 * posted `SHIP-<dispatch>`, Freight Out debited, Cash and Bank credited. */
export function ship(inst: Instance, dispatch: string, carrier: string, tracking: string, shipped: string, freight = 0): void {
  if (!carrier.trim()) throw new Refused('A shipment needs its carrier.');
  if (freight < 0) throw new Refused('Freight cannot be negative.');
  if (!orderDeliveries(inst).some((d) => d.reference === dispatch)) throw new NotFound(`No dispatch "${dispatch}".`);
  if (inst.existing('Shipments', dispatch)) throw new Refused(`Dispatch ${dispatch} is already shipped.`);
  inst.store.tx(() => {
    const node = inst.thingIn('Shipments', dispatch, 'Shipment');
    inst.core.relate(node.id, 'Carrier', carrier.trim(), inst.id);
    if (tracking.trim()) inst.core.relate(node.id, 'Tracking', tracking.trim(), inst.id);
    inst.core.relate(node.id, 'Shipped', shipped, inst.id);
    if (freight > 0) {
      inst.core.relate(node.id, 'Freight', String(freight), inst.id);
      const expense = inst.core.thing('Freight Out', inst.chartAccount('Expense').id, 'Account', inst.id);
      inst.post(`SHIP-${dispatch}`, [{ account: expense.id, amount: freight }, { account: inst.accountNamed('Cash and Bank').id, amount: -freight }], { date: shipped });
    }
  });
}

/** Records a shipment delivered on a date. */
export function markDelivered(inst: Instance, dispatch: string, date: string): void {
  const node = inst.existing('Shipments', dispatch);
  if (!node) throw new NotFound(`Dispatch ${dispatch} has not been shipped.`);
  if (inst.core.value(node.id, 'Delivered')) throw new Refused(`Dispatch ${dispatch} is already delivered.`);
  inst.store.tx(() => inst.core.relate(node.id, 'Delivered', date, inst.id));
}
