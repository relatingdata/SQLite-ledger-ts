// Shipping: a dispatch against a sales order shipped with a carrier,
// tracked, its freight paid, and delivered. Docs: docs/pm-stock-api.md,
// "Shipping".
import { db, listOrderDispatches, resolveBusinessCoaAccountId, stageLine, postJournalEntry, asAccountName, ValidationError, NotFoundError, type BusinessName, type LedgerName, type UserId } from './db.js';
import { Entity } from './primitives.js';

export interface Shipment {
  dispatch: string;
  customer: string;
  carrier: string;
  tracking: string;
  shipped: string;
  /** 'shipped', then 'delivered'. */
  status: 'shipped' | 'delivered';
  delivered: string;
  freight_minor: number;
}

function shipmentsNode(business: BusinessName, userId?: UserId): { id: number } | undefined {
  const id = Entity.get(business, 'Businesses')?.id;
  if (id === undefined) throw new NotFoundError(`No business named "${business}".`);
  return userId === undefined ? Entity.getUnder('Shipments', id) : Entity.ensureUnder('Shipments', id, userId);
}

/** The business's shipments, newest first. */
export function listShipments(business: BusinessName, ledger: LedgerName): Shipment[] {
  const node = shipmentsNode(business);
  if (!node) return [];
  const customers = new Map(listOrderDispatches(business, ledger).map((d) => [d.reference, d.customer]));
  return Entity.children(node.id)
    .map((n) => {
      const attr = (name: string) => Entity.getAttr(n.id, name) ?? '';
      return {
        dispatch: n.name,
        customer: customers.get(n.name) ?? '',
        carrier: attr('Carrier'),
        tracking: attr('Tracking'),
        shipped: attr('Shipped'),
        status: (attr('Delivered') ? 'delivered' : 'shipped') as Shipment['status'],
        delivered: attr('Delivered'),
        freight_minor: Number(attr('Freight') || 0),
      };
    })
    .sort((a, b) => b.shipped.localeCompare(a.shipped) || b.dispatch.localeCompare(a.dispatch));
}

/** The dispatches against sales orders not shipped yet. */
export function listUnshippedDispatches(business: BusinessName, ledger: LedgerName): { reference: string; customer: string; transdate: string }[] {
  const shipped = new Set(listShipments(business, ledger).map((s) => s.dispatch));
  return listOrderDispatches(business, ledger).filter((d) => !shipped.has(d.reference)).map((d) => ({ reference: d.reference, customer: d.customer, transdate: d.transdate }));
}

/** Ships a dispatch: its carrier, tracking number and date; the freight
 * paid, when there is any, posted `SHIP-<dispatch>`: Freight Out (an
 * expense, opened when first needed) debited, Cash and Bank credited.
 * A dispatch is shipped once. */
export function recordShipment(
  input: { business: BusinessName; ledger: LedgerName; dispatch: string; carrier: string; tracking: string; shipped: string; freightMinor?: number },
  userId: UserId
): Shipment {
  const { business, ledger, dispatch } = input;
  if (!input.carrier.trim()) throw new ValidationError('A shipment needs its carrier.');
  if (!listOrderDispatches(business, ledger).some((d) => d.reference === dispatch)) throw new NotFoundError(`No dispatch "${dispatch}".`);
  const node = shipmentsNode(business, userId)!;
  if (Entity.getUnder(dispatch, node.id)) throw new ValidationError(`Dispatch ${dispatch} is already shipped.`);
  const freight = input.freightMinor ?? 0;
  if (freight < 0) throw new ValidationError('Freight cannot be negative.');
  db.transaction(() => {
    const shipment = Entity.create(dispatch, node.id, userId);
    Entity.setAttr(shipment.id, 'Carrier', input.carrier.trim(), userId);
    Entity.setAttr(shipment.id, 'Tracking', input.tracking.trim(), userId);
    Entity.setAttr(shipment.id, 'Shipped', input.shipped, userId);
    if (freight > 0) {
      Entity.setAttr(shipment.id, 'Freight', String(freight), userId);
      const expense = Entity.ensureUnder('Freight Out', resolveBusinessCoaAccountId(business, 'Expense'), userId);
      const common = { reference: `SHIP-${dispatch}`, business, ledger, description: `Freight for ${dispatch} by ${input.carrier.trim()}`, transdate: input.shipped };
      stageLine({ ...common, account: asAccountName('Freight Out'), accountId: expense.id, amount_minor: freight });
      stageLine({ ...common, account: asAccountName('Cash and Bank'), amount_minor: -freight });
      postJournalEntry(`SHIP-${dispatch}`, business, ledger, userId);
    }
  })();
  return listShipments(business, ledger).find((s) => s.dispatch === dispatch)!;
}

/** Records a shipment delivered, on a date. */
export function markDelivered(business: BusinessName, dispatch: string, date: string, userId: UserId): void {
  const node = shipmentsNode(business);
  const shipment = node ? Entity.getUnder(dispatch, node.id) : undefined;
  if (!shipment) throw new NotFoundError(`Dispatch ${dispatch} has not been shipped.`);
  if (Entity.getAttr(shipment.id, 'Delivered')) throw new ValidationError(`Dispatch ${dispatch} is already delivered.`);
  Entity.setAttr(shipment.id, 'Delivered', date, userId);
}
