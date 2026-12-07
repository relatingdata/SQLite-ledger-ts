// Reorder levels and purchase orders generated from them, in the core.
// The same rules as the original middleware's (docs/pm-core-middleware.md,
// "Reorder, lead times, and stock-out risk"), in the core's own terms.
// Docs: docs/pm-core-middleware.md, "Reorder levels".
import { Instance, Refused } from './core.js';
import * as ops from './ops.js';
import { inventoryListing } from './reports.js';

export interface CoreLevels {
  item: string;
  location: string;
  min: number | undefined;
  max: number | undefined;
  reorder: number | undefined;
}

export interface CoreProposedOrder {
  item: string;
  location: string;
  provider: string;
  quantity: number;
  unitPrice: number;
  onHand: number;
  onOrder: number;
  reorder: number;
  target: number;
}

/** An item's levels at a location: a relation of the item, `Levels:
 * <location>`, to the location, holding Min, Max and Reorder. An empty
 * level is cleared. */
export function setItemLocationLevels(inst: Instance, itemName: string, locationName: string, min?: number, max?: number, reorder?: number): void {
  inst.store.tx(() => {
    const item = inst.item(itemName);
    const location = inst.location(locationName);
    const relation = `Levels: ${locationName}`;
    inst.core.relate(item.id, relation, location.id, inst.id);
    const levels = inst.store.child(item.id, relation)!;
    for (const [name, value] of [['Min', min], ['Max', max], ['Reorder', reorder]] as const) {
      inst.core.relate(levels.id, name, value === undefined ? null : String(value), inst.id);
    }
  });
}

/** Every item's levels at every location that has them. */
export function itemLevels(inst: Instance): CoreLevels[] {
  const items = inst.existingBranch('Items');
  if (!items) return [];
  const out: CoreLevels[] = [];
  for (const item of inst.core.things(items.id, 'Item')) {
    for (const child of inst.store.children(item.id)) {
      if (!child.name.startsWith('Levels: ') || child.relation === null) continue;
      out.push({
        item: item.name,
        location: inst.store.get(child.relation).name,
        min: inst.core.number(child.id, 'Min'),
        max: inst.core.number(child.id, 'Max'),
        reorder: inst.core.number(child.id, 'Reorder'),
      });
    }
  }
  return out;
}

/** The provider an item is bought from: its Preferred Source, otherwise
 * the first source recorded. */
function preferredSource(inst: Instance, itemName: string): string | undefined {
  const item = inst.item(itemName);
  const preferred = inst.core.related(item.id, 'Preferred Source');
  if (preferred) return preferred.name;
  const first = inst.store.children(item.id).find((c) => c.name.startsWith('Source: ') && c.relation !== null);
  return first ? first.name.slice('Source: '.length) : undefined;
}

/** A purchase order for each item at or below its reorder level at a
 * location: enough to bring it to its maximum (twice its reorder level
 * when it has none), less what is already on order for the item (shared
 * across locations), in whole packages of its preferred source. */
export function proposePurchaseOrders(inst: Instance): CoreProposedOrder[] {
  const held = new Map<string, number>();
  for (const g of inventoryListing(inst)) for (const r of g.rows) held.set(`${r.item}\u0000${g.location}`, r.quantity_on_hand);
  const onOrderLeft = new Map<string, number>();
  const out: CoreProposedOrder[] = [];
  const levels = itemLevels(inst)
    .filter((l): l is CoreLevels & { reorder: number } => l.reorder !== undefined)
    .sort((a, b) => a.item.localeCompare(b.item) || a.location.localeCompare(b.location));
  for (const l of levels) {
    const onHand = held.get(`${l.item}\u0000${l.location}`) ?? 0;
    if (onHand > l.reorder) continue;
    const provider = preferredSource(inst, l.item);
    const source = provider ? ops.itemSource(inst, l.item, provider) : undefined;
    if (!provider || !source || !source.priceMinor) continue;
    const target = l.max ?? l.reorder * 2;
    const pack = source.packageQuantity > 0 ? source.packageQuantity : 1;
    if (!onOrderLeft.has(l.item)) onOrderLeft.set(l.item, Math.max(0, ops.onOrder(inst, l.item)));
    const onOrder = onOrderLeft.get(l.item)!;
    const short = Math.max(0, target - onHand);
    const covered = Math.min(short, onOrder);
    onOrderLeft.set(l.item, onOrder - covered);
    const quantity = Math.ceil((short - covered) / pack) * pack;
    if (quantity === 0) continue;
    out.push({ item: l.item, location: l.location, provider, quantity, unitPrice: Math.round(source.priceMinor / pack), onHand, onOrder: covered, reorder: l.reorder, target });
  }
  return out;
}

/** Places each proposed order, PO-AUTO-<date>-<n>, dated that day. */
export function generatePurchaseOrders(inst: Instance, date: string): string[] {
  if (!date) throw new Refused('The order date is required.');
  return inst.store.tx(() =>
    proposePurchaseOrders(inst).map((p) => {
      let n = 1;
      while (inst.entry(`PO-AUTO-${date}-${n}`)) n++;
      const reference = `PO-AUTO-${date}-${n}`;
      ops.placePurchaseOrder(inst, reference, p.provider, p.item, p.quantity, p.quantity * p.unitPrice, date);
      return reference;
    })
  );
}
