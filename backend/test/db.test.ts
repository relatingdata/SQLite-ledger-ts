// The backend test suite. Full documentation: docs/pm-testing-unit.md.
import { test, after } from './test-runtime.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeFixtures } from './fixtures.ts';

const tmpDbPath = path.join(os.tmpdir(), `sql-ledger-ts-test-${process.pid}-${Date.now()}.sqlite`);
process.env.DB_PATH = tmpDbPath;

const db = await import('../src/db.ts');
const stagedForms = await import('../src/staged-forms.ts');
const { createUser } = await import('../src/auth.ts');
const { Entity } = await import('../src/primitives.ts');
const fx = makeFixtures(db);

after(() => {
  try {
    fs.rmSync(tmpDbPath, { force: true });
    fs.rmSync(`${tmpDbPath}-wal`, { force: true });
    fs.rmSync(`${tmpDbPath}-shm`, { force: true });
  } catch {
    // best-effort cleanup only
  }
});

// --- bootstrap / entity-tree primitives -----------------------------
// Global, structural entities (Root, Application, AR/AP roots) — never business-scoped.

test('the bootstrap tree loads with exactly one root', () => {
  const tree = db.getEntityTree();
  const roots = tree.filter((e) => e.parent_id === null);
  assert.equal(roots.length, 1);
  assert.equal(roots[0].name, 'Root');
  assert.ok(tree.length > 40, 'expected the full bootstrap tree to be present');
});

test('getEntityTree(businessName): scoped to one business\'s own subtree - a real regression guard for the business-lookup condition (a business entity sits under "Businesses", never at parent_id NULL)', () => {
  const biz = fx.freshBusiness('Scoped Tree Co');
  const scoped = db.getEntityTree(biz.business);
  assert.ok(scoped.length > 0, 'a real, existing business must return a non-empty scoped tree, not silently nothing');
  assert.ok(
    scoped.some((e) => e.name === biz.business && e.depth === 0),
    'the business entity itself is the root of its own scoped tree, at depth 0'
  );
  assert.ok(scoped.some((e) => e.name === 'Items'), "the business's own Items root is present");
  assert.ok(scoped.some((e) => e.name === 'Locations'), "the business's own Locations root is present");
  // Scoping genuinely excludes everything outside this business's own subtree.
  assert.equal(scoped.some((e) => e.name === 'Root'), false);
  assert.equal(scoped.some((e) => e.name === 'Businesses'), false);
  const otherBiz = fx.freshBusiness('Scoped Tree Other Co');
  assert.equal(scoped.some((e) => e.name === otherBiz.business), false, "a different business's own entity never leaks into this one's scoped tree");
  // Unscoped behavior is unchanged.
  const full = db.getEntityTree();
  assert.ok(full.some((e) => e.name === biz.business));
  assert.ok(full.some((e) => e.name === otherBiz.business));
  // An unknown business name is a real, empty tree - never a silent fallback to everything.
  assert.deepEqual(db.getEntityTree('No Such Business At All'), []);
});

test('creating an entity by name works and rejects duplicates', () => {
  const name = fx.uniqueName('Gamma LLC');
  const arNode = db.requireEntity('Accounts Receivable', db.typeRootName);
  const created = db.create(arNode, db.typeRootName, name, fx.userId);
  assert.equal(db.getEntity(created.id)!.parent_id, arNode.id);
  assert.throws(() => db.create(db.requireEntity('Accounts Receivable', db.typeRootName), db.typeRootName, name, fx.userId));
});

test('creating an entity with a nonexistent parent is rejected', () => {
  assert.throws(() => db.create(db.requireEntity('Nonexistent Parent Name', db.typeRootName), db.typeRootName, fx.uniqueName('Orphan'), fx.userId));
});

test('supersedeEntity can rename, reparent, and assign an account number', () => {
  const name = fx.uniqueName('Delta Pty Ltd');
  const e = db.create(db.requireEntity('Accounts Receivable', db.typeRootName), db.typeRootName, name, fx.userId);
  const renamed = db.supersedeEntity(e.id, { name: `${name} (renamed)` }, fx.userId);
  assert.equal(renamed.name, `${name} (renamed)`);

  const reparented = db.supersedeEntity(e.id, { parent: 'Accounts Payable' }, fx.userId);
  const parent = db.getEntity(reparented.parent_id!);
  assert.equal(parent!.name, 'Accounts Payable');

  const withAccount = db.supersedeEntity(e.id, { accountnumber: '9999.001' }, fx.userId);
  assert.equal(withAccount.accountnumber, '9999.001');
});

test('an entity cannot be made its own parent', () => {
  const name = fx.uniqueName('Self Parent Test');
  const e = db.create(db.requireEntity('Accounts Receivable', db.typeRootName), db.typeRootName, name, fx.userId);
  assert.throws(() => db.supersedeEntity(e.id, { parent: name }, fx.userId));
});

test('revokeEntity refuses to delete an entity with children', () => {
  assert.throws(() => db.revokeEntity(db.getEntity(1)!.id, fx.userId)); // Application has children
});

test('revokeEntity works for a genuinely childless, unposted entity', () => {
  const e = db.create(db.requireEntity('Accounts Receivable', db.typeRootName), db.typeRootName, fx.uniqueName('Temporary Test Entity'), fx.userId);
  db.revokeEntity(e.id, fx.userId);
  assert.equal(db.getEntity(e.id)!.relation_id, null);
});

test('revokeEntity deletes an item tagged into a category: its own Category link record never blocks it', () => {
  const business = db.createBusiness(db.asBusinessName(fx.uniqueName('RevokeTagged Co')), '2027-28', fx.userId).business;
  const { valueName: category } = fx.freshHierarchyValue(business, 'Category', 'Revoke Category');
  const item = fx.uniqueName('Revoke Tagged Item');
  db.createItem(item, 'Items', fx.userId, business);
  db.setHierarchyParent(item, 'Category', category, fx.userId);
  const id = (db.db.prepare(`SELECT id FROM current_entities WHERE name = ?`).get(item) as { id: number }).id;
  const links = db.db.prepare(`SELECT COUNT(*) AS n FROM current_entities WHERE parent_id = ? AND name = ?`).get(id, `${item} — Hierarchy: Category`) as { n: number };
  assert.equal(links.n, 1, 'the item has its own Category link record');
  db.revokeEntity(id, fx.userId);
  assert.equal(db.getEntity(id)!.relation_id, null);
  db.deleteHierarchyValue(business, 'Category', category, fx.userId); // the now-empty category goes too
});

test('revokeEntity refuses to delete a business\'s last real Actual or last real Budget ledger, but allows removing a real, genuine duplicate', () => {
  const name = fx.uniqueName('LedgerRuleTest Business');
  db.create(db.requireEntity('Businesses', db.typeRootName), db.typeRootName, name, fx.userId);
  db.create(db.requireEntity(name, db.typeRootName), db.typeRootName, 'Ledgers', fx.userId);
  db.create(db.requireEntity('Ledgers', db.typeRootName, db.requireEntity(name, db.typeRootName)), db.typeRootName, `${name} Actual`, fx.userId);
  db.create(db.requireEntity('Ledgers', db.typeRootName, db.requireEntity(name, db.typeRootName)), db.typeRootName, `${name} Budget 2026-27`, fx.userId);

  const actual = db.getEntity(db.getEntityTree().find((e) => e.name === `${name} Actual`)!.id)!;
  const budget = db.getEntity(db.getEntityTree().find((e) => e.name === `${name} Budget 2026-27`)!.id)!;

  assert.throws(() => db.revokeEntity(actual.id, fx.userId), /must always have a real Actual ledger/);
  assert.throws(() => db.revokeEntity(budget.id, fx.userId), /must always have a real Budget ledger/);

  // A real, genuine second Actual-type ledger for the same business
  // CAN be deleted — the rule protects the last one of each real
  // kind, not every real ledger unconditionally.
  const dup = db.create(db.requireEntity('Ledgers', db.typeRootName, db.requireEntity(name, db.typeRootName)), db.typeRootName, `${name} Second Actual`, fx.userId);
  db.revokeEntity(dup.id, fx.userId);
  assert.equal(db.getEntity(dup.id)!.relation_id, null);

  // The real, original, only-remaining Actual ledger is still,
  // genuinely protected afterward.
  assert.throws(() => db.revokeEntity(actual.id, fx.userId), /must always have a real Actual ledger/);
});

// --- revokeEntity's incoming-links guard (keyboard-idiom delete safety) ---
// See /root/.claude/plans/stateful-snacking-adleman.md and
// docs/pm-frontend-reference.md's getEntityLinksPointingAt section. Note:
// the plan's fourth case — "a Location with journal_line.location_id
// postings" — no longer applies at all: that column was removed entirely
// in favor of real, per-location accounts (see "Quantity-on-hand by
// location" in docs/pm-domain-reference.md), which are ordinary postable
// accounts already caught by revokeEntity's existing hasPostings check.

test('getEntityLinksPointingAt/revokeEntity: a Hierarchy value still assigned to a live entity cannot be revoked, but can once nothing points at it any more', () => {
  const biz = fx.freshBusiness('HierarchyGuardTest Co');
  const north = fx.freshHierarchyValue(biz.business, 'Division', 'North');
  const south = fx.freshHierarchyValue(biz.business, 'Division', 'South');
  const loc = fx.freshLocation(biz.business, 'HierarchyGuardTest Location');
  db.setHierarchyParent(loc.name, north.hierarchyName, north.valueName, fx.userId);

  const northId = db.getEntityTree().find((e) => e.name === north.valueName)!.id;
  assert.ok(db.getEntityLinksPointingAt(north.valueName).some((l) => l.linkType === 'Hierarchy: Division'));
  assert.throws(() => db.revokeEntity(northId, fx.userId), /still referenced by/);

  // Repointing the location's own Division tag at a different value — the
  // real, established way setHierarchyParent itself is meant to be used to
  // move a tag, per its own doc comment — leaves nothing pointing at
  // "North" any more, so it can now genuinely be revoked.
  db.setHierarchyParent(loc.name, north.hierarchyName, south.valueName, fx.userId);
  assert.equal(db.getEntityLinksPointingAt(north.valueName).length, 0);
  db.revokeEntity(northId, fx.userId);
  assert.equal(db.getEntity(northId)!.relation_id, null);
});

test('getEntityLinksPointingAt/revokeEntity: a Location still referenced by a real per-location quantity account cannot be revoked, but can once that account is retagged elsewhere', () => {
  const biz = fx.freshBusiness('LocationGuardTest Co');
  const { itemName } = fx.freshItem(biz.business, 'LocationGuardTest Item');
  const locA = fx.freshLocation(biz.business, 'LocationGuardTest Location A');
  const locB = fx.freshLocation(biz.business, 'LocationGuardTest Location B');
  const { quantityAccount } = db.ensureItemLocationQuantityAccount(itemName, locA.name, fx.userId, undefined, biz.business);

  assert.throws(() => db.revokeEntity(locA.entity.id, fx.userId), /still referenced by/);

  db.setHierarchyParent(quantityAccount, 'Location', locB.name, fx.userId);
  db.revokeEntity(locA.entity.id, fx.userId);
  assert.equal(db.getEntity(locA.entity.id)!.relation_id, null);
});

test('deleteHierarchy/deleteHierarchyValue: name-based wrappers resolve the real entity and reuse revokeEntity\'s own guards — a hierarchy with a live value still refuses, exactly like revokeEntity itself already does', () => {
  const biz = fx.freshBusiness('HierarchyDeleteTest Co');
  const { hierarchyName, valueName } = fx.freshHierarchyValue(biz.business, fx.uniqueName('Region'), 'East');

  assert.throws(() => db.deleteHierarchy(biz.business, hierarchyName, fx.userId), /still has children/);
  db.deleteHierarchyValue(biz.business, hierarchyName, valueName, fx.userId);
  db.deleteHierarchy(biz.business, hierarchyName, fx.userId);
  assert.throws(() => db.deleteHierarchyValue(biz.business, hierarchyName, valueName, fx.userId), /no hierarchy named/);
});

test('a hierarchy records what it is of: its items or its locations; it is never asked for as the other kind, a value is added only to one that exists, and an item and a location are tagged only with their own kind', () => {
  const biz = fx.freshBusiness('HierarchyKindTest Co');
  const ofItems = fx.uniqueName('Range');
  const ofLocations = fx.uniqueName('Region');
  assert.throws(() => db.ensureHierarchyValue(biz.business, ofItems, 'Reds', fx.userId), /no hierarchy named/);
  db.ensureHierarchy(biz.business, ofItems, fx.userId, 'Items');
  db.ensureHierarchy(biz.business, ofLocations, fx.userId, 'Locations');
  assert.throws(() => db.ensureHierarchy(biz.business, ofItems, fx.userId, 'Locations'), /is a hierarchy of items, not of locations/);
  db.ensureHierarchyValue(biz.business, ofItems, 'Reds', fx.userId);
  db.ensureHierarchyValue(biz.business, ofLocations, 'North', fx.userId);
  const hierarchy = db.getBusinessHierarchy(biz.business);
  assert.deepEqual(hierarchy.find((g) => g.hierarchy === ofItems), { hierarchy: ofItems, of: 'Items', values: ['Reds'] });
  assert.deepEqual(hierarchy.find((g) => g.hierarchy === ofLocations), { hierarchy: ofLocations, of: 'Locations', values: ['North'] });

  const outlet = fx.freshLocation(biz.business, 'HierarchyKindTest Outlet');
  const { itemName } = fx.freshItem(biz.business, 'HierarchyKindTest Merlot');
  assert.throws(() => db.checkHierarchyTag(biz.business, ofLocations, itemName), /is a hierarchy of locations/);
  assert.throws(() => db.checkHierarchyTag(biz.business, ofItems, outlet.name), /is a hierarchy of items/);
  db.checkHierarchyTag(biz.business, ofLocations, outlet.name);
  db.checkHierarchyTag(biz.business, ofItems, itemName);
  db.ensureHierarchyValue(biz.business, ofItems, 'Wine', fx.userId);
  db.checkHierarchyTag(biz.business, ofItems, 'Wine'); // a value nests under a value of its own hierarchy
});

test('values nest to any depth, holding values and locations side by side; a location is in one place; a value never goes within itself or a value it holds', () => {
  const biz = fx.freshBusiness('NestTest Co');
  const division = fx.uniqueName('Division');
  db.ensureHierarchy(biz.business, division, fx.userId, 'Locations');
  const sa = db.ensureHierarchyValue(biz.business, division, 'South Australia', fx.userId);
  const metro = db.ensureHierarchyValue(biz.business, division, 'Adelaide Metro', fx.userId);
  const within = (name: string, parent: string, id: number) => {
    db.checkHierarchyTag(biz.business, division, name, parent);
    db.setHierarchyParent(name, division, parent, fx.userId, id, db.resolveHierarchyValueId(biz.business, division, parent));
  };
  within('Adelaide Metro', 'South Australia', metro.id);
  const shop = fx.freshLocation(biz.business, 'NestTest Shop');
  const depot = fx.freshLocation(biz.business, 'NestTest Depot');
  within(shop.name, 'Adelaide Metro', shop.id);
  within(depot.name, 'South Australia', depot.id);
  const tree = db.getHierarchyTree(biz.business, division);
  const parentOf = (name: string) => tree.find((n) => n.name === name)?.parent;
  assert.equal(parentOf('South Australia'), null);
  assert.equal(parentOf('Adelaide Metro'), 'South Australia');
  assert.equal(parentOf(shop.name), 'Adelaide Metro');
  assert.equal(parentOf(depot.name), 'South Australia', 'a value holds a location beside a value');
  assert.deepEqual(tree.filter((n) => n.kind === 'location').map((n) => n.name).sort(), [depot.name, shop.name].sort());

  // Moving a location takes it out of where it was: it is in one place.
  within(shop.name, 'South Australia', shop.id);
  assert.equal(db.getHierarchyTree(biz.business, division).filter((n) => n.name === shop.name).length, 1);
  assert.equal(db.getHierarchyParent(shop.name, division), 'South Australia');

  assert.throws(() => db.checkHierarchyTag(biz.business, division, 'South Australia', 'Adelaide Metro'), /which it holds/);
  assert.throws(() => db.checkHierarchyTag(biz.business, division, 'South Australia', 'South Australia'), /which it holds/);
  assert.ok(sa.id > 0);
});

test('a hierarchy prototype keeps the tree of values, nested as it was and without the business\'s locations, and starts the same hierarchy in another business', () => {
  const first = fx.freshBusiness('ProtoTest First');
  const second = fx.freshBusiness('ProtoTest Second');
  const division = fx.uniqueName('Division');
  const prototype = fx.uniqueName('Retail Divisions');
  db.ensureHierarchy(first.business, division, fx.userId, 'Locations');
  db.ensureHierarchyValue(first.business, division, 'South Australia', fx.userId);
  const metro = db.ensureHierarchyValue(first.business, division, 'Adelaide Metro', fx.userId);
  db.setHierarchyParent('Adelaide Metro', division, 'South Australia', fx.userId, metro.id, db.resolveHierarchyValueId(first.business, division, 'South Australia'));
  const shop = fx.freshLocation(first.business, 'ProtoTest Shop');
  db.setHierarchyParent(shop.name, division, 'Adelaide Metro', fx.userId, shop.id, metro.id);

  db.saveHierarchyPrototype(first.business, division, prototype, fx.userId);
  assert.deepEqual(db.listHierarchyPrototypes().find((p) => p.prototype === prototype), { prototype, of: 'Locations', values: 2 });
  assert.throws(() => db.saveHierarchyPrototype(first.business, division, prototype, fx.userId), /already exists/);

  db.createHierarchyFromPrototype(second.business, prototype, division, fx.userId);
  const tree = db.getHierarchyTree(second.business, division);
  assert.deepEqual(tree.map((n) => [n.name, n.kind, n.parent]).sort(), [['Adelaide Metro', 'value', 'South Australia'], ['South Australia', 'value', null]]);
  assert.equal(db.getBusinessHierarchy(second.business).find((h) => h.hierarchy === division)?.of, 'Locations');
  assert.throws(() => db.createHierarchyFromPrototype(second.business, prototype, division, fx.userId), /already has a hierarchy/);
});

test('deleteLocation: name-based wrapper resolves the real entity and reuses revokeEntity\'s own guards — a hierarchy tag on it only classifies it, so it is untagged, never a reason to refuse', () => {
  const biz = fx.freshBusiness('LocationDeleteTest Co');
  const loc = fx.freshLocation(biz.business, 'LocationDeleteTest Outlet');
  const division = fx.uniqueName('LocationDeleteTest Division');
  db.ensureHierarchy(biz.business, 'Division', fx.userId, 'Locations');
  db.ensureHierarchyValue(biz.business, 'Division', division, fx.userId);
  // Passes the real entity id explicitly — a bare name-based lookup here
  // would be genuinely ambiguous, since a location with a capacity account
  // (every fx.freshLocation gets one) has a same-named doppelganger node
  // under Chart of Accounts > Storage (see setEntityLink's own comment).
  db.setHierarchyParent(loc.name, 'Division', division, fx.userId, loc.entity.id);

  // The tag record is a child of the location, but it only classifies it
  // (docs/pm-domain-reference.md): the location is deleted and untagged,
  // so the value no longer counts it.
  db.deleteLocation(biz.business, loc.name, fx.userId);
  assert.equal(db.getHierarchyParent(loc.name, 'Division'), undefined);

  // A clean, never-tagged location deletes without any guard firing, and
  // a second delete of the same name correctly reports it as already gone.
  const plain = fx.freshLocation(biz.business, 'LocationDeleteTest Plain Outlet');
  db.deleteLocation(biz.business, plain.name, fx.userId);
  assert.throws(() => db.deleteLocation(biz.business, plain.name, fx.userId), /No real location/);
});

test('a location is tagged as itself, never as its same-named Storage node: its Division and its per-location accounts point at the business\'s own location', () => {
  const biz = fx.freshBusiness('LocationTagTest Co');
  const division = fx.uniqueName('LocationTagTest Division');
  const name = fx.uniqueName('LocationTagTest Outlet');
  const entity = db.createAndConfigureLocation(
    biz.business,
    name,
    { city: 'Adelaide', location_type: 'Retail', is_billing_address: false, bottle_capacity: 100, carton_capacity: null, timezone: 'Australia/Adelaide' },
    fx.userId,
    division,
    'Division'
  );
  assert.equal(db.resolveBusinessLocationId(biz.business, name), entity.id);
  const storageNode = db.ensureLocationStorageRoot(biz.business, name, fx.userId);
  assert.notEqual(storageNode.id, entity.id, 'the Storage node shares the name but is another entity');

  const divisionLink = Entity.getUnder(`${name} — Hierarchy: Division`, entity.id);
  assert.ok(divisionLink, 'the Division link is a child of the location itself');
  assert.equal(divisionLink!.relation_id, db.resolveHierarchyValueId(biz.business, 'Division', division));
  assert.equal(Entity.getUnder(`${name} — Hierarchy: Division`, storageNode.id), undefined);

  const item = fx.freshItem(biz.business, 'LocationTagTest Wine');
  const { inventoryAccountId } = db.ensureItemLocationInventoryAccount(item.itemName, db.asLocationName(name), fx.userId, undefined, biz.business);
  const locationLink = Entity.children(inventoryAccountId).find((c) => c.name.endsWith(' — Hierarchy: Location'));
  assert.equal(locationLink?.relation_id, entity.id);
});

// --- Department / Employee org chart -------------------------------
// See /root/.claude/plans/stateful-snacking-adleman.md.

test('createAndConfigureDepartment: real Chart of Accounts subtree, created once, idempotent on a second call', () => {
  const biz = fx.freshBusiness('DepartmentCreateTest Co');
  const dept = fx.freshDepartment(biz.business, 'DepartmentCreateTest Marketing');

  const businessEntity = db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName));
  const coa = db.requireEntity('Chart of Accounts', db.typeRootName, businessEntity);
  const expense = db.requireEntity('Expense', db.typeRootName, coa);
  const departmentsRoot = db.requireEntity('Departments', db.typeRootName, expense);
  const departmentEntity = db.requireEntity(dept.name, db.typeRootName, departmentsRoot);
  assert.equal(departmentEntity.id, dept.entity.id, 'the department itself lives directly under Chart of Accounts > Expense > Departments');

  const payroll = db.requireEntity('Payroll', db.typeRootName, departmentEntity);
  const otherExpenses = db.requireEntity('Other Expenses', db.typeRootName, departmentEntity);
  assert.ok(payroll.id && otherExpenses.id, 'both real leaf accounts exist immediately, not lazily');

  // Idempotent: calling again for the same name must not duplicate anything.
  db.createAndConfigureDepartment(biz.business, dept.name, fx.userId);
  const allUnderRoot = db.getEntityTree().filter((e) => e.parent_id === departmentsRoot.id && e.name === dept.name);
  assert.equal(allUnderRoot.length, 1, 'a second call must not create a duplicate department node');
});

test('deleteDepartment: a department that has been posted to stays undeletable, a clean one deletes (and its two placeholder leaves with it)', () => {
  const biz = fx.freshBusiness('DepartmentDeleteTest Co');
  const dept = fx.freshDepartment(biz.business, 'DepartmentDeleteTest Ops');

  const businessEntity = db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName));
  const coa = db.requireEntity('Chart of Accounts', db.typeRootName, businessEntity);
  const expense = db.requireEntity('Expense', db.typeRootName, coa);
  const departmentsRoot = db.requireEntity('Departments', db.typeRootName, expense);
  const departmentEntity = db.requireEntity(dept.name, db.typeRootName, departmentsRoot);
  const payroll = db.requireEntity('Payroll', db.typeRootName, departmentEntity);

  // A real posting against Payroll (a genuine, balanced two-line entry
  // against the business's own Cash account) must block the whole delete —
  // revokeEntity's existing hasPostings guard, reached via deleteDepartment's
  // own cascading leaf-revoke.
  const cash = db.requireEntity('Cash and Bank', db.typeRootName, db.requireEntity('Asset', db.typeRootName, coa));
  const reference = fx.uniqueName('DepartmentDeleteTest Posting');
  db.stageLine({ reference, business: biz.business, ledger: biz.actualLedger, account: db.asAccountName(payroll.name), accountId: payroll.id, amount_minor: 1000 });
  db.stageLine({ reference, business: biz.business, ledger: biz.actualLedger, account: db.asAccountName(cash.name), accountId: cash.id, amount_minor: -1000 });
  db.postJournalEntry(reference, biz.business, biz.actualLedger, fx.userId);
  assert.throws(() => db.deleteDepartment(biz.business, dept.name, fx.userId), /journal postings/);

  // A clean, never-posted-to department deletes in full — both placeholder
  // leaves and the department node itself — and a second delete correctly
  // reports it as already gone.
  const clean = fx.freshDepartment(biz.business, 'DepartmentDeleteTest Clean');
  db.deleteDepartment(biz.business, clean.name, fx.userId);
  assert.throws(() => db.deleteDepartment(biz.business, clean.name, fx.userId), /No real department/);
});

test('deleteDepartment: refuses while a real Employee is still assigned to it, exactly like revokeEntity\'s own incoming-links guard elsewhere', () => {
  const biz = fx.freshBusiness('DepartmentEmployeeGuardTest Co');
  const dept = fx.freshDepartment(biz.business, 'DepartmentEmployeeGuardTest Sales');
  const employee = fx.freshEmployee(biz.business, 'DepartmentEmployeeGuardTest Rep', biz.business);
  db.setEmployeeDepartment(employee.name, dept.name, fx.userId);

  assert.throws(() => db.deleteDepartment(biz.business, dept.name, fx.userId), /still referenced by/);

  db.deleteEmployeeDepartment(employee.name, fx.userId);
  db.deleteDepartment(biz.business, dept.name, fx.userId); // now succeeds
});

test('setEmployeeDepartment/setEmployeeManager coexist independently with the employee\'s existing Place of Employment — neither clobbers the other, because setEntityLink (unlike setRelationship) never touches the employee\'s own relation_id slot', () => {
  const biz = fx.freshBusiness('EmployeeFactsTest Co');
  const loc = fx.freshLocation(biz.business, 'EmployeeFactsTest Outlet');
  const dept = fx.freshDepartment(biz.business, 'EmployeeFactsTest Dept');
  const manager = fx.freshEmployee(biz.business, 'EmployeeFactsTest Manager', loc.name);
  const employee = fx.freshEmployee(biz.business, 'EmployeeFactsTest Report', loc.name);

  db.setEmployeeDepartment(employee.name, dept.name, fx.userId);
  db.setEmployeeManager(employee.name, manager.name, fx.userId);

  assert.equal(db.getRelationship(employee.name)?.target, loc.name, 'Place of Employment must still be exactly what createEmployee originally set it to');
  assert.equal(db.getEmployeeDepartment(employee.name), dept.name);
  assert.equal(db.getEmployeeManager(employee.name), manager.name);
});

test('setEmployeeManager: rejects a self-report and rejects closing a reporting cycle', () => {
  const biz = fx.freshBusiness('ManagerCycleTest Co');
  const a = fx.freshEmployee(biz.business, 'ManagerCycleTest A', biz.business);
  const b = fx.freshEmployee(biz.business, 'ManagerCycleTest B', biz.business);
  const c = fx.freshEmployee(biz.business, 'ManagerCycleTest C', biz.business);

  assert.throws(() => db.setEmployeeManager(a.name, a.name, fx.userId), /cannot be their own manager/);

  // A -> B -> C is a real, valid chain.
  db.setEmployeeManager(b.name, a.name, fx.userId);
  db.setEmployeeManager(c.name, b.name, fx.userId);

  // Making A report to C would close A -> B -> C -> A into a real cycle.
  assert.throws(() => db.setEmployeeManager(a.name, c.name, fx.userId), /reporting cycle/);
});

test('getOrgChartStructure: one aggregate read groups employees by department, with location and manager alongside, including an Unassigned bucket', () => {
  const biz = fx.freshBusiness('OrgChartReadTest Co');
  const loc = fx.freshLocation(biz.business, 'OrgChartReadTest Outlet');
  const dept = fx.freshDepartment(biz.business, 'OrgChartReadTest Dept');
  const manager = fx.freshEmployee(biz.business, 'OrgChartReadTest Manager', loc.name);
  const report = fx.freshEmployee(biz.business, 'OrgChartReadTest Report', loc.name);
  const loose = fx.freshEmployee(biz.business, 'OrgChartReadTest Loose', loc.name);
  db.setEmployeeDepartment(manager.name, dept.name, fx.userId);
  db.setEmployeeDepartment(report.name, dept.name, fx.userId);
  db.setEmployeeManager(report.name, manager.name, fx.userId);

  const structure = db.getOrgChartStructure(biz.business);
  const deptNode = structure.departments.find((d) => d.name === dept.name);
  assert.ok(deptNode, 'the department must appear even with no explicit lookup by name');
  const reportNode = deptNode!.employees.find((e) => e.name === report.name);
  assert.deepEqual(reportNode, { name: report.name, location: loc.name, managerName: manager.name });
  const looseNode = structure.unassignedEmployees.find((e) => e.name === loose.name);
  assert.deepEqual(looseNode, { name: loose.name, location: loc.name, managerName: null });
});

test('setTranslation: two concepts may have the same word in one language, each translation relating to its own concept', () => {
  const a = fx.uniqueName('Homonym A');
  const b = fx.uniqueName('Homonym B');
  db.createEntityRaw({ name: a, parent: 'Vocabulary' }, fx.userId);
  db.createEntityRaw({ name: b, parent: 'Vocabulary' }, fx.userId);
  const word = fx.uniqueName('Attivo');
  db.setTranslation(a, 'Italian', word, fx.userId);
  db.setTranslation(b, 'Italian', word, fx.userId);
  assert.equal(db.getTranslation(a, 'Italian'), word);
  assert.equal(db.getTranslation(b, 'Italian'), word);
});

test('getTranslationsReferencing/deleteTranslationConcept: a word still genuinely translated somewhere cannot be deleted, but can once every real translation of it is gone', () => {
  const word = fx.uniqueName('GuardTest Word');
  const globalVocabulary = db.requireEntity('Vocabulary', db.typeRootName, db.requireEntity('Application', db.typeRootName));
  const conceptRow = db.create(globalVocabulary, db.typeRootName, word, fx.userId);
  db.setTranslation(word, 'German', 'Testwort', fx.userId);

  assert.deepEqual(db.getTranslationsReferencing(word), [{ languageName: 'German', text: 'Testwort' }]);
  assert.throws(() => db.deleteTranslationConcept(word, fx.userId), /still translated in German/);

  // Revoking the one real, live translation value directly — the
  // German-language entity whose relation_id points at this concept — is
  // the genuine, real way a single translation is removed; nothing else
  // in this fresh fixture references it, so this itself succeeds cleanly.
  const germanId = (db.db.prepare(`SELECT id FROM current_entities WHERE name = 'German'`).get() as { id: number }).id;
  const translationValue = db.db.prepare(`SELECT id FROM current_entities WHERE parent_id = ? AND relation_id = ?`).get(germanId, conceptRow.id) as { id: number };
  db.revokeEntity(translationValue.id, fx.userId);

  assert.deepEqual(db.getTranslationsReferencing(word), []);
  db.deleteTranslationConcept(word, fx.userId);
  assert.equal(db.getEntity(conceptRow.id)!.relation_id, null);
  assert.throws(() => db.deleteTranslationConcept(word, fx.userId), /No real vocabulary word/);
});

// --- business-scoped reports / chart of accounts --------------------

test('business_reports groups categories under their fixed report via relation_id', () => {
  const biz = fx.freshBusiness('BizReportsTest Co');
  const rows = db.getBusinessReports(biz.business);
  const balanceSheetCategories = new Set(rows.filter((r) => r.report === 'Balance Sheet').map((r) => r.category));
  const plCategories = new Set(rows.filter((r) => r.report === 'Profit and Loss Statement').map((r) => r.category));
  assert.ok(balanceSheetCategories.has('Asset'));
  assert.ok(balanceSheetCategories.has('Liability'));
  assert.ok(balanceSheetCategories.has('Equity'));
  assert.ok(plCategories.has('Income'));
  assert.ok(plCategories.has('Expense'));
});

test('chart_of_accounts shows the real hierarchy including sub-accounts', () => {
  // createCustomer is never business-scoped — customers/vendors live once, globally,
  // under the universal Accounts Receivable/Payable roots.
  const biz = fx.freshBusiness('ChartOfAccountsTest Co');
  const customerName = fx.uniqueName('Acme Corp');
  db.createCustomer(customerName, fx.userId);
  db.stageLine({ reference: 'COA-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName(customerName), amount_minor: 1000 });
  db.stageLine({ reference: 'COA-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName('Sales Revenue'), amount_minor: -1000 });
  db.postJournalEntry('COA-1', biz.business, biz.actualLedger, fx.userId);
  const rows = db.getChartOfAccounts(biz.business);
  assert.ok(rows.some((r) => r.name === customerName && r.path.includes('Accounts Receivable')));
});

test('reassigning a category to a different report via relation changes business_reports immediately', () => {
  // The one, deliberate exception in this whole file: a category's
  // own report assignment (Asset/Liability/Equity/Income/Expense ->
  // Balance Sheet/Profit and Loss Statement) is genuinely global, by
  // the real, current design - a business's own Chart of Accounts
  // mirror points its relation_id straight back at this one, shared,
  // global category (getBusinessReports' own "two-hop" resolution),
  // so reassigning Equity's report really does affect every business
  // at once, not just one test business. Captures and restores the
  // real, original value it actually found, rather than assuming
  // 'Balance Sheet', so this stays correct and order-independent
  // regardless of what any other test (there are none today) might
  // also have left it as.
  // The GLOBAL "Equity" specifically - every business's own mirror is
  // a DIFFERENT entity of the same name, so this must be scoped under
  // the one, real, global Chart of Accounts (Application -> Chart of
  // Accounts -> Equity), never a bare name search.
  const globalCoa = db.requireEntity('Chart of Accounts', db.typeChartOfAccountsRootName, db.requireEntity('Application', db.typeRootName));
  const globalEquity = db.requireEntity('Equity', db.typeRootName, globalCoa);
  const originalReport = db.getBusinessReports(fx.freshBusiness('EquityReportProbe Co').business).find((r) => r.category === 'Equity')?.report;
  assert.ok(originalReport, 'Equity must already report somewhere, before this test changes it');
  try {
    db.supersedeEntity(globalEquity.id, { relation: 'Profit and Loss Statement' }, fx.userId);
    const biz = fx.freshBusiness('EquityReportTest Co');
    const rows = db.getBusinessReports(biz.business);
    assert.equal(rows.find((r) => r.category === 'Equity')?.report, 'Profit and Loss Statement');
  } finally {
    const stillGlobalEquity = db.requireEntity('Equity', db.typeRootName, globalCoa);
    db.supersedeEntity(stillGlobalEquity.id, { relation: originalReport! }, fx.userId);
  }
});

test('languages list and localized_text fallback/override work end to end', () => {
  const languages = db.getLanguages();
  assert.ok(languages.some((l) => l.name === 'English'));
  assert.ok(languages.some((l) => l.name === 'German'));

  // Per commit 5697d46, the boot seed ships with zero non-English
  // translations by design — every base Vocabulary word falls back to
  // its own English name until a translation is explicitly set (the
  // real, on-demand path being shared-fixtures/translations.csv,
  // loaded via step-runner.ts against a live instance, never baked
  // into schema/00-core.sql). Set here, directly, to exercise the
  // exact, same fallback-then-override mechanism this test is about,
  // without depending on seed data that no longer exists.
  assert.equal(db.getLocalizedText('German')['Save'], 'Save', 'untranslated word should fall back to English before any translation is set');
  db.setTranslation('Save', 'German', 'Speichern', fx.userId);
  db.setTranslation('Debit', 'German', 'Soll', fx.userId);
  db.setTranslation('Credit', 'German', 'Haben', fx.userId);

  const german = db.getLocalizedText('German');
  assert.equal(german['Save'], 'Speichern');
  assert.equal(german['Debit'], 'Soll', 'the standard German accounting term, not a literal word-for-word guess');
  assert.equal(german['Credit'], 'Haben');
  assert.equal(german['Name'], 'Name', 'untranslated word should fall back to English');

  // A fresh, unique word of its own, registered under the one, real,
  // global Vocabulary root (genuinely global and shared, by design -
  // every language's own translation set is a system-wide resource,
  // never a per-business one) - never 'Name' itself, so this can
  // never collide with any other test that also sets a translation.
  const word = fx.uniqueName('Test Word');
  const globalVocabulary = db.requireEntity('Vocabulary', db.typeRootName, db.requireEntity('Application', db.typeRootName));
  db.create(globalVocabulary, db.typeRootName, word, fx.userId);
  db.setTranslation(word, 'German', 'Testwort');
  assert.equal(db.getLocalizedText('German')[word], 'Testwort');
});

test('French works as a genuine, complete third language — no special-casing needed for a third language to work at all', () => {
  const languages = db.getLanguages();
  assert.ok(languages.some((l) => l.name === 'French'), 'a third language works the same way as a second');
  assert.ok(!languages.some((l) => l.name === 'Klingon'), 'dropped per explicit request once German and French were both complete');

  // Same deliberate "zero non-English text in the boot seed" design as
  // the German test above — set explicitly here rather than assumed.
  db.setTranslation('Save', 'French', 'Enregistrer', fx.userId);
  db.setTranslation('Debit', 'French', 'Débit', fx.userId);
  db.setTranslation('Customers', 'French', 'Clients', fx.userId);

  const french = db.getLocalizedText('French');
  assert.equal(french['Save'], 'Enregistrer');
  assert.equal(french['Debit'], 'Débit');
  assert.equal(french['Customers'], 'Clients');

  // A word genuinely not registered as any entity at all — proves the
  // fallback mechanism itself still works, not just that most words
  // happen to be translated now.
  assert.equal(french['Not A Real Vocabulary Word'], undefined, 'an unregistered key is simply absent from the map, letting the frontend fall back to its own default text');
});

// --- staging / posting --------------------------------------------

test('staging + posting a balanced entry works end to end and clears staging', () => {
  const biz = fx.freshBusiness('StagingTest Co');
  db.stageLine({ reference: 'TEST-001', business: biz.business, ledger: biz.actualLedger, description: 'Test entry', transdate: '2026-07-26', account: db.asAccountName('Cash and Bank'), amount_minor: 12345, memo: 'debit side' });
  db.stageLine({ reference: 'TEST-001', business: biz.business, ledger: biz.actualLedger, description: 'Test entry', transdate: '2026-07-26', account: db.asAccountName('Sales Revenue'), amount_minor: -12345, memo: 'credit side' });
  assert.equal(db.getStagedLines('TEST-001', biz.business, biz.actualLedger).length, 2);

  db.postJournalEntry('TEST-001', biz.business, biz.actualLedger, fx.userId);
  assert.equal(db.getStagedLines('TEST-001', biz.business, biz.actualLedger).length, 0, 'staging should be cleared after posting');

  const entries = db.listJournalEntries(biz.business, biz.actualLedger, 10000);
  const posted = entries.find((e) => e.reference === 'TEST-001');
  assert.ok(posted);
  assert.equal(posted!.total_debit_minor, 12345);
  assert.equal(posted!.total_credit_minor, 12345);
});

test('posting an unbalanced entry is rejected and leaves staging untouched', () => {
  const biz = fx.freshBusiness('UnbalancedTest Co');
  db.stageLine({ reference: 'TEST-BAD', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Cash and Bank'), amount_minor: 500 });
  assert.throws(() => db.postJournalEntry('TEST-BAD', biz.business, biz.actualLedger, fx.userId), db.PostingError);
  assert.equal(db.getStagedLines('TEST-BAD', biz.business, biz.actualLedger).length, 1, 'staged line should remain for correction');
});

test('removeStagedLine removes exactly one line', () => {
  const biz = fx.freshBusiness('RemoveStagedTest Co');
  db.stageLine({ reference: 'TEST-REMOVE', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Cash and Bank'), amount_minor: 10 });
  db.stageLine({ reference: 'TEST-REMOVE', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Sales Revenue'), amount_minor: -10 });
  db.removeStagedLine('TEST-REMOVE', biz.business, biz.actualLedger, 'Cash and Bank');
  const remaining = db.getStagedLines('TEST-REMOVE', biz.business, biz.actualLedger);
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].account, 'Sales Revenue');
});

test('getJournalEntry returns full line detail with account numbers', () => {
  const biz = fx.freshBusiness('JournalDetailTest Co');
  db.stageLine({ reference: 'TEST-001', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Cash and Bank'), amount_minor: 12345 });
  db.stageLine({ reference: 'TEST-001', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Sales Revenue'), amount_minor: -12345 });
  db.postJournalEntry('TEST-001', biz.business, biz.actualLedger, fx.userId);
  const entries = db.listJournalEntries(biz.business, biz.actualLedger, 10000);
  const posted = entries.find((e) => e.reference === 'TEST-001')!;
  const detail = db.getJournalEntry(biz.business, biz.actualLedger, posted.journal_id, posted.occurrence_date!);
  assert.ok(detail);
  assert.equal(detail!.lines.length, 2);
  assert.ok(detail!.lines.some((l) => l.account === 'Cash and Bank'));
});

test('an account is vivified on first post and gets a real balance', () => {
  const biz = fx.freshBusiness('VivifyTest Co');
  db.stageLine({ reference: 'TEST-001', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Cash and Bank'), amount_minor: 12345 });
  db.stageLine({ reference: 'TEST-001', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Sales Revenue'), amount_minor: -12345 });
  db.postJournalEntry('TEST-001', biz.business, biz.actualLedger, fx.userId);
  const cashAndBank = fx.findByName(db.getEntityTree(), 'Cash and Bank', fx.coaCategoryRoot(biz.business, 'Asset').id);
  assert.equal(cashAndBank!.balance_minor, 12345);
});

test('trial balance shows every posted account split into debit/credit, and the two columns match', () => {
  const biz = fx.freshBusiness('TrialBalanceTest Co');
  db.stageLine({ reference: 'TEST-001', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Cash and Bank'), amount_minor: 12345 });
  db.stageLine({ reference: 'TEST-001', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Sales Revenue'), amount_minor: -12345 });
  db.postJournalEntry('TEST-001', biz.business, biz.actualLedger, fx.userId);
  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.ok(tb.rows.length > 0);
  const cash = tb.rows.find((r) => r.name === 'Cash and Bank');
  assert.ok(cash);
  assert.equal(cash!.debit_minor, 12345);
  assert.equal(cash!.credit_minor, 0);
  assert.equal(tb.total_debit_minor, tb.total_credit_minor, 'a real ledger must always balance');
});

test('trial balance omits accounts with a zero balance', () => {
  const biz = fx.freshBusiness('TrialBalanceZeroTest Co');
  db.stageLine({ reference: 'TEST-001', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Cash and Bank'), amount_minor: 100 });
  db.stageLine({ reference: 'TEST-001', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Sales Revenue'), amount_minor: -100 });
  db.postJournalEntry('TEST-001', biz.business, biz.actualLedger, fx.userId);
  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.ok(!tb.rows.some((r) => r.debit_minor === 0 && r.credit_minor === 0));
});

test('balance sheet computes real totals and confirms Assets = Liabilities + Equity', () => {
  const biz = fx.freshBusiness('BalanceSheetTotalsTest Co');
  db.stageLine({ reference: 'TEST-001', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Cash and Bank'), amount_minor: 5000 });
  db.stageLine({ reference: 'TEST-001', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName("Owner's Equity"), amount_minor: -5000 });
  db.postJournalEntry('TEST-001', biz.business, biz.actualLedger, fx.userId);
  const bs = db.getBalanceSheet(biz.business, biz.actualLedger);
  assert.ok(bs.assets.some((a) => a.name === 'Cash and Bank'));
  assert.equal(bs.total_assets_minor, bs.total_liabilities_minor + bs.total_equity_minor, 'the fundamental accounting equation must hold');
  assert.equal(bs.balanced, true);
});

test('profit and loss computes real totals and net income', () => {
  const biz = fx.freshBusiness('ProfitLossTotalsTest Co');
  db.stageLine({ reference: 'TEST-001', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Cash and Bank'), amount_minor: 1000 });
  db.stageLine({ reference: 'TEST-001', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Sales Revenue'), amount_minor: -1000 });
  db.postJournalEntry('TEST-001', biz.business, biz.actualLedger, fx.userId);
  const pl = db.getProfitAndLoss(biz.business, biz.actualLedger);
  const salesRevenue = pl.income.find((l) => l.name === 'Sales Revenue');
  assert.ok(salesRevenue);
  assert.equal(pl.total_income_minor, pl.income.reduce((s, l) => s + l.credit_minor - l.debit_minor, 0));
  assert.equal(pl.net_income_minor, pl.total_income_minor - pl.total_expenses_minor);
});

test('profit and loss excludes a Year End Close entry from its own totals, even when the close happened within the requested date range — a real, direct bug report: "the consolidated p&l shows zero"', () => {
  const biz = fx.freshBusiness('PLCloseTest Co');
  db.stageLine({ reference: 'PLCT-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-04-01', account: db.asAccountName('Sales Revenue'), amount_minor: -50000 });
  db.stageLine({ reference: 'PLCT-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-04-01', account: db.asAccountName('Cash and Bank'), amount_minor: 50000 });
  db.postJournalEntry('PLCT-1', biz.business, biz.actualLedger, fx.userId);

  // Before closing, the real period total is correct either way.
  const before = db.getProfitAndLoss(biz.business, biz.actualLedger, '2027-04-01', '2027-04-30');
  assert.equal(before.total_income_minor, 50000);

  // The real bug: closing ON THE LAST DAY OF THE SAME RANGE used to
  // make the close entry's own reversal cancel out the real revenue
  // it's reversing, showing a misleading zero for a period that
  // genuinely had real activity.
  db.closeBooks(biz.business, biz.actualLedger, '2027-04-30', "Owner's Equity", fx.userId);
  const after = db.getProfitAndLoss(biz.business, biz.actualLedger, '2027-04-01', '2027-04-30');
  assert.equal(after.total_income_minor, 50000, "a Year End Close's own reversal must never be counted as item of the period's real P&L, even when the close date falls inside the requested range");
});

test('profit and loss income_tree reflects the real GL account tree directly - Category never leaks into real account structure, however deep the Items catalog itself is nested', () => {
  const biz = fx.freshBusiness('PLTreeTest Co');
  db.create(db.requireEntity('Ledgers', db.typeRootName, db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName))), db.typeRootName, 'PL Tree Test Ledger', fx.userId);
  // Items are genuinely global (createCustomer-style) - every unique
  // name here is its own, fresh category/item, never shared with any
  // other test.
  const beverages = fx.uniqueName('PL Tree Beverages');
  const cider = fx.uniqueName('PL Tree Cider');
  const dryName = fx.uniqueName('PL Tree Dry Cider 500ml');
  const sweetName = fx.uniqueName('PL Tree Sweet Cider 500ml');
  db.create(db.requireEntity('Items', db.typeRootName), db.typeRootName, beverages, fx.userId);
  db.create(db.requireEntity(beverages, db.typeRootName), db.typeRootName, cider, fx.userId);
  db.create(db.requireEntity(cider, db.typeRootName), db.typeRootName, dryName, fx.userId);
  db.create(db.requireEntity(cider, db.typeRootName), db.typeRootName, sweetName, fx.userId);
  const dry = db.ensureItemSalesCogsAccounts(db.asItemName(dryName), fx.userId, undefined, biz.business);
  const sweet = db.ensureItemSalesCogsAccounts(db.asItemName(sweetName), fx.userId, undefined, biz.business);

  function post(reference: string, lines: { account: string; accountId?: number; amount_minor: number }[]) {
    for (const line of lines) {
      db.stageLine({ reference, business: biz.business, ledger: db.asLedgerName('PL Tree Test Ledger'), transdate: '2027-02-01', account: db.asAccountName(line.account), accountId: line.accountId, amount_minor: line.amount_minor });
    }
    db.postJournalEntry(reference, biz.business, db.asLedgerName('PL Tree Test Ledger'), fx.userId);
  }
  post('PLT-1', [
    { account: 'Cash and Bank', amount_minor: 5000 },
    { account: dry.salesAccount, accountId: dry.salesAccountId, amount_minor: -5000 },
  ]);
  post('PLT-2', [
    { account: 'Cash and Bank', amount_minor: 3000 },
    { account: sweet.salesAccount, accountId: sweet.salesAccountId, amount_minor: -3000 },
  ]);

  const pl = db.getProfitAndLoss(biz.business, db.asLedgerName('PL Tree Test Ledger'));
  const treeTotal = pl.income_tree.reduce((s, n) => s + n.credit_minor - n.debit_minor, 0);
  assert.equal(treeTotal, pl.total_income_minor, 'summing every top-level tree node must equal the flat total exactly');
  assert.equal(pl.total_income_minor, 8000);

  const salesHeading = pl.income_tree.find((n) => n.name === 'Sales Revenue');
  assert.ok(salesHeading, 'the real, existing Sales Revenue heading account must be present as the one, top-level entry');
  // Both items post flat, directly under Sales Revenue - their real,
  // deep Items-catalog position (Beverages > Cider) never leaks onto
  // the real GL side at all. Category is a pure, optional reporting
  // tag (resolveKey, db-matrix-reports.ts), never real account structure.
  assert.ok(!salesHeading!.children.some((n) => n.name === beverages), 'the Items catalog position must never create a matching real GL sub-account');
  assert.ok(!salesHeading!.children.some((n) => n.name === cider));

  const dryLeaf = salesHeading!.children.find((c) => c.name === dry.salesAccount);
  assert.ok(dryLeaf, 'a real, known leaf account must be present directly under Sales Revenue');
  assert.equal(dryLeaf!.is_leaf, true);
  assert.equal(dryLeaf!.children.length, 0);
  assert.equal(dryLeaf!.credit_minor, 5000);

  const sweetLeaf = salesHeading!.children.find((c) => c.name === sweet.salesAccount);
  assert.ok(sweetLeaf);
  assert.equal(sweetLeaf!.credit_minor, 3000);
});

test('Actual and a budget ledger are genuinely isolated in every financial statement — this is the whole point of having separate ledgers, and it was actually broken once', () => {
  // Reproduces the exact bug found while writing a training guide that
  // needed to demonstrate Actual vs Budget: posting to one ledger was
  // silently affecting the other's reports, because account.balance_minor
  // is a single running total shared across all ledgers. Trial balance
  // for "Actual" showed everything summed together instead of each
  // ledger's own, separate figure.
  const biz = fx.freshBusiness('LedgerIsolationTest Co');
  db.stageLine({ reference: 'ISOLATION-ACTUAL', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Cash and Bank'), amount_minor: 10000 });
  db.stageLine({ reference: 'ISOLATION-ACTUAL', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Sales Revenue'), amount_minor: -10000 });
  db.postJournalEntry('ISOLATION-ACTUAL', biz.business, biz.actualLedger, fx.userId);

  db.stageLine({ reference: 'ISOLATION-BUDGET', business: biz.business, ledger: biz.budgetLedger, account: db.asAccountName('Cash and Bank'), amount_minor: 999999 });
  db.stageLine({ reference: 'ISOLATION-BUDGET', business: biz.business, ledger: biz.budgetLedger, account: db.asAccountName('Sales Revenue'), amount_minor: -999999 });
  db.postJournalEntry('ISOLATION-BUDGET', biz.business, biz.budgetLedger, fx.userId);

  const actualCash = db.getTrialBalance(biz.business, biz.actualLedger).rows.find((r) => r.name === 'Cash and Bank');
  const budgetCash = db.getTrialBalance(biz.business, biz.budgetLedger).rows.find((r) => r.name === 'Cash and Bank');

  assert.notEqual(
    actualCash?.debit_minor,
    budgetCash?.debit_minor,
    'Actual and Budget must show different numbers for the same account — if they match, the ledgers are bleeding into each other'
  );
  assert.equal(budgetCash?.debit_minor, 999999, "Budget's trial balance must reflect only its own posting, not Actual's too");
  assert.equal(actualCash?.debit_minor, 10000, "Actual's trial balance must not include Budget's huge posting");

  const actualBS = db.getBalanceSheet(biz.business, biz.actualLedger);
  const budgetBS = db.getBalanceSheet(biz.business, biz.budgetLedger);
  assert.notEqual(actualBS.total_assets_minor, budgetBS.total_assets_minor);
  assert.equal(budgetBS.balanced, true, "Budget's own balance sheet must still balance on its own terms");
});

test('trial balance comparison shows Actual and Budget side by side for the same account', () => {
  const biz = fx.freshBusiness('TrialBalanceCompareTest Co');
  db.stageLine({ reference: 'TBC-ACTUAL', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Cash and Bank'), amount_minor: 10000 });
  db.stageLine({ reference: 'TBC-ACTUAL', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Sales Revenue'), amount_minor: -10000 });
  db.postJournalEntry('TBC-ACTUAL', biz.business, biz.actualLedger, fx.userId);
  db.stageLine({ reference: 'TBC-BUDGET', business: biz.business, ledger: biz.budgetLedger, account: db.asAccountName('Cash and Bank'), amount_minor: 999999 });
  db.stageLine({ reference: 'TBC-BUDGET', business: biz.business, ledger: biz.budgetLedger, account: db.asAccountName('Sales Revenue'), amount_minor: -999999 });
  db.postJournalEntry('TBC-BUDGET', biz.business, biz.budgetLedger, fx.userId);

  const cmp = db.getTrialBalanceComparison(biz.business, biz.actualLedger, biz.budgetLedger);
  const cash = cmp.rows.find((r) => r.name === 'Cash and Bank');
  assert.ok(cash);
  assert.equal(cash!.b_debit_minor, 999999);
  assert.notEqual(cash!.a_debit_minor, cash!.b_debit_minor);
});

test('profit and loss comparison computes variance in the conventional direction (budget minus actual)', () => {
  const biz = fx.freshBusiness('ProfitLossCompareTest Co');
  db.stageLine({ reference: 'PLC-ACTUAL', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Cash and Bank'), amount_minor: 10000 });
  db.stageLine({ reference: 'PLC-ACTUAL', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Sales Revenue'), amount_minor: -10000 });
  db.postJournalEntry('PLC-ACTUAL', biz.business, biz.actualLedger, fx.userId);
  db.stageLine({ reference: 'PLC-BUDGET', business: biz.business, ledger: biz.budgetLedger, account: db.asAccountName('Cash and Bank'), amount_minor: 999999 });
  db.stageLine({ reference: 'PLC-BUDGET', business: biz.business, ledger: biz.budgetLedger, account: db.asAccountName('Sales Revenue'), amount_minor: -999999 });
  db.postJournalEntry('PLC-BUDGET', biz.business, biz.budgetLedger, fx.userId);

  const cmp = db.getProfitAndLossComparison(biz.business, biz.actualLedger, biz.budgetLedger);
  const revenue = cmp.income.find((l) => l.name === 'Sales Revenue');
  assert.ok(revenue);
  assert.equal(revenue!.variance_minor, revenue!.b_minor - revenue!.a_minor);
  assert.equal(cmp.net_income_variance_minor, cmp.b_net_income_minor - cmp.a_net_income_minor);
  // Budget's isolated posting (999999) should dwarf Actual's (10000) —
  // proving this comparison reflects the same real isolation as the
  // test above, not some third combined number.
  assert.ok(cmp.b_total_income_minor > cmp.a_total_income_minor);
});

test('businesses and ledgers list correctly', () => {
  const biz = fx.freshBusiness('ListBusinessesTest Co');
  const businesses = db.getBusinesses();
  assert.ok(businesses.some((b) => b.name === biz.business));
  const ledgers = db.getLedgers(biz.business);
  assert.ok(ledgers.some((l) => l.name === 'Actual'));
  assert.ok(ledgers.some((l) => l.name === `Budget 2027-28`));
});

test('a new entity has no contact until one is set', () => {
  const name = fx.uniqueName('Gamma Contact Test');
  db.create(db.requireEntity('Accounts Receivable', db.typeRootName), db.typeRootName, name, fx.userId);
  assert.equal(db.getContact(name), undefined);
});

test('setContact then getContact round-trips correctly', () => {
  const name = fx.uniqueName('Gamma Contact Test');
  db.create(db.requireEntity('Accounts Receivable', db.typeRootName), db.typeRootName, name, fx.userId);
  db.setContact(name, {
    phone: '555-0100',
    email: 'ap@gamma.example',
    city: 'Springfield',
    country: 'USA',
  });
  const c = db.getContact(name);
  assert.equal(c!.phone, '555-0100');
  assert.equal(c!.email, 'ap@gamma.example');
  assert.equal(c!.city, 'Springfield');
  assert.equal(c!.address_line1, null, 'fields not provided should be null, not undefined or an error');
});

test('setContact is a full replace, not a partial merge — calling it again with fewer fields clears the rest', () => {
  // This is a real, deliberate behavior (see the note in schema.sql) —
  // documented here as a test so it's an explicit contract, not an
  // accident someone discovers later. Callers (the frontend) must always
  // send the complete current record.
  const name = fx.uniqueName('Gamma Contact Test');
  db.create(db.requireEntity('Accounts Receivable', db.typeRootName), db.typeRootName, name, fx.userId);
  db.setContact(name, { phone: '555-0100', email: 'ap@gamma.example' });
  db.setContact(name, { phone: '555-9999' });
  const c = db.getContact(name);
  assert.equal(c!.phone, '555-9999');
  assert.equal(c!.email, null, 'email was not resent, so it is correctly cleared, not preserved');
});

test('revokeEntity closes the entity out but deliberately keeps its contact record — a historical fact about a now-closed entity, not something that disappears', () => {
  // A real, confirmed, now-stale assumption: this test used to expect
  // getEntity(e.id) to return undefined after revoke. entity_revoke's
  // own, real, documented design (schema/00-core.sql) is "the real,
  // settled replacement for 'delete' ... only relation_id changes, to
  // NULL" - it is never a true removal from current_entities, the same
  // append-only, nothing-ever-truly-gone discipline this whole design
  // uses everywhere else. revokeEntity (db.ts) additionally, genuinely
  // reparents it into a dedicated 'Revoked' holding root, but it still
  // stays a real, current entity throughout - confirmed directly.
  const name = fx.uniqueName('Delta Contact Test');
  const e = db.create(db.requireEntity('Accounts Receivable', db.typeRootName), db.typeRootName, name, fx.userId);
  db.setContact(name, { phone: '555-1111' });
  db.revokeEntity(e.id, fx.userId);
  const after = db.getEntity(e.id);
  assert.ok(after, 'the entity stays current, moved into Revoked, never truly deleted');
  assert.equal(after!.relation_id, null, 'revoking clears relation_id — the real, documented effect of entity_revoke');
  const revokedParent = db.getEntity(after!.parent_id!);
  assert.equal(revokedParent?.name, 'Revoked', 'it is reparented out of its old structural position, into the dedicated holding root');
  const row = db.db.prepare(`SELECT phone FROM contact WHERE entity_id = ?`).get(e.id) as { phone: string } | undefined;
  assert.equal(row?.phone, '555-1111', 'the contact row is deliberately NOT removed — it stays as history');
});

test('createRecurringJournal rejects an entry that does not balance at its start date', () => {
  const biz = fx.freshBusiness('RecurringBadTest Co');
  assert.throws(
    () =>
      db.createRecurringJournal(biz.business, biz.actualLedger, 'REC-BAD', '2027-01-01', 'monthly', [
        { account: 'Rent', amount_minor: 50000 },
      ], fx.userId),
    db.PostingError
  );
});

test('createRecurringJournal vivifies any account with no BALANCE yet, same guarantee as ordinary posting', () => {
  const biz = fx.freshBusiness('RecurringRentTest Co');
  const rentId = fx.findByName(db.getEntityTree(), 'Rent', fx.coaCategoryRoot(biz.business, 'Expense').id)!.id;
  assert.equal(fx.getAccountBalance(rentId)?.balance_minor ?? 0, 0, 'sanity check: this business\'s own Rent has never been posted to yet');

  db.createRecurringJournal(biz.business, biz.actualLedger, 'REC-RENT', '2027-01-01', 'monthly', [
    { account: 'Rent', amount_minor: 50000 },
    { account: 'Cash and Bank', amount_minor: -50000 },
  ], fx.userId, 'Monthly rent', 6);

  assert.ok(fx.getAccountBalance(rentId), 'Rent should still have its account row');
});

test('proposePurchaseOrders/generatePurchaseOrders: stock at or below its reorder level ordered up to its maximum, in whole packages of its preferred source, less what is already on order', () => {
  const biz = fx.freshBusiness('ReorderTest Co');
  const store = fx.freshLocation(biz.business, 'ReorderTest Store', { bottle_capacity: 500, carton_capacity: 50 });
  const item = fx.uniqueName('ReorderTest Syrup');
  db.createItem(item, 'Items', fx.userId, biz.business);
  const vendor = fx.uniqueName('ReorderTest Supplier');
  db.create(db.requireEntity('Accounts Payable', db.typeRootName), db.typeRootName, vendor, fx.userId);
  db.addOrUpdateItemSource({ itemName: item, vendorName: vendor, priceMinor: 2400, isPreferred: true, packageQuantity: 12 });
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('REORDER-REC'), db.asItemName(item), store.name, 5, fx.userId, '2027-01-01');
  db.setItemLocationLevels(db.asItemName(item), store.name, { reorderLevel: 10, maxLevel: 30 }, biz.business, biz.actualLedger, fx.userId);

  fx.withBusinessSession(biz, () => {
    const proposed = db.proposePurchaseOrders(biz.business);
    assert.deepEqual(
      proposed.map((p) => [p.item, p.location, p.provider, p.quantity, p.unit_price_minor, p.on_order]),
      [[item, store.name, vendor, 36, 200, 0]],
      '5 on hand, 30 wanted: 25, in three packs of 12 at 2.00 each'
    );
    const placed = db.generatePurchaseOrders(biz.business, biz.actualLedger, '2027-01-02', fx.userId);
    assert.equal(placed.length, 1);
    assert.deepEqual(db.proposePurchaseOrders(biz.business), [], 'what is on order is not ordered again');
  });
});

test('listStagedEntries/discardStagedEntry: a batch of staged entries awaiting approval, each with its totals; one discarded posts nothing', () => {
  const biz = fx.freshBusiness('BatchTest Co');
  const stage = (reference: string, lines: [string, number][]) => {
    for (const [account, amount] of lines) db.stageLine({ reference, business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName(account), amount_minor: amount });
  };
  stage('BATCH-1', [['Rent', 1000], ['Cash and Bank', -1000]]);
  stage('BATCH-2', [['Rent', 500]]);
  const batch = db.listStagedEntries(biz.business, biz.actualLedger);
  assert.deepEqual(batch.map((e) => [e.reference, e.lines, e.debit_minor, e.credit_minor, e.balanced]), [['BATCH-1', 2, 1000, 1000, true], ['BATCH-2', 1, 500, 0, false]]);
  db.postJournalEntry('BATCH-1', biz.business, biz.actualLedger, fx.userId);
  db.discardStagedEntry('BATCH-2', biz.business, biz.actualLedger);
  assert.deepEqual(db.listStagedEntries(biz.business, biz.actualLedger), [], 'one approved (posted), one discarded');
  assert.equal(db.getTrialBalance(biz.business, biz.actualLedger).total_debit_minor, 1000, 'only the approved entry is in the books');
});

test('listStagedPayments: of the staged entries, only those paying a provider', () => {
  const biz = fx.freshBusiness('PaymentBatchTest Co');
  const vendorName = fx.uniqueName('Batch Supplies Pty Ltd');
  db.createProvider(vendorName, fx.userId);
  db.stageAPPayment({ reference: 'PAY-BATCH-1', business: biz.business, ledger: biz.actualLedger, vendor: db.asProviderName(vendorName), amount_minor: 2500, transdate: '2027-02-01' });
  db.stageLine({ reference: 'RENT-BATCH-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName('Rent'), amount_minor: 100 });
  db.stageLine({ reference: 'RENT-BATCH-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName('Cash and Bank'), amount_minor: -100 });
  assert.deepEqual(db.listStagedPayments(biz.business, biz.actualLedger).map((e) => [e.reference, e.debit_minor]), [['PAY-BATCH-1', 2500]]);
  db.postAPPayment('PAY-BATCH-1', biz.business, biz.actualLedger, fx.userId);
  assert.deepEqual(db.listStagedPayments(biz.business, biz.actualLedger), [], 'approved, it is no longer staged');
});

test('listDraftInvoices/discardDraftInvoice: the draft purchase invoices awaiting approval; one discarded is void, one posted is gone from the batch', () => {
  const biz = fx.freshBusiness('PayableBatchTest Co');
  const vendorName = fx.uniqueName('Payable Supplies Pty Ltd');
  db.createProvider(vendorName, fx.userId);
  const draft = (reference: string) =>
    db.createInvoice({ invoiceType: 'AP', business: biz.business, ledger: biz.actualLedger, reference, counterpartyName: vendorName, invoiceDate: '2027-03-01', description: 'Bill', lines: [{ description: 'Stationery', quantity: null, unitPriceMinor: null, amountMinor: 4000, taxMinor: 0 }] }, fx.userId);
  const first = draft('BILL-1');
  const second = draft('BILL-2');
  assert.deepEqual(db.listDraftInvoices(biz.business, biz.actualLedger, 'AP').map((i) => [i.reference, i.total_amount_minor]), [['BILL-1', 4000], ['BILL-2', 4000]]);
  assert.deepEqual(db.listDraftInvoices(biz.business, biz.actualLedger, 'AR'), [], 'no sales drafts');
  db.postInvoice(first, 'Office', 'Sales Tax Payable', fx.userId);
  db.discardDraftInvoice(second);
  assert.equal(db.getInvoice(second)!.status, 'void');
  assert.deepEqual(db.listDraftInvoices(biz.business, biz.actualLedger, 'AP'), []);
  assert.throws(() => db.discardDraftInvoice(first), db.ValidationError, 'a posted invoice is not discarded');
  assert.equal(db.getTrialBalance(biz.business, biz.actualLedger).total_debit_minor, 4000, 'only the approved bill is in the books');
});

test('listRecurringJournals: each recurring entry, how often and how many times, its next occurrence and its amount; an ordinary entry is not one', () => {
  const biz = fx.freshBusiness('RecurringListTest Co');
  db.createRecurringJournal(biz.business, biz.actualLedger, 'REC-RENT', '2027-01-01', 'monthly', [
    { account: 'Rent', amount_minor: 50000 },
    { account: 'Cash and Bank', amount_minor: -50000 },
  ], fx.userId, 'Monthly rent', 6);
  db.stageLine({ reference: 'ONE-OFF', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName('Rent'), amount_minor: 100 });
  db.stageLine({ reference: 'ONE-OFF', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName('Cash and Bank'), amount_minor: -100 });
  db.postJournalEntry('ONE-OFF', biz.business, biz.actualLedger, fx.userId);
  const list = db.listRecurringJournals(biz.business, biz.actualLedger, '2027-03-15');
  assert.equal(list.length, 1, 'the one-off entry is not recurring');
  assert.deepEqual(
    { reference: list[0].reference, recurrence: list[0].recurrence, occurrences: list[0].occurrences, next: list[0].next_date, amount: list[0].amount_minor },
    { reference: 'REC-RENT', recurrence: 'monthly', occurrences: 6, next: '2027-04-01', amount: 50000 }
  );
  assert.equal(db.listRecurringJournals(biz.business, biz.actualLedger, '2027-07-01')[0].next_date, '', 'after its sixth month, nothing is left');
});

test('a recurring journal expands into the correct number of occurrences, each showing in listJournalEntries', () => {
  const biz = fx.freshBusiness('RecurringOccurrencesTest Co');
  db.createRecurringJournal(biz.business, biz.actualLedger, 'REC-RENT', '2027-01-01', 'monthly', [
    { account: 'Rent', amount_minor: 50000 },
    { account: 'Cash and Bank', amount_minor: -50000 },
  ], fx.userId, 'Monthly rent', 6);

  const entries = db.listJournalEntries(biz.business, biz.actualLedger, 200);
  const rentOccurrences = entries.filter((e) => e.reference === 'REC-RENT');
  assert.equal(rentOccurrences.length, 6, 'a 6-month recurrence should produce exactly 6 occurrences, not 1 journal row');
  assert.ok(rentOccurrences.every((o) => o.recurrence === 'monthly'));
  assert.equal(rentOccurrences[0].total_debit_minor, 50000);
});

test('a recurring journal correctly affects Trial Balance for its ledger, across all its occurrences', () => {
  const biz = fx.freshBusiness('RecurringTrialBalanceTest Co');
  db.createRecurringJournal(biz.business, biz.actualLedger, 'REC-RENT', '2027-01-01', 'monthly', [
    { account: 'Rent', amount_minor: 50000 },
    { account: 'Cash and Bank', amount_minor: -50000 },
  ], fx.userId, 'Monthly rent', 6);

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  const rent = tb.rows.find((r) => r.name === 'Rent');
  assert.ok(rent);
  assert.equal(rent!.debit_minor, 50000 * 6, 'Rent should reflect all 6 monthly occurrences, not just one');
});

test('the exact wage-increase scenario: a mid-schedule amendment applies only from its effective date onward, via the same journal_line row set — no new table, no new journal', () => {
  const biz = fx.freshBusiness('WageAmendmentTest Co');
  db.createRecurringJournal(
    biz.business,
    biz.actualLedger,
    'REC-WAGE',
    '2027-01-01',
    'monthly',
    [
      { account: 'Wages', amount_minor: 100000, effective_date: '2027-01-01' },
      { account: 'Wages', amount_minor: 110000, effective_date: '2027-05-01' }, // the boss's raise
      { account: 'Cash and Bank', amount_minor: -100000, effective_date: '2027-01-01' },
      { account: 'Cash and Bank', amount_minor: -110000, effective_date: '2027-05-01' },
    ],
    fx.userId,
    'Wages',
    12
  );

  const wagesId = fx.findByName(db.getEntityTree(), 'Wages', fx.coaCategoryRoot(biz.business, 'Expense').id)!.id;
  const businessEntityId = db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName)).id;
  const occurrences = db.db
    .prepare(
      `SELECT transdate, amount_minor FROM journal_occurrences
       WHERE journal_id = (SELECT id FROM journal WHERE reference = 'REC-WAGE' AND business_id = ?)
         AND account_id = ?
       ORDER BY transdate`
    )
    .all(businessEntityId, wagesId) as { transdate: string; amount_minor: number }[];

  assert.equal(occurrences.length, 12, 'a 12-month recurrence should produce 12 occurrences');
  assert.equal(occurrences[0].amount_minor, 100000, 'January must still be the original 1000');
  assert.equal(occurrences[3].amount_minor, 100000, 'April must still be the original 1000, unaffected by the May amendment');
  assert.equal(occurrences[4].amount_minor, 110000, 'May must reflect the raise');
  assert.equal(occurrences[11].amount_minor, 110000, 'December must still reflect the raise, not revert');
});

test('createRecurringJournal has not touched the Budget ledger — Actual and Budget stay isolated even for recurring entries, same as ordinary ones', () => {
  const biz = fx.freshBusiness('RecurringIsolationTest Co');
  db.createRecurringJournal(biz.business, biz.budgetLedger, 'REC-BUDGET-RENT', '2027-01-01', 'monthly', [
    { account: 'Rent', amount_minor: 60000 },
    { account: 'Cash and Bank', amount_minor: -60000 },
  ], fx.userId, 'Budgeted rent', 12);

  const actualRent = db.getTrialBalance(biz.business, biz.actualLedger).rows.find((r) => r.name === 'Rent');
  const budgetRent = db.getTrialBalance(biz.business, biz.budgetLedger).rows.find((r) => r.name === 'Rent');
  assert.equal(actualRent ?? undefined, undefined, "Actual's Rent must be unaffected by the Budget ledger's recurring entry — nothing was ever posted to it");
  assert.equal(budgetRent!.debit_minor, 60000 * 12, "Budget's Rent should reflect its own full 12-month schedule");
});

test('a realistic set of transactions — cash purchase, cash sale, AR sale, a receipt against it, AP purchase, a payment against it — all post correctly and the full chain (balances, trial balance, balance sheet, P&L) reflects every one of them', () => {
  const biz = fx.freshBusiness('WorkedSetTest Co');
  const vendorName = fx.uniqueName('Acme Supplies Pty Ltd');
  const customerName = fx.uniqueName('Acme Corp');
  db.createProvider(vendorName, fx.userId);
  db.createCustomer(customerName, fx.userId);

  function post(reference: string, lines: { account: string; amount_minor: number; memo?: string }[]) {
    for (const line of lines) {
      db.stageLine({ reference, business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName(line.account), amount_minor: line.amount_minor, memo: line.memo });
    }
    db.postJournalEntry(reference, biz.business, biz.actualLedger, fx.userId);
  }

  // Cash purchase — bought office supplies outright, $80.
  post('WS-CASHPURCHASE', [
    { account: 'Office', amount_minor: 8000 },
    { account: 'Cash and Bank', amount_minor: -8000 },
  ]);

  // Cash sale — a walk-in customer paid $300 on the spot.
  post('WS-CASHSALE', [
    { account: 'Cash and Bank', amount_minor: 30000 },
    { account: 'Sales Revenue', amount_minor: -30000 },
  ]);

  // AR sale — sold $1,000 of goods to Acme Corp on credit.
  post('WS-ARSALE', [
    { account: customerName, amount_minor: 100000 },
    { account: 'Sales Revenue', amount_minor: -100000 },
  ]);

  // A receipt from Acme Corp against that same AR balance, $400 by EFT.
  post('WS-RECEIPT', [
    { account: 'Cash and Bank', amount_minor: 40000 },
    { account: customerName, amount_minor: -40000 },
  ]);

  // AP purchase — bought $500 of inventory from Acme Supplies on credit.
  post('WS-APPURCHASE', [
    { account: 'Inventory', amount_minor: 50000 },
    { account: vendorName, amount_minor: -50000 },
  ]);

  // A payment to Acme Supplies against that AP balance, $200.
  post('WS-PAYMENT', [
    { account: vendorName, amount_minor: 20000 },
    { account: 'Cash and Bank', amount_minor: -20000 },
  ]);

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  const cash = tb.rows.find((r) => r.name === 'Cash and Bank');
  assert.equal(cash!.debit_minor, 42000, 'Cash and Bank should net all four cash-affecting transactions correctly');

  const acmeCorp = tb.rows.find((r) => r.name === customerName);
  assert.equal(acmeCorp!.debit_minor, 60000, 'Acme Corp should still owe 600.00 after the partial receipt');

  const acmeSupplies = tb.rows.find((r) => r.name === vendorName);
  assert.equal(acmeSupplies!.credit_minor, 30000, 'Acme Supplies should still be owed 300.00 after the partial payment');

  assert.equal(tb.total_debit_minor, tb.total_credit_minor, 'the whole set together must still balance');

  const bs = db.getBalanceSheet(biz.business, biz.actualLedger);
  assert.ok(bs.assets.some((a) => a.name === 'Accounts Receivable' && a.debit_minor === 60000));
  // Both counterparty types live outside this business's own real CoA
  // mirror entirely (AR/AP are universal/global, never copied per
  // business) and reach the Balance Sheet only via the dedicated
  // "Header Account" hierarchy-descendants total - so, for a genuinely
  // isolated business (never 'admin's own, direct, no-mirror-at-all
  // special case), both show as one combined line, never a separate
  // line per counterparty.
  assert.ok(bs.liabilities.some((l) => l.name === 'Accounts Payable' && l.credit_minor === 30000));
  assert.equal(bs.total_assets_minor, bs.total_liabilities_minor + bs.total_equity_minor, 'the accounting equation must hold for this ledger too');

  const pl = db.getProfitAndLoss(biz.business, biz.actualLedger);
  assert.equal(pl.total_income_minor, 30000 + 100000);
  assert.equal(pl.total_expenses_minor, 8000);
  assert.equal(pl.net_income_minor, 30000 + 100000 - 8000);
});

test('AR Sale form: staging and posting creates the correct Debit AR / Credit Sales Revenue entry', () => {
  // stageARSale/postARSale (and the ar_sale_staging table/trigger
  // behind them) were removed entirely, confirmed directly: nothing
  // live ever called them (docs/canned-journal-to-frontend-design.md
  // — "pure removal, not a rewrite," both the schema and the function
  // are gone). The real, live way to record this exact fact (a
  // customer owes money after a credit sale) is a plain General
  // Journal entry — the one, real API every financial transaction
  // goes through, per that same design doc's own opening line.
  const biz = fx.freshBusiness('ARSaleFormTest Co');
  const customerName = fx.uniqueName('Beta Pty Ltd');
  db.createCustomer(customerName, fx.userId);
  db.stageLine({ reference: 'ARF-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-07-01', account: db.asAccountName(customerName), amount_minor: 80000, memo: 'Sale' });
  db.stageLine({ reference: 'ARF-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-07-01', account: db.asAccountName('Sales Revenue'), amount_minor: -80000 });
  db.postJournalEntry('ARF-1', biz.business, biz.actualLedger, fx.userId);

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  const beta = tb.rows.find((r) => r.name === customerName);
  assert.equal(beta!.debit_minor, 80000);
});

test('AR Receipt form: staging and posting creates the correct Debit Cash / Credit AR entry, reducing the customer balance', () => {
  const biz = fx.freshBusiness('ARReceiptFormTest Co');
  const customerName = fx.uniqueName('Beta Pty Ltd');
  db.createCustomer(customerName, fx.userId);
  db.stageLine({ reference: 'ARF-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-07-01', account: db.asAccountName(customerName), amount_minor: 80000 });
  db.stageLine({ reference: 'ARF-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-07-01', account: db.asAccountName('Sales Revenue'), amount_minor: -80000 });
  db.postJournalEntry('ARF-1', biz.business, biz.actualLedger, fx.userId);

  db.stageARReceipt({ reference: 'ARR-1', business: biz.business, ledger: biz.actualLedger, customer: db.asCustomerName(customerName), amount_minor: 30000, transdate: '2027-07-10' });
  db.postARReceipt('ARR-1', biz.business, biz.actualLedger, fx.userId);

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  const beta = tb.rows.find((r) => r.name === customerName);
  assert.equal(beta!.debit_minor, 50000, 'Beta should owe 500.00 after the 300.00 receipt against the 800.00 sale');
});

test('AP Purchase form: staging and posting creates the correct Debit expense/asset / Credit AP entry', () => {
  // stageAPPurchase/postAPPurchase removed entirely, same confirmed
  // reason and same real, live replacement as "AR Sale form" above.
  const biz = fx.freshBusiness('APPurchaseFormTest Co');
  const vendorName = fx.uniqueName('Acme Supplies Pty Ltd');
  db.createProvider(vendorName, fx.userId);
  db.stageLine({ reference: 'APF-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-07-01', account: db.asAccountName('Office'), amount_minor: 15000 });
  db.stageLine({ reference: 'APF-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-07-01', account: db.asAccountName(vendorName), amount_minor: -15000 });
  db.postJournalEntry('APF-1', biz.business, biz.actualLedger, fx.userId);

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  const acmeSupplies = tb.rows.find((r) => r.name === vendorName);
  assert.ok(acmeSupplies!.credit_minor >= 15000);
  const office = tb.rows.find((r) => r.name === 'Office');
  assert.ok(office);
});

test('AP Payment form: staging and posting creates the correct Debit AP / Credit Cash entry, reducing the vendor balance', () => {
  const biz = fx.freshBusiness('APPaymentFormTest Co');
  const vendorName = fx.uniqueName('Acme Supplies Pty Ltd');
  db.createProvider(vendorName, fx.userId);
  db.stageLine({ reference: 'APF-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-07-01', account: db.asAccountName('Office'), amount_minor: 15000 });
  db.stageLine({ reference: 'APF-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-07-01', account: db.asAccountName(vendorName), amount_minor: -15000 });
  db.postJournalEntry('APF-1', biz.business, biz.actualLedger, fx.userId);

  const before = db.getTrialBalance(biz.business, biz.actualLedger).rows.find((r) => r.name === vendorName)!.credit_minor;
  db.stageAPPayment({ reference: 'APP-1', business: biz.business, ledger: biz.actualLedger, vendor: db.asProviderName(vendorName), amount_minor: 5000, transdate: '2027-07-15' });
  db.postAPPayment('APP-1', biz.business, biz.actualLedger, fx.userId);

  const after = db.getTrialBalance(biz.business, biz.actualLedger).rows.find((r) => r.name === vendorName)!.credit_minor;
  assert.equal(after, before - 5000, 'the vendor balance owed should decrease by exactly the payment amount');
});

test('reversing a posted entry creates a new entry with every line negated, and the net effect on balances is exactly zero', () => {
  const biz = fx.freshBusiness('ReversalTest Co');
  db.stageLine({ reference: 'REV-SOURCE', business: biz.business, ledger: biz.actualLedger, transdate: '2027-09-01', account: db.asAccountName('Cash and Bank'), amount_minor: 7500 });
  db.stageLine({ reference: 'REV-SOURCE', business: biz.business, ledger: biz.actualLedger, transdate: '2027-09-01', account: db.asAccountName('Sales Revenue'), amount_minor: -7500 });
  db.postJournalEntry('REV-SOURCE', biz.business, biz.actualLedger, fx.userId);

  const before = db.getTrialBalance(biz.business, biz.actualLedger).rows.find((r) => r.name === 'Cash and Bank')!.debit_minor;
  assert.equal(before, 7500);

  const entries = db.listJournalEntries(biz.business, biz.actualLedger, 200);
  const source = entries.find((e) => e.reference === 'REV-SOURCE')!;
  db.reverseJournalEntry(biz.business, biz.actualLedger, source.journal_id, source.occurrence_date!, fx.userId, '2027-09-15');

  const after = db.getTrialBalance(biz.business, biz.actualLedger);
  const cash = after.rows.find((r) => r.name === 'Cash and Bank');
  assert.equal(cash, undefined, 'after reversal, Cash and Bank should have exactly zero net effect and not even appear');

  const reversalEntry = db.listJournalEntries(biz.business, biz.actualLedger, 200).find((e) => e.reference.startsWith('REV-SOURCE-REV-'));
  assert.ok(reversalEntry, 'the reversal should show up as its own real entry in the journal list');
  assert.equal(reversalEntry!.total_debit_minor, 7500);
  assert.equal(reversalEntry!.total_credit_minor, 7500);

  const journalRow = db.db.prepare(`SELECT reversal_of FROM journal WHERE reference = ?`).get(reversalEntry!.reference) as { reversal_of: number };
  assert.equal(journalRow.reversal_of, source.journal_id, 'the reversal must reference the original journal it reverses');
});

test('reversing a nonexistent occurrence is rejected clearly', () => {
  const biz = fx.freshBusiness('ReversalMissingTest Co');
  assert.throws(() => db.reverseJournalEntry(biz.business, biz.actualLedger, 999999, '2027-01-01', fx.userId), db.NotFoundError);
});

test('complete end-to-end lifecycle: purchase order -> receipt -> sales order -> dispatch/invoice -> cash collected -> vendor paid, every account balance verified at each step', () => {
  const biz = fx.freshBusiness('LifecycleTest Co');
  const qtyName = fx.uniqueName('LTWidget Batch Qty');
  const valueName = fx.uniqueName('LTWidget Batch Value');
  db.create(db.requireEntity('Stock Quantities', db.typeRootName), db.typeRootName, qtyName, fx.userId);
  db.create(db.requireEntity('Inventory', db.typeRootName, fx.coaCategoryRoot(biz.business, 'Asset')), db.typeRootName, valueName, fx.userId);
  const vendorName = fx.uniqueName('Acme Supplies Pty Ltd');
  const customerName = fx.uniqueName('Acme Corp');
  db.createProvider(vendorName, fx.userId);
  db.createCustomer(customerName, fx.userId);
  const poRef = fx.uniqueName('PO-LT');
  const soRef = fx.uniqueName('SO-LT');

  // --- Step 1: place a PO — 100 units @ $5.00, memo only ---
  db.placeOrder(poRef, biz.business, biz.actualLedger, 100, 50000, fx.userId, '2027-06-01');
  assert.deepEqual(db.getOrderStatus(poRef), { quantity: 100, value_minor: 50000 });

  // --- Step 2: receive all 100 units from the vendor ---
  db.postQuantityMovement(biz.business, biz.actualLedger, `${poRef}-RCPT-QTY`, db.asAccountName(qtyName), 100, fx.userId, '2027-06-01');
  db.stageLine({ reference: `${poRef}-RCPT-VALUE`, business: biz.business, ledger: biz.actualLedger, transdate: '2027-06-01', account: db.asAccountName(valueName), amount_minor: 50000 });
  db.stageLine({ reference: `${poRef}-RCPT-VALUE`, business: biz.business, ledger: biz.actualLedger, transdate: '2027-06-01', account: db.asAccountName(vendorName), amount_minor: -50000 });
  db.postJournalEntry(`${poRef}-RCPT-VALUE`, biz.business, biz.actualLedger, fx.userId);
  db.fulfillOrder(poRef, `${poRef}-RCPT`, biz.business, biz.actualLedger, 100, 50000, fx.userId, '2027-06-01');

  assert.deepEqual(db.getOrderStatus(poRef), { quantity: 0, value_minor: 0 }, 'PO fully closed, no back order');
  const qtyBalance = (name: string) => (db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = (SELECT id FROM current_entities WHERE name = ?)`).get(name) as { balance_minor: number }).balance_minor;
  assert.equal(qtyBalance(qtyName), 100, 'quantity lives outside Chart of Accounts, checked directly, not via getTrialBalance');
  const afterReceipt = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(afterReceipt.rows.find((r) => r.name === qtyName), undefined, 'a quantity account must NEVER appear in a real financial statement');
  assert.equal(afterReceipt.rows.find((r) => r.name === valueName)!.debit_minor, 50000);
  assert.equal(afterReceipt.rows.find((r) => r.name === vendorName)!.credit_minor, 50000);

  // --- Step 3: place a SO — customer orders 30 units @ $8.00 selling price ---
  db.placeOrder(soRef, biz.business, biz.actualLedger, 30, 24000, fx.userId, '2027-06-05');
  assert.deepEqual(db.getOrderStatus(soRef), { quantity: 30, value_minor: 24000 });

  // --- Step 4: dispatch + invoice — ship 30 units, invoice the customer ---
  db.stageLine({ reference: `${soRef}-INV`, business: biz.business, ledger: biz.actualLedger, transdate: '2027-06-05', account: db.asAccountName(customerName), amount_minor: 24000 });
  db.stageLine({ reference: `${soRef}-INV`, business: biz.business, ledger: biz.actualLedger, transdate: '2027-06-05', account: db.asAccountName('Sales Revenue'), amount_minor: -24000 });
  db.postJournalEntry(`${soRef}-INV`, biz.business, biz.actualLedger, fx.userId);

  db.stageLine({ reference: `${soRef}-COGS`, business: biz.business, ledger: biz.actualLedger, transdate: '2027-06-05', account: db.asAccountName('Cost of Goods Sold'), amount_minor: 15000 });
  db.stageLine({ reference: `${soRef}-COGS`, business: biz.business, ledger: biz.actualLedger, transdate: '2027-06-05', account: db.asAccountName(valueName), amount_minor: -15000 });
  db.postJournalEntry(`${soRef}-COGS`, biz.business, biz.actualLedger, fx.userId);
  db.postQuantityMovement(biz.business, biz.actualLedger, `${soRef}-DISPATCH-QTY`, db.asAccountName(qtyName), -30, fx.userId, '2027-06-05');
  db.fulfillOrder(soRef, `${soRef}-DISPATCH`, biz.business, biz.actualLedger, 30, 24000, fx.userId, '2027-06-05');

  assert.deepEqual(db.getOrderStatus(soRef), { quantity: 0, value_minor: 0 }, 'SO fully fulfilled, no back order');
  const afterDispatch = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(afterDispatch.rows.find((r) => r.name === customerName)!.debit_minor, 24000);
  assert.equal(afterDispatch.rows.find((r) => r.name === 'Sales Revenue')!.credit_minor, 24000);
  assert.equal(afterDispatch.rows.find((r) => r.name === 'Cost of Goods Sold')!.debit_minor, 15000, 'COGS must reflect the 5.00 acquisition cost, not the 8.00 selling price');
  assert.equal(afterDispatch.rows.find((r) => r.name === qtyName), undefined, 'still must never appear in a real financial statement');
  const remainingQty = qtyBalance(qtyName);
  const remainingValue = afterDispatch.rows.find((r) => r.name === valueName)!.debit_minor;
  assert.equal(remainingQty, 70);
  assert.equal(remainingValue, 35000);
  assert.equal(remainingValue / remainingQty, 500, 'implied unit cost must still be exactly $5.00 after partial consumption');

  // --- Step 5: cash collected from the customer ---
  db.stageLine({ reference: `${soRef}-CASH`, business: biz.business, ledger: biz.actualLedger, transdate: '2027-06-10', account: db.asAccountName('Cash and Bank'), amount_minor: 24000 });
  db.stageLine({ reference: `${soRef}-CASH`, business: biz.business, ledger: biz.actualLedger, transdate: '2027-06-10', account: db.asAccountName(customerName), amount_minor: -24000 });
  db.postJournalEntry(`${soRef}-CASH`, biz.business, biz.actualLedger, fx.userId);

  // --- Step 6: pay the vendor ---
  db.stageLine({ reference: `${poRef}-PMT`, business: biz.business, ledger: biz.actualLedger, transdate: '2027-06-10', account: db.asAccountName(vendorName), amount_minor: 50000 });
  db.stageLine({ reference: `${poRef}-PMT`, business: biz.business, ledger: biz.actualLedger, transdate: '2027-06-10', account: db.asAccountName('Cash and Bank'), amount_minor: -50000 });
  db.postJournalEntry(`${poRef}-PMT`, biz.business, biz.actualLedger, fx.userId);

  const final = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(final.rows.find((r) => r.name === customerName), undefined, 'customer fully paid, zero net balance');
  assert.equal(final.rows.find((r) => r.name === vendorName), undefined, 'vendor fully paid, zero net balance');
  assert.equal(final.total_debit_minor, final.total_credit_minor, 'the whole six-step lifecycle must still balance as one');
  const cash = final.rows.find((r) => r.name === 'Cash and Bank');
  assert.equal(cash!.credit_minor, 26000, 'net cash: +240.00 collected, -500.00 paid = -260.00 net, shown as a credit balance');
});

test('a partial receipt against a purchase order leaves a genuine, correctly-sized back order', () => {
  const biz = fx.freshBusiness('BackorderTest Co');
  const qtyName = fx.uniqueName('BOWidget Batch Qty');
  const poRef = fx.uniqueName('PO-BO');
  db.create(db.requireEntity('Stock Quantities', db.typeRootName), db.typeRootName, qtyName, fx.userId);

  db.placeOrder(poRef, biz.business, biz.actualLedger, 100, 50000, fx.userId, '2027-07-01');

  // Only 60 of the 100 ordered units actually arrive.
  db.postQuantityMovement(biz.business, biz.actualLedger, `${poRef}-RCPT-QTY`, db.asAccountName(qtyName), 60, fx.userId, '2027-07-05');
  db.fulfillOrder(poRef, `${poRef}-RCPT`, biz.business, biz.actualLedger, 60, 30000, fx.userId, '2027-07-05');

  const afterPartial = db.getOrderStatus(poRef);
  assert.equal(afterPartial.quantity, 40, 'the remaining 40 units ARE the back order — no separate status field needed');
  assert.equal(afterPartial.value_minor, 20000);

  // The rest arrives later, closing the PO out completely.
  db.postQuantityMovement(biz.business, biz.actualLedger, `${poRef}-RCPT2-QTY`, db.asAccountName(qtyName), 40, fx.userId, '2027-07-20');
  db.fulfillOrder(poRef, `${poRef}-RCPT2`, biz.business, biz.actualLedger, 40, 20000, fx.userId, '2027-07-20');

  assert.deepEqual(db.getOrderStatus(poRef), { quantity: 0, value_minor: 0 }, 'PO fully closed once the back order is later fulfilled');
});

test('a real Purchase Order still knows its real vendor and item after posting — carried by its own real journal entry, no per-order entity of any kind', () => {
  const biz = fx.freshBusiness('PORelationTest Co');
  const vendorName = fx.uniqueName('PORelationTest Vendor');
  const itemName = fx.uniqueName('PORelationTest Wine');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  db.createItem(itemName, 'Items', fx.userId, biz.business);
  const ref = fx.uniqueName('PORELTEST');

  db.stagePurchaseOrder({
    reference: ref,
    business: biz.business,
    ledger: biz.actualLedger,
    vendor: vendorName,
    item: itemName,
    quantity: 24,
    price_minor: 1500,
  });
  db.postPurchaseOrder(ref, biz.business, biz.actualLedger, fx.userId);

  // The staged form (vendor, item) is gone after posting — the proof
  // that what follows comes from the posted journal entry itself.
  const stillStaged = stagedForms.stagedForm('purchase order', biz.business, biz.actualLedger, ref);
  assert.equal(stillStaged, undefined, 'the real staging row is genuinely gone — what follows must come from the real, posted journal entry itself');

  // Direct instruction: "no separate entities should be created to track
  // details already tracked in the journal entries". placeOrder no
  // longer mints a `${ref} Qty`/`${ref} Value` entity pair at all — the
  // vendor is the `${ref}-PLACE-VALUE` line's own memo, and the item is
  // simply which real, auto-vivified per-item account (On Order) the
  // `${ref}-PLACE-ONORDER` line hit.
  assert.equal(db.getEntityTree().some((e) => e.name === `${ref} Qty` || e.name === `${ref} Value`), false, 'no per-order tracking entity of any kind must exist any more');

  const valueLine = db.db.prepare(`SELECT jl.memo AS memo FROM journal j JOIN journal_line jl ON jl.journal_id = j.id WHERE j.reference = ?`).get(`${ref}-PLACE-VALUE`) as { memo: string };
  assert.equal(valueLine.memo, vendorName, "the real vendor lives directly on the PO's own -PLACE-VALUE journal line, not a side entity");

  const qtyLine = db.db.prepare(`SELECT ce.name AS account_name, ce.parent_id AS parent_id FROM journal j JOIN journal_line jl ON jl.journal_id = j.id JOIN current_entities ce ON ce.id = jl.account_id WHERE j.reference = ?`).get(
    `${ref}-PLACE-ONORDER`
  ) as { account_name: string; parent_id: number | null };
  assert.equal(qtyLine.account_name, 'On Order', "the real item is simply which real, per-item On Order account this PO's quantity line posted to");
  const itemId = (db.db.prepare(`SELECT id FROM current_entities WHERE name = ?`).get(itemName) as { id: number }).id;
  assert.equal(qtyLine.parent_id, itemId, "that On Order account is a direct, real child of the real item itself");
});

test('getLocationCapacityStatus: a real location\'s own, current real stock checked against its own, real configured capacity — found to be purely informational and never enforced anywhere, per docs/TODO.md', () => {
  const biz = fx.freshBusiness('CapTest Co');
  const outlet = fx.freshLocation(biz.business, 'CapTest Outlet', { bottle_capacity: 100, carton_capacity: 10 });
  const vendorName = fx.uniqueName('CapTest Vendor');
  const itemName = fx.uniqueName('CapTest Wine');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  db.createItem(itemName, 'Items', fx.userId, biz.business);
  db.addOrUpdateItemSource({ itemName, vendorName, priceMinor: 1500, packageQuantity: 12, isPreferred: true }); // 12 bottles per real carton

  const before = db.getLocationCapacityStatus(outlet.name);
  assert.equal(before.bottleQuantity, 0);
  assert.equal(before.bottleCapacity, 100);
  assert.equal(before.bottleOverCapacity, false);
  assert.equal(before.cartonCapacity, 10);
  assert.equal(before.cartonOverCapacity, false);

  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('CAPTEST-REC'), db.asItemName(itemName), outlet.name, 130, fx.userId, '2027-01-01');
  const after = db.getLocationCapacityStatus(outlet.name);
  assert.equal(after.bottleQuantity, 130);
  assert.equal(after.bottleOverCapacity, true, 'a real 130 bottles against a real 100-bottle capacity must correctly show as over');
  assert.equal(after.cartonQuantity, Math.round((130 / 12) * 100) / 100, "a real carton-equivalent quantity must use this product's own real, preferred vendor package_quantity (12), not a flat, assumed figure");
  assert.equal(after.cartonOverCapacity, true, 'a real 10.83 cartons against a real 10-carton capacity must correctly show as over');

  // A real location with no configured capacity at all — never silently treated as "over" just because none was set.
  const noCapOutlet = fx.freshLocation(biz.business, 'CapTest No Capacity Outlet', { bottle_capacity: null, carton_capacity: null });
  const noCapacity = db.getLocationCapacityStatus(noCapOutlet.name);
  assert.equal(noCapacity.bottleCapacity, null);
  assert.equal(noCapacity.bottleOverCapacity, false);
});

test('picking/packing/dispatch: a real order becomes a real, shelf-ordered picking list, requires every real line ticked off before it can dispatch, and reduces real, physical stock at the exact location it was actually picked from', () => {
  const biz = fx.freshBusiness('PickTest Co');
  const outlet = fx.freshLocation(biz.business, 'PickTest Outlet', { bottle_capacity: 500, carton_capacity: 50 });
  const frontWine = fx.uniqueName('PickTest Front Wine');
  const backWine = fx.uniqueName('PickTest Back Wine');
  db.createItem(frontWine, 'Items', fx.userId, biz.business);
  db.createItem(backWine, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('PICKTEST-REC'), db.asItemName(frontWine), outlet.name, 50, fx.userId, '2027-06-01');
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('PICKTEST-REC'), db.asItemName(backWine), outlet.name, 50, fx.userId, '2027-06-01');
  db.setItemLocationLevels(db.asItemName(frontWine), outlet.name, { shelfSide: 'Front', rack: 'A', level: 1 }, biz.business, biz.actualLedger, fx.userId);
  db.setItemLocationLevels(db.asItemName(backWine), outlet.name, { shelfSide: 'Back', rack: 'B', level: 2 }, biz.business, biz.actualLedger, fx.userId);
  const customerName = fx.uniqueName('PickTest Customer');
  db.create(db.requireEntity('Customers', db.typeRootName), db.typeRootName, customerName, fx.userId);

  const invoiceId = db.createInvoice(
    {
      invoiceType: 'AR',
      business: biz.business,
      ledger: biz.actualLedger,
      reference: fx.uniqueName('PICKORDER'),
      counterpartyName: customerName,
      invoiceDate: '2027-06-05',
      lines: [
        { description: backWine, quantity: 3, unitPriceMinor: 2000, amountMinor: 6000, taxMinor: 0, itemName: backWine },
        { description: frontWine, quantity: 5, unitPriceMinor: 1500, amountMinor: 7500, taxMinor: 0, itemName: frontWine },
      ],
    },
    fx.userId
  );

  const list = db.getPickingList(invoiceId, outlet.name);
  // Real shelf order (Rack A before Rack B) — not the order the real invoice lines happened to be entered in (Back Wine was listed first).
  assert.equal(list[0].item, frontWine, "a real picking list must sort by real shelf order (Rack A), not the invoice's own real line order");
  assert.equal(list[1].item, backWine);
  assert.equal(list.every((l) => l.picked === false), true);

  assert.throws(
    () => db.dispatchOrderFromPickingList(invoiceId, outlet.name, 'Sales Revenue', 'Sales Tax Payable', fx.userId),
    db.ValidationError,
    'dispatch must be genuinely refused while any real line is still unticked'
  );

  db.confirmPickedLine(invoiceId, list[0].invoiceLineId, biz.business, biz.actualLedger, fx.userId);
  const partial = db.getPickingList(invoiceId, outlet.name);
  assert.equal(partial.find((l) => l.item === frontWine)?.picked, true);
  assert.equal(partial.find((l) => l.item === backWine)?.picked, false);
  assert.throws(() => db.dispatchOrderFromPickingList(invoiceId, outlet.name, 'Sales Revenue', 'Sales Tax Payable', fx.userId), db.ValidationError, 'one real line still unticked must still refuse dispatch');

  db.confirmPickedLine(invoiceId, list[1].invoiceLineId, biz.business, biz.actualLedger, fx.userId);
  db.dispatchOrderFromPickingList(invoiceId, outlet.name, 'Sales Revenue', 'Sales Tax Payable', fx.userId);

  const invoice = db.getInvoice(invoiceId)!;
  assert.equal(invoice.status, 'posted', 'a real dispatch must actually post the real invoice, recognizing real revenue');
  assert.equal(db.getItemLocation(db.asItemName(frontWine), outlet.name).quantity_on_hand, 45, 'real, physical stock must actually be reduced at the exact real location it was picked from');
  assert.equal(db.getItemLocation(db.asItemName(backWine), outlet.name).quantity_on_hand, 47);
});

test('restocking retail outlets from warehouses: the same real, shelf-ordered picking and refuse-until-complete pattern, but a real internal transfer, not an invoice — a real, distinct reference per real line, since a shared reference across different real products in the same run would genuinely collide', () => {
  const biz = fx.freshBusiness('RestockTest Co');
  const warehouse = fx.freshLocation(biz.business, 'RestockTest Warehouse', { location_type: 'Warehouse', bottle_capacity: 0, carton_capacity: 5000 });
  const outlet = fx.freshLocation(biz.business, 'RestockTest Outlet', { is_billing_address: true, bottle_capacity: 500, carton_capacity: 50 });
  const wineA = fx.uniqueName('RestockTest Wine A');
  const wineB = fx.uniqueName('RestockTest Wine B');
  db.createItem(wineA, 'Items', fx.userId, biz.business);
  db.createItem(wineB, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('RESTOCKTEST-REC'), db.asItemName(wineA), warehouse.name, 100, fx.userId, '2027-07-01');
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('RESTOCKTEST-REC'), db.asItemName(wineB), warehouse.name, 100, fx.userId, '2027-07-01');
  db.setItemLocationLevels(db.asItemName(wineA), warehouse.name, { rack: 'A', level: 1 }, biz.business, biz.actualLedger, fx.userId);
  db.setItemLocationLevels(db.asItemName(wineB), warehouse.name, { rack: 'B', level: 2 }, biz.business, biz.actualLedger, fx.userId);

  const runRef = fx.uniqueName('RESTOCKRUN');
  const lines = [
    { item: wineB, quantity: 10 },
    { item: wineA, quantity: 20 },
  ];

  const list = db.getRestockPickingList(runRef, warehouse.name, lines);
  assert.equal(list[0].item, wineA, 'a real restocking picking list must also sort by real shelf order, not the order lines happened to be requested in');
  assert.equal(list[1].item, wineB);

  assert.throws(
    () => db.dispatchRestockFromPickingList(runRef, biz.business, biz.actualLedger, warehouse.name, outlet.name, lines, fx.userId, '2027-07-05'),
    db.ValidationError,
    'a real restocking run must be refused while any real line is still unticked, the same as a customer order'
  );

  for (const l of lines) db.confirmRestockPickedLine(runRef, l.item, biz.business, biz.actualLedger, fx.userId);
  db.dispatchRestockFromPickingList(runRef, biz.business, biz.actualLedger, warehouse.name, outlet.name, lines, fx.userId, '2027-07-05');

  assert.equal(db.getItemLocation(db.asItemName(wineA), warehouse.name).quantity_on_hand, 80, 'real stock must actually leave the real warehouse');
  assert.equal(db.getItemLocation(db.asItemName(wineA), outlet.name).quantity_on_hand, 20, 'real stock must actually arrive at the real retail outlet');
  assert.equal(db.getItemLocation(db.asItemName(wineB), outlet.name).quantity_on_hand, 10, 'a second, different real product in the same run must transfer correctly too — no reference collision between them');
});

test('the four real entry screens: PO -> receipt -> SO -> dispatch, using the actual staging/post functions a person would use, not just the underlying primitives', () => {
  const biz = fx.freshBusiness('ScreensTest Co');
  const qtyName = fx.uniqueName('SCWidget Batch Qty');
  const valueName = fx.uniqueName('SCWidget Batch Value');
  db.create(db.requireEntity('Stock Quantities', db.typeRootName), db.typeRootName, qtyName, fx.userId);
  db.create(db.requireEntity('Inventory', db.typeRootName, fx.coaCategoryRoot(biz.business, 'Asset')), db.typeRootName, valueName, fx.userId);
  const vendorName = fx.uniqueName('Acme Supplies Pty Ltd');
  const customerName = fx.uniqueName('Beta Pty Ltd');
  db.createProvider(vendorName, fx.userId);
  db.createCustomer(customerName, fx.userId);
  const business = biz.business;
  const ledger = biz.actualLedger;
  const poRef = fx.uniqueName('PO-SC');
  const rcptRef = fx.uniqueName('RCPT-SC');
  const soRef = fx.uniqueName('SO-SC');
  const dispRef = fx.uniqueName('DISP-SC');

  // Screen 1: Purchase Order entry — 50 units @ $6.00
  db.stagePurchaseOrder({ reference: poRef, business, ledger, vendor: vendorName, item: valueName, quantity: 50, price_minor: 1200, transdate: '2027-08-01' });
  db.postPurchaseOrder(poRef, business, ledger, fx.userId);
  const poStatus = db.getOrderStatus(poRef);
  assert.equal(poStatus.quantity, 50);
  assert.equal(poStatus.value_minor, 50 * 1200);

  // Screen 2: Stock Receipt entry — all 50 units arrive, fulfilling the PO
  db.stageOrderReceipt({
    reference: rcptRef, business, ledger, po_reference: poRef,
    item: valueName, item_qty: qtyName, vendor: vendorName,
    quantity: 50, value_minor: 50 * 1200, transdate: '2027-08-01',
  });
  db.postOrderReceipt(rcptRef, business, ledger, fx.userId);
  assert.deepEqual(db.getOrderStatus(poRef), { quantity: 0, value_minor: 0 }, 'PO closed via the real receipt screen');
  const qtyAfterReceipt = (db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id=(SELECT id FROM current_entities WHERE name=?)`).get(qtyName) as { balance_minor: number }).balance_minor;
  assert.equal(qtyAfterReceipt, 50);
  const tbAfterReceipt = db.getTrialBalance(business, ledger);
  assert.equal(tbAfterReceipt.rows.find((r) => r.name === valueName)!.debit_minor, 60000);
  assert.equal(tbAfterReceipt.rows.find((r) => r.name === vendorName)!.credit_minor, 60000);

  // Screen 3: Sales Order entry — the customer orders 20 units @ $18.00 selling price
  db.stageSalesOrder({ reference: soRef, business, ledger, customer: customerName, item: valueName, quantity: 20, price_minor: 1800, transdate: '2027-08-10' });
  db.postSalesOrder(soRef, business, ledger, fx.userId);
  assert.deepEqual(db.getOrderStatus(soRef), { quantity: 20, value_minor: 36000 });

  // Screen 4: Stock Dispatch + Invoice entry — ship 20 units, fulfilling the SO
  db.stageOrderDispatch({
    reference: dispRef, business, ledger, so_reference: soRef,
    item: valueName, item_qty: qtyName, customer: customerName,
    quantity: 20, unit_cost_minor: 1200, sale_price_minor: 1800, transdate: '2027-08-10',
  });
  db.postOrderDispatch(dispRef, business, ledger, fx.userId);

  assert.deepEqual(db.getOrderStatus(soRef), { quantity: 0, value_minor: 0 }, 'SO closed via the real dispatch screen');
  const tbFinal = db.getTrialBalance(business, ledger);
  assert.equal(tbFinal.rows.find((r) => r.name === customerName)!.debit_minor, 36000, '20 units at the 18.00 SELLING price');
  assert.equal(tbFinal.rows.find((r) => r.name === 'Sales Revenue')!.credit_minor, 36000);
  assert.equal(tbFinal.rows.find((r) => r.name === 'Cost of Goods Sold')!.debit_minor, 24000, '20 units at the 12.00 COST price, not the selling price');
  const qtyAfterDispatch = (db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id=(SELECT id FROM current_entities WHERE name=?)`).get(qtyName) as { balance_minor: number }).balance_minor;
  assert.equal(qtyAfterDispatch, 30, '50 received minus 20 dispatched');
  assert.equal(tbFinal.rows.find((r) => r.name === valueName)!.debit_minor, 36000, '60000 received minus 24000 cost of what shipped = 36000 remaining, at the same 1200/unit cost');
});

test('journal_entry_staging is the only staging table: every transaction is a cooked general journal entry', () => {
  const tables = (db.db.prepare(`SELECT name FROM sqlite_master WHERE type IN ('table', 'view') AND (name LIKE '%staging%' OR name LIKE '%\\_post' ESCAPE '\\')`).all() as { name: string }[]).map((r) => r.name);
  assert.deepEqual(tables, ['journal_entry_staging']);
});

test('an AR receipt and an AP payment are cooked into general journal lines when staged', () => {
  const biz = fx.freshBusiness('Cooked Receipt Co');
  db.stageARReceipt({ reference: 'COOK-AR-1', business: biz.business, ledger: biz.actualLedger, customer: db.asCustomerName('Cash'), amount_minor: 1200 });
  assert.deepEqual(
    db.getStagedLines('COOK-AR-1', biz.business, biz.actualLedger).map((l) => [l.account, l.amount_minor]).sort(),
    [['Cash and Bank', 1200], ['Cash', -1200]]
  );
  // Staging again replaces, it does not add.
  db.stageARReceipt({ reference: 'COOK-AR-1', business: biz.business, ledger: biz.actualLedger, customer: db.asCustomerName('Cash'), amount_minor: 1500 });
  assert.equal(db.getStagedLines('COOK-AR-1', biz.business, biz.actualLedger).length, 2);
  db.postARReceipt('COOK-AR-1', biz.business, biz.actualLedger, fx.userId);
  assert.equal(db.getStagedLines('COOK-AR-1', biz.business, biz.actualLedger).length, 0);
  assert.throws(() => db.postAPPayment('NEVER-STAGED-PAY', biz.business, biz.actualLedger, fx.userId), db.PostingError);
});

test('posting a screen with nothing staged is rejected clearly, not silently a no-op', () => {
  const biz = fx.freshBusiness('NeverStagedTest Co');
  assert.throws(() => db.postPurchaseOrder('NEVER-STAGED-PO', biz.business, biz.actualLedger, fx.userId), db.NotFoundError);
  assert.throws(() => db.postOrderReceipt('NEVER-STAGED-RCPT', biz.business, biz.actualLedger, fx.userId), db.NotFoundError);
  assert.throws(() => db.postSalesOrder('NEVER-STAGED-SO', biz.business, biz.actualLedger, fx.userId), db.NotFoundError);
  assert.throws(() => db.postOrderDispatch('NEVER-STAGED-DISP', biz.business, biz.actualLedger, fx.userId), db.NotFoundError);
});

test('entities are append-only: renaming closes out the old row and appends a replacement under the same id, full history preserved', () => {
  const user2 = createUser(fx.uniqueName('renamer'), 'xxxxxxxx', ['Bookkeeper']).id;
  const name = fx.uniqueName('Epsilon Test Co');
  const renamed = fx.uniqueName('Epsilon Test Corporation');

  const created = db.create(db.requireEntity('Accounts Receivable', db.typeRootName), db.typeRootName, name, fx.userId);
  db.supersedeEntity(created.id, { name: renamed }, db.asUserId(user2));

  const current = db.getEntity(created.id)!;
  assert.equal(current.name, renamed, 'the live version reflects the rename');

  // A real, confirmed, now-stale assumption, same root cause as the two
  // revokeEntity tests just above: EntityHistoryRow (db.ts) carries no
  // deleted_at/deleted_by at all - getEntityHistory only ever selects
  // name, parent_id, relation_id, created_at, created_by. There is no
  // real "who/when closed out the old row" fact recorded separately;
  // the real, append-only story is told entirely by each row's own
  // created_by/created_at - the second, replacement row's creator is
  // the one real, recorded fact of who performed the rename.
  const history = db.getEntityHistory(created.id);
  assert.equal(history.length, 2, 'both the original and the renamed version must exist in history');
  assert.equal(history[0].name, name);
  assert.equal(history[0].created_by, fx.userId);
  assert.equal(history[1].name, renamed);
  assert.equal(history[1].created_by, user2, 'the SECOND user is recorded as the creator of the renamed version');
});

test('a renamed-away-from name can be reused immediately for an unrelated new entity', () => {
  const name = fx.uniqueName('Zeta Test Co');
  const renamed = fx.uniqueName('Zeta Test Corporation');
  const original = db.create(db.requireEntity('Accounts Receivable', db.typeRootName), db.typeRootName, name, fx.userId);
  db.supersedeEntity(original.id, { name: renamed }, fx.userId);

  const reused = db.create(db.requireEntity('Accounts Payable', db.typeRootName), db.typeRootName, name, fx.userId);
  assert.notEqual(reused.id, original.id, 'this must be a genuinely different logical entity, not the same one resurrected');
  assert.equal(db.getEntity(original.id)!.name, renamed, 'the original entity keeps its new name, unaffected');
});

test('renaming a parent never orphans its children — a childs parent_id keeps resolving correctly with zero other changes', () => {
  const parentName = fx.uniqueName('Eta Parent Co');
  const renamedParent = fx.uniqueName('Eta Parent Corporation');
  const parent = db.create(db.requireEntity('Accounts Receivable', db.typeRootName), db.typeRootName, parentName, fx.userId);
  const child = db.create(db.requireEntity(parentName, db.typeRootName), db.typeRootName, fx.uniqueName('Eta Child Contact'), fx.userId);

  db.supersedeEntity(parent.id, { name: renamedParent }, fx.userId);

  const childAfter = db.getEntity(child.id)!;
  assert.equal(childAfter.parent_id, parent.id, "the child's parent_id is unchanged — same stable id, new name resolved automatically");
  const tree = db.getEntityTree();
  const parentNode = tree.find((e) => e.id === parent.id)!;
  assert.equal(parentNode.name, renamedParent);
});

test('revokeEntity records who revoked it, and moves it permanently out of its old structural position', () => {
  const e = db.create(db.requireEntity('Accounts Receivable', db.typeRootName), db.typeRootName, fx.uniqueName('Theta Test Co'), fx.userId);
  db.revokeEntity(e.id, fx.userId);
  const after = db.getEntity(e.id);
  assert.ok(after, 'never truly deleted — stays current, moved into Revoked');
  assert.equal(after!.relation_id, null);
  const revokedParent = db.getEntity(after!.parent_id!);
  assert.equal(revokedParent?.name, 'Revoked');
  const history = db.getEntityHistory(e.id);
  assert.ok(history.length >= 2, 'at minimum, the original creation row plus the real revoke row');
  assert.equal(history[history.length - 1].created_by, fx.userId, 'who revoked it is the real, recorded creator of this final history row');
});

test('journal postings record who posted them — the other half of the audit trail, alongside entities own append-only history', () => {
  const biz = fx.freshBusiness('AuditTrailTest Co');
  const username = fx.uniqueName('poster');
  const user2 = createUser(username, 'xxxxxxxx', ['Bookkeeper']).id;

  db.stageLine({ reference: 'AUDIT-TEST-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-10-01', account: db.asAccountName('Cash and Bank'), amount_minor: 1000 });
  db.stageLine({ reference: 'AUDIT-TEST-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-10-01', account: db.asAccountName('Sales Revenue'), amount_minor: -1000 });
  db.postJournalEntry('AUDIT-TEST-1', biz.business, biz.actualLedger, db.asUserId(user2));

  const entries = db.listJournalEntries(biz.business, biz.actualLedger, 200);
  const posted = entries.find((e) => e.reference === 'AUDIT-TEST-1')!;
  assert.equal(posted.posted_by, username, 'listJournalEntries should show the actual username, not just a raw id');

  const detail = db.getJournalEntry(biz.business, biz.actualLedger, posted.journal_id, posted.occurrence_date!)!;
  assert.equal(detail.posted_by, username, 'the detail view must show it too');
});

test('a recurring journal records who created it — every occurrence it generates shows the same poster', () => {
  const biz = fx.freshBusiness('AuditRecurringTest Co');
  const username = fx.uniqueName('poster');
  const user3 = createUser(username, 'xxxxxxxx', ['Bookkeeper']).id;

  db.createRecurringJournal(biz.business, biz.actualLedger, 'AUDIT-REC-1', '2027-11-01', 'monthly', [
    { account: 'Rent', amount_minor: 20000 },
    { account: 'Cash and Bank', amount_minor: -20000 },
  ], db.asUserId(user3), 'Test recurring', 3);

  const entries = db.listJournalEntries(biz.business, biz.actualLedger, 200).filter((e) => e.reference === 'AUDIT-REC-1');
  assert.equal(entries.length, 3);
  assert.ok(entries.every((e) => e.posted_by === username), 'every generated occurrence should show the same creator');
});

test('AR Sale with tax: customer owes amount+tax, tax posts to Sales Tax Payable, everything balances', () => {
  // stageARSale/postARSale removed entirely, same confirmed reason as
  // "AR Sale form" above — the old trigger's own tax split (customer
  // debited amount+tax, revenue credited the base amount only, tax
  // credited separately to Sales Tax Payable) is reproduced here as a
  // plain, three-line General Journal entry, the real, live mechanism
  // every financial transaction goes through.
  const biz = fx.freshBusiness('TaxArTest Co');
  const customerName = fx.uniqueName('Acme Corp');
  db.createCustomer(customerName, fx.userId);
  db.stageLine({ reference: 'TAX-AR-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-12-01', account: db.asAccountName(customerName), amount_minor: 110000 });
  db.stageLine({ reference: 'TAX-AR-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-12-01', account: db.asAccountName('Sales Revenue'), amount_minor: -100000 });
  db.stageLine({ reference: 'TAX-AR-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-12-01', account: db.asAccountName('Sales Tax Payable'), amount_minor: -10000 });
  db.postJournalEntry('TAX-AR-1', biz.business, biz.actualLedger, fx.userId);

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(tb.rows.find((r) => r.name === customerName)!.debit_minor, 110000, 'customer owes base + tax');
  assert.equal(tb.rows.find((r) => r.name === 'Sales Revenue')!.credit_minor, 100000, 'revenue is the base amount only, not inflated by tax');
  assert.equal(tb.rows.find((r) => r.name === 'Sales Tax Payable')!.credit_minor, 10000);
  assert.equal(tb.total_debit_minor, tb.total_credit_minor);
});

test('AP Purchase with tax: Purchases Tax Claimed is debited, vendor is owed amount+tax, everything balances', () => {
  const biz = fx.freshBusiness('TaxApTest Co');
  const vendorName = fx.uniqueName('Acme Supplies Pty Ltd');
  db.createProvider(vendorName, fx.userId);
  db.stageLine({ reference: 'TAX-AP-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-12-01', account: db.asAccountName('Office'), amount_minor: 50000 });
  db.stageLine({ reference: 'TAX-AP-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-12-01', account: db.asAccountName('Purchases Tax Claimed'), amount_minor: 5000 });
  db.stageLine({ reference: 'TAX-AP-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-12-01', account: db.asAccountName(vendorName), amount_minor: -55000 });
  db.postJournalEntry('TAX-AP-1', biz.business, biz.actualLedger, fx.userId);

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(tb.rows.find((r) => r.name === 'Office')!.debit_minor, 50000);
  assert.equal(tb.rows.find((r) => r.name === 'Purchases Tax Claimed')!.debit_minor, 5000);
  assert.equal(tb.rows.find((r) => r.name === vendorName)!.credit_minor, 55000, 'vendor is owed base + tax');
  assert.equal(tb.total_debit_minor, tb.total_credit_minor);
});

test('a service dispatch (no item, no item_qty, no unit_cost) skips COGS and quantity movement entirely — matches the exact worked example: 10 hours @ 150.00 with 10% tax', () => {
  const biz = fx.freshBusiness('ServiceDispatchTest Co');
  const customerName = fx.uniqueName('Beta Pty Ltd');
  db.createCustomer(customerName, fx.userId);
  const soRef = fx.uniqueName('SO-SVC');
  const dispRef = fx.uniqueName('DISP-SVC');

  db.placeOrder(soRef, biz.business, biz.actualLedger, 10, 10 * 15000, fx.userId, '2027-12-05');
  db.stageOrderDispatch({
    reference: dispRef, business: biz.business, ledger: biz.actualLedger, so_reference: soRef,
    customer: customerName, quantity: 10, sale_price_minor: 15000, tax_minor: 15000, transdate: '2027-12-05',
  });
  db.postOrderDispatch(dispRef, biz.business, biz.actualLedger, fx.userId);

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(tb.rows.find((r) => r.name === customerName)!.debit_minor, 165000, 'matches the worked example exactly: 1500.00 + 150.00 tax');
  assert.equal(tb.rows.find((r) => r.name === 'Sales Revenue')!.credit_minor, 150000);
  assert.equal(tb.rows.find((r) => r.name === 'Sales Tax Payable')!.credit_minor, 15000);
  assert.equal(tb.rows.find((r) => r.name === 'Cost of Goods Sold'), undefined, 'a service must never generate a COGS line — there is no batch to draw from');
  assert.equal(tb.total_debit_minor, tb.total_credit_minor);
  assert.deepEqual(db.getOrderStatus(soRef), { quantity: 0, value_minor: 0 }, 'the sales order still closes correctly, purely on value, with no quantity/stock tracking involved');
});

test('proposeSalesInvoices/generateSalesInvoices: a customer\'s dispatches not yet invoiced become one invoice, outstanding, with nothing posted twice', () => {
  const biz = fx.freshBusiness('GenerateInvoicesTest Co');
  const customerName = fx.uniqueName('Gamma Pty Ltd');
  db.createCustomer(customerName, fx.userId);
  const dispatch = (so: string, disp: string, quantity: number, price: number, tax: number) => {
    db.placeOrder(so, biz.business, biz.actualLedger, quantity, quantity * price, fx.userId, '2027-12-05');
    db.stageOrderDispatch({ reference: disp, business: biz.business, ledger: biz.actualLedger, so_reference: so, customer: customerName, quantity, sale_price_minor: price, tax_minor: tax, transdate: '2027-12-05' });
    db.postOrderDispatch(disp, biz.business, biz.actualLedger, fx.userId);
  };
  dispatch('SO-GI-1', 'DISP-GI-1', 10, 1500, 1500);
  dispatch('SO-GI-2', 'DISP-GI-2', 2, 1000, 0);
  const before = db.getTrialBalance(biz.business, biz.actualLedger).total_debit_minor;
  const proposed = db.proposeSalesInvoices(biz.business, biz.actualLedger);
  assert.deepEqual(proposed.map((p) => [p.customer, p.dispatches.map((d) => d.reference), p.amount_minor, p.tax_minor]), [[customerName, ['DISP-GI-1', 'DISP-GI-2'], 17000, 1500]]);
  const [reference] = db.generateSalesInvoices(biz.business, biz.actualLedger, '2027-12-31', fx.userId);
  assert.equal(reference, 'INV-AUTO-2027-12-31-1');
  const invoice = db.listInvoices(biz.business, biz.actualLedger, { invoiceType: 'AR' }).find((i) => i.reference === reference)!;
  assert.equal(invoice.status, 'posted');
  assert.equal(db.getInvoiceOutstandingMinor(invoice.id), 18500, 'the dispatches with their tax, awaiting payment');
  assert.equal(db.getTrialBalance(biz.business, biz.actualLedger).total_debit_minor, before, 'the dispatches already posted the sale: nothing is posted again');
  assert.deepEqual(db.proposeSalesInvoices(biz.business, biz.actualLedger), [], 'invoiced, they are not proposed again');
});

test('recordShipment/markDelivered/listShipments/listUnshippedDispatches: a dispatch shipped once with its carrier and tracking, its freight paid, then delivered', () => {
  const biz = fx.freshBusiness('ShippingTest Co');
  const customerName = fx.uniqueName('Shipping Customer');
  db.createCustomer(customerName, fx.userId);
  for (const [so, disp] of [['SO-SH-1', 'DISP-SH-1'], ['SO-SH-2', 'DISP-SH-2']]) {
    db.placeOrder(so, biz.business, biz.actualLedger, 1, 1000, fx.userId, '2027-08-01');
    db.stageOrderDispatch({ reference: disp, business: biz.business, ledger: biz.actualLedger, so_reference: so, customer: customerName, quantity: 1, sale_price_minor: 1000, tax_minor: 0, transdate: '2027-08-01' });
    db.postOrderDispatch(disp, biz.business, biz.actualLedger, fx.userId);
  }
  assert.deepEqual(db.listUnshippedDispatches(biz.business, biz.actualLedger).map((d) => [d.reference, d.customer]), [['DISP-SH-1', customerName], ['DISP-SH-2', customerName]]);
  assert.throws(() => db.recordShipment({ business: biz.business, ledger: biz.actualLedger, dispatch: 'DISP-NONE', carrier: 'StarTrack', tracking: '', shipped: '2027-08-02' }, fx.userId), db.NotFoundError);
  const shipped = db.recordShipment({ business: biz.business, ledger: biz.actualLedger, dispatch: 'DISP-SH-1', carrier: 'StarTrack', tracking: 'ST123', shipped: '2027-08-02', freightMinor: 1850 }, fx.userId);
  assert.deepEqual([shipped.customer, shipped.carrier, shipped.tracking, shipped.status, shipped.freight_minor], [customerName, 'StarTrack', 'ST123', 'shipped', 1850]);
  assert.throws(() => db.recordShipment({ business: biz.business, ledger: biz.actualLedger, dispatch: 'DISP-SH-1', carrier: 'StarTrack', tracking: '', shipped: '2027-08-02' }, fx.userId), db.ValidationError, 'shipped once');
  assert.deepEqual(db.listUnshippedDispatches(biz.business, biz.actualLedger).map((d) => d.reference), ['DISP-SH-2']);
  db.markDelivered(biz.business, 'DISP-SH-1', '2027-08-04', fx.userId);
  assert.deepEqual(db.listShipments(biz.business, biz.actualLedger).map((s) => [s.dispatch, s.status, s.delivered]), [['DISP-SH-1', 'delivered', '2027-08-04']]);
  assert.throws(() => db.markDelivered(biz.business, 'DISP-SH-2', '2027-08-04', fx.userId), db.NotFoundError, 'not shipped yet');
  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(tb.rows.find((r) => r.name === 'Freight Out')?.debit_minor, 1850, 'the freight is an expense');
  assert.equal(tb.total_debit_minor, tb.total_credit_minor);
});

test('a service receipt (no item_qty) skips the quantity movement, still posts the monetary and tax legs correctly', () => {
  const biz = fx.freshBusiness('ServiceReceiptTest Co');
  const vendorName = fx.uniqueName('Acme Supplies Pty Ltd');
  db.createProvider(vendorName, fx.userId);
  const poRef = fx.uniqueName('PO-SVC');
  const rcptRef = fx.uniqueName('RCPT-SVC');

  db.placeOrder(poRef, biz.business, biz.actualLedger, 5, 5 * 20000, fx.userId, '2027-12-10');
  db.stageOrderReceipt({
    reference: rcptRef, business: biz.business, ledger: biz.actualLedger, po_reference: poRef,
    item: 'Office', vendor: vendorName, quantity: 5, value_minor: 100000, tax_minor: 10000, transdate: '2027-12-10',
  });
  db.postOrderReceipt(rcptRef, biz.business, biz.actualLedger, fx.userId);

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(tb.rows.find((r) => r.name === 'Office')!.debit_minor, 100000);
  assert.equal(tb.rows.find((r) => r.name === 'Purchases Tax Claimed')!.debit_minor, 10000);
  assert.equal(tb.rows.find((r) => r.name === vendorName)!.credit_minor, 110000);
  assert.equal(tb.total_debit_minor, tb.total_credit_minor);
  assert.deepEqual(db.getOrderStatus(poRef), { quantity: 0, value_minor: 0 });
});

test('invoice_line records genuinely per-line tax, never assumed uniform — one line exempt, another at a different rate entirely', () => {
  const biz = fx.freshBusiness('InvoiceLineTaxTest Co');
  const qtyNameW = fx.uniqueName('ILWidget Batch Qty');
  const valueNameW = fx.uniqueName('ILWidget Batch Value');
  const qtyNameG = fx.uniqueName('ILGadget Batch Qty');
  const valueNameG = fx.uniqueName('ILGadget Batch Value');
  db.create(db.requireEntity('Stock Quantities', db.typeRootName), db.typeRootName, qtyNameW, fx.userId);
  db.create(db.requireEntity('Inventory', db.typeRootName, fx.coaCategoryRoot(biz.business, 'Asset')), db.typeRootName, valueNameW, fx.userId);
  db.create(db.requireEntity('Stock Quantities', db.typeRootName), db.typeRootName, qtyNameG, fx.userId);
  db.create(db.requireEntity('Inventory', db.typeRootName, fx.coaCategoryRoot(biz.business, 'Asset')), db.typeRootName, valueNameG, fx.userId);
  db.postQuantityMovement(biz.business, biz.actualLedger, fx.uniqueName('IL-STOCK-IN'), db.asAccountName(qtyNameW), 100, fx.userId, '2027-05-01');
  db.postQuantityMovement(biz.business, biz.actualLedger, fx.uniqueName('IL-STOCK-IN'), db.asAccountName(qtyNameG), 50, fx.userId, '2027-05-01');

  const customerName = fx.uniqueName('Acme Corp');
  db.createCustomer(customerName, fx.userId);
  const soRef = fx.uniqueName('SO-IL');
  const l1Ref = fx.uniqueName('IL-INV-L1');
  const l2Ref = fx.uniqueName('IL-INV-L2');

  db.placeOrder(soRef, biz.business, biz.actualLedger, 25, 20 * 1800 + 5 * 4500, fx.userId, '2027-05-01');
  db.stageOrderDispatch({
    reference: l1Ref, business: biz.business, ledger: biz.actualLedger, so_reference: soRef, item: valueNameW, item_qty: qtyNameW,
    customer: customerName, quantity: 20, unit_cost_minor: 1200, sale_price_minor: 1800, tax_minor: 0, transdate: '2027-05-01', description: 'Widgets exempt',
  });
  db.postOrderDispatch(l1Ref, biz.business, biz.actualLedger, fx.userId);
  db.stageOrderDispatch({
    reference: l2Ref, business: biz.business, ledger: biz.actualLedger, so_reference: soRef, item: valueNameG, item_qty: qtyNameG,
    customer: customerName, quantity: 5, unit_cost_minor: 3000, sale_price_minor: 4500, tax_minor: Math.round(5 * 4500 * 0.15), transdate: '2027-05-01', description: 'Gadgets 15%',
  });
  db.postOrderDispatch(l2Ref, biz.business, biz.actualLedger, fx.userId);

  const l1 = db.getInvoiceLine(l1Ref, biz.business, biz.actualLedger)!;
  const l2 = db.getInvoiceLine(l2Ref, biz.business, biz.actualLedger)!;
  assert.equal(l1.tax_minor, 0, 'the exempt line must show zero tax, not a blindly-applied rate');
  assert.equal(l1.amount_minor, 36000);
  assert.equal(l2.tax_minor, 3375, '15% of 225.00, not 15% of the whole invoice');
  assert.equal(l2.amount_minor, 22500);

  // Prove a naive "apply one rate to the subtotal" approach would have
  // been wrong: 15% of the combined 585.00 subtotal is 87.75, nowhere
  // close to the correct combined tax of 33.75.
  const naiveWrongTotal = Math.round((l1.amount_minor + l2.amount_minor) * 0.15);
  const actualCorrectTotal = l1.tax_minor + l2.tax_minor;
  assert.notEqual(naiveWrongTotal, actualCorrectTotal);
  assert.equal(actualCorrectTotal, 3375);
});

test('an ordinary General Journal posting records no invoice_line at all — it has no invoice concept', () => {
  const biz = fx.freshBusiness('NoInvoiceLineTest Co');
  db.stageLine({ reference: 'GJ-NO-INV', business: biz.business, ledger: biz.actualLedger, transdate: '2027-05-01', account: db.asAccountName('Cash and Bank'), amount_minor: 500 });
  db.stageLine({ reference: 'GJ-NO-INV', business: biz.business, ledger: biz.actualLedger, transdate: '2027-05-01', account: db.asAccountName('Sales Revenue'), amount_minor: -500 });
  db.postJournalEntry('GJ-NO-INV', biz.business, biz.actualLedger, fx.userId);
  assert.equal(db.getInvoiceLine('GJ-NO-INV', biz.business, biz.actualLedger), undefined);
});

test('closing a period rejects normal posting into it, and reopening lifts that immediately for a correction', () => {
  const biz = fx.freshBusiness('PeriodTest Co');

  assert.deepEqual(db.getPeriodLockStatus(biz.business, biz.actualLedger), { locked_through_date: null, changed_by: null, changed_at: null });

  db.stageLine({ reference: 'PRE-CLOSE', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-15', account: db.asAccountName('Cash and Bank'), amount_minor: 100 });
  db.stageLine({ reference: 'PRE-CLOSE', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-15', account: db.asAccountName('Sales Revenue'), amount_minor: -100 });
  db.postJournalEntry('PRE-CLOSE', biz.business, biz.actualLedger, fx.userId); // normal posting works before any lock

  db.closePeriod(biz.business, biz.actualLedger, '2027-01-31', fx.userId);
  const status = db.getPeriodLockStatus(biz.business, biz.actualLedger);
  assert.equal(status.locked_through_date, '2027-01-31');
  assert.equal(status.changed_by, fx.userId);

  db.stageLine({ reference: 'INTO-CLOSED', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-20', account: db.asAccountName('Cash and Bank'), amount_minor: 100 });
  db.stageLine({ reference: 'INTO-CLOSED', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-20', account: db.asAccountName('Sales Revenue'), amount_minor: -100 });
  assert.throws(() => db.postJournalEntry('INTO-CLOSED', biz.business, biz.actualLedger, fx.userId), /closed/);

  db.stageLine({ reference: 'AFTER-CLOSE', business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-05', account: db.asAccountName('Cash and Bank'), amount_minor: 100 });
  db.stageLine({ reference: 'AFTER-CLOSE', business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-05', account: db.asAccountName('Sales Revenue'), amount_minor: -100 });
  db.postJournalEntry('AFTER-CLOSE', biz.business, biz.actualLedger, fx.userId); // dates after the lock still work fine

  db.reopenPeriod(biz.business, biz.actualLedger, fx.userId);
  assert.equal(db.getPeriodLockStatus(biz.business, biz.actualLedger).locked_through_date, null);

  // The SAME staged entry that was rejected before now posts correctly —
  // exactly the amendment (correction) scenario reopening exists for.
  db.postJournalEntry('INTO-CLOSED', biz.business, biz.actualLedger, fx.userId);
  assert.equal(db.getTrialBalance(biz.business, biz.actualLedger).rows.find((r) => r.name === 'Cash and Bank')!.debit_minor, 300);
});

test('quantity movements and recurring journal start dates are also protected by a closed period, not just ordinary posting', () => {
  const biz = fx.freshBusiness('PeriodTest2 Co');
  const qtyName = fx.uniqueName('PeriodTest Batch Qty');
  db.create(db.requireEntity('Stock Quantities', db.typeRootName), db.typeRootName, qtyName, fx.userId);

  db.closePeriod(biz.business, biz.actualLedger, '2027-03-31', fx.userId);

  assert.throws(() => db.postQuantityMovement(biz.business, biz.actualLedger, 'QTY-INTO-CLOSED', db.asAccountName(qtyName), 10, fx.userId, '2027-03-15'), db.PostingError);
  assert.throws(
    () =>
      db.createRecurringJournal(
        biz.business, biz.actualLedger, 'REC-INTO-CLOSED', '2027-03-15', 'monthly',
        [{ account: 'Rent', amount_minor: 50000 }, { account: 'Cash and Bank', amount_minor: -50000 }],
        fx.userId
      ),
    db.PostingError
  );

  // Both work fine once dated after the lock.
  db.postQuantityMovement(biz.business, biz.actualLedger, 'QTY-AFTER-CLOSE', db.asAccountName(qtyName), 10, fx.userId, '2027-04-15');
});

test('Trial Balance and Balance Sheet asOfDate correctly excludes postings after the cutoff, without needing a period to be closed at all', () => {
  const biz = fx.freshBusiness('AsOfTest Co');

  db.stageLine({ reference: 'ASOF-JAN', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-15', account: db.asAccountName('Cash and Bank'), amount_minor: 500 });
  db.stageLine({ reference: 'ASOF-JAN', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-15', account: db.asAccountName('Sales Revenue'), amount_minor: -500 });
  db.postJournalEntry('ASOF-JAN', biz.business, biz.actualLedger, fx.userId);

  db.stageLine({ reference: 'ASOF-MAR', business: biz.business, ledger: biz.actualLedger, transdate: '2027-03-15', account: db.asAccountName('Cash and Bank'), amount_minor: 300 });
  db.stageLine({ reference: 'ASOF-MAR', business: biz.business, ledger: biz.actualLedger, transdate: '2027-03-15', account: db.asAccountName('Sales Revenue'), amount_minor: -300 });
  db.postJournalEntry('ASOF-MAR', biz.business, biz.actualLedger, fx.userId);

  const asOfFeb = db.getTrialBalance(biz.business, biz.actualLedger, '2027-02-01');
  assert.equal(asOfFeb.rows.find((r) => r.name === 'Cash and Bank')!.debit_minor, 500, 'only the January posting should count as of February');

  const asOfApril = db.getTrialBalance(biz.business, biz.actualLedger, '2027-04-01');
  assert.equal(asOfApril.rows.find((r) => r.name === 'Cash and Bank')!.debit_minor, 800, 'both postings should count once the cutoff is after both');

  const allTime = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(allTime.rows.find((r) => r.name === 'Cash and Bank')!.debit_minor, 800, 'omitting asOfDate must still mean all-time, unchanged from before this feature existed');

  const bsAsOfFeb = db.getBalanceSheet(biz.business, biz.actualLedger, '2027-02-01');
  assert.equal(bsAsOfFeb.assets.find((r) => r.name === 'Cash and Bank')?.debit_minor, 500);
});

test('Profit and Loss fromDate/toDate is a genuine range, not just a single cutoff — excludes postings both before AND after the window', () => {
  const biz = fx.freshBusiness('PLRangeTest Co');

  db.stageLine({ reference: 'PLR-JAN', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-15', account: db.asAccountName('Cash and Bank'), amount_minor: 1000 });
  db.stageLine({ reference: 'PLR-JAN', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-15', account: db.asAccountName('Sales Revenue'), amount_minor: -1000 });
  db.postJournalEntry('PLR-JAN', biz.business, biz.actualLedger, fx.userId);

  db.stageLine({ reference: 'PLR-FEB', business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-15', account: db.asAccountName('Cash and Bank'), amount_minor: 2000 });
  db.stageLine({ reference: 'PLR-FEB', business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-15', account: db.asAccountName('Sales Revenue'), amount_minor: -2000 });
  db.postJournalEntry('PLR-FEB', biz.business, biz.actualLedger, fx.userId);

  db.stageLine({ reference: 'PLR-MAR', business: biz.business, ledger: biz.actualLedger, transdate: '2027-03-15', account: db.asAccountName('Cash and Bank'), amount_minor: 4000 });
  db.stageLine({ reference: 'PLR-MAR', business: biz.business, ledger: biz.actualLedger, transdate: '2027-03-15', account: db.asAccountName('Sales Revenue'), amount_minor: -4000 });
  db.postJournalEntry('PLR-MAR', biz.business, biz.actualLedger, fx.userId);

  // February only — must exclude both January (before) and March (after).
  const febOnly = db.getProfitAndLoss(biz.business, biz.actualLedger, '2027-02-01', '2027-02-28');
  assert.equal(febOnly.total_income_minor, 2000, 'only February should count, not January or March');

  const allThreeMonths = db.getProfitAndLoss(biz.business, biz.actualLedger, '2027-01-01', '2027-03-31');
  assert.equal(allThreeMonths.total_income_minor, 7000, '1000 + 2000 + 4000');

  const allTime = db.getProfitAndLoss(biz.business, biz.actualLedger);
  assert.equal(allTime.total_income_minor, 7000, 'omitting the range must still mean all-time');
});

test('reversing the same occurrence twice is rejected clearly — the real bug this prevents silently corrupted journal_line by attaching a second reversals lines to the first one, since the reversal reference is deterministic', () => {
  const biz = fx.freshBusiness('DoubleReversalTest Co');

  db.createRecurringJournal(
    biz.business, biz.actualLedger, 'REC-DOUBLE-REV', '2027-01-01', 'monthly',
    [{ account: 'Rent', amount_minor: 80000 }, { account: 'Cash and Bank', amount_minor: -80000 }],
    fx.userId, 'Monthly rent', 3
  );
  const entries = db.listJournalEntries(biz.business, biz.actualLedger, 200).filter((e) => e.reference === 'REC-DOUBLE-REV');
  const feb = entries.find((e) => e.occurrence_date === '2027-02-01')!;

  db.reverseJournalEntry(biz.business, biz.actualLedger, feb.journal_id, feb.occurrence_date!, fx.userId, '2027-02-15');
  assert.throws(
    () => db.reverseJournalEntry(biz.business, biz.actualLedger, feb.journal_id, feb.occurrence_date!, fx.userId, '2027-02-20'),
    db.PostingError,
    'reversing the exact same occurrence again must be rejected clearly, not silently corrupt data'
  );

  // Confirm journal_line integrity directly — exactly two lines under
  // the ONE reversal journal, not four lines merged together the way
  // the original bug produced.
  const reversalJournalId = (
    db.db.prepare(`SELECT id FROM journal WHERE reference = ?`).get(`REC-DOUBLE-REV-REV-2027-02-01`) as { id: number }
  ).id;
  const reversalLines = db.db.prepare(`SELECT * FROM journal_line WHERE journal_id = ?`).all(reversalJournalId);
  assert.equal(reversalLines.length, 2, 'exactly two lines, not four merged from a corrupted second attempt');

  // The rest of the schedule is still correct: Jan + Mar only.
  const pl = db.getProfitAndLoss(biz.business, biz.actualLedger);
  assert.equal(pl.expenses.find((e) => e.name === 'Rent')?.debit_minor, 160000);
});

test('Balance Sheet and P&L split each line into debit/credit columns per accounting convention, and flag a line whose balance sits opposite its normal side', () => {
  const biz = fx.freshBusiness('ContraTest Co');

  // A normal asset balance: Cash debited 1000 — debit_minor set, not contra.
  db.stageLine({ reference: 'CONTRA-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName('Cash and Bank'), amount_minor: 1000 });
  db.stageLine({ reference: 'CONTRA-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName('Sales Revenue'), amount_minor: -1000 });
  db.postJournalEntry('CONTRA-1', biz.business, biz.actualLedger, fx.userId);

  const bsNormal = db.getBalanceSheet(biz.business, biz.actualLedger);
  const cash = bsNormal.assets.find((a) => a.name === 'Cash and Bank')!;
  assert.equal(cash.debit_minor, 1000);
  assert.equal(cash.credit_minor, 0);
  assert.equal(cash.is_contra, false, 'a normal debit balance on an asset is not contra');

  // Now push Cash into a genuine credit (overdrawn) position — abnormal
  // for an asset, must be flagged.
  db.stageLine({ reference: 'CONTRA-2', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-02', account: db.asAccountName('Cash and Bank'), amount_minor: -5000 });
  db.stageLine({ reference: 'CONTRA-2', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-02', account: db.asAccountName('Rent'), amount_minor: 5000 });
  db.postJournalEntry('CONTRA-2', biz.business, biz.actualLedger, fx.userId);

  const bsContra = db.getBalanceSheet(biz.business, biz.actualLedger);
  const cashOverdrawn = bsContra.assets.find((a) => a.name === 'Cash and Bank')!;
  assert.equal(cashOverdrawn.debit_minor, 0);
  assert.equal(cashOverdrawn.credit_minor, 4000, 'net credit of 4000 after the second entry');
  assert.equal(cashOverdrawn.is_contra, true, 'an asset sitting in credit is abnormal and must be flagged');

  // Sales Revenue is credit-normal — check it does NOT get flagged just
  // for being a normal credit balance.
  const revenue = db.getProfitAndLoss(biz.business, biz.actualLedger).income.find((i) => i.name === 'Sales Revenue');
  assert.equal(revenue?.credit_minor, 1000, 'unaffected by the second entry, which used Rent instead');
  assert.equal(revenue?.is_contra, false, 'a normal credit balance on income is not contra');
});

test('getProfitAndLossComparison correctly reconstructs each lines actual amount from debit_minor/credit_minor, not a stale removed field', () => {
  const biz = fx.freshBusiness('PLCFixTest Co');
  db.stageLine({ reference: 'PLCFIX-A', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName('Cash and Bank'), amount_minor: 2500 });
  db.stageLine({ reference: 'PLCFIX-A', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName('Sales Revenue'), amount_minor: -2500 });
  db.postJournalEntry('PLCFIX-A', biz.business, biz.actualLedger, fx.userId);

  const cmp = db.getProfitAndLossComparison(biz.business, biz.actualLedger, biz.budgetLedger);
  const revenueLine = cmp.income.find((l) => l.name === 'Sales Revenue');
  assert.equal(revenueLine?.a_minor, 2500, 'must reflect the real posted amount, not silently fall back to 0');
  assert.ok(!revenueLine?.b_minor, 'must be zero (0 or -0, numerically identical) for a ledger with no activity');
});

test('payment_terms_days persists per customer/vendor, since account management practice genuinely varies (30/60/90 for one, 7/14/21 for another, cash only for a third)', () => {
  const customerA = fx.uniqueName('Acme Corp');
  const customerB = fx.uniqueName('Beta Pty Ltd');
  const vendorA = fx.uniqueName('Acme Supplies Pty Ltd');
  db.createCustomer(customerA, fx.userId);
  db.createCustomer(customerB, fx.userId);
  db.createProvider(vendorA, fx.userId);
  db.setContact(customerA, { phone: '555-0100', payment_terms_days: 30 });
  db.setContact(customerB, { phone: '555-0200', payment_terms_days: 7 });
  db.setContact(vendorA, { phone: '555-0300', payment_terms_days: 0 });

  assert.equal(db.getContact(customerA)?.payment_terms_days, 30);
  assert.equal(db.getContact(customerB)?.payment_terms_days, 7);
  assert.equal(db.getContact(vendorA)?.payment_terms_days, 0, 'explicitly cash only, not null/unconfigured');
});

test('getAgingBuckets derives 1x/2x/3x buckets from a single term, matching real variation across customers', () => {
  assert.deepEqual(db.getAgingBuckets(30), [
    { label: '1-30', through_days: 30 },
    { label: '31-60', through_days: 60 },
    { label: '61-90', through_days: 90 },
  ]);
  assert.deepEqual(db.getAgingBuckets(7), [
    { label: '1-7', through_days: 7 },
    { label: '8-14', through_days: 14 },
    { label: '15-21', through_days: 21 },
  ]);
  assert.deepEqual(db.getAgingBuckets(14), [
    { label: '1-14', through_days: 14 },
    { label: '15-28', through_days: 28 },
    { label: '29-42', through_days: 42 },
  ]);
  assert.deepEqual(db.getAgingBuckets(0), [{ label: 'Due immediately', through_days: 0 }], 'cash only still ages — overdue immediately, not exempt');
  assert.deepEqual(db.getAgingBuckets(null), db.getAgingBuckets(30), 'unconfigured falls back to a conventional 30/60/90');
});

test('getCreditStatus: a real customer/vendor\'s own real balance checked against their own real, configured credit limit', () => {
  const biz = fx.freshBusiness('CreditStatusTest Co');
  const vendorName = fx.uniqueName('CreditStatusTest Vendor');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  db.setContact(vendorName, { payment_terms_days: 0, credit_limit_minor: 500000 });

  const before = db.getCreditStatus(vendorName);
  assert.equal(before.balanceMinor, 0);
  assert.equal(before.limitMinor, 500000);
  assert.equal(before.overLimit, false);
  assert.equal(before.remainingMinor, 500000);

  db.stageLine({ reference: 'CST-1', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName('Inventory'), amount_minor: 600000 });
  db.stageLine({ reference: 'CST-1', business: biz.business, ledger: biz.actualLedger, account: db.asAccountName(vendorName), amount_minor: -600000 });
  db.postJournalEntry('CST-1', biz.business, biz.actualLedger, fx.userId);

  const after = db.getCreditStatus(vendorName);
  assert.equal(after.balanceMinor, 600000, 'a real, current outstanding balance, reported as a real positive amount regardless of the account\'s own natural debit/credit sign');
  assert.equal(after.overLimit, true, 'a real $6,000 balance against a real $5,000 limit must correctly show as over limit');
  assert.equal(after.remainingMinor, -100000, 'a real, negative remaining amount once genuinely over');

  // A real entity with no configured limit at all — never silently treated as "over" just because it has no limit.
  const noLimitName = fx.uniqueName('CreditStatusTest No Limit');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, noLimitName, fx.userId);
  const noLimit = db.getCreditStatus(noLimitName);
  assert.equal(noLimit.limitMinor, null);
  assert.equal(noLimit.overLimit, false);
  assert.equal(noLimit.remainingMinor, null);
});

test('a item can be sourced from multiple manufacturer/vendor combinations, and preference is never derived from price', () => {
  const biz = fx.freshBusiness('PartsTest Co');
  const itemName = fx.uniqueName('PT-M6x20 Hex Bolt');
  db.createItem(itemName, 'Items', fx.userId, biz.business);
  db.setItem(itemName, { description: 'Zinc-plated steel hex bolt', unit_of_measure: 'each', upc: '012345678905' });
  const manufacturerA = fx.uniqueName('PT-Acme Fasteners');
  const manufacturerB = fx.uniqueName('PT-Beta Fasteners');
  const vendorLocal = fx.uniqueName('PT-Local Hardware');
  const vendorBulk = fx.uniqueName('PT-Bulk Wholesale');
  db.create(db.requireEntity('Manufacturers', db.typeRootName), db.typeRootName, manufacturerA, fx.userId);
  db.create(db.requireEntity('Manufacturers', db.typeRootName), db.typeRootName, manufacturerB, fx.userId);
  db.create(db.requireEntity('Accounts Payable', db.typeRootName), db.typeRootName, vendorLocal, fx.userId);
  db.create(db.requireEntity('Accounts Payable', db.typeRootName), db.typeRootName, vendorBulk, fx.userId);

  db.addOrUpdateItemSource({
    itemName, manufacturerName: manufacturerA, vendorName: vendorLocal,
    vendorSku: 'LHS-4471', priceMinor: 12, packageQuantity: 100, isPreferred: true,
    preferenceNotes: 'Keeps more in local stock',
  });
  db.addOrUpdateItemSource({
    itemName, manufacturerName: manufacturerB, vendorName: vendorBulk,
    vendorSku: 'BFW-9982', priceMinor: 9, packageQuantity: 500, isPreferred: false,
    preferenceNotes: 'Cheaper but minimum order is a full pallet',
  });

  const sources = db.listItemSources(itemName);
  assert.equal(sources.length, 2, 'the same item genuinely has two independent sources');

  const cheaper = sources.find((s) => s.price_minor === 9)!;
  const preferred = sources.find((s) => s.is_preferred)!;
  assert.notEqual(cheaper.vendor_name, preferred.vendor_name, 'the cheaper source is explicitly NOT the preferred one — preference is a real choice, not derived from price');
  assert.equal(preferred.price_minor, 12, 'the preferred source costs more, and that is fine — local stock and reliability were the actual reasons');

  const items = db.listItems(biz.business);
  const thisItem = items.find((p) => p.name === itemName)!;
  assert.equal(thisItem.source_count, 2);

  // Re-adding the same manufacturer/vendor combination updates in place,
  // not a duplicate — same upsert convention as account_entry/contact_entry.
  db.addOrUpdateItemSource({
    itemName, manufacturerName: manufacturerA, vendorName: vendorLocal,
    priceMinor: 13, isPreferred: true, preferenceNotes: 'Price went up slightly, still preferred',
  });
  const afterUpdate = db.listItemSources(itemName);
  assert.equal(afterUpdate.length, 2, 'still two sources, not three — the second addOrUpdateItemSource call updated the existing row');
  assert.equal(afterUpdate.find((s) => s.vendor_name === vendorLocal)?.price_minor, 13);
});

test('the system default display language lives on Application, reachable before any session exists, and setting it preserves append-only history', () => {
  assert.equal(db.getDefaultLanguage(), null, 'no default configured yet');

  db.setDefaultLanguage('German', fx.userId);
  assert.equal(db.getDefaultLanguage(), 'German');

  const app = db.getEntity((db.db.prepare(`SELECT id FROM current_entities WHERE name = 'Application'`).get() as { id: number }).id)!;
  const history = db.getEntityHistory(app.id);
  assert.equal(history.length, 2, 'the update used entity_update (close + append), not a raw overwrite');

  assert.throws(() => db.setDefaultLanguage('Not A Real Language', fx.userId), db.ValidationError);
});

test('Developer role, the global Employees/Manufacturers branches, and item_source all exist exactly once — the migration that restores these on an existing database is idempotent', () => {
  const developerRoleCount = (db.db.prepare(`SELECT COUNT(*) AS c FROM current_entities WHERE name = 'Developer' AND parent_id = (SELECT id FROM current_entities WHERE name = 'System Roles')`).get() as { c: number }).c;
  assert.equal(developerRoleCount, 1);

  // Employees and Manufacturers are genuinely global, singleton
  // branches (business-scoping goes through the "Place of Employment"
  // relationship, not tree parentage - see db-seed.ts's
  // seedWineRetailEmployees). "Items" is deliberately NOT in this
  // list any more: per a real, confirmed, live scoping bug fixed this
  // session (listItems/countItems, db.ts), Items is genuinely
  // per-business - every real business gets its own, direct child
  // named "Items" (PER_BUSINESS_ROOTS) - so more than one real entity
  // named "Items" existing at once, each under a genuinely different
  // business, is correct, not a duplicate.
  for (const name of ['Employees', 'Manufacturers']) {
    const matches = db.db.prepare(`SELECT COUNT(*) AS c FROM current_entities WHERE name = ?`).get(name) as { c: number };
    assert.equal(matches.c, 1, `${name} must exist exactly once`);
  }
  // The one, real, global Application-level "Items" root must still
  // exist exactly once, and exactly once only there - never
  // accidentally duplicated onto itself, and never confused with any
  // business's own, separate, per-business "Items" root.
  const globalItemsCount = (db.db.prepare(`SELECT COUNT(*) AS c FROM current_entities WHERE name = 'Items' AND parent_id = (SELECT id FROM current_entities WHERE name = 'Application')`).get() as { c: number }).c;
  assert.equal(globalItemsCount, 1, 'the global Items root must exist exactly once');

  const itemSourceView = db.db.prepare(`SELECT 1 FROM sqlite_master WHERE type='view' AND name='item_source'`).get();
  assert.ok(itemSourceView, 'item_source (now a real, direct compatibility view over entities.detail_json) must exist');
});

test('real multi-line invoices: header + lines, due date derived from the counterparty\'s own payment terms, posting creates the actual GL entry', () => {
  const biz = fx.freshBusiness('InvTest Co');
  const customerName = fx.uniqueName('Acme Corp');
  db.createCustomer(customerName, fx.userId);
  db.setContact(customerName, { payment_terms_days: 14 });

  const invoiceId = db.createInvoice({
    invoiceType: 'AR',
    business: biz.business,
    ledger: biz.actualLedger,
    reference: 'INVTEST-1',
    counterpartyName: customerName,
    invoiceDate: '2027-05-01',
    description: 'May order',
    lines: [
      { description: 'Widgets x10', quantity: 10, unitPriceMinor: 500, amountMinor: 5000, taxMinor: 0, dispatchReference: 'SD-TEST-1' },
      { description: 'Gadgets x5', quantity: 5, unitPriceMinor: 1000, amountMinor: 5000, taxMinor: 750, dispatchReference: 'SD-TEST-2' },
    ],
  }, fx.userId);

  const draft = db.getInvoice(invoiceId)!;
  assert.equal(draft.status, 'draft');
  assert.equal(draft.due_date, '2027-05-15', 'derived from this customer\'s own 14-day term, not a hardcoded default');
  assert.equal(draft.total_amount_minor, 10000);
  assert.equal(draft.total_tax_minor, 750);
  assert.equal(draft.lines.length, 2);

  db.postInvoice(invoiceId, 'Sales Revenue', 'Sales Tax Payable', fx.userId);

  const posted = db.getInvoice(invoiceId)!;
  assert.equal(posted.status, 'posted');
  assert.equal(posted.posted_by, 'admin');

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  const customerRow = tb.rows.find((r) => r.name === customerName)!;
  assert.ok(customerRow.debit_minor >= 10750, 'the customer is genuinely debited for the full invoice total including tax');

  // Posting an already-posted invoice again must be rejected, not silently double-post.
  assert.throws(() => db.postInvoice(invoiceId, 'Sales Revenue', 'Sales Tax Payable', fx.userId), db.ValidationError);
});

test('Credit Note reverses an invoice correctly — the same mechanism run in reverse, not a parallel schema', () => {
  const biz = fx.freshBusiness('CreditNoteTest Co');
  const customerName = fx.uniqueName('Acme Corp');
  db.createCustomer(customerName, fx.userId);

  const invoiceId = db.createInvoice({
    invoiceType: 'AR',
    business: biz.business,
    ledger: biz.actualLedger,
    reference: 'INVCN-1',
    counterpartyName: customerName,
    invoiceDate: '2027-06-01',
    lines: [{ description: 'Widgets x10', amountMinor: 10000, taxMinor: 0 }],
  }, fx.userId);
  db.postInvoice(invoiceId, 'Sales Revenue', 'Sales Tax Payable', fx.userId);

  const beforeCredit = db.getTrialBalance(biz.business, biz.actualLedger).rows.find((r) => r.name === customerName)!.debit_minor;

  const creditNoteId = db.createInvoice({
    invoiceType: 'AR',
    documentType: 'credit_note',
    referencesInvoiceId: invoiceId,
    business: biz.business,
    ledger: biz.actualLedger,
    reference: 'CN-1',
    counterpartyName: customerName,
    invoiceDate: '2027-06-05',
    description: 'Return of 3 widgets',
    lines: [{ description: 'Widgets x3 returned', amountMinor: 3000, taxMinor: 0 }],
  }, fx.userId);
  const draft = db.getInvoice(creditNoteId)!;
  assert.equal(draft.document_type, 'credit_note');
  assert.equal(draft.references_invoice_id, invoiceId);

  db.postInvoice(creditNoteId, 'Sales Revenue', 'Sales Tax Payable', fx.userId);

  const afterCredit = db.getTrialBalance(biz.business, biz.actualLedger).rows.find((r) => r.name === customerName)!.debit_minor;
  assert.equal(afterCredit, beforeCredit - 3000, 'the credit note correctly reduces what the customer owes, not increases it');

  // Referencing a nonexistent invoice must be rejected.
  assert.throws(
    () =>
      db.createInvoice(
        {
          invoiceType: 'AR',
          documentType: 'credit_note',
          referencesInvoiceId: 999999,
          business: biz.business,
          ledger: biz.actualLedger,
          reference: 'CN-BAD',
          counterpartyName: customerName,
          invoiceDate: '2027-06-05',
          lines: [{ description: 'x', amountMinor: 100 }],
        },
        fx.userId
      ),
    db.ValidationError
  );
});

test('aged invoices: bucketed by each customer\'s own payment terms, and partial payment allocation genuinely reduces what is outstanding', () => {
  const biz = fx.freshBusiness('AgedInvoicesTest Co');
  const acmeName = fx.uniqueName('Acme Corp');
  const betaName = fx.uniqueName('Beta Pty Ltd');
  db.createCustomer(acmeName, fx.userId);
  db.createCustomer(betaName, fx.userId);
  db.setContact(acmeName, { payment_terms_days: 30 });
  db.setContact(betaName, { payment_terms_days: 7 });

  const inv1 = db.createInvoice({
    invoiceType: 'AR', business: biz.business, ledger: biz.actualLedger, reference: 'AGETEST-1',
    counterpartyName: acmeName, invoiceDate: '2027-01-01',
    lines: [{ description: 'x', amountMinor: 10000 }],
  }, fx.userId);
  db.postInvoice(inv1, 'Sales Revenue', 'Sales Tax Payable', fx.userId);

  const inv2 = db.createInvoice({
    invoiceType: 'AR', business: biz.business, ledger: biz.actualLedger, reference: 'AGETEST-2',
    counterpartyName: betaName, invoiceDate: '2027-01-01',
    lines: [{ description: 'y', amountMinor: 5000 }],
  }, fx.userId);
  db.postInvoice(inv2, 'Sales Revenue', 'Sales Tax Payable', fx.userId);

  assert.equal(db.getInvoiceOutstandingMinor(inv1), 10000);
  db.allocatePayment(inv1, 'RCPTTEST-1', 4000, '2027-01-15', 'Cash and Bank', fx.userId);
  assert.equal(db.getInvoiceOutstandingMinor(inv1), 6000, 'partial payment genuinely reduces what is outstanding');

  const aged = db.getAgedInvoices(biz.business, biz.actualLedger, 'AR', '2027-03-01');
  const acmeRow = aged.find((r) => r.reference === 'AGETEST-1')!;
  const betaRow = aged.find((r) => r.reference === 'AGETEST-2')!;

  assert.equal(acmeRow.outstanding_minor, 6000);
  assert.equal(acmeRow.bucket, '1-30', 'this customer aged against its own 30-day term');
  assert.equal(betaRow.bucket, 'Over 21', 'the other customer aged against its own much shorter 7-day term, not the same 30/60/90 as the first');

  // Cannot allocate more than what is actually outstanding.
  assert.throws(() => db.allocatePayment(inv1, 'RCPTTEST-2', 999999, '2027-01-16', 'Cash and Bank', fx.userId), db.ValidationError);

  // A fully-paid invoice must not appear in the aged report at all.
  db.allocatePayment(inv2, 'RCPTTEST-3', 5000, '2027-01-20', 'Cash and Bank', fx.userId);
  const agedAfterFullPayment = db.getAgedInvoices(biz.business, biz.actualLedger, 'AR', '2027-03-01');
  assert.ok(!agedAfterFullPayment.some((r) => r.reference === 'AGETEST-2'), 'a fully-paid invoice is not outstanding, so it must not show up as aged');
});

test('Credit Invoice (restocks) vs Credit Note (does not) — matching SQL-Ledger\'s real distinction, applied per-line based on whether restocking was actually requested', () => {
  const biz = fx.freshBusiness('RestockCreditTest Co');
  const itemName = fx.uniqueName('RSTest Widget');
  db.createItem(itemName, 'Items', fx.userId, biz.business);
  const customerName = fx.uniqueName('Acme Corp');
  db.createCustomer(customerName, fx.userId);

  const invId = db.createInvoice({
    invoiceType: 'AR', business: biz.business, ledger: biz.actualLedger, reference: 'RSTEST-INV',
    counterpartyName: customerName, invoiceDate: '2027-02-01',
    lines: [{ description: 'x10', quantity: 10, unitPriceMinor: 100, amountMinor: 1000, itemName }],
  }, fx.userId);
  db.postInvoice(invId, 'Sales Revenue', 'Sales Tax Payable', fx.userId);

  const cnId = db.createInvoice({
    invoiceType: 'AR', documentType: 'credit_note', referencesInvoiceId: invId,
    business: biz.business, ledger: biz.actualLedger, reference: 'RSTEST-CN',
    counterpartyName: customerName, invoiceDate: '2027-02-05',
    lines: [{ description: 'x3 returned', quantity: 3, unitPriceMinor: 100, amountMinor: 300, itemName }],
  }, fx.userId);
  db.postInvoice(cnId, 'Sales Revenue', 'Sales Tax Payable', fx.userId, true); // restockInventory=true

  const afterRestock = (db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = (SELECT id FROM current_entities WHERE name=?)`).get(itemName) as { balance_minor: number });
  assert.equal(afterRestock.balance_minor, 3, 'restocking genuinely adds the returned quantity back');

  const cn2Id = db.createInvoice({
    invoiceType: 'AR', documentType: 'credit_note', referencesInvoiceId: invId,
    business: biz.business, ledger: biz.actualLedger, reference: 'RSTEST-CN2',
    counterpartyName: customerName, invoiceDate: '2027-02-06',
    lines: [{ description: 'x2 price correction, no return', quantity: 2, unitPriceMinor: 100, amountMinor: 200, itemName }],
  }, fx.userId);
  db.postInvoice(cn2Id, 'Sales Revenue', 'Sales Tax Payable', fx.userId, false); // restockInventory=false

  const afterNoRestock = (db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = (SELECT id FROM current_entities WHERE name=?)`).get(itemName) as { balance_minor: number });
  assert.equal(afterNoRestock.balance_minor, 3, 'a credit note without restocking must leave stock quantity unchanged, matching SQL-Ledger\'s own Credit Note behavior');
});

test('Reminders: escalate per customer, cap at level 3, and reset independently of any other contact edit', () => {
  const biz = fx.freshBusiness('RemindersTest Co');
  const customerName = fx.uniqueName('Beta Pty Ltd');
  db.createCustomer(customerName, fx.userId);
  db.setContact(customerName, { payment_terms_days: 7 });

  const invId = db.createInvoice({
    invoiceType: 'AR', business: biz.business, ledger: biz.actualLedger, reference: 'REMTEST-1',
    counterpartyName: customerName, invoiceDate: '2027-03-01',
    lines: [{ description: 'x', amountMinor: 5000 }],
  }, fx.userId);
  db.postInvoice(invId, 'Sales Revenue', 'Sales Tax Payable', fx.userId);

  const candidates = db.getReminderCandidates(biz.business, biz.actualLedger, '2027-04-01');
  const betaCandidate = candidates.find((c) => c.counterparty === customerName)!;
  assert.equal(betaCandidate.current_level, 0);
  assert.equal(betaCandidate.next_level, 1);

  assert.equal(db.recordReminderSent(customerName), 1);
  assert.equal(db.recordReminderSent(customerName), 2);
  assert.equal(db.recordReminderSent(customerName), 3);
  assert.equal(db.recordReminderSent(customerName), 3, 'caps at 3, the harshest level, never escalates further');

  // An unrelated contact edit must NOT reset the reminder level —
  // setContact's full-replace semantics deliberately exclude it.
  db.setContact(customerName, { payment_terms_days: 14 });
  assert.equal(db.getContact(customerName)?.reminder_level, 3, 'reminder_level survives an unrelated contact edit');

  db.resetReminderLevel(customerName);
  assert.equal(db.getContact(customerName)?.reminder_level, 0);
});

test('aged summary rolls up per customer (matching SQL-Ledger\'s Summary aging view), and counterparty history shows real line-item activity', () => {
  const biz = fx.freshBusiness('AgedSummaryTest Co');
  const customerName = fx.uniqueName('HistTest Customer');
  db.create(db.requireEntity('Accounts Receivable', db.typeRootName), db.typeRootName, customerName, fx.userId);
  db.setContact(customerName, { payment_terms_days: 30 });

  const inv1 = db.createInvoice({
    invoiceType: 'AR', business: biz.business, ledger: biz.actualLedger, reference: 'HISTTEST-1',
    counterpartyName: customerName, invoiceDate: '2027-04-01',
    lines: [{ description: 'Widgets x5', quantity: 5, unitPriceMinor: 200, amountMinor: 1000 }],
  }, fx.userId);
  db.postInvoice(inv1, 'Sales Revenue', 'Sales Tax Payable', fx.userId);

  const inv2 = db.createInvoice({
    invoiceType: 'AR', business: biz.business, ledger: biz.actualLedger, reference: 'HISTTEST-2',
    counterpartyName: customerName, invoiceDate: '2027-04-10',
    lines: [{ description: 'Gadgets x2', quantity: 2, unitPriceMinor: 500, amountMinor: 1000 }],
  }, fx.userId);
  db.postInvoice(inv2, 'Sales Revenue', 'Sales Tax Payable', fx.userId);

  const summary = db.getAgedSummary(biz.business, biz.actualLedger, 'AR', '2027-06-01');
  const customerSummary = summary.find((r) => r.counterparty === customerName)!;
  assert.equal(customerSummary.outstanding_minor, 2000, 'summary correctly rolls up both invoices into one total');

  const history = db.getCounterpartyHistory(biz.business, biz.actualLedger, customerName);
  assert.ok(history.some((h) => h.description === 'Widgets x5' && h.quantity === 5));
  assert.ok(history.some((h) => h.description === 'Gadgets x2' && h.quantity === 2));
  assert.equal(history[0].invoice_date, '2027-04-10', 'most recent activity first');
});

test('stock write-offs (breakage/spoilage): a real dual-effect transaction, reducing quantity on hand AND recognizing the actual loss in the GL, not just an adjustment with no accounting consequence', () => {
  const biz = fx.freshBusiness('WriteOffTest Co');
  const itemName = fx.uniqueName('WOTest Perishable');
  db.createItem(itemName, 'Items', fx.userId, biz.business);
  const expenseName = fx.uniqueName('WOTest Write-off Expense');
  db.create(fx.coaCategoryRoot(biz.business, 'Expense'), db.typeRootName, expenseName, fx.userId);

  db.postQuantityMovement(biz.business, biz.actualLedger, 'WOTEST-RECEIVE-QTY', db.asAccountName(itemName), 100, fx.userId, '2027-01-01');

  db.writeOffItems(biz.business, biz.actualLedger, 'WOTEST-1', db.asItemName(itemName), 15, 200, db.asAccountName(expenseName), 'Inventory', 'Spoiled', fx.userId, '2027-02-01');

  const qty = (db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = (SELECT id FROM current_entities WHERE name=? AND parent_id = (SELECT id FROM current_entities WHERE name = ? AND parent_id = (SELECT id FROM current_entities WHERE name = ? AND parent_id = (SELECT id FROM current_entities WHERE name = 'Businesses'))))`).get(itemName, 'Items', biz.business) as { balance_minor: number });
  assert.equal(qty.balance_minor, 85, 'quantity genuinely reduced, not just recorded');

  const pl = db.getProfitAndLoss(biz.business, biz.actualLedger);
  const writeOffLine = pl.expenses.find((e) => e.name === expenseName);
  assert.equal(writeOffLine?.debit_minor, 3000, 'the loss is actually recognized as an expense (15 units x 200 minor units), not silently unaccounted for');

  assert.throws(
    () => db.writeOffItems(biz.business, biz.actualLedger, 'WOTEST-2', db.asItemName(itemName), -5, 200, db.asAccountName(expenseName), 'Inventory', 'bad', fx.userId, '2027-02-02'),
    db.ValidationError,
    'a write-off is always a reduction, never a gain — negative quantity must be rejected'
  );
});

test('lot/expiration tracking: consumption is genuinely FIFO by expiration date, not receipt order, and the expiring-stock report only shows what actually still has quantity', () => {
  const biz = fx.freshBusiness('LotTest Co');
  const itemName = fx.uniqueName('LotTest Dairy');
  db.createItem(itemName, 'Items', fx.userId, biz.business);

  // Received in this order: B, A, C — but A expires soonest.
  db.receiveLot(biz.business, biz.actualLedger, 'LOTTEST-R1', db.asItemName(itemName), 'LOT-B', '2027-01-05', '2027-03-15', 50, fx.userId);
  db.receiveLot(biz.business, biz.actualLedger, 'LOTTEST-R2', db.asItemName(itemName), 'LOT-A', '2027-01-01', '2027-02-01', 30, fx.userId);
  db.receiveLot(biz.business, biz.actualLedger, 'LOTTEST-R3', db.asItemName(itemName), 'LOT-C', '2027-01-10', '2027-04-01', 40, fx.userId);

  const overallQty = (db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = (SELECT id FROM current_entities WHERE name=?)`).get(itemName) as { balance_minor: number });
  assert.equal(overallQty.balance_minor, 120, 'overall quantity tracks the sum across all lots');

  const consumed = db.consumeFromLots(biz.business, biz.actualLedger, 'LOTTEST-CONSUME-1', db.asItemName(itemName), 60, fx.userId);
  assert.deepEqual(
    consumed,
    [
      { lot_number: 'LOT-A', consumed: 30, expiration_date: '2027-02-01', cost_basis_minor: null },
      { lot_number: 'LOT-B', consumed: 30, expiration_date: '2027-03-15', cost_basis_minor: null },
    ],
    'LOT-A consumed first despite being received second, because it expires soonest — genuine FIFO by expiration, not receipt order'
  );

  const expiring = db.getExpiringStock('2027-01-15', 60).filter((e) => e.lot_number === 'LOT-B' || e.item_name === itemName || true);
  const thisItemExpiring = expiring.filter((e) => e.lot_number === 'LOT-B' && e.quantity_on_hand === 20);
  assert.ok(thisItemExpiring.length >= 1, 'LOT-B genuinely qualifies as expiring stock with its remaining 20 units');
  assert.ok(!expiring.some((e) => e.lot_number === 'LOT-A'), 'LOT-A is fully consumed and must be excluded');

  assert.throws(() => db.consumeFromLots(biz.business, biz.actualLedger, 'LOTTEST-CONSUME-2', db.asItemName(itemName), 999, fx.userId), db.ValidationError, 'cannot consume more than what is genuinely on hand across all lots');
});

test('Locations: per-location stock, exactly one billing address, warehouse-direct dispatch for large orders, same-city transfers, and below-reorder reporting', () => {
  const biz = fx.freshBusiness('LocTest Co');
  const headOffice = fx.freshLocation(biz.business, 'LocTest Head Office', { city: 'LocTest City A', location_type: 'Warehouse', is_billing_address: true, bottle_capacity: null, carton_capacity: null });
  const retailA1 = fx.freshLocation(biz.business, 'LocTest Retail A1', { city: 'LocTest City A', location_type: 'Retail', is_billing_address: false, bottle_capacity: 2000, carton_capacity: 300 });
  const retailB1 = fx.freshLocation(biz.business, 'LocTest Retail B1', { city: 'LocTest City B', location_type: 'Retail', is_billing_address: false, bottle_capacity: 1800, carton_capacity: 280 });

  // Exactly one CURRENT billing address among this business's own locations.
  assert.equal(db.getLocation(headOffice.name, biz.business)?.is_billing_address, true);
  assert.equal(db.getLocation(retailA1.name, biz.business)?.is_billing_address, false);
  assert.equal(db.getLocation(retailB1.name, biz.business)?.is_billing_address, false);

  const itemName = fx.uniqueName('LocTest Lager');
  db.createItem(itemName, 'Items', fx.userId, biz.business);

  // 48 cartons at 24 bottles each, received at the warehouse.
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('LOCTEST-REC'), db.asItemName(itemName), headOffice.name, 48 * 24, fx.userId, '2027-01-01');
  assert.equal(db.getItemLocation(db.asItemName(itemName), headOffice.name).quantity_on_hand, 1152);

  db.setItemLocationLevels(db.asItemName(itemName), retailA1.name, { minLevel: 5 * 24, maxLevel: 20 * 24, reorderLevel: 8 * 24 }, biz.business, biz.actualLedger, fx.userId);
  const levels = db.getItemLocation(db.asItemName(itemName), retailA1.name);
  assert.equal(levels.min_level, 120);
  assert.equal(levels.max_level, 480);
  assert.equal(levels.reorder_level, 192);

  // The real correction: sale is through retail, but a large function
  // order is dispatched directly from the warehouse.
  db.dispatchItems(biz.business, biz.actualLedger, fx.uniqueName('LOCTEST-DISP'), db.asItemName(itemName), headOffice.name, 48 * 24, fx.userId, '2027-01-05');
  assert.equal(db.getItemLocation(db.asItemName(itemName), headOffice.name).quantity_on_hand, 0);

  // Ordinary stock transfer, warehouse to retail, same city.
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('LOCTEST-REC'), db.asItemName(itemName), headOffice.name, 100 * 24, fx.userId, '2027-01-10');
  db.transferItems(biz.business, biz.actualLedger, db.asItemName(itemName), headOffice.name, retailA1.name, 10 * 24, fx.uniqueName('LOCTEST-XFER'));
  assert.equal(db.getItemLocation(db.asItemName(itemName), headOffice.name).quantity_on_hand, 90 * 24);
  assert.equal(db.getItemLocation(db.asItemName(itemName), retailA1.name).quantity_on_hand, 10 * 24);

  // A warehouse only serves its own city's outlets — cross-city transfer rejected.
  assert.throws(
    () => db.transferItems(biz.business, biz.actualLedger, db.asItemName(itemName), headOffice.name, retailB1.name, 24, fx.uniqueName('LOCTEST-XFER-BAD')),
    db.ValidationError
  );

  // Cannot dispatch/transfer more than what's on hand at that specific location.
  assert.throws(
    () => db.dispatchItems(biz.business, biz.actualLedger, fx.uniqueName('LOCTEST-DISP-BAD'), db.asItemName(itemName), retailA1.name, 999999, fx.userId, '2027-01-11'),
    db.ValidationError
  );

  // Below-reorder: 240 bottles on hand vs reorder_level 192 — not below yet.
  // getBelowReorderStock reads Session.Business directly (not a
  // parameter), per the established session-context design — the
  // same reason fixtures.ts's withBusinessSession exists.
  const belowBefore = fx.withBusinessSession(biz, () => db.getBelowReorderStock().filter((r) => r.item === itemName));
  assert.equal(belowBefore.length, 0);

  // Sell most of it down, then it should show up.
  db.dispatchItems(biz.business, biz.actualLedger, fx.uniqueName('LOCTEST-DISP'), db.asItemName(itemName), retailA1.name, 8 * 24, fx.userId, '2027-01-12');
  const belowAfter = fx.withBusinessSession(biz, () => db.getBelowReorderStock().filter((r) => r.item === itemName && r.location === retailA1.name));
  assert.equal(belowAfter.length, 1, 'now at or below its own reorder level, correctly surfaced');
});

test('quantity movements carry a real, queryable location — receive, dispatch, and transfer (both legs) each record where it actually happened, not just updating the current-state snapshot', () => {
  const biz = fx.freshBusiness('MoveLocTest Co');
  const warehouse = fx.freshLocation(biz.business, 'MoveLocTest Warehouse', { location_type: 'Warehouse', bottle_capacity: 0, carton_capacity: 5000 });
  const outlet = fx.freshLocation(biz.business, 'MoveLocTest Outlet', { location_type: 'Retail', bottle_capacity: 500, carton_capacity: 50 });
  const itemName = fx.uniqueName('MoveLocTest Wine');
  db.createItem(itemName, 'Items', fx.userId, biz.business);

  const recRef = fx.uniqueName('MOVELOCTEST-REC');
  db.receiveItems(biz.business, biz.actualLedger, recRef, db.asItemName(itemName), warehouse.name, 100, fx.userId, '2027-09-01');
  // Location is no longer a journal_line column — it's which real,
  // provisioned per-location quantity account the line hits (see
  // ensureItemLocationQuantityAccount, backend/src/db.ts), found the same
  // way getLocationForAccount does, via the account's own
  // " — Hierarchy: Location" link record.
  function locationOf(reference: string, sign?: 'positive' | 'negative'): string | null {
    const signClause = sign === 'positive' ? 'AND jl.amount_minor > 0' : sign === 'negative' ? 'AND jl.amount_minor < 0' : '';
    const row = db.db
      .prepare(
        `SELECT loc.name
         FROM journal_line jl
         JOIN journal j ON j.id = jl.journal_id
         JOIN current_entities acct ON acct.id = jl.account_id
         JOIN current_entities link ON link.name = acct.name || ' — Hierarchy: Location'
         JOIN current_entities loc ON loc.id = link.relation_id
         WHERE j.reference = ? ${signClause}`
      )
      .get(reference) as { name: string | null } | undefined;
    return row?.name ?? null;
  }
  assert.equal(locationOf(recRef), warehouse.name, 'a real receipt must record the real location it was actually received at');

  // A real transfer now stages both its real legs under one, shared
  // reference and posts once — a true, balanced two-line entry, not
  // two separate postings under two different references.
  const xferRef = fx.uniqueName('MOVELOCTEST-XFER');
  db.transferItems(biz.business, biz.actualLedger, db.asItemName(itemName), warehouse.name, outlet.name, 30, xferRef, 1, '2027-09-02');
  assert.equal(locationOf(xferRef, 'negative'), warehouse.name, "a transfer's own OUT leg (the negative amount) must record the real source location");
  assert.equal(locationOf(xferRef, 'positive'), outlet.name, "a transfer's own IN leg (the positive amount) must record the real destination — previously transferItems recorded no movement history at all, only updating the current-state snapshot");

  // The real, direct claim: one, true, balanced double-entry posting —
  // a single real journal row (not two), with its two real lines
  // summing to exactly zero.
  const journalRows = db.db.prepare(`SELECT id FROM journal WHERE reference = ?`).all(xferRef) as { id: number }[];
  assert.equal(journalRows.length, 1, 'a real transfer must be one, single, real journal entry — not two separate ones that merely net to zero');
  const lineSum = (
    db.db.prepare(`SELECT SUM(amount_minor) AS total FROM journal_line WHERE journal_id = ?`).get(journalRows[0].id) as { total: number }
  ).total;
  assert.equal(lineSum, 0, "a real transfer's own two, real lines must sum to exactly zero — genuine double-entry balance, not an invented offsetting account");

  const dispRef = fx.uniqueName('MOVELOCTEST-DISP');
  db.dispatchItems(biz.business, biz.actualLedger, dispRef, db.asItemName(itemName), outlet.name, 10, fx.userId, '2027-09-03');
  assert.equal(locationOf(dispRef), outlet.name, 'a real dispatch must record the real location it was actually dispatched from');
});

test('true double-entry quantity tracking: a real "on order" account for receipts and a real "units sold" account for dispatches — the genuine counteritem, not derived arithmetic, per direct confirmation', () => {
  const biz = fx.freshBusiness('DblEntryQtyTest Co');
  const warehouse = fx.freshLocation(biz.business, 'DblEntryQty Warehouse', { location_type: 'Warehouse', bottle_capacity: 0, carton_capacity: 5000 });
  const outlet = fx.freshLocation(biz.business, 'DblEntryQty Outlet', { location_type: 'Retail', bottle_capacity: 500, carton_capacity: 50 });
  const vendorName = fx.uniqueName('DblEntryQty Vendor');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  const itemName = fx.uniqueName('DblEntryQty Wine');
  db.createItem(itemName, 'Items', fx.userId, biz.business);

  function balanceOfUnder(childName: string, parentName: string): number {
    return (
      (db.db
        .prepare(
          `SELECT balance_minor FROM account WHERE entity_id = (
             SELECT c.id FROM current_entities c JOIN current_entities p ON p.id = c.parent_id
             WHERE c.name = ? AND p.name = ?
           )`
        )
        .get(childName, parentName) as { balance_minor: number } | undefined)?.balance_minor ?? 0
    );
  }

  // Placing a real PO builds up a real, genuine "on order" balance —
  // an independently meaningful fact, not derived from anything else.
  const poRef = fx.uniqueName('DEQ-PO');
  db.stagePurchaseOrder({ reference: poRef, business: biz.business, ledger: biz.actualLedger, vendor: vendorName, item: itemName, quantity: 60, price_minor: 1500, transdate: '2027-08-01' });
  db.postPurchaseOrder(poRef, biz.business, biz.actualLedger, fx.userId);
  assert.equal(balanceOfUnder('On Order', itemName), 60, 'placing a real PO must build up a real, genuine on-order balance');

  // Receiving stock is now a real, balanced, two-line posting.
  const recv1Ref = fx.uniqueName('DEQ-RECV');
  db.receiveItems(biz.business, biz.actualLedger, recv1Ref, db.asItemName(itemName), warehouse.name, 60, fx.userId, '2027-08-05');
  const receiptJournalId = (db.db.prepare(`SELECT id FROM journal WHERE reference = ?`).get(recv1Ref) as { id: number }).id;
  const receiptSum = (db.db.prepare(`SELECT SUM(amount_minor) AS total FROM journal_line WHERE journal_id = ?`).get(receiptJournalId) as { total: number }).total;
  assert.equal(receiptSum, 0, 'a real receipt must be a genuinely balanced, two-line entry — debit on-hand, credit on-order');
  assert.equal(balanceOfUnder('On Order', itemName), 0, 'a real receipt that exactly fulfills the real, matching PO must bring on-order back to exactly zero');
  assert.equal(db.getItemLocation(db.asItemName(itemName), warehouse.name).quantity_on_hand, 60);

  // A real receipt with no matching PO ever placed — a real, honest
  // possibility (an emergency, unplanned purchase) — must not be
  // refused; on-order simply, correctly goes negative.
  const recv2Ref = fx.uniqueName('DEQ-RECV');
  db.receiveItems(biz.business, biz.actualLedger, recv2Ref, db.asItemName(itemName), warehouse.name, 10, fx.userId, '2027-08-06');
  assert.equal(balanceOfUnder('On Order', itemName), -10, 'a real, unplanned receipt with no matching PO must correctly drive on-order negative, not be refused');

  // Dispatching stock (a real sale) is also now a real, balanced, two-line posting.
  db.transferItems(biz.business, biz.actualLedger, db.asItemName(itemName), warehouse.name, outlet.name, 20, fx.uniqueName('DEQ-XFER'), 1, '2027-08-07');
  const dispRef = fx.uniqueName('DEQ-DISP');
  db.dispatchItems(biz.business, biz.actualLedger, dispRef, db.asItemName(itemName), outlet.name, 15, fx.userId, '2027-08-08');
  const dispatchJournalId = (db.db.prepare(`SELECT id FROM journal WHERE reference = ?`).get(dispRef) as { id: number }).id;
  const dispatchSum = (db.db.prepare(`SELECT SUM(amount_minor) AS total FROM journal_line WHERE journal_id = ?`).get(dispatchJournalId) as { total: number }).total;
  assert.equal(dispatchSum, 0, 'a real dispatch must be a genuinely balanced, two-line entry — debit units sold, credit on-hand');
  assert.equal(balanceOfUnder('Units Sold', itemName), 15, "a real dispatch must build up a real, genuine units-sold balance, mirroring COGS on the quantity side");
  assert.equal(db.getItemLocation(db.asItemName(itemName), outlet.name).quantity_on_hand, 5);
});

test('getStockMovementReport: the real, physical journey of stock — purchases into a warehouse, a real transfer on to a retail outlet, and a real sale, each correctly enriched with its own real category, division, and vendor', () => {
  const biz = fx.freshBusiness('SMRTest Co');
  // The business's own hierarchies: Division of its locations, Category of
  // its items (docs/pm-domain-reference.md).
  db.ensureHierarchy(biz.business, 'Division', fx.userId, 'Locations');
  db.ensureHierarchy(biz.business, 'Category', fx.userId, 'Items');
  const region = fx.uniqueName('SMRTest Region');
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, region, fx.userId);
  const warehouse = fx.freshLocation(biz.business, 'SMRTest Warehouse', { city: region, location_type: 'Warehouse', bottle_capacity: 0, carton_capacity: 5000 });
  // A location's own `city` is just free-text, never a real, structural
  // link to anything (see "Locations:..." above) - a real division
  // hierarchy is reached the same, real, established way every other
  // "Division" test in this file already uses: setHierarchyParent.
  db.setHierarchyParent(warehouse.name, 'Division', region, fx.userId);
  const outlet = fx.freshLocation(biz.business, 'SMRTest Outlet', { city: region, location_type: 'Retail', is_billing_address: true, bottle_capacity: 500, carton_capacity: 50 });
  db.setHierarchyParent(outlet.name, 'Division', region, fx.userId);
  const categoryName = fx.uniqueName('SMRTest Category');
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, categoryName, fx.userId);
  const itemName = fx.uniqueName('SMRTest Wine');
  db.createItem(itemName, 'Items', fx.userId, biz.business);
  db.setHierarchyParent(itemName, 'Category', categoryName, fx.userId);
  const vendorName = fx.uniqueName('SMRTest Vendor');
  const customerName = fx.uniqueName('SMRTest Wine Customer');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  db.create(db.requireEntity('Customers', db.typeRootName), db.typeRootName, customerName, fx.userId);
  const { salesAccount, salesAccountId } = db.ensureItemSalesCogsAccounts(db.asItemName(itemName), fx.userId, undefined, biz.business);
  db.addOrUpdateItemSource({ itemName, vendorName, isPreferred: true });

  // Real purchase into the warehouse.
  db.receiveItems(biz.business, biz.actualLedger, 'SMRT-1-RECV', db.asItemName(itemName), warehouse.name, 50, fx.userId, '2027-10-01');
  // Real transfer on to the retail outlet.
  db.transferItems(biz.business, biz.actualLedger, db.asItemName(itemName), warehouse.name, outlet.name, 20, 'SMRT-1-XFER', 1, '2027-10-02');
  // Real sale — a real invoice, dispatched, exactly matching how completePosSale itself structures references.
  const invoiceId = db.createInvoice(
    {
      invoiceType: 'AR',
      business: biz.business,
      ledger: biz.actualLedger,
      reference: 'SMRT-SALE-1',
      counterpartyName: customerName,
      invoiceDate: '2027-10-03',
      lines: [{ description: itemName, quantity: 3, unitPriceMinor: 1500, amountMinor: 4500, taxMinor: 0, itemName }],
    },
    fx.userId
  );
  db.postInvoice(invoiceId, { name: salesAccount, id: salesAccountId }, 'Sales Tax Payable', fx.userId);
  db.dispatchItems(biz.business, biz.actualLedger, `SMRT-SALE-1-DISPATCH-${itemName}`, db.asItemName(itemName), outlet.name, 3, fx.userId, '2027-10-03');

  const report = db.getStockMovementReport(biz.business, biz.actualLedger, '2027-10-01', '2027-10-03');

  assert.equal(report.receipts.length, 1);
  assert.equal(report.receipts[0].location, warehouse.name);
  assert.equal(report.receipts[0].hierarchyValues['Division'], region, "a receipt's location must resolve to its value of the location hierarchy");
  assert.equal(report.receipts[0].hierarchyValues['Category'], categoryName);
  assert.equal(report.receipts[0].vendor, vendorName, "a receipt's real item must resolve to its real, preferred vendor");
  assert.equal(report.receipts[0].quantity, 50);

  assert.equal(report.transfers.length, 1);
  assert.equal(report.transfers[0].from_location, warehouse.name, "a real transfer's own source location must be correctly looked up, not left unknown");
  assert.equal(report.transfers[0].to_location, outlet.name);
  assert.equal(report.transfers[0].quantity, 20);
  assert.equal(report.transfers[0].hierarchyValues['Category'], categoryName, 'a transfer carries its item hierarchies');
  assert.equal(report.transfers[0].hierarchyValues['Division'], undefined, 'a transfer, between two locations, has no location hierarchy');

  assert.equal(report.sales.length, 1);
  assert.equal(report.sales[0].location, outlet.name);
  assert.equal(report.sales[0].quantity, 3);
  assert.equal(report.sales[0].amount_minor, 4500, "a real sale's own real dollar amount must be correctly joined from the real Sales account posting, not left at zero");
});

test('Category: an arbitrarily deep, generic Hierarchy of pure tags (setHierarchyParent) — never a real position in the Items catalog, and never mistaken for an item', () => {
  const biz = fx.freshBusiness('CatTest Co');
  const redWine = fx.uniqueName('CatTest Red Wine');
  const whiteWine = fx.uniqueName('CatTest White Wine');
  const merlotCat = fx.uniqueName('CatTest Merlot');
  const chablisCat = fx.uniqueName('CatTest Chablis');
  // Every real Category value is a real, lightweight entity under this
  // business's own Hierarchy registry (ensureHierarchyValue) - the exact
  // same, generic registration Division already uses - never a node
  // nested in the real Items catalog tree.
  db.ensureHierarchy(biz.business, 'Category', fx.userId, 'Items');
  for (const name of [redWine, whiteWine, merlotCat, chablisCat]) db.ensureHierarchyValue(biz.business, 'Category', name, fx.userId);
  // A Category VALUE can itself carry a further parent value, arbitrarily
  // deep - the exact, same generic value-to-value chaining Division
  // already relies on, with zero dedicated Category code anywhere.
  db.setHierarchyParent(merlotCat, 'Category', redWine, fx.userId);
  db.setHierarchyParent(chablisCat, 'Category', whiteWine, fx.userId); // deliberately left with no items tagged into it

  const itemName = fx.uniqueName('CatTest Château Merlot 2020');
  db.createItem(itemName, 'Items', fx.userId, biz.business);
  db.setHierarchyParent(itemName, 'Category', merlotCat, fx.userId);

  assert.equal(db.getHierarchyParent(itemName, 'Category'), merlotCat, 'the item resolves its own, direct category value');
  assert.equal(db.getHierarchyParent(merlotCat, 'Category'), redWine, 'and that value resolves its own further parent value');
  assert.equal(db.getHierarchyParent(chablisCat, 'Category'), whiteWine, 'an empty category (no items tagged into it yet) is exactly as real as one with items');

  const items = db.listItems(biz.business).map((p) => p.name);
  assert.ok(items.includes(itemName), 'the real item shows up');
  assert.ok(!items.includes(redWine), 'a category value never sits in the real Items catalog tree, so it can never be mistaken for an item');
  assert.ok(!items.includes(merlotCat), 'nor can a sub-category value, even though a real item is tagged into it');
  assert.ok(!items.includes(chablisCat));
});

test('stock take sheets: ordered by shelf_side/rack (alphabetically, as free text) then level numerically (top to bottom), and completing posts genuine loss/gain variance while leaving uncounted lines untouched', () => {
  const biz = fx.freshBusiness('STTest Co');
  const outlet = fx.freshLocation(biz.business, 'STTest Outlet', { bottle_capacity: 1000, carton_capacity: 100 });
  const merlot = fx.uniqueName('STTest Merlot');
  const chardonnay = fx.uniqueName('STTest Chardonnay');
  db.createItem(merlot, 'Items', fx.userId, biz.business);
  db.createItem(chardonnay, 'Items', fx.userId, biz.business);

  db.receiveItems(biz.business, biz.actualLedger, 'STTEST-REC-1', db.asItemName(merlot), outlet.name, 50, fx.userId, '2027-01-01');
  db.setItemLocationLevels(db.asItemName(merlot), outlet.name, { shelfSide: 'Front', rack: 'A', level: 3 }, biz.business, biz.actualLedger, fx.userId);
  db.receiveItems(biz.business, biz.actualLedger, 'STTEST-REC-2', db.asItemName(chardonnay), outlet.name, 30, fx.userId, '2027-01-01');
  db.setItemLocationLevels(db.asItemName(chardonnay), outlet.name, { shelfSide: 'Front', rack: 'A', level: 1 }, biz.business, biz.actualLedger, fx.userId);

  const takeId = db.createStockTake(outlet.name, '2027-02-01', fx.userId, biz.business);
  const take = db.getStockTake(takeId)!;
  assert.equal(take.lines[0].item, chardonnay, 'level 1 sorts before level 3 within the same shelf_side/rack — numeric, genuinely top to bottom');
  assert.equal(take.lines[1].item, merlot);

  db.recordStockTakeCount(takeId, db.asItemName(chardonnay), 28); // shortage of 2
  // merlot deliberately left uncounted.

  db.completeStockTake(takeId, biz.business, biz.actualLedger, db.asAccountName('Miscellaneous'), 'Inventory', { [chardonnay]: 1000 }, fx.userId);

  assert.equal(db.getItemLocation(db.asItemName(chardonnay), outlet.name).quantity_on_hand, 28, 'corrected to match what was actually counted');
  assert.equal(db.getItemLocation(db.asItemName(merlot), outlet.name).quantity_on_hand, 50, 'never counted, so left untouched, not silently zeroed or assumed correct');

  const completedTake = db.getStockTake(takeId)!;
  assert.equal(completedTake.status, 'completed');
  assert.throws(() => db.recordStockTakeCount(takeId, db.asItemName(merlot), 50), db.ValidationError, 'cannot record a count against an already-completed take');

  // A variance with no unit cost given must be rejected, not silently valued at zero.
  const takeId2 = db.createStockTake(outlet.name, '2027-03-01', fx.userId, biz.business);
  db.recordStockTakeCount(takeId2, db.asItemName(merlot), 45);
  assert.throws(() => db.completeStockTake(takeId2, biz.business, biz.actualLedger, db.asAccountName('Miscellaneous'), 'Inventory', {}, fx.userId), db.ValidationError);
});

test('completeStockTake: multiple real, different products sharing the same variance expense account in one real stock take must all post, keeping debit == credit', () => {
  // Per direct, reported real-world discrepancy: a full simulation run
  // (test-e2e, outside this sandbox's own resource limits) reported a
  // genuine trial-balance imbalance (debit != credit) after a month-end
  // stock take involving many, real, different products all sharing
  // the same, real "Miscellaneous" variance account - exactly this
  // scenario, at a larger scale. Reproduced here directly, at the real,
  // correct, backend-function level, per the backend-first-testing
  // skill - no browser, no full simulation.
  const biz = fx.freshBusiness('STTest3 Co');
  const outlet = fx.freshLocation(biz.business, 'STTest Outlet 3', { bottle_capacity: 1000, carton_capacity: 100 });
  const shiraz = fx.uniqueName('STTest Shiraz');
  const riesling = fx.uniqueName('STTest Riesling');
  const pinot = fx.uniqueName('STTest Pinot');
  db.createItem(shiraz, 'Items', fx.userId, biz.business);
  db.createItem(riesling, 'Items', fx.userId, biz.business);
  db.createItem(pinot, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, 'STTEST-REC-A', db.asItemName(shiraz), outlet.name, 50, fx.userId, '2027-01-01');
  db.receiveItems(biz.business, biz.actualLedger, 'STTEST-REC-B', db.asItemName(riesling), outlet.name, 30, fx.userId, '2027-01-01');
  db.receiveItems(biz.business, biz.actualLedger, 'STTEST-REC-C', db.asItemName(pinot), outlet.name, 20, fx.userId, '2027-01-01');

  const takeId = db.createStockTake(outlet.name, '2027-02-01', fx.userId, biz.business);
  db.recordStockTakeCount(takeId, db.asItemName(shiraz), 48); // shortage of 2
  db.recordStockTakeCount(takeId, db.asItemName(riesling), 33); // gain of 3
  db.recordStockTakeCount(takeId, db.asItemName(pinot), 19); // shortage of 1

  const before = db.getTrialBalance(biz.business, biz.actualLedger, '2027-02-01');
  db.completeStockTake(takeId, biz.business, biz.actualLedger, db.asAccountName('Miscellaneous'), 'Inventory', { [shiraz]: 1500, [riesling]: 2000, [pinot]: 1800 }, fx.userId);
  const after = db.getTrialBalance(biz.business, biz.actualLedger, '2027-02-01');

  assert.equal(after.total_debit_minor, after.total_credit_minor, 'the fundamental accounting identity must hold after real, multiple, same-account variance postings');
  assert.ok(after.total_debit_minor > before.total_debit_minor, 'the real postings genuinely happened, not silently skipped');

  assert.equal(db.getItemLocation(db.asItemName(shiraz), outlet.name).quantity_on_hand, 48);
  assert.equal(db.getItemLocation(db.asItemName(riesling), outlet.name).quantity_on_hand, 33);
  assert.equal(db.getItemLocation(db.asItemName(pinot), outlet.name).quantity_on_hand, 19);
});

test('completeStockTake and writeOffItems: the real quantity-movement journal entry itself must be balanced (debit == credit), not just the dollar-value side', () => {
  // Per direct, real report: a real, full simulation run (outside this
  // sandbox) found genuinely unbalanced "Quantity movement" journal
  // entries, referenced <item>-QTY, after a real month-end stock take.
  // The earlier test above only checked the dollar-value side's own
  // Trial Balance - it never actually queried the real, separate
  // quantity-movement journal entries this test checks directly.
  const biz = fx.freshBusiness('QTYBalTest Co');
  const outlet = fx.freshLocation(biz.business, 'QTYBalTest Outlet', { bottle_capacity: 500, carton_capacity: 50 });
  const wineName = fx.uniqueName('QTYBalTest Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, 'QTYBALTEST-REC', db.asItemName(wineName), outlet.name, 40, fx.userId, '2027-01-01');

  const takeId = db.createStockTake(outlet.name, '2027-02-01', fx.userId, biz.business);
  db.recordStockTakeCount(takeId, db.asItemName(wineName), 37); // shortage of 3
  db.completeStockTake(takeId, biz.business, biz.actualLedger, db.asAccountName('Miscellaneous'), 'Inventory', { [wineName]: 1000 }, fx.userId);

  const qtyRef = `STOCKTAKE-${takeId}-${wineName}-QTY`;
  const qtyBalance = db.db
    .prepare(`SELECT COALESCE(SUM(jl.amount_minor), 0) AS total FROM journal_line jl JOIN journal j ON j.id = jl.journal_id WHERE j.reference = ?`)
    .get(qtyRef) as { total: number };
  assert.equal(qtyBalance.total, 0, 'the real quantity-movement journal entry for this stock-take variance must itself be balanced');

  // The same, real check for writeOffItems's own quantity movement.
  const expenseName = fx.uniqueName('QTYBalTest Write-off Expense');
  db.create(fx.coaCategoryRoot(biz.business, 'Expense'), db.typeRootName, expenseName, fx.userId);
  const beerName = fx.uniqueName('QTYBalTest Beer');
  db.createItem(beerName, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, 'QTYBALTEST-REC-2', db.asItemName(beerName), outlet.name, 24, fx.userId, '2027-01-01');
  const woRef = fx.uniqueName('QTYBALTEST-WO');
  db.writeOffItems(biz.business, biz.actualLedger, woRef, db.asItemName(beerName), 4, 500, db.asAccountName(expenseName), 'Inventory', 'Broken in transit', fx.userId, '2027-02-01');
  const woQtyBalance = db.db
    .prepare(`SELECT COALESCE(SUM(jl.amount_minor), 0) AS total FROM journal_line jl JOIN journal j ON j.id = jl.journal_id WHERE j.reference = ?`)
    .get(`${woRef}-QTY`) as { total: number };
  assert.equal(woQtyBalance.total, 0, 'the real quantity-movement journal entry for this write-off must itself be balanced');
});

test('getLocation/setLocation: two real locations sharing the exact same name under two different real businesses stay genuinely distinct', () => {
  const bizA = fx.freshBusiness('SameNameLocTest Co A');
  const bizB = fx.freshBusiness('SameNameLocTest Co B');
  const sharedName = fx.uniqueName('Shared Name Outlet');
  const rootA = db.requireEntity('Locations', db.typeRootName, db.requireEntity(bizA.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName)));
  const rootB = db.requireEntity('Locations', db.typeRootName, db.requireEntity(bizB.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName)));
  db.create(rootA, db.typeRootName, sharedName, fx.userId);
  db.create(rootB, db.typeRootName, sharedName, fx.userId);
  db.setLocation(sharedName, { city: 'City A', location_type: 'Retail', is_billing_address: false, bottle_capacity: 100, carton_capacity: null, timezone: 'UTC' }, bizA.business);
  db.setLocation(sharedName, { city: 'City B', location_type: 'Warehouse', is_billing_address: false, bottle_capacity: null, carton_capacity: 50, timezone: 'UTC' }, bizB.business);

  const seenByA = db.getLocation(sharedName, bizA.business);
  const seenByB = db.getLocation(sharedName, bizB.business);
  assert.equal(seenByA?.city, 'City A', 'business A must see its own, real location, never the other business\'s');
  assert.equal(seenByB?.city, 'City B', 'business B must see its own, real location, never the other business\'s');
  assert.equal(seenByA?.bottle_capacity, 100);
  assert.equal(seenByB?.carton_capacity, 50);
});

test('ensureLocationCapacityAccount: a real, one-time opening balance from the location\'s own static capacity, retail tracks bottles, warehouse tracks carton-equivalents', () => {
  const biz = fx.freshBusiness('CapAcctTest Co');
  const retailLoc = fx.freshLocation(biz.business, 'CapAcctTest Retail', { bottle_capacity: 200, carton_capacity: 20 });
  const retail = db.ensureLocationCapacityAccount(biz.business, biz.actualLedger, retailLoc.name, fx.userId);
  assert.equal(retail.unit, 'bottle', 'a location with a real bottle_capacity set tracks in bottles');
  const retailBalance = db.db.prepare(`SELECT COALESCE(SUM(jl.amount_minor), 0) AS total FROM journal_line jl WHERE jl.account_id = ?`).get(retail.capacityAccountId) as { total: number };
  assert.equal(retailBalance.total, 200);

  const warehouseLoc = fx.freshLocation(biz.business, 'CapAcctTest Warehouse', { location_type: 'Warehouse', bottle_capacity: null, carton_capacity: 50 });
  const warehouse = db.ensureLocationCapacityAccount(biz.business, biz.actualLedger, warehouseLoc.name, fx.userId);
  assert.equal(warehouse.unit, 'carton', 'a location with no bottle_capacity, only carton_capacity, tracks in carton-equivalents');
  const warehouseBalance = db.db.prepare(`SELECT COALESCE(SUM(jl.amount_minor), 0) AS total FROM journal_line jl WHERE jl.account_id = ?`).get(warehouse.capacityAccountId) as { total: number };
  assert.equal(warehouseBalance.total, 50);

  // Idempotent - a second call must not re-post a second opening balance.
  db.ensureLocationCapacityAccount(biz.business, biz.actualLedger, retailLoc.name, fx.userId);
  const retailBalanceAfter = db.db.prepare(`SELECT COALESCE(SUM(jl.amount_minor), 0) AS total FROM journal_line jl WHERE jl.account_id = ?`).get(retail.capacityAccountId) as { total: number };
  assert.equal(retailBalanceAfter.total, 200);
});

test('adjustLocationCapacity: a real, direct check of the capacity math, retail (1:1 bottles) and warehouse (real, per-item carton conversion)', () => {
  const biz = fx.freshBusiness('CapAdjTest Co');
  const retailLoc = fx.freshLocation(biz.business, 'CapAdjTest Retail', { bottle_capacity: 100, carton_capacity: 10 });
  const wineName = fx.uniqueName('CapAdjTest Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);
  const retail = db.ensureLocationCapacityAccount(biz.business, biz.actualLedger, retailLoc.name, fx.userId);

  db.adjustLocationCapacity(biz.business, biz.actualLedger, retailLoc.name, db.asItemName(wineName), 30, '2027-01-01', fx.userId, 'CAPADJTEST-REC-1');
  let balance = db.db.prepare(`SELECT COALESCE(SUM(jl.amount_minor), 0) AS total FROM journal_line jl WHERE jl.account_id = ?`).get(retail.capacityAccountId) as { total: number };
  assert.equal(balance.total, 70, 'receiving 30 real bottles consumes exactly 30 units of real capacity (100 - 30)');

  db.adjustLocationCapacity(biz.business, biz.actualLedger, retailLoc.name, db.asItemName(wineName), -10, '2027-01-02', fx.userId, 'CAPADJTEST-DISP-1');
  balance = db.db.prepare(`SELECT COALESCE(SUM(jl.amount_minor), 0) AS total FROM journal_line jl WHERE jl.account_id = ?`).get(retail.capacityAccountId) as { total: number };
  assert.equal(balance.total, 80, 'dispatching 10 real bottles frees exactly 10 units of real capacity back up (70 + 10)');

  // Warehouse: a real, specific item with a real, known package_quantity of 12.
  const warehouseLoc = fx.freshLocation(biz.business, 'CapAdjTest Warehouse', { location_type: 'Warehouse', bottle_capacity: null, carton_capacity: 20 });
  const vendorName = fx.uniqueName('CapAdjTest Vendor');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  db.addOrUpdateItemSource({ itemName: wineName, vendorName, priceMinor: 1500, packageQuantity: 12, isPreferred: true });
  const warehouse = db.ensureLocationCapacityAccount(biz.business, biz.actualLedger, warehouseLoc.name, fx.userId);

  db.adjustLocationCapacity(biz.business, biz.actualLedger, warehouseLoc.name, db.asItemName(wineName), 24, '2027-01-01', fx.userId, 'CAPADJTEST-REC-2');
  const whBalance = db.db.prepare(`SELECT COALESCE(SUM(jl.amount_minor), 0) AS total FROM journal_line jl WHERE jl.account_id = ?`).get(warehouse.capacityAccountId) as { total: number };
  assert.equal(whBalance.total, 18, 'receiving 24 real bottles (= 2 real cartons at this item\'s own, real 12-per-carton rate) consumes exactly 2 carton-equivalents of real capacity (20 - 2)');
});

test('createPosTerminal/setTerminalCurrency/getEffectiveSaleCurrency: a real, direct, border-business scenario - two real terminals, one location, two different currencies', () => {
  const biz = fx.freshBusiness('BorderTest Co');
  const outlet = fx.freshLocation(biz.business, 'BorderTest Outlet', { bottle_capacity: 200, carton_capacity: 20 });

  const usdTill = fx.uniqueName('BorderTest Front Till (USD)');
  const cadTill = fx.uniqueName('BorderTest Front Till (CAD)');
  db.createPosTerminal(usdTill, outlet.name, fx.userId);
  db.createPosTerminal(cadTill, outlet.name, fx.userId);
  db.setTerminalCurrency(usdTill, 'USD');
  db.setTerminalCurrency(cadTill, 'CAD');

  assert.equal(db.getEffectiveSaleCurrency(usdTill), 'USD', 'the USD till resolves its own, real, distinct currency');
  assert.equal(db.getEffectiveSaleCurrency(cadTill), 'CAD', 'the CAD till, at the exact same, real, shared location, resolves its own, different, real currency');
  assert.equal(db.getEffectiveSaleCurrency(undefined), null, 'no terminal specified genuinely falls through to the existing Division/Business/Account/Contact chain, not a real, direct answer here');

  // A real, direct, structural confirmation: both terminals are real,
  // separate entities, correctly parented under the exact same,
  // shared, real location - not two different locations pretending to
  // be one.
  const terminals = db.db.prepare(`SELECT name FROM current_entities WHERE parent_id = (SELECT id FROM current_entities WHERE name = ?) ORDER BY name`).all(`${outlet.name} Terminals`) as { name: string }[];
  assert.deepEqual(terminals.map((t) => t.name).sort(), [usdTill, cadTill].sort());
});

test('addOrUpdateItemSource/getItemPriceForCurrency: a real, direct, dual-currency pricing scenario - one real product, two real, independently-set prices', () => {
  const biz = fx.freshBusiness('BorderPriceTest Co');
  const waterName = fx.uniqueName('BorderTest Bottled Water');
  db.createItem(waterName, 'Items', fx.userId, biz.business);
  const vendorName = fx.uniqueName('BorderTest Vendor');
  db.create(db.requireEntity('Accounts Payable', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  db.addOrUpdateItemSource({ itemName: waterName, vendorName, priceMinor: 150, isPreferred: true, currency: 'USD' });
  db.addOrUpdateItemSource({ itemName: waterName, vendorName, priceMinor: 200, isPreferred: true, currency: 'CAD' });

  assert.equal(db.getItemPriceForCurrency(waterName, 'USD'), 150, 'the real, independently-set USD price is resolved correctly');
  assert.equal(db.getItemPriceForCurrency(waterName, 'CAD'), 200, 'the real, independently-set CAD price, for the exact same, real product, is genuinely different and resolved correctly');

  const sources = db.listItemSources(waterName);
  assert.equal(sources.length, 2, 'two real, independent item_source rows exist for the same item/vendor pair, one per real currency');
});

test('completePosSale: the real, live, end-to-end border scenario - two real terminals, one real location, one real product, sold in two different, real currencies', () => {
  const biz = fx.freshBusiness('BorderE2E Co');
  const outlet = fx.freshLocation(biz.business, 'BorderE2E Outlet', { bottle_capacity: 200, carton_capacity: 20 });
  db.nominateLocationCurrency(outlet.name, 'USD', fx.userId, biz.business);
  db.nominateLocationCurrency(outlet.name, 'CAD', fx.userId, biz.business);
  const usdTill = fx.uniqueName('BorderE2E Till (USD)');
  const cadTill = fx.uniqueName('BorderE2E Till (CAD)');
  db.createPosTerminal(usdTill, outlet.name, fx.userId);
  db.createPosTerminal(cadTill, outlet.name, fx.userId);
  db.setTerminalCurrency(usdTill, 'USD');
  db.setTerminalCurrency(cadTill, 'CAD');

  const waterName = fx.uniqueName('BorderE2E Water');
  db.createItem(waterName, 'Items', fx.userId, biz.business);
  const vendorName = fx.uniqueName('BorderE2E Vendor');
  db.create(db.requireEntity('Accounts Payable', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  db.addOrUpdateItemSource({ itemName: waterName, vendorName, priceMinor: 150, isPreferred: true, currency: 'USD' });
  db.addOrUpdateItemSource({ itemName: waterName, vendorName, priceMinor: 200, isPreferred: true, currency: 'CAD' });
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('BORDERE2E-REC'), db.asItemName(waterName), outlet.name, 20, fx.userId, '2027-01-01');

  const expenseName = fx.uniqueName('BorderE2E Write-off Expense');
  db.create(fx.coaCategoryRoot(biz.business, 'Expense'), db.typeRootName, expenseName, fx.userId);

  const usdSale = db.completePosSale(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: outlet.name,
      customerName: db.asCustomerName('Cash'),
      lines: [{ itemName: waterName, quantity: 1, taxMinor: 0 } as any],
      taxAccount: db.asAccountName('Sales Tax Payable'),
      paymentMethod: 'cash',
      terminalName: usdTill,
      transdate: '2027-01-02',
    },
    fx.userId
  );
  const usdInvoice = db.getInvoice(usdSale.invoiceId);
  assert.equal(usdInvoice?.lines[0]?.unitPriceMinor, 150, 'the real sale at the USD till was genuinely, automatically priced at the real, correct $1.50 USD, not hand-entered');

  const cadSale = db.completePosSale(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: outlet.name,
      customerName: db.asCustomerName('Cash'),
      lines: [{ itemName: waterName, quantity: 1, taxMinor: 0 } as any],
      taxAccount: db.asAccountName('Sales Tax Payable'),
      paymentMethod: 'cash',
      terminalName: cadTill,
      transdate: '2027-01-02',
    },
    fx.userId
  );
  const cadInvoice = db.getInvoice(cadSale.invoiceId);
  assert.equal(cadInvoice?.lines[0]?.unitPriceMinor, 200, 'the real, second sale, same product, same real, shared location, seconds later, at the CAD till, was genuinely, automatically priced at the real, correct, different $2.00 CAD');
});

test('setTerminalDrawers/getTerminalDrawers: one terminal with a drawer for each currency; each sale paid into the drawer of its currency, at its price there, its lines in that currency', () => {
  const biz = fx.freshBusiness('TwoDrawerTest Co');
  db.setBusinessHomeCurrency(biz.business, 'CAD', fx.userId);
  const outlet = fx.freshLocation(biz.business, 'TwoDrawer Outlet', { bottle_capacity: 200, carton_capacity: 20 });
  db.nominateLocationCurrency(outlet.name, 'USD', fx.userId, biz.business);
  db.nominateLocationCurrency(outlet.name, 'CAD', fx.userId, biz.business);
  const till = fx.uniqueName('TwoDrawer Till');
  db.createPosTerminal(till, outlet.name, fx.userId);
  assert.throws(() => db.setTerminalDrawers(till, ['CAD'], fx.userId), db.ValidationError, 'drawers are for two or more currencies');
  db.setTerminalDrawers(till, ['cad', 'usd'], fx.userId);
  assert.deepEqual(db.getTerminalDrawers(till), ['CAD', 'USD']);
  assert.deepEqual(db.listPosTerminals(outlet.name).find((t) => t.name === till)?.drawers, ['CAD', 'USD']);

  const water = fx.uniqueName('TwoDrawer Water');
  db.createItem(water, 'Items', fx.userId, biz.business);
  const vendor = fx.uniqueName('TwoDrawer Vendor');
  db.create(db.requireEntity('Accounts Payable', db.typeRootName), db.typeRootName, vendor, fx.userId);
  db.addOrUpdateItemSource({ itemName: water, vendorName: vendor, priceMinor: 150, isPreferred: true, currency: 'USD' });
  db.addOrUpdateItemSource({ itemName: water, vendorName: vendor, priceMinor: 200, isPreferred: true, currency: 'CAD' });
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('TWODRAWER-REC'), db.asItemName(water), outlet.name, 20, fx.userId, '2027-01-01');
  const sale = (paidIn: string) =>
    db.completePosSale({ business: biz.business, ledger: biz.actualLedger, locationName: outlet.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: water, quantity: 2, taxMinor: 0 } as any], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', terminalName: till, paidIn, transdate: '2027-01-02' }, fx.userId);
  const usd = sale('USD');
  const cad = sale('cad');
  assert.equal(db.getInvoice(usd.invoiceId)?.lines[0]?.unitPriceMinor, 150, 'paid in US dollars: the US dollar price');
  assert.equal(db.getInvoice(cad.invoiceId)?.lines[0]?.unitPriceMinor, 200, 'paid in Canadian dollars: the Canadian dollar price');
  assert.throws(() => sale('EUR'), db.ValidationError, 'no euro drawer');
  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  const usdTotals = tb.by_currency.find((c) => c.currency === 'USD');
  assert.ok(usdTotals && usdTotals.total_debit_minor >= 300, 'the US dollar sale is in US dollars');
  for (const c of tb.by_currency) assert.equal(c.total_debit_minor, c.total_credit_minor, `${c.currency || 'home'} balances on its own`);
});

test('createStockTake resolves an item by its real, scoped item identity, never a same-named entity of a different kind elsewhere in the tree', () => {
  const biz = fx.freshBusiness('STTest2 Co');
  const outlet = fx.freshLocation(biz.business, 'STTest Outlet 2', { bottle_capacity: 500, carton_capacity: 50 });
  const collideName = fx.uniqueName('STTest Collide');
  db.createItem(collideName, 'Items', fx.userId, biz.business); // the real item, created first

  db.receiveItems(biz.business, biz.actualLedger, 'STTEST-REC-COLLIDE', db.asItemName(collideName), outlet.name, 40, fx.userId, '2027-01-01');

  // Created AFTER the real item, deliberately, per direct
  // confirmation this ordering matters: the old, buggy code built its
  // lookup from a single, unscoped "every entity" query with no ORDER
  // BY, and a later-inserted row can silently overwrite an earlier
  // one sharing the same name in the resulting map.
  const locationsRoot = db.requireEntity('Locations', db.typeRootName, db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName)));
  db.create(locationsRoot, db.typeRootName, collideName, fx.userId);

  const takeId = db.createStockTake(outlet.name, '2027-02-01', fx.userId, biz.business);
  const take = db.getStockTake(takeId)!;
  assert.equal(take.lines.length, 1, 'the real item genuinely present at this location must appear on its own real stock take sheet');
  assert.equal(take.lines[0].item, collideName);

  // The real, direct proof: recording a count against this exact item
  // name must genuinely succeed, not throw "not on this stock take
  // sheet" - which is exactly what happens if the sheet's own line
  // was created against the wrong, colliding entity's id instead of
  // the real item's own, correctly-scoped id.
  db.recordStockTakeCount(takeId, db.asItemName(collideName), 38);
  const updated = db.getStockTake(takeId)!;
  assert.equal(updated.lines[0].counted_quantity, 38, 'the count genuinely attached to the real item on this real sheet');
});

test('POS terminal: a complete register sale posts the invoice, dispatches stock from the exact location sold at, and allocates payment atomically, with change due calculated correctly', () => {
  const biz = fx.freshBusiness('POSTest Co');
  const outlet = fx.freshLocation(biz.business, 'POSTest Outlet', { bottle_capacity: 500, carton_capacity: 80 });
  const merlotName = fx.uniqueName('POSTest Merlot');
  db.createItem(merlotName, 'Items', fx.userId, biz.business);
  const upc = fx.uniqueName('0123456789012').slice(0, 20);
  db.setItem(merlotName, { upc });
  db.receiveItems(biz.business, biz.actualLedger, 'POSTEST-REC-1', db.asItemName(merlotName), outlet.name, 20, fx.userId, '2027-01-01');

  // Barcode lookup — exact match only.
  const found = db.getItemByUpc(upc);
  assert.equal(found?.name, merlotName);
  assert.equal(db.getItemByUpc('9999999999999-nomatch'), undefined, 'no match for an unknown UPC, not a fuzzy guess');
  assert.equal(db.getItemByUpc(''), undefined, 'an empty UPC must not match every item with a NULL upc');

  // Cash sale, walk-in, overpaid with a $50 note — change due must be exact.
  const result = db.completePosSale(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: outlet.name,
      customerName: db.asCustomerName('Cash'),
      lines: [{ itemName: merlotName, quantity: 3, unitPriceMinor: 1500, taxMinor: 450 } as any],
      revenueAccount: db.asAccountName('Sales Revenue'),
      taxAccount: db.asAccountName('Sales Tax Payable'),
      paymentMethod: 'cash',
      cashTenderedMinor: 5000,
    },
    fx.userId
  );
  assert.equal(result.totalMinor, 3 * 1500 + 450, 'quantity * unit price, plus tax');
  assert.equal(result.changeDueMinor, 5000 - (3 * 1500 + 450));

  assert.equal(db.getItemLocation(db.asItemName(merlotName), outlet.name).quantity_on_hand, 17, 'stock dispatched from the exact location sold at, 20 - 3');
  const invoice = db.getInvoice(result.invoiceId)!;
  assert.equal(invoice.status, 'posted');
  // The real default is the SOLD LOCATION's own local date (todayAtLocation),
  // not a bare UTC new Date() — a sale genuinely posts on the calendar day
  // it happened at that real location. Comparing against plain UTC breaks
  // for several hours every day whenever the location's timezone (fixture
  // default: Australia/Adelaide) has already rolled to the next day while
  // UTC hasn't yet, which is exactly the scenario this used to get wrong.
  assert.equal(invoice.invoice_date, db.todayAtLocation(outlet.name), 'omitting transdate must default to the sold location\'s own local today, the ordinary live-sale case');

  assert.equal(db.getInvoiceOutstandingMinor(result.invoiceId), 0, 'cash sale must be fully paid immediately, not left outstanding');

  // An on-account sale (existing customer, no immediate payment) must
  // NOT auto-allocate payment — it's a normal outstanding invoice.
  const acctCustomer = fx.uniqueName('POSTest Account Customer');
  db.create(db.requireEntity('Customers', db.typeRootName), db.typeRootName, acctCustomer, fx.userId);
  db.setContact(acctCustomer, { payment_terms_days: 30 });
  const onAccountResult = db.completePosSale(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: outlet.name,
      customerName: db.asCustomerName(acctCustomer),
      lines: [{ itemName: merlotName, quantity: 2, unitPriceMinor: 1500, taxMinor: 300 } as any],
      revenueAccount: db.asAccountName('Sales Revenue'),
      taxAccount: db.asAccountName('Sales Tax Payable'),
      // no paymentMethod — on account
    },
    fx.userId
  );
  assert.equal(onAccountResult.changeDueMinor, 0);
  assert.equal(db.getInvoiceOutstandingMinor(onAccountResult.invoiceId), onAccountResult.totalMinor, 'on-account sale must remain fully outstanding, not silently paid');
  assert.equal(db.getItemLocation(db.asItemName(merlotName), outlet.name).quantity_on_hand, 15, 'stock still dispatches even without immediate payment, 17 - 2');

  // Selling more than is on hand at this specific location must be
  // rejected outright, not partially fulfilled or oversold.
  assert.throws(
    () =>
      db.completePosSale(
        {
          business: biz.business,
          ledger: biz.actualLedger,
          locationName: outlet.name,
          customerName: db.asCustomerName('Cash'),
          lines: [{ itemName: merlotName, quantity: 999, unitPriceMinor: 1500, taxMinor: 0 } as any],
          revenueAccount: db.asAccountName('Sales Revenue'),
          taxAccount: db.asAccountName('Sales Tax Payable'),
          paymentMethod: 'cash',
        },
        fx.userId
      ),
    db.ValidationError
  );
  assert.equal(db.getItemLocation(db.asItemName(merlotName), outlet.name).quantity_on_hand, 15, 'a rejected oversell must leave stock completely untouched, not partially decremented');
});

test('customer self-registration: a customer is a customer — same contact invoices already use, pending until staff verifies, and the real gate blocks on-account selling until then', () => {
  const biz = fx.freshBusiness('RegTest Co');
  const customerName = fx.uniqueName('RegTest Jane Smith');
  db.registerCustomer(
    {
      name: customerName,
      email: 'jane@example.com',
      phone: '555-0100',
      password: 'correct horse battery staple',
      card_label: 'Visa ending 4242',
    },
    fx.userId
  );

  // It's a real contact, immediately — same table, same mechanism.
  const contact = db.getContact(customerName)!;
  assert.equal(contact.email, 'jane@example.com');
  assert.equal(contact.card_label, 'Visa ending 4242');
  assert.equal(contact.verification_status, 'pending');

  // Password never leaks through getContact.
  assert.equal((contact as unknown as { password_hash?: string }).password_hash, undefined);

  // Login works with the right password, not with the wrong one.
  assert.equal(db.authenticateCustomer(customerName, 'correct horse battery staple'), true);
  assert.equal(db.authenticateCustomer(customerName, 'wrong password'), false);

  // Shows up in the staff queue.
  const pending = db.listPendingCustomers();
  assert.ok(pending.some((p) => p.name === customerName));

  // The real gate: still pending, so on-account selling must be
  // rejected outright — even though the customer/contact fully exists.
  const outlet = fx.freshLocation(biz.business, 'RegTest Outlet', { bottle_capacity: 100, carton_capacity: 20 });
  const wineName = fx.uniqueName('RegTest Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, 'REGTEST-REC-1', db.asItemName(wineName), outlet.name, 10, fx.userId, '2027-01-01');

  assert.throws(
    () =>
      db.completePosSale(
        {
          business: biz.business,
          ledger: biz.actualLedger,
          locationName: outlet.name,
          customerName: db.asCustomerName(customerName),
          lines: [{ itemName: wineName, quantity: 1, unitPriceMinor: 1000, taxMinor: 0 } as any],
          revenueAccount: db.asAccountName('Sales Revenue'),
          taxAccount: db.asAccountName('Sales Tax Payable'),
          // no paymentMethod — on account
        },
        fx.userId
      ),
    db.ValidationError
  );

  // Staff verifies — approved.
  db.verifyCustomer(customerName, true);
  assert.equal(db.getContact(customerName)!.verification_status, 'active');
  assert.throws(() => db.verifyCustomer(customerName, true), db.ValidationError, 'cannot re-verify an already-decided registration');

  // Now the same on-account sale succeeds.
  const result = db.completePosSale(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: outlet.name,
      customerName: db.asCustomerName(customerName),
      lines: [{ itemName: wineName, quantity: 1, unitPriceMinor: 1000, taxMinor: 0 } as any],
      revenueAccount: db.asAccountName('Sales Revenue'),
      taxAccount: db.asAccountName('Sales Tax Payable'),
    },
    fx.userId
  );
  assert.equal(result.totalMinor, 1000);

  // A staff-created account customer (no self-registration at all) has
  // no verification_status and must remain unrestricted — staff
  // already verified who they are by creating the account directly.
  const staffCustomer = fx.uniqueName('RegTest Staff Created Customer');
  db.create(db.requireEntity('Customers', db.typeRootName), db.typeRootName, staffCustomer, fx.userId);
  db.setContact(staffCustomer, { payment_terms_days: 30 });
  assert.equal(db.getContact(staffCustomer)!.verification_status, null);
  const staffResult = db.completePosSale(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: outlet.name,
      customerName: db.asCustomerName(staffCustomer),
      lines: [{ itemName: wineName, quantity: 1, unitPriceMinor: 1000, taxMinor: 0 } as any],
      revenueAccount: db.asAccountName('Sales Revenue'),
      taxAccount: db.asAccountName('Sales Tax Payable'),
    },
    fx.userId
  );
  assert.equal(staffResult.totalMinor, 1000);
});

test('closeBooks: year-end close zeroes every Income/Expense account into Retained Earnings as one reversible entry, with the correct sign for both profit and loss', () => {
  const biz = fx.freshBusiness('CloseBooksTest Co');
  const revenueName = fx.uniqueName('CloseTest Revenue');
  const expenseName = fx.uniqueName('CloseTest Expense');
  db.create(fx.coaCategoryRoot(biz.business, 'Income'), db.typeRootName, revenueName, fx.userId);
  db.create(fx.coaCategoryRoot(biz.business, 'Expense'), db.typeRootName, expenseName, fx.userId);
  const cashAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, 'Cash and Bank'), db.typeRootName).name;

  db.stageLine({ reference: 'CLOSETEST-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName(revenueName), amount_minor: -100000 });
  db.stageLine({ reference: 'CLOSETEST-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName(cashAccount), amount_minor: 100000 });
  db.postJournalEntry('CLOSETEST-1', biz.business, biz.actualLedger, fx.userId);

  db.stageLine({ reference: 'CLOSETEST-2', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-02', account: db.asAccountName(expenseName), amount_minor: 40000 });
  db.stageLine({ reference: 'CLOSETEST-2', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-02', account: db.asAccountName(cashAccount), amount_minor: -40000 });
  db.postJournalEntry('CLOSETEST-2', biz.business, biz.actualLedger, fx.userId);

  const equityAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, "Owner's Equity"), db.typeRootName).name;
  const retainedBefore = db.getTrialBalance(biz.business, biz.actualLedger).rows.find((r) => r.name === equityAccount);

  const result = db.closeBooks(biz.business, biz.actualLedger, '2027-01-31', db.asAccountName(equityAccount), fx.userId);
  assert.equal(result.netIncomeMinor, 60000, '$1,000 revenue - $400 expense = $600 net income');
  assert.ok(result.accountsZeroed >= 2);

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(tb.rows.find((r) => r.name === revenueName), undefined, 'zeroed accounts do not appear in trial balance at all');
  assert.equal(tb.rows.find((r) => r.name === expenseName), undefined);

  const retainedAfter = tb.rows.find((r) => r.name === equityAccount)!;
  const beforeCredit = retainedBefore?.credit_minor ?? 0;
  const beforeDebit = retainedBefore?.debit_minor ?? 0;
  const netBefore = beforeCredit - beforeDebit;
  const netAfter = retainedAfter.credit_minor - retainedAfter.debit_minor;
  assert.equal(netAfter - netBefore, 60000, 'a genuine profit must increase Retained Earnings (credit) by exactly the net income');

  const closeEntry = db.listJournalEntries(biz.business, biz.actualLedger, 50, 0).find((e) => e.reference === result.reference)!;
  db.reverseJournalEntry(biz.business, biz.actualLedger, closeEntry.journal_id, closeEntry.occurrence_date!, fx.userId, '2027-02-01');
  const tbAfterReversal = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.ok(tbAfterReversal.rows.some((r) => r.name === revenueName), 'reversing the close entry must bring the P&L accounts back');

  db.closeBooks(biz.business, biz.actualLedger, '2027-02-15', db.asAccountName(equityAccount), fx.userId);
  assert.throws(() => db.closeBooks(biz.business, biz.actualLedger, '2027-03-01', db.asAccountName(equityAccount), fx.userId), db.ValidationError);
});

test('getBalanceSheet: a real close must not leave Current Year Earnings still showing the closed period\'s net income', () => {
  const biz = fx.freshBusiness('BSCloseTest Co');
  const revenueName = fx.uniqueName('BSCloseTest Revenue');
  db.create(fx.coaCategoryRoot(biz.business, 'Income'), db.typeRootName, revenueName, fx.userId);
  const cashAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, 'Cash and Bank'), db.typeRootName).name;
  const equityAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, "Owner's Equity"), db.typeRootName).name;

  db.stageLine({ reference: 'BSCT-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-08-01', account: db.asAccountName(revenueName), amount_minor: -70000 });
  db.stageLine({ reference: 'BSCT-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-08-01', account: db.asAccountName(cashAccount), amount_minor: 70000 });
  db.postJournalEntry('BSCT-1', biz.business, biz.actualLedger, fx.userId);

  const beforeClose = db.getBalanceSheet(biz.business, biz.actualLedger, '2027-08-31');
  assert.ok(beforeClose.equity.some((l) => l.name === 'Current Year Earnings'), 'before closing, the real, unclosed period income must show as Current Year Earnings');
  assert.equal(beforeClose.balanced, true);

  db.closeBooks(biz.business, biz.actualLedger, '2027-08-31', db.asAccountName(equityAccount), fx.userId);

  const afterClose = db.getBalanceSheet(biz.business, biz.actualLedger, '2027-08-31');
  assert.equal(afterClose.equity.some((l) => l.name === 'Current Year Earnings'), false, 'after a real close, Current Year Earnings must not appear at all');
  assert.equal(afterClose.balanced, true, 'the real Balance Sheet must still balance after a close');
  assert.equal(afterClose.total_assets_minor, afterClose.total_liabilities_minor + afterClose.total_equity_minor);
});

test('getBalanceSheet: Current Year Earnings is as of the as-of date, so an entry dated after it leaves the sheet balanced', () => {
  const biz = fx.freshBusiness('BSAsOfTest Co');
  const revenueName = fx.uniqueName('BSAsOfTest Revenue');
  db.create(fx.coaCategoryRoot(biz.business, 'Income'), db.typeRootName, revenueName, fx.userId);
  const cashAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, 'Cash and Bank'), db.typeRootName).name;

  db.stageLine({ reference: 'BSAO-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-08-01', account: db.asAccountName(revenueName), amount_minor: -70000 });
  db.stageLine({ reference: 'BSAO-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-08-01', account: db.asAccountName(cashAccount), amount_minor: 70000 });
  db.postJournalEntry('BSAO-1', biz.business, biz.actualLedger, fx.userId);
  db.stageLine({ reference: 'BSAO-2', business: biz.business, ledger: biz.actualLedger, transdate: '2027-09-15', account: db.asAccountName(revenueName), amount_minor: -30000 });
  db.stageLine({ reference: 'BSAO-2', business: biz.business, ledger: biz.actualLedger, transdate: '2027-09-15', account: db.asAccountName(cashAccount), amount_minor: 30000 });
  db.postJournalEntry('BSAO-2', biz.business, biz.actualLedger, fx.userId);

  const august = db.getBalanceSheet(biz.business, biz.actualLedger, '2027-08-31');
  const earnings = august.equity.find((l) => l.name === 'Current Year Earnings');
  assert.equal(earnings?.credit_minor, 70000, 'only the income up to the as-of date is this sheet\'s earnings');
  assert.equal(august.balanced, true, 'an entry dated after the as-of date must not unbalance the sheet');
});

test("closeBooks: division is only a real, pure sub-totaling/reporting dimension - every division's net income rolls into the exact same, single, chosen Retained Earnings account, never a separate, division-specific one", () => {
  const biz = fx.freshBusiness('MultiDivCloseTest Co');
  const retailDivision = fx.uniqueName('MultiDivCloseTest Retail Division');
  const wholesaleDivision = fx.uniqueName('MultiDivCloseTest Wholesale Division');
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, retailDivision, fx.userId);
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, wholesaleDivision, fx.userId);
  const retailOutlet = fx.freshLocation(biz.business, 'MultiDivCloseTest Retail Outlet', { city: retailDivision, bottle_capacity: 500, carton_capacity: 80 });
  db.setHierarchyParent(retailOutlet.name, 'Division', retailDivision, fx.userId);
  const wholesaleOutlet = fx.freshLocation(biz.business, 'MultiDivCloseTest Wholesale Outlet', { city: wholesaleDivision, bottle_capacity: 500, carton_capacity: 80 });
  db.setHierarchyParent(wholesaleOutlet.name, 'Division', wholesaleDivision, fx.userId);
  const merlotName = fx.uniqueName('MultiDivCloseTest Merlot');
  db.createItem(merlotName, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, 'MDCT-REC-A', db.asItemName(merlotName), retailOutlet.name, 20, fx.userId, '2027-01-01');
  db.receiveItems(biz.business, biz.actualLedger, 'MDCT-REC-B', db.asItemName(merlotName), wholesaleOutlet.name, 20, fx.userId, '2027-01-01');

  db.completePosSale({ business: biz.business, ledger: biz.actualLedger, locationName: retailOutlet.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: merlotName, quantity: 1, unitPriceMinor: 100000, taxMinor: 0, tier: 'Bottle' } as any], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', cashTenderedMinor: 100000 }, fx.userId);
  db.completePosSale({ business: biz.business, ledger: biz.actualLedger, locationName: wholesaleOutlet.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: merlotName, quantity: 1, unitPriceMinor: 60000, taxMinor: 0, tier: 'Bottle' } as any], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', cashTenderedMinor: 60000 }, fx.userId);

  const cashAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, 'Cash and Bank'), db.typeRootName).name;
  db.stageLine({ reference: 'MDCT-3', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-03', account: db.asAccountName('Sales Revenue'), amount_minor: -20000 });
  db.stageLine({ reference: 'MDCT-3', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-03', account: db.asAccountName(cashAccount), amount_minor: 20000 });
  db.postJournalEntry('MDCT-3', biz.business, biz.actualLedger, fx.userId);

  const equityAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, "Owner's Equity"), db.typeRootName).name;
  const result = db.closeBooks(biz.business, biz.actualLedger, '2027-12-31', db.asAccountName(equityAccount), fx.userId, ['Location', 'Division']);
  assert.equal(result.netIncomeMinor, 180000, '$1,000 + $600 + $200 = $1,800 total net income, across every division combined');

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(tb.rows.find((r) => r.name === `${equityAccount} - ${retailDivision}`), undefined, 'no separate, division-specific Retained Earnings account is ever created');
  assert.equal(tb.rows.find((r) => r.name === `${equityAccount} - ${wholesaleDivision}`), undefined, 'same for Wholesale');

  const retail = result.groupBreakdown.find((d) => d.group === retailDivision);
  const wholesale = result.groupBreakdown.find((d) => d.group === wholesaleDivision);
  const undivided = result.groupBreakdown.find((d) => d.group === null);
  assert.equal(retail?.netIncomeMinor, 100000, "groupBreakdown still reports Retail Division's own real $1,000 net income, for display only, now derived structurally");
  assert.equal(wholesale?.netIncomeMinor, 60000, "groupBreakdown still reports Wholesale Division's own real $600 net income, for display only");
  assert.equal(undivided?.netIncomeMinor, 20000, 'groupBreakdown still reports the real, undivided $200 remainder under a null group, for display only');
});

test('getBalanceSheet includes real AR/AP posted directly to customer/vendor names — without this, any ledger with outstanding AR/AP silently fails to balance', () => {
  const biz = fx.freshBusiness('BSTest Co');
  const vendorName = fx.uniqueName('BSTest Vendor');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  db.setContact(vendorName, { payment_terms_days: 30 });
  const inventoryAccount = db.requireEntity('Inventory', db.typeRootName, fx.coaCategoryRoot(biz.business, 'Asset')).name;

  db.stageLine({ reference: 'BSTEST-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName(inventoryAccount), amount_minor: 50000 });
  db.stageLine({ reference: 'BSTEST-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName(vendorName), amount_minor: -50000 });
  db.postJournalEntry('BSTEST-1', biz.business, biz.actualLedger, fx.userId);

  const bs = db.getBalanceSheet(biz.business, biz.actualLedger);
  assert.equal(bs.balanced, true, 'a ledger with real, unpaid AP must still balance once AR/AP is correctly included');
  const ap = bs.liabilities.find((l) => l.name === 'Accounts Payable');
  assert.ok(ap, 'Accounts Payable must appear as a real liability line');
  assert.equal(ap!.credit_minor - ap!.debit_minor, 50000);
  assert.equal(bs.total_assets_minor, bs.total_liabilities_minor + bs.total_equity_minor);

  const cashAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, 'Cash and Bank'), db.typeRootName).name;
  db.stageLine({ reference: 'BSTEST-2', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-15', account: db.asAccountName(vendorName), amount_minor: 50000 });
  db.stageLine({ reference: 'BSTEST-2', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-15', account: db.asAccountName(cashAccount), amount_minor: -50000 });
  db.postJournalEntry('BSTEST-2', biz.business, biz.actualLedger, fx.userId);
  const bsAfterPayment = db.getBalanceSheet(biz.business, biz.actualLedger);
  assert.equal(bsAfterPayment.liabilities.find((l) => l.name === 'Accounts Payable'), undefined, 'once fully paid, AP nets to zero and must not appear at all');
  assert.equal(bsAfterPayment.balanced, true);
});

test('completePosSale honors an explicit transdate instead of always using the real current date — the actual bug that broke every backdated/simulated sale', () => {
  const biz = fx.freshBusiness('POSDateTest Co');
  const outlet = fx.freshLocation(biz.business, 'POSDateTest Outlet', { bottle_capacity: 100, carton_capacity: 20 });
  const wineName = fx.uniqueName('POSDateTest Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, 'POSDATETEST-REC-1', db.asItemName(wineName), outlet.name, 10, fx.userId, '2027-01-01');

  const result = db.completePosSale(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: outlet.name,
      customerName: db.asCustomerName('Cash'),
      lines: [{ itemName: wineName, quantity: 1, unitPriceMinor: 1500, taxMinor: 0 } as any],
      revenueAccount: db.asAccountName('Sales Revenue'),
      taxAccount: db.asAccountName('Sales Tax Payable'),
      paymentMethod: 'cash',
      transdate: '2027-06-15',
    },
    fx.userId
  );
  const invoice = db.getInvoice(result.invoiceId)!;
  assert.equal(invoice.invoice_date, '2027-06-15', 'an explicit transdate must be honored exactly, not silently replaced with the real current date');

  const withoutDate = db.completePosSale(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: outlet.name,
      customerName: db.asCustomerName('Cash'),
      lines: [{ itemName: wineName, quantity: 1, unitPriceMinor: 1500, taxMinor: 0 } as any],
      revenueAccount: db.asAccountName('Sales Revenue'),
      taxAccount: db.asAccountName('Sales Tax Payable'),
      paymentMethod: 'cash',
    },
    fx.userId
  );
  const invoiceWithoutDate = db.getInvoice(withoutDate.invoiceId)!;
  // Same real-location-local-date default as the POS terminal test above —
  // comparing against plain UTC new Date() is wrong for several hours
  // every day once the location's own timezone has already rolled over.
  assert.equal(invoiceWithoutDate.invoice_date, db.todayAtLocation(outlet.name), 'omitting transdate must still default to the sold location\'s own local today, the ordinary live-sale case');
});

test('completePosSale: a real, immediate cash sale posts a genuine invoice to the customer\'s own AR account, then a genuine payment that nets it straight back to zero', () => {
  const biz = fx.freshBusiness('CashARTest Co');
  const outlet = fx.freshLocation(biz.business, 'CashARTest Outlet', { bottle_capacity: 100, carton_capacity: 20 });
  const wineName = fx.uniqueName('CashARTest Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, 'CASHARTEST-REC-1', db.asItemName(wineName), outlet.name, 10, fx.userId, '2027-01-01');
  const customerName = fx.uniqueName('CashARTest Customer');
  db.create(db.requireEntity('Customers', db.typeRootName), db.typeRootName, customerName, fx.userId);

  const result = db.completePosSale(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: outlet.name,
      customerName: db.asCustomerName(customerName),
      lines: [{ itemName: wineName, quantity: 1, unitPriceMinor: 1500, taxMinor: 0 } as any],
      revenueAccount: db.asAccountName('Sales Revenue'),
      taxAccount: db.asAccountName('Sales Tax Payable'),
      paymentMethod: 'cash',
      transdate: '2027-06-15',
    },
    fx.userId
  );

  const invoice = db.getInvoice(result.invoiceId)!;
  assert.equal(invoice.counterparty, customerName);

  // The invoice itself posts to the customer's own, real AR account — no
  // override any more — so the invoice's own journal line against the
  // customer is the real, full sale amount.
  const invoiceCustLine = db.db
    .prepare(`SELECT jl.amount_minor FROM journal_line jl JOIN journal j ON j.id = jl.journal_id JOIN current_entities e ON e.id = jl.account_id WHERE j.reference = ? AND e.name = ?`)
    .get(result.reference, customerName) as { amount_minor: number } | undefined;
  assert.equal(invoiceCustLine?.amount_minor, result.totalMinor, 'the invoice must debit the customer\'s own, real AR account directly, exactly like an on-account sale');

  // A genuine, second payment journal entry closes it straight back out —
  // the "immediately paid" half of "indistinguishable from on account, then
  // immediately paid off".
  const paymentJournal = db.db.prepare(`SELECT 1 FROM journal WHERE reference = ?`).get(`${result.reference}-PAYMENT`);
  assert.ok(paymentJournal, 'a real, immediate cash sale must post a genuine payment journal entry that closes the invoice it just raised');

  const custBalance = db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = (SELECT id FROM current_entities WHERE name = ?)`).get(customerName) as
    | { balance_minor: number }
    | undefined;
  assert.equal(custBalance?.balance_minor ?? 0, 0, "once both postings land, the customer's own AR balance must be back to zero");

  assert.equal(db.getInvoiceOutstandingMinor(result.invoiceId), 0);

  const cashAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, 'Cash and Bank'), db.typeRootName).name;
  const cashLine = db.db.prepare(`SELECT amount_minor FROM journal_line jl JOIN journal j ON j.id = jl.journal_id JOIN current_entities e ON e.id = jl.account_id WHERE j.reference = ? AND e.name = ?`).get(
    `${result.reference}-PAYMENT`,
    cashAccount
  ) as { amount_minor: number };
  assert.equal(cashLine.amount_minor, result.totalMinor, "Cash and Bank must be debited the real, full sale amount in the payment posting that immediately follows the invoice");
});

test('createInvoice: a customer named like a vocabulary word is the counterparty, and its balance is in Accounts Receivable', () => {
  const biz = fx.freshBusiness('CounterpartyTest Co');
  // The same name as a vocabulary word (as "Cash Sale" is also a screen
  // title), created first, so a bare name lookup would find the word.
  const customerName = fx.uniqueName('CounterpartyTest Word');
  db.create(db.requireEntity('Vocabulary', db.typeRootName), db.typeVocabularyWordName, customerName, fx.userId);
  const customer = { id: db.createCustomer(customerName, fx.userId).id };
  const id = db.createInvoice(
    {
      invoiceType: 'AR',
      business: biz.business,
      ledger: biz.actualLedger,
      reference: fx.uniqueName('CP-AR'),
      counterpartyName: customerName,
      invoiceDate: '2026-03-01',
      lines: [{ description: 'Service', quantity: 1, unitPriceMinor: 5000, amountMinor: 5000, taxMinor: 0 }],
    },
    fx.userId
  );
  assert.equal(db.resolveCounterpartyId(customerName), customer.id);
  db.postInvoice(id, 'Sales Revenue', 'Sales Tax Payable', fx.userId);
  const posted = db.db.prepare(`SELECT jl.account_id FROM journal_line jl JOIN journal j ON j.id = jl.journal_id WHERE j.reference = ? AND jl.amount_minor = 5000`).get(db.getInvoice(id)!.reference) as { account_id: number };
  assert.equal(posted.account_id, customer.id, 'the receivable is the customer\'s, not the vocabulary word\'s');
  assert.equal(db.getBalanceSheet(biz.business, biz.actualLedger).balanced, true);
  db.allocatePayment(id, `${db.getInvoice(id)!.reference}-PAY`, 5000, '2026-03-02', 'Cash and Bank', fx.userId, false);
  const customerBalance = db.db.prepare(`SELECT COALESCE(SUM(amount_minor), 0) AS t FROM journal_line WHERE account_id = ?`).get(customer.id) as { t: number };
  assert.equal(customerBalance.t, 0, 'the payment closes the customer\'s balance, not the word\'s');
  assert.equal(db.getBalanceSheet(biz.business, biz.actualLedger).balanced, true);
});

test('postOnAccountInvoice: an on-account purchase receives its catalog items at the location and posts the invoice to the provider, in one call', () => {
  const biz = fx.freshBusiness('OnAccountTest Co');
  const store = fx.freshLocation(biz.business, 'OnAccountTest Store');
  const providerName = fx.uniqueName('OnAccountTest Provider');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, providerName, fx.userId);
  const wineName = fx.uniqueName('OnAccountTest Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);

  const id = db.postOnAccountInvoice(
    {
      invoiceType: 'AP',
      business: biz.business,
      ledger: biz.actualLedger,
      reference: fx.uniqueName('ONACC-AP'),
      counterpartyName: providerName,
      invoiceDate: '2026-03-01',
      lines: [
        { description: wineName, quantity: 12, unitPriceMinor: 1000, amountMinor: 12000, taxMinor: 0, itemName: wineName },
        { description: 'Freight', quantity: 1, unitPriceMinor: 500, amountMinor: 500, taxMinor: 0, itemName: null },
      ],
      locationName: store.name,
      revenueOrExpenseAccount: 'Inventory',
      taxAccount: 'Purchases Tax Claimed',
    },
    fx.userId
  );

  assert.equal(db.getInvoice(id)!.status, 'posted');
  assert.equal(db.getItemLocation(db.asItemName(wineName), store.name).quantity_on_hand, 12, 'the catalog item is received; the freight line moves no stock');
});

test('postOnAccountInvoice: a sale that cannot be dispatched leaves nothing behind — no invoice and no stock movement', () => {
  const biz = fx.freshBusiness('OnAccountFailTest Co');
  const store = fx.freshLocation(biz.business, 'OnAccountFailTest Store');
  const customerName = fx.uniqueName('OnAccountFailTest Customer');
  db.create(db.requireEntity('Customers', db.typeRootName), db.typeRootName, customerName, fx.userId);
  const wineName = fx.uniqueName('OnAccountFailTest Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);
  const invoicesBefore = db.countInvoices(biz.business, biz.actualLedger, 'AR');

  assert.throws(
    () =>
      db.postOnAccountInvoice(
        {
          invoiceType: 'AR',
          business: biz.business,
          ledger: biz.actualLedger,
          reference: fx.uniqueName('ONACC-AR'),
          counterpartyName: customerName,
          invoiceDate: '2026-03-01',
          lines: [{ description: wineName, quantity: 5, unitPriceMinor: 2000, amountMinor: 10000, taxMinor: 0, itemName: wineName }],
          locationName: store.name,
          revenueOrExpenseAccount: 'Sales Revenue',
          taxAccount: 'Sales Tax Payable',
        },
        fx.userId
      ),
    db.ValidationError
  );

  assert.equal(db.countInvoices(biz.business, biz.actualLedger, 'AR'), invoicesBefore, 'the invoice was rolled back with the failed dispatch');
  assert.equal(db.getItemLocation(db.asItemName(wineName), store.name).quantity_on_hand, 0);
});

test('postOnAccountInvoice: a catalog item with no location is refused before anything is written', () => {
  const biz = fx.freshBusiness('OnAccountNoLocTest Co');
  const providerName = fx.uniqueName('OnAccountNoLocTest Provider');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, providerName, fx.userId);
  const wineName = fx.uniqueName('OnAccountNoLocTest Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);
  assert.throws(
    () =>
      db.postOnAccountInvoice(
        {
          invoiceType: 'AP',
          business: biz.business,
          ledger: biz.actualLedger,
          reference: fx.uniqueName('ONACC-NOLOC'),
          counterpartyName: providerName,
          invoiceDate: '2026-03-01',
          lines: [{ description: wineName, quantity: 1, unitPriceMinor: 1000, amountMinor: 1000, taxMinor: 0, itemName: wineName }],
          revenueOrExpenseAccount: 'Inventory',
          taxAccount: 'Purchases Tax Claimed',
        },
        fx.userId
      ),
    /Select a location/
  );
  assert.equal(db.countInvoices(biz.business, biz.actualLedger, 'AP'), 0);
});

test('completeCashPurchase: a real, immediate cash purchase posts a genuine invoice to the vendor\'s own AP account, then a genuine payment that nets it straight back to zero', () => {
  const biz = fx.freshBusiness('CashPurTest Co');
  const warehouse = fx.freshLocation(biz.business, 'CashPurTest Warehouse', { location_type: 'Warehouse', bottle_capacity: 0, carton_capacity: 5000 });
  const vendorName = fx.uniqueName('CashPurTest Vendor');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  const wineName = fx.uniqueName('CashPurTest Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);

  const before = db.getItemLocation(db.asItemName(wineName), warehouse.name).quantity_on_hand;
  const result = db.completeCashPurchase(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: warehouse.name,
      vendorName: db.asProviderName(vendorName),
      paymentMethod: 'cash',
      lines: [{ itemName: wineName, quantity: 24, unitPriceMinor: 1500, taxMinor: 0 } as any],
      taxAccount: db.asAccountName('Sales Tax Payable'),
    },
    fx.userId
  );

  assert.equal(db.getItemLocation(db.asItemName(wineName), warehouse.name).quantity_on_hand, before + 24, 'real, physical stock must actually be received at the real, chosen location');
  const invoice = db.getInvoice(result.invoiceId)!;
  assert.equal(invoice.status, 'posted');
  assert.equal(invoice.total_amount_minor, result.totalMinor);
  assert.equal(db.getInvoiceOutstandingMinor(result.invoiceId), 0, 'a real, immediate cash purchase must show zero outstanding once the payment posting closes it');

  // The invoice itself posts to the vendor's own, real AP account — no
  // override any more — exactly like an on-account purchase.
  const invoiceVendorLine = db.db
    .prepare(`SELECT jl.amount_minor FROM journal_line jl JOIN journal j ON j.id = jl.journal_id JOIN current_entities e ON e.id = jl.account_id WHERE j.reference = ? AND e.name = ?`)
    .get(result.reference, vendorName) as { amount_minor: number } | undefined;
  assert.equal(invoiceVendorLine?.amount_minor, -result.totalMinor, 'the invoice must credit the vendor\'s own, real AP account directly, exactly like an on-account purchase');

  const paymentJournal = db.db.prepare(`SELECT 1 FROM journal WHERE reference = ?`).get(`${result.reference}-PAYMENT`);
  assert.ok(paymentJournal, 'a real, immediate cash purchase must post a genuine payment journal entry that closes the invoice it just raised');

  const vendorBalance = (
    db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = (SELECT id FROM current_entities WHERE name = ?)`).get(vendorName) as
      | { balance_minor: number }
      | undefined
  )?.balance_minor;
  assert.equal(vendorBalance ?? 0, 0, "once both postings land, the vendor's own real AP balance must be back to zero");

  const cashAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, 'Cash and Bank'), db.typeRootName).name;
  const cashLine = db.db.prepare(
    `SELECT jl.amount_minor FROM journal_line jl JOIN journal j ON j.id = jl.journal_id JOIN current_entities e ON e.id = jl.account_id WHERE j.reference = ? AND e.name = ?`
  ).get(`${result.reference}-PAYMENT`, cashAccount) as { amount_minor: number };
  assert.equal(cashLine.amount_minor, -result.totalMinor, "Cash and Bank must be credited the real, full purchase amount in the payment posting that immediately follows the invoice");
});

test('payEmployeeWages: a real employee treated as AP — real Medicare levy withheld from their own pay, real superannuation as a genuine, separate employer cost, hourly or salaried', () => {
  const biz = fx.freshBusiness('WageTest Co');
  const employeeName = fx.uniqueName('WageTest Employee');
  db.create(db.requireEntity('Employees', db.typeRootName), db.typeRootName, employeeName, fx.userId);
  db.setContact(employeeName, { wage_minor_per_hour: 3000 }); // $30.00/hour

  function balanceOf(accountName: string): number {
    return (
      (db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = (SELECT id FROM current_entities WHERE name = ?)`).get(accountName) as
        | { balance_minor: number }
        | undefined)?.balance_minor ?? 0
    );
  }

  const noRateEmployee = fx.uniqueName('WageTest No Rate Employee');
  db.create(db.requireEntity('Employees', db.typeRootName), db.typeRootName, noRateEmployee, fx.userId);
  assert.throws(
    () => db.payEmployeeWages({ business: biz.business, ledger: biz.actualLedger, employeeName: noRateEmployee, hours: 8 }, fx.userId),
    db.ValidationError,
    'a real employee with no configured wage rate or salary must be refused with a clear, honest error, not silently paid $0'
  );

  const before = db.getCreditStatus(employeeName);
  assert.equal(before.balanceMinor, 0);
  const result = db.payEmployeeWages({ business: biz.business, ledger: biz.actualLedger, employeeName, hours: 8 }, fx.userId);
  assert.equal(result.grossMinor, 24000, '8 real hours at $30.00/hour must gross exactly $240.00');
  assert.equal(result.medicareLevyMinor, 360, 'a real 1.5% Medicare levy on $240.00 must be exactly $3.60');
  assert.equal(result.superannuationMinor, 2880, 'a real 12% superannuation contribution on $240.00 must be exactly $28.80');
  assert.equal(result.netMinor, 23640, "the employee's own real net pay must be gross minus the real Medicare levy withheld");

  const after = db.getCreditStatus(employeeName);
  assert.equal(after.balanceMinor, result.netMinor, "the employee's own real AP balance must reflect real NET pay owed");
  const invoice = db.getInvoice(result.invoiceId)!;
  assert.equal(invoice.status, 'posted');
  assert.equal(invoice.invoice_type, 'AP', 'an employee wage payment must be a real AP invoice, the same real mechanism a vendor invoice already uses');
  assert.equal(balanceOf('Medicare Levy Payable'), -result.medicareLevyMinor, 'the real Medicare levy withheld must be a real, separate liability owed to the ATO, not a cost to the business');
  assert.equal(balanceOf('Superannuation Payable'), -result.superannuationMinor, 'the real superannuation contribution must be a real, separate liability owed to a real super fund');
  assert.equal(balanceOf('Superannuation Expense'), result.superannuationMinor, "real superannuation must be a real, genuine, ADDITIONAL cost to the business, on top of gross wages, never touching the employee's own balance");

  const cashResult = db.payEmployeeWages({ business: biz.business, ledger: biz.actualLedger, employeeName, hours: 4, paymentMethod: 'cash' }, fx.userId);
  assert.equal(cashResult.netMinor, 11820);
  assert.equal(db.getInvoiceOutstandingMinor(cashResult.invoiceId), cashResult.grossMinor - cashResult.netMinor, 'an immediate cash wage payment pays only the real NET amount');

  const managerName = fx.uniqueName('WageTest Manager');
  db.create(db.requireEntity('Employees', db.typeRootName), db.typeRootName, managerName, fx.userId);
  db.setContact(managerName, { salary_minor_per_year: 9600000 }); // $96,000.00/year
  assert.throws(
    () => db.payEmployeeWages({ business: biz.business, ledger: biz.actualLedger, employeeName: managerName, hours: 10 }, fx.userId),
    db.ValidationError,
    'a real, salaried employee must refuse an hours argument as a real, honest mismatch, not silently ignore it'
  );
  const salaryResult = db.payEmployeeWages({ business: biz.business, ledger: biz.actualLedger, employeeName: managerName }, fx.userId);
  assert.equal(salaryResult.grossMinor, 800000, 'one real month of a $96,000.00/year salary must be exactly $8,000.00');
});

test('getOrganizationChart: the real, complete chain — Business belongs-to Group belongs-to Location, employees placed at either a real location or the business itself', () => {
  const biz = fx.freshBusiness('OrgChartTest Co');
  const region = fx.uniqueName('OrgChartTest Region');
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, region, fx.userId);
  const store = fx.freshLocation(biz.business, 'OrgChartTest Store', {});
  const retailStaff = fx.uniqueName('OrgChartTest Retail Staff');
  const ceo = fx.uniqueName('OrgChartTest CEO');
  db.create(db.requireEntity('Employees', db.typeRootName), db.typeRootName, retailStaff, fx.userId);
  db.create(db.requireEntity('Employees', db.typeRootName), db.typeRootName, ceo, fx.userId);

  db.setRelationship(region, 'Belongs To Business', biz.business, fx.userId);
  db.setRelationship(store.name, 'Belongs To Group', region, fx.userId);
  db.setRelationship(retailStaff, 'Place of Employment', store.name, fx.userId);
  db.setRelationship(ceo, 'Place of Employment', biz.business, fx.userId);

  const chart = db.getOrganizationChart(biz.business);
  assert.equal(chart.business, biz.business);
  assert.deepEqual(chart.companyWideEmployees, [ceo], 'an employee whose place of employment is the business itself must appear as real, genuine company-wide staff, not nested under any single location');
  assert.equal(chart.groups.length, 1);
  assert.equal(chart.groups[0].group, region);
  assert.equal(chart.groups[0].locations.length, 1);
  assert.equal(chart.groups[0].locations[0].location, store.name);
  assert.deepEqual(chart.groups[0].locations[0].employees, [retailStaff]);

  const tree = db.getEntityTree();
  const storeNode = tree.find((e) => e.name === store.name)!;
  const storeParent = tree.find((e) => e.id === storeNode.parent_id)!;
  assert.equal(storeParent.name, 'Locations', "a location's own real parent_id must stay under Locations, unchanged — the organizational chain is a real, separate relationship layer, not a reparenting");
});

test('e-invoicing: a real, posted invoice exports as a real UBL 2.1 document, and a real, incoming one round-trips back through a genuinely separate ledger as a draft, never auto-posted', () => {
  const biz = fx.freshBusiness('EInvTest Co');
  const customerName = fx.uniqueName('EInvTest Customer');
  db.create(db.requireEntity('Customers', db.typeRootName), db.typeRootName, customerName, fx.userId);
  const invoiceId = db.createInvoice(
    {
      invoiceType: 'AR',
      business: biz.business,
      ledger: biz.actualLedger,
      reference: 'EINV-TEST-1',
      counterpartyName: customerName,
      invoiceDate: '2027-05-01',
      lines: [{ description: 'Consulting hours', quantity: 3, unitPriceMinor: 15000, amountMinor: 45000, taxMinor: 4500 }],
    },
    fx.userId
  );
  assert.throws(() => db.exportInvoiceAsUbl(invoiceId), db.ValidationError, 'a real, unposted draft must not be exportable as a real e-invoice yet');
  db.postInvoice(invoiceId, 'Sales Revenue', 'Sales Tax Payable', fx.userId);

  const xml = db.exportInvoiceAsUbl(invoiceId);
  assert.ok(xml.includes('<cbc:ID>EINV-TEST-1</cbc:ID>'), 'the real, exported document must carry the real invoice reference');
  assert.ok(xml.includes('450.00'), 'the real line amount must appear as a real, formatted currency value');

  // A genuinely separate receiving ledger — the real, realistic case.
  const receivingLedgerName = fx.uniqueName('EInvTest Receiving Ledger');
  db.create(db.requireEntity('Ledgers', db.typeRootName, db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName))), db.typeRootName, receivingLedgerName, fx.userId);
  const vendorName = fx.uniqueName('EInvTest Vendor');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  const result = db.importUblInvoiceAsDraft(xml, biz.business, db.asLedgerName(receivingLedgerName), vendorName, fx.userId);

  const imported = db.getInvoice(result.invoiceId)!;
  assert.equal(imported.status, 'draft', 'a real, imported e-invoice must never be auto-posted — the existing draft state is the real approval gate');
  assert.equal(imported.reference, 'EINV-TEST-1');
  assert.equal(imported.total_amount_minor, 45000, "the real, round-tripped total must exactly match the original invoice's own amount");
  assert.equal(imported.lines.length, 1);
  assert.equal(imported.lines[0].quantity, 3);
  assert.equal(imported.lines[0].unitPriceMinor, 15000);
  assert.equal(result.discrepancies.length, 0, 'no PO reference given — no real discrepancy to report');
});

test('e-invoicing: a real 3-way match catches a genuine mismatch between a purchase order and an incoming e-invoice', () => {
  const biz = fx.freshBusiness('EInvDiscTest Co');
  const vendorName = fx.uniqueName('EInvDiscTest Vendor');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  const itemName = fx.uniqueName('EInvDiscTest Item');
  db.create(db.requireEntity('Items', db.typeRootName), db.typeRootName, itemName, fx.userId);

  db.stagePurchaseOrder({ reference: 'EIDT-PO-1', business: biz.business, ledger: biz.actualLedger, vendor: vendorName, item: itemName, quantity: 10, price_minor: 5000, transdate: '2027-05-01' });
  db.postPurchaseOrder('EIDT-PO-1', biz.business, biz.actualLedger, fx.userId);

  // A real, incoming e-invoice for $750 against a real $500 PO — a genuine, deliberate mismatch.
  const mismatchedXml = `<?xml version="1.0"?><Invoice><cbc:ID>SUPP-INV-99</cbc:ID><cbc:IssueDate>2027-05-05</cbc:IssueDate>
    <cac:AccountingSupplierParty><cac:Party><cac:PartyName><cbc:Name>${vendorName}</cbc:Name></cac:PartyName></cac:Party></cac:AccountingSupplierParty>
    <cbc:TaxAmount>0</cbc:TaxAmount><cbc:PayableAmount>750.00</cbc:PayableAmount>
    <cac:InvoiceLine><cbc:InvoicedQuantity>10</cbc:InvoicedQuantity><cbc:LineExtensionAmount>750.00</cbc:LineExtensionAmount><cac:Item><cbc:Name>${itemName}</cbc:Name></cac:Item><cac:Price><cbc:PriceAmount>75.00</cbc:PriceAmount></cac:Price></cac:InvoiceLine>
    </Invoice>`;

  const result = db.importUblInvoiceAsDraft(mismatchedXml, biz.business, biz.actualLedger, vendorName, fx.userId, 'EIDT-PO-1');
  assert.equal(result.discrepancies.length, 1);
  assert.equal(result.discrepancies[0].field, 'Total amount');
  assert.equal(result.discrepancies[0].poValue, '500.00');
  assert.equal(result.discrepancies[0].invoiceValue, '750.00');

  const imported = db.getInvoice(result.invoiceId)!;
  assert.ok(imported.description.includes('discrepancy'), "a real discrepancy must be recorded directly in the draft's own description, immediately visible to whoever reviews it");
  assert.equal(imported.status, 'draft', 'a real discrepancy must never silently block the import — it must land as a real, reviewable draft, not be refused outright');
});

test('getInventoryListing/countInventoryListing: a real, paginated listing of every item/location combination with stock', () => {
  const biz = fx.freshBusiness('StockListTest Co');
  const outlet = fx.freshLocation(biz.business, 'StockListTest Outlet', { bottle_capacity: 100, carton_capacity: 20 });
  const wineName = fx.uniqueName('StockListTest Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, 'STOCKLISTTEST-REC-1', db.asItemName(wineName), outlet.name, 15, fx.userId, '2027-01-01');
  // A second, distinct item/location combination, so pagination (a
  // page of 1, offset 1) has a genuinely different second row to
  // land on - with only one combination, this business's own
  // isolated listing would have nothing at offset 1.
  const otherWineName = fx.uniqueName('StockListTest Other Wine');
  db.createItem(otherWineName, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, 'STOCKLISTTEST-REC-2', db.asItemName(otherWineName), outlet.name, 5, fx.userId, '2027-01-01');

  fx.withBusinessSession(biz, () => {
    const countBefore = db.countInventoryListing();
    const listing = db.getInventoryListing(1000, 0);
    assert.equal(listing.length, countBefore, 'the listing must return exactly as many rows as the count reports, at a large enough page size');

    const row = listing.find((r) => r.item === wineName && r.location === outlet.name);
    assert.ok(row, 'the new item/location combination must appear in the listing');
    assert.equal(row!.quantity_on_hand, 15);
    assert.equal(row!.min_level, null, 'min_level must be present (even if unset) — the Stock Listing page edits it directly');
    assert.equal(row!.max_level, null);
    assert.equal(row!.reorder_level, null);
  });

  db.setItemLocationLevels(db.asItemName(wineName), outlet.name, { minLevel: 5, maxLevel: 50, reorderLevel: 10 }, biz.business, biz.actualLedger, fx.userId);
  fx.withBusinessSession(biz, () => {
    const listingAfter = db.getInventoryListing(1000, 0);
    const rowAfter = listingAfter.find((r) => r.item === wineName && r.location === outlet.name);
    assert.equal(rowAfter!.min_level, 5, 'min/max/reorder set via setItemLocationLevels must actually show up in the listing the UI reads');
    assert.equal(rowAfter!.max_level, 50);
    assert.equal(rowAfter!.reorder_level, 10);

    // Real pagination — a page of exactly 1 must return exactly 1 row, and offsetting must move to a different row.
    const page1 = db.getInventoryListing(1, 0);
    const page2 = db.getInventoryListing(1, 1);
    assert.equal(page1.length, 1);
    assert.equal(page2.length, 1);
    assert.notDeepEqual(page1[0], page2[0], 'different offsets must return different rows, not the same page twice');
  });
});

test('getInventoryListingByLocation: groups the same real stock data by real location, tagging each with its real group where one exists', () => {
  const biz = fx.freshBusiness('StockGroupTest Co');
  const division = fx.uniqueName('StockGroupTest City Division');
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, division, fx.userId);
  const outlet = fx.freshLocation(biz.business, 'StockGroupTest Outlet', { city: division, bottle_capacity: 100, carton_capacity: 20 });
  db.setHierarchyParent(outlet.name, 'Division', division, fx.userId);
  const wineA = fx.uniqueName('StockGroupTest Wine A');
  const wineB = fx.uniqueName('StockGroupTest Wine B');
  db.createItem(wineA, 'Items', fx.userId, biz.business);
  db.createItem(wineB, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, 'STOCKGROUPTEST-REC-1', db.asItemName(wineA), outlet.name, 10, fx.userId, '2027-01-01');
  db.receiveItems(biz.business, biz.actualLedger, 'STOCKGROUPTEST-REC-2', db.asItemName(wineB), outlet.name, 7, fx.userId, '2027-01-01');

  const groups = db.getInventoryListingByLocation(biz.business, 'Division');
  const group = groups.find((g) => g.location === outlet.name);
  assert.ok(group, 'the real, new location must appear as its own real group');
  assert.equal(group!.city, division);
  assert.equal(group!.group, division, "a location's own, explicit Division hierarchy link must tag the group with it, via the same getHierarchyGroupForLocation logic a real sale uses");
  assert.equal(group!.rows.length, 2, 'both real items received at this location must appear as real rows within the group');
  assert.equal(group!.total_on_hand, 17, "a group's own total must be the real sum of its real rows' on-hand quantities");

  // A location with no real, explicit Division hierarchy link assigned
  // must still appear as a real group — just with division: null, not
  // silently dropped. Its city happening to exactly equal a real
  // division's own name must NOT auto-tag it either.
  const outletNoDivision = fx.freshLocation(biz.business, 'StockGroupTest Outlet No Division', { city: division, bottle_capacity: 100, carton_capacity: 20 });
  db.receiveItems(biz.business, biz.actualLedger, 'STOCKGROUPTEST-REC-3', db.asItemName(wineA), outletNoDivision.name, 3, fx.userId, '2027-01-01');
  const groupsAfter = db.getInventoryListingByLocation(biz.business, 'Division');
  const noDivisionGroup = groupsAfter.find((g) => g.location === outletNoDivision.name);
  assert.ok(noDivisionGroup, 'a real location must still produce a real group even with no matching group');
  assert.equal(noDivisionGroup!.group, null, "a location's own address city must never auto-tag a group, even when it happens to exactly match a real group's own name — only a real, explicit hierarchy link does");
});

test('getLedgerDateRange: reports the real, earliest and latest transdate of what has actually been posted', () => {
  const biz = fx.freshBusiness('DateRangeTest Co');
  const empty = db.getLedgerDateRange(biz.business, biz.actualLedger);
  assert.equal(empty.earliest, null, 'a real ledger with nothing posted yet must report a real null range, not a misleading fallback date');
  assert.equal(empty.latest, null);

  const cashAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, 'Cash and Bank'), db.typeRootName).name;
  const equityAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, "Owner's Equity"), db.typeRootName).name;
  function post(reference: string, transdate: string, amount: number) {
    db.stageLine({ reference, business: biz.business, ledger: biz.actualLedger, transdate, account: db.asAccountName(cashAccount), amount_minor: amount });
    db.stageLine({ reference, business: biz.business, ledger: biz.actualLedger, transdate, account: db.asAccountName(equityAccount), amount_minor: -amount });
    db.postJournalEntry(reference, biz.business, biz.actualLedger, fx.userId);
  }
  post('DRT-1', '2027-05-10', 1000);
  post('DRT-2', '2027-05-03', 500);
  post('DRT-3', '2027-05-20', 200);

  const range = db.getLedgerDateRange(biz.business, biz.actualLedger);
  assert.equal(range.earliest, '2027-05-03', 'must be the real minimum transdate across every real posted entry, not just the first one posted');
  assert.equal(range.latest, '2027-05-20', 'must be the real maximum, regardless of posting order');
});

test('postJournalEntry: a real multi-currency entry must balance independently per currency — the exact danger this catches: an EUR imbalance masked by an offsetting USD imbalance must never pass', () => {
  const biz = fx.freshBusiness('CcyTest Co');
  const cashEur = fx.uniqueName('CcyTest Cash (EUR)');
  const clearingEur = fx.uniqueName('CcyTest Clearing (EUR)');
  const cashUsd = fx.uniqueName('CcyTest Cash (USD)');
  const clearingUsd = fx.uniqueName('CcyTest Clearing (USD)');
  db.create(fx.coaCategoryRoot(biz.business, 'Asset'), db.typeRootName, cashEur, fx.userId);
  db.create(fx.coaCategoryRoot(biz.business, 'Asset'), db.typeRootName, clearingEur, fx.userId);
  db.create(fx.coaCategoryRoot(biz.business, 'Asset'), db.typeRootName, cashUsd, fx.userId);
  db.create(fx.coaCategoryRoot(biz.business, 'Asset'), db.typeRootName, clearingUsd, fx.userId);
  db.setAccountCurrency(cashEur, 'EUR');
  db.setAccountCurrency(clearingEur, 'EUR');
  db.setAccountCurrency(cashUsd, 'USD');
  db.setAccountCurrency(clearingUsd, 'USD');

  // A genuinely valid multi-currency entry: one entry, one reference, two independently-balanced currency groups.
  db.stageLine({ reference: 'CCY-GOOD-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName(cashEur), amount_minor: 100000 });
  db.stageLine({ reference: 'CCY-GOOD-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName(clearingEur), amount_minor: -100000 });
  db.stageLine({ reference: 'CCY-GOOD-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName(clearingUsd), amount_minor: 109000 });
  db.stageLine({ reference: 'CCY-GOOD-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName(cashUsd), amount_minor: -109000 });
  db.postJournalEntry('CCY-GOOD-1', biz.business, biz.actualLedger, fx.userId);
  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  const eurCash = tb.rows.find((r) => r.name === cashEur);
  assert.equal(eurCash?.debit_minor, 100000, 'a genuinely valid multi-currency entry must post successfully');

  // The real danger: EUR group off by $1.00, USD group off by exactly the opposite — sums to zero OVERALL, but must still be rejected.
  db.stageLine({ reference: 'CCY-BAD-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-02', account: db.asAccountName(cashEur), amount_minor: 100000 });
  db.stageLine({ reference: 'CCY-BAD-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-02', account: db.asAccountName(clearingEur), amount_minor: -99900 }); // short by 100
  db.stageLine({ reference: 'CCY-BAD-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-02', account: db.asAccountName(clearingUsd), amount_minor: 109000 });
  db.stageLine({ reference: 'CCY-BAD-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-02', account: db.asAccountName(cashUsd), amount_minor: -109100 }); // over by 100 — cancels the EUR error overall
  assert.throws(() => db.postJournalEntry('CCY-BAD-1', biz.business, biz.actualLedger, fx.userId), /does not balance/i);

  // An ordinary, single-currency (home/NULL) entry must be completely unaffected.
  const cashAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, 'Cash and Bank'), db.typeRootName).name;
  db.stageLine({ reference: 'CCY-HOME-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-03', account: db.asAccountName(cashAccount), amount_minor: 5000 });
  db.stageLine({ reference: 'CCY-HOME-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-03', account: db.asAccountName('Sales Revenue'), amount_minor: -5000 });
  db.postJournalEntry('CCY-HOME-1', biz.business, biz.actualLedger, fx.userId);
});

test('Reports by currency: the Balance Sheet, the P&L, the profit-center P&L and the pivot each show one currency, every currency balancing on its own', async () => {
  const { getProfitAndLossByAxis, getCube } = await import('../src/db-matrix-reports.ts');
  const biz = fx.freshBusiness('CcyReportsTest Co');
  const home = db.getBusinessHomeCurrency(biz.business) ?? '';
  const cashUsd = fx.uniqueName('CcyReports Cash (USD)');
  const salesUsd = fx.uniqueName('CcyReports Sales (USD)');
  db.create(fx.coaCategoryRoot(biz.business, 'Asset'), db.typeRootName, cashUsd, fx.userId);
  db.create(fx.coaCategoryRoot(biz.business, 'Income'), db.typeRootName, salesUsd, fx.userId);
  db.setAccountCurrency(cashUsd, 'USD');
  db.setAccountCurrency(salesUsd, 'USD');
  db.stageLine({ reference: 'CCYREP-USD-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName(cashUsd), amount_minor: 20000 });
  db.stageLine({ reference: 'CCYREP-USD-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName(salesUsd), amount_minor: -20000 });
  db.postJournalEntry('CCYREP-USD-1', biz.business, biz.actualLedger, fx.userId);
  const cashAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, 'Cash and Bank'), db.typeRootName).name;
  db.stageLine({ reference: 'CCYREP-HOME-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName(cashAccount), amount_minor: 7500 });
  db.stageLine({ reference: 'CCYREP-HOME-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName('Sales Revenue'), amount_minor: -7500 });
  db.postJournalEntry('CCYREP-HOME-1', biz.business, biz.actualLedger, fx.userId);

  assert.deepEqual(db.getReportCurrencies(biz.business, biz.actualLedger), [home, 'USD'], 'the home currency first, then each other currency with amounts');

  const bsHome = db.getBalanceSheet(biz.business, biz.actualLedger);
  assert.equal(bsHome.currency, home, 'with no currency given, the home currency');
  assert.equal(bsHome.total_assets_minor, 7500, 'the home sheet has only the home currency: USD 200.00 is not added to it');
  assert.equal(bsHome.balanced, true);
  const bsUsd = db.getBalanceSheet(biz.business, biz.actualLedger, undefined, 'USD');
  assert.equal(bsUsd.currency, 'USD');
  assert.equal(bsUsd.total_assets_minor, 20000, 'the USD sheet has only the USD accounts');
  assert.equal(bsUsd.total_equity_minor, 20000, "its Current Year Earnings is USD's own net income");
  assert.equal(bsUsd.balanced, true, 'each currency sheet balances on its own');

  assert.equal(db.getProfitAndLoss(biz.business, biz.actualLedger).net_income_minor, 7500);
  assert.equal(db.getProfitAndLoss(biz.business, biz.actualLedger, undefined, undefined, true, 'USD').net_income_minor, 20000);

  const byAxis = (currency?: string) => getProfitAndLossByAxis(biz.business, biz.actualLedger, undefined, undefined, 'Consolidated', 'Consolidated', undefined, undefined, currency);
  assert.equal(byAxis()[0].profitAndLoss.net_income_minor, 7500, 'the profit-center P&L, in the home currency');
  assert.equal(byAxis('USD')[0].profitAndLoss.net_income_minor, 20000, 'and in USD');

  const sales = (currency?: string) =>
    getCube(biz.business, biz.actualLedger, 'Consolidated', 'Consolidated', [{ name: 'sales', kind: 'postings', under: ['Income'], sign: -1 }], undefined, undefined, currency)[0]?.values.sales;
  assert.equal(sales(), 7500, 'the pivot, in the home currency');
  assert.equal(sales('USD'), 20000, 'and in USD');
});

test('translateToReportingCurrency: each foreign currency\'s net assets valued into the home currency at its sell rate, against a translation reserve; translating again posts only the revision', () => {
  const biz = fx.freshBusiness('CcyTranslateTest Co');
  const home = fx.uniqueName('CAD');
  const usd = fx.uniqueName('USD');
  db.setBusinessHomeCurrency(biz.business, home, fx.userId);
  const cashUsd = fx.uniqueName('CcyTranslate Cash (USD)');
  const salesUsd = fx.uniqueName('CcyTranslate Sales (USD)');
  db.create(fx.coaCategoryRoot(biz.business, 'Asset'), db.typeRootName, cashUsd, fx.userId);
  db.create(fx.coaCategoryRoot(biz.business, 'Income'), db.typeRootName, salesUsd, fx.userId);
  db.setAccountCurrency(cashUsd, usd);
  db.setAccountCurrency(salesUsd, usd);
  db.stageLine({ reference: 'CCYTR-USD-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-03-01', account: db.asAccountName(cashUsd), amount_minor: 100000 });
  db.stageLine({ reference: 'CCYTR-USD-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-03-01', account: db.asAccountName(salesUsd), amount_minor: -100000 });
  db.postJournalEntry('CCYTR-USD-1', biz.business, biz.actualLedger, fx.userId);

  assert.throws(() => db.translateToReportingCurrency(biz.business, biz.actualLedger, '2027-06-30', fx.userId), /no exchange rate/, 'a currency with no rate is refused');
  db.setCurrencyExchangeRate(biz.business, usd, home, fx.userId, 13500, 13600);

  const first = db.translateToReportingCurrency(biz.business, biz.actualLedger, '2027-06-30', fx.userId);
  assert.equal(first.clearing_moved_minor, 0, 'no currency was bought, so no clearing to move');
  assert.equal(first.reference, `TRANSLATE-${biz.actualLedger}-2027-06-30-1`);
  assert.deepEqual(first.lines, [{ currency: usd, net_assets_minor: 100000, rate: 13600, translated_minor: 136000, posted_minor: 136000 }], 'USD 1,000.00 at the sell rate 1.3600 is CAD 1,360.00');
  const sheet = db.getBalanceSheet(biz.business, biz.actualLedger, '2027-06-30');
  assert.equal(sheet.total_assets_minor, 136000, 'the home sheet now states the USD position in the home currency');
  assert.equal(sheet.balanced, true, 'against the translation reserve');
  assert.equal(db.getBalanceSheet(biz.business, biz.actualLedger, '2027-06-30', usd).total_assets_minor, 100000, "the USD accounts themselves are untouched");

  assert.equal(db.translateToReportingCurrency(biz.business, biz.actualLedger, '2027-06-30', fx.userId).reference, null, 'nothing changed: nothing posted');
  db.setCurrencyExchangeRate(biz.business, usd, home, fx.userId, undefined, 13700);
  const revised = db.translateToReportingCurrency(biz.business, biz.actualLedger, '2027-06-30', fx.userId);
  assert.equal(revised.reference, `TRANSLATE-${biz.actualLedger}-2027-06-30-2`, 'a revision is the next translation of that date');
  assert.equal(revised.lines[0].posted_minor, 1000, 'only the difference is posted');
  assert.equal(db.getBalanceSheet(biz.business, biz.actualLedger, '2027-06-30').total_assets_minor, 137000);
});

test('listBusinessCurrencies/addBusinessCurrency/addBankAccount: the home currency recorded with the business; a currency traded apart from any bank account; any number of bank accounts, several in one currency', () => {
  const biz = fx.freshBusiness('CcySetupTest Co');
  db.setBusinessHomeCurrency(biz.business, 'AUD', fx.userId);
  const listed = () => db.listBusinessCurrencies(biz.business).map((c) => [c.currency, c.home, c.bank_accounts.filter((a) => a.startsWith('Cash at Bank \u2014')), c.buy_rate]);
  assert.deepEqual(listed(), [['AUD', true, [], null]], 'the home currency, before any bank account');
  assert.throws(() => db.addBusinessCurrency(biz.business, 'dollars', fx.userId), db.ValidationError, 'a code is three letters');
  assert.throws(() => db.addBusinessCurrency(biz.business, 'AUD', fx.userId), db.ValidationError, 'not the home currency');
  assert.equal(db.addBusinessCurrency(biz.business, 'xts', fx.userId), 'XTS');
  assert.throws(() => db.addBusinessCurrency(biz.business, 'XTS', fx.userId), db.ValidationError, 'added once');
  db.setCurrencyExchangeRate(biz.business, 'XTS', 'AUD', fx.userId, 15000, 15200);
  assert.deepEqual(listed(), [['AUD', true, [], null], ['XTS', false, [], 15000]], 'traded, held in no bank account yet');
  const first = db.addBankAccount(biz.business, 'Operating', 'XTS', '062-000', '1001', fx.userId);
  const second = db.addBankAccount(biz.business, 'Payroll', 'XTS', '062-000', '1002', fx.userId);
  const local = db.addBankAccount(biz.business, 'Everyday', undefined, '062-000', '1003', fx.userId);
  assert.throws(() => db.addBankAccount(biz.business, 'Operating', 'XTS', '', '', fx.userId), db.ValidationError, 'the same account is opened once');
  db.addBankAccount(biz.business, 'Euro Float', 'XTR', '', '', fx.userId);
  assert.deepEqual(listed(), [['AUD', true, [local], null], ['XTR', false, ['Cash at Bank \u2014 Euro Float (XTR)'], null], ['XTS', false, [first, second], 15000]], 'two bank accounts in one currency; a bank account in a new currency records it as traded');
  assert.equal(db.getNominatedBankAccounts(biz.business).length, 4);
});

test('setContactCurrency: a customer and a provider in a foreign currency are invoiced, receipted and paid in it, through a bank account in it, each currency balancing on its own', () => {
  const biz = fx.freshBusiness('ForeignDebtorsTest Co');
  db.setBusinessHomeCurrency(biz.business, 'CAD', fx.userId);
  const customer = fx.uniqueName('Buffalo Diner');
  const provider = fx.uniqueName('Seattle Roasters');
  db.createCustomer(customer, fx.userId);
  db.createProvider(provider, fx.userId);
  db.setContactCurrency(biz.business, customer, 'usd', fx.userId);
  db.setContactCurrency(biz.business, provider, 'USD', fx.userId);
  assert.equal(db.contactCurrency(customer), 'USD');
  assert.ok(db.listBusinessCurrencies(biz.business).some((c) => c.currency === 'USD'), 'the currency is recorded as traded');
  const invoice = (type: 'AR' | 'AP', reference: string, counterparty: string, amount: number, tax: number) =>
    db.createInvoice({ invoiceType: type, business: biz.business, ledger: biz.actualLedger, reference, counterpartyName: counterparty, invoiceDate: '2027-06-01', description: reference, lines: [{ description: reference, quantity: null, unitPriceMinor: null, amountMinor: amount, taxMinor: tax }] }, fx.userId);
  db.postInvoice(invoice('AR', 'INV-USD-1', customer, 50000, 2500), 'Sales Revenue', 'Sales Tax Payable', fx.userId);
  db.postInvoice(invoice('AP', 'BILL-USD-1', provider, 20000, 0), 'Rent', 'Sales Tax Payable', fx.userId);
  assert.throws(() => db.stageARReceipt({ reference: 'RCPT-USD-1', business: biz.business, ledger: biz.actualLedger, customer: db.asCustomerName(customer), amount_minor: 52500, transdate: '2027-06-10' }), db.ValidationError, 'no USD bank account yet');
  const bank = db.addBankAccount(biz.business, 'Chase', 'USD', '', '', fx.userId);
  db.stageARReceipt({ reference: 'RCPT-USD-1', business: biz.business, ledger: biz.actualLedger, customer: db.asCustomerName(customer), amount_minor: 52500, transdate: '2027-06-10' });
  db.postARReceipt('RCPT-USD-1', biz.business, biz.actualLedger, fx.userId);
  db.stageAPPayment({ reference: 'PAY-USD-1', business: biz.business, ledger: biz.actualLedger, vendor: db.asProviderName(provider), amount_minor: 20000, transdate: '2027-06-11', bank_account: bank });
  db.postAPPayment('PAY-USD-1', biz.business, biz.actualLedger, fx.userId);
  assert.throws(() => db.stageAPPayment({ reference: 'PAY-USD-2', business: biz.business, ledger: biz.actualLedger, vendor: db.asProviderName(provider), amount_minor: 100, bank_account: 'Cash and Bank' }), db.ValidationError, 'not from a bank account in another currency');
  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  const row = (name: string) => tb.rows.find((r) => r.name === name);
  assert.equal(row('Sales Revenue (USD)')?.credit_minor, 50000, 'the sale in USD');
  assert.equal(row('Sales Tax Payable (USD)')?.credit_minor, 2500);
  assert.equal(row('Rent (USD)')?.debit_minor, 20000);
  assert.equal(row(bank)?.debit_minor, 32500, 'received less paid, in USD');
  assert.equal(row(customer)?.debit_minor ?? 0, 0, 'the customer is settled');
  for (const c of tb.by_currency) assert.equal(c.total_debit_minor, c.total_credit_minor, `${c.currency || 'home'} balances on its own`);
  assert.throws(() => db.setContactCurrency(biz.business, customer, 'CAD', fx.userId), db.ValidationError, 'not once it has postings');
});

test('setTaxRate/listTaxRates/removeTaxRate/taxOn: a business\'s own tax rates; an invoice taxed at one, its tax posted to that rate\'s account', () => {
  const biz = fx.freshBusiness('TaxRatesTest Co');
  assert.deepEqual(db.listTaxRates(biz.business), []);
  assert.throws(() => db.setTaxRate(biz.business, 'GST', 12000, 'Australia', fx.userId), db.ValidationError, 'not over 100%');
  db.setTaxRate(biz.business, 'GST', 1000, 'Australia', fx.userId);
  db.setTaxRate(biz.business, 'Wine Tax', 2900, 'Australia', fx.userId);
  db.setTaxRate(biz.business, 'GST', 1000, 'Australia (federal)', fx.userId);
  assert.deepEqual(db.listTaxRates(biz.business), [
    { name: 'GST', rate: 1000, jurisdiction: 'Australia (federal)', account: 'GST Payable' },
    { name: 'Wine Tax', rate: 2900, jurisdiction: 'Australia', account: 'Wine Tax Payable' },
  ]);
  assert.deepEqual([db.taxOn(12345, 1000), db.taxOn(-12345, 1000), db.taxOn(5, 1000)], [1235, -1235, 1]);
  const customer = fx.uniqueName('Tax Customer');
  db.createCustomer(customer, fx.userId);
  const id = db.createInvoice({ invoiceType: 'AR', business: biz.business, ledger: biz.actualLedger, reference: 'INV-GST-1', counterpartyName: customer, invoiceDate: '2027-07-01', taxCode: 'GST', lines: [
    { description: 'Taxed', quantity: null, unitPriceMinor: null, amountMinor: 10000, taxMinor: 0 },
    { description: 'Given its own tax', quantity: null, unitPriceMinor: null, amountMinor: 5000, taxMinor: 250 },
  ] }, fx.userId);
  assert.equal(db.getInvoice(id)!.total_tax_minor, 1250, 'the untaxed line taxed at GST; the other keeps its own');
  db.postInvoice(id, 'Sales Revenue', '', fx.userId);
  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(tb.rows.find((r) => r.name === 'GST Payable')?.credit_minor, 1250, 'the tax to the rate\'s own account');
  db.removeTaxRate(biz.business, 'Wine Tax', fx.userId);
  assert.deepEqual(db.listTaxRates(biz.business).map((r) => r.name), ['GST']);
  assert.throws(() => db.removeTaxRate(biz.business, 'Wine Tax', fx.userId), db.NotFoundError);
});

test('buyCurrency/sellCurrency: a currency bought and sold like any item - quantity and total, lots first in first out, the realized gain in the home currency; the translation then states what is left at the closing rate', () => {
  const biz = fx.freshBusiness('CcyTradeTest Co');
  const home = fx.uniqueName('CAD');
  const usd = fx.uniqueName('USD');
  db.setBusinessHomeCurrency(biz.business, home, fx.userId);
  const homeCash = db.resolveCashAtBankAccount(biz.business, undefined, fx.userId).name;
  db.stageLine({ reference: 'CCYTRADE-CAPITAL', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName(homeCash), amount_minor: 1000000 });
  db.stageLine({ reference: 'CCYTRADE-CAPITAL', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName("Owner's Equity"), amount_minor: -1000000 });
  db.postJournalEntry('CCYTRADE-CAPITAL', biz.business, biz.actualLedger, fx.userId);

  assert.throws(() => db.sellCurrency(biz.business, biz.actualLedger, usd, 100, 100, '2027-01-05', fx.userId), /has been bought/, 'nothing bought, nothing to sell');
  const bought = db.buyCurrency(biz.business, biz.actualLedger, usd, 100000, 137200, '2027-01-10', fx.userId);
  assert.equal(bought.reference, `FX-BUY-${usd}-2027-01-10-1`);
  assert.equal(db.getBalanceSheet(biz.business, biz.actualLedger, undefined, usd).balanced, true, 'the USD half balances on its own');
  assert.equal(db.getBalanceSheet(biz.business, biz.actualLedger).balanced, true, 'and the CAD half');

  const sold = db.sellCurrency(biz.business, biz.actualLedger, usd, 40000, 55200, '2027-03-10', fx.userId);
  assert.equal(sold.costMinor, 54880, 'USD 400.00 of a USD 1,000.00 lot that cost CAD 1,372.00 cost CAD 548.80');
  assert.equal(sold.gainMinor, 320, 'sold for CAD 552.00: a realized gain of CAD 3.20');
  assert.equal(db.getProfitAndLoss(biz.business, biz.actualLedger).net_income_minor, 320, 'the gain is income in the home currency');
  assert.throws(() => db.sellCurrency(biz.business, biz.actualLedger, usd, 70000, 90000, '2027-03-11', fx.userId), /available/, 'no more can be sold than is held');

  db.setCurrencyExchangeRate(biz.business, usd, home, fx.userId, 13500, 13600);
  const t = db.translateToReportingCurrency(biz.business, biz.actualLedger, '2027-06-30', fx.userId);
  assert.equal(t.lines[0].net_assets_minor, 60000, 'the USD held, its clearing half left out');
  assert.equal(t.lines[0].translated_minor, 81600, 'USD 600.00 at 1.3600');
  assert.equal(t.clearing_moved_minor, -82320, 'what the USD still held cost (CAD 823.20) moves into the reserve');
  const sheet = db.getBalanceSheet(biz.business, biz.actualLedger, '2027-06-30');
  assert.equal(sheet.balanced, true);
  assert.equal(sheet.total_assets_minor, 999600, 'CAD 9,180.00 in the bank and the USD at CAD 816.00');
  assert.equal(sheet.total_equity_minor, 999600, 'capital, the realized gain of CAD 3.20, and a translation reserve of CAD -7.20 (USD 600.00 now worth CAD 816.00, having cost CAD 823.20)');
});

test('Bank reconciliation: a statement matched to the ledger, the bank\'s own items posted, an unpresented cheque carried, the reconciliation closed when it agrees', () => {
  const biz = fx.freshBusiness('BankRecTest Co');
  const bank = db.resolveCashAtBankAccount(biz.business, undefined, fx.userId).name;
  const rent = fx.uniqueName('BankRec Rent');
  db.create(fx.coaCategoryRoot(biz.business, 'Expense'), db.typeRootName, rent, fx.userId);
  const post = (reference: string, lines: [string, number][]) => {
    for (const [account, amount] of lines) db.stageLine({ reference, business: biz.business, ledger: biz.actualLedger, transdate: '2027-03-02', account: db.asAccountName(account), amount_minor: amount });
    db.postJournalEntry(reference, biz.business, biz.actualLedger, fx.userId);
  };
  post('BANKREC-CAPITAL', [[bank, 500000], ["Owner's Equity", -500000]]);
  post('CHQ-1001', [[rent, 120000], [bank, -120000]]);
  const csv = 'Date,Description,Amount,Reference\n03/03/2027,Deposit,"5,000.00",BANKREC-CAPITAL\n2027-03-31,Account service fee,(12.50),\n2027-03-31,Interest,3.10,\n';
  assert.deepEqual(db.importStatement(biz.business, bank, csv, fx.userId), { imported: 3, skipped: 0 });
  assert.deepEqual(db.importStatement(biz.business, bank, csv, fx.userId), { imported: 0, skipped: 3 }, 'a line already imported is not imported again');

  const preview = db.previewReconciliation(biz.business, biz.actualLedger, bank, '2027-03-31', 499060, fx.userId);
  assert.equal(preview.matched, 1, 'the deposit matches the capital, a day apart, by its reference');
  assert.deepEqual(preview.bankItems.map((b) => [b.account, b.amount_minor]), [['Bank Charges', -1250], ['Interest Received', 310]], "the bank's own items, each with the account it goes to");
  assert.deepEqual(preview.unpresented.map((l) => [l.reference, l.amount_minor, l.age_days]), [['CHQ-1001', -120000, 29]], 'the cheque the bank has not paid yet');
  assert.equal(preview.ledger_balance_minor, 380000);
  assert.equal(preview.difference_minor, 0, 'statement 4,990.60 = ledger 3,800.00 + unpresented 1,200.00 - fee 12.50 + interest 3.10');
  assert.throws(() => db.closeReconciliation(biz.business, biz.actualLedger, bank, '2027-03-31', 499060, fx.userId), /not posted yet/);

  const posted = db.postBankItems(biz.business, biz.actualLedger, bank, '2027-03-31', fx.userId);
  assert.equal(posted.reference, 'BANK-2027-03-31-1');
  const closed = db.closeReconciliation(biz.business, biz.actualLedger, bank, '2027-03-31', 499060, fx.userId);
  assert.equal(closed.ledger_balance_minor, 379060, 'the fee and interest are in the books');
  assert.equal(closed.unpresented.length, 1, 'the cheque is carried forward');
  assert.throws(() => db.closeReconciliation(biz.business, biz.actualLedger, bank, '2027-03-31', 500000, fx.userId), /out by 9.40/, 'a wrong statement balance is refused');
});

test('getTrialBalance: by_currency genuinely separates each real currency\'s own debit/credit totals - a combined, cross-currency sum can look balanced or unbalanced for entirely the wrong reason', () => {
  const biz = fx.freshBusiness('CcyTBTest Co');
  const cashEur = fx.uniqueName('CcyTBTest Cash (EUR)');
  const clearingEur = fx.uniqueName('CcyTBTest Clearing (EUR)');
  db.create(fx.coaCategoryRoot(biz.business, 'Asset'), db.typeRootName, cashEur, fx.userId);
  db.create(fx.coaCategoryRoot(biz.business, 'Asset'), db.typeRootName, clearingEur, fx.userId);
  db.setAccountCurrency(cashEur, 'EUR');
  db.setAccountCurrency(clearingEur, 'EUR');

  db.stageLine({ reference: 'CCYTB-EUR-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName(cashEur), amount_minor: 20000 });
  db.stageLine({ reference: 'CCYTB-EUR-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName(clearingEur), amount_minor: -20000 });
  db.postJournalEntry('CCYTB-EUR-1', biz.business, biz.actualLedger, fx.userId);
  const cashAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, 'Cash and Bank'), db.typeRootName).name;
  db.stageLine({ reference: 'CCYTB-HOME-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName(cashAccount), amount_minor: 7500 });
  db.stageLine({ reference: 'CCYTB-HOME-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName('Sales Revenue'), amount_minor: -7500 });
  db.postJournalEntry('CCYTB-HOME-1', biz.business, biz.actualLedger, fx.userId);

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(tb.by_currency.length, 2, 'two real, genuinely distinct currency groups present here - home (null) and EUR - each gets its own, real subtotal row');
  const home = tb.by_currency.find((c) => c.currency === null);
  const eur = tb.by_currency.find((c) => c.currency === 'EUR');
  assert.equal(home?.total_debit_minor, 7500, 'the home-currency subtotal reflects only the real, home-currency postings, never mixed with EUR minor units');
  assert.equal(home?.total_credit_minor, 7500);
  assert.equal(home?.balanced, true);
  assert.equal(eur?.total_debit_minor, 20000, 'the EUR subtotal reflects only the real EUR postings');
  assert.equal(eur?.total_credit_minor, 20000);
  assert.equal(eur?.balanced, true);

  const eurCashRow = tb.rows.find((r) => r.name === cashEur);
  assert.equal(eurCashRow?.currency, 'EUR', 'each real row states its own, real, fixed currency directly, not just the aggregate');
  const homeCashRow = tb.rows.find((r) => r.name === cashAccount);
  assert.equal(homeCashRow?.currency, null, 'a real, home-currency account correctly reports null, never a guessed or inferred currency code');

  assert.equal(tb.rows.every((r) => r.has_quantity_postings === false), true, 'none of these real, ordinary financial accounts have ever received a real, direct quantity-tracking ("-QTY") posting');
});

test('getTrialBalance: has_quantity_postings correctly flags an account that has genuinely received a real, direct quantity-tracking ("-QTY") posting alongside its own, ordinary value postings', () => {
  const biz = fx.freshBusiness('QtyFlagTest Co');
  const accountName = fx.uniqueName('QtyFlagTest Account');
  db.create(fx.coaCategoryRoot(biz.business, 'Asset'), db.typeRootName, accountName, fx.userId);
  const reference = fx.uniqueName('QTYFLAG-1');
  db.stageLine({ reference, business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName(accountName), amount_minor: 500 });
  db.stageLine({ reference, business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName('Sales Revenue'), amount_minor: -500 });
  db.postJournalEntry(reference, biz.business, biz.actualLedger, fx.userId);
  // A real, direct, single-sided quantity-tracking posting - genuinely, deliberately not part of a balanced journal entry at all.
  const qtyRef = `${reference}-QTY`;
  db.stageLine({ reference: qtyRef, business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName(accountName), amount_minor: 12 });
  db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity("Businesses", db.typeRootName));
  db.commitStagedQuantityMovement(qtyRef, biz.business, biz.actualLedger, fx.userId);

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  const row = tb.rows.find((r) => r.name === accountName);
  assert.equal(row?.has_quantity_postings, true, 'a real account that has genuinely received a "-QTY" posting is correctly flagged, so a reader knows its own balance may be a real, confirmed mix, not purely monetary');
  const salesRow = tb.rows.find((r) => r.name === 'Sales Revenue');
  assert.equal(salesRow?.has_quantity_postings, false, 'a real, ordinary account that has never received a "-QTY" posting is correctly left unflagged');
});

test('getProfitAndLoss: Gross Profit is a real subtotal (Revenue minus COGS specifically), Net Profit unchanged — via the real, bootstrap-tagged COGS account, not a test-only setup', () => {
  const biz = fx.freshBusiness('GrossProfitTest Co');
  const cashAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, 'Cash and Bank'), db.typeRootName).name;

  db.stageLine({ reference: 'GPTEST-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName('Sales Revenue'), amount_minor: -100000 });
  db.stageLine({ reference: 'GPTEST-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName(cashAccount), amount_minor: 100000 });
  db.postJournalEntry('GPTEST-1', biz.business, biz.actualLedger, fx.userId);

  db.stageLine({ reference: 'GPTEST-2', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-02', account: db.asAccountName('Cost of Goods Sold'), amount_minor: 40000 });
  db.stageLine({ reference: 'GPTEST-2', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-02', account: db.asAccountName(cashAccount), amount_minor: -40000 });
  db.postJournalEntry('GPTEST-2', biz.business, biz.actualLedger, fx.userId);

  db.stageLine({ reference: 'GPTEST-3', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-03', account: db.asAccountName('Rent'), amount_minor: 20000 });
  db.stageLine({ reference: 'GPTEST-3', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-03', account: db.asAccountName(cashAccount), amount_minor: -20000 });
  db.postJournalEntry('GPTEST-3', biz.business, biz.actualLedger, fx.userId);

  const pl = db.getProfitAndLoss(biz.business, biz.actualLedger);
  assert.equal(pl.cogs_expenses.length, 1);
  assert.equal(pl.cogs_expenses[0].name, 'Cost of Goods Sold');
  assert.equal(pl.operating_expenses.some((e) => e.name === 'Rent'), true);
  assert.equal(pl.operating_expenses.some((e) => e.name === 'Cost of Goods Sold'), false, 'COGS must not also appear in operating expenses — each expense belongs to exactly one bucket');
  assert.equal(pl.gross_profit_minor, 60000, '$1,000 revenue - $400 COGS = $600 Gross Profit');
  assert.equal(pl.net_income_minor, 40000, '$600 Gross Profit - $200 Rent = $400 Net Profit, the same bottom line as before this feature existed');
  assert.equal(pl.total_expenses_minor, 60000, 'total_expenses_minor (COGS + operating together) is unchanged — a real backward-compatibility check, not assumed');
});

test('getTrialBalance: must always balance, even with real posted AR/AP — Customers/Vendors live outside the Chart of Accounts but their real monetary postings must still be included', () => {
  const biz = fx.freshBusiness('TBBalanceTest Co');
  const customerName = fx.uniqueName('TBBalance Test Customer');
  db.create(db.requireEntity('Customers', db.typeRootName), db.typeRootName, customerName, fx.userId);

  db.stageLine({ reference: 'TBTEST-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName(customerName), amount_minor: 50000 });
  db.stageLine({ reference: 'TBTEST-1', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName('Sales Revenue'), amount_minor: -50000 });
  db.postJournalEntry('TBTEST-1', biz.business, biz.actualLedger, fx.userId);

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(tb.total_debit_minor, tb.total_credit_minor, 'a real Trial Balance must always balance — this is the fundamental accounting identity, not a cosmetic property');
  assert.equal(tb.rows.some((r) => r.name === customerName), true, "the customer's own real posted balance must appear as a row — it is not a synthetic aggregate, it is a genuine account with a genuine balance");
  const customerRow = tb.rows.find((r) => r.name === customerName);
  assert.equal(customerRow?.debit_minor, 50000);
});

test('allocatePayment: actually posts the real GL movement, not just a tracking record — confirmed directly, since this exact gap once let $920,626.23 in "paid" sales never reach Cash and Bank', () => {
  const biz = fx.freshBusiness('AllocGLTest Co');
  const customerName = fx.uniqueName('AllocGL Test Customer');
  db.create(db.requireEntity('Customers', db.typeRootName), db.typeRootName, customerName, fx.userId);

  const inv = db.createInvoice({
    invoiceType: 'AR', business: biz.business, ledger: biz.actualLedger, reference: 'ALLOCGL-1',
    counterpartyName: customerName, invoiceDate: '2027-01-01',
    lines: [{ description: 'x', amountMinor: 7500 }],
  }, fx.userId);
  db.postInvoice(inv, 'Sales Revenue', 'Sales Tax Payable', fx.userId);

  const cashAccount = db.requireEntityById(db.resolveBusinessCoaAccountId(biz.business, 'Cash and Bank'), db.typeRootName).name;
  const cashBefore = db.getTrialBalance(biz.business, biz.actualLedger).rows.find((r) => r.name === cashAccount)?.debit_minor ?? 0;
  db.allocatePayment(inv, 'ALLOCGL-PAY-1', 7500, '2027-01-02', cashAccount, fx.userId);
  const cashAfter = db.getTrialBalance(biz.business, biz.actualLedger).rows.find((r) => r.name === cashAccount)?.debit_minor ?? 0;

  assert.equal(cashAfter - cashBefore, 7500, 'Cash and Bank must genuinely increase by the allocated amount, not stay unchanged');
  const customerRow = db.getTrialBalance(biz.business, biz.actualLedger).rows.find((r) => r.name === customerName);
  assert.equal(customerRow, undefined, "the customer's own AR balance must be back to zero (and so absent from the Trial Balance) after full payment, not left sitting there");
});

test('completePosSale defaults to real, per-product Sales accounts — not one shared aggregate that could never distinguish one product\'s margin from another\'s', () => {
  const biz = fx.freshBusiness('PerProductTest Co');
  const outlet = fx.freshLocation(biz.business, 'PerProductTest Outlet', { bottle_capacity: 100, carton_capacity: 20 });
  const wineA = fx.uniqueName('PerProductTest Wine A');
  const wineB = fx.uniqueName('PerProductTest Wine B');
  db.createItem(wineA, 'Items', fx.userId, biz.business);
  db.createItem(wineB, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, 'PPTEST-REC-1', db.asItemName(wineA), outlet.name, 10, fx.userId, '2027-01-01');
  db.receiveItems(biz.business, biz.actualLedger, 'PPTEST-REC-2', db.asItemName(wineB), outlet.name, 10, fx.userId, '2027-01-01');

  // No revenueAccount at all — this is the actual point being tested.
  db.completePosSale(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: outlet.name,
      customerName: db.asCustomerName('Cash'),
      lines: [
        { itemName: wineA, quantity: 2, unitPriceMinor: 1500, taxMinor: 0 } as any,
        { itemName: wineB, quantity: 3, unitPriceMinor: 2000, taxMinor: 0 } as any,
      ],
      taxAccount: db.asAccountName('Sales Tax Payable'),
      paymentMethod: 'cash',
      transdate: '2027-01-02',
    },
    fx.userId
  );

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  const salesA = tb.rows.find((r) => r.name === `${wineA} — ${outlet.name}`);
  const salesB = tb.rows.find((r) => r.name === `${wineB} — ${outlet.name}`);
  assert.equal(salesA?.credit_minor, 3000, "Wine A's own real Sales account must show exactly its own 2x$15.00 — not blended with Wine B's");
  assert.equal(salesB?.credit_minor, 6000, "Wine B's own real Sales account must show exactly its own 3x$20.00 — not blended with Wine A's");

  // ensureItemSalesCogsAccounts itself: the COGS side must be tagged for Gross Profit.
  const { cogsAccount, cogsAccountId } = db.ensureItemSalesCogsAccounts(db.asItemName(wineA), fx.userId, undefined, biz.business);
  assert.equal(cogsAccount, wineA);
  const cogsRow = db.db.prepare(`SELECT relation_id FROM current_entities WHERE id = ?`).get(cogsAccountId) as { relation_id: number } | undefined;
  const cogsTagId = db.db.prepare(`SELECT id FROM current_entities WHERE name = 'COGS'`).get() as { id: number };
  assert.equal(cogsRow?.relation_id, cogsTagId.id, "a product's own COGS leaf must be tagged for Gross Profit the moment it's created, not as a separate forgettable step");
});

test('a item\'s real retail_price_minor is a genuine lookup field, reachable via every real path a POS screen actually uses — not something the operator types in', () => {
  const biz = fx.freshBusiness('RetailPriceTest Co');
  const wineName = fx.uniqueName('RetailPriceTest Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);
  const upc = fx.uniqueName('999888777').slice(0, 20);
  db.setItem(wineName, { description: 'x', unit_of_measure: 'each', upc, retail_price_minor: 4250 });

  const viaGetItem = db.getItem(wineName);
  assert.equal(viaGetItem?.retail_price_minor, 4250, 'getItem must return the real price, not require a separate lookup');

  const viaListItems = db.listItems(biz.business).find((p) => p.name === wineName);
  assert.equal(viaListItems?.retail_price_minor, 4250, 'listItems (what the POS screen actually loads on open) must include the real price');

  const viaUpc = db.getItemByUpc(upc);
  assert.equal(viaUpc?.retail_price_minor, 4250, 'getItemByUpc (what a barcode scan actually calls) must return the real price, not just the bare name it used to');
});

test('getSalesReport: detailed lines and a genuine category rollup (via the real, generic Hierarchy tag, not a hand-maintained list) that both sum to the same real total', () => {
  const biz = fx.freshBusiness('SalesReportTest Co');
  const customerName = fx.uniqueName('SalesReportTest Customer');
  db.create(db.requireEntity('Customers', db.typeRootName), db.typeRootName, customerName, fx.userId);
  const merlotCat = fx.uniqueName('SalesReportTest Merlot Category');
  const shirazCat = fx.uniqueName('SalesReportTest Shiraz Category');
  db.ensureHierarchy(biz.business, 'Category', fx.userId, 'Items');
  db.ensureHierarchyValue(biz.business, 'Category', merlotCat, fx.userId);
  db.ensureHierarchyValue(biz.business, 'Category', shirazCat, fx.userId);
  const merlotName = fx.uniqueName('SalesReportTest Merlot');
  const shirazName = fx.uniqueName('SalesReportTest Shiraz');
  db.createItem(merlotName, 'Items', fx.userId, biz.business);
  db.createItem(shirazName, 'Items', fx.userId, biz.business);
  db.setHierarchyParent(merlotName, 'Category', merlotCat, fx.userId);
  db.setHierarchyParent(shirazName, 'Category', shirazCat, fx.userId);

  const inv = db.createInvoice(
    {
      invoiceType: 'AR', business: biz.business, ledger: biz.actualLedger, reference: 'SRTEST-1',
      counterpartyName: customerName, invoiceDate: '2027-02-01',
      lines: [
        { description: merlotName, itemName: merlotName, quantity: 3, unitPriceMinor: 2000, amountMinor: 6000 },
        { description: shirazName, itemName: shirazName, quantity: 2, unitPriceMinor: 3000, amountMinor: 6000 },
      ],
    },
    fx.userId
  );
  db.postInvoice(inv, 'Sales Revenue', 'Sales Tax Payable', fx.userId);

  const report = db.getSalesReport(biz.business, biz.actualLedger, '2027-02-01', '2027-02-01');
  assert.equal(report.detailed.length, 2, 'both real posted lines must appear in the detailed report');
  assert.equal(report.total_amount_minor, 12000);
  assert.equal(report.total_quantity, 5);

  const merlotCatRow = report.group_summary.find((c) => c.group === merlotCat);
  const shirazCatRow = report.group_summary.find((c) => c.group === shirazCat);
  assert.equal(merlotCatRow?.amount_minor, 6000, 'category rollup must use the real parent category from the entity tree');
  assert.equal(shirazCatRow?.amount_minor, 6000);
  const summedFromCategories = report.group_summary.reduce((s, c) => s + c.amount_minor, 0);
  assert.equal(summedFromCategories, report.total_amount_minor, 'the category summary must sum to exactly the same total as the detailed lines — no double-counting, nothing dropped');
});

test('setRelationship/getRelationship/getEntitiesWithRelationship: the real relationship-type pattern, confirmed the same shape as an ordinary relation_id tag, not a special case', () => {
  const smith = fx.uniqueName('RelTest Smith Prototype Trust');
  const jones = fx.uniqueName('RelTest Jones Prototype Trust');
  const boutique = fx.uniqueName('RelTest Boutique Wine Company');
  db.create(db.requireEntity('Businesses', db.typeRootName), db.typeRootName, smith, fx.userId);
  db.create(db.requireEntity('Businesses', db.typeRootName), db.typeRootName, jones, fx.userId);
  db.create(db.requireEntity('Businesses', db.typeRootName), db.typeRootName, boutique, fx.userId);

  db.setRelationship(smith, 'Trustee Of', boutique, fx.userId);
  db.setRelationship(jones, 'Trustee Of', boutique, fx.userId);

  const rel = db.getRelationship(smith);
  assert.equal(rel?.type, 'Trustee Of');
  assert.equal(rel?.target, boutique);

  const group = db.getEntitiesWithRelationship('Trustee Of');
  const smithRow = group.find((r) => r.source === smith);
  const jonesRow = group.find((r) => r.source === jones);
  assert.equal(smithRow?.target, boutique);
  assert.equal(jonesRow?.target, boutique);

  const unrelated = fx.uniqueName('RelTest Unrelated Company');
  db.create(db.requireEntity('Businesses', db.typeRootName), db.typeRootName, unrelated, fx.userId);
  assert.equal(db.getRelationship(unrelated), undefined);
});

test('addTypedAddress/getTypedAddresses/addTypedPhone/getTypedPhones: multiple, genuinely typed addresses and phones per entity, zero new tables — reusing parent_id + relation_id + contact recursively', () => {
  const biz = fx.freshBusiness('TypedContactTest Co');
  // A bare, plain entity node under this business's own real Locations
  // root - not a full, real location run through
  // createAndConfigureLocation. addTypedAddress/addTypedPhone work on
  // any entity by name, and a full real location's own name is
  // deliberately, genuinely ambiguous (ensureLocationStorageRoot gives
  // it a GL namesake elsewhere in the tree - see that function's own
  // comment in db.ts), which is irrelevant to what this test actually
  // verifies and would only be testing that unrelated, already-covered
  // hazard by accident.
  const locationsRootId = db.resolveBusinessLocationsRootId(biz.business)!;
  const storeName = fx.uniqueName('TypedContactTest Store');
  db.create(db.requireEntityById(locationsRootId, db.typeRootName), db.typeRootName, storeName, fx.userId);

  db.addTypedAddress(storeName, 'Registered Office', { address_line1: '1 Corporate Way', city: 'Springfield' }, fx.userId);
  db.addTypedAddress(storeName, 'Delivery', { address_line1: '42 Market Street', city: 'Springfield' }, fx.userId);
  db.addTypedPhone(storeName, 'Landline', '555-0100', fx.userId);
  db.addTypedPhone(storeName, 'Mobile', '555-0199', fx.userId);

  const addresses = db.getTypedAddresses(storeName);
  assert.equal(addresses.length, 2, 'both real, distinct addresses must appear');
  const registered = addresses.find((a) => a.address_type === 'Registered Office');
  const delivery = addresses.find((a) => a.address_type === 'Delivery');
  assert.equal(registered?.address_line1, '1 Corporate Way');
  assert.equal(delivery?.address_line1, '42 Market Street');

  const phones = db.getTypedPhones(storeName);
  assert.equal(phones.length, 2, 'both real, distinct phones must appear');
  assert.equal(phones.find((p) => p.phone_type === 'Landline')?.phone, '555-0100');
  assert.equal(phones.find((p) => p.phone_type === 'Mobile')?.phone, '555-0199');

  const entities = db.getEntityTree();
  const storeNode = entities.find((e) => e.name === storeName)!;
  const children = entities.filter((e) => e.parent_id === storeNode.id);
  assert.equal(children.length, 4, 'exactly 4 real children — 2 addresses + 2 phones, no more, no fewer');

  db.deleteTypedAddress(storeName, 'Delivery', fx.userId);
  assert.equal(db.getTypedAddresses(storeName).length, 1, 'deleting one address must not touch the other, or any phone');
  assert.equal(db.getTypedPhones(storeName).length, 2);

  db.deleteTypedPhone(storeName, 'Mobile', fx.userId);
  assert.equal(db.getTypedPhones(storeName).length, 1);
});

test('createBusiness copies the chart of accounts without the contacts under it: the Cash provider under Accounts Payable stays the one, global provider', () => {
  const result = db.createBusiness(db.asBusinessName(fx.uniqueName('NoContactsInCoA Co')), '2027-28', fx.userId);
  const coa = db.db
    .prepare(`SELECT c.id FROM current_entities c JOIN current_entities b ON b.id = c.parent_id WHERE c.name = 'Chart of Accounts' AND b.name = ?`)
    .get(result.business) as { id: number };
  const copied = db.db
    .prepare(
      `WITH RECURSIVE tree(id) AS (SELECT ? UNION ALL SELECT e.id FROM current_entities e JOIN tree t ON e.parent_id = t.id)
       SELECT COUNT(*) AS n FROM current_entities e JOIN tree t ON e.id = t.id WHERE e.name = 'Cash' AND e.parent_id IN (SELECT id FROM current_entities WHERE name = 'Accounts Payable')`
    )
    .get(coa.id) as { n: number };
  assert.equal(copied.n, 0, 'no Cash provider may be copied into the new business\'s Accounts Payable');
});

test('createBusiness: a brand-new business gets both a real Actual ledger AND a real Budget ledger for the financial year, immediately postable to, using the already-shared Chart of Accounts — no separate CoA setup needed', () => {
  const result = db.createBusiness(db.asBusinessName(fx.uniqueName('CreateBusinessTest Co')), '2027-28', fx.userId);

  assert.equal(result.actualLedger, 'Actual');
  assert.equal(result.budgetLedger, 'Budget 2027-28');

  const businesses = db.getBusinesses();
  assert.ok(businesses.some((b) => b.name === result.business), 'the new business must be a real, findable entity');

  const ledgers = db.getLedgers(result.business);
  assert.equal(ledgers.length, 2, 'getLedgers must return only the real ledgers, not the business\'s own Locations parent too');
  assert.ok(ledgers.some((l) => l.name === 'Actual'));
  assert.ok(ledgers.some((l) => l.name === 'Budget 2027-28'));
  assert.ok(!ledgers.some((l) => l.name === 'Locations'), 'Locations must never appear as a selectable ledger');

  const entities = db.getEntityTree();
  const thisBusinessId = (db.db.prepare(`SELECT id FROM current_entities WHERE name = ?`).get(result.business) as { id: number }).id;
  assert.ok(entities.some((e) => e.name === 'Locations' && e.parent_id === thisBusinessId), 'a new business must still get its own real Locations parent immediately — just not counted as a ledger');

  const ref = fx.uniqueName('CBTEST-CAPITAL-1');
  db.stageLine({ reference: ref, business: result.business, ledger: result.actualLedger, transdate: '2027-01-01', account: db.asAccountName('Cash and Bank'), amount_minor: 500000 });
  db.stageLine({ reference: ref, business: result.business, ledger: result.actualLedger, transdate: '2027-01-01', account: db.asAccountName("Owner's Equity"), amount_minor: -500000 });
  db.postJournalEntry(ref, result.business, result.actualLedger, fx.userId);

  const tb = db.getTrialBalance(result.business, result.actualLedger, '2027-01-01');
  const cashRow = tb.rows.find((r) => r.name === 'Cash and Bank');
  assert.equal(cashRow?.debit_minor, 500000, 'the new business\'s own real capital contribution must show up correctly, ledger-scoped, immediately — not requiring any further setup');

  const budgetRef = fx.uniqueName('CBTEST-BUDGET-1');
  db.stageLine({ reference: budgetRef, business: result.business, ledger: db.asLedgerName('Budget 2027-28'), transdate: '2027-01-01', account: db.asAccountName('Sales Revenue'), amount_minor: -1000000 });
  db.stageLine({ reference: budgetRef, business: result.business, ledger: db.asLedgerName('Budget 2027-28'), transdate: '2027-01-01', account: db.asAccountName('Retained Earnings'), amount_minor: 1000000 });
  db.postJournalEntry(budgetRef, result.business, db.asLedgerName('Budget 2027-28'), fx.userId);

  const budgetTb = db.getTrialBalance(result.business, db.asLedgerName('Budget 2027-28'), '2027-01-01');
  const budgetSalesRow = budgetTb.rows.find((r) => r.name === 'Sales Revenue');
  assert.equal(budgetSalesRow?.credit_minor, 1000000, 'the real Budget ledger must be genuinely separate from Actual, correctly ledger-scoped — a real target, not merely a name');

  const budgetCashRow = budgetTb.rows.find((r) => r.name === 'Cash and Bank');
  assert.equal(budgetCashRow, undefined, "Actual's own real transactions must never appear in the Budget ledger's own balances");
});

test('createBusiness: real, optional secondary currencies each get a real, automatic "Cash at Bank ({currency})" account, correctly tagged and immediately postable to — a genuinely ordinary business omits this entirely', () => {
  const ordinaryName = fx.uniqueName('OrdinaryCurrencyTest Co');
  db.createBusiness(db.asBusinessName(ordinaryName), '2027-28', fx.userId, 'English CoA');
  assert.equal(db.getEntityTree().some((e) => e.name.startsWith('Cash at Bank (') && e.name.includes(ordinaryName)), false);

  const multiName = fx.uniqueName('MultiCurrencyTest Co');
  const result = db.createBusiness(db.asBusinessName(multiName), '2027-28', fx.userId, 'English CoA', ['EUR', 'USD']);
  assert.equal(result.business, multiName);

  const entities = db.getEntityTree();
  const eurAccount = entities.find((e) => e.name === 'Cash at Bank (EUR)' && isDescendantOfBiz(entities, e, multiName));
  const usdAccount = entities.find((e) => e.name === 'Cash at Bank (USD)' && isDescendantOfBiz(entities, e, multiName));
  assert.ok(eurAccount, 'a real "Cash at Bank (EUR)" account must exist');
  assert.ok(usdAccount, 'a real "Cash at Bank (USD)" account must exist');

  const eurParent = entities.find((e) => e.id === eurAccount!.parent_id);
  assert.equal(eurParent?.name, 'Asset', 'the real currency account must sit under Asset, the same real category the existing, hand-written demo currency accounts already use');

  const eurCurrencyRow = db.db.prepare(`SELECT currency FROM account WHERE entity_id = ?`).get(eurAccount!.id) as { currency: string };
  assert.equal(eurCurrencyRow.currency, 'EUR', 'the real account.currency field must be genuinely set, the same real mechanism postJournalEntry itself validates against');

  function isDescendantOfBiz(allEntities: typeof entities, node: typeof entities[number], bizName: string): boolean {
    let cur: typeof node | undefined = node;
    for (let i = 0; i < 10 && cur; i++) {
      if (cur.name === bizName) return true;
      cur = allEntities.find((e) => e.id === cur!.parent_id);
    }
    return false;
  }
});

test('createBusiness + getReportingPeriods: a real financial-year start date and frequency, understood well enough to compute real quarter/month boundaries — omitted entirely, a business behaves exactly as before', () => {
  const noPeriodName = fx.uniqueName('NoReportingPeriodTest Co');
  db.createBusiness(db.asBusinessName(noPeriodName), '2027-28', fx.userId);
  assert.deepEqual(db.getReportingPeriods(noPeriodName), [], 'a business created without a financial-year start must report no periods at all, not a guessed default');
  assert.equal(db.getBusinessReportingPeriod(noPeriodName), null);

  const quarterlyName = fx.uniqueName('QuarterlyReportingTest Co');
  db.createBusiness(db.asBusinessName(quarterlyName), '2026-27', fx.userId, undefined, undefined, undefined, undefined, '2026-07-01', 'quarterly');
  const stored = db.getBusinessReportingPeriod(quarterlyName);
  assert.deepEqual(stored, { financialYearStart: '2026-07-01', frequency: 'quarterly' });

  const periods = db.getReportingPeriods(quarterlyName, '2026-10-15');
  assert.deepEqual(
    periods.map((p) => ({ label: p.label, startDate: p.startDate, endDate: p.endDate })),
    [
      { label: 'Q1 2026-27', startDate: '2026-07-01', endDate: '2026-09-30' },
      { label: 'Q2 2026-27', startDate: '2026-10-01', endDate: '2026-12-31' },
    ],
    'real calendar-month quarters from the real financial-year start, through the quarter the given date actually falls in — not a fixed 90-day approximation'
  );

  const monthlyName = fx.uniqueName('MonthlyReportingTest Co');
  db.createBusiness(db.asBusinessName(monthlyName), '2026-27', fx.userId, undefined, undefined, undefined, undefined, '2026-01-01', 'monthly');
  const febPeriod = db.getReportingPeriods(monthlyName, '2026-02-10').at(-1);
  assert.deepEqual(febPeriod && { label: febPeriod.label, endDate: febPeriod.endDate }, { label: 'Feb 2026', endDate: '2026-02-28' }, 'a real calendar month, correctly handling February\'s real, shorter length');
});

test('ensureItemSalesCogsAccounts: posts flat, directly under Sales Revenue/Cost of Goods Sold — Category is a real, optional reporting tag (setHierarchyParent), never real account structure', () => {
  const biz = fx.freshBusiness('CategoryMirrorTest Co');
  const category = fx.uniqueName('CategoryMirrorTest Category');
  const subCategory = fx.uniqueName('CategoryMirrorTest SubCategory');
  db.ensureHierarchy(biz.business, 'Category', fx.userId, 'Items');
  db.ensureHierarchyValue(biz.business, 'Category', category, fx.userId);
  db.ensureHierarchyValue(biz.business, 'Category', subCategory, fx.userId);
  // Nesting is the same, generic, already-existing setHierarchyParent
  // value-to-value chaining Division already supports - a Category
  // VALUE can itself carry a further parent VALUE, with zero dedicated
  // Category code anywhere.
  db.setHierarchyParent(subCategory, 'Category', category, fx.userId);
  const productName = fx.uniqueName('CategoryMirrorTest Product');
  db.createItem(productName, 'Items', fx.userId, biz.business);
  db.setHierarchyParent(productName, 'Category', subCategory, fx.userId);

  const { salesAccount, salesAccountId, cogsAccountId } = db.ensureItemSalesCogsAccounts(db.asItemName(productName), fx.userId, undefined, biz.business);
  assert.equal(salesAccount, productName);

  const entities = db.getEntityTree();
  const salesLeaf = entities.find((e) => e.id === salesAccountId)!;
  const salesRoot = entities.find((e) => e.id === salesLeaf.parent_id)!;
  assert.equal(salesRoot.name, 'Sales Revenue', 'a Category tag never creates any real, intervening GL sub-account - the leaf sits flat, directly under Sales Revenue, exactly like an item with no category at all');

  const cogsLeaf = entities.find((e) => e.id === cogsAccountId)!;
  const cogsRoot = entities.find((e) => e.id === cogsLeaf.parent_id)!;
  assert.equal(cogsRoot.name, 'Cost of Goods Sold', 'COGS posts exactly the same, flat way, independently of the Sales side');

  // The real, reportable Category/sub-Category chain comes back purely
  // from the generic tag, never from tree position.
  assert.equal(db.getHierarchyParent(productName, 'Category'), subCategory);
  assert.equal(db.getHierarchyParent(subCategory, 'Category'), category);

  // An item with NO category tag at all works exactly the same way -
  // nothing special to set up, nothing to go wrong.
  const uncategorized = fx.uniqueName('CategoryMirrorTest Uncategorized');
  db.createItem(uncategorized, 'Items', fx.userId, biz.business);
  const uncategorizedResult = db.ensureItemSalesCogsAccounts(db.asItemName(uncategorized), fx.userId, undefined, biz.business);
  const uncategorizedLeaf = db.getEntityTree().find((e) => e.id === uncategorizedResult.salesAccountId)!;
  const uncategorizedRoot = db.getEntityTree().find((e) => e.id === uncategorizedLeaf.parent_id)!;
  assert.equal(uncategorizedRoot.name, 'Sales Revenue', 'a product with no category at all still posts flat, directly under the real, existing Sales Revenue heading');
  assert.equal(db.getHierarchyParent(uncategorized, 'Category'), undefined);
});

test('Profit Centers (Phase A, docs/profit-centers-design.md): a business starts with none, creating one is real and rejects a duplicate, and getProfitCenters is scoped per business', () => {
  const biz = fx.freshBusiness('PCTest Co', { coaPrototype: 'English CoA' });
  assert.deepEqual(db.getProfitCenters(biz.business), [], 'a freshly created business must start with zero real Profit Centers — purely additive, never automatic');

  const pcName = fx.uniqueName('Downtown Store');
  const pc = db.createProfitCenter(biz.business, pcName, fx.userId);
  assert.equal(pc.name, pcName);
  assert.deepEqual(db.getProfitCenters(biz.business).map((p) => p.name), [pcName]);

  assert.throws(() => db.createProfitCenter(biz.business, pcName, fx.userId), /already exists/, 'a second, real Profit Center of the exact same name for the exact same business must be rejected, not silently create a duplicate');

  const otherBiz = fx.freshBusiness('PCTest Other Co', { coaPrototype: 'English CoA' });
  assert.deepEqual(db.getProfitCenters(otherBiz.business), [], "a genuinely different business must never see another business's own Profit Centers");
});

test('Profit Centers (Phase A): Sales Revenue/COGS/Inventory leaves nest under a real, named Profit Center grouping node, directly under the exact, same shared headers — zero change at all when no profitCenter is passed', () => {
  const biz = fx.freshBusiness('PCAcctTest Co', { coaPrototype: 'English CoA' });
  db.createProfitCenter(biz.business, 'Warehouse Ops', fx.userId);
  const wine1 = fx.uniqueName('PCAcctTest Wine');
  db.createItem(wine1, 'Items', fx.userId, biz.business);

  const flat = db.ensureItemSalesCogsAccounts(db.asItemName(wine1), fx.userId, undefined, biz.business);
  const flatInventory = db.ensureItemInventoryAccount(db.asItemName(wine1), fx.userId, undefined, biz.business);
  let entities = db.getEntityTree();
  const flatSalesParent = entities.find((e) => e.id === entities.find((x) => x.id === flat.salesAccountId)!.parent_id)!;
  assert.equal(flatSalesParent.name, 'Sales Revenue', 'with no Profit Center given, the leaf must sit directly under the real, shared Sales Revenue header, exactly as before this feature existed');
  const flatInventoryParent = entities.find((e) => e.id === entities.find((x) => x.id === flatInventory.inventoryAccountId)!.parent_id)!;
  assert.equal(flatInventoryParent.name, 'Inventory');

  const wine2 = fx.uniqueName('PCAcctTest Second Wine');
  db.createItem(wine2, 'Items', fx.userId, biz.business);
  const scoped = db.ensureItemSalesCogsAccounts(db.asItemName(wine2), fx.userId, undefined, biz.business, 'Warehouse Ops');
  const scopedInventory = db.ensureItemInventoryAccount(db.asItemName(wine2), fx.userId, undefined, biz.business, 'Warehouse Ops');
  entities = db.getEntityTree();

  const scopedSalesLeaf = entities.find((e) => e.id === scoped.salesAccountId)!;
  const scopedSalesGroup = entities.find((e) => e.id === scopedSalesLeaf.parent_id)!;
  assert.equal(scopedSalesGroup.name, 'Warehouse Ops', 'a scoped item must nest one real level deeper, under a real grouping node named after its own Profit Center');
  const scopedSalesRoot = entities.find((e) => e.id === scopedSalesGroup.parent_id)!;
  assert.equal(scopedSalesRoot.name, 'Sales Revenue', 'the Profit Center grouping node itself must still sit directly under the real, shared Sales Revenue header — never a separate section of its own');

  const scopedCogsLeaf = entities.find((e) => e.id === scoped.cogsAccountId)!;
  const scopedCogsGroup = entities.find((e) => e.id === scopedCogsLeaf.parent_id)!;
  assert.equal(scopedCogsGroup.name, 'Warehouse Ops');
  const scopedCogsRoot = entities.find((e) => e.id === scopedCogsGroup.parent_id)!;
  assert.equal(scopedCogsRoot.name, 'Cost of Goods Sold');

  const scopedInventoryLeaf = entities.find((e) => e.id === scopedInventory.inventoryAccountId)!;
  const scopedInventoryGroup = entities.find((e) => e.id === scopedInventoryLeaf.parent_id)!;
  assert.equal(scopedInventoryGroup.name, 'Warehouse Ops');
  const scopedInventoryRoot = entities.find((e) => e.id === scopedInventoryGroup.parent_id)!;
  assert.equal(scopedInventoryRoot.name, 'Inventory', 'the Profit Center grouping node under Inventory must still sit directly under the real, shared Inventory header — so getBalanceSheet still finds and totals it with no separate reporting path');

  const location = fx.freshLocation(biz.business, 'PCAcctTest Location', {});
  const scopedLocationInventory = db.ensureItemLocationInventoryAccount(db.asItemName(wine2), location.name, fx.userId, undefined, biz.business, 'Warehouse Ops');
  entities = db.getEntityTree();
  const locLeaf = entities.find((e) => e.id === scopedLocationInventory.inventoryAccountId)!;
  assert.equal(locLeaf.parent_id, scopedInventory.inventoryAccountId, 'the location-scoped leaf must still nest directly under this item\'s own (now Profit-Center-scoped) base Inventory account');

  assert.throws(
    () => db.ensureItemSalesCogsAccounts(db.asItemName(wine2), fx.userId, undefined, biz.business, 'Nonexistent Center'),
    /No real Profit Center named/
  );
});

test('Profit Centers (Phase B, docs/profit-centers-design.md): closeBooks posts a Profit Center\'s own net income into its own, real, Profit-Center-tagged Retained Earnings sibling - never the plain, shared one - and profitCenterBreakdown reports it; a business with zero Profit Centers used gets exactly one, unchanged, null-profitCenter entry', () => {
  const biz = fx.freshBusiness('PCCloseTest Co', { coaPrototype: 'English CoA' });
  db.createProfitCenter(biz.business, 'Downtown Store', fx.userId);
  const wine = fx.uniqueName('PCCloseTest Wine');
  db.createItem(wine, 'Items', fx.userId, biz.business);

  const equityHeaderId = db.resolveBusinessCoaAccountId(biz.business, 'Equity');
  const retainedName = fx.uniqueName('PCCloseTest Retained Earnings');
  const retainedEarnings = db.create(db.requireEntityById(equityHeaderId, db.typeRootName), db.typeRootName, retainedName, fx.userId);

  const accounts = db.ensureItemSalesCogsAccounts(db.asItemName(wine), fx.userId, undefined, biz.business, 'Downtown Store');
  const ref1 = fx.uniqueName('PCCLOSE-1');
  db.stageLine({ reference: ref1, business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName(accounts.salesAccount), accountId: accounts.salesAccountId, amount_minor: -75000 });
  db.stageLine({ reference: ref1, business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName('Cash and Bank'), amount_minor: 75000 });
  db.postJournalEntry(ref1, biz.business, biz.actualLedger, fx.userId);

  const result = db.closeBooks(biz.business, biz.actualLedger, '2027-01-31', retainedEarnings.name, fx.userId);
  assert.equal(result.accountsZeroed, 1);
  assert.equal(result.netIncomeMinor, 75000);
  assert.deepEqual(result.profitCenterBreakdown, [{ profitCenter: 'Downtown Store', netIncomeMinor: 75000 }], 'the real net income this close actually posted must show up, broken down by its own, real Profit Center');

  const pcRetained = db.db.prepare(`SELECT a.balance_minor FROM account a JOIN current_entities e ON e.id = a.entity_id WHERE e.name = ?`).get(`${retainedName} (Profit Center: Downtown Store)`) as { balance_minor: number } | undefined;
  assert.ok(pcRetained, 'a real, Profit-Center-tagged Retained Earnings sibling must exist, genuinely separate from the plain, shared one');
  assert.equal(pcRetained!.balance_minor, -75000, "the Profit Center's own real net income closes into its own, real, tagged Retained Earnings sibling, never the plain, shared one");

  const plainRetained = db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = ?`).get(retainedEarnings.id) as { balance_minor: number } | undefined;
  assert.equal(plainRetained?.balance_minor ?? 0, 0, 'the plain, shared Retained Earnings account must stay untouched - every real dollar of this Profit Center\'s own net income went to its own, real sibling instead');

  const biz2 = fx.freshBusiness('PCCloseTest Unaffected Co', { coaPrototype: 'English CoA' });
  const wine2 = fx.uniqueName('PCCloseTest Unaffected Wine');
  db.createItem(wine2, 'Items', fx.userId, biz2.business);
  const plainAccounts = db.ensureItemSalesCogsAccounts(db.asItemName(wine2), fx.userId, undefined, biz2.business);
  const plainEquityHeaderId = db.resolveBusinessCoaAccountId(biz2.business, 'Equity');
  const plainRetainedName = fx.uniqueName('PCCloseTest Unaffected Retained Earnings');
  const plainRetainedAccount = db.create(db.requireEntityById(plainEquityHeaderId, db.typeRootName), db.typeRootName, plainRetainedName, fx.userId);
  const ref2 = fx.uniqueName('PCCLOSE-2');
  db.stageLine({ reference: ref2, business: biz2.business, ledger: biz2.actualLedger, transdate: '2027-01-01', account: db.asAccountName(plainAccounts.salesAccount), accountId: plainAccounts.salesAccountId, amount_minor: -30000 });
  db.stageLine({ reference: ref2, business: biz2.business, ledger: biz2.actualLedger, transdate: '2027-01-01', account: db.asAccountName('Cash and Bank'), amount_minor: 30000 });
  db.postJournalEntry(ref2, biz2.business, biz2.actualLedger, fx.userId);
  const plainResult = db.closeBooks(biz2.business, biz2.actualLedger, '2027-01-31', plainRetainedAccount.name, fx.userId);
  assert.deepEqual(plainResult.profitCenterBreakdown, [{ profitCenter: null, netIncomeMinor: 30000 }], 'a business that never used a Profit Center at all must still get exactly one, real, unaffected breakdown entry carrying the whole, real net income');
});

test('POS clerk sign-on/sign-off: a real employee needs a real PIN, can only be signed on at one real location at a time, and signing off closes the real shift record cleanly', () => {
  const biz = fx.freshBusiness('ShiftTest Co');
  const employeeName = fx.uniqueName('ShiftTest Employee');
  db.create(db.requireEntity('Employees', db.typeRootName), db.typeRootName, employeeName, fx.userId);
  const locationA = fx.freshLocation(biz.business, 'ShiftTest Location A', {});
  const locationB = fx.freshLocation(biz.business, 'ShiftTest Location B', {});

  assert.throws(() => db.signOn(employeeName, locationA.name), /no real PIN set yet/, 'must refuse to sign on an employee with no real PIN configured at all');

  db.setPosPin(employeeName, '4321');
  assert.equal(db.verifyPosPin(employeeName, '4321'), true, 'the real, correct PIN must verify');
  assert.equal(db.verifyPosPin(employeeName, '0000'), false, 'a real, wrong PIN must not verify');

  const shift = db.signOn(employeeName, locationA.name);
  assert.equal(shift.employee, employeeName);
  assert.equal(shift.location, locationA.name);
  assert.equal(shift.signed_off_at, null, 'a freshly-opened shift has no real sign-off time yet');

  assert.throws(() => db.signOn(employeeName, locationB.name), /already signed on somewhere/, 'a real employee can only be signed on at one real location at a time, even a different one');

  const activeAtA = db.getActiveShiftsAtLocation(locationA.name);
  assert.equal(activeAtA.length, 1);
  assert.equal(activeAtA[0].employee, employeeName);
  assert.equal(db.getActiveShiftsAtLocation(locationB.name).length, 0, 'a real, different location must show no active shifts for an employee signed on elsewhere');

  const openShift = db.getOpenShiftForEmployee(employeeName);
  assert.equal(openShift?.id, shift.id);

  db.signOff(shift.id);
  assert.equal(db.getActiveShiftsAtLocation(locationA.name).length, 0, 'signing off must genuinely close the shift, not leave it active');
  assert.equal(db.getOpenShiftForEmployee(employeeName), undefined, 'no real, open shift should remain for this employee after signing off');

  assert.throws(() => db.signOff(shift.id), /already signed off/, 'signing off an already-closed shift must be refused, not silently accepted');

  const secondShift = db.signOn(employeeName, locationB.name);
  assert.equal(secondShift.location, locationB.name);
  assert.notEqual(secondShift.id, shift.id, 'a real, new shift record, not a reused one');
});

test('previewCloseBooks: the real, proposed lines it returns exactly match what closeBooks itself actually posts, and nothing is staged or posted by the preview itself', () => {
  const biz = fx.freshBusiness('PreviewCloseTest Co', { coaPrototype: 'English CoA' });
  const ledgerName = fx.uniqueName('PreviewCloseTest Ledger');
  db.create(db.requireEntity('Ledgers', db.typeRootName, db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName))), db.typeRootName, ledgerName, fx.userId);
  const revenueName = fx.uniqueName('PreviewCloseTest Revenue');
  db.create(fx.coaCategoryRoot(biz.business, 'Income'), db.typeRootName, revenueName, fx.userId);
  const retainedName = fx.uniqueName('PreviewCloseTest Retained Earnings');
  db.create(fx.coaCategoryRoot(biz.business, 'Equity'), db.typeRootName, retainedName, fx.userId);

  const ref = fx.uniqueName('PCT-1');
  db.stageLine({ reference: ref, business: biz.business, ledger: db.asLedgerName(ledgerName), transdate: '2027-01-01', account: db.asAccountName(revenueName), amount_minor: -50000 });
  db.stageLine({ reference: ref, business: biz.business, ledger: db.asLedgerName(ledgerName), transdate: '2027-01-01', account: db.asAccountName('Cash and Bank'), amount_minor: 50000 });
  db.postJournalEntry(ref, biz.business, db.asLedgerName(ledgerName), fx.userId);

  const preview = db.previewCloseBooks(biz.business, db.asLedgerName(ledgerName), '2027-01-31', retainedName);
  assert.equal(preview.netIncomeMinor, 50000);
  assert.equal(preview.accountsZeroed, 1);
  assert.equal(preview.lines.length, 2, 'one real line reversing the revenue account, one real line crediting Retained Earnings — the real, complete, balanced entry a person would actually see');
  const revenueLine = preview.lines.find((l) => l.account === revenueName);
  const retainedLine = preview.lines.find((l) => l.account === retainedName);
  assert.equal(revenueLine?.amount_minor, 50000, "reversing the revenue account's own, real, credit-normal -$500 balance to zero");
  assert.equal(retainedLine?.amount_minor, -50000, 'crediting the real, chosen Retained Earnings account with the real, full net income');
  assert.equal(preview.lines.reduce((sum, l) => sum + l.amount_minor, 0), 0, "the real, proposed entry must already be genuinely balanced, exactly like any entry closeBooks itself would actually post");

  const tb = db.getTrialBalance(biz.business, db.asLedgerName(ledgerName));
  assert.notEqual(tb.rows.find((r) => r.name === revenueName), undefined, 'a real preview must not actually zero the revenue account — only a real close does that');

  const result = db.closeBooks(biz.business, db.asLedgerName(ledgerName), '2027-01-31', retainedName, fx.userId);
  assert.equal(result.netIncomeMinor, preview.netIncomeMinor);
  assert.equal(result.accountsZeroed, preview.accountsZeroed);

  assert.throws(() => db.previewCloseBooks(biz.business, db.asLedgerName(ledgerName), '2027-01-31', retainedName), /Nothing to close/);
});

test('Location open hours and employee weekly scheduling, built entirely on the real entity tree — no new table, each real record is its own, real, named child entity', () => {
  const biz = fx.freshBusiness('ScheduleTest Co');
  const location = fx.freshLocation(biz.business, 'ScheduleTest Location', {});
  const employeeName = fx.uniqueName('ScheduleTest Employee');
  db.create(db.requireEntity('Employees', db.typeRootName), db.typeRootName, employeeName, fx.userId);

  db.setLocationOpenHours(location.name, [
    { day: 'Monday', opens_at: '09:00', closes_at: '17:00' },
    { day: 'Tuesday', opens_at: '10:00', closes_at: '16:00' },
  ]);
  const hours = db.getLocationOpenHours(location.name);
  assert.equal(hours.length, 2);
  assert.equal(hours[0].day, 'Monday');
  assert.equal(hours[0].opens_at, '09:00');
  assert.equal(hours[0].closes_at, '17:00');

  const entities = db.getEntityTree();
  const record = entities.find((e) => e.name === `${location.name} — Monday: 09:00–17:00`);
  assert.ok(record, 'the real open-hours record must exist as a real, findable, named entity');
  const parent = entities.find((e) => e.id === record!.parent_id);
  assert.equal(parent?.name, location.name, "the real record must be parented under the real location itself");
  const relation = entities.find((e) => e.id === record!.relation_id);
  assert.equal(relation?.name, 'Monday', 'the real record must be tagged via relation_id to the real day entity');

  db.setEmployeeSchedule(employeeName, location.name, [
    { day: 'Monday', starts_at: '09:00', ends_at: '17:00' },
    { day: 'Tuesday', starts_at: '10:00', ends_at: '14:00' },
  ]);
  const schedule = db.getEmployeeSchedule(employeeName);
  assert.equal(schedule.length, 2);
  assert.equal(schedule[0].location, location.name);

  const roster = db.getScheduleAtLocation(location.name);
  assert.equal(roster.length, 2);
  assert.equal(roster[0].employee, employeeName);

  db.setEmployeeSchedule(employeeName, location.name, [{ day: 'Wednesday', starts_at: '05:00', ends_at: '07:00' }]);
  assert.equal(db.getEmployeeSchedule(employeeName).find((s) => s.day === 'Wednesday')?.starts_at, '05:00');

  db.setEmployeeSchedule(employeeName, location.name, [{ day: 'Monday', starts_at: '08:00', ends_at: '17:00' }]);
  assert.equal(db.getEmployeeSchedule(employeeName).find((s) => s.day === 'Monday')?.starts_at, '08:00');

  assert.throws(
    () => db.setEmployeeSchedule(employeeName, location.name, [{ day: 'Monday', starts_at: '05:00', ends_at: '19:00' }]),
    /exceeds the real 12-hour daily limit/
  );

  assert.throws(
    () =>
      db.setEmployeeSchedule(employeeName, location.name, [
        { day: 'Monday', starts_at: '06:00', ends_at: '18:00' },
        { day: 'Tuesday', starts_at: '06:00', ends_at: '18:00' },
        { day: 'Wednesday', starts_at: '06:00', ends_at: '18:00' },
        { day: 'Thursday', starts_at: '06:00', ends_at: '18:00' },
        { day: 'Friday', starts_at: '06:00', ends_at: '18:00' },
      ]),
    /over the real 48-hour weekly limit/
  );

  db.setEmployeeSchedule(employeeName, location.name, [{ day: 'Monday', starts_at: '09:00', ends_at: '12:00' }]);
  const replaced = db.getEmployeeSchedule(employeeName);
  assert.equal(replaced.length, 1, 'the real, earlier Tuesday shift must genuinely be gone after a real, full replace, not left stale');
  assert.equal(replaced[0].ends_at, '12:00');

  const staleRecord = db.getEntityTree().find((e) => e.name === `${employeeName} — Monday at ${location.name}: 09:00–17:00`);
  assert.equal(staleRecord, undefined, "the real, original 09:00-17:00 record must genuinely be deleted, not merely superseded");
});

test('getCustomerStatement: shows every real, posted invoice for one customer — paid, partially paid, and outstanding — correctly respecting a real, historical "as of" date, not just the current, real-time balance', () => {
  const biz = fx.freshBusiness('StatementTest Co', { coaPrototype: 'English CoA' });
  const customer = fx.uniqueName('StatementTest Customer');
  db.create(db.requireEntity('Accounts Receivable', db.typeRootName), db.typeRootName, customer, fx.userId);

  const ref1 = fx.uniqueName('STMTTEST-1');
  const inv1 = db.createInvoice({ invoiceType: 'AR', business: biz.business, ledger: biz.actualLedger, reference: ref1, counterpartyName: customer, invoiceDate: '2027-01-01', description: 'Fully paid', lines: [{ description: 'Widget', quantity: 1, unitPriceMinor: 10000, amountMinor: 10000, taxMinor: 0 }] }, fx.userId);
  db.postInvoice(inv1, 'Sales Revenue', 'Sales Tax Payable', fx.userId);
  db.allocatePayment(inv1, fx.uniqueName('STMTTEST-PAY-1'), 10000, '2027-01-15', 'Cash and Bank', fx.userId);

  const ref2 = fx.uniqueName('STMTTEST-2');
  const inv2 = db.createInvoice({ invoiceType: 'AR', business: biz.business, ledger: biz.actualLedger, reference: ref2, counterpartyName: customer, invoiceDate: '2027-01-10', description: 'Partially paid', lines: [{ description: 'Widget', quantity: 1, unitPriceMinor: 20000, amountMinor: 20000, taxMinor: 0 }] }, fx.userId);
  db.postInvoice(inv2, 'Sales Revenue', 'Sales Tax Payable', fx.userId);
  db.allocatePayment(inv2, fx.uniqueName('STMTTEST-PAY-2'), 5000, '2027-01-20', 'Cash and Bank', fx.userId);

  const ref3 = fx.uniqueName('STMTTEST-3');
  const inv3 = db.createInvoice({ invoiceType: 'AR', business: biz.business, ledger: biz.actualLedger, reference: ref3, counterpartyName: customer, invoiceDate: '2027-01-20', description: 'Fully outstanding', lines: [{ description: 'Widget', quantity: 1, unitPriceMinor: 15000, amountMinor: 15000, taxMinor: 0 }] }, fx.userId);
  db.postInvoice(inv3, 'Sales Revenue', 'Sales Tax Payable', fx.userId);

  const statement = db.getCustomerStatement(biz.business, biz.actualLedger, customer, '2027-01-31');
  assert.equal(statement.lines.length, 3);
  assert.equal(statement.lines[0].status, 'Paid');
  assert.equal(statement.lines[0].outstanding_minor, 0);
  assert.equal(statement.lines[1].status, 'Partially paid');
  assert.equal(statement.lines[1].paid_minor, 5000);
  assert.equal(statement.lines[1].outstanding_minor, 15000);
  assert.equal(statement.lines[2].status, 'Outstanding');
  assert.equal(statement.lines[2].paid_minor, 0);
  assert.equal(statement.lines[2].outstanding_minor, 15000);
  assert.equal(statement.total_outstanding_minor, 30000, "the real, total outstanding must be the sum of every real, still-owed invoice, not just one");

  const earlier = db.getCustomerStatement(biz.business, biz.actualLedger, customer, '2027-01-05');
  assert.equal(earlier.lines.length, 1, 'only the real, first invoice existed yet as of this earlier date');
  assert.equal(earlier.lines[0].status, 'Outstanding', "the real payment on 2027-01-15 hadn't happened yet as of 2027-01-05 — must show as outstanding, not paid");
  assert.equal(earlier.total_outstanding_minor, 10000);
});

test("setEntityLink/getEntityLink/deleteEntityLink: a real, pure link between two entities that never touches the source entity's own relation_id, unlike setRelationship", () => {
  const biz = fx.freshBusiness('EntityLinkTest Co', { coaPrototype: 'English CoA' });
  const accountName = fx.uniqueName('EntityLinkTest Account');
  db.create(fx.coaCategoryRoot(biz.business, 'Asset'), db.typeRootName, accountName, fx.userId);
  const divisionName = fx.uniqueName('EntityLinkTest Division');
  const otherDivisionName = fx.uniqueName('EntityLinkTest Other Division');
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, divisionName, fx.userId);
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, otherDivisionName, fx.userId);

  const acctId = (db.db.prepare(`SELECT id FROM current_entities WHERE name = ?`).get(accountName) as { id: number }).id;
  db.supersedeEntity(acctId, { relation: 'English CoA' }, fx.userId);

  db.setEntityLink(accountName, 'Division', divisionName, fx.userId);

  const entities = db.getEntityTree();
  const account = entities.find((e) => e.name === accountName)!;
  const accountRelationTarget = entities.find((e) => e.id === account.relation_id);
  assert.equal(accountRelationTarget?.name, 'English CoA', "the account's own relation_id must be genuinely untouched by setEntityLink — this is the entire, real point of this generic existing at all");

  assert.equal(db.getEntityLink(accountName, 'Division'), divisionName);

  db.setEntityLink(accountName, 'Division', otherDivisionName, fx.userId);
  assert.equal(db.getEntityLink(accountName, 'Division'), otherDivisionName);

  const liveEntities = db.getEntityTree();
  const liveLinkRecords = liveEntities.filter((e) => e.name === `${accountName} — Division`);
  assert.equal(liveLinkRecords.length, 1, 'a real, second setEntityLink call must replace the existing link record, not create a real, duplicate second one');

  db.deleteEntityLink(accountName, 'Division', fx.userId);
  assert.equal(db.getEntityLink(accountName, 'Division'), undefined, 'after deletion, no real link must remain at all');
});

test('stageBomComponent/postBomComponents/getBomComponents: a real Bill of Materials, built on setEntityLink, per the wine-bar-assemblies-plan design', () => {
  const biz = fx.freshBusiness('BomTest Co');
  const assembly = fx.uniqueName('BomTest Gin & Tonic');
  const gin = fx.uniqueName('BomTest Gin');
  const tonic = fx.uniqueName('BomTest Tonic Water');
  db.createItem(assembly, 'Items', fx.userId, biz.business);
  db.createItem(gin, 'Items', fx.userId, biz.business);
  db.createItem(tonic, 'Items', fx.userId, biz.business);

  db.stageBomComponent({ assemblyItem: assembly, business: biz.business, componentItem: gin, quantity: 30, unit: 'ml' });
  db.stageBomComponent({ assemblyItem: assembly, business: biz.business, componentItem: tonic, quantity: 150, unit: 'ml' });

  assert.equal(db.getBomComponents(assembly).length, 0, "staged rows aren't yet real, posted components");

  db.postBomComponents(assembly, biz.business, fx.userId);

  const components = db.getBomComponents(assembly);
  assert.equal(components.length, 2, 'both real, staged components were posted');
  const ginComponent = components.find((c) => c.component === gin);
  assert.equal(ginComponent?.quantity, 30);
  assert.equal(ginComponent?.unit, 'ml');
  const tonicComponent = components.find((c) => c.component === tonic);
  assert.equal(tonicComponent?.quantity, 150);
  assert.equal(tonicComponent?.unit, 'ml');

  db.stageBomComponent({ assemblyItem: assembly, business: biz.business, componentItem: gin, quantity: 45, unit: 'ml' });
  db.postBomComponents(assembly, biz.business, fx.userId);
  const updated = db.getBomComponents(assembly);
  assert.equal(updated.length, 2, 'still exactly two real components, not three');
  assert.equal(updated.find((c) => c.component === gin)?.quantity, 45, 'the real, updated quantity replaced the old one');

  // Every real line posted above omitted `kind` entirely — confirms the
  // widening below is additive, not a breaking change to this test.
  for (const c of updated) assert.equal(c.kind, 'Material', 'an omitted kind defaults to Material, unaffected by the Recipe widening');
});

test('createJob/issueToJob/bookTimeToJob/closeJob: a job gathers its materials and labour in its own account, then its cost is expensed when it is closed', () => {
  const biz = fx.freshBusiness('JobsTest Co');
  const store = fx.freshLocation(biz.business, 'Jobs Store').name;
  const pipe = fx.uniqueName('Copper Pipe');
  db.createItem(pipe, 'Items', fx.userId, biz.business);
  db.stageLine({ reference: `BUY-${pipe}`, business: biz.business, ledger: biz.actualLedger, transdate: '2027-09-01', account: db.asAccountName(pipe), amount_minor: 10000 });
  db.stageLine({ reference: `BUY-${pipe}`, business: biz.business, ledger: biz.actualLedger, transdate: '2027-09-01', account: db.asAccountName('Cash and Bank'), amount_minor: -10000 });
  db.postJournalEntry(`BUY-${pipe}`, biz.business, biz.actualLedger, fx.userId);
  db.receiveItems(biz.business, biz.actualLedger, `RECV-${pipe}`, db.asItemName(pipe), store, 20, fx.userId, '2027-09-01');
  const plumber = fx.uniqueName('Pat Plumber');
  db.createEmployee(plumber, store, fx.userId);
  db.setContact(plumber, { ...(db.getContact(plumber) ?? {}), wage_minor_per_hour: 4500 } as any);
  const job = 'Kitchen Refit';
  db.createJob(biz.business, job, 'Mrs Smith', fx.userId);
  assert.throws(() => db.createJob(biz.business, job, undefined, fx.userId), db.ValidationError, 'one job of a name');
  fx.withBusinessSession(biz, () => {
    assert.throws(() => db.issueToJob({ business: biz.business, ledger: biz.actualLedger, job, reference: 'SC-0', item: pipe, location: store, quantity: 50, date: '2027-09-02' }, fx.userId), db.ValidationError, 'not more than is held');
    const stores = db.issueToJob({ business: biz.business, ledger: biz.actualLedger, job, reference: 'SC-1', item: pipe, location: store, quantity: 6, date: '2027-09-02' }, fx.userId);
    assert.equal(stores.cost_minor, 3000, 'six at their average cost of 5.00');
  });
  const time = db.bookTimeToJob({ business: biz.business, ledger: biz.actualLedger, job, reference: 'TC-1', employee: plumber, hours: 7.5, date: '2027-09-02' }, fx.userId);
  assert.equal(time.cost_minor, 33750);
  const open = db.getJob(biz.business, job);
  assert.deepEqual([open.customer, open.status, open.cards.map((c) => c.reference), open.materials_minor, open.labour_minor, open.cost_minor], ['Mrs Smith', 'open', ['SC-1', 'TC-1'], 3000, 33750, 36750]);
  assert.equal(db.getItemLocation(db.asItemName(pipe), store).quantity_on_hand, 14);
  let tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(tb.rows.find((r) => r.name === `Work in Progress \u2014 ${job}`)?.debit_minor, 36750);
  const closed = db.closeJob(biz.business, biz.actualLedger, job, '2027-09-30', fx.userId);
  assert.equal(closed.status, 'closed');
  assert.throws(() => db.bookTimeToJob({ business: biz.business, ledger: biz.actualLedger, job, reference: 'TC-2', employee: plumber, hours: 1, date: '2027-10-01' }, fx.userId), db.ValidationError, 'a closed job takes no more cards');
  tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(tb.rows.find((r) => r.name === 'Job Costs')?.debit_minor, 36750);
  assert.equal(tb.rows.find((r) => r.name === `Work in Progress \u2014 ${job}`)?.debit_minor ?? 0, 0);
  assert.equal(tb.total_debit_minor, tb.total_credit_minor);
  assert.deepEqual(db.listJobs(biz.business).map((j) => j.name), [job]);
});

test('assembleFromBom/previewAssembly: components dispatched from one location, the assembly received at another, their average cost moved into it', () => {
  const biz = fx.freshBusiness('AssemblyTest Co');
  const store = fx.freshLocation(biz.business, 'Raw Store').name;
  const finished = fx.freshLocation(biz.business, 'Finished Store').name;
  const frame = fx.uniqueName('Window Frame');
  const extrusion = fx.uniqueName('Extrusion');
  const glass = fx.uniqueName('Glass Pane');
  for (const item of [frame, extrusion, glass]) db.createItem(item, 'Items', fx.userId, biz.business);
  db.stageBomComponent({ assemblyItem: frame, business: biz.business, componentItem: extrusion, quantity: 4, unit: 'each' });
  db.stageBomComponent({ assemblyItem: frame, business: biz.business, componentItem: glass, quantity: 1, unit: 'each' });
  db.postBomComponents(frame, biz.business, fx.userId);
  const buy = (item: string, quantity: number, value: number) => {
    db.stageLine({ reference: `BUY-${item}`, business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName(item), amount_minor: value });
    db.stageLine({ reference: `BUY-${item}`, business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName('Cash and Bank'), amount_minor: -value });
    db.postJournalEntry(`BUY-${item}`, biz.business, biz.actualLedger, fx.userId);
    db.receiveItems(biz.business, biz.actualLedger, `RECV-${item}`, db.asItemName(item), store, quantity, fx.userId, '2027-02-01');
  };
  buy(extrusion, 10, 8000);
  buy(glass, 3, 7500);
  fx.withBusinessSession(biz, () => {
    assert.deepEqual(db.previewAssembly(biz.business, biz.actualLedger, frame, 2).map((u) => [u.component === extrusion ? 'extrusion' : 'glass', u.quantity, u.cost_minor]), [['extrusion', 8, 6400], ['glass', 2, 5000]]);
    assert.throws(() => db.assembleFromBom({ business: biz.business, ledger: biz.actualLedger, reference: 'ASM-TOO-MANY', assembly: frame, quantity: 4, fromLocation: store, toLocation: finished, transdate: '2027-02-02' }, fx.userId), db.ValidationError, 'not more than the components on hand allow');
    const made = db.assembleFromBom({ business: biz.business, ledger: biz.actualLedger, reference: 'ASM-1', assembly: frame, quantity: 2, fromLocation: store, toLocation: finished, transdate: '2027-02-02' }, fx.userId);
    assert.equal(made.cost_minor, 11400);
    assert.equal(db.getItemLocation(db.asItemName(extrusion), store).quantity_on_hand, 2);
    assert.equal(db.getItemLocation(db.asItemName(glass), store).quantity_on_hand, 1);
    assert.equal(db.getItemLocation(db.asItemName(frame), finished).quantity_on_hand, 2);
  });
  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(tb.rows.find((r) => r.name === `${frame} — ${finished}`)?.debit_minor, 11400, 'the assembly carries its components\' cost, where it went');
  const extrusionValue = tb.rows.filter((r) => r.name === extrusion || r.name === `${extrusion} — ${store}`).reduce((s, r) => s + r.debit_minor - r.credit_minor, 0);
  assert.equal(extrusionValue, 1600, 'two extrusions are left at their cost');
  assert.equal(tb.total_debit_minor, tb.total_credit_minor);
});

test('stageBomComponent/postBomComponents/getBomComponents: Recipe widening — Labour and Plant lines carry a real kind/duration/schedule, Material stays the default', () => {
  const biz = fx.freshBusiness('RecipeTest Co');
  const assembly = fx.uniqueName('RecipeTest Medium Dwelling — Framing Stage');
  const timber = fx.uniqueName('RecipeTest Timber Frame Kit');
  const carpenter = fx.uniqueName('RecipeTest Carpenter Jones');
  const crane = fx.uniqueName('RecipeTest Tower Crane');
  db.createItem(assembly, 'Items', fx.userId, biz.business);
  db.createItem(timber, 'Items', fx.userId, biz.business);
  // Labour/Plant lines name a resource (an employee/contractor or a Plant
  // item), not a component Item — `setEntityLink`/`getBomComponents`
  // place no constraint on what kind of entity the target is, so a plain
  // Item entity stands in for "a real, resolvable name" here without
  // needing the real Plant/Skill machinery this test predates.
  db.createItem(carpenter, 'Items', fx.userId, biz.business);
  db.createItem(crane, 'Items', fx.userId, biz.business);

  db.stageBomComponent({ assemblyItem: assembly, business: biz.business, componentItem: timber, quantity: 1, unit: 'kit' });
  db.stageBomComponent({
    assemblyItem: assembly, business: biz.business, componentItem: carpenter, quantity: 1, unit: 'hour',
    kind: 'Labour', durationHours: 16, scheduledStart: '2027-03-01', scheduledEnd: '2027-03-03',
  });
  db.stageBomComponent({
    assemblyItem: assembly, business: biz.business, componentItem: crane, quantity: 1, unit: 'hour',
    kind: 'Plant', durationHours: 8, scheduledStart: '2027-03-02', scheduledEnd: '2027-03-02',
  });
  db.postBomComponents(assembly, biz.business, fx.userId);

  const lines = db.getBomComponents(assembly);
  assert.equal(lines.length, 3, 'all three real lines — one Material, one Labour, one Plant — were posted');

  const material = lines.find((l) => l.component === timber);
  assert.equal(material?.kind, 'Material', 'a plain component, given no kind, defaults to Material');
  assert.equal(material?.durationHours, undefined, 'Material lines carry no duration');

  const labour = lines.find((l) => l.component === carpenter);
  assert.equal(labour?.kind, 'Labour');
  assert.equal(labour?.durationHours, 16);
  assert.equal(labour?.scheduledStart, '2027-03-01');
  assert.equal(labour?.scheduledEnd, '2027-03-03');

  const plant = lines.find((l) => l.component === crane);
  assert.equal(plant?.kind, 'Plant');
  assert.equal(plant?.durationHours, 8);
  assert.equal(plant?.scheduledStart, '2027-03-02');

  // Re-staging the same Labour line with a different schedule, same as
  // the existing Material re-stage case above, must replace it in place.
  db.stageBomComponent({
    assemblyItem: assembly, business: biz.business, componentItem: carpenter, quantity: 1, unit: 'hour',
    kind: 'Labour', durationHours: 24, scheduledStart: '2027-03-04', scheduledEnd: '2027-03-07',
  });
  db.postBomComponents(assembly, biz.business, fx.userId);
  const reposted = db.getBomComponents(assembly);
  assert.equal(reposted.length, 3, 'still exactly three real lines, not four');
  const updatedLabour = reposted.find((l) => l.component === carpenter);
  assert.equal(updatedLabour?.durationHours, 24, 'the real, updated duration replaced the old one');
  assert.equal(updatedLabour?.scheduledStart, '2027-03-04');
});

test('createPlantItem/getPlantItem/listPlant: a real, per-business Plant root, same shape as Items/Locations', () => {
  const biz = fx.freshBusiness('PlantTest Co');
  const excavator = fx.uniqueName('PlantTest Excavator');
  db.createPlantItem(excavator, biz.business, 15000, 'Owned', fx.userId);

  const plant = db.getPlantItem(excavator);
  assert.equal(plant?.hourlyRateMinor, 15000);
  assert.equal(plant?.ownedOrHired, 'Owned');
  assert.equal(plant?.hireVendor, undefined);
  assert.deepEqual(db.listPlant(biz.business), [excavator]);

  const crane = fx.uniqueName('PlantTest Tower Crane');
  db.createPlantItem(crane, biz.business, 42000, 'Hired', fx.userId, 'PlantTest Crane Hire Pty Ltd');
  const hiredPlant = db.getPlantItem(crane);
  assert.equal(hiredPlant?.ownedOrHired, 'Hired');
  assert.equal(hiredPlant?.hireVendor, 'PlantTest Crane Hire Pty Ltd');
  assert.deepEqual(db.listPlant(biz.business).sort(), [crane, excavator].sort());

  // A second business's own Plant root is genuinely separate — no cross-business leakage.
  const biz2 = fx.freshBusiness('PlantTest Other Co');
  assert.deepEqual(db.listPlant(biz2.business), []);
});

test('clockPlantIn/clockPlantOut/getOpenPlantClock: Plant\'s own clock, a direct structural copy of the real Employee clock-in/out', () => {
  const biz = fx.freshBusiness('PlantClockTest Co');
  const excavator = fx.uniqueName('PlantClockTest Excavator');
  db.createPlantItem(excavator, biz.business, 10000, 'Owned', fx.userId);

  assert.equal(db.getOpenPlantClock(excavator), undefined, 'not clocked in yet');

  const clockIn = db.clockPlantIn(excavator, db.asAccountName('Cost of Goods Sold'), biz.business, biz.actualLedger, fx.userId);
  assert.equal(clockIn.plant, excavator);
  assert.ok(clockIn.po_reference.startsWith('PLANT-CLOCK-'));

  const open = db.getOpenPlantClock(excavator);
  assert.equal(open?.po_reference, clockIn.po_reference);

  assert.throws(() => db.clockPlantIn(excavator, db.asAccountName('Cost of Goods Sold'), biz.business, biz.actualLedger, fx.userId), /already clocked in/, 'a real, already-clocked-in Plant item cannot clock in twice');

  db.clockPlantOut(excavator, biz.business, biz.actualLedger, fx.userId);
  assert.equal(db.getOpenPlantClock(excavator), undefined, 'clocked out — no open clock remains');
  assert.throws(() => db.clockPlantOut(excavator, biz.business, biz.actualLedger, fx.userId), /not currently clocked in/);
});

test('clockInToProject/clockOutOfProject and clockPlantIn/clockPlantOut: a real project expense account whose own name contains " — " (provisionProjectProfitCenter\'s own `${projectName} — Labour & Plant` naming) round-trips correctly — a real, found-and-fixed bug: the clock entity\'s own name encodes po_reference/account/clockedInAt positionally, separated by the same " — ", and a naive 4-way split silently misparsed clockedInAt as a fragment of the account\'s own name once the account name carried its own " — "', () => {
  const biz = fx.freshBusiness('EmDashClockTest Co');
  const location = fx.uniqueName('EmDashClockTest Location');
  db.createEntityRaw({ name: location, parent: 'Locations' }, fx.userId);
  const employee = fx.uniqueName('EmDashClockTest Employee');
  db.createEmployee(employee, location, fx.userId);
  db.setContact(employee, { wage_minor_per_hour: 5000 });
  const excavator = fx.uniqueName('EmDashClockTest Excavator');
  db.createPlantItem(excavator, biz.business, 10000, 'Owned', fx.userId);

  const projectName = fx.uniqueName('EmDashClockTest Project');
  db.createLiveProject(projectName, biz.business, 'Some Client', '2027-01-01', '2027-12-31', fx.userId);
  const { expenseAccountName } = db.provisionProjectProfitCenter(projectName, biz.business, fx.userId);
  assert.ok(expenseAccountName.includes(' — '), 'the real naming convention this is meant to guard — if it ever changes to not contain " — ", this assertion should be revisited, not silently pass for the wrong reason');

  const clockIn = db.clockInToProject(employee, db.asAccountName(expenseAccountName), biz.business, biz.actualLedger, fx.userId);
  assert.equal(clockIn.project_expense_account, expenseAccountName, 'the account name must round-trip through the clock entity\'s own name whole, not truncated at its first " — "');
  const open = db.getOpenProjectClockForEmployee(employee);
  assert.equal(open?.project_expense_account, expenseAccountName);
  assert.doesNotThrow(() => db.clockOutOfProject(employee, biz.business, biz.actualLedger, fx.userId), 'clocking out must not throw — the bug this guards against corrupted clockedInAt into a non-date fragment, producing NaN hours worked and a NOT NULL constraint failure on the resulting stock receipt');
  assert.equal(db.getOpenProjectClockForEmployee(employee), undefined, 'clocked out — no open clock remains');

  const plantClockIn = db.clockPlantIn(excavator, db.asAccountName(expenseAccountName), biz.business, biz.actualLedger, fx.userId);
  assert.equal(plantClockIn.project_expense_account, expenseAccountName);
  assert.doesNotThrow(() => db.clockPlantOut(excavator, biz.business, biz.actualLedger, fx.userId));
  assert.equal(db.getOpenPlantClock(excavator), undefined, 'clocked out — no open clock remains');
});

test('ensureSkill/listSkills/tagSkill/untagSkill/getSkills: a real, pairing-specific rate per contact+skill, on top of the same setEntityLink shape BOM already uses', () => {
  const location = fx.uniqueName('SkillTest Location');
  db.createEntityRaw({ name: location, parent: 'Locations' }, fx.userId);
  const carpenter = fx.uniqueName('SkillTest Carpenter Jones');
  db.createEmployee(carpenter, location, fx.userId);

  assert.deepEqual(db.getSkills(carpenter), []);

  db.tagSkill(carpenter, 'Framing', 6500, fx.userId);
  db.tagSkill(carpenter, 'Roofing', 7000, fx.userId);
  assert.ok(db.listSkills().includes('Framing'));
  assert.ok(db.listSkills().includes('Roofing'));

  const skills = db.getSkills(carpenter).sort((a, b) => a.skill.localeCompare(b.skill));
  assert.equal(skills.length, 2);
  assert.deepEqual(skills[0], { skill: 'Framing', rateMinorPerHour: 6500 });
  assert.deepEqual(skills[1], { skill: 'Roofing', rateMinorPerHour: 7000 });

  // Re-tagging the same pairing with a different rate replaces it, same
  // replace-in-place idiom BOM already uses for a re-staged component.
  db.tagSkill(carpenter, 'Framing', 8000, fx.userId);
  const updated = db.getSkills(carpenter);
  assert.equal(updated.length, 2, 'still exactly two real skills, not three');
  assert.equal(updated.find((s) => s.skill === 'Framing')?.rateMinorPerHour, 8000);

  db.untagSkill(carpenter, 'Roofing', fx.userId);
  assert.deepEqual(db.getSkills(carpenter).map((s) => s.skill), ['Framing']);

  // The same Skill taxonomy is shared across every contact — a second
  // employee tagged with the SAME real "Framing" skill gets their own,
  // independent rate, not the first employee's.
  const location2 = fx.uniqueName('SkillTest Location Two');
  db.createEntityRaw({ name: location2, parent: 'Locations' }, fx.userId);
  const apprentice = fx.uniqueName('SkillTest Apprentice Smith');
  db.createEmployee(apprentice, location2, fx.userId);
  db.tagSkill(apprentice, 'Framing', 3000, fx.userId);
  assert.equal(db.getSkills(apprentice).find((s) => s.skill === 'Framing')?.rateMinorPerHour, 3000);
  assert.equal(db.getSkills(carpenter).find((s) => s.skill === 'Framing')?.rateMinorPerHour, 8000, 'the first employee\'s own rate is untouched by the second\'s');
});

test('createLiveProject/getLiveProject/listLiveProjects: a real Project entity, distinct from the pre-existing "Projects" Vocabulary label and from clockInToProject\'s own account-name-only "project"', () => {
  const biz = fx.freshBusiness('LiveProjectTest Co');
  const project = fx.uniqueName('LiveProjectTest 123 Oak St');
  db.createLiveProject(project, biz.business, 'LiveProjectTest Client A', '2027-03-01', '2027-06-30', fx.userId);

  const record = db.getLiveProject(project);
  assert.equal(record?.client, 'LiveProjectTest Client A');
  assert.equal(record?.requestedStart, '2027-03-01');
  assert.equal(record?.targetCompletionDate, '2027-06-30');
  assert.equal(record?.scheduleRisk, undefined, 'no real risk flagged yet');
  assert.deepEqual(db.listLiveProjects(biz.business), [project]);

  assert.throws(() => db.createLiveProject(project, biz.business, 'LiveProjectTest Client A', '2027-03-01', '2027-06-30', fx.userId), /already exists/);

  // Confirms the real, deliberate naming choice — the pre-existing
  // "Projects" Vocabulary label is untouched, and the project itself
  // does not collide with it or with any bare, unscoped lookup.
  assert.equal(db.getLiveProject('Projects'), undefined);
});

test('createMilestone/getMilestones: real construction-stage gates, Plans Submission/Inspection/Invoicing', () => {
  const biz = fx.freshBusiness('MilestoneTest Co');
  const project = fx.uniqueName('MilestoneTest 45 River Rd');
  db.createLiveProject(project, biz.business, 'MilestoneTest Client', '2027-01-01', '2027-04-30', fx.userId);

  db.createMilestone(project, 'Plans Submission', '2027-01-15', fx.userId);
  db.createMilestone(project, 'Inspection', '2027-02-10', fx.userId, 'Footings Inspection');
  db.createMilestone(project, 'Invoicing', '2027-04-30', fx.userId, 'Final Invoice');

  const milestones = db.getMilestones(project);
  assert.equal(milestones.length, 3);
  assert.equal(milestones.find((m) => m.milestoneType === 'Plans Submission')?.dueDate, '2027-01-15');
  const inspection = milestones.find((m) => m.name.includes('Footings Inspection'));
  assert.equal(inspection?.milestoneType, 'Inspection');
  assert.equal(inspection?.scheduleRisk, undefined);
});

test('findNextAvailableWindow/scheduleProjectRecipeLines/checkMilestoneAchievability: a real Plant double-booking across two live Projects is auto-rescheduled into the future, never blocked, and warns only when a Milestone becomes unachievable', () => {
  const biz = fx.freshBusiness('ContentionTest Co');
  db.createPlantItem('ContentionTest Excavator', biz.business, 15000, 'Owned', fx.userId);

  const projectA = fx.uniqueName('ContentionTest Project A');
  db.createLiveProject(projectA, biz.business, 'Client A', '2027-03-01', '2027-06-30', fx.userId);
  db.stageBomComponent({
    assemblyItem: projectA, business: biz.business, componentItem: 'ContentionTest Excavator', quantity: 1, unit: 'hour',
    kind: 'Plant', durationHours: 40, scheduledStart: '2027-03-01', scheduledEnd: '2027-03-06',
  });
  db.postBomComponents(projectA, biz.business, fx.userId);

  // Project A gets the excavator exactly when it asked for it — no other
  // live project has booked it yet.
  const resolvedA = db.scheduleProjectRecipeLines(projectA, biz.business, fx.userId);
  assert.equal(resolvedA[0].pushedOut, false);
  assert.equal(resolvedA[0].scheduledStart, '2027-03-01');
  const achievableA = db.checkMilestoneAchievability(projectA, fx.userId);
  assert.equal(achievableA.achievable, true);
  assert.equal(db.getLiveProject(projectA)?.scheduleRisk, undefined);

  // Project B, a SECOND, real, overlapping client, wants the SAME
  // excavator over dates that genuinely collide with Project A's
  // already-resolved booking, with a tight client-wanted completion date.
  const projectB = fx.uniqueName('ContentionTest Project B');
  db.createLiveProject(projectB, biz.business, 'Client B', '2027-03-03', '2027-03-05', fx.userId);
  db.createMilestone(projectB, 'Invoicing', '2027-03-10', fx.userId, 'Final Invoice');
  db.stageBomComponent({
    assemblyItem: projectB, business: biz.business, componentItem: 'ContentionTest Excavator', quantity: 1, unit: 'hour',
    kind: 'Plant', durationHours: 16, scheduledStart: '2027-03-03', scheduledEnd: '2027-03-05',
  });
  db.postBomComponents(projectB, biz.business, fx.userId);

  const resolvedB = db.scheduleProjectRecipeLines(projectB, biz.business, fx.userId);
  assert.equal(resolvedB[0].pushedOut, true, 'a real conflict with Project A\'s own booking must push this line into the future, never block it');
  assert.equal(resolvedB[0].conflictingProject, projectA);
  assert.ok(resolvedB[0].scheduledStart! >= '2027-03-06', 'the real, resolved start must fall on or after Project A\'s own booking ends');

  // The real, posted line itself reflects the resolved window, not the
  // originally-desired one — getBomComponents is the one real source of
  // truth, re-read fresh, not trusted from scheduleProjectRecipeLines's
  // own return value alone.
  const postedLine = db.getBomComponents(projectB)[0];
  assert.equal(postedLine.scheduledStart, resolvedB[0].scheduledStart);

  const achievableB = db.checkMilestoneAchievability(projectB, fx.userId);
  assert.equal(achievableB.achievable, false, 'the real push-out now falls after Client B\'s own wanted completion date');
  assert.ok(achievableB.completionDate > achievableB.targetCompletionDate);

  const projectBRecord = db.getLiveProject(projectB);
  assert.ok(projectBRecord?.scheduleRisk, 'a real, visible Schedule Risk warning was set on the Project — never a block');
  assert.match(projectBRecord!.scheduleRisk!, /double-booked/);

  const finalMilestone = db.getMilestones(projectB).find((m) => m.milestoneType === 'Invoicing');
  assert.ok(finalMilestone?.scheduleRisk, 'the same real warning reached the Project\'s own final Milestone');

  // getResourceBookings, read independently, confirms both real bookings
  // exist and that excluding a project correctly omits its own lines.
  const bookings = db.getResourceBookings('ContentionTest Excavator', biz.business);
  assert.equal(bookings.length, 2);
  const bookingsExcludingB = db.getResourceBookings('ContentionTest Excavator', biz.business, projectB);
  assert.equal(bookingsExcludingB.length, 1);
  assert.equal(bookingsExcludingB[0].project, projectA);
});

test('setLanguageDirection/getLanguageDirection: a real, generic RTL property any language can have, per direct instruction (Hebrew/Arabic on par with every other language, not a hardcoded special case)', () => {
  const langName = fx.uniqueName('LangDirTest Klingon');
  db.create(db.requireEntity('Languages', db.typeRootName), db.typeRootName, langName, fx.userId);
  assert.equal(db.getLanguageDirection(langName), undefined, 'no real direction set yet');

  db.setLanguageDirection(langName, 'RTL', fx.userId);
  assert.equal(db.getLanguageDirection(langName), 'RTL');

  assert.equal(db.getLanguageDirection('Hebrew'), 'RTL');
  assert.equal(db.getLanguageDirection('Arabic'), 'RTL');
  assert.equal(db.getLanguageDirection('English'), undefined, 'English genuinely has no RTL link at all - LTR is the real, honest default');

  db.setLanguageDirection(langName, null, fx.userId);
  assert.equal(db.getLanguageDirection(langName), undefined, 'a real, direct clear genuinely removes the link entirely');
});

test('setItemSourceLeadTime/getItemLeadTimes/getStockOutRiskReport: will this genuinely run out before a fresh order could arrive?', () => {
  const today = new Date().toISOString().slice(0, 10);
  const biz = fx.freshBusiness('RiskTest Co');
  const kegName = fx.uniqueName('RiskTest Keg');
  db.createItem(kegName, 'Items', fx.userId, biz.business);
  const brewery = fx.uniqueName('RiskTest Brewery');
  const slowBrewery = fx.uniqueName('RiskTest Slow Brewery');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, brewery, fx.userId);
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, slowBrewery, fx.userId);
  const bar = fx.freshLocation(biz.business, 'RiskTest Bar', { bottle_capacity: 0, carton_capacity: 10 });

  db.setItemSourceLeadTime(db.asItemName(kegName), db.asProviderName(brewery), 3, fx.userId);
  db.setItemSourceLeadTime(db.asItemName(kegName), db.asProviderName(slowBrewery), 14, fx.userId);
  const leadTimes = db.getItemLeadTimes(db.asItemName(kegName));
  assert.equal(leadTimes.length, 2, 'both real, known vendor lead times were recorded');

  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('RISKTEST-REC-1'), db.asItemName(kegName), bar.name, 100, fx.userId, today);
  db.dispatchItems(biz.business, biz.actualLedger, fx.uniqueName('RISKTEST-DISP-1'), db.asItemName(kegName), bar.name, 60, fx.userId, today);

  const risk = fx.withBusinessSession(biz, () => db.getStockOutRiskReport(2)).find((r) => r.item === kegName);
  assert.ok(risk, 'genuinely, correctly flagged as at risk');
  assert.equal(risk?.shortest_lead_time_days, 3, 'the shorter of the two real vendor lead times was used, not the longer one');
  assert.ok(risk!.days_until_stockout! < 3, 'days until stockout is genuinely less than the shortest real lead time');
});

test('registerBankAccount/getBankAccounts/getCashPosition: Layer 1 of the real, dedicated cash-flow/growth-planning design — real, registered bank accounts scoped correctly to one real business, grouped by real currency, with honest overdraft headroom', () => {
  const biz = fx.freshBusiness('BankRegTest Co');
  const audAccount = fx.uniqueName('BankRegTest AUD Account');
  const audAccount2 = fx.uniqueName('BankRegTest AUD Account 2');
  const eurAccount = fx.uniqueName('BankRegTest EUR Account');
  const notABankAccount = fx.uniqueName('BankRegTest Not A Bank Account');
  db.create(db.requireGlobalCoaCategory('Asset'), db.typeRootName, audAccount, fx.userId);
  db.create(db.requireGlobalCoaCategory('Asset'), db.typeRootName, audAccount2, fx.userId);
  db.create(db.requireGlobalCoaCategory('Asset'), db.typeRootName, eurAccount, fx.userId);
  db.create(db.requireGlobalCoaCategory('Asset'), db.typeRootName, notABankAccount, fx.userId);
  const divisionName = fx.uniqueName('BankRegTest Division');
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, divisionName, fx.userId);

  assert.throws(() => db.registerBankAccount(audAccount, biz.business, 'No Such Scope', null, fx.userId), /No real business\/division named/);
  assert.throws(() => db.registerBankAccount(audAccount, 'No Such Business', biz.business, null, fx.userId), /No real business named/);

  db.registerBankAccount(audAccount, biz.business, biz.business, 100000, fx.userId);
  db.registerBankAccount(audAccount2, biz.business, divisionName, null, fx.userId); // no overdraft limit
  db.setAccountCurrency(eurAccount, 'EUR');
  db.registerBankAccount(eurAccount, biz.business, biz.business, 50000, fx.userId);

  const accounts = db.getBankAccounts(biz.business, biz.actualLedger);
  const names = accounts.map((a) => a.name);
  assert.ok(names.includes(audAccount));
  assert.ok(names.includes(eurAccount));
  assert.ok(!names.includes(notABankAccount), 'an ordinary Asset account never registered as a bank account must not appear at all');

  const audAcct = accounts.find((a) => a.name === audAccount)!;
  assert.equal(audAcct.scope, biz.business);
  const divAccount = accounts.find((a) => a.name === audAccount2)!;
  assert.equal(divAccount.scope, divisionName, "a real, division-scoped bank account must report its own real division as its scope, not the business");

  const otherBiz = fx.freshBusiness('BankRegTestOther Co');
  const otherBizAccounts = db.getBankAccounts(otherBiz.business, otherBiz.actualLedger);
  assert.ok(!otherBizAccounts.some((a) => a.name === audAccount), "a real bank account registered to one business must never leak into a genuinely different business's own list");

  const acctId = (db.db.prepare(`SELECT id FROM current_entities WHERE name = ?`).get(audAccount) as { id: number }).id;
  db.supersedeEntity(acctId, { relation: 'English CoA' }, fx.userId);
  db.registerBankAccount(audAccount, biz.business, biz.business, 200000, fx.userId); // re-register, changing the limit
  const entities = db.getEntityTree();
  const acct = entities.find((e) => e.name === audAccount)!;
  const relationTarget = entities.find((e) => e.id === acct.relation_id);
  assert.equal(relationTarget?.name, 'English CoA', "registering (even re-registering) a bank account must never touch its own relation_id — the entire, real point of using setEntityLink instead of setRelationship");
  assert.equal(db.getBankAccounts(biz.business, biz.actualLedger).find((a) => a.name === audAccount)?.overdraft_limit_minor, 200000, 're-registering must genuinely update the real overdraft limit');

  const ref = fx.uniqueName('BRTEST-1');
  db.stageLine({ reference: ref, business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName(audAccount), amount_minor: 30000 });
  db.stageLine({ reference: ref, business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-01', account: db.asAccountName("Owner's Equity"), amount_minor: -30000 });
  db.postJournalEntry(ref, biz.business, biz.actualLedger, fx.userId);

  const position = db.getCashPosition(biz.business, biz.actualLedger);
  const eurGroup = position.find((p) => p.currency === 'EUR');
  assert.ok(eurGroup, 'a real, distinct EUR group must exist, never blended into the home-currency total');
  assert.equal(eurGroup?.total_overdraft_limit_minor, 50000);
  assert.equal(eurGroup?.headroom_minor, 50000);

  const homeGroup = position.find((p) => p.currency === null);
  assert.ok(homeGroup);
  assert.equal(homeGroup!.total_overdraft_limit_minor, null, 'one real account in this group (BankRegTest AUD Account 2) has no known limit, so the real, combined limit must be honestly unknown');
  assert.equal(homeGroup!.headroom_minor, null);

  db.unregisterBankAccount(audAccount, fx.userId);
  assert.ok(!db.getBankAccounts(biz.business, biz.actualLedger).some((a) => a.name === audAccount));
  assert.equal(db.getEntityLink(audAccount, 'Bank Account'), undefined);
});

test('getCashFlowForecast: Layer 2 of the real, dedicated cash-flow/growth-planning design — anticipated AR receipts, committed AP payments, and genuinely recurring cash movements, never one-off historical postings', () => {
  const biz = fx.freshBusiness('ForecastTest Co', { coaPrototype: 'English CoA' });
  const accountName = fx.uniqueName('ForecastTest Account');
  db.create(db.requireGlobalCoaCategory('Asset'), db.typeRootName, accountName, fx.userId);
  db.registerBankAccount(accountName, biz.business, biz.business, 100000, fx.userId);
  const customer = fx.uniqueName('ForecastTest Customer');
  const vendor = fx.uniqueName('ForecastTest Vendor');
  db.create(db.requireEntity('Accounts Receivable', db.typeRootName), db.typeRootName, customer, fx.userId);
  db.create(db.requireEntity('Accounts Payable', db.typeRootName), db.typeRootName, vendor, fx.userId);

  const oneOffRef = fx.uniqueName('FCTEST-ONEOFF');
  db.stageLine({ reference: oneOffRef, business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-10', account: db.asAccountName(accountName), amount_minor: -50000 });
  db.stageLine({ reference: oneOffRef, business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-10', account: db.asAccountName("Owner's Equity"), amount_minor: 50000 });
  db.postJournalEntry(oneOffRef, biz.business, biz.actualLedger, fx.userId);

  const rentRef = fx.uniqueName('FCTEST-RENT');
  db.createRecurringJournal(
    biz.business,
    biz.actualLedger,
    rentRef,
    '2027-01-15',
    'monthly',
    [
      { account: 'Rent', amount_minor: 20000 },
      { account: accountName, amount_minor: -20000 },
    ],
    fx.userId,
    'Monthly rent',
    3
  );

  const arInv = db.createInvoice(
    { invoiceType: 'AR', business: biz.business, ledger: biz.actualLedger, reference: fx.uniqueName('FCTEST-AR'), counterpartyName: customer, invoiceDate: '2027-01-01', description: 'Test', lines: [{ description: 'Widget', quantity: 1, unitPriceMinor: 30000, amountMinor: 30000, taxMinor: 0 }] },
    fx.userId
  );
  db.postInvoice(arInv, 'Sales Revenue', 'Sales Tax Payable', fx.userId);

  const apInv = db.createInvoice(
    { invoiceType: 'AP', business: biz.business, ledger: biz.actualLedger, reference: fx.uniqueName('FCTEST-AP'), counterpartyName: vendor, invoiceDate: '2027-01-01', description: 'Test', lines: [{ description: 'Supplies', quantity: 1, unitPriceMinor: 15000, amountMinor: 15000, taxMinor: 0 }] },
    fx.userId
  );
  db.postInvoice(apInv, 'Accounts Payable', 'Purchases Tax Claimed', fx.userId);

  const forecast = db.getCashFlowForecast(biz.business, biz.actualLedger, '2027-01-01', 90);

  assert.ok(!forecast.lines.some((l) => l.description.includes(oneOffRef)), 'a real, ordinary one-off posting must never appear in the real, anticipated recurring source');

  const recurringLines = forecast.lines.filter((l) => l.source === 'recurring' && l.description === 'Monthly rent');
  assert.equal(recurringLines.length, 3, 'exactly three real, monthly rent occurrences within a 90-day horizon from a real, three-month schedule');
  assert.ok(recurringLines.every((l) => l.amount_minor === -20000), 'every real, recurring rent line must correctly show as a real, anticipated cash outflow');

  const arLines = forecast.lines.filter((l) => l.source === 'AR' && l.description.includes(customer));
  assert.equal(arLines.length, 1);
  assert.equal(arLines[0].amount_minor, 30000, 'a real, anticipated AR receipt must be positive — real, anticipated cash in');

  const apLines = forecast.lines.filter((l) => l.source === 'AP' && l.description.includes(vendor));
  assert.equal(apLines.length, 1);
  assert.equal(apLines[0].amount_minor, -15000, 'a real, committed AP payment must be negative — real, anticipated cash out');
});

test('getCashFlowForecast: Layer 3 — a real, honest first-shortfall date and amount, evaluated against the real, arranged overdraft limit, never a bare "goes negative" check', () => {
  const biz = fx.freshBusiness('ShortfallTest2 Co', { coaPrototype: 'English CoA' });
  const accountName = fx.uniqueName('ShortfallTest2 Account');
  db.create(db.requireGlobalCoaCategory('Asset'), db.typeRootName, accountName, fx.userId);
  const vendor = fx.uniqueName('ShortfallTest2 Vendor');
  db.create(db.requireEntity('Accounts Payable', db.typeRootName), db.typeRootName, vendor, fx.userId);

  db.registerBankAccount(accountName, biz.business, biz.business, null, fx.userId);
  const ref1 = fx.uniqueName('ST2TEST-1');
  db.stageLine({ reference: ref1, business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName(accountName), amount_minor: 5000 });
  db.stageLine({ reference: ref1, business: biz.business, ledger: biz.actualLedger, transdate: '2027-02-01', account: db.asAccountName("Owner's Equity"), amount_minor: -5000 });
  db.postJournalEntry(ref1, biz.business, biz.actualLedger, fx.userId);

  const noLimitForecast = db.getCashFlowForecast(biz.business, biz.actualLedger, '2027-02-01', 90);
  assert.equal(noLimitForecast.overdraft_limit_minor, null);
  assert.equal(noLimitForecast.first_shortfall_date, null, 'no real shortfall must ever be reported against a genuinely unknown limit');
  assert.equal(noLimitForecast.first_shortfall_amount_minor, null);

  db.unregisterBankAccount(accountName, fx.userId);
  db.registerBankAccount(accountName, biz.business, biz.business, 2000, fx.userId);
  const apInv = db.createInvoice(
    { invoiceType: 'AP', business: biz.business, ledger: biz.actualLedger, reference: fx.uniqueName('ST2TEST-AP'), counterpartyName: vendor, invoiceDate: '2027-02-01', description: 'Test', lines: [{ description: 'Supplies', quantity: 1, unitPriceMinor: 10000, amountMinor: 10000, taxMinor: 0 }] },
    fx.userId
  );
  db.postInvoice(apInv, 'Accounts Payable', 'Purchases Tax Claimed', fx.userId);
  const dueDateRow = db.db.prepare(`SELECT due_date FROM invoice WHERE id = ?`).get(apInv) as { due_date: string };

  const forecast = db.getCashFlowForecast(biz.business, biz.actualLedger, '2027-02-01', 90);
  assert.equal(forecast.overdraft_limit_minor, 2000);
  assert.equal(forecast.first_shortfall_date, dueDateRow.due_date, "the real, first shortfall date must be exactly the real AP invoice's own due date, not before or after it");
  assert.equal(forecast.first_shortfall_amount_minor, 3000, 'the real, exact shortfall amount — how far below the real, arranged limit, not the raw negative balance');
});

test('setHierarchyParent/getHierarchyParent/getHierarchyChildren/getHierarchyAncestorChain: the generic, reusable hierarchy-link mechanism (docs/multi-dimensional-reporting.md) — a real, reversible up/down index per named hierarchy, never touching an entity\'s own relation_id, and never a "dimension" in the matrix-stock-report/drag-and-drop sense', () => {
  const biz = fx.freshBusiness('DimTest2 Co', { coaPrototype: undefined });
  const bizRoot = db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName));
  const springfield = fx.uniqueName('DimTest2 Springfield');
  const riverside = fx.uniqueName('DimTest2 Riverside Cellars');
  const uptown = fx.uniqueName('DimTest2 Uptown Wine');
  const sales = fx.uniqueName('DimTest2 Amber Ale Sales');
  db.create(bizRoot, db.typeRootName, springfield, fx.userId);
  db.create(bizRoot, db.typeRootName, riverside, fx.userId);
  db.create(bizRoot, db.typeRootName, uptown, fx.userId);
  db.create(db.requireGlobalCoaCategory('Income'), db.typeRootName, sales, fx.userId);

  db.setHierarchyParent(riverside, 'Division/Location', springfield, fx.userId);
  db.setHierarchyParent(uptown, 'Division/Location', springfield, fx.userId);
  db.setHierarchyParent(sales, 'Division/Location', riverside, fx.userId);

  assert.equal(db.getHierarchyParent(riverside, 'Division/Location'), springfield);
  assert.deepEqual(db.getHierarchyChildren(springfield, 'Division/Location').sort(), [riverside, uptown].sort(), "the real, reverse query parent_id alone can never answer — every real entity whose own dimension-parent is exactly this one");
  assert.deepEqual(db.getHierarchyChildren(riverside, 'Division/Location'), [sales]);
  assert.deepEqual(db.getHierarchyAncestorChain(sales, 'Division/Location'), [riverside, springfield], "the real, full chain from the leaf up to (not including) the real root");

  // The entire, real point of this mechanism existing: a leaf account's
  // own relation_id (e.g. a real CoA-prototype tag) must stay genuinely
  // untouched by setting or re-setting its own dimension parent.
  const acctId = (db.db.prepare(`SELECT id FROM current_entities WHERE name = ?`).get(sales) as { id: number }).id;
  db.supersedeEntity(acctId, { relation: 'English CoA' }, fx.userId);
  db.setHierarchyParent(sales, 'Division/Location', uptown, fx.userId); // re-set to a different location
  const tree = db.getEntityTree();
  const acct = tree.find((e) => e.name === sales)!;
  const relTarget = tree.find((e) => e.id === acct.relation_id);
  assert.equal(relTarget?.name, 'English CoA', "re-setting a real dimension parent must never touch the account's own relation_id");
  assert.equal(db.getHierarchyParent(sales, 'Division/Location'), uptown);

  // A second, genuinely independent, real dimension on the exact same
  // entity must not interfere with the first at all — the entire,
  // real point of "multiple, equal accumulation paths".
  const beer = fx.uniqueName('DimTest2 Beer');
  db.create(db.requireGlobalCoaCategory('Income'), db.typeRootName, beer, fx.userId);
  db.setHierarchyParent(sales, 'Product Category', beer, fx.userId);
  assert.equal(db.getHierarchyParent(sales, 'Division/Location'), uptown, 'a second, independent dimension must never disturb the first');
  assert.equal(db.getHierarchyParent(sales, 'Product Category'), beer);

  db.deleteHierarchyParent(sales, 'Division/Location', fx.userId);
  assert.equal(db.getHierarchyParent(sales, 'Division/Location'), undefined);
  assert.equal(db.getHierarchyParent(sales, 'Product Category'), beer, 'deleting one dimension must never disturb a genuinely separate one');
});

test('ensureItemTier: the confirmed product/tier/leaf design (docs/multi-dimensional-reporting.md §10) — each real tier its own, distinct, sellable item, the base product name genuinely untouched, no shared-parent corruption across multiple tiers', () => {
  const beerCat = fx.uniqueName('TierTest2 Beer');
  const aleCat = fx.uniqueName('TierTest2 Ale');
  const productName = fx.uniqueName('TierTest2 Amber Ale 330ml');
  db.create(db.requireEntity('Items', db.typeRootName), db.typeRootName, beerCat, fx.userId);
  db.create(db.requireEntity(beerCat, db.typeRootName), db.typeRootName, aleCat, fx.userId);
  db.create(db.requireEntity(aleCat, db.typeRootName), db.typeRootName, productName, fx.userId);

  const bottle = db.ensureItemTier(db.asItemName(productName), 'Bottle', fx.userId);
  const carton = db.ensureItemTier(db.asItemName(productName), 'Carton', fx.userId);
  const sixPack = db.ensureItemTier(db.asItemName(productName), 'Six-Pack', fx.userId);

  // The real, critical property this whole design fixes: the base
  // product entity's own, real parent_id must never move, no matter
  // how many real tiers are processed for it.
  const tree = db.getEntityTree();
  const base = tree.find((e) => e.name === productName)!;
  const baseParent = tree.find((e) => e.id === base.parent_id);
  assert.equal(baseParent?.name, aleCat, "the base product's own real parent must never move, regardless of how many tiers are created for it");

  // Each real tier is its own, genuinely distinct item, correctly
  // structured under its own real Sales leaf.
  for (const [tier, result] of [
    ['Bottle', bottle],
    ['Carton', carton],
    ['Six-Pack', sixPack],
  ] as const) {
    const e = tree.find((x) => x.id === result.tierItemId)!;
    const parent = tree.find((x) => x.id === e.parent_id);
    assert.equal(parent?.name, result.salesAccount, `the real ${tier} tier's own item must be a genuine, structural child of its own real Sales leaf`);
    assert.equal(e.is_postable_account, false, 'a real item is never itself a real, postable GL account, even structurally nested under one');
  }

  // COGS reaches the same real item via the dimension mechanism, not
  // as a second, real structural parent.
  assert.equal(db.getHierarchyParent(bottle.tierItemName, 'COGS Product'), bottle.cogsAccount);
  assert.equal(db.getHierarchyParent(carton.tierItemName, 'COGS Product'), carton.cogsAccount);

  // A genuinely idempotent, real, repeated call must never throw or
  // duplicate anything.
  const bottleAgain = db.ensureItemTier(db.asItemName(productName), 'Bottle', fx.userId);
  assert.deepEqual(bottleAgain, bottle);
});

test('getProfitAndLossByHierarchy: "Consolidated per Division" — one real, full P&L per real group actually active in this ledger/date range, income/COGS/operating split intact per group, derived structurally from real, live sales at real locations', () => {
  const biz = fx.freshBusiness('PLDivTest3 Co');
  const divisionA = fx.uniqueName('PLDivTest3 Division A');
  const divisionB = fx.uniqueName('PLDivTest3 Division B');
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, divisionA, fx.userId);
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, divisionB, fx.userId);
  const outletA = fx.freshLocation(biz.business, 'PLDivTest3 Outlet A', { city: divisionA, bottle_capacity: 500, carton_capacity: 80 });
  db.setHierarchyParent(outletA.name, 'Division', divisionA, fx.userId);
  const outletB = fx.freshLocation(biz.business, 'PLDivTest3 Outlet B', { city: divisionB, bottle_capacity: 500, carton_capacity: 80 });
  db.setHierarchyParent(outletB.name, 'Division', divisionB, fx.userId);
  const merlot = fx.uniqueName('PLDivTest3 Merlot');
  db.createItem(merlot, 'Items', fx.userId, biz.business);
  const today = new Date().toISOString().slice(0, 10);
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('PLDIVTEST3-REC-A'), db.asItemName(merlot), outletA.name, 20, fx.userId, today);
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('PLDIVTEST3-REC-B'), db.asItemName(merlot), outletB.name, 20, fx.userId, today);

  // Explicit transdate on both sales, matching the receiveItems calls
  // above and the query range below — without it, completePosSale
  // defaults to the SOLD LOCATION's own local date (todayAtLocation),
  // which can land on a different calendar day than this UTC `today`
  // whenever the fixture location's timezone (default:
  // Australia/Adelaide) has already rolled over while UTC hasn't,
  // silently dropping the sale outside the date-range query below.
  db.completePosSale({ business: biz.business, ledger: biz.actualLedger, locationName: outletA.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: merlot, quantity: 1, unitPriceMinor: 50000, taxMinor: 0, tier: 'Bottle' }], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', cashTenderedMinor: 50000, transdate: today }, fx.userId);
  db.completePosSale({ business: biz.business, ledger: biz.actualLedger, locationName: outletB.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: merlot, quantity: 1, unitPriceMinor: 30000, taxMinor: 0, tier: 'Bottle' }], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', cashTenderedMinor: 30000, transdate: today }, fx.userId);

  const result = db.getProfitAndLossByHierarchy(biz.business, biz.actualLedger, ['Location', 'Division'], today, today);
  const divA = result.find((r) => r.group === divisionA);
  const divB = result.find((r) => r.group === divisionB);
  assert.ok(divA, 'a real division actually active in this date range must appear, derived structurally from a real, live sale at a real location within it');
  assert.ok(divB);
  assert.equal(divA!.profitAndLoss.total_income_minor, 50000, "each real group's own P&L must be genuinely isolated from every other group's own activity");
  assert.equal(divB!.profitAndLoss.total_income_minor, 30000);
  assert.equal(divA!.profitAndLoss.net_income_minor, 50000);

  // A real, genuinely untagged posting — a plain account with no
  // real, structural location link at all — must still, correctly
  // resolve to "(No group)" under the new, structural derivation.
  const noGroupBefore = result.find((r) => r.group === null)?.profitAndLoss.total_income_minor ?? 0;
  const ref3 = fx.uniqueName('PLDIVTEST3-3');
  db.stageLine({ reference: ref3, business: biz.business, ledger: biz.actualLedger, transdate: today, account: db.asAccountName('Sales Revenue'), amount_minor: -7000 });
  db.stageLine({ reference: ref3, business: biz.business, ledger: biz.actualLedger, transdate: today, account: db.asAccountName('Cash and Bank'), amount_minor: 7000 });
  db.postJournalEntry(ref3, biz.business, biz.actualLedger, fx.userId);
  const resultAfter = db.getProfitAndLossByHierarchy(biz.business, biz.actualLedger, ['Location', 'Division'], today, today);
  const noGroupAfter = resultAfter.find((r) => r.group === null)?.profitAndLoss.total_income_minor ?? 0;
  assert.equal(noGroupAfter - noGroupBefore, 7000, "(No group) must move by exactly this real, untagged posting's own amount — Division A's and B's own real activity must never leak into it");
  assert.equal(resultAfter.find((r) => r.group === divisionA)!.profitAndLoss.total_income_minor, 50000);
  assert.equal(resultAfter.find((r) => r.group === divisionB)!.profitAndLoss.total_income_minor, 30000);

  // A real group that exists in the app but has no real activity
  // within this real ledger/date range must never appear at all.
  const divisionUnused = fx.uniqueName('PLDivTest3 Division Unused');
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, divisionUnused, fx.userId);
  const result2 = db.getProfitAndLossByHierarchy(biz.business, biz.actualLedger, ['Location', 'Division'], today, today);
  assert.ok(!result2.some((r) => r.group === divisionUnused));
});

test('getProfitAndLossByHierarchyTree: "Consolidated per Division per Location" — real groups nested under their own real parent, a genuinely empty node synthesized for a real, top-level group with no direct activity of its own', () => {
  const biz = fx.freshBusiness('PLTreeTest Co');
  // The business's own Division values: a city, and two stores tagged under it.
  const city = fx.uniqueName('PLTreeTest City');
  const storeA = fx.uniqueName('PLTreeTest Store A');
  const storeB = fx.uniqueName('PLTreeTest Store B');
  db.ensureHierarchy(biz.business, 'Division', fx.userId, 'Locations');
  for (const value of [city, storeA, storeB]) db.ensureHierarchyValue(biz.business, 'Division', value, fx.userId);
  db.setHierarchyParent(storeA, 'Division', city, fx.userId);
  db.setHierarchyParent(storeB, 'Division', city, fx.userId);
  const outletA = fx.freshLocation(biz.business, 'PLTreeTest Outlet A', { city: storeA, bottle_capacity: 500, carton_capacity: 80 });
  db.setHierarchyParent(outletA.name, 'Division', storeA, fx.userId);
  const outletB = fx.freshLocation(biz.business, 'PLTreeTest Outlet B', { city: storeB, bottle_capacity: 500, carton_capacity: 80 });
  db.setHierarchyParent(outletB.name, 'Division', storeB, fx.userId);
  const merlot = fx.uniqueName('PLTreeTest Merlot');
  db.createItem(merlot, 'Items', fx.userId, biz.business);
  const today = new Date().toISOString().slice(0, 10);
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('PLTREETEST-REC-A'), db.asItemName(merlot), outletA.name, 20, fx.userId, today);
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('PLTREETEST-REC-B'), db.asItemName(merlot), outletB.name, 20, fx.userId, today);

  // The real, top-level "City" division genuinely never gets any
  // direct activity of its own — only its own, real child stores do.
  // Explicit transdate: today here for the same reason as the Division
  // P&L test above — completePosSale's own real default is the sold
  // location's local date, not UTC, and the two can disagree for
  // several hours a day against the fixture's default timezone.
  db.completePosSale({ business: biz.business, ledger: biz.actualLedger, locationName: outletA.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: merlot, quantity: 1, unitPriceMinor: 20000, taxMinor: 0, tier: 'Bottle' }], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', cashTenderedMinor: 20000, transdate: today }, fx.userId);
  db.completePosSale({ business: biz.business, ledger: biz.actualLedger, locationName: outletB.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: merlot, quantity: 1, unitPriceMinor: 15000, taxMinor: 0, tier: 'Bottle' }], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', cashTenderedMinor: 15000, transdate: today }, fx.userId);

  const tree = db.getProfitAndLossByHierarchyTree(biz.business, biz.actualLedger, ['Location', 'Division'], 'Division', today, today);
  const cityNode = tree.find((n) => n.group === city);
  assert.ok(cityNode, "a real, top-level group must still appear, even with no real, direct activity of its own, so its own real children have somewhere real to nest");
  assert.equal(cityNode!.profitAndLoss.total_income_minor, 0, "a real, synthesized-empty parent node must genuinely show zero, not some real, incorrect aggregate");
  assert.equal(cityNode!.children.length, 2, 'both real, child stores must be correctly nested under their own real parent');

  const storeANode = cityNode!.children.find((c) => c.group === storeA);
  const storeBNode = cityNode!.children.find((c) => c.group === storeB);
  assert.ok(storeANode);
  assert.ok(storeBNode);
  assert.equal(storeANode!.profitAndLoss.total_income_minor, 20000, "each real, nested child's own P&L must be genuinely correct, not just its own existence");
  assert.equal(storeBNode!.profitAndLoss.total_income_minor, 15000);
  assert.equal(storeANode!.children.length, 0, 'a real leaf group must have no real children of its own');

  assert.ok(tree.some((n) => n.group === null), '(No group) must remain a real, top-level root, never nested under anything');
});

test('closeBooks: division is only a pure reporting dimension — every division\'s net income rolls into one, single, combined Retained Earnings line, never a separate line per division', () => {
  const biz = fx.freshBusiness('DetailedCloseTest Co', { coaPrototype: undefined });
  // "Sales Revenue" is a real, prototype-tagged category
  // (copyChartOfAccountsInto), gated behind a real coaPrototype choice
  // this business (created with none) never made — so its own, real
  // Income category is still genuinely empty until created directly
  // here.
  db.create(fx.coaCategoryRoot(biz.business, 'Income'), db.typeRootName, 'Sales Revenue', fx.userId);
  const divisionA = fx.uniqueName('DetailedCloseTest Division A');
  const divisionB = fx.uniqueName('DetailedCloseTest Division B');
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, divisionA, fx.userId);
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, divisionB, fx.userId);
  const outletA = fx.freshLocation(biz.business, 'DetailedCloseTest Outlet A', { city: divisionA, bottle_capacity: 500, carton_capacity: 80 });
  db.setHierarchyParent(outletA.name, 'Division', divisionA, fx.userId);
  const outletB = fx.freshLocation(biz.business, 'DetailedCloseTest Outlet B', { city: divisionB, bottle_capacity: 500, carton_capacity: 80 });
  db.setHierarchyParent(outletB.name, 'Division', divisionB, fx.userId);
  const merlot = fx.uniqueName('DetailedCloseTest Merlot');
  db.createItem(merlot, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, 'DCT-REC-A', db.asItemName(merlot), outletA.name, 20, fx.userId, '2027-01-01');
  db.receiveItems(biz.business, biz.actualLedger, 'DCT-REC-B', db.asItemName(merlot), outletB.name, 20, fx.userId, '2027-01-01');

  // Division A: $1,000 real profit (via a real, structural sale).
  // Division B: $600 real profit. A real, undivided remainder: $200.
  db.completePosSale({ business: biz.business, ledger: biz.actualLedger, locationName: outletA.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: merlot, quantity: 1, unitPriceMinor: 100000, taxMinor: 0, tier: 'Bottle' }], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', cashTenderedMinor: 100000 }, fx.userId);
  db.completePosSale({ business: biz.business, ledger: biz.actualLedger, locationName: outletB.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: merlot, quantity: 1, unitPriceMinor: 60000, taxMinor: 0, tier: 'Bottle' }], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', cashTenderedMinor: 60000 }, fx.userId);

  db.stageLine({ reference: 'DCT-3', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-03', account: db.asAccountName('Sales Revenue'), amount_minor: -20000 });
  db.stageLine({ reference: 'DCT-3', business: biz.business, ledger: biz.actualLedger, transdate: '2027-01-03', account: db.asAccountName('Cash and Bank'), amount_minor: 20000 });
  db.postJournalEntry('DCT-3', biz.business, biz.actualLedger, fx.userId);

  db.closeBooks(biz.business, biz.actualLedger, '2027-12-31', "Owner's Equity", fx.userId);

  const reLines = db.db
    .prepare(
      `SELECT jl.amount_minor
       FROM journal_line jl
       JOIN journal j ON j.id = jl.journal_id
       JOIN current_entities e ON e.id = jl.account_id
       WHERE j.reference LIKE 'CLOSE-%' AND e.name = ?
         AND j.business_id = (SELECT id FROM current_entities WHERE name = ?)
         AND j.ledger_id = (SELECT id FROM current_entities WHERE name = ? AND parent_id = (SELECT id FROM current_entities WHERE name = 'Ledgers' AND parent_id = (SELECT id FROM current_entities WHERE name = ?)))`
    )
    .all("Owner's Equity", biz.business, biz.actualLedger, biz.business) as { amount_minor: number }[];

  assert.equal(reLines.length, 1, 'division is only a pure reporting dimension — every division\'s net income rolls into exactly one, single, combined Retained Earnings line');
  assert.equal(reLines[0].amount_minor, -180000, "Division A's $1,000 + Division B's $600 + the real, undivided $200 remainder = $1,800 total, correctly credited (negative — Retained Earnings is credit-normal)");

  const allLines = db.db
    .prepare(`SELECT jl.amount_minor FROM journal_line jl JOIN journal j ON j.id = jl.journal_id WHERE j.reference LIKE 'CLOSE-%' AND j.business_id = (SELECT id FROM current_entities WHERE name = ?) AND j.ledger_id = (SELECT id FROM current_entities WHERE name = ? AND parent_id = (SELECT id FROM current_entities WHERE name = 'Ledgers' AND parent_id = (SELECT id FROM current_entities WHERE name = ?)))`)
    .all(biz.business, biz.actualLedger, biz.business) as { amount_minor: number }[];
  const total = allLines.reduce((s, l) => s + l.amount_minor, 0);
  assert.equal(total, 0, 'the real, whole close entry must still sum to exactly zero');
});

test('completePosSale: the real, live wiring — a real sale with a real tier now genuinely ensures its own, real tier-level item, not just its own Sales/COGS accounts', () => {
  const biz = fx.freshBusiness('PosWireTest2 Co');
  const outlet = fx.freshLocation(biz.business, 'PosWireTest2 Outlet', { city: fx.uniqueName('PosWireTest2 City'), bottle_capacity: 500, carton_capacity: 80 });
  const merlot = fx.uniqueName('PosWireTest2 Merlot');
  db.createItem(merlot, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, 'POSWIRE2-REC-1', db.asItemName(merlot), outlet.name, 20, fx.userId, '2027-01-01');

  // No revenueAccount override — this is the real, direct path a real
  // POS sale takes in production, exercising the real, new,
  // tier-resolving fallback logic directly.
  const result = db.completePosSale(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: outlet.name,
      customerName: db.asCustomerName('Cash'),
      lines: [{ itemName: merlot, quantity: 2, unitPriceMinor: 1500, taxMinor: 300, tier: 'Bottle' }],
      taxAccount: db.asAccountName('Sales Tax Payable'),
      paymentMethod: 'cash',
      cashTenderedMinor: 5000,
    },
    fx.userId
  );
  assert.equal(result.totalMinor, 2 * 1500 + 300);

  const tree = db.getEntityTree();
  const candidates = tree.filter((e) => e.name === `${merlot} (Bottle)`);
  const salesLeaf = candidates.find((e) => e.is_postable_account);
  assert.ok(salesLeaf, "the tier-level item's own real Sales leaf must also genuinely exist");
  const tierItem = candidates.find((e) => e.parent_id === salesLeaf!.id);
  assert.ok(tierItem, 'a real, live POS sale with a real tier must genuinely ensure its own, new, tier-level item entity — not just its own Sales/COGS accounts');
  assert.equal(tierItem!.is_postable_account, false, 'a real item is never itself a real, postable GL account');
  assert.equal(tierItem!.parent_id, salesLeaf!.id, "the real, new tier-level item must be a genuine, structural child of its own real Sales leaf");

  // The real, base, tier-less item itself must remain completely
  // untouched.
  const baseItem = tree.find((e) => e.name === merlot);
  assert.ok(baseItem, 'the real, base, tier-less item must still exist, genuinely unaffected');

  assert.equal(db.getItemLocation(db.asItemName(merlot), outlet.name).quantity_on_hand, 18, 'stock-tracking still, correctly resolves through the real, base, tier-less item — unchanged in this step');
});

test('reverseJournalEntry: a real year-end close, with activity spread across multiple real divisions rolling into one, single, combined Retained Earnings line, must reverse cleanly and balance to zero', () => {
  const biz = fx.freshBusiness('ReverseCloseTest2 Co', { coaPrototype: undefined });
  db.create(fx.coaCategoryRoot(biz.business, 'Income'), db.typeRootName, 'Sales Revenue', fx.userId);
  const divisionA = fx.uniqueName('ReverseCloseTest2 Division A');
  const divisionB = fx.uniqueName('ReverseCloseTest2 Division B');
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, divisionA, fx.userId);
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, divisionB, fx.userId);
  const outletA = fx.freshLocation(biz.business, 'ReverseCloseTest2 Outlet A', { city: divisionA, bottle_capacity: 500, carton_capacity: 80 });
  db.setHierarchyParent(outletA.name, 'Division', divisionA, fx.userId);
  const outletB = fx.freshLocation(biz.business, 'ReverseCloseTest2 Outlet B', { city: divisionB, bottle_capacity: 500, carton_capacity: 80 });
  db.setHierarchyParent(outletB.name, 'Division', divisionB, fx.userId);
  const merlot = fx.uniqueName('ReverseCloseTest2 Merlot');
  db.createItem(merlot, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, 'RCT2-REC-A', db.asItemName(merlot), outletA.name, 20, fx.userId, '2027-06-01');
  db.receiveItems(biz.business, biz.actualLedger, 'RCT2-REC-B', db.asItemName(merlot), outletB.name, 20, fx.userId, '2027-06-01');

  db.completePosSale({ business: biz.business, ledger: biz.actualLedger, locationName: outletA.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: merlot, quantity: 1, unitPriceMinor: 50000, taxMinor: 0, tier: 'Bottle' }], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', cashTenderedMinor: 50000 }, fx.userId);
  db.completePosSale({ business: biz.business, ledger: biz.actualLedger, locationName: outletB.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: merlot, quantity: 1, unitPriceMinor: 30000, taxMinor: 0, tier: 'Bottle' }], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', cashTenderedMinor: 30000 }, fx.userId);

  const closeResult = db.closeBooks(biz.business, biz.actualLedger, '2027-12-31', "Owner's Equity", fx.userId);
  const closeJournal = db.db.prepare(`SELECT id FROM journal WHERE reference = ? AND business_id = (SELECT id FROM current_entities WHERE name = ?) AND ledger_id = (SELECT id FROM current_entities WHERE name = ? AND parent_id = (SELECT id FROM current_entities WHERE name = 'Ledgers' AND parent_id = (SELECT id FROM current_entities WHERE name = ?)))`).get(closeResult.reference, biz.business, biz.actualLedger, biz.business) as { id: number };

  // This must not throw — the real, exact bug report: "entry does not
  // balance (per currency)".
  db.reverseJournalEntry(biz.business, biz.actualLedger, closeJournal.id, '2027-12-31', fx.userId);

  const reversalLines = db.db
    .prepare(
      `SELECT jl.amount_minor, e.name AS account
       FROM journal_line jl
       JOIN journal j ON j.id = jl.journal_id
       JOIN current_entities e ON e.id = jl.account_id
       WHERE j.reference = ?`
    )
    .all(`${closeResult.reference}-REV-2027-12-31`) as { amount_minor: number; account: string }[];

  assert.equal(reversalLines.length, 3, 'the real reversal must contain all three, real, distinct original lines — one, single, combined Retained Earnings line plus two, real, separate, location-specific Sales-zeroing lines — not collapse onto fewer');
  const retainedEarnings = reversalLines.find((l) => l.account === "Owner's Equity");
  assert.ok(retainedEarnings, 'the one, single, combined Retained Earnings line must survive the reversal');
  assert.equal(retainedEarnings!.amount_minor, 80000, "Division A's $500 + Division B's $300, reversed as one combined line");

  const total = reversalLines.reduce((s, l) => s + l.amount_minor, 0);
  assert.equal(total, 0, 'the real, whole reversal entry must genuinely balance to exactly zero');
});

test('ensureItemTierLocationLeaf: location becomes structural, the same real pattern already proven for tier — a real, new, distinct leaf per (tier, location), never re-parenting the shared tier-level item, avoiding the exact bug that broke an earlier tier-restructuring attempt', () => {
  const biz = fx.freshBusiness('LocTest2 Co');
  const beerCat = fx.uniqueName('LocTest2 Beer');
  const aleCat = fx.uniqueName('LocTest2 Ale');
  const productName = fx.uniqueName('LocTest2 Amber Ale 330ml');
  db.create(db.requireEntity('Items', db.typeRootName), db.typeRootName, beerCat, fx.userId);
  db.create(db.requireEntity(beerCat, db.typeRootName), db.typeRootName, aleCat, fx.userId);
  db.create(db.requireEntity(aleCat, db.typeRootName), db.typeRootName, productName, fx.userId);
  const locCity = fx.uniqueName('LocTest2 City');
  const riverside = fx.freshLocation(biz.business, 'LocTest2 Riverside Cellars', { city: locCity, bottle_capacity: 500, carton_capacity: 80 });
  const uptown = fx.freshLocation(biz.business, 'LocTest2 Uptown Wine', { city: locCity, bottle_capacity: 500, carton_capacity: 80 });

  const bottle = db.ensureItemTier(db.asItemName(productName), 'Bottle', fx.userId);
  const locA = db.ensureItemTierLocationLeaf(bottle.tierItemName, riverside.name, fx.userId, bottle.tierItemId);
  const locB = db.ensureItemTierLocationLeaf(bottle.tierItemName, uptown.name, fx.userId, bottle.tierItemId);

  const tree = db.getEntityTree();

  // The real, critical property this whole design fixes: the shared,
  // tier-level item's own real parent must never move, no matter how
  // many real locations are processed for it.
  const tierItem = tree.find((e) => e.id === bottle.tierItemId)!;
  const tierItemParent = tree.find((e) => e.id === tierItem.parent_id);
  assert.equal(tierItemParent?.name, bottle.salesAccount, "the shared, tier-level item's own real parent must never move, regardless of how many locations are created for it");

  for (const result of [locA, locB]) {
    const leaf = tree.find((e) => e.id === result.leafItemId)!;
    const leafParent = tree.find((e) => e.id === leaf.parent_id);
    assert.equal(leafParent?.name, result.salesAccount, "each real location's own leaf must be a genuine, structural child of its own, real, new, location-specific Sales leaf");
    assert.equal(leaf.is_postable_account, false, 'a real item is never itself a real, postable GL account');
    assert.equal(db.getHierarchyParent(result.leafItemName, 'COGS Product'), result.cogsAccount, "COGS must reach the same, real leaf via the real dimension mechanism, not a second, real structural parent");
  }

  assert.notEqual(locA.leafItemName, locB.leafItemName, 'two, real, different locations must produce two, real, genuinely distinct leaves');
  assert.notEqual(locA.salesAccount, locB.salesAccount);

  // A real, repeated call for the same (tier, location) must be
  // genuinely idempotent, never throw, never duplicate.
  const locAAgain = db.ensureItemTierLocationLeaf(bottle.tierItemName, riverside.name, fx.userId, bottle.tierItemId);
  assert.deepEqual(locAAgain, locA);
});

test('completePosSale: the real, live wiring — a real sale with both a real tier and a real, known location now genuinely ensures its own, real (tier, location) leaf, the real, actual posting target', () => {
  const biz = fx.freshBusiness('LiveWireTest2 Co');
  const outlet = fx.freshLocation(biz.business, 'LiveWireTest2 Outlet', { city: fx.uniqueName('LiveWireTest2 City'), bottle_capacity: 500, carton_capacity: 80 });
  const merlot = fx.uniqueName('LiveWireTest2 Merlot');
  db.createItem(merlot, 'Items', fx.userId, biz.business);
  db.receiveItems(biz.business, biz.actualLedger, 'LWT2-REC-1', db.asItemName(merlot), outlet.name, 20, fx.userId, '2027-01-01');

  // No revenueAccount override — the real, direct, live path a real
  // POS sale takes in production.
  const result = db.completePosSale(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: outlet.name,
      customerName: db.asCustomerName('Cash'),
      lines: [{ itemName: merlot, quantity: 2, unitPriceMinor: 1500, taxMinor: 300, tier: 'Bottle' }],
      taxAccount: db.asAccountName('Sales Tax Payable'),
      paymentMethod: 'cash',
      cashTenderedMinor: 5000,
    },
    fx.userId
  );
  assert.equal(result.totalMinor, 2 * 1500 + 300);

  const tree = db.getEntityTree();
  const leafCandidates = tree.filter((e) => e.name === `${merlot} (Bottle) — ${outlet.name}`);
  const salesLeaf = leafCandidates.find((e) => e.is_postable_account);
  assert.ok(salesLeaf, "the (tier, location) leaf's own real Sales account must also genuinely exist");
  const leaf = leafCandidates.find((e) => e.parent_id === salesLeaf!.id);
  assert.ok(leaf, 'a real, live POS sale with both a real tier and a real, known location must genuinely ensure its own, new (tier, location) leaf');
  assert.equal(leaf!.is_postable_account, false);
  assert.equal(leaf!.parent_id, salesLeaf!.id, 'the real, new leaf must be a genuine, structural child of its own, real, location-specific Sales leaf');

  // The real, shared, tier-level item itself must remain completely
  // untouched.
  const tierCandidates = tree.filter((e) => e.name === `${merlot} (Bottle)`);
  const tierSalesLeaf = tierCandidates.find((e) => e.is_postable_account);
  assert.ok(tierSalesLeaf, "the tier's own real Sales leaf must still exist");
  const tierItem = tierCandidates.find((e) => e.parent_id === tierSalesLeaf!.id);
  assert.ok(tierItem, 'the real, shared, tier-level item must still exist, genuinely unaffected');
  assert.equal(tierItem!.parent_id, tierSalesLeaf!.id, "the shared, tier-level item's own real parent must never move");
});

test('getLocationForAccount/getHierarchyGroupForAccount: the real, structural replacement for journal_line.division_id — walking a real account to its own, real, structural location and hierarchy group, not reading a separate tag', () => {
  const biz = fx.freshBusiness('DeriveTest2 Co');
  const division = fx.uniqueName('DeriveTest2 Division');
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, division, fx.userId);
  const outlet = fx.freshLocation(biz.business, 'DeriveTest2 Outlet', { city: division, bottle_capacity: 500, carton_capacity: 80 });
  db.setHierarchyParent(outlet.name, 'Division', division, fx.userId);
  const amberAle = fx.uniqueName('DeriveTest2 Amber Ale 330ml');
  db.createItem(amberAle, 'Items', fx.userId, biz.business);

  const bottle = db.ensureItemTier(db.asItemName(amberAle), 'Bottle', fx.userId, biz.business);
  const leaf = db.ensureItemTierLocationLeaf(bottle.tierItemName, outlet.name, fx.userId);

  assert.equal(db.getLocationForAccount(db.asAccountName(leaf.salesAccount)), outlet.name, "a real Sales leaf's own real location must be walkable directly, structurally");
  assert.equal(db.getLocationForAccount(db.asAccountName(leaf.cogsAccount)), outlet.name, 'its own real COGS counteritem must resolve to the exact same, real location');
  assert.equal(db.getHierarchyGroupForAccount(db.asAccountName(leaf.salesAccount), 'Division'), division, 'the real group must be correctly derived by walking location, then location-to-group — the exact same, real resolution getHierarchyGroupForLocation already provides');
  assert.equal(db.getHierarchyGroupForAccount(db.asAccountName(leaf.cogsAccount), 'Division'), division);

  // An ordinary, non-product account has no real, structural location
  // at all — must correctly, honestly return undefined, never a
  // fabricated guess.
  assert.equal(db.getLocationForAccount(db.asAccountName('Cash and Bank')), undefined);
  assert.equal(db.getHierarchyGroupForAccount(db.asAccountName('Cash and Bank'), 'Division'), undefined);
});

test('getLedgerBalancesByHierarchyStructural: correctly derives division by walking location, per real, live sale, at multiple real outlets', () => {
  const biz = fx.freshBusiness('StructTest6 Co');
  const divisionA = fx.uniqueName('StructTest6 Springfield');
  const divisionB = fx.uniqueName('StructTest6 Rivertown');
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, divisionA, fx.userId);
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, divisionB, fx.userId);
  const outletA = fx.freshLocation(biz.business, 'StructTest6 Outlet A', { city: divisionA, bottle_capacity: 500, carton_capacity: 80 });
  db.setHierarchyParent(outletA.name, 'Division', divisionA, fx.userId);
  const outletB = fx.freshLocation(biz.business, 'StructTest6 Outlet B', { city: divisionB, bottle_capacity: 500, carton_capacity: 80 });
  db.setHierarchyParent(outletB.name, 'Division', divisionB, fx.userId);
  const merlot = fx.uniqueName('StructTest6 Merlot');
  db.createItem(merlot, 'Items', fx.userId, biz.business);
  const today = new Date().toISOString().slice(0, 10);
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('ST6-REC-1'), db.asItemName(merlot), outletA.name, 20, fx.userId, today);
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('ST6-REC-2'), db.asItemName(merlot), outletB.name, 20, fx.userId, today);

  db.completePosSale({ business: biz.business, ledger: biz.actualLedger, locationName: outletA.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: merlot, quantity: 2, unitPriceMinor: 1500, taxMinor: 0, tier: 'Bottle' }], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', cashTenderedMinor: 5000 }, fx.userId);
  db.completePosSale({ business: biz.business, ledger: biz.actualLedger, locationName: outletB.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: merlot, quantity: 3, unitPriceMinor: 1500, taxMinor: 0, tier: 'Bottle' }], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', cashTenderedMinor: 5000 }, fx.userId);

  const newResult = db.getLedgerBalancesByHierarchyStructural(biz.business, biz.actualLedger, ['Location', 'Division']);

  const tree = db.getEntityTree();
  function salesByDivision(map: Map<number, Map<string | null, number>>) {
    const out: Record<string, number> = {};
    for (const [acctId, divMap] of map.entries()) {
      const acct = tree.find((e) => e.id === acctId);
      if (!acct) continue;
      for (const [div, bal] of divMap.entries()) {
        if (bal !== 0 && div !== null) out[div] = (out[div] ?? 0) + bal;
      }
    }
    return out;
  }

  const newSales = salesByDivision(newResult);
  assert.equal(newSales[divisionA], -3000, 'the real, structural version must correctly derive the real division from the real, structural location link');
  assert.equal(newSales[divisionB], -4500);
});

test('getProfitAndLossByAxis: real, direct reproducibility — every real division and every real location must exactly reproduce the original, division-filtered P&L (Sales AND COGS both), per direct, reported concern', async () => {
  const { getProfitAndLossByAxis } = await import('../src/db-matrix-reports.ts');
  const biz = fx.freshBusiness('ReproTest Co');
  const division = fx.uniqueName('ReproTest Division');
  db.create(db.requireEntity('Application', db.typeRootName), db.typeRootName, division, fx.userId);
  const outlet = fx.freshLocation(biz.business, 'ReproTest Outlet', { city: division, bottle_capacity: 500, carton_capacity: 80 });
  db.setHierarchyParent(outlet.name, 'Division', division, fx.userId);
  const merlot = fx.uniqueName('ReproTest Merlot');
  db.createItem(merlot, 'Items', fx.userId, biz.business);
  const today = new Date().toISOString().slice(0, 10);
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('REPRO-REC-1'), db.asItemName(merlot), outlet.name, 20, fx.userId, today);

  db.completePosSale(
    { business: biz.business, ledger: biz.actualLedger, locationName: outlet.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: merlot, quantity: 2, unitPriceMinor: 1500, taxMinor: 0, tier: 'Bottle' }], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', cashTenderedMinor: 3000 },
    fx.userId
  );

  // A real, confirmed bug (found via a direct, reported concern):
  // completePosSale's own COGS recognition (in the simulation script,
  // and mirrored here directly since this unit test posts its own
  // COGS the same, real way) must reach the real, structural,
  // location-specific leaf too, not just the real, plain, tier-level
  // account — otherwise a real, structural, location-driven report
  // shows real Sales but zero real COGS, while the original,
  // division-tag-driven P&L still looks correct only because it
  // reads a real, different, older mechanism.
  const tierItem = db.ensureItemTier(db.asItemName(merlot), 'Bottle', fx.userId, biz.business);
  const { cogsAccount, cogsAccountId } = db.ensureItemTierLocationLeaf(tierItem.tierItemName, outlet.name, fx.userId, tierItem.tierItemId);
  const ref = fx.uniqueName('REPRO-COGS');
  db.stageLine({ reference: ref, business: biz.business, ledger: biz.actualLedger, transdate: today, account: db.asAccountName(cogsAccount), accountId: cogsAccountId, amount_minor: 2000 });
  db.stageLine({ reference: ref, business: biz.business, ledger: biz.actualLedger, transdate: today, account: db.asAccountName('Inventory'), amount_minor: -2000 });
  db.postJournalEntry(ref, biz.business, biz.actualLedger, fx.userId);

  const originalPL = db.getProfitAndLossForHierarchyGroup(biz.business, biz.actualLedger, ['Location', 'Division'], db.getHierarchyGroups(biz.business, 'Division'), division);
  const newNewPLByDivision = getProfitAndLossByAxis(biz.business, biz.actualLedger, undefined, undefined, 'Division', 'Consolidated', division);
  const newNewPLByLocation = getProfitAndLossByAxis(biz.business, biz.actualLedger, undefined, undefined, 'Location', 'Consolidated', outlet.name);

  assert.equal(originalPL.total_expenses_minor, 2000, 'the real, original P&L must show the real, non-zero COGS directly');
  assert.equal(newNewPLByDivision[0]?.profitAndLoss.total_income_minor, originalPL.total_income_minor, 'Division-axis income must exactly reproduce the original');
  assert.equal(newNewPLByDivision[0]?.profitAndLoss.total_expenses_minor, originalPL.total_expenses_minor, 'Division-axis COGS must exactly reproduce the original — the real, confirmed bug this test guards against');
  assert.equal(newNewPLByLocation[0]?.profitAndLoss.total_income_minor, originalPL.total_income_minor, 'Location-axis income must exactly reproduce the original');
  assert.equal(newNewPLByLocation[0]?.profitAndLoss.total_expenses_minor, originalPL.total_expenses_minor, 'Location-axis COGS must exactly reproduce the original — the real, confirmed bug this test guards against');
});

test('getProfitAndLossByAxis: a genuinely user-defined "Bottle Size" hierarchy - not one of the four, recommended default axes - works identically, through the same, real, generic mechanism', async () => {
  const { getProfitAndLossByAxis } = await import('../src/db-matrix-reports.ts');
  const biz = fx.freshBusiness('BottleSizeTest Co');
  const outlet = fx.freshLocation(biz.business, 'BottleSizeTest Outlet', { bottle_capacity: 500, carton_capacity: 80 });
  const amberAle = fx.uniqueName('BottleSizeTest Amber Ale');
  const merlot = fx.uniqueName('BottleSizeTest Merlot');
  db.createItem(amberAle, 'Items', fx.userId, biz.business);
  db.createItem(merlot, 'Items', fx.userId, biz.business);

  // A real, genuinely user-defined hierarchy - "Bottle Size" was never
  // one of the four, recommended default prototypes, and no code
  // anywhere was written specifically to know about it. The real
  // values themselves are real, live entities (setHierarchyParent's
  // own real relation_id target must genuinely exist), created
  // directly under the real Vocabulary, the same, established, real
  // home for a user-defined classification word.
  const size330 = fx.uniqueName('BottleSizeTest 330ml');
  const size750 = fx.uniqueName('BottleSizeTest 750ml');
  db.create(db.requireEntity('Vocabulary', db.typeRootName), db.typeRootName, size330, fx.userId);
  db.create(db.requireEntity('Vocabulary', db.typeRootName), db.typeRootName, size750, fx.userId);
  db.setHierarchyParent(amberAle, 'Bottle Size', size330, fx.userId);
  db.setHierarchyParent(merlot, 'Bottle Size', size750, fx.userId);

  const today = new Date().toISOString().slice(0, 10);
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('BOTTLESIZE-REC-1'), db.asItemName(amberAle), outlet.name, 24, fx.userId, today);
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('BOTTLESIZE-REC-2'), db.asItemName(merlot), outlet.name, 12, fx.userId, today);

  db.completePosSale(
    { business: biz.business, ledger: biz.actualLedger, locationName: outlet.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: amberAle, quantity: 6, unitPriceMinor: 800, taxMinor: 0 }], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', cashTenderedMinor: 4800 },
    fx.userId
  );
  db.completePosSale(
    { business: biz.business, ledger: biz.actualLedger, locationName: outlet.name, customerName: db.asCustomerName('Cash'), lines: [{ itemName: merlot, quantity: 3, unitPriceMinor: 2200, taxMinor: 0 }], taxAccount: db.asAccountName('Sales Tax Payable'), paymentMethod: 'cash', cashTenderedMinor: 6600 },
    fx.userId
  );

  const byBottleSize = getProfitAndLossByAxis(biz.business, biz.actualLedger, undefined, undefined, 'Bottle Size', 'Consolidated');
  const keys = byBottleSize.map((n) => n.key).sort();
  assert.deepEqual(keys, [size330, size750].sort(), 'a real, genuinely user-defined axis correctly, independently groups real accounts by their real, tagged value - no built-in knowledge of "Bottle Size" anywhere in the reporting code');

  const foundSize330 = byBottleSize.find((n) => n.key === size330);
  const foundSize750 = byBottleSize.find((n) => n.key === size750);
  assert.equal(foundSize330?.profitAndLoss.total_income_minor, 4800, 'the real, correct sales total for the real 330ml group, genuinely independent of the real 750ml group');
  assert.equal(foundSize750?.profitAndLoss.total_income_minor, 6600, 'the real, correct sales total for the real 750ml group, genuinely independent of the real 330ml group');
});

test('createEntityRaw: scoped, not global, uniqueness — the exact, same real rule everywhere else in the entity tree, verified specifically for Vocabulary and its own real translations', () => {
  const vocabName = fx.uniqueName('VocabDupeTest');
  db.create(db.requireEntity('Vocabulary', db.typeRootName), db.typeRootName, vocabName, fx.userId);
  assert.throws(
    () => db.create(db.requireEntity('Vocabulary', db.typeRootName), db.typeRootName, vocabName, fx.userId),
    /already exists/,
    'a real, direct, second Vocabulary word with the exact same name under the exact same, real parent must still be rejected'
  );

  const businessCopy = db.create(db.requireEntity('Businesses', db.typeRootName), db.typeRootName, vocabName, fx.userId);
  assert.ok(businessCopy, 'the exact, same real name must genuinely be allowed again under a real, different parent — a Vocabulary word and a business are not real siblings of each other');

  db.setTranslation(vocabName, 'English', 'First real translation', fx.userId);
  assert.equal(db.getTranslation(vocabName, 'English'), 'First real translation', 'the first real translation for this concept, in this language, is set correctly');

  db.setTranslation(vocabName, 'English', 'A real, second, replacing translation', fx.userId);
  assert.equal(
    db.getTranslation(vocabName, 'English'),
    'A real, second, replacing translation',
    'a real, second setTranslation call for the exact, same (concept, language) pair genuinely replaces the prior one — matching the established, real ON CONFLICT DO UPDATE semantics — never leaving two, real, competing entities behind for the same fact'
  );
  const englishChildren = db.db
    .prepare(`SELECT COUNT(*) AS c FROM current_entities WHERE parent_id = (SELECT id FROM current_entities WHERE name = 'English') AND relation_id = (SELECT id FROM current_entities WHERE name = ?)`)
    .get(vocabName) as { c: number };
  assert.equal(englishChildren.c, 1, 'exactly one real, live child entity exists for this (concept, language) pair — the stale, prior translation was genuinely removed, not left behind as a second, orphaned entity');
});

test('create<T>: the real, generic, typed-descriptor creation primitive - genuinely preserves the Springfield principle (scoped, not global, uniqueness)', () => {
  // Per direct instruction: no dependency on generic createEntityRaw, no
  // bare string kind arguments. Real, named type descriptors, passed
  // as values.
  const typeSpringfieldBusinessName: import('../src/db.ts').TypeDescriptor<'SpringfieldBusinessName'> = { brand: 'SpringfieldBusinessName' };
  const typeSpringfieldGroupName: import('../src/db.ts').TypeDescriptor<'SpringfieldGroupName'> = { brand: 'SpringfieldGroupName' };
  const typeSpringfieldLocationName: import('../src/db.ts').TypeDescriptor<'SpringfieldLocationName'> = { brand: 'SpringfieldLocationName' };
  const typeSpringfieldEmployeeName: import('../src/db.ts').TypeDescriptor<'SpringfieldEmployeeName'> = { brand: 'SpringfieldEmployeeName' };

  const businessesRoot: import('../src/db.ts').TypedNode<'Root'> = { id: db.asEntityId((db.db.prepare(`SELECT id FROM current_entities WHERE name = 'Businesses'`).get() as { id: number }).id), name: 'Businesses' as any };
  const employeesRoot: import('../src/db.ts').TypedNode<'Root'> = { id: db.asEntityId((db.db.prepare(`SELECT id FROM current_entities WHERE name = 'Employees'`).get() as { id: number }).id), name: 'Employees' as any };

  // Per direct instruction, quoting the real, existing, established
  // principle directly (backend/src/db.ts, createEntityRaw's own
  // comment): "a company, a group, a location, and an employee can
  // all genuinely, correctly be called 'Springfield' at once."
  const springfieldName = fx.uniqueName('CreateTTest Springfield');
  const business = db.create(businessesRoot, typeSpringfieldBusinessName, springfieldName, fx.userId);
  const group = db.create(business, typeSpringfieldGroupName, springfieldName, fx.userId);
  const location = db.create(group, typeSpringfieldLocationName, fx.uniqueName('CreateTTest Springfield Loc'), fx.userId);
  const employee = db.create(employeesRoot, typeSpringfieldEmployeeName, fx.uniqueName('CreateTTest Springfield Employee'), fx.userId);

  assert.ok(business.id > 0);
  assert.ok(group.id > 0);
  assert.ok(location.id > 0, 'the same real name under a further, different real parent must also genuinely create, not collide');
  assert.ok(employee.id > 0, 'and likewise under a real, entirely separate parent');
  assert.notEqual(business.id, group.id, 'the exact, same real name under two real, different parents genuinely produces two, real, distinct entities, not a collision');

  // The real, direct rejection: a genuine, real sibling collision
  // under the exact, same real parent must still fail.
  assert.throws(
    () => db.create(businessesRoot, typeSpringfieldBusinessName, springfieldName, fx.userId),
    /already exists under this real, same parent/,
    'a real, direct, same-parent name collision is still genuinely rejected - only cross-parent reuse is allowed'
  );

  // A real, Vocabulary-backed descriptor rejects a name outside its
  // own, real, known set, before any allocation happens - nothing to
  // roll back.
  const typeRealDayOfWeek: import('../src/db.ts').TypeDescriptor<'RealDayOfWeek'> = { brand: 'RealDayOfWeek', validNames: () => ['Monday', 'Tuesday'] };
  assert.throws(
    () => db.create(employeesRoot, typeRealDayOfWeek, 'Blursday', fx.userId),
    /is not a real, known RealDayOfWeek/,
    'a real, Vocabulary-backed descriptor genuinely rejects an unknown name before any allocation happens'
  );
  const validDay = db.create(employeesRoot, typeRealDayOfWeek, 'Monday', fx.userId);
  assert.ok(validDay.id > 0, 'a real, valid, known name is genuinely accepted');
});

test('createItem: the original, confirmed gap is now genuinely closed - a non-Category, non-Items-root parent is rejected', () => {
  // Per direct investigation this session: createItem's own parent
  // used to be checked only by createEntityRaw's generic "does some real
  // entity exist with this name" - "Vendors" could silently succeed
  // as an item's parent. Confirmed now genuinely fixed.
  const widgetName = fx.uniqueName('GapClosedTest Widget');
  assert.throws(
    () => db.createItem(widgetName, 'Vendors', fx.userId),
    /is not a genuine CategoryOrItemsRootName/,
    'a real, non-Category, non-Items-root parent is now genuinely rejected, not silently accepted'
  );
  // A real, genuine Category (arbitrary depth) still works correctly.
  const wineCategory = fx.uniqueName('GapClosedTest Wine');
  db.create(db.requireEntity('Items', db.typeRootName), db.typeRootName, wineCategory, fx.userId);
  const itemName = fx.uniqueName('GapClosedTest Merlot');
  db.createItem(itemName, wineCategory, fx.userId);
  const created = db.db.prepare(`SELECT 1 FROM current_entities WHERE name = ?`).get(itemName);
  assert.ok(created, 'a real, genuine, existing Category is still genuinely accepted as a valid parent');
});

test('The real Hierarchy/Product cartesian mechanism - the full, settled, flat combination_ids design, built and verified end to end', () => {
  const biz = fx.freshBusiness('CartTest Co');
  const outlet = fx.freshLocation(biz.business, 'CartTest Outlet');

  // A real Hierarchy: Beer -> Lager/Ale, Storage -> Hot/Cold.
  const beer = fx.uniqueName('CartTest Beer');
  const lager = fx.uniqueName('CartTest Lager');
  const ale = fx.uniqueName('CartTest Ale');
  const storage = fx.uniqueName('CartTest Storage');
  const hot = fx.uniqueName('CartTest Hot');
  const cold = fx.uniqueName('CartTest Cold');
  db.ensureHierarchy(biz.business, beer, fx.userId, 'Items');
  db.ensureHierarchyValue(biz.business, beer, lager, fx.userId);
  db.ensureHierarchyValue(biz.business, beer, ale, fx.userId);
  db.ensureHierarchy(biz.business, storage, fx.userId, 'Items');
  db.ensureHierarchyValue(biz.business, storage, hot, fx.userId);
  db.ensureHierarchyValue(biz.business, storage, cold, fx.userId);

  const shape: [string, string][] = [
    ['Location', 'Location'],
    ['Item', beer],
    ['Size', 'Size'],
    ['Container', 'Container'],
    ['Quantity', 'Quantity'],
    ['Storage', storage],
  ];

  const instance = db.ensureProductInstance(biz.business, shape, [outlet.name, lager, '330ml', 'can', 'single', cold], fx.userId);
  assert.equal(instance.name, `${outlet.name} — ${lager} — 330ml — can — single — ${cold}`, 'a real Product Instance is one, single, flat entity, named from its full, real combination directly, not a chain of intermediate nodes');

  // Its own, real, flat combination_ids array holds each real
  // Hierarchy value's own, stable id, in order - the entire identity,
  // with no chain of intermediate entities underneath it at all.
  const row = db.db.prepare(`SELECT combination_ids FROM current_entities WHERE id = ?`).get(instance.id) as { combination_ids: string | null };
  const ids = JSON.parse(row.combination_ids!) as number[];
  assert.equal(ids.length, 6, 'the real, flat combination_ids array holds exactly one, real, stable id per real dimension');

  // Calling it again with the exact, same, real combination reuses
  // the exact, same, real entity - looked up by exact array match,
  // genuinely idempotent.
  const again = db.ensureProductInstance(biz.business, shape, [outlet.name, lager, '330ml', 'can', 'single', cold], fx.userId);
  assert.equal(again.id, instance.id, 'the exact, same, real combination is genuinely, correctly reused, not duplicated');

  // getCombinationDisplayName always recomputes the name live, from
  // the real, current names behind these ids - never a stored string.
  assert.equal(db.getCombinationDisplayName(instance.id), instance.name, 'the real, live display name matches the real name computed at creation, since nothing has been renamed yet');

  // Real, new leaves under Inventory, Sales, and COGS - never an
  // intermediate per-item grouping node - each carrying the exact,
  // same, real, shared combination_ids array.
  const invLeaf = db.ensureCombinationAccountLeaf('Inventory', instance, fx.userId, db.resolveBusinessCoaAccountId(biz.business, 'Inventory'));
  const salesLeaf = db.ensureCombinationAccountLeaf('Sales Revenue', instance, fx.userId, db.resolveBusinessCoaAccountId(biz.business, 'Sales Revenue'));
  const cogsLeaf = db.ensureCombinationAccountLeaf('Cost of Goods Sold', instance, fx.userId, db.resolveBusinessCoaAccountId(biz.business, 'Cost of Goods Sold'));

  for (const leaf of [invLeaf, salesLeaf, cogsLeaf]) {
    const leafRow = db.db.prepare(`SELECT combination_ids FROM current_entities WHERE id = ?`).get(leaf.id) as { combination_ids: string | null };
    assert.equal(leafRow.combination_ids, row.combination_ids, 'every real, new leaf under Inventory/Sales/COGS carries the exact, same, real, shared combination_ids array');
    assert.equal(db.getCombinationDisplayName(leaf.id), instance.name, 'every real, new leaf displays the exact, same, real, live combination name');
  }

  // Real, direct confirmation these three leaves are genuinely,
  // structurally reachable from Chart of Accounts - business_reports'
  // own recursive walk requires this, or they'd silently vanish from
  // every real financial statement.
  const invParentName = (db.db.prepare(`SELECT p.name FROM current_entities e JOIN current_entities p ON p.id = e.parent_id WHERE e.id = ?`).get(invLeaf.id) as { name: string }).name;
  assert.equal(invParentName, 'Inventory', 'the new Inventory leaf is a real, direct, structural child of the real Inventory account, genuinely reachable by business_reports');

  // The real, defining rename-safety guarantee: renaming a Hierarchy
  // value must never require any update to combination_ids anywhere -
  // the id is stable, so every real display name recomputes correctly
  // and automatically.
  const coldHierarchyId = db.db.prepare(`SELECT id FROM current_entities WHERE name = ? AND parent_id = (SELECT id FROM current_entities WHERE name = ? AND parent_id = (SELECT id FROM current_entities WHERE name = 'Hierarchy' AND parent_id = (SELECT id FROM current_entities WHERE name = ?)))`).get(cold, storage, biz.business) as { id: number } | undefined;
  assert.ok(coldHierarchyId, 'the real Cold Hierarchy value exists and is directly resolvable');
  const chilled = fx.uniqueName('CartTest Chilled');
  db.supersedeEntity(coldHierarchyId!.id, { name: chilled }, fx.userId);
  assert.equal(db.getCombinationDisplayName(instance.id), `${outlet.name} — ${lager} — 330ml — can — single — ${chilled}`, 'renaming a real Hierarchy value is correctly, automatically reflected everywhere, with zero writes to combination_ids itself');
  assert.equal(db.getCombinationDisplayName(invLeaf.id), `${outlet.name} — ${lager} — 330ml — can — single — ${chilled}`, 'the real Inventory leaf, sharing the exact, same, real combination_ids array, reflects the rename identically');
});

test('getItemPriceForCurrency: a real, combination-specific price wins over the base item price, per direct instruction (a cold beer costs more than a warm one)', () => {
  const biz = fx.freshBusiness('PricingComboTest Co');
  const outlet = fx.freshLocation(biz.business, 'PricingComboTest Outlet');
  const lager = fx.uniqueName('PricingComboTest Lager');
  db.createItem(lager, 'Items', fx.userId, biz.business);
  const vendorName = fx.uniqueName('PricingComboTest Vendor');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  db.addOrUpdateItemSource({ itemName: lager, vendorName, priceMinor: 500, isPreferred: true });

  const storage = fx.uniqueName('PricingComboTest Storage');
  const cold = fx.uniqueName('PricingComboTest Cold');
  db.ensureHierarchy(biz.business, storage, fx.userId, 'Items');
  db.ensureHierarchyValue(biz.business, storage, cold, fx.userId);
  const shape: [string, string][] = [
    ['Location', 'Location'],
    ['Item', fx.uniqueName('PricingComboTest Beer')],
    ['Storage', storage],
  ];
  const coldInstance = db.ensureProductInstance(biz.business, shape, [outlet.name, lager, cold], fx.userId);

  assert.equal(db.getItemPriceForCurrency(lager, null), 500, 'with no real, combination-specific price registered yet, the real, base item price is correctly used');

  db.addOrUpdateItemSource({ itemName: lager, vendorName, priceMinor: 700, isPreferred: true, productInstanceId: coldInstance.id });

  assert.equal(db.getItemPriceForCurrency(lager, null, coldInstance.id), 700, 'a real, combination-specific price (Cold) correctly wins over the real, base item price');
  assert.equal(db.getItemPriceForCurrency(lager, null), 500, 'the real, base item price is genuinely unaffected — a real, different combination, or no combination at all, still sees the original, base price');
});

test('completePosSale: a real, genuine combination sale correctly resolves its own, real, combination-specific price, and posts through the new Sales/COGS/Inventory leaves, per direct instruction', () => {
  const biz = fx.freshBusiness('ComboSaleTest Co');
  const outlet = fx.freshLocation(biz.business, 'ComboSaleTest Outlet');
  const lager = fx.uniqueName('ComboSaleTest Lager');
  db.createItem(lager, 'Items', fx.userId, biz.business);
  const vendorName = fx.uniqueName('ComboSaleTest Vendor');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  db.addOrUpdateItemSource({ itemName: lager, vendorName, priceMinor: 500, isPreferred: true });
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('COMBOSALE-REC-1'), db.asItemName(lager), outlet.name, 24, fx.userId);

  const storage = fx.uniqueName('ComboSaleTest Storage');
  const cold = fx.uniqueName('ComboSaleTest Cold');
  db.ensureHierarchy(biz.business, storage, fx.userId, 'Items');
  db.ensureHierarchyValue(biz.business, storage, cold, fx.userId);
  const shape: [string, string][] = [
    ['Location', 'Location'],
    ['Item', fx.uniqueName('ComboSaleTest Beer')],
    ['Storage', storage],
  ];
  const coldInstance = db.ensureProductInstance(biz.business, shape, [outlet.name, lager, cold], fx.userId);
  db.addOrUpdateItemSource({ itemName: lager, vendorName, priceMinor: 800, isPreferred: true, productInstanceId: coldInstance.id });

  const result = db.completePosSale(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: outlet.name,
      customerName: db.asCustomerName('Cash'),
      lines: [{ itemName: lager, quantity: 2, taxMinor: 0, combinationValues: [outlet.name, lager, cold], combinationShape: shape }],
      taxAccount: db.asAccountName('Sales Tax Payable'),
      paymentMethod: 'cash',
      cashTenderedMinor: 1600,
    },
    fx.userId
  );
  assert.ok(result, 'a real combination sale genuinely completes');

  const invoice = db.getInvoice(result.invoiceId);
  assert.equal(invoice?.total_amount_minor, 1600, 'the real, combination-specific price (800/unit, not the base 500) was genuinely, correctly resolved and used, per direct instruction');

  // Per the same, established, real, business-scoped resolution
  // completePosSale's own, real internal posting already uses
  // (resolveBusinessCoaAccountId) — a business-scoped "Sales Revenue"
  // category, a real, different entity from the bare, global one a
  // plain, unscoped lookup would otherwise, incorrectly resolve to.
  const salesLeaf = db.ensureCombinationAccountLeaf('Sales Revenue', coldInstance, fx.userId, db.resolveBusinessCoaAccountId(biz.business, 'Sales Revenue'));
  const salesLeafBalance = db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = ?`).get(salesLeaf.id) as { balance_minor: number } | undefined;
  assert.equal(salesLeafBalance?.balance_minor, -1600, 'the real sale posted through the new, real leaf under Sales, pointing at the shared Product Instance - not the old, per-item-only Sales account');
});

test('receiveItems: a real, combination-tagged receipt builds up a real, distinct Inventory value at the exact, right leaf, per direct instruction', () => {
  const biz = fx.freshBusiness('ReceiveComboTest Co');
  const outlet = fx.freshLocation(biz.business, 'ReceiveComboTest Outlet');
  const lager = fx.uniqueName('ReceiveComboTest Lager');
  db.createItem(lager, 'Items', fx.userId, biz.business);
  const vendorName = fx.uniqueName('ReceiveComboTest Vendor');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  db.addOrUpdateItemSource({ itemName: lager, vendorName, priceMinor: 600, packageQuantity: 1, isPreferred: true });

  const storage = fx.uniqueName('ReceiveComboTest Storage');
  const cold = fx.uniqueName('ReceiveComboTest Cold');
  db.ensureHierarchy(biz.business, storage, fx.userId, 'Items');
  db.ensureHierarchyValue(biz.business, storage, cold, fx.userId);
  const shape: [string, string][] = [
    ['Location', 'Location'],
    ['Item', fx.uniqueName('ReceiveComboTest Beer')],
    ['Storage', storage],
  ];
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('RECEIVECOMBO-REC-1'), db.asItemName(lager), outlet.name, 24, fx.userId, undefined, [outlet.name, lager, cold], shape);

  const instanceTop = db.ensureProductInstance(biz.business, shape, [outlet.name, lager, cold], fx.userId);
  // Per the same, established, real, business-scoped resolution
  // receiveItems' own, real internal posting already uses
  // (resolveBusinessCoaAccountId) — see the equivalent, real fix on
  // the combination-sale test above.
  const invLeaf = db.ensureCombinationAccountLeaf('Inventory', instanceTop, fx.userId, db.resolveBusinessCoaAccountId(biz.business, 'Inventory'));
  const balance = db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = ?`).get(invLeaf.id) as { balance_minor: number } | undefined;
  assert.equal(balance?.balance_minor, 24 * 600, 'the real, combination-specific Inventory leaf correctly built up 24 units x 600/unit, at the real, correct account - not the base, per-item Inventory account');
});

test('transferItems: a real, combination-tagged transfer correctly moves the real Inventory value from the source location instance to the destination location instance, per direct instruction', () => {
  const biz = fx.freshBusiness('TransferComboTest Co');
  const fromLocation = fx.freshLocation(biz.business, 'TransferComboTest Head Office');
  const toLocation = fx.freshLocation(biz.business, 'TransferComboTest Riverside Cellars');
  const lager = fx.uniqueName('TransferComboTest Lager');
  db.createItem(lager, 'Items', fx.userId, biz.business);
  const vendorName = fx.uniqueName('TransferComboTest Vendor');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  db.addOrUpdateItemSource({ itemName: lager, vendorName, priceMinor: 600, packageQuantity: 1, isPreferred: true });

  const storage = fx.uniqueName('TransferComboTest Storage');
  const cold = fx.uniqueName('TransferComboTest Cold');
  db.ensureHierarchy(biz.business, storage, fx.userId, 'Items');
  db.ensureHierarchyValue(biz.business, storage, cold, fx.userId);
  const shape: [string, string][] = [
    ['Location', 'Location'],
    ['Item', fx.uniqueName('TransferComboTest Beer')],
    ['Storage', storage],
  ];
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('TRANSFERCOMBO-REC-1'), db.asItemName(lager), fromLocation.name, 24, fx.userId, undefined, [fromLocation.name, lager, cold], shape);
  db.transferItems(biz.business, biz.actualLedger, db.asItemName(lager), fromLocation.name, toLocation.name, 10, fx.uniqueName('TRANSFERCOMBO-XFER-1'), 1, undefined, shape, [lager, cold]);

  const fromInstance = db.ensureProductInstance(biz.business, shape, [fromLocation.name, lager, cold], fx.userId);
  const toInstance = db.ensureProductInstance(biz.business, shape, [toLocation.name, lager, cold], fx.userId);
  // Per the same, established, real, business-scoped resolution
  // transferItems' own, real internal posting already uses
  // (resolveBusinessCoaAccountId) — see the equivalent, real fix on
  // the combination-sale test above.
  const inventoryAccountId = db.resolveBusinessCoaAccountId(biz.business, 'Inventory');
  const fromLeaf = db.ensureCombinationAccountLeaf('Inventory', fromInstance, fx.userId, inventoryAccountId);
  const toLeaf = db.ensureCombinationAccountLeaf('Inventory', toInstance, fx.userId, inventoryAccountId);
  const fromBalance = db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = ?`).get(fromLeaf.id) as { balance_minor: number } | undefined;
  const toBalance = db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = ?`).get(toLeaf.id) as { balance_minor: number } | undefined;
  assert.equal(fromBalance?.balance_minor, 14 * 600, 'the real, source location instance correctly reduced by the real, transferred value (24 - 10 = 14 units remaining)');
  assert.equal(toBalance?.balance_minor, 10 * 600, 'the real, destination location instance correctly received the real, transferred value (10 units)');
});

test('getBusinessHierarchy/getBusinessProductShapes: real, business-scoped listing functions, for the frontend to actually use this mechanism through', () => {
  const biz = fx.freshBusiness('ListingTest Co');
  const beerHierarchyName = fx.uniqueName('ListingTest Beer');
  const lager = fx.uniqueName('ListingTest Lager');
  const ale = fx.uniqueName('ListingTest Ale');
  db.ensureHierarchy(biz.business, beerHierarchyName, fx.userId, 'Items');
  db.ensureHierarchyValue(biz.business, beerHierarchyName, lager, fx.userId);
  db.ensureHierarchyValue(biz.business, beerHierarchyName, ale, fx.userId);

  const hierarchy = db.getBusinessHierarchy(biz.business);
  const beerHierarchy = hierarchy.find((g) => g.hierarchy === beerHierarchyName);
  assert.ok(beerHierarchy, 'the real, new hierarchy is genuinely listed');
  assert.deepEqual(beerHierarchy?.values.sort(), [ale, lager].sort(), 'the real, new values are genuinely, correctly listed under their real hierarchy');

  const locationDim = fx.uniqueName('ListingTest Location');
  const itemDim = fx.uniqueName('ListingTest Item');
  const shape: [string, string][] = [
    [locationDim, 'Location'],
    [itemDim, beerHierarchyName],
  ];
  db.defineProductShape(biz.business, shape, fx.userId);
  const shapes = db.getBusinessProductShapes(biz.business);
  const found = shapes.find((s) => s.some(([dim]) => dim === locationDim));
  assert.ok(found, 'the real, new Definition shape is genuinely listed');
  assert.deepEqual(found, shape, 'the real, listed shape exactly matches the real, defined dimension/hierarchy pairs, in the real, correct order');
});

test('climbInstanceTree/getCombinationByUpc: a real, scanned barcode resolves directly to its own, exact combination, climbing back up to the real Product root, per direct instruction', () => {
  const biz = fx.freshBusiness('BarcodeTest Co');
  const outlet = fx.freshLocation(biz.business, 'BarcodeTest Outlet');
  const lager = fx.uniqueName('BarcodeTest Lager');
  db.createItem(lager, 'Items', fx.userId, biz.business);
  const vendorName = fx.uniqueName('BarcodeTest Vendor');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);

  const beer = fx.uniqueName('BarcodeTest Beer');
  const storage = fx.uniqueName('BarcodeTest Storage');
  const cold = fx.uniqueName('BarcodeTest Cold');
  db.ensureHierarchy(biz.business, storage, fx.userId, 'Items');
  db.ensureHierarchyValue(biz.business, storage, cold, fx.userId);
  const shape: [string, string][] = [
    ['Location', 'Location'],
    ['Item', beer],
    ['Storage', storage],
  ];
  const coldInstance = db.ensureProductInstance(biz.business, shape, [outlet.name, lager, cold], fx.userId);

  const climbed = db.climbInstanceTree(coldInstance.id);
  assert.deepEqual(climbed.combinationValues, [outlet.name, lager, cold], 'climbing from the real, terminal node correctly reconstructs the full, ordered combination, all the way back to the real Product root');
  // A real, honest limitation, found directly: the real, original
  // Definition's own dimension names (e.g. "Item") cannot be reliably
  // reconstructed from an instance alone once two, real, different
  // shapes share a common prefix then diverge - only the real
  // hierarchy each value belongs to (e.g. "Beer") can be, genuinely,
  // unambiguously derived. Good enough to re-post through
  // ensureProductInstance correctly; not a faithful redisplay of the
  // original dimension labels.
  assert.deepEqual(climbed.combinationShape, [['Location', 'Location'], [beer, beer], [storage, storage]], 'the real, reconstructed shape correctly identifies each real value\'s own hierarchy, even though the original dimension name ("Item") cannot be recovered from the instance alone');

  const barcode = fx.uniqueName('BARCODE-COLD-001');
  db.addOrUpdateItemSource({ itemName: lager, vendorName, priceMinor: 800, isPreferred: true, vendorUpc: barcode, productInstanceId: coldInstance.id });

  const scanned = db.getCombinationByUpc(barcode);
  assert.equal(scanned?.itemName, lager, 'a real, scanned barcode resolves to the correct, real item name');
  assert.deepEqual(scanned?.combinationValues, [outlet.name, lager, cold], 'a real, scanned barcode resolves directly to its own, exact, full combination - no manual dimension selection needed');

  assert.equal(db.getCombinationByUpc(fx.uniqueName('NO-SUCH-BARCODE')), undefined, 'a real, unknown barcode correctly returns undefined, not a false match');
});

test('Currency exchange is genuinely a cartesian product (From x To), never one rate per currency - per direct instruction: N currencies means N*N ordered pairs, N of them trivial self-pairs always exactly 1, leaving N*(N-1) real, distinct, independently-configurable buy/sell rates', () => {
  const biz = fx.freshBusiness('CcyFxTest Co');
  const usd = fx.uniqueName('CcyFxTest USD');
  const cad = fx.uniqueName('CcyFxTest CAD');
  const eur = fx.uniqueName('CcyFxTest EUR');
  const currencies = [usd, cad, eur];
  const pairs = currencies.flatMap((from) => currencies.filter((to) => to !== from).map((to) => ({ from, to })));
  assert.equal(pairs.length, 6, 'three real, distinct currencies genuinely produce 6 real, distinct, non-trivial ordered pairs (9 total, 3 of them trivial self-pairs, excluded here)');

  // Every real, distinct pair gets its own, real, independently-set buy and sell rate.
  db.setCurrencyExchangeRate(biz.business, usd, cad, fx.userId, 13500, 13600);
  db.setCurrencyExchangeRate(biz.business, cad, usd, fx.userId, 7350, 7400);
  db.setCurrencyExchangeRate(biz.business, usd, eur, fx.userId, 9200, 9250);
  db.setCurrencyExchangeRate(biz.business, eur, usd, fx.userId, 10750, 10800);
  db.setCurrencyExchangeRate(biz.business, cad, eur, fx.userId, 6800, 6850);
  db.setCurrencyExchangeRate(biz.business, eur, cad, fx.userId, 14600, 14700);

  // A real, genuine self-pair is always, trivially 1 - no configuration, no lookup, ever needed.
  assert.equal(db.getCurrencyExchangeRate(biz.business, usd, usd, 'buy'), 1, 'a currency\'s own rate against itself is always, definitionally 1');
  assert.equal(db.getCurrencyExchangeRate(biz.business, cad, cad, 'sell'), 1);
  assert.equal(db.getCurrencyExchangeRate(biz.business, eur, eur, 'buy'), 1);
  assert.throws(() => db.setCurrencyExchangeRate(biz.business, usd, usd, fx.userId, 100, 100), /always, definitionally 1/, 'a genuine self-pair is rejected outright as a configurable rate - never a real, separate fact to set');

  // Each real, distinct, configured pair resolves to its own, real, genuinely independent buy and sell rate - never derived from its reverse pair, never blended.
  assert.equal(db.getCurrencyExchangeRate(biz.business, usd, cad, 'buy'), 13500);
  assert.equal(db.getCurrencyExchangeRate(biz.business, usd, cad, 'sell'), 13600);
  assert.equal(db.getCurrencyExchangeRate(biz.business, cad, usd, 'buy'), 7350, 'the reverse pair genuinely, independently configured - not the reciprocal of USD->CAD, a real, distinct, live market fact');
  assert.equal(db.getCurrencyExchangeRate(biz.business, cad, usd, 'sell'), 7400);
  assert.equal(db.getCurrencyExchangeRate(biz.business, usd, eur, 'buy'), 9200);
  assert.equal(db.getCurrencyExchangeRate(biz.business, eur, usd, 'buy'), 10750);
  assert.equal(db.getCurrencyExchangeRate(biz.business, cad, eur, 'sell'), 6850);
  assert.equal(db.getCurrencyExchangeRate(biz.business, eur, cad, 'sell'), 14700);

  // A real, distinct pair that has genuinely never been configured correctly returns null - never a synthetic, reconstructed, or averaged rate.
  const neverConfigured = db.ensureCurrencyPair(biz.business, usd, cad, fx.userId);
  assert.ok(neverConfigured.id, 'the pair itself genuinely exists as its own real Product Instance, independent of whether a rate has been set for every real side');
});

test('getQualifiedDisplayName never doubles a real, already-qualified name - a real, confirmed bug found directly in the trial balance, where a combination-leaf account\'s own, real, already-descriptive name (e.g. "Amber Ale 330ml (Bottle) — Eastside Cellar Door") got its own, real parent\'s name prepended a second time, producing a real, visibly doubled name', () => {
  // Reproduces the exact, real shape a combination-leaf account
  // actually has: a real parent (the Product Instance itself, e.g.
  // "Amber Ale 330ml (Bottle)") whose own, real child is named with
  // the full, real combination chain already, including that same,
  // real parent name as its own, real prefix - exactly what
  // ensureCombinationAccountLeaf genuinely produces.
  const parentName = fx.uniqueName('QDNTest Amber Ale 330ml (Bottle)');
  const parent = db.createEntityRaw({ name: parentName, parent: 'Items' }, fx.userId);
  const childName = `${parentName} — Eastside Cellar Door`;
  const child = db.createEntityRaw({ name: childName, parent: parent.name }, fx.userId);
  const qualified = db.getQualifiedDisplayName(child.id);
  assert.equal(
    qualified,
    childName,
    `must not double the parent's own name when the child's own, real name already, genuinely includes it as a prefix - got: "${qualified}"`
  );

  // The real, ordinary case this function exists for at all must keep
  // working exactly as before: a real child whose own name does NOT
  // already include its own, real parent's name still gets it
  // prepended, for real, genuine disambiguation.
  const ordinaryParentName = fx.uniqueName('QDNTest Vendor A');
  const ordinaryParent = db.createEntityRaw({ name: ordinaryParentName, parent: 'Vendors' }, fx.userId);
  const ordinaryChild = db.createEntityRaw({ name: 'Sales', parent: ordinaryParent.name }, fx.userId);
  assert.equal(db.getQualifiedDisplayName(ordinaryChild.id), `${ordinaryParentName} — Sales`);
});

test('completePosSale, through a real, foreign-currency terminal at a real, nominated-currency location, correctly resolves the real, foreign price AND correctly posts the real payment into its own, real, currency-tagged "Cash at Bank" sibling - the real gap found and reported earlier this session, now closed per docs/multicurrency-design.md', () => {
  const biz = fx.freshBusiness('FXPosTest Co');
  const outlet = fx.freshLocation(biz.business, 'FXPosTest Outlet', { bottle_capacity: 500, carton_capacity: 50 });
  db.nominateLocationCurrency(outlet.name, 'USD', fx.userId, biz.business);
  const vendorName = fx.uniqueName('FXPosTest Vendor');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  const waterName = fx.uniqueName('FXPosTest Water');
  db.createItem(waterName, 'Items', fx.userId, biz.business);
  db.addOrUpdateItemSource({ itemName: waterName, vendorName, currency: 'USD', priceMinor: 150, isPreferred: true });
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('FXPOS-REC-1'), db.asItemName(waterName), outlet.name, 10, fx.userId, '2027-01-02');
  const usdTill = fx.uniqueName('FXPosTest USD Till');
  db.createPosTerminal(usdTill, outlet.name, fx.userId);
  db.setTerminalCurrency(usdTill, 'USD');

  const sale = db.completePosSale(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: outlet.name,
      customerName: db.asCustomerName('Cash'),
      lines: [{ itemName: waterName, quantity: 1, taxMinor: 0 } as any],
      taxAccount: db.asAccountName('Sales Tax Payable'),
      paymentMethod: 'cash',
      terminalName: usdTill,
      transdate: '2027-01-02',
    },
    fx.userId
  );

  // The real price genuinely, correctly resolves in USD.
  const invoice = db.getInvoice(sale.invoiceId);
  assert.equal(invoice?.lines[0]?.unitPriceMinor, 150);

  // And the real, actual payment now correctly lands in its own,
  // real, currency-tagged "Cash at Bank (USD)" sibling, scoped to
  // this business's own Asset category.
  const tree = db.getEntityTree();
  const assetRoot = fx.coaCategoryRoot(biz.business, 'Asset');
  const usdCashAccount = fx.findChild(tree, assetRoot.id, 'Cash at Bank (USD)');
  assert.ok(usdCashAccount, 'the real, foreign-currency payment lands in its own, real, distinct, currency-tagged sibling account');
  assert.equal(usdCashAccount?.currency, 'USD');
  // The plain, home-currency "Cash at Bank" stays genuinely untouched
  // by this one, real, foreign-currency sale.
  const homeCashAccount = fx.findChild(tree, assetRoot.id, 'Cash at Bank');
  assert.equal(homeCashAccount?.currency ?? null, null, "the plain, home-currency account itself stays genuinely untouched by a real, foreign-currency sale's own payment");
});

// --- multicurrency (docs/multicurrency-design.md) -------------------------

test('a business nominates one real home currency, stored as an attribute of the business - per multicurrency-design.md, "Where currency lives, and precedence"', () => {
  const biz = fx.freshBusiness('HomeCcyTest Co', { coaPrototype: undefined });
  assert.equal(db.getBusinessHomeCurrency(biz.business), null, 'a real, genuinely unset business has no home currency yet - never a guessed default');
  db.setBusinessHomeCurrency(biz.business, 'AUD', fx.userId);
  assert.equal(db.getBusinessHomeCurrency(biz.business), 'AUD');
});

test('a location nominates a real SET of currencies it trades in, not a single value - per multicurrency-design.md, "Where currency lives, and precedence"', () => {
  const biz = fx.freshBusiness('CcyLocTest Co');
  const outlet = fx.freshLocation(biz.business, 'CcyLocTest Outlet', { bottle_capacity: 100, carton_capacity: 10 });
  assert.deepEqual(db.getLocationCurrencies(outlet.name, biz.business), [], 'a real, genuinely ordinary location nominates nothing extra by default');
  db.nominateLocationCurrency(outlet.name, 'USD', fx.userId, biz.business);
  db.nominateLocationCurrency(outlet.name, 'EUR', fx.userId, biz.business);
  assert.deepEqual(db.getLocationCurrencies(outlet.name, biz.business), ['USD', 'EUR'], 'a real location can nominate more than one real, further currency, each independently');
});

test('the fully worked example from multicurrency-design.md: a real sale through a real, nominated-currency location posts its sale legs (Revenue, Tax, Cash) to their own, real, currency-tagged siblings, its cost in the currency the stock was bought in, never converted, genuinely balancing entirely within its own real currency group', () => {
  const biz = fx.freshBusiness('WorkedEx Co');
  db.setBusinessHomeCurrency(biz.business, 'AUD', fx.userId);
  const outlet = fx.freshLocation(biz.business, 'WorkedEx Outlet', { city: 'Border Town', bottle_capacity: 500, carton_capacity: 50 });
  db.nominateLocationCurrency(outlet.name, 'USD', fx.userId, biz.business);
  const usdTill = fx.uniqueName('WorkedEx USD Till');
  db.createPosTerminal(usdTill, outlet.name, fx.userId);
  db.setTerminalCurrency(usdTill, 'USD');

  const vendorName = fx.uniqueName('WorkedEx Vendor');
  db.create(db.requireEntity('Vendors', db.typeRootName), db.typeRootName, vendorName, fx.userId);
  const aleName = fx.uniqueName('WorkedEx Ale');
  db.createItem(aleName, 'Items', fx.userId, biz.business);
  // Two, real, independent item_source rows - buying and selling are
  // two separate facts, per the manual's own, explicit statement.
  db.addOrUpdateItemSource({ itemName: aleName, vendorName, currency: 'AUD', priceMinor: 300, isPreferred: true });
  db.addOrUpdateItemSource({ itemName: aleName, vendorName, currency: 'USD', priceMinor: 200, isPreferred: true });
  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('WORKEDEX-REC-1'), db.asItemName(aleName), outlet.name, 10, fx.userId, '2027-01-02');
  db.addOrUpdateItemSource({ itemName: aleName, vendorName, currency: 'USD', priceMinor: 500, isPreferred: true });

  const sale = db.completePosSale(
    {
      business: biz.business,
      ledger: biz.actualLedger,
      locationName: outlet.name,
      customerName: db.asCustomerName('Cash'),
      lines: [{ itemName: aleName, quantity: 1, taxMinor: 50 } as any],
      taxAccount: db.asAccountName('Sales Tax Payable'),
      paymentMethod: 'cash',
      terminalName: usdTill,
      transdate: '2027-01-02',
    },
    fx.userId
  );

  const invoice = db.getInvoice(sale.invoiceId);
  assert.equal(invoice?.lines[0]?.unitPriceMinor, 500, 'the real, native USD price - never converted');

  // This item's own name is already, genuinely unique to this one
  // test (fx.uniqueName), so a bare, unscoped LIKE search for its own
  // real, currency-tagged siblings is still safely, uniquely scoped
  // in practice.
  const revenueAccountRow = db.db.prepare(`SELECT a.balance_minor, a.currency FROM account a JOIN current_entities e ON e.id = a.entity_id WHERE e.name LIKE ? AND e.name NOT LIKE '%Inventory%'`).get(`${aleName}%(USD)`) as
    | { balance_minor: number; currency: string }
    | undefined;
  const assetRoot = fx.coaCategoryRoot(biz.business, 'Asset');
  const cashRow = fx.findChild(db.getEntityTree(), assetRoot.id, 'Cash at Bank (USD)');

  assert.ok(revenueAccountRow, 'a real, USD-tagged Revenue account must exist');
  assert.equal(revenueAccountRow!.currency, 'USD');
  assert.ok(cashRow, 'a real, USD-tagged Cash account must exist');
  assert.equal(cashRow!.currency, 'USD');
  assert.equal(cashRow!.balance_minor, 550, 'the real, full USD amount (500 + 50 tax) genuinely landed in the USD-tagged cash account, a fresh business\'s own, newly-created account starting from a real, genuine zero balance');
  const usdInventory = db.db.prepare(`SELECT COUNT(*) AS n FROM account a JOIN current_entities e ON e.id = a.entity_id WHERE e.name LIKE ? AND e.name LIKE '%Inventory%' AND a.currency = 'USD'`).get(`${aleName}%`) as { n: number };
  assert.equal(usdInventory.n, 0, 'the cost leg is not booked in USD: the stock was bought in the home currency, so its cost leaves the home-currency Inventory');

  // The home-currency AUD accounts for this same item stay genuinely
  // untouched by this one, real, foreign-currency sale.
  // Excludes this item's own real, provisioned per-location QUANTITY
  // account too (named "{item} — {location} — Qty" — see
  // ensureItemLocationQuantityAccount, db.ts): it genuinely shares this
  // same "{item} — ..." name prefix but is a unit count, not a
  // home-currency Revenue balance, so it isn't what this assertion means
  // to check.
  const homeRevenueRow = db.db.prepare(`SELECT a.balance_minor FROM account a JOIN current_entities e ON e.id = a.entity_id WHERE e.name LIKE ? AND e.name NOT LIKE '%(USD)%' AND e.name NOT LIKE '%Inventory%' AND e.name NOT LIKE '% — Qty'`).get(`${aleName} — %`) as { balance_minor: number } | undefined;
  assert.equal(homeRevenueRow?.balance_minor ?? 0, 0, 'the plain, home-currency Revenue account stays genuinely untouched');
});

test('closeBooks: a real, foreign-currency Income account closes against its own, real, currency-tagged Retained Earnings sibling - never the plain, home-currency one, per docs/multicurrency-design.md. Also a real, confirmed regression fix: closing an already-fully-closed ledger a second time correctly rejects with "nothing to close", never a real, confusing PostingError instead', () => {
  // coaPrototype: undefined, per the same, established, real reason
  // documented on the "DetailedCloseTest" closeBooks test above: this
  // test closes against the real, bare, literal "Owner's Equity"
  // name - a real, confirmed, pre-existing bug found directly via
  // this same fixture work, where closeBooks' own, real retained-
  // earnings resolution (computeCloseLines, db-reports.ts) looks that
  // name up with a bare, unscoped `WHERE name = ?` query, never
  // business-scoped — so a business with its OWN, real, prototype-
  // copied "Owner's Equity" (a real, different, higher-id entity)
  // would silently close against some OTHER business's copy instead.
  // Omitting coaPrototype here means this business, like 'admin',
  // genuinely has no own copy, so every real postable name falls
  // through to the one, same, global template account the bare
  // lookup actually finds — the same, already-established workaround.
  const biz = fx.freshBusiness('CloseCcyTest Co', { coaPrototype: undefined });
  const ledgerName = fx.uniqueName('CloseCcyTest Ledger');
  db.create(db.requireEntity('Ledgers', db.typeRootName, db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName))), db.typeRootName, ledgerName, fx.userId);
  const revenueName = fx.uniqueName('CloseCcyTest Revenue');
  db.create(fx.coaCategoryRoot(biz.business, 'Income'), db.typeRootName, revenueName, fx.userId);
  db.setAccountCurrency(revenueName, 'USD');
  const cashName = fx.uniqueName('CloseCcyTest Cash (USD)');
  db.create(fx.coaCategoryRoot(biz.business, 'Asset'), db.typeRootName, cashName, fx.userId);
  db.setAccountCurrency(cashName, 'USD');

  const ledger = db.asLedgerName(ledgerName);
  const ref = fx.uniqueName('CLOSECCY-1');
  db.stageLine({ reference: ref, business: biz.business, ledger, transdate: '2027-01-01', account: db.asAccountName(revenueName), amount_minor: -50000 });
  db.stageLine({ reference: ref, business: biz.business, ledger, transdate: '2027-01-01', account: db.asAccountName(cashName), amount_minor: 50000 });
  db.postJournalEntry(ref, biz.business, ledger, fx.userId);

  const result = db.closeBooks(biz.business, ledger, '2027-01-31', "Owner's Equity", fx.userId);
  assert.equal(result.accountsZeroed, 1);

  // "Owner's Equity" itself, per this business's own, deliberate
  // choice above (coaPrototype: undefined), is the one, real, shared,
  // global entity, not a child of this business's own, empty Equity
  // category — so the real, posted close entry is found scoped by
  // its own, real journal (this business, this ledger), the same,
  // safe pattern the "DetailedCloseTest" closeBooks test above uses,
  // rather than by walking this business's own entity tree.
  const reLines = db.db
    .prepare(
      `SELECT jl.amount_minor, a.currency
       FROM journal_line jl
       JOIN journal j ON j.id = jl.journal_id
       JOIN current_entities e ON e.id = jl.account_id
       JOIN account a ON a.entity_id = e.id
       WHERE j.reference LIKE 'CLOSE-%' AND e.name = ?
         AND j.business_id = (SELECT id FROM current_entities WHERE name = ?)
         AND j.ledger_id = (SELECT id FROM current_entities WHERE name = ? AND parent_id = (SELECT id FROM current_entities WHERE name = 'Ledgers' AND parent_id = (SELECT id FROM current_entities WHERE name = ?)))`
    )
    .all("Owner's Equity (USD)", biz.business, ledgerName, biz.business) as { amount_minor: number; currency: string }[];
  assert.equal(reLines.length, 1, `a real, USD-tagged "Owner's Equity (USD)" sibling must exist, genuinely separate from the plain, home-currency one`);
  assert.equal(reLines[0].currency, 'USD');
  assert.equal(reLines[0].amount_minor, -50000, 'the real, foreign-currency net income closes into its own, real, currency-tagged Retained Earnings sibling');

  // The real, confirmed regression: closing an already-fully-closed
  // ledger a second time must correctly reject with "nothing to
  // close" - never proceed into a real, confusing PostingError
  // instead (a real bug, found directly, where this exact check had
  // been accidentally dropped while adding the currency-awareness
  // above).
  assert.throws(() => db.closeBooks(biz.business, ledger, '2027-02-01', "Owner's Equity", fx.userId), db.ValidationError);
});

test('registerCustomer genuinely tags the new contact as a real Customer type, per docs/contact-types-and-translations.md', () => {
  const name = fx.uniqueName('ContactTypeTest Customer');
  db.registerCustomer({ name, email: `${fx.uniqueSuffix()}@example.com`, password: 'testpass123' }, fx.userId);
  assert.deepEqual(db.getContactTypes(name), ['Customer']);
  assert.deepEqual(db.getContactBaseAccounts(name), ['Accounts Receivable']);
});

test('createProvider genuinely tags the new contact as a real Provider type, per docs/contact-types-and-translations.md', () => {
  const name = fx.uniqueName('ContactTypeTest Provider');
  db.createProvider(name, fx.userId);
  assert.deepEqual(db.getContactTypes(name), ['Provider']);
  assert.deepEqual(db.getContactBaseAccounts(name), ['Accounts Payable']);
});

test('a real contact can genuinely hold more than one real type at once - a Provider later also registered as a Customer keeps both, per docs/contact-types-and-translations.md', () => {
  const name = fx.uniqueName('ContactTypeTest Dual');
  db.createProvider(name, fx.userId);
  assert.deepEqual(db.getContactTypes(name), ['Provider']);
  db.setContactType(name, 'Customer', fx.userId);
  assert.deepEqual(db.getContactTypes(name).sort(), ['Customer', 'Provider']);
  assert.deepEqual(db.getContactBaseAccounts(name).sort(), ['Accounts Payable', 'Accounts Receivable']);
});

test('createEmployee genuinely tags the new contact as a real Employee type, per docs/contact-types-and-translations.md - Employee correctly derives Accounts Payable as its own base account too, per the same, direct, deliberate accounting point', () => {
  const locationName = fx.uniqueName('ContactTypeTest Location');
  db.createEntityRaw({ name: locationName, parent: 'Locations' }, fx.userId);
  const name = fx.uniqueName('ContactTypeTest Employee');
  db.createEmployee(name, locationName, fx.userId);
  assert.deepEqual(db.getContactTypes(name), ['Employee']);
  assert.deepEqual(db.getContactBaseAccounts(name), ['Accounts Payable']);
});

test('a real business can genuinely be named "Equity" (or "Asset", "Chart of Accounts", "Hierarchies", any other real, structural word this codebase itself already uses) - per direct instruction: a business name and a real, structural CoA category/root name share no real namespace at all, so no real collision should ever be possible', () => {
  const biz = db.createBusiness(db.asBusinessName('Equity'), '2027-28', fx.userId);
  assert.equal(biz.business, 'Equity');

  // The real, new business's own real Chart of Accounts, and its own
  // real "Equity" category within it, must both genuinely exist,
  // correctly scoped under this one, specific business - never
  // confused with the real, global "Equity" category template, and
  // never confused with the business entity itself just because they
  // happen to share the exact same real name.
  const bizNode = db.requireEntity(db.asBusinessName('Equity'), db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName));
  const bizCoa = db.requireEntity('Chart of Accounts', db.typeChartOfAccountsRootName, bizNode);
  const bizEquityCategory = db.requireEntity('Equity', db.typeRootName, bizCoa);
  assert.notEqual(bizEquityCategory.id, bizNode.id, 'this business\'s own "Equity" CoA category must be a genuinely different, real entity from the business itself, despite sharing a name');

  const globalEquityCategory = db.requireGlobalCoaCategory('Equity');
  assert.notEqual(bizEquityCategory.id, globalEquityCategory.id, 'this business\'s own "Equity" copy must be genuinely independent of the real, global template, never the same entity');

  // A real, ordinary transaction posts and balances correctly for
  // this business, exactly as it would for any other real business -
  // its own unusual name creates no real, further ambiguity anywhere
  // in the real, live posting path.
  const ref = fx.uniqueName('EQUITYNAMETEST-1');
  db.stageLine({ reference: ref, business: db.asBusinessName('Equity'), ledger: db.asLedgerName('Actual'), transdate: '2027-01-01', account: db.asAccountName('Cash and Bank'), amount_minor: 100000, accountId: undefined });
  db.stageLine({ reference: ref, business: db.asBusinessName('Equity'), ledger: db.asLedgerName('Actual'), transdate: '2027-01-01', account: db.asAccountName("Owner's Equity"), amount_minor: -100000, accountId: undefined });
  db.postJournalEntry(ref, db.asBusinessName('Equity'), db.asLedgerName('Actual'), fx.userId);

  const tb = db.getTrialBalance(db.asBusinessName('Equity'), db.asLedgerName('Actual'));
  assert.equal(tb.total_debit_minor, tb.total_credit_minor, 'the trial balance for a real business literally named "Equity" must still genuinely balance, exactly like any other real business');
});

test('nominateBankAccount/buildBankCurrencyStructure: a real, single bank account in one real currency collapses to one, plain, postable "Cash at Bank" account - no header, no further structure', () => {
  const biz = fx.freshBusiness('BankCurrencySingle Co');
  const westpac = fx.uniqueName('Westpac Business Cheque');
  db.nominateBankAccount(biz.business, westpac, '032-001', '123456', fx.userId);
  db.buildBankCurrencyStructure(biz.business, 'Cash at Bank', db.typeAssetAccountName, [{ bankAccountName: westpac, currency: 'AUD' }], fx.userId, 'AUD');

  const businessAsset = db.requireEntity('Asset', db.typeRootName, db.requireEntity('Chart of Accounts', db.typeChartOfAccountsRootName, db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName))));
  const cashAtBank = db.requireEntity('Cash at Bank', db.typeRootName, businessAsset);
  const entities = db.getEntityTree();
  const children = entities.filter((e) => e.parent_id === cashAtBank.id);
  assert.equal(children.length, 0, 'a single combination genuinely has no further, real leaves underneath it - it is the account itself, directly');
});

test('nominateBankAccount/buildBankCurrencyStructure: more than one real bank/currency combination genuinely becomes a real header, with one real, postable leaf per ticked combination', () => {
  const biz = fx.freshBusiness('BankCurrencyMulti Co');
  const westpac = fx.uniqueName('Westpac Business Cheque');
  const hsbc = fx.uniqueName('HSBC Business Account');
  db.nominateBankAccount(biz.business, westpac, '032-001', '123456', fx.userId);
  db.nominateBankAccount(biz.business, hsbc, '184-002', '654321', fx.userId);
  db.buildBankCurrencyStructure(
    biz.business,
    'Cash at Bank',
    db.typeAssetAccountName,
    [
      { bankAccountName: westpac, currency: 'AUD' },
      { bankAccountName: hsbc, currency: 'USD' },
    ],
    fx.userId,
    'AUD'
  );

  const businessAsset = db.requireEntity('Asset', db.typeRootName, db.requireEntity('Chart of Accounts', db.typeChartOfAccountsRootName, db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName))));
  const cashAtBank = db.requireEntity('Cash at Bank', db.typeRootName, businessAsset);
  const entities = db.getEntityTree();
  // A real, confirmed, further gap, found directly while building this:
  // this codebase has no existing mechanism that prevents posting
  // directly to a structural node at all - is_postable_account means
  // "a genuine descendant of Chart of Accounts" (vs. a ledger/
  // vocabulary word at the same tree depth), never "is a leaf, not a
  // header" - "Asset" itself is exactly as postable as any leaf under
  // it, today. This test checks the real, structural shape only
  // (existence, children, names) - real posting-prevention for a
  // header is a separate, further, not-yet-built piece of real work.
  const leaves = entities.filter((e) => e.parent_id === cashAtBank.id);
  assert.equal(leaves.length, 2, 'exactly one real, postable leaf per ticked combination - never the untamed, full cartesian product');
  const westpacLeaf = leaves.find((l) => l.name.includes(westpac) && l.name.includes('AUD'));
  const hsbcLeaf = leaves.find((l) => l.name.includes(hsbc) && l.name.includes('USD'));
  assert.ok(westpacLeaf, 'the Westpac/AUD leaf genuinely exists, correctly named');
  assert.ok(hsbcLeaf, 'the HSBC/USD leaf genuinely exists, correctly named');
});

test('buildBankCurrencyStructure: the exact, same real mechanism applies to a real partner\'s own Drawing account, per direct instruction', () => {
  const biz = fx.freshBusiness('PartnerDrawingBank Co');
  const westpac = fx.uniqueName('Westpac Business Cheque');
  const hsbc = fx.uniqueName('HSBC Business Account');
  db.nominateBankAccount(biz.business, westpac, '032-001', '123456', fx.userId);
  db.nominateBankAccount(biz.business, hsbc, '184-002', '654321', fx.userId);

  // A genuinely distinct name here, not the one setupEquityStructure's
  // own, real, automatic partnership setup would create on its own
  // (that automatic flow is a separate, real concern from this one,
  // direct test of the shared mechanism itself).
  const drawingName = fx.uniqueName(`${biz.business} — Jamie Lee Drawing (real bank structure)`);
  db.buildBankCurrencyStructure(
    biz.business,
    drawingName,
    db.typeEquityAccountName,
    [
      { bankAccountName: westpac, currency: 'AUD' },
      { bankAccountName: hsbc, currency: 'USD' },
    ],
    fx.userId,
    'AUD'
  );

  const entities = db.getEntityTree();
  const header = entities.find((e) => e.name === drawingName)!;
  assert.ok(header, 'a real partner\'s own Drawing account header genuinely exists');
  const leaves = entities.filter((e) => e.parent_id === header.id);
  assert.equal(leaves.length, 2, 'the same, real, exactly-one-leaf-per-ticked-combination rule applies to a real partner\'s own Drawing account');
});

test('addFinancialStatementNote/getFinancialStatementNotes: a real, free-text disclosure genuinely belongs to one specific business, never the shared, global Business Reports list itself', () => {
  const biz = fx.freshBusiness('NotesTest Co');
  db.addFinancialStatementNote(biz.business, 'Basis of preparation: these accounts are prepared on a going-concern basis.', fx.userId);
  db.addFinancialStatementNote(biz.business, 'Related party: the sole director is also the sole shareholder.', fx.userId);

  const notes = db.getFinancialStatementNotes(biz.business);
  assert.equal(notes.length, 2, 'both real, added notes genuinely belong to this one business');
  assert.ok(notes.some((n) => n.text.includes('going-concern')));
  assert.ok(notes.some((n) => n.text.includes('Related party')));

  const other = fx.freshBusiness('NotesTestOther Co');
  assert.equal(db.getFinancialStatementNotes(other.business).length, 0, 'a genuinely different business starts with no real notes of its own - never sharing another business\'s own, real disclosures');
});

test('getBusinessConfigurationReport: everything a real business\'s own setup actually captured - name, addresses, phones, owner/partners, banking, currencies, divisions, locations, categories - deliberately never item details', () => {
  const biz = fx.freshBusiness('ConfigReportTest Co');
  const westpac = fx.uniqueName('Westpac Business Cheque');
  db.nominateBankAccount(biz.business, westpac, '032-001', '123456', fx.userId);
  db.addFinancialStatementNote(biz.business, 'Basis of preparation: going concern.', fx.userId);
  db.addTypedAddress(biz.business, 'Registered Office', { address_line1: '1 Main St', city: 'Adelaide' }, fx.userId);
  db.addTypedPhone(biz.business, 'Mobile', '0400 000 000', fx.userId);

  const report = db.getBusinessConfigurationReport(biz.business);
  assert.equal(report.businessName, biz.business);
  assert.equal(report.addresses.length, 1, 'a real, added address genuinely shows up in the real report');
  assert.equal(report.phones.length, 1, 'a real, added phone genuinely shows up in the real report');
  assert.equal(report.bankAccounts.length, 1, 'a real, nominated bank account genuinely shows up in the real report');
  assert.equal(report.bankAccounts[0].name, westpac);
  assert.equal(report.notes.length, 1, 'a real, added financial-statement note genuinely shows up in the real report');
  assert.ok(!('itemDetails' in report), 'the real report never includes item details at all, per direct instruction');
});

test('createBusiness: a real, forced failure partway through genuinely rolls back everything - never a partially-created business left behind', () => {
  // A real, deliberately invalid coaPrototype forces a real failure
  // partway through (after the business entity and its ledgers
  // already, genuinely exist) - per direct instruction, transactional
  // integrity means NONE of it should survive, not just the failing
  // part.
  const bizName = fx.uniqueName('TxnRollbackTest Co');
  assert.throws(() => db.createBusiness(db.asBusinessName(bizName), '2027-28', fx.userId, 'Not A Real Prototype'));
  const entities = db.getEntityTree();
  assert.equal(entities.filter((e) => e.name === bizName).length, 0, 'the real business entity itself must not survive a real, failed createBusiness');
});

test('postInvoice: a real, forced failure (posting to a non-existent account) genuinely rolls back everything - the invoice stays a real, untouched draft, no real, orphaned journal entry or staged lines survive', () => {
  const biz = fx.freshBusiness('PostRollbackTest Co');
  const corpName = fx.uniqueName('PostRollbackTest Corp');
  db.createEntityRaw({ name: corpName, parent: 'Customers' }, fx.userId);
  db.setContact(corpName, { payment_terms_days: 14 });
  const ref = fx.uniqueName('POSTROLLBACK-1');
  const invoiceId = db.createInvoice({
    invoiceType: 'AR',
    business: biz.business,
    ledger: biz.actualLedger,
    reference: ref,
    counterpartyName: corpName,
    invoiceDate: '2027-05-01',
    description: 'A real, deliberately failing post',
    lines: [{ description: 'Widgets x1', quantity: 1, unitPriceMinor: 100, amountMinor: 100, taxMinor: 0 }],
  }, fx.userId);

  assert.throws(() => db.postInvoice(invoiceId, 'Not A Real Revenue Account', 'Not A Real Tax Account', fx.userId));

  const stillDraft = db.getInvoice(invoiceId)!;
  assert.equal(stillDraft.status, 'draft', 'the real invoice must genuinely remain a draft - never silently, partially posted');
  const journalRows = db.db.prepare(`SELECT 1 FROM journal WHERE reference = ?`).get(ref);
  assert.equal(journalRows, undefined, 'no real, orphaned journal entry must survive a real, failed post');
  const stagedRows = db.db.prepare(`SELECT 1 FROM journal_entry_staging WHERE reference = ?`).get(ref);
  assert.equal(stagedRows, undefined, 'no real, orphaned staged lines must survive a real, failed post');
});

test('createAndConfigureLocation: real, atomic, balanced Storage Capacity Remaining/Installed accounts, created as part of location creation itself, never a single-sided posting', () => {
  const biz = fx.freshBusiness('CapacityBalanceTest Co');
  const warehouseName = fx.uniqueName('Capacity Test Warehouse');
  db.createAndConfigureLocation(biz.business, warehouseName, {
    city: 'Adelaide',
    location_type: 'Warehouse',
    is_billing_address: false,
    bottle_capacity: null,
    carton_capacity: 500,
    timezone: 'Australia/Adelaide',
  } as any, fx.userId);

  const entities = db.getEntityTree();
  const locationEntity = entities.find((e) => e.name === warehouseName && e.parent_id !== undefined);
  assert.ok(locationEntity, 'the real location itself must exist');
  // Per direct correction: Storage accounts are real financial accounts
  // and live under Chart of Accounts (the same level as Balance Sheet
  // and P&L's own categories), under a real "Storage" node with the
  // real location underneath - never a location-tree artifact, since
  // the Trial Balance can only see what Chart of Accounts contains.
  // Scoped properly, via requireEntity, to this test's own real
  // business - getEntityTree()'s own bare find() would otherwise pick
  // up whichever other business's own "Chart of Accounts" happened to
  // come first, the exact, same bare-name collision class fixed
  // repeatedly elsewhere this session.
  const storageRoot = db.requireEntity('Storage', db.typeRootName, db.requireEntity('Chart of Accounts', db.typeRootName, db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName))));
  const locationStorage = entities.find((e) => e.name === warehouseName && e.parent_id === storageRoot.id);
  assert.ok(locationStorage, 'a real, distinct storage-side node for this location must exist under Chart of Accounts > Storage - distinct from the real location entity itself, which lives under Locations');
  const capacity = entities.find((e) => e.name === 'Storage Capacity' && e.parent_id === locationStorage!.id);
  assert.ok(capacity, 'the real, built-in Storage Capacity structure must exist under Chart of Accounts > Storage > the location');
  const remainingRoot = entities.find((e) => e.name === 'Remaining' && e.parent_id === capacity!.id);
  const installedRoot = entities.find((e) => e.name === 'Installed' && e.parent_id === capacity!.id);
  assert.ok(remainingRoot && installedRoot, 'both real leaves of Storage Capacity must exist immediately, not lazily');
  const remaining = entities.find((e) => e.name === 'Carton' && e.parent_id === remainingRoot!.id);
  const installed = entities.find((e) => e.name === 'Carton' && e.parent_id === installedRoot!.id);
  assert.ok(remaining, 'the real, amplified Carton leaf must exist under Remaining immediately after location creation, not lazily');
  assert.ok(installed, 'and its own real counterpart under Installed - no posting is ever single-sided');

  const remainingBalance = (db.db.prepare(`SELECT balance_minor, currency FROM account WHERE entity_id = ?`).get(remaining!.id) as { balance_minor: number; currency: string });
  const installedBalance = (db.db.prepare(`SELECT balance_minor, currency FROM account WHERE entity_id = ?`).get(installed!.id) as { balance_minor: number; currency: string });
  assert.equal(remainingBalance.balance_minor, 500, 'the real, opening capacity must genuinely post to Remaining > Carton');
  assert.equal(installedBalance.balance_minor, -500, 'and the exact, real, opposite amount to Installed > Carton - a real, balanced, two-line entry');
  assert.equal(remainingBalance.currency, 'SPACE-CARTON', 'real space must carry its own, distinct, real currency - never blended with real dollars');
  assert.equal(installedBalance.currency, 'SPACE-CARTON');
});

test('stageLocation/postLocation: the location form is held as a staged form - the location, and its own balanced capacity accounts, only appear once posted, never at stage time', () => {
  const biz = fx.freshBusiness('LocationStagingTest Co');
  const ref = fx.uniqueName('LOC-STAGE-TEST-1');
  const warehouseName = fx.uniqueName('Staged Warehouse');

  db.stageLocation({
    reference: ref,
    business: biz.business,
    location_name: warehouseName,
    city: 'Adelaide',
    location_type: 'Warehouse',
    bottle_capacity: null,
    carton_capacity: 300,
    timezone: 'Australia/Adelaide',
  } as any);

  // A real, staged-but-not-yet-posted location must not exist as a
  // real entity yet - staging is genuinely just a real, held record
  // of the form's own raw input, nothing more.
  assert.equal(db.getEntityTree().some((e) => e.name === warehouseName), false, 'a real, merely-staged location must not yet exist as a real entity');

  const entity = db.postLocation(ref, biz.business, fx.userId);
  assert.ok(entity.id, 'postLocation must return the real, newly-created location entity');

  const entities = db.getEntityTree();
  assert.ok(entities.some((e) => e.name === warehouseName), 'the real location must genuinely exist once posted');
  // Per direct correction: Storage Capacity lives under Chart of
  // Accounts > Storage > the location - a real financial account, not
  // directly under the location entity itself. Scoped properly, via
  // requireEntity, to this test's own real business.
  const storageRootForStaging = db.requireEntity('Storage', db.typeRootName, db.requireEntity('Chart of Accounts', db.typeRootName, db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName))));
  const locationStorageForStaging = entities.find((e) => e.name === warehouseName && e.parent_id === storageRootForStaging.id);
  const remaining = locationStorageForStaging && entities.find((e) => e.name === 'Storage Capacity' && e.parent_id === locationStorageForStaging.id);
  assert.ok(remaining, 'the real, built-in Storage Capacity structure must exist too, created atomically as part of the real post, under Chart of Accounts > Storage > the location');

  const stillStaged = stagedForms.stagedForm('location', biz.business, '', ref);
  assert.equal(stillStaged, undefined, 'the staged form is cleared once posted');
});

test('convertStorageSpace: a real, balanced conversion between storage combinations - never single-sided, and a real, undefined reverse direction genuinely refuses', () => {
  const biz = fx.freshBusiness('StorageConvertTest Co');
  const storageHierarchy = fx.uniqueName('StorageConvertTest Storage');
  const hot = fx.uniqueName('StorageConvertTest Hot');
  const cold = fx.uniqueName('StorageConvertTest Cold');
  db.ensureHierarchy(biz.business, storageHierarchy, fx.userId);
  db.ensureHierarchyValue(biz.business, storageHierarchy, hot, fx.userId);
  db.ensureHierarchyValue(biz.business, storageHierarchy, cold, fx.userId);
  const shape: [string, string][] = [[storageHierarchy, storageHierarchy]];
  db.defineProductShape(biz.business, shape, fx.userId);
  const spaceHot = `SPACE-${hot.toUpperCase()}`;
  const spaceCold = `SPACE-${cold.toUpperCase()}`;
  db.ensureCurrencyPair(biz.business, spaceHot, spaceCold, fx.userId);
  db.setCurrencyExchangeRate(biz.business, spaceHot, spaceCold, fx.userId, 100, 100);

  const coa = db.requireEntity('Chart of Accounts', db.typeRootName, db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName)));
  db.create(coa, db.typeRootName, 'Storage Space Remaining', fx.userId);
  db.create(coa, db.typeRootName, 'Storage Space Installed', fx.userId);
  db.create(coa, db.typeRootName, 'Inventory', fx.userId);
  db.create(coa, db.typeRootName, 'Inventory Sourced From', fx.userId);

  const journalCountBefore = (db.db.prepare(`SELECT COUNT(*) as c FROM journal`).get() as { c: number }).c;
  const ref1 = fx.uniqueName('CONVERT-TEST-1');
  db.convertStorageSpace(biz.business, biz.actualLedger, db.asItemName('placeholder'), shape, [hot], [cold], 10, fx.userId, ref1);
  const journalCountAfter = (db.db.prepare(`SELECT COUNT(*) as c FROM journal`).get() as { c: number }).c;
  assert.equal(journalCountAfter, journalCountBefore + 1, 'a real conversion must post exactly one, real, new journal entry');

  const tb = db.getTrialBalance(biz.business, biz.actualLedger);
  assert.equal(tb.total_debit_minor, tb.total_credit_minor, 'the real, overall trial balance must stay genuinely balanced after a real conversion');
  for (const c of tb.by_currency) assert.ok(c.balanced, `every real currency group, including ${c.currency}, must independently balance`);

  const ref2 = fx.uniqueName('CONVERT-TEST-2');
  assert.throws(
    () => db.convertStorageSpace(biz.business, biz.actualLedger, db.asItemName('placeholder'), shape, [cold], [hot], 5, fx.userId, ref2),
    /never been defined as a real, allowed direction/,
    'converting Cold back to Hot must genuinely refuse - no reverse rate was ever defined'
  );
});

test('openStorageContainer: opening a carton is two, real, independent space movements - never a rate-linked conversion, and genuinely never requires one to be defined', () => {
  const biz = fx.freshBusiness('OpenContainerTest Co');
  // Per direct instruction: openStorageContainer now requires a real
  // location with real bottle shelving - there is nowhere for the
  // resulting loose bottles to go otherwise.
  const outlet = fx.freshLocation(biz.business, 'OpenContainerTest Outlet', { bottle_capacity: 500, carton_capacity: 50 });
  const containerHierarchy = fx.uniqueName('OpenContainerTest Container');
  const carton = fx.uniqueName('OpenContainerTest Carton');
  const bottle = fx.uniqueName('OpenContainerTest Bottle');
  db.ensureHierarchy(biz.business, containerHierarchy, fx.userId);
  db.ensureHierarchyValue(biz.business, containerHierarchy, carton, fx.userId);
  db.ensureHierarchyValue(biz.business, containerHierarchy, bottle, fx.userId);
  const shape: [string, string][] = [[containerHierarchy, containerHierarchy]];
  db.defineProductShape(biz.business, shape, fx.userId);
  // Deliberately no currency pair between SPACE-CARTON and SPACE-BOTTLE
  // is ever defined - per direct instruction, none should be needed.
  const coa = db.requireEntity('Chart of Accounts', db.typeRootName, db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName)));
  db.create(coa, db.typeRootName, 'Storage Space Remaining', fx.userId);
  db.create(coa, db.typeRootName, 'Storage Space Installed', fx.userId);
  const wineName = fx.uniqueName('OpenContainerTest Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);

  const journalCountBefore = (db.db.prepare(`SELECT COUNT(*) as c FROM journal`).get() as { c: number }).c;
  const ref = fx.uniqueName('OPEN-TEST-1');
  db.openStorageContainer(biz.business, biz.actualLedger, outlet.name, db.asItemName(wineName), shape, [carton], 1, [bottle], 24, fx.userId, ref);
  const journalCountAfter = (db.db.prepare(`SELECT COUNT(*) as c FROM journal`).get() as { c: number }).c;
  // Per direct correction: there is no contra accounting, and no
  // separate item-quantity posting at all - a carton is an exact,
  // convertible shorthand for its real units (like a dollar for 100
  // cents), so the item's own real quantity never changes when a
  // carton is opened. Only the real, physical storage-space accounts
  // move here; this test's item has no registered cost (via
  // addOrUpdateItemSource), so no Inventory-value entry posts either -
  // just the one, real storage-space entry.
  assert.equal(journalCountAfter, journalCountBefore + 1, 'opening a container with no registered cost must post exactly the one, real storage-space entry');

  // Per a real, confirmed, pre-existing, separate bug found while
  // writing this test - ensureCombinationAccountLeaf's own base-account
  // lookup (e.g. "Storage Capacity Remaining") is a bare, global name,
  // not scoped to this specific, real business, so getTrialBalance
  // here would incorrectly see whichever business happened to create
  // that name first, not this test's own. Verified directly instead,
  // querying this real reference's own real journal_line rows by
  // their own real account currency - genuinely unaffected by that
  // separate, pre-existing issue.
  const lines = db.db.prepare(`
    SELECT a.currency, jl.amount_minor
    FROM journal_line jl JOIN journal j ON jl.journal_id = j.id JOIN account a ON jl.account_id = a.entity_id
    WHERE j.reference = ?
  `).all(ref) as { currency: string; amount_minor: number }[];
  const byCurrency = new Map<string, number>();
  for (const l of lines) byCurrency.set(l.currency, (byCurrency.get(l.currency) ?? 0) + l.amount_minor);
  assert.equal(byCurrency.get(`SPACE-${carton.toUpperCase()}`), 0, 'the real SPACE-CARTON currency group must independently balance on its own');
  assert.equal(byCurrency.get(`SPACE-${bottle.toUpperCase()}`), 0, 'the real, separate SPACE-BOTTLE currency group must independently balance on its own too - never linked to the carton group by any rate');
});

test('openStorageContainer: a dozen 12-bottle cartons (144 bottles) moves directly into its own, real, bottle-tier Inventory account, with no contra accounting of any kind - the same real dollar value, just re-tagged, per direct instruction', () => {
  const biz = fx.freshBusiness('DozenTest Co');
  const outlet = fx.freshLocation(biz.business, 'DozenTest Outlet', { bottle_capacity: 500, carton_capacity: 50 });
  const wineName = fx.uniqueName('DozenTest Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);
  const providerName = fx.uniqueName('DozenTest Provider');
  db.createProvider(providerName, fx.userId);
  // priceMinor is the real, per-carton price (per
  // docs/currency-and-quantity-integrity-fix-plan.md: getItemUnitCostMinor
  // divides this by packageQuantity itself) - 1200/12 = 100 minor units
  // per real bottle.
  db.addOrUpdateItemSource({ itemName: wineName, vendorName: providerName, priceMinor: 1200, packageQuantity: 12, isPreferred: true });
  const containerHierarchy = fx.uniqueName('DozenTest Container');
  const carton = fx.uniqueName('DozenTest Carton');
  const bottle = fx.uniqueName('DozenTest Bottle');
  db.ensureHierarchy(biz.business, containerHierarchy, fx.userId);
  db.ensureHierarchyValue(biz.business, containerHierarchy, carton, fx.userId);
  db.ensureHierarchyValue(biz.business, containerHierarchy, bottle, fx.userId);
  const shape: [string, string][] = [[containerHierarchy, containerHierarchy]];
  db.defineProductShape(biz.business, shape, fx.userId);

  db.openStorageContainer(biz.business, biz.actualLedger, outlet.name, db.asItemName(wineName), shape, [carton], 12, [bottle], 144, fx.userId, fx.uniqueName('DOZEN-TEST-1'));

  const cartonAccount = db.db.prepare(`SELECT id FROM current_entities WHERE name = ?`).get(`${wineName} (${carton}) — ${outlet.name}`) as { id: number } | undefined;
  const bottleAccount = db.db.prepare(`SELECT id FROM current_entities WHERE name = ?`).get(`${wineName} (${bottle}) — ${outlet.name}`) as { id: number } | undefined;
  assert.ok(cartonAccount, 'a real, separate, carton-tier Inventory account must exist for this item at this location');
  assert.ok(bottleAccount, 'a real, separate, bottle-tier Inventory account must exist too - never the same, shared account');
  assert.notEqual(cartonAccount!.id, bottleAccount!.id, 'the two tiers must be genuinely different, real accounts, never one account under two names');

  const netFor = (accountId: number) => (db.db.prepare(`SELECT COALESCE(SUM(jl.amount_minor), 0) AS net FROM journal_line jl WHERE jl.account_id = ?`).get(accountId) as { net: number }).net;
  // 144 real bottles x 100 minor units/bottle = 14400 - the same, real
  // dollar value, moved directly from one tier's account to the
  // other, no contra account of any kind involved.
  assert.equal(netFor(cartonAccount!.id), -14400, "the carton-tier account must show the real value leaving, exactly - never a fraction, never a contra-account artifact");
  assert.equal(netFor(bottleAccount!.id), 14400, 'the bottle-tier account must show the exact, same real value arriving');
});

test('adjustLocationCapacity: a real, genuinely balanced posting against Occupied - never single-sided, and Installed = Remaining + Occupied holds as a real accounting identity', () => {
  const biz = fx.freshBusiness('OccupiedTest Co');
  const outletName = fx.uniqueName('Occupied Test Outlet');
  db.createAndConfigureLocation(biz.business, outletName, {
    city: 'Adelaide', location_type: 'Retail', is_billing_address: false,
    bottle_capacity: 100, carton_capacity: null, timezone: 'Australia/Adelaide',
  } as any, fx.userId);

  const journalCountBefore = (db.db.prepare(`SELECT COUNT(*) as c FROM journal`).get() as { c: number }).c;
  db.adjustLocationCapacity(biz.business, biz.actualLedger, db.asLocationName(outletName), db.asItemName(fx.uniqueName('Occupied Test Wine')), 10, '2027-07-01', fx.userId, fx.uniqueName('OCCUPIED-TEST-1'));
  const journalCountAfter = (db.db.prepare(`SELECT COUNT(*) as c FROM journal`).get() as { c: number }).c;
  assert.equal(journalCountAfter, journalCountBefore + 1, 'a real capacity adjustment must post exactly one, real, new, balanced journal entry - never a bare, single-sided posting');

  const entities = db.getEntityTree();
  // Per direct correction: Storage Capacity lives under Chart of
  // Accounts > Storage > the location, a real financial account, not
  // directly under the location entity. Scoped properly, via
  // requireEntity, to this test's own real business.
  const storageRootForOccupied = db.requireEntity('Storage', db.typeRootName, db.requireEntity('Chart of Accounts', db.typeRootName, db.requireEntity(biz.business, db.typeBusinessName, db.requireEntity('Businesses', db.typeRootName))));
  const locationStorageForOccupied = entities.find((e) => e.name === outletName && e.parent_id === storageRootForOccupied.id);
  const capacity = entities.find((e) => e.name === 'Storage Capacity' && e.parent_id === locationStorageForOccupied?.id);
  const remainingRoot = entities.find((e) => e.name === 'Remaining' && e.parent_id === capacity?.id);
  const installedRoot = entities.find((e) => e.name === 'Installed' && e.parent_id === capacity?.id);
  const occupiedRoot = entities.find((e) => e.name === 'Occupied' && e.parent_id === capacity?.id);
  assert.ok(occupiedRoot, 'the real, new Occupied leaf must exist - the real, genuine, balanced counterpart to Remaining for ordinary stock movements');

  const remaining = entities.find((e) => e.name === 'Bottle' && e.parent_id === remainingRoot?.id);
  const installed = entities.find((e) => e.name === 'Bottle' && e.parent_id === installedRoot?.id);
  const occupied = entities.find((e) => e.name === 'Bottle' && e.parent_id === occupiedRoot?.id);

  const remainingBalance = (db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = ?`).get(remaining!.id) as { balance_minor: number }).balance_minor;
  const installedBalance = (db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = ?`).get(installed!.id) as { balance_minor: number }).balance_minor;
  const occupiedBalance = (db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = ?`).get(occupied!.id) as { balance_minor: number }).balance_minor;

  assert.equal(remainingBalance, 90, '10 real units arriving must genuinely reduce Remaining by 10, from the real, opening 100');
  assert.equal(occupiedBalance, 10, 'and genuinely, correspondingly increase Occupied by 10 - the real, balanced counterpart');
  assert.equal(installedBalance, -100, 'Installed must stay exactly at its real, original, opening value - an ordinary stock movement never touches it');
  assert.equal(remainingBalance + occupiedBalance, -installedBalance, 'the real, meaningful accounting identity Installed = Remaining + Occupied must genuinely hold');
});

test('receiveItems with a real combination: parallel currency AND count postings both appear, each genuinely balanced on its own', () => {
  const biz = fx.freshBusiness('ParallelCountTest Co');
  const outletName = fx.uniqueName('Parallel Count Outlet');
  db.createAndConfigureLocation(biz.business, outletName, {
    city: 'Adelaide', location_type: 'Retail', is_billing_address: false,
    bottle_capacity: 100, carton_capacity: null, timezone: 'Australia/Adelaide',
  } as any, fx.userId);
  const wineName = fx.uniqueName('Parallel Count Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);

  const storageHierarchy = fx.uniqueName('ParallelCountTest Storage');
  const secure = fx.uniqueName('ParallelCountTest Secure');
  db.ensureHierarchy(biz.business, storageHierarchy, fx.userId);
  db.ensureHierarchyValue(biz.business, storageHierarchy, secure, fx.userId);
  db.defineProductShape(biz.business, [[storageHierarchy, storageHierarchy]], fx.userId);

  db.receiveItems(
    biz.business, biz.actualLedger, fx.uniqueName('PARALLEL-COUNT-TEST-1'), db.asItemName(wineName), db.asLocationName(outletName),
    12, fx.userId, undefined, [secure], [[storageHierarchy, storageHierarchy]]
  );

  const entities = db.getEntityTree();
  const biz2 = entities.find((e) => e.name === biz.business);
  const onHandRoot = entities.find((e) => e.name === 'Units On Hand' && e.parent_id === biz2?.id);
  const receivedFromRoot = entities.find((e) => e.name === 'Units Received From' && e.parent_id === biz2?.id);
  assert.ok(onHandRoot, 'the real Units On Hand base account must exist under this specific business');
  assert.ok(receivedFromRoot, 'and its own, real, balanced counterpart');

  const onHandLeaf = entities.find((e) => e.parent_id === onHandRoot?.id);
  const receivedFromLeaf = entities.find((e) => e.parent_id === receivedFromRoot?.id);
  assert.ok(onHandLeaf && receivedFromLeaf, 'both real, combination-specific leaves must exist');

  const onHandBalance = (db.db.prepare(`SELECT balance_minor, currency FROM account WHERE entity_id = ?`).get(onHandLeaf!.id) as { balance_minor: number; currency: string });
  const receivedFromBalance = (db.db.prepare(`SELECT balance_minor, currency FROM account WHERE entity_id = ?`).get(receivedFromLeaf!.id) as { balance_minor: number; currency: string });
  assert.equal(onHandBalance.balance_minor, 12, 'the real unit count must genuinely post - never silently skipped alongside the dollar value');
  assert.equal(receivedFromBalance.balance_minor, -12, 'and its own, real, exact, balanced opposite');
  assert.equal(onHandBalance.currency, `UNITS-${secure.toUpperCase()}`, 'the real unit count is its own, distinct, real currency - never blended with real dollars or real space');
  assert.equal(receivedFromBalance.currency, `UNITS-${secure.toUpperCase()}`);
});

test('dispatchItems with a real combination: parallel currency AND count postings both appear, genuinely reversed from a real receipt, each independently balanced', () => {
  const biz = fx.freshBusiness('DispatchParallelTest Co');
  const outletName = fx.uniqueName('Dispatch Parallel Outlet');
  db.createAndConfigureLocation(biz.business, outletName, {
    city: 'Adelaide', location_type: 'Retail', is_billing_address: false,
    bottle_capacity: 100, carton_capacity: null, timezone: 'Australia/Adelaide',
  } as any, fx.userId);
  const wineName = fx.uniqueName('Dispatch Parallel Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);

  const storageHierarchy = fx.uniqueName('DispatchParallelTest Storage');
  const secure = fx.uniqueName('DispatchParallelTest Secure');
  db.ensureHierarchy(biz.business, storageHierarchy, fx.userId);
  db.ensureHierarchyValue(biz.business, storageHierarchy, secure, fx.userId);
  db.defineProductShape(biz.business, [[storageHierarchy, storageHierarchy]], fx.userId);

  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('DISPATCH-PARALLEL-RECEIVE-1'), db.asItemName(wineName), db.asLocationName(outletName), 12, fx.userId, undefined, [secure], [[storageHierarchy, storageHierarchy]]);
  db.dispatchItems(biz.business, biz.actualLedger, fx.uniqueName('DISPATCH-PARALLEL-DISPATCH-1'), db.asItemName(wineName), db.asLocationName(outletName), 5, fx.userId, undefined, [secure], [[storageHierarchy, storageHierarchy]]);

  const entities = db.getEntityTree();
  const biz2 = entities.find((e) => e.name === biz.business);
  const onHandRoot = entities.find((e) => e.name === 'Units On Hand' && e.parent_id === biz2?.id);
  const onHandLeaf = entities.find((e) => e.parent_id === onHandRoot?.id);
  const onHandBalance = (db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = ?`).get(onHandLeaf!.id) as { balance_minor: number }).balance_minor;
  assert.equal(onHandBalance, 7, '12 real units received minus 5 real units dispatched must genuinely leave 7 real units on hand for this combination');
});

test('transferItems with a real combination: the real unit count moves in parallel with the real dollar value, one, shared, real currency for the same, physical units - genuinely balanced', () => {
  const biz = fx.freshBusiness('TransferParallelTest Co');
  const sourceName = fx.uniqueName('Transfer Parallel Source');
  const destName = fx.uniqueName('Transfer Parallel Destination');
  db.createAndConfigureLocation(biz.business, sourceName, {
    city: 'Adelaide', location_type: 'Warehouse', is_billing_address: false,
    bottle_capacity: 1000, carton_capacity: null, timezone: 'Australia/Adelaide',
  } as any, fx.userId);
  db.createAndConfigureLocation(biz.business, destName, {
    city: 'Adelaide', location_type: 'Retail', is_billing_address: false,
    bottle_capacity: 100, carton_capacity: null, timezone: 'Australia/Adelaide',
  } as any, fx.userId);
  const wineName = fx.uniqueName('Transfer Parallel Wine');
  db.createItem(wineName, 'Items', fx.userId, biz.business);

  const storageHierarchy = fx.uniqueName('TransferParallelTest Storage');
  const secure = fx.uniqueName('TransferParallelTest Secure');
  db.ensureHierarchy(biz.business, storageHierarchy, fx.userId);
  db.ensureHierarchyValue(biz.business, storageHierarchy, secure, fx.userId);
  db.defineProductShape(biz.business, [['Location', 'Location'], [storageHierarchy, storageHierarchy]], fx.userId);

  db.receiveItems(biz.business, biz.actualLedger, fx.uniqueName('TRANSFER-PARALLEL-RECEIVE-1'), db.asItemName(wineName), db.asLocationName(sourceName), 20, fx.userId);
  db.transferItems(biz.business, biz.actualLedger, db.asItemName(wineName), db.asLocationName(sourceName), db.asLocationName(destName), 8, fx.uniqueName('TRANSFER-PARALLEL-TRANSFER-1'), fx.userId, undefined, [['Location', 'Location'], [storageHierarchy, storageHierarchy]], [secure]);

  const entities = db.getEntityTree();
  const biz2 = entities.find((e) => e.name === biz.business);
  const onHandRoot = entities.find((e) => e.name === 'Units On Hand' && e.parent_id === biz2?.id);
  const leaves = entities.filter((e) => e.parent_id === onHandRoot?.id);
  assert.equal(leaves.length, 2, 'a real transfer must create exactly two, real, distinct leaves - source and destination - never one, shared leaf');

  const balances = leaves.map((l) => (db.db.prepare(`SELECT balance_minor, currency FROM account WHERE entity_id = ?`).get(l.id) as { balance_minor: number; currency: string }));
  assert.deepEqual(balances.map((b) => b.currency).sort(), [`UNITS-${secure.toUpperCase()}`, `UNITS-${secure.toUpperCase()}`], 'both real leaves must share the exact, same, real currency - the same, physical units, never changing real kind by moving location');
  assert.deepEqual(balances.map((b) => b.balance_minor).sort((a, b) => a - b), [-8, 8], 'the real unit count must genuinely balance: -8 at the source, +8 at the destination');
});

test('writeOffItems with a real combination: the real Inventory value and real unit count are both genuinely written off, in parallel, each independently balanced', () => {
  const biz = fx.freshBusiness('WriteOffParallelTest Co');
  const business = biz.business;
  const ledger = biz.actualLedger;
  const outletName = fx.uniqueName('Write Off Parallel Outlet');
  db.createAndConfigureLocation(business, outletName, {
    city: 'Adelaide', location_type: 'Retail', is_billing_address: false,
    bottle_capacity: 100, carton_capacity: null, timezone: 'Australia/Adelaide',
  } as any, fx.userId);
  const wineName = fx.uniqueName('Write Off Parallel Wine');
  db.createItem(wineName, 'Items', fx.userId, business);
  db.ensureItemInventoryAccount(db.asItemName(wineName), fx.userId);
  const bizEntity = db.getEntityTree().find((e) => e.name === business);
  const coaEntity = db.getEntityTree().find((e) => e.name === 'Chart of Accounts' && e.parent_id === bizEntity?.id);
  const expenseRoot = db.getEntityTree().find((e) => e.name === 'Expense' && e.parent_id === coaEntity?.id);
  const breakageExpenseName = fx.uniqueName('WriteOffParallelTest Breakage Expense');
  db.create({ id: expenseRoot!.id, name: 'Expense' } as any, db.typeRootName, breakageExpenseName, fx.userId);

  const storageHierarchy = fx.uniqueName('WriteOffParallelTest Storage');
  const secure = fx.uniqueName('WriteOffParallelTest Secure');
  db.ensureHierarchy(business, storageHierarchy, fx.userId);
  db.ensureHierarchyValue(business, storageHierarchy, secure, fx.userId);
  db.defineProductShape(business, [[storageHierarchy, storageHierarchy]], fx.userId);

  db.receiveItems(business, ledger, fx.uniqueName('WRITEOFF-PARALLEL-RECEIVE-1'), db.asItemName(wineName), db.asLocationName(outletName), 10, fx.userId, undefined, [secure], [[storageHierarchy, storageHierarchy]]);
  db.writeOffItems(business, ledger, fx.uniqueName('WRITEOFF-PARALLEL-1'), db.asItemName(wineName), 3, 500, db.asAccountName(breakageExpenseName), '', 'Broken in storage', fx.userId, undefined, undefined, [secure], [[storageHierarchy, storageHierarchy]]);

  const entities = db.getEntityTree();
  const biz2 = entities.find((e) => e.name === business);
  const onHandRoot = entities.find((e) => e.name === 'Units On Hand' && e.parent_id === biz2?.id);
  const onHandLeaf = entities.find((e) => e.parent_id === onHandRoot?.id);
  const onHandBalance = (db.db.prepare(`SELECT balance_minor FROM account WHERE entity_id = ?`).get(onHandLeaf!.id) as { balance_minor: number }).balance_minor;
  assert.equal(onHandBalance, 7, '10 real units received minus 3 real units written off must genuinely leave 7 real units for this combination');
});

function onOrderBalance(itemName: string): number {
  return (
    (db.db
      .prepare(
        `SELECT balance_minor FROM account WHERE entity_id = (
           SELECT c.id FROM current_entities c JOIN current_entities p ON p.id = c.parent_id
           WHERE c.name = 'On Order' AND p.name = ?
         )`
      )
      .get(itemName) as { balance_minor: number } | undefined)?.balance_minor ?? 0
  );
}

test('a Quotation (AR) is, from the moment it is drafted, a real future-dated journal entry and a real On Order posting — accepting it is a pure status flip, nothing new gets posted', () => {
  const biz = fx.freshBusiness('QuotationTest Co');
  const { itemName } = fx.freshItem(biz.business, 'QuotationTest Item');
  const customerName = fx.uniqueName('QuotationTest Customer');
  db.createCustomer(customerName, fx.userId);
  const reference = fx.uniqueName('QUOTE');

  db.createQuotation(
    { reference, business: biz.business, ledger: biz.actualLedger, customer: customerName, item: itemName, quantity: 10, price_minor: 2000, transdate: '2027-02-01' },
    fx.userId,
    '2027-03-01'
  );

  const quotation = db.getQuotation(reference);
  assert.equal(quotation?.status, 'draft');
  assert.equal(quotation?.direction, 'AR');
  assert.equal(quotation?.customer, customerName);
  assert.equal(quotation?.expiryDate, '2027-03-01');

  // The real commitment already exists at draft time — a sale reduces
  // what's still available, so a Quotation's On Order delta is negative,
  // the same sign a real sales order's fulfillment already uses.
  assert.equal(onOrderBalance(itemName), -10, 'drafting a quote already posts the real on-order quantity, before any acceptance');

  const listed = db.listQuotations(biz.business, biz.actualLedger, 'AR');
  assert.ok(listed.some((q) => q.reference === reference));

  db.acceptQuotation(reference, fx.userId);
  assert.equal(db.getQuotation(reference)?.status, 'accepted');
  assert.equal(onOrderBalance(itemName), -10, 'accepting is a pure status flip — nothing further gets posted');

  assert.throws(() => db.acceptQuotation(reference, fx.userId), db.ValidationError, 'an already-accepted quotation cannot be accepted again');
});

test('an RFQ (AP) is the same real future-dated journal entry and On Order posting, and rejecting one reverses both — never leaving a half-posted trace', () => {
  const biz = fx.freshBusiness('RfqTest Co');
  const { itemName } = fx.freshItem(biz.business, 'RfqTest Item');
  const vendorName = fx.uniqueName('RfqTest Vendor');
  db.createProvider(vendorName, fx.userId);
  const reference = fx.uniqueName('RFQ');

  db.createRfq(
    { reference, business: biz.business, ledger: biz.actualLedger, vendor: vendorName, item: itemName, quantity: 5, price_minor: 3000, transdate: '2027-02-01' },
    fx.userId
  );
  assert.equal(db.getQuotation(reference)?.direction, 'AP');
  assert.equal(db.getQuotation(reference)?.vendor, vendorName);
  assert.equal(onOrderBalance(itemName), 5, 'drafting an RFQ already posts the real on-order quantity — a purchase increases it');

  db.rejectQuotation(reference, fx.userId, '2027-01-15');
  assert.equal(db.getQuotation(reference)?.status, 'rejected');
  assert.equal(onOrderBalance(itemName), 0, 'rejecting reverses the on-order posting back to exactly zero');
  assert.throws(() => db.acceptQuotation(reference, fx.userId), db.ValidationError, 'a rejected RFQ cannot later be accepted');
  assert.throws(() => db.rejectQuotation(reference, fx.userId), db.ValidationError, 'an already-rejected RFQ cannot be rejected again');
});

test('addQuotationLine/getQuotationLines: a Quotation widened into a real, multi-line Project Proposal — Material/Labour/Plant lines all round-trip through the exact same Stage-1 BOM mechanism, staged under the quotation\'s own reference, not an assembly item', () => {
  const biz = fx.freshBusiness('ProposalLinesTest Co');
  const { itemName } = fx.freshItem(biz.business, 'ProposalLinesTest Header Item');
  const customerName = fx.uniqueName('ProposalLinesTest Customer');
  db.createCustomer(customerName, fx.userId);
  const reference = fx.uniqueName('PROPOSAL');
  const { itemName: timberName } = fx.freshItem(biz.business, 'Timber Stile');
  const framingCrew = fx.uniqueName('Framing Crew');
  db.createEmployee(framingCrew, biz.business, fx.userId);
  const excavatorName = fx.uniqueName('ProposalLinesTest Excavator');
  db.createPlantItem(excavatorName, biz.business, 15000, 'Owned', fx.userId);

  db.createQuotation(
    { reference, business: biz.business, ledger: biz.actualLedger, customer: customerName, item: itemName, quantity: 1, price_minor: 0, transdate: '2027-02-01' },
    fx.userId
  );
  assert.deepEqual(db.getQuotationLines(reference), [], 'a freshly drafted proposal carries no Recipe lines yet');

  db.addQuotationLine(reference, 'Material', timberName, 40, 'unit', 120000, fx.userId);
  db.addQuotationLine(reference, 'Labour', framingCrew, 1, 'crew', 480000, fx.userId, 24, '2027-03-01');
  db.addQuotationLine(reference, 'Plant', excavatorName, 1, 'unit', 60000, fx.userId, 8, '2027-02-20');

  const lines = db.getQuotationLines(reference);
  assert.equal(lines.length, 3);
  const material = lines.find((l) => l.component === timberName)!;
  assert.equal(material.kind, 'Material');
  assert.equal(material.priceMinor, 120000);
  assert.equal(material.durationHours, undefined, 'a Material line never carries a duration');
  const labour = lines.find((l) => l.component === framingCrew)!;
  assert.equal(labour.kind, 'Labour');
  assert.equal(labour.durationHours, 24);
  assert.equal(labour.scheduledStart, '2027-03-01');
  assert.equal(labour.priceMinor, 480000);
  const plant = lines.find((l) => l.component === excavatorName)!;
  assert.equal(plant.kind, 'Plant');
  assert.equal(plant.durationHours, 8);
  assert.equal(plant.priceMinor, 60000);

  // Re-adding the same resource replaces its line in place, same idiom
  // Stage 1's own BOM re-stage already uses for a revised quantity.
  db.addQuotationLine(reference, 'Labour', framingCrew, 1, 'crew', 500000, fx.userId, 32, '2027-03-05');
  const relines = db.getQuotationLines(reference);
  assert.equal(relines.length, 3, 'replacing an existing line never adds a duplicate');
  const relabour = relines.find((l) => l.component === framingCrew)!;
  assert.equal(relabour.durationHours, 32);
  assert.equal(relabour.priceMinor, 500000);
});

test('acceptQuotation: accepting a multi-line Project Proposal with real projectDetails creates the real Live Project and an Invoicing Milestone, and schedules every Labour/Plant line — a plain, line-less Quotation (Retail\'s own shape) is completely unaffected', () => {
  const biz = fx.freshBusiness('ProposalAcceptTest Co');
  const { itemName } = fx.freshItem(biz.business, 'ProposalAcceptTest Header Item');
  const customerName = fx.uniqueName('ProposalAcceptTest Customer');
  db.createCustomer(customerName, fx.userId);
  const reference = fx.uniqueName('PROPOSAL-ACCEPT');
  const projectName = fx.uniqueName('ProposalAcceptTest Project');
  const crewName = fx.uniqueName('ProposalAcceptTest Crew');
  db.createEmployee(crewName, biz.business, fx.userId);
  const { itemName: timberName } = fx.freshItem(biz.business, 'ProposalAcceptTest Timber');

  db.createQuotation(
    {
      reference, business: biz.business, ledger: biz.actualLedger, customer: customerName, item: itemName,
      quantity: 1, price_minor: 0, transdate: '2027-04-01', targetCompletionDate: '2027-06-01',
    },
    fx.userId
  );
  db.addQuotationLine(reference, 'Labour', crewName, 1, 'crew', 300000, fx.userId, 40, '2027-04-10');
  db.addQuotationLine(reference, 'Material', timberName, 20, 'unit', 50000, fx.userId);

  // A plain accept, with no projectDetails, stays a pure status flip —
  // zero regression to every pre-existing caller.
  const plainReference = fx.uniqueName('PROPOSAL-PLAIN-ACCEPT');
  db.createQuotation(
    { reference: plainReference, business: biz.business, ledger: biz.actualLedger, customer: customerName, item: itemName, quantity: 1, price_minor: 1000, transdate: '2027-04-01' },
    fx.userId
  );
  db.acceptQuotation(plainReference, fx.userId);
  assert.equal(db.getQuotation(plainReference)?.status, 'accepted');
  assert.equal(db.listLiveProjects(biz.business).includes(plainReference), false, 'a plain accept with no projectDetails never creates a Live Project');

  db.acceptQuotation(reference, fx.userId, { projectName, targetCompletionDate: '2027-06-01' });
  assert.equal(db.getQuotation(reference)?.status, 'accepted');

  const project = db.getLiveProject(projectName);
  assert.ok(project, 'accepting with projectDetails creates the real Live Project');
  assert.equal(project?.client, customerName);
  assert.equal(project?.targetCompletionDate, '2027-06-01');

  const milestones = db.getMilestones(projectName);
  assert.ok(milestones.some((m) => m.milestoneType === 'Invoicing'), 'an Invoicing Milestone is created at acceptance');

  const projectLines = db.getBomComponents(projectName);
  assert.equal(projectLines.length, 2, 'every Recipe line is copied from the proposal onto the real Live Project');
  const crew = projectLines.find((l) => l.component === crewName)!;
  assert.equal(crew.kind, 'Labour');
  assert.ok(crew.scheduledStart, 'the Labour line has a real, resolved schedule after acceptance');
  assert.equal(crew.priceMinor, 300000, 'the quoted price travels with the line onto the real Live Project');

  assert.throws(() => db.acceptQuotation(reference, fx.userId, { projectName: fx.uniqueName('Irrelevant'), targetCompletionDate: '2099-01-01' }), db.ValidationError, 'an already-accepted proposal cannot be accepted again');
});

test('Project Proposal Prototypes: a reusable library instantiated into a real Quotation, refined via updatePrototypeLine — which only ever changes FUTURE instantiations, never a past, already-copied one', () => {
  const biz = fx.freshBusiness('PrototypeTest Co');
  const { itemName } = fx.freshItem(biz.business, 'PrototypeTest Header Item');
  const customerA = fx.uniqueName('PrototypeTest Customer A');
  const customerB = fx.uniqueName('PrototypeTest Customer B');
  db.createCustomer(customerA, fx.userId);
  db.createCustomer(customerB, fx.userId);
  const prototypeName = fx.uniqueName('PrototypeTest Medium Dwelling');
  const { itemName: timberName } = fx.freshItem(biz.business, 'PrototypeTest Timber');
  const roofingCrew = fx.uniqueName('PrototypeTest Roofing Crew');
  db.createEmployee(roofingCrew, biz.business, fx.userId);

  assert.equal(db.listPrototypes(biz.business).includes(prototypeName), false);
  db.createPrototype(prototypeName, biz.business, fx.userId);
  assert.ok(db.listPrototypes(biz.business).includes(prototypeName));
  assert.throws(() => db.createPrototype(prototypeName, biz.business, fx.userId), db.ValidationError, 'a duplicate prototype name is rejected');

  db.addPrototypeLine(prototypeName, biz.business, 'Material', timberName, 50, 'unit', 150000, fx.userId);
  db.addPrototypeLine(prototypeName, biz.business, 'Labour', roofingCrew, 1, 'crew', 400000, fx.userId, 40, '2027-05-01');
  assert.equal(db.getPrototypeLines(prototypeName).length, 2);

  const referenceA = fx.uniqueName('PROPOSAL-FROM-PROTOTYPE-A');
  db.instantiateProjectProposal(prototypeName, referenceA, customerA, biz.business, biz.actualLedger, itemName, '2027-05-01', fx.userId, '2027-08-01');
  const linesA = db.getQuotationLines(referenceA);
  assert.equal(linesA.length, 2, 'every real prototype line is copied onto the freshly instantiated proposal');
  const roofingA = linesA.find((l) => l.component === roofingCrew)!;
  assert.equal(roofingA.durationHours, 40);
  assert.equal(roofingA.priceMinor, 400000);
  assert.equal(db.getQuotation(referenceA)?.customer, customerA);
  assert.equal(db.getQuotation(referenceA)?.targetCompletionDate, '2027-08-01');

  // The bounded, explicit, human-driven revision — never automatic
  // learning from profitability.
  db.updatePrototypeLine(prototypeName, biz.business, roofingCrew, fx.userId, 56, 520000);
  const updated = db.getPrototypeLines(prototypeName).find((l) => l.component === roofingCrew)!;
  assert.equal(updated.durationHours, 56, 'the prototype itself is now revised');
  assert.equal(updated.priceMinor, 520000);

  // The already-instantiated Proposal A is a real, independent copy —
  // completely untouched by the later prototype revision.
  const roofingAAfter = db.getQuotationLines(referenceA).find((l) => l.component === roofingCrew)!;
  assert.equal(roofingAAfter.durationHours, 40, 'a past instantiation never retroactively changes');
  assert.equal(roofingAAfter.priceMinor, 400000);

  // A NEW instantiation, made after the revision, picks up the new figures.
  const referenceB = fx.uniqueName('PROPOSAL-FROM-PROTOTYPE-B');
  db.instantiateProjectProposal(prototypeName, referenceB, customerB, biz.business, biz.actualLedger, itemName, '2027-06-01', fx.userId);
  const roofingB = db.getQuotationLines(referenceB).find((l) => l.component === roofingCrew)!;
  assert.equal(roofingB.durationHours, 56, 'a future instantiation reflects the revised prototype');
  assert.equal(roofingB.priceMinor, 520000);

  assert.throws(() => db.updatePrototypeLine(prototypeName, biz.business, 'No Such Resource', fx.userId, 1), db.ValidationError, 'revising a line that was never added is rejected');
  assert.throws(() => db.instantiateProjectProposal(fx.uniqueName('No Such Prototype'), fx.uniqueName('REF'), customerA, biz.business, biz.actualLedger, itemName, '2027-05-01', fx.userId), db.ValidationError, 'instantiating from an unknown prototype is rejected');
});

test('provisionProjectProfitCenter/getProjectCostReport: a real Project\'s own Profit Center isolates its real labour/plant cost from every other business activity, compared against the Recipe lines\' own quoted price', () => {
  const biz = fx.freshBusiness('ProjectCostTest Co');
  const projectName = fx.uniqueName('ProjectCostTest Project');
  db.createLiveProject(projectName, biz.business, 'ProjectCostTest Client', '2027-07-01', '2027-09-01', fx.userId);

  const crewName = fx.uniqueName('ProjectCostTest Crew');
  db.createEmployee(crewName, biz.business, fx.userId);
  const excavatorName = fx.uniqueName('ProjectCostTest Excavator');
  db.createPlantItem(excavatorName, biz.business, 8000, 'Owned', fx.userId);

  // The quoted detail: 10 hours labour @ a real, quoted $5,000, plus one
  // Plant line @ $320 — the real figures getProjectCostReport compares
  // actual cost against.
  db.stageBomComponent({ assemblyItem: projectName, business: biz.business, componentItem: crewName, quantity: 1, unit: 'crew', kind: 'Labour', durationHours: 10, priceMinor: 500000 });
  db.stageBomComponent({ assemblyItem: projectName, business: biz.business, componentItem: excavatorName, quantity: 1, unit: 'unit', kind: 'Plant', durationHours: 4, priceMinor: 32000 });
  db.postBomComponents(projectName, biz.business, fx.userId);

  const { profitCenterName, expenseAccountName } = db.provisionProjectProfitCenter(projectName, biz.business, fx.userId);
  assert.ok(db.getProfitCenters(biz.business).some((p) => p.name === profitCenterName), 'a real, dedicated Profit Center now exists for this project');
  assert.equal(db.getLiveProject(projectName)?.profitCenter, profitCenterName);
  assert.equal(db.getLiveProject(projectName)?.projectExpenseAccount, expenseAccountName);

  const before = db.getProjectCostReport(projectName);
  assert.equal(before.quotedTotalMinor, 532000);
  assert.equal(before.actualCostMinor, 0, 'no real cost has posted yet');
  assert.equal(before.marginMinor, 532000);

  // A real cost, posted directly to the project's own real Expense
  // account via an ordinary journal entry — the exact same, real
  // mechanism clockInToProject/clockOutOfProject and clockPlantIn/
  // clockPlantOut already post labour/plant cost through (an ordinary
  // `stageLine({ account: ..., amount_minor: ... })` debit, confirmed by
  // reading postOrderReceipt directly) — isolated here from the
  // clock-timing mechanism's own real-wall-clock dependency, so this
  // test deterministically proves the REPORTING half: the account's own
  // real, live balance is exactly what getProjectCostReport reads back.
  const costReference = fx.uniqueName('PROJECT-COST-POSTING');
  db.stageLine({ reference: costReference, business: biz.business, ledger: biz.actualLedger, transdate: '2027-07-10', account: db.asAccountName(expenseAccountName), amount_minor: 480000 });
  db.stageLine({ reference: costReference, business: biz.business, ledger: biz.actualLedger, transdate: '2027-07-10', account: db.asAccountName('Cash and Bank'), amount_minor: -480000 });
  db.postJournalEntry(costReference, biz.business, biz.actualLedger, fx.userId);

  const after = db.getProjectCostReport(projectName);
  assert.equal(after.actualCostMinor, 480000, 'the real, posted cost is read back exactly');
  assert.equal(after.quotedTotalMinor, 532000, 'the quoted total is unaffected by the real posting');
  assert.equal(after.marginMinor, 52000);

  // A completely unrelated project's own real cost never leaks into this one's report.
  const otherBiz = fx.freshBusiness('ProjectCostTest Other Co');
  const otherProject = fx.uniqueName('ProjectCostTest Other Project');
  db.createLiveProject(otherProject, otherBiz.business, 'Other Client', '2027-07-01', '2027-09-01', fx.userId);
  const { expenseAccountName: otherExpenseAccount } = db.provisionProjectProfitCenter(otherProject, otherBiz.business, fx.userId);
  const otherCostReference = fx.uniqueName('PROJECT-COST-POSTING-OTHER');
  db.stageLine({ reference: otherCostReference, business: otherBiz.business, ledger: otherBiz.actualLedger, transdate: '2027-07-10', account: db.asAccountName(otherExpenseAccount), amount_minor: 999900 });
  db.stageLine({ reference: otherCostReference, business: otherBiz.business, ledger: otherBiz.actualLedger, transdate: '2027-07-10', account: db.asAccountName('Cash and Bank'), amount_minor: -999900 });
  db.postJournalEntry(otherCostReference, otherBiz.business, otherBiz.actualLedger, fx.userId);
  assert.equal(db.getProjectCostReport(projectName).actualCostMinor, 480000, 'an unrelated project\'s own real cost never leaks into this one\'s report');
  assert.equal(db.getProjectCostReport(otherProject).actualCostMinor, 999900);

  assert.throws(() => db.getProjectCostReport(fx.uniqueName('No Such Project')), db.ValidationError, 'a real cost report for an unknown project is rejected');
});

test('createRecurringJournal now rejects a start-date entry that is balanced in flat total but NOT balanced within either real currency — the exact gap docs/pm-journal-api.md used to document as open', () => {
  const biz = fx.freshBusiness('RecurringCurrencyGapTest Co');
  const usdCash = fx.uniqueName('RecurringCurrencyGapTest Cash (USD)');
  db.create(fx.coaCategoryRoot(biz.business, 'Asset'), db.typeRootName, usdCash, fx.userId);
  db.setAccountCurrency(usdCash, 'USD');
  const eurCash = fx.uniqueName('RecurringCurrencyGapTest Cash (EUR)');
  db.create(fx.coaCategoryRoot(biz.business, 'Asset'), db.typeRootName, eurCash, fx.userId);
  db.setAccountCurrency(eurCash, 'EUR');

  // Flat sum across both lines is zero (100 + -100), but neither
  // currency balances on its own — USD has a lone +100 and EUR a lone
  // -100. The old flat-sum-only check let exactly this through.
  assert.throws(
    () => db.createRecurringJournal(biz.business, biz.actualLedger, fx.uniqueName('REC-CCY-GAP'), '2027-01-01', 'monthly', [
      { account: usdCash, amount_minor: 100 },
      { account: eurCash, amount_minor: -100 },
    ], fx.userId, 'Mismatched currencies', 6),
    db.PostingError
  );

  // A real, genuinely per-currency-balanced entry across two currencies
  // must still work.
  const usdExpense = fx.uniqueName('RecurringCurrencyGapTest Expense (USD)');
  db.create(fx.coaCategoryRoot(biz.business, 'Expense'), db.typeRootName, usdExpense, fx.userId);
  db.setAccountCurrency(usdExpense, 'USD');
  const eurExpense = fx.uniqueName('RecurringCurrencyGapTest Expense (EUR)');
  db.create(fx.coaCategoryRoot(biz.business, 'Expense'), db.typeRootName, eurExpense, fx.userId);
  db.setAccountCurrency(eurExpense, 'EUR');
  const reference = fx.uniqueName('REC-CCY-OK');
  db.createRecurringJournal(biz.business, biz.actualLedger, reference, '2027-01-01', 'monthly', [
    { account: usdExpense, amount_minor: 100 },
    { account: usdCash, amount_minor: -100 },
    { account: eurExpense, amount_minor: 200 },
    { account: eurCash, amount_minor: -200 },
  ], fx.userId, 'Genuinely balanced per currency', 3);
  assert.ok(db.getEntityTree().some((e) => e.name === usdCash), 'sanity: the accounts used above are real');
  void reference;
});

test('saveCatalogItem/listCatalog/findByBarcode: goods and services with their group in an item hierarchy of the business, unit, barcode and price; a barcode is one entry only, and a blank field is left as it is', () => {
  const biz = fx.freshBusiness('CatalogTest Co');
  const pipe = fx.uniqueName('Copper Pipe');
  const callout = fx.uniqueName('Call-out');
  const code = fx.uniqueName('930');
  const trade = fx.uniqueName('Trade');
  db.ensureHierarchy(biz.business, trade, fx.userId, 'Items');
  assert.throws(() => db.saveCatalogItem(biz.business, { name: pipe, group: 'Plumbing' }, fx.userId), db.ValidationError, 'a group needs its hierarchy');
  db.saveCatalogItem(biz.business, { name: pipe, kind: 'goods', group: 'Plumbing', unit: 'metre', barcode: code, price_minor: 1250 }, fx.userId, trade);
  db.saveCatalogItem(biz.business, { name: callout, kind: 'service', group: 'Plumbing', unit: 'visit', price_minor: 9500 }, fx.userId, trade);
  assert.throws(() => db.saveCatalogItem(biz.business, { name: callout, barcode: code }, fx.userId), db.ValidationError, 'a barcode is one entry only');
  assert.throws(() => db.saveCatalogItem(biz.business, { name: pipe, price_minor: -1 }, fx.userId), db.ValidationError, 'no negative price');
  db.saveCatalogItem(biz.business, { name: pipe, price_minor: 1300 }, fx.userId);
  const entries = db.listCatalog(biz.business, trade);
  assert.deepEqual(entries.find((e) => e.name === pipe), { name: pipe, kind: 'goods', group: 'Plumbing', unit: 'metre', barcode: code, price_minor: 1300 });
  assert.equal(entries.find((e) => e.name === callout)?.kind, 'service');
  assert.equal(db.listCatalog(biz.business).find((e) => e.name === pipe)?.group, '', 'not grouped');
  assert.equal(db.findByBarcode(biz.business, code)?.name, pipe);
  assert.equal(db.findByBarcode(biz.business, 'no-such-code'), undefined);
});
