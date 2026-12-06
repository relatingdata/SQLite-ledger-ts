// The core's frontend API: the entities themselves, for the Entity Editor
// and the entity tree — every thing and folder of the store, each with its
// parent, what it relates to and, for an account, its balance and unit.
// A relation or its value is shown on the thing it belongs to, not as an
// entity of its own. The replies are in the shape the frontend's API
// module reads (frontend/src/lib/api.ts). Docs:
// docs/pm-core-middleware.md, "The frontend API".

import { NotFound, Refused, type Core } from './core.js';
import type { Node } from './store.js';
import { type CoreCall, inst, openCore } from './context.js';

const TREE_HEADER = ['id', 'name', 'parent_id', 'relation_id', 'accountnumber', 'balance_minor', 'currency', 'depth', 'is_postable_account', 'line_type'];

/** A node that is part of the tree: a thing (it has a kind) or a folder
 * (it relates to nothing and is not a relation's value). */
function shown(core: Core, n: Node): boolean {
  if (core.store.child(n.id, 'Kind')) return true;
  if (n.relation !== null) return false;
  const parent = n.parent === null ? undefined : core.store.get(n.parent);
  return !parent || parent.relation !== n.id;
}

function treeRows(core: Core, top: Node): (string | number)[][] {
  const rows: (string | number)[][] = [];
  const walk = (n: Node, depth: number) => {
    if (!shown(core, n) || core.is(n.id, 'Retired')) return;
    const isAccount = core.kindOf(n.id) === 'Account';
    const below = core.store.children(n.id).filter((c) => core.kindOf(c.id) === 'Account');
    rows.push([n.id, n.name, n.parent ?? '', n.relation ?? '', '', isAccount ? core.store.balance(n.id) : '', isAccount ? core.value(n.id, 'Unit') ?? '' : '', depth, String(isAccount && below.length === 0), '']);
    for (const c of core.store.children(n.id)) walk(c, depth + 1);
  };
  walk(top, 0);
  return rows;
}

function nodeRow(n: Node): (string | number)[] {
  return [n.id, n.name, n.parent ?? '', n.relation ?? '', '', '', ''];
}

/** An entity named in a business's tree, else anywhere. */
function named(core: Core, name: string, within?: Node): Node | undefined {
  const search = (top: Node): Node | undefined => {
    for (const c of core.store.children(top.id)) {
      if (!shown(core, c) || core.is(c.id, 'Retired')) continue;
      if (c.name === name) return c;
      const deeper = search(c);
      if (deeper) return deeper;
    }
    return undefined;
  };
  return (within && search(within)) ?? search(core.store.child(null, 'Root')!);
}

function entity(core: Core, id: string): Node {
  const n = Number(id);
  if (!Number.isInteger(n)) throw new Refused('An entity is chosen by its id.');
  try {
    return core.store.get(n);
  } catch {
    throw new NotFound(`No entity ${id}.`);
  }
}

export const ENTITY_CALLS: Record<string, CoreCall> = {
  getEntityTree: {
    params: ['businessName'],
    run: (a, s) => {
      const core = openCore();
      const top = a.businessName ? inst(a, s).business : core.store.child(null, 'Root')!;
      return { header: TREE_HEADER, rows: treeRows(core, top) };
    },
  },
  createEntity: {
    params: ['name', 'parent', 'parentId', 'relation', 'accountnumber'],
    run: (a, s) => {
      const core = openCore();
      const i = inst({}, s);
      const name = a.name.trim();
      if (!name) throw new Refused('An entity needs a name.');
      const parent = a.parentId ? entity(core, a.parentId) : a.parent ? named(core, a.parent, i.business) : undefined;
      if (!parent) throw new NotFound(`No entity named "${a.parent}" to put "${name}" under.`);
      if (core.store.child(parent.id, name)) throw new Refused(`"${parent.name}" already has "${name}".`);
      const made = core.store.tx(() => {
        const n = core.store.create(name, parent.id, i.id);
        if (a.relation) {
          const target = named(core, a.relation, i.business);
          if (!target) throw new NotFound(`No entity named "${a.relation}".`);
          core.store.point(n.id, target.id, i.id);
        }
        return n;
      });
      return { row: nodeRow(core.store.get(made.id)) };
    },
  },
  supersedeEntity: {
    params: ['id', 'name', 'parent', 'relation', 'accountnumber'],
    run: (a, s) => {
      const core = openCore();
      const i = inst({}, s);
      const n = entity(core, a.id);
      const parentName = n.parent === null ? '' : core.store.get(n.parent).name;
      if (a.parent && a.parent !== parentName) throw new Refused('An entity is not moved to another parent here.');
      core.store.tx(() => {
        if (a.name && a.name !== n.name) core.store.rename(n.id, a.name, i.id);
        if (a.relation !== undefined) {
          const target = a.relation ? named(core, a.relation, i.business) : undefined;
          if (a.relation && !target) throw new NotFound(`No entity named "${a.relation}".`);
          core.store.point(n.id, target?.id ?? null, i.id);
        }
      });
      return { row: nodeRow(core.store.get(n.id)) };
    },
  },
  renameEntity: {
    params: ['id', 'name'],
    run: (a, s) => {
      const core = openCore();
      const n = entity(core, a.id);
      if (!a.name.trim()) throw new Refused('An entity needs a name.');
      core.store.tx(() => core.store.rename(n.id, a.name.trim(), inst({}, s).id));
      return { row: nodeRow(core.store.get(n.id)) };
    },
  },
  // Retires an entity: it stays in the history, no longer in the tree.
  // One with postings, or with things still under it, is kept.
  revokeEntity: {
    params: ['id'],
    run: (a, s) => {
      const core = openCore();
      const n = entity(core, a.id);
      if (core.kindOf(n.id) === 'Account' && core.store.hasLines(n.id)) throw new Refused(`"${n.name}" has postings and cannot be deleted.`);
      if (core.things(n.id).length > 0) throw new Refused(`"${n.name}" still has things under it.`);
      core.store.tx(() => core.relate(n.id, 'Retired', true, inst({}, s).id));
    },
  },
};
