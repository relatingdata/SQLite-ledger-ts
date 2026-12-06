// The core's frontend API: the business's structure — its locations and
// their types, and its hierarchies and their values. The replies are in
// the shape the frontend's API module reads (frontend/src/lib/api.ts).
// Docs: docs/pm-core-middleware.md, "The frontend API".

import { splitCsvLine, unescapeAscii } from '../../../shared-fixtures/csv.js';
import { NotFound, Refused, HIERARCHY_KINDS, today, type HierarchyKind, type Instance } from './core.js';
import * as ops from './ops.js';
import * as reports from './reports.js';
import * as reorder from './reorder.js';
import type { Node } from './store.js';
import { type CoreCall, inst, openCore } from './context.js';
import { encodeList } from './calls-session.js';

/** The location types: the application's, then the business's own. */
function locationTypes(i: Instance | undefined): string[] {
  const core = openCore();
  const names = new Set(core.things(core.at(['Application', 'Location Types']).id, 'Location Type').map((t) => t.name));
  const own = i?.existingBranch('Location Types');
  for (const t of own ? core.things(own.id, 'Location Type') : []) names.add(t.name);
  return [...names].sort();
}

/** Every value of a hierarchy, nested values too. */
function values(i: Instance, hierarchy: Node): string[] {
  return i.core.all(hierarchy.id, 'Value').map((v) => v.name);
}

const LOCATION_PARAMS = ['name', 'businessName', 'city', 'locationType', 'isBillingAddress', 'bottleCapacity', 'cartonCapacity', 'timezone'];

function saveLocation(i: Instance, a: Record<string, string>): void {
  i.store.tx(() => {
    const location = i.existing('Locations', a.name.trim()) ?? ops.createLocation(i, { name: a.name.trim() });
    const facts: Record<string, string> = { City: a.city, 'Bottle Capacity': a.bottleCapacity, 'Carton Capacity': a.cartonCapacity, Timezone: a.timezone };
    for (const [relation, value] of Object.entries(facts)) i.core.relate(location.id, relation, value?.trim() || null, i.id);
    if (a.locationType) i.core.relate(location.id, 'Location Type', i.localise('Location Types', a.locationType, 'Location Type').id, i.id);
    if (a.isBillingAddress === 'true') i.core.relate(i.business.id, 'Billing Location', location.name, i.id);
  });
}

export const STRUCTURE_CALLS: Record<string, CoreCall> = {
  listLocations: {
    params: ['businessName'],
    run: (a, s) => {
      const i = inst(a, s);
      const root = i.existingBranch('Locations');
      const value = (n: Node, r: string) => i.core.value(n.id, r) ?? '';
      return {
        header: ['name', 'city', 'location_type', 'is_billing_address', 'bottle_capacity', 'carton_capacity', 'timezone'],
        rows: (root ? i.core.things(root.id, 'Location') : []).map((l) => [
          l.name,
          value(l, 'City'),
          i.core.related(l.id, 'Location Type')?.name ?? '',
          String(i.core.value(i.business.id, 'Billing Location') === l.name),
          value(l, 'Bottle Capacity'),
          value(l, 'Carton Capacity'),
          value(l, 'Timezone'),
        ]),
      };
    },
  },
  // A location's facts: city, type, billing, capacities, timezone.
  createLocation: {
    params: LOCATION_PARAMS,
    run: (a, s) => {
      const i = inst(a, s);
      if (!a.name.trim() || !a.city.trim()) throw new Refused('A location needs a name and a city.');
      if (i.existing('Locations', a.name.trim())) throw new Refused(`A location named "${a.name.trim()}" already exists.`);
      saveLocation(i, a);
    },
  },
  saveLocation: {
    params: LOCATION_PARAMS,
    run: (a, s) => {
      const i = inst(a, s);
      if (!i.existing('Locations', a.name)) throw new NotFound(`No location named "${a.name}".`);
      saveLocation(i, a);
    },
  },
  deleteLocation: {
    params: ['name', 'businessName'],
    run: (a, s) => {
      const i = inst(a, s);
      const location = i.existing('Locations', a.name);
      if (!location) throw new NotFound(`No location named "${a.name}".`);
      if (i.store.accountLines(i.core.all(i.accountsRoot().id, 'Account').filter((x) => i.core.related(x.id, 'Location')?.id === location.id).map((x) => x.id)).length > 0) {
        throw new Refused(`"${a.name}" has stock or postings and cannot be deleted.`);
      }
      i.store.tx(() => i.core.relate(location.id, 'Retired', true, i.id));
    },
  },
  getLocationOpenHours: {
    params: ['locationName'],
    run: (a, s) => {
      const i = inst({}, s);
      const location = i.existing('Locations', a.locationName);
      const hours = location && i.store.child(location.id, 'Open Hours');
      return { header: ['day', 'opens_at', 'closes_at'], rows: (hours ? i.store.children(hours.id) : []).map((d) => [d.name, i.core.value(d.id, 'Opens') ?? '', i.core.value(d.id, 'Closes') ?? '']) };
    },
  },
  // Each line: day, opens, closes. The lines replace the hours held.
  setLocationOpenHours: {
    params: ['locationName'],
    run: (a, s, _t, lines) => {
      const i = inst({}, s);
      const location = i.existing('Locations', a.locationName);
      if (!location) throw new NotFound(`No location named "${a.locationName}".`);
      i.store.tx(() => {
        const hours = i.core.ensure('Open Hours', location.id, i.id);
        for (const d of i.store.children(hours.id)) {
          i.core.relate(d.id, 'Opens', null, i.id);
          i.core.relate(d.id, 'Closes', null, i.id);
        }
        for (const [day, opens, closes] of lines) {
          const node = i.core.ensure(day, hours.id, i.id);
          i.core.relate(node.id, 'Opens', opens || null, i.id);
          i.core.relate(node.id, 'Closes', closes || null, i.id);
        }
      });
    },
  },
  getLocationTypes: { params: [], run: (_a, s) => ({ header: ['name'], rows: locationTypes(s.user ? inst({}, s) : undefined).map((n) => [n]) }) },
  createLocationType: {
    params: ['name'],
    run: (a, s) => {
      const name = a.name.trim();
      if (!name) throw new Refused('A location type needs a name.');
      const i = inst({}, s);
      if (locationTypes(i).includes(name)) throw new Refused(`"${name}" is already a location type.`);
      i.store.tx(() => i.thingIn('Location Types', name, 'Location Type'));
      return { row: [name] };
    },
  },
  // One row per value of each hierarchy (a hierarchy with none as one row
  // with an empty value), with what the hierarchy is of.
  getHierarchy: {
    params: ['businessName'],
    run: (a, s) => {
      const i = inst(a, s);
      const root = i.existingBranch('Hierarchy');
      const rows: string[][] = [];
      for (const h of root ? i.core.things(root.id, 'Hierarchy') : []) {
        const of = i.hierarchyKind(h.name) ?? '';
        const vs = values(i, h);
        if (vs.length === 0) rows.push([h.name, of, '']);
        for (const v of vs) rows.push([h.name, of, v]);
      }
      return { header: ['hierarchy', 'of', 'value'], rows };
    },
  },
};

