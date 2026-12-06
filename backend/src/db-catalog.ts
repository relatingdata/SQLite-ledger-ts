// Goods & Services: the business's catalog of what it sells, goods it
// stocks and services it does not, each with its group (a value of an
// item hierarchy the business chooses), unit, barcode and price. Docs: docs/pm-stock-api.md, "Goods & Services".
import {
  db,
  createItem,
  getItem,
  setItem,
  listItems,
  ensureHierarchyValue,
  hierarchyKind,
  setHierarchyParent,
  getHierarchyParent,
  ValidationError,
  NotFoundError,
  type BusinessName,
  type UserId,
} from './db.js';
import { Entity } from './primitives.js';

export interface CatalogEntry {
  name: string;
  kind: 'goods' | 'service';
  /** Its value in the hierarchy the catalog is grouped by, if any. */
  group: string;
  unit: string;
  barcode: string;
  price_minor: number | null;
}

export interface CatalogInput {
  name: string;
  /** Only for a new entry: goods are stocked, a service is not. */
  kind?: 'goods' | 'service';
  /** A value of the hierarchy given, made if new. */
  group?: string;
  unit?: string;
  barcode?: string;
  price_minor?: number | null;
}

function entry(name: string, hierarchy?: string): CatalogEntry {
  const item = getItem(name);
  if (!item) throw new NotFoundError(`No item named "${name}".`);
  return {
    name,
    kind: item.is_storable ? 'goods' : 'service',
    group: (hierarchy && getHierarchyParent(name, hierarchy)) || '',
    unit: item.unit_of_measure ?? '',
    barcode: item.upc ?? '',
    price_minor: item.retail_price_minor,
  };
}

/** The business's catalog, grouped by one of its item hierarchies (or
 * none), by group then name. */
export function listCatalog(business: BusinessName, hierarchy?: string): CatalogEntry[] {
  return listItems(business)
    .map((i) => entry(i.name, hierarchy))
    .sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
}

/** The business's hierarchy of that name, which must not be one of its
 * locations. */
function requireItemHierarchy(business: BusinessName, name: string): void {
  const businessId = Entity.get(business, 'Businesses')?.id;
  const root = businessId === undefined ? undefined : Entity.getUnder('Hierarchy', businessId);
  const hierarchy = root && Entity.getUnder(name, root.id);
  if (!hierarchy) throw new NotFoundError(`"${business}" has no hierarchy named "${name}".`);
  if (hierarchyKind(hierarchy.id) === 'Locations') throw new ValidationError(`"${name}" is a hierarchy of locations, not of items.`);
}

/** The business's entry with this barcode, if any. */
export function findByBarcode(business: BusinessName, barcode: string): CatalogEntry | undefined {
  const code = barcode.trim();
  if (!code) return undefined;
  return listCatalog(business).find((e) => e.barcode === code);
}

/** Adds an entry to the catalog, or changes one already in it: its group
 * (a value of the item hierarchy given, made if new), unit, barcode and
 * price. A field left out is left as it is. A barcode is one entry's
 * only. */
export function saveCatalogItem(business: BusinessName, input: CatalogInput, userId: UserId, hierarchy?: string): CatalogEntry {
  const name = input.name.trim();
  if (!name) throw new ValidationError('A catalog entry needs a name.');
  if (input.price_minor != null && !(input.price_minor >= 0)) throw new ValidationError('A price cannot be negative.');
  const group = input.group?.trim();
  if (group && !hierarchy) throw new ValidationError('Choose the hierarchy the catalog is grouped by first.');
  if (group) requireItemHierarchy(business, hierarchy!);
  const barcode = input.barcode?.trim();
  if (barcode) {
    const holder = findByBarcode(business, barcode);
    if (holder && holder.name !== name) throw new ValidationError(`Barcode ${barcode} is already ${holder.name}'s.`);
  }
  return db.transaction((): CatalogEntry => {
    const exists = listItems(business).some((i) => i.name === name);
    if (!exists) {
      if (Entity.get(name)) throw new ValidationError(`"${name}" is already the name of something else.`);
      createItem(name, 'Items', userId, business, input.kind !== 'service');
    }
    const current = getItem(name)!;
    setItem(name, {
      description: current.description,
      ...(current.is_storable ? {} : { is_storable: false }),
      unit_of_measure: input.unit !== undefined ? input.unit.trim() || null : current.unit_of_measure,
      upc: barcode !== undefined ? barcode || null : current.upc,
      retail_price_minor: input.price_minor !== undefined ? input.price_minor : current.retail_price_minor,
    });
    if (group) {
      ensureHierarchyValue(business, hierarchy!, group, userId);
      setHierarchyParent(name, hierarchy!, group, userId);
    }
    return entry(name, hierarchy);
  })();
}
