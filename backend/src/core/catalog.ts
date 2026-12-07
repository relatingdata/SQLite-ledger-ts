// Goods & Services in the core: the business's catalog of what it sells,
// goods it stocks and services it does not, each with its group (a value
// of an item hierarchy the business chooses), unit, barcode and price. The same rules as the original middleware's
// (docs/pm-core-middleware.md, "Goods & Services").
// Docs: docs/pm-core-middleware.md, "Goods & Services".
import { Instance, NotFound, Refused } from './core.js';
import { createItem, groupOf, isStorable, setGroup } from './ops.js';

export interface CoreCatalogEntry {
  name: string;
  kind: 'goods' | 'service';
  group: string;
  unit: string;
  barcode: string;
  price: number | null;
}

export interface CoreCatalogInput {
  name: string;
  kind?: 'goods' | 'service';
  group?: string;
  unit?: string;
  barcode?: string;
  price?: number | null;
}

/** The business's catalog, grouped by one of its item hierarchies (or
 * none), by group then name. */
export function catalog(inst: Instance, hierarchy?: string): CoreCatalogEntry[] {
  const root = inst.existingBranch('Items');
  if (!root) return [];
  return inst.core
    .things(root.id, 'Item')
    .map((item) => {
      const price = inst.core.number(item.id, 'Retail Price');
      return {
        name: item.name,
        kind: (isStorable(inst, item) ? 'goods' : 'service') as CoreCatalogEntry['kind'],
        group: (hierarchy && inst.existing('Hierarchy', hierarchy) && groupOf(inst, item.name, hierarchy)) || '',
        unit: inst.core.value(item.id, 'Unit Of Measure') ?? '',
        barcode: inst.core.value(item.id, 'Barcode') ?? '',
        price: price ?? null,
      };
    })
    .sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
}

/** The business's entry with this barcode, if any. */
export function findByBarcode(inst: Instance, barcode: string): CoreCatalogEntry | undefined {
  const code = barcode.trim();
  return code ? catalog(inst).find((e) => e.barcode === code) : undefined;
}

/** Adds an entry to the catalog, or changes one already in it. A field
 * left out is left as it is; a barcode is one entry's only. */
export function saveCatalogItem(inst: Instance, input: CoreCatalogInput, hierarchy?: string): CoreCatalogEntry {
  const name = input.name.trim();
  if (!name) throw new Refused('A catalog entry needs a name.');
  if (input.price != null && !(input.price >= 0)) throw new Refused('A price cannot be negative.');
  const group = input.group?.trim();
  if (group) {
    if (!hierarchy) throw new Refused('Choose the hierarchy the catalog is grouped by first.');
    if (!inst.existing('Hierarchy', hierarchy)) throw new NotFound(`No hierarchy named "${hierarchy}".`);
    if (inst.hierarchyKind(hierarchy) === 'Locations') throw new Refused(`"${hierarchy}" is a hierarchy of locations, not of items.`);
  }
  const barcode = input.barcode?.trim();
  if (barcode) {
    const holder = findByBarcode(inst, barcode);
    if (holder && holder.name !== name) throw new Refused(`Barcode ${barcode} is already ${holder.name}'s.`);
  }
  inst.store.tx(() => {
    const item = inst.existing('Items', name) ?? createItem(inst, name, input.kind !== 'service');
    if (input.unit !== undefined) inst.core.relate(item.id, 'Unit Of Measure', input.unit.trim() || null, inst.id);
    if (barcode !== undefined) inst.core.relate(item.id, 'Barcode', barcode || null, inst.id);
    if (input.price !== undefined) inst.core.relate(item.id, 'Retail Price', input.price === null ? null : String(input.price), inst.id);
    if (group) setGroup(inst, name, hierarchy!, group);
  });
  return catalog(inst, hierarchy).find((e) => e.name === name)!;
}