// --- items and hierarchies ---------------------------------------------------

/** The business's items as the catalog lists them. */
function itemRows(i: Instance): (string | number)[][] {
  const root = i.existingBranch('Items');
  const items = root ? i.core.things(root.id, 'Item') : [];
  const value = (n: Node, r: string) => i.core.value(n.id, r) ?? '';
  return items.map((it) => {
    return [it.name, value(it, 'Description'), value(it, 'Unit Of Measure'), value(it, 'Barcode'), value(it, 'Retail Price'), sourcesOf(i, it).length, value(it, 'Storage Origin'), '', items.length];
  });
}

/** An item's sources: one relation `Source: <provider>` each, with its
 * price, package quantity and the rest as its own relations. */
function sourcesOf(i: Instance, item: Node): Node[] {
  return i.store.children(item.id).filter((c) => c.name.startsWith('Source: ') && c.relation !== null);
}

const SOURCE_FIELDS: [string, string][] = [
  ['vendorSku', 'SKU'],
  ['vendorUpc', 'UPC'],
  ['priceMinor', 'Price'],
  ['currency', 'Currency'],
  ['packageQuantity', 'Package Quantity'],
  ['preferenceNotes', 'Why Preferred'],
];

/** A value of the business's hierarchy, by name. */
function hierarchyValue(i: Instance, hierarchy: string, name: string): Node {
  const node = i.existing('Hierarchy', hierarchy);
  const value = node && i.core.all(node.id, 'Value').find((v) => v.name === name);
  if (!value) throw new NotFound(`No "${name}" in ${hierarchy}.`);
  return value;
}

