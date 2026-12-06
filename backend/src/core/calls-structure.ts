// The core's frontend API: the business's structure — its locations and
// their types, and its hierarchies and their values. The replies are in
// the shape the frontend's API module reads (frontend/src/lib/api.ts).
// Docs: docs/pm-core-middleware.md, "The frontend API".

import { NotFound, Refused, type Instance } from './core.js';
import * as ops from './ops.js';
import type { Node } from './store.js';
import { type CoreCall, inst, openCore } from './context.js';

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