export const ITEM_CALLS: Record<string, CoreCall> = {
  listItems: {
    params: ['businessName', 'limit', 'offset'],
    run: (a, s) => {
      const rows = itemRows(inst(a, s));
      const offset = Number(a.offset) || 0;
      const page = a.limit ? rows.slice(offset, offset + Number(a.limit)) : rows;
      const header = ['name', 'description', 'unit_of_measure', 'upc', 'retail_price_minor', 'source_count', 'storage_origin', 'product', 'totalCount'];
      return { header, rows: page.length > 0 ? page : [['', '', '', '', '', 0, '', '', 0]] };
    },
  },
  createItem: {
    params: ['businessName', 'name', 'storable'],
    run: (a, s) => {
      const name = a.name.trim();
      if (!name) throw new Refused('An item needs a name.');
      const i = inst(a, s);
      if (i.existing('Items', name)) throw new Refused(`An item named "${name}" already exists.`);
      ops.createItem(i, name, a.storable !== 'false');
    },
  },
  deleteItem: {
    params: ['businessName', 'name'],
    run: (a, s) => {
      const i = inst(a, s);
      const item = i.existing('Items', a.name);
      if (!item) throw new NotFound(`No item named "${a.name}".`);
      const accounts = i.core.all(i.accountsRoot().id, 'Account').filter((x) => i.core.related(x.id, 'Item')?.id === item.id);
      if (accounts.some((x) => i.store.hasLines(x.id))) throw new Refused(`"${a.name}" has stock or postings and cannot be deleted.`);
      i.store.tx(() => i.core.relate(item.id, 'Retired', true, i.id));
    },
  },
  getItem: {
    params: ['name'],
    run: (a, s) => {
      const i = inst({}, s);
      const item = i.existing('Items', a.name);
      if (!item) return { row: ['0', '', '', '', ''] };
      const value = (r: string) => i.core.value(item.id, r) ?? '';
      return { row: ['1', value('Description'), value('Unit Of Measure'), value('Barcode'), value('Retail Price')] };
    },
  },
  setItem: {
    params: ['name', 'description', 'unitOfMeasure', 'upc'],
    run: (a, s) => {
      const i = inst({}, s);
      const item = i.existing('Items', a.name);
      if (!item) throw new NotFound(`No item named "${a.name}".`);
      i.store.tx(() => {
        i.core.relate(item.id, 'Description', a.description || null, i.id);
        i.core.relate(item.id, 'Unit Of Measure', a.unitOfMeasure || null, i.id);
        i.core.relate(item.id, 'Barcode', a.upc || null, i.id);
      });
    },
  },
  createHierarchy: {
    params: ['businessName', 'hierarchyName', 'of'],
    run: (a, s) => {
      const i = inst(a, s);
      if (!(HIERARCHY_KINDS as readonly string[]).includes(a.of)) throw new Refused(`A hierarchy is of ${HIERARCHY_KINDS.join(' or ')}.`);
      i.store.tx(() => i.hierarchy(a.hierarchyName.trim(), a.of as HierarchyKind));
      return { row: [a.hierarchyName.trim()] };
    },
  },
  deleteHierarchy: {
    params: ['businessName', 'hierarchyName'],
    run: (a, s) => {
      const i = inst(a, s);
      const node = i.existing('Hierarchy', a.hierarchyName);
      if (!node) throw new NotFound(`No hierarchy named "${a.hierarchyName}".`);
      if (i.core.things(node.id, 'Value').length > 0) throw new Refused(`"${a.hierarchyName}" still has values.`);
      i.store.tx(() => i.core.relate(node.id, 'Retired', true, i.id));
    },
  },
  createHierarchyValue: {
    params: ['businessName', 'hierarchyName', 'valueName', 'parentValueName'],
    run: (a, s) => {
      const i = inst(a, s);
      const name = a.valueName.trim();
      if (!name) throw new Refused('A value needs a name.');
      i.store.tx(() => {
        i.valueOf(a.hierarchyName, name);
        if (a.parentValueName) ops.setGroup(i, name, a.hierarchyName, a.parentValueName);
      });
      return { row: [name] };
    },
  },
  deleteHierarchyValue: {
    params: ['businessName', 'hierarchyName', 'valueName'],
    run: (a, s) => {
      const i = inst(a, s);
      const value = hierarchyValue(i, a.hierarchyName, a.valueName);
      const used = (root: string) => {
        const branch = i.existingBranch(root);
        return !!branch && i.core.things(branch.id).some((t) => i.core.related(t.id, a.hierarchyName)?.id === value.id);
      };
      const nested = i.core.all(i.existing('Hierarchy', a.hierarchyName)!.id, 'Value').some((v) => i.core.related(v.id, a.hierarchyName)?.id === value.id);
      if (used('Items') || used('Locations') || nested) throw new Refused(`"${a.valueName}" still has something in it.`);
      i.store.tx(() => i.core.relate(value.id, 'Retired', true, i.id));
    },
  },
  setHierarchyTag: {
    params: ['entityName', 'hierarchyName', 'parentName'],
    run: (a, s) => {
      ops.setGroup(inst({}, s), a.entityName, a.hierarchyName, a.parentName);
      return { row: [a.entityName, a.hierarchyName, a.parentName] };
    },
  },
  getHierarchyTag: { params: ['entityName', 'hierarchyName'], run: (a, s) => ({ row: [ops.groupOf(inst({}, s), a.entityName, a.hierarchyName) ?? ''] }) },
  deleteHierarchyTag: {
    params: ['entityName', 'hierarchyName'],
    run: (a, s) => {
      const i = inst({}, s);
      const thing = i.anything(a.entityName);
      if (!thing) throw new NotFound(`Nothing named "${a.entityName}".`);
      i.store.tx(() => i.core.relate(thing.id, a.hierarchyName, null, i.id));
    },
  },
  // Every tag of one hierarchy: what is in which value (values within
  // values too).
  getHierarchyAssignments: {
    params: ['hierarchyName'],
    run: (a, s) => {
      const i = inst({}, s);
      const rows: string[][] = [];
      for (const branch of ['Items', 'Locations']) {
        const root = i.existingBranch(branch);
        for (const t of root ? i.core.things(root.id) : []) {
          const v = i.core.related(t.id, a.hierarchyName);
          if (v) rows.push([t.name, v.name]);
        }
      }
      const node = i.existing('Hierarchy', a.hierarchyName);
      for (const v of node ? i.core.all(node.id, 'Value') : []) {
        const parent = i.core.related(v.id, a.hierarchyName);
        if (parent) rows.push([v.name, parent.name]);
      }
      return { header: ['entityName', 'parentName'], rows };
    },
  },
  listItemSources: {
    params: ['itemName'],
    run: (a, s) => {
      const i = inst({}, s);
      const item = i.existing('Items', a.itemName);
      const preferred = item && i.core.related(item.id, 'Preferred Source');
      const header = ['id', 'item_id', 'item_name', 'manufacturer_id', 'manufacturer_name', 'vendor_id', 'vendor_name', 'vendor_sku', 'vendor_upc', 'price_minor', 'currency', 'package_quantity', 'is_preferred', 'preference_notes'];
      return {
        header,
        rows: (item ? sourcesOf(i, item) : []).map((src) => {
          const vendor = i.store.get(src.relation!);
          const maker = i.core.related(src.id, 'Manufacturer');
          const value = (r: string) => i.core.value(src.id, r) ?? '';
          return [src.id, item!.id, item!.name, maker?.id ?? '', maker?.name ?? '', vendor.id, vendor.name, value('SKU'), value('UPC'), value('Price'), value('Currency'), value('Package Quantity'), String(preferred?.id === vendor.id), value('Why Preferred')];
        }),
      };
    },
  },
  addOrUpdateItemSource: {
    params: ['itemName', 'manufacturerName', 'vendorName', ...SOURCE_FIELDS.slice(0, 5).map(([f]) => f), 'isPreferred', 'preferenceNotes'],
    run: (a, s) => {
      const i = inst({}, s);
      const item = i.item(a.itemName);
      const vendor = i.contact(a.vendorName);
      i.store.tx(() => {
        i.core.relate(item.id, `Source: ${vendor.name}`, vendor.id, i.id);
        const src = i.store.child(item.id, `Source: ${vendor.name}`)!;
        for (const [field, relation] of SOURCE_FIELDS) i.core.relate(src.id, relation, a[field] || null, i.id);
        i.core.relate(src.id, 'Manufacturer', a.manufacturerName ? i.contact(a.manufacturerName).id : null, i.id);
        if (a.isPreferred === 'true') i.core.relate(item.id, 'Preferred Source', vendor.id, i.id);
      });
    },
  },
  deleteItemSource: {
    params: ['id'],
    run: (a, s) => {
      const i = inst({}, s);
      const src = i.store.get(Number(a.id));
      if (!src.name.startsWith('Source: ') || src.parent === null) throw new NotFound(`No item source ${a.id}.`);
      i.store.tx(() => {
        if (i.core.related(src.parent!, 'Preferred Source')?.id === src.relation) i.core.relate(src.parent!, 'Preferred Source', null, i.id);
        i.core.relate(src.parent!, src.name, null, i.id);
      });
    },
  },
  // A hierarchy as a tree: every value, then every item or location in
  // one, each with the value it is within.
  getHierarchyTree: {
    params: ['businessName', 'hierarchyName'],
    run: (a, s) => ({ header: ['name', 'kind', 'parent'], rows: ops.hierarchyTree(inst(a, s), a.hierarchyName).map((n) => [n.name, n.kind, n.parent ?? '']) }),
  },
  // Profit centers are not kept by the core: none.
  getProfitCenters: { params: ['businessName'], run: () => ({ header: ['id', 'name'], rows: [] }) },
};

// --- stock on hand and cash purchases -------------------------------------------

export const STOCK_CALLS: Record<string, CoreCall> = {
  // One row per item at each location (a location holding none as one row),
  // with the location's group in a location hierarchy, its city, its total
  // and how full it is, and the item's levels there.
  getInventoryListingByLocation: {
    params: ['businessName', 'hierarchyName'],
    run: (a, s) => {
      const i = inst(a, s);
      const held = new Map(reports.inventoryListing(i).map((g) => [g.location, g.rows]));
      const levels = reorder.itemLevels(i);
      const root = i.existingBranch('Locations');
      const rows: (string | number)[][] = [];
      for (const l of root ? i.core.things(root.id, 'Location') : []) {
        const items = held.get(l.name) ?? [];
        const total = items.reduce((t, r) => t + r.quantity_on_hand, 0);
        const group = a.hierarchyName ? (i.core.related(l.id, a.hierarchyName)?.name ?? '') : '';
        const bottles = i.core.value(l.id, 'Bottle Capacity') ?? '';
        const cartons = i.core.value(l.id, 'Carton Capacity') ?? '';
        const head = [l.name, i.core.value(l.id, 'City') ?? '', group, total, total, bottles, String(bottles !== '' && total > Number(bottles)), 0, cartons, 'false'];
        if (items.length === 0) rows.push([...head, '', '', '', '', '']);
        for (const r of items) {
          const lv = levels.find((x) => x.item === r.item && x.location === l.name);
          rows.push([...head, r.item, r.quantity_on_hand, lv?.min ?? '', lv?.max ?? '', lv?.reorder ?? '']);
        }
      }
      const header = ['location', 'city', 'group', 'total_on_hand', 'bottleQuantity', 'bottleCapacity', 'bottleOverCapacity', 'cartonQuantity', 'cartonCapacity', 'cartonOverCapacity', 'item', 'quantity_on_hand', 'min_level', 'max_level', 'reorder_level'];
      return { header, rows };
    },
  },
  // An item's levels at a location: min, max and reorder (shelf side, rack
  // and shelf level are not kept by the core).
  setItemLocationLevels: {
    params: ['itemName', 'locationName', 'minLevel', 'maxLevel', 'reorderLevel', 'shelfSide', 'rack', 'level', 'businessName', 'ledger'],
    run: (a, s) => {
      const n = (x: string) => (x === '' ? undefined : Number(x));
      reorder.setItemLocationLevels(inst(a, s), a.itemName, a.locationName, n(a.minLevel), n(a.maxLevel), n(a.reorderLevel));
    },
  },
  // A purchase paid on the spot: each line received at the location at its
  // cost, with its tax, one entry each (`<reference>-<n>`).
  completeCashPurchase: {
    params: ['businessName', 'ledger', 'locationName', 'vendorName', 'taxAccount', 'paymentMethod', 'transdate'],
    run: (a, s, _t, lines) => {
      const i = inst(a, s);
      if (lines.length === 0) throw new Refused('A purchase needs at least one line.');
      const reference = i.freeReference(`CP-${a.transdate || new Date().toISOString().slice(0, 10)}`);
      let total = 0;
      i.store.tx(() => {
        lines.forEach(([item, quantity, unitPrice, taxMinor], n) => {
          const q = Number(quantity);
          const unit = Number(unitPrice);
          const tax = Number(taxMinor) || 0;
          ops.purchase(i, { item, quantity: q, unitMinor: unit, location: a.locationName || undefined, taxMinor: tax, reference: lines.length === 1 ? reference : `${reference}-${n + 1}`, date: a.transdate || undefined });
          total += Math.round(q * unit) + tax;
        });
      });
      return { row: [0, reference, total] };
    },
  },
};

// --- stock movements and counts ----------------------------------------------------

/** The quantity of an item on hand at a location. */
function onHandAt(i: Instance, item: string, location: string): number {
  return reports.inventoryListing(i).find((g) => g.location === location)?.rows.find((r) => r.item === item)?.quantity_on_hand ?? 0;
}

/** A stock take: its location, date, status and lines (one per item held
 * there, with what the books expect and what was counted). */
function stockTakeNode(i: Instance, id: string): Node {
  const node = i.store.get(Number(id));
  if (i.core.kindOf(node.id) !== 'Stock Take') throw new NotFound(`No stock take ${id}.`);
  return node;
}

export const MOVEMENT_CALLS: Record<string, CoreCall> = {
  // Stock arriving at a location: a quantity, with no money.
  receiveItems: {
    params: ['locationName', 'businessName', 'ledger', 'reference', 'itemName', 'quantity', 'transdate', 'combinationValues', 'combinationShape'],
    run: (a, s) => void ops.receiveStock(inst(a, s), a.reference, a.itemName, a.locationName, Number(a.quantity), a.transdate || undefined),
  },
  transferItems: {
    params: ['businessName', 'ledger', 'itemName', 'fromLocationName', 'toLocationName', 'quantity', 'reference', 'unused'],
    run: (a, s) => void ops.transferStock(inst(a, s), a.reference, a.itemName, a.fromLocationName, a.toLocationName, Number(a.quantity)),
  },
  // Stock written off at its first-in, first-out cost (the cost and
  // accounts the form names are the core's own to work out).
  writeOffItems: {
    params: ['businessName', 'ledger', 'reference', 'itemName', 'quantity', 'unitCostMinor', 'writeOffExpenseAccount', 'inventoryAccount', 'reason', 'transdate', 'locationName'],
    run: (a, s) => void ops.writeOff(inst(a, s), a.itemName, Number(a.quantity), a.locationName || undefined, a.reference || undefined),
  },
  getItemLocation: {
    params: ['itemName', 'locationName'],
    run: (a, s) => {
      const i = inst({}, s);
      const lv = reorder.itemLevels(i).find((x) => x.item === a.itemName && x.location === a.locationName);
      return { row: [onHandAt(i, a.itemName, a.locationName), lv?.min ?? '', lv?.max ?? '', lv?.reorder ?? '', '', '', ''] };
    },
  },
  // What is at or below its reorder level, by item and location.
  getBelowReorderStock: {
    params: [],
    run: (_a, s) => {
      const i = inst({}, s);
      const rows = reorder
        .itemLevels(i)
        .filter((lv) => lv.reorder !== undefined && onHandAt(i, lv.item, lv.location) <= lv.reorder)
        .map((lv) => [lv.item, lv.location, onHandAt(i, lv.item, lv.location), lv.reorder ?? '', lv.min ?? '', lv.max ?? '']);
      return { header: ['item', 'location', 'quantity_on_hand', 'reorder_level', 'min_level', 'max_level'], rows };
    },
  },
  lookupByUpc: {
    params: ['upc'],
    run: (a, s) => {
      const i = inst({}, s);
      const root = i.existingBranch('Items');
      const item = root && i.core.things(root.id, 'Item').find((it) => i.core.value(it.id, 'Barcode') === a.upc);
      if (!item) throw new NotFound(`No item with barcode ${a.upc}.`);
      const value = (r: string) => i.core.value(item.id, r) ?? '';
      return { row: [item.name, value('Description'), value('Unit Of Measure'), value('Barcode'), value('Retail Price'), 0, value('Storage Origin'), '', '', ''] };
    },
  },
  createStockTake: {
    params: ['locationName', 'takeDate', 'businessName'],
    run: (a, s) => {
      const i = inst(a, s);
      i.location(a.locationName);
      const take = i.store.tx(() => {
        const node = i.core.thing(`${a.locationName} ${a.takeDate}`, i.branch('Stock Takes').id, 'Stock Take', i.id);
        i.core.relate(node.id, 'Location', a.locationName, i.id);
        i.core.relate(node.id, 'Date', a.takeDate, i.id);
        i.core.relate(node.id, 'Status', 'draft', i.id);
        for (const r of reports.inventoryListing(i).find((g) => g.location === a.locationName)?.rows ?? []) {
          const line = i.core.thing(r.item, node.id, 'Count Line', i.id);
          i.core.relate(line.id, 'Expected', String(r.quantity_on_hand), i.id);
        }
        return node;
      });
      return { row: [take.id] };
    },
  },
  getStockTake: {
    params: ['id'],
    run: (a, s) => {
      const i = inst({}, s);
      const take = stockTakeNode(i, a.id);
      const lines = i.core.things(take.id, 'Count Line').map((l) => encodeList([String(l.id), l.name, '', '', '', i.core.value(l.id, 'Expected') ?? '0', i.core.value(l.id, 'Counted') ?? '']));
      return { row: [take.id, i.core.value(take.id, 'Location') ?? '', i.core.value(take.id, 'Date') ?? '', i.core.value(take.id, 'Status') ?? 'draft', encodeList(lines)] };
    },
  },
  recordStockTakeCount: {
    params: ['id', 'itemName', 'countedQuantity'],
    run: (a, s) => {
      const i = inst({}, s);
      const take = stockTakeNode(i, a.id);
      if (i.core.value(take.id, 'Status') === 'completed') throw new Refused('This stock take is completed.');
      i.store.tx(() => i.core.relate(i.core.thing(a.itemName, take.id, 'Count Line', i.id).id, 'Counted', a.countedQuantity, i.id));
    },
  },
  // Each line counted: on hand set to the count, any difference written
  // off at its cost (`ops.stockTake`); the take is then completed.
  completeStockTake: {
    params: ['id', 'businessName', 'ledger', 'varianceExpenseAccount', 'inventoryAccount', 'unitCosts'],
    run: (a, s) => {
      const i = inst(a, s);
      const take = stockTakeNode(i, a.id);
      const location = i.core.value(take.id, 'Location') ?? '';
      i.store.tx(() => {
        for (const line of i.core.things(take.id, 'Count Line')) {
          const counted = i.core.value(line.id, 'Counted');
          if (counted !== undefined) ops.stockTake(i, line.name, Number(counted), location, `COUNT-${take.id}-${line.id}`);
        }
        i.core.relate(take.id, 'Status', 'completed', i.id);
      });
    },
  },
};

// --- storage space, lots and product shapes -------------------------------------------

/** A list sent in one field (encodeStringList). */
function fieldList(field: string | undefined): string[] {
  return field ? splitCsvLine(field).map(unescapeAscii) : [];
}

/** A shape sent in one field: [dimension, hierarchy] pairs. */
function shapeOf(field: string | undefined): [string, string][] {
  const flat = fieldList(field);
  const pairs: [string, string][] = [];
  for (let n = 0; n + 1 < flat.length; n += 2) pairs.push([flat[n], flat[n + 1]]);
  return pairs;
}

const LOT = 'Lot';

function daysFrom(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export const STORAGE_CALLS: Record<string, CoreCall> = {
  // Stock received at a location, into a value of a hierarchy of storage when one is given.
  receiveIntoStorageStock: {
    params: ['locationName', 'businessName', 'ledger', 'reference', 'itemName', 'quantity', 'transdate', 'combinationValues', 'combinationShape'],
    run: (a, s) => {
      const i = inst(a, s);
      const shape = shapeOf(a.combinationShape);
      const values = fieldList(a.combinationValues);
      i.store.tx(() => {
        const extra = Object.fromEntries(shape.map(([, hierarchy], n) => [hierarchy, i.valueOf(hierarchy, values[n])]));
        ops.receiveStock(i, i.freeReference(a.reference || `RECEIVE-${a.itemName}`), a.itemName, a.locationName, Number(a.quantity), a.transdate || undefined, shape.length ? extra : undefined);
      });
    },
  },
  // Containers opened at a location: carton space freed, bottle space taken.
  openStorageContainer: {
    params: ['businessName', 'ledger', 'locationName', 'itemName', 'definitionDimensions', 'containerValues', 'cartonsOpened', 'unitValues', 'unitsProduced', 'reference'],
    run: (a, s) => {
      const i = inst(a, s);
      const [[, hierarchy] = ['', '']] = shapeOf(a.definitionDimensions);
      i.store.tx(() => {
        if (hierarchy) for (const v of [...fieldList(a.containerValues), ...fieldList(a.unitValues)]) i.valueOf(hierarchy, v);
        ops.openContainer(i, a.locationName, a.itemName, Number(a.cartonsOpened) || 1, Number(a.unitsProduced) || 0);
      });
    },
  },
  // Free space at a location (itemName) converted from one storage tier into another.
  convertStorageSpace: {
    params: ['businessName', 'ledger', 'itemName', 'definitionDimensions', 'fromValues', 'toValues', 'quantity', 'reference'],
    run: (a, s) => void ops.convertSpace(inst(a, s), a.itemName, fieldList(a.fromValues)[0] ?? '', fieldList(a.toValues)[0] ?? '', Number(a.quantity), a.reference || undefined),
  },
  getStorageSpaceReport: {
    params: [],
    run: (_a, s) => {
      const i = inst({}, s);
      const root = i.existingBranch('Locations');
      const space = ops.storageSpace(i);
      const rows: (string | number)[][] = [];
      for (const l of root ? i.core.things(root.id, 'Location') : []) {
        const mine = space.filter((x) => x.location === l.name);
        if (mine.length === 0) rows.push([l.name, '', '', '', '', '']);
        for (const x of mine) rows.push([l.name, `SPACE-${x.tier.toUpperCase()}`, x.installed, x.occupied, x.remaining, String(x.installed === x.occupied + x.remaining)]);
      }
      return { header: ['location', 'currency', 'installed_minor', 'occupied_minor', 'remaining_minor', 'balanced'], rows };
    },
  },
  // Stock received as a lot (a value of the items' Lot hierarchy) with the date it expires.
  receiveLot: {
    params: ['businessName', 'ledger', 'reference', 'itemName', 'lotNumber', 'receivedDate', 'expirationDate', 'quantity'],
    run: (a, s) => {
      const i = inst(a, s);
      if (!a.lotNumber?.trim()) throw new Refused('A lot needs a number.');
      i.store.tx(() => {
        i.hierarchy(LOT, 'Items');
        const lot = i.groupValue(LOT, a.lotNumber.trim());
        i.core.relate(lot.id, 'Received Date', a.receivedDate || today(), i.id);
        i.core.relate(lot.id, 'Expiration Date', a.expirationDate || null, i.id);
        ops.receiveStock(i, i.freeReference(a.reference || `LOT-${a.lotNumber}`), a.itemName, undefined, Number(a.quantity), a.receivedDate || undefined, { [LOT]: lot });
      });
    },
  },
  // Each lot held that expires within so many days of a date.
  getExpiringStock: {
    params: ['asOfDate', 'withinDays'],
    run: (a, s) => {
      const i = inst({}, s);
      const asOf = a.asOfDate || today();
      const within = Number(a.withinDays) || 30;
      const quantities = i.store.child(i.accountsRoot().id, 'Quantities');
      const onHand = quantities && i.store.child(quantities.id, 'On Hand');
      const rows: (string | number)[][] = [];
      for (const account of onHand ? i.core.things(onHand.id, 'Account') : []) {
        const lot = i.core.related(account.id, LOT);
        const expires = lot && i.core.value(lot.id, 'Expiration Date');
        const held = i.balance(account.id);
        if (!lot || !expires || held <= 0) continue;
        const days = daysFrom(asOf, expires);
        if (days <= within) rows.push([i.core.related(account.id, 'Item')?.name ?? '', lot.name, expires, held, days]);
      }
      rows.sort((x, y) => Number(x[4]) - Number(y[4]));
      return { header: ['item', 'lot_number', 'expiration_date', 'quantity_on_hand', 'days_until_expiration'], rows };
    },
  },
  // The shapes the business's products take: each a list of dimensions, each a hierarchy.
  getProductShapes: {
    params: ['businessName'],
    run: (a, s) => {
      const i = inst(a, s);
      const root = i.existingBranch('Product Shapes');
      return { header: ['shape'], rows: (root ? i.core.things(root.id, 'Product Shape') : []).map((p) => [i.core.value(p.id, 'Dimensions') ?? '']) };
    },
  },
  defineProductShape: {
    params: ['businessName', 'dimensions'],
    run: (a, s) => {
      const i = inst(a, s);
      const shape = shapeOf(a.dimensions);
      if (shape.length === 0) throw new Refused('A product shape needs at least one dimension.');
      const encoded = encodeList(shape.flat());
      i.store.tx(() => {
        for (const [, hierarchy] of shape) if (!i.existing('Hierarchy', hierarchy)) throw new NotFound(`No hierarchy named "${hierarchy}".`);
        const made = i.thingIn('Product Shapes', shape.map(([d]) => d).join(' × '), 'Product Shape');
        i.core.relate(made.id, 'Dimensions', encoded, i.id);
      });
      return { row: [encoded] };
    },
  },
};

// --- setting a business up ------------------------------------------------------------

/** A location as the setup screens read it. */
function locationRow(i: Instance, l: Node): string[] {
  const value = (r: string) => i.core.value(l.id, r) ?? '';
  return [l.name, value('City'), i.core.related(l.id, 'Location Type')?.name ?? '', String(i.core.value(i.business.id, 'Billing Location') === l.name), value('Bottle Capacity'), value('Carton Capacity'), value('Timezone')];
}

/** Every node, walked from the root. */
function everyNode(i: Instance): Node[] {
  const out: Node[] = [];
  const walk = (n: Node) => {
    out.push(n);
    for (const c of i.store.children(n.id)) walk(c);
  };
  for (const top of i.store.children(i.core.at([]).id)) walk(top);
  return out;
}

export const SETUP_CALLS: Record<string, CoreCall> = {
  getLocationByName: {
    params: ['name'],
    run: (a, s) => {
      const i = inst({}, s);
      return { row: locationRow(i, i.location(a.name)) };
    },
  },
  saveHierarchyPrototype: {
    params: ['businessName', 'hierarchyName', 'prototypeName'],
    run: (a, s) => {
      ops.saveHierarchyPrototype(inst(a, s), a.hierarchyName, a.prototypeName);
      return { row: [a.prototypeName] };
    },
  },
  createHierarchyFromPrototype: {
    params: ['businessName', 'prototypeName', 'hierarchyName'],
    run: (a, s) => {
      ops.createHierarchyFromPrototype(inst(a, s), a.prototypeName, a.hierarchyName);
      return { row: [a.hierarchyName] };
    },
  },
  // The things whose hierarchy relation points at a value: each thing and the hierarchy.
  getHierarchyLinksPointingAt: {
    params: ['entityId'],
    run: (a, s) => {
      const i = inst({}, s);
      const target = Number(a.entityId);
      const rows = everyNode(i)
        .filter((n) => n.relation === target && n.parent !== null && i.core.kindOf(target) === 'Value')
        .map((n) => [i.store.get(n.parent!).name, n.name]);
      return { header: ['entityName', 'hierarchyName'], rows };
    },
  },
  // The answers to the business type's questions, each an `Answer: <question>` of the business.
  saveBusinessTypeAnswers: {
    params: ['businessName', 'answers'],
    run: (a, s) => {
      const i = inst(a, s);
      const records = fieldList(a.answers).map((r) => fieldList(r));
      i.store.tx(() => {
        for (const [question, answer] of records) if (question) i.core.relate(i.business.id, `Answer: ${question}`, answer || null, i.id);
      });
    },
  },
  // Everything a business's setup captured.
  getBusinessConfigurationReport: {
    params: ['businessName'],
    run: (a, s) => {
      const i = inst(a, s);
      const b = i.business;
      const own = i.existing('Contacts', b.name);
      const typed = (folder: string, fields: string[]) => {
        const f = own && i.store.child(own.id, folder);
        return (f ? i.store.children(f.id) : []).filter((r) => !i.core.is(r.id, 'Retired')).map((r) => encodeList([r.name, ...fields.map((x) => i.core.value(r.id, x) ?? '')]));
      };
      const banks = i.existingBranch('Bank Accounts');
      const hierarchies = i.existingBranch('Hierarchy');
      const locations = i.existingBranch('Locations');
      const items = i.existingBranch('Items');
      const answers = i.store.children(b.id).filter((c) => c.name.startsWith('Answer: ') && c.relation !== null).map((c) => encodeList([c.name.slice('Answer: '.length), i.core.value(b.id, c.name) ?? '']));
      return {
        row: [
          b.name,
          encodeList(typed('Addresses', ['address_line1', 'city'])),
          encodeList(typed('Phones', ['phone'])),
          encodeList((i.core.value(b.id, 'Partners') ?? '').split(/[|,]/).map((p) => p.trim()).filter(Boolean)),
          encodeList((banks ? i.core.things(banks.id, 'Bank Account') : []).map((k) => encodeList([k.name, i.core.value(k.id, 'Routing Detail') ?? '', i.core.value(k.id, 'Account Number') ?? '']))),
          i.core.value(b.id, 'Home Currency') ?? '',
          encodeList((i.core.value(b.id, 'Secondary Currencies') ?? '').split(/[\s|,]+/).filter(Boolean)),
          encodeList((hierarchies ? i.core.things(hierarchies.id, 'Hierarchy') : []).map((h) => encodeList([h.name, i.hierarchyKind(h.name) ?? '', encodeList(i.core.all(h.id, 'Value').map((v) => v.name))]))),
          encodeList((locations ? i.core.things(locations.id, 'Location') : []).map((l) => encodeList([l.name, i.core.value(l.id, 'City') ?? '', i.core.related(l.id, 'Location Type')?.name ?? '']))),
          encodeList((items ? i.core.things(items.id, 'Item') : []).map((it) => it.name)),
          encodeList(answers),
          i.core.value(b.id, 'Business Type') ?? '',
        ],
      };
    },
  },
};
