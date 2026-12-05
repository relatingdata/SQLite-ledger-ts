// Documented in docs/pm-reports-reference.md, "The Reports API" -
// this file carries no further multiline comments.
import { db, getQualifiedDisplayName, getCombinationDisplayName, resolveBusinessCoaAccountId } from './db.js';
import { Hierarchy, Currency, type HierarchyTreeNode } from './primitives.js';
import { ValidationError, stageLine, postJournalEntry, getHierarchyGroups, getHierarchyParent, getHierarchyChildren, getBusinessHierarchy, asAccountName, requireEntity, typeBusinessName, typeRootName, getBusinessHomeCurrency, getCurrencyExchangeRate, getAccountProfitCenter, setActiveLedger, type BusinessName, type LedgerName, type UserId } from './db.js';
import { Entity } from './primitives.js';
import type { EntityNode } from './entity-driver.js';

export interface ReportRow {
  report: string;
  category: string;
  account: string;
  account_id: number;
  depth: number;
  combination_ids: string | null;
  accountnumber: string | null;
  balance_minor: number | null;
}

// account.currency is NOT the "is this real money" signal (NULL means
// "home currency," the normal case for almost every real financial
// account — only an explicit foreign-currency account like "Bank Account
// (DKK)" ever gets a non-null value here, confirmed directly against
// schema/00-core.sql's own comment on the column). A quantity-tracking
// account (per-item/per-location unit counts) or a Level-tracking account
// (Min/Max/Reorder/Shelf parameter postings, db-stock.ts's
// setLevelFigure) gets exactly the same NULL as a normal home-currency
// account once `stageLine` vivifies its `account` row — so this can't be
// told apart by currency at all.
//
// Nor is "did getBusinessReports' own Chart-of-Accounts walk reach this
// account" — tried next, and also wrong: real financial accounts the
// business genuinely owns, such as a vendor/customer's own direct AR/AP
// account (a Contact entity, not nested under the CoA tree at all — see
// getBalanceSheet's own separate `sumHierarchyDescendants` special case
// for exactly this) or "Breakage & Spoilage," never appear in that walk
// either, despite being real money. Excluding "not in getBusinessReports"
// would wrongly drop those too (confirmed directly: doing so flipped
// Trial Balance's own credit total further out of balance, not closer).
//
// The actual, reliable signal is the full, now-enumerated set of posting
// conventions this codebase uses for something that is NOT real money:
// quantity movements (`-QTY`/`-LOT-QTY` reference suffix), Level postings
// (`LEVEL-`/`LEVEL-CLEAR-` reference prefix), "Orders" entity-tree value/
// quantity tracking (db-stock.ts's placeOrder/fulfillOrder — `-PLACE-
// VALUE`/`-PLACE-ONORDER`/`-FULFILL-...-VALUE`/`-FULFILL-...-ONORDER`
// reference suffixes), and three synthetic-unit-currency conventions
// (storage-space-as-currency-design.md's `SPACE-<UNIT>` capacity
// accounts; the combination-product on-hand `UNITS-<...>` counters; and
// a plain item's own quantity-tracking accounts — ensureItemQuantityAccounts'
// On Order/Units Sold/Count Adjustment/Write-off siblings and
// ensureItemLocationQuantityAccount's per-location " — Qty" leaf — which
// setAccountCurrency tags with the item's own real unit_of_measure,
// e.g. "BOTTLE"/"CARTON", confirmed directly against both functions)
// — every one of these is deliberately outside the real, double-entry
// financial ledger by design, confirmed directly against the functions
// that create them, not inferred from a sample. The reference check
// alone is NOT sufficient for this last convention: receiveItems/
// transferItems/completeStockTake post plain-item quantity movements
// under the CALLER's own reference (no `-QTY` suffix at all, unlike
// postOrderReceipt's), so an opening-stock or transfer-time quantity
// posting can only be caught by its account's own real unit-of-measure
// currency, not by its journal reference.
// The synthetic-unit-currency signal alone (SPACE-<UNIT> capacity
// accounts, UNITS-<...> combination counters, and a plain item's own
// quantity-tracking accounts, tagged with its real unit_of_measure or the
// 'UNITS' fallback) — split out from nonMoneyAccountIds below so
// allAccountIds() can reuse exactly this part without also reusing the
// reference-pattern part, which is too broad to use as an exclusion (see
// allAccountIds' own comment on why).
function nonMoneyCurrencyAccountIds(): Set<number> {
  const unitsOfMeasure = (db.prepare(`SELECT DISTINCT UPPER(item_unit_of_measure) AS unit FROM contact WHERE item_unit_of_measure IS NOT NULL`).all() as { unit: string }[]).map((r) => r.unit);
  // 'UNITS' is ensureItemQuantityAccounts/ensureItemLocationQuantityAccount's
  // own fallback currency when an item has no unit_of_measure set at all.
  const unitCurrencies = [...new Set([...unitsOfMeasure, 'UNITS'])];
  const byCurrency =
    unitCurrencies.length === 0
      ? []
      : (db
          .prepare(`SELECT entity_id AS id FROM account WHERE currency LIKE 'SPACE-%' OR currency LIKE 'UNITS-%' OR currency IN (${unitCurrencies.map(() => '?').join(',')})`)
          .all(...unitCurrencies) as { id: number }[]);
  return new Set(byCurrency.map((r) => r.id));
}

function nonMoneyAccountIds(): Set<number> {
  const byReference = db
    .prepare(
      `SELECT DISTINCT jl.account_id AS id FROM journal_line jl JOIN journal j ON j.id = jl.journal_id
       WHERE j.reference LIKE '%-QTY' OR j.reference LIKE 'LEVEL-%' OR j.reference LIKE '%-PLACE-VALUE' OR j.reference LIKE '%-PLACE-ONORDER' OR j.reference LIKE '%-FULFILL-%'
          OR j.reference LIKE '%-LOT-QTY%' OR j.reference LIKE '%-LOT-VALUE%'`
    )
    .all() as { id: number }[];
  return new Set([...byReference.map((r) => r.id), ...nonMoneyCurrencyAccountIds()]);
}

// The real, complete universe of accounts getLedgerBalances/
// getLedgerBalancesByHierarchyStructural compute a balance for: every
// account that has at least one genuinely real posting — a journal_line
// under a reference that does NOT match any of the pseudo-posting
// conventions (`-QTY`/`LEVEL-`/`-PLACE-VALUE`/`-PLACE-ONORDER`/
// `-FULFILL-...`) — minus the synthetic-unit-currency accounts
// (nonMoneyCurrencyAccountIds — SPACE-/UNITS-/a real item's own
// unit-of-measure) that CAN receive a plain, non-pseudo-referenced
// posting too (see nonMoneyAccountIds' own comment on receiveItems/
// transferItems/completeStockTake) and so wouldn't otherwise be caught by
// the reference check alone.
//
// Two narrower alternatives were tried first and both broke a real,
// already-tested case (caught directly, not assumed correct just because
// a number changed):
//
// realAccountIds()/contactAccountIds() (a CoA/Customers/Vendors tree walk)
// — correctly excludes a pure quantity-tracking account (one living
// entirely outside that tree, with only pseudo-referenced postings ever),
// but genuinely misses a real, standing financial account created
// directly under a DIFFERENT root entirely — confirmed directly by
// tracing a real $95.57 `make test-e2e` Trial Balance residual back to
// exactly such an account ("Rivertown", a Division value under
// "Hierarchy", holding a real -4163-cent balance that vanished from every
// getLedgerBalances-based total because it was never reachable from any
// of the walked roots).
//
// Reusing nonMoneyAccountIds() wholesale (its reference-pattern check
// alone, as an exclusion) — wrongly zeroes an ordinary, genuinely
// real-money account that also happens to have received an incidental,
// single-sided "-QTY" posting mixed onto it (has_quantity_postings exists
// for exactly this case — to flag such a mix, not to hide it), since
// nonMoneyAccountIds' byReference check matches on that same reference
// regardless of whatever ELSE that account has posted. This function
// instead asks the opposite, narrower question per account — "has it
// EVER posted under a real reference" — which only a genuinely
// pseudo-only account answers no to.
//
// nonMoneyAccountIds() itself is untouched and stays exactly where it
// already was doing the right job: getTrialBalance's own total-only
// exclusion (full combined balance still visible in `rows`,
// has_quantity_postings still flags the mix) — getBalanceSheet/
// getProfitAndLoss need no equivalent since their own account universe is
// already structural (quantity/Level/Order-tracking pseudo-accounts live
// outside the CoA tree those two walk via getBusinessReports, confirmed
// directly, not assumed).
function allAccountIds(): Set<number> {
  const realPosted = db
    .prepare(
      `SELECT DISTINCT jl.account_id AS id FROM journal_line jl JOIN journal j ON j.id = jl.journal_id
       WHERE j.reference NOT LIKE '%-QTY' AND j.reference NOT LIKE 'LEVEL-%'
         AND j.reference NOT LIKE '%-PLACE-VALUE' AND j.reference NOT LIKE '%-PLACE-ONORDER' AND j.reference NOT LIKE '%-FULFILL-%'
         AND j.reference NOT LIKE '%-LOT-QTY%' AND j.reference NOT LIKE '%-LOT-VALUE%'`
    )
    .all() as { id: number }[];
  const nonMoneyCurrency = nonMoneyCurrencyAccountIds();
  return new Set(realPosted.map((r) => r.id).filter((id) => !nonMoneyCurrency.has(id)));
}

// The Chart of Accounts root a business's reports walk: its own copy.
function resolveBusinessReportsCoaRootId(business: string): number {
  const businessEntity = Entity.get(business, 'Businesses');
  const businessCoa = businessEntity ? Entity.getUnder('Chart of Accounts', businessEntity.id) : undefined;
  if (!businessCoa) throw new ValidationError(`"${business}" has no Chart of Accounts.`);
  return businessCoa.id;
}

// Replaces a `WITH RECURSIVE coa_walk ... current_entities` CTE joined to
// `account` in the same statement — a category-4 site, and the most
// involved one in this file (6 distinct entity roles: the walked node
// itself, its category, the category's relation target, the resolved
// report, the node's own relation target, and that relation target's own
// parent). The tree walk now happens via the EntityDriver; every
// id-to-name/parent/relation resolution below is a direct port of the
// original SQL's own JOIN conditions, preserving its exact one-hop/two-hop
// report disambiguation and its "ledger-scoped account displays its
// parent's name instead of its own" override. combination_ids is the one
// other approved JSON exception (see getTrialBalance's identical note
// below) — EntityNode deliberately doesn't carry it, so it's read
// directly off current_entities by id, a plain single-table lookup, not a
// category-4 join.
export function getBusinessReports(business: string): ReportRow[] {
  const rootId = resolveBusinessReportsCoaRootId(business);
  const categories = Entity.children(rootId);
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  type WalkNode = { id: number; name: string; depth: number; categoryId: number; parent_id: number | null; relation_id: number | null };
  const walk: WalkNode[] = [];
  for (const category of categories) {
    for (const node of Entity.descendantsWithDepth(category.id)) {
      walk.push({ id: node.id, name: node.name, depth: node.depth, categoryId: category.id, parent_id: node.parent_id, relation_id: node.relation_id });
    }
  }

  // Per-category report resolution (cat -> cat_relation -> rpt) — small
  // cardinality (one real top-level category at a time), each resolved
  // once and reused by every row under it. A category with no resolvable
  // report (missing relation_id, or a relation target with no report of
  // its own) is dropped entirely below, matching the original's INNER
  // JOINs on cat_relation/rpt.
  const reportByCategoryId = new Map<number, EntityNode>();
  for (const category of categories) {
    if (category.relation_id === null) continue;
    const catRelation = Entity.get(category.relation_id);
    if (!catRelation) continue;
    // business category -> global category -> report
    const rpt = catRelation.relation_id !== null ? Entity.get(catRelation.relation_id) : undefined;
    if (rpt) reportByCategoryId.set(category.id, rpt);
  }

  // Batch-resolve every walked row's own relation target (`rel`) and
  // parent (`parent_e`) — the ledger-scoped-account display-name override.
  const relIds = [...new Set(walk.map((w) => w.relation_id).filter((id): id is number => id !== null))];
  const relById = new Map(Entity.getMany(relIds).map((e) => [e.id, e]));
  const relParentIds = [...new Set([...relById.values()].map((rel) => rel.parent_id).filter((id): id is number => id !== null))];
  const relParentById = new Map(Entity.getMany(relParentIds).map((e) => [e.id, e]));
  const parentIds = [...new Set(walk.map((w) => w.parent_id).filter((id): id is number => id !== null))];
  const parentById = new Map(Entity.getMany(parentIds).map((e) => [e.id, e]));

  const walkIds = walk.map((w) => w.id);
  const combinationIdsById = new Map(
    walkIds.length === 0
      ? []
      : (db.prepare(`SELECT id, combination_ids FROM current_entities WHERE id IN (${walkIds.map(() => '?').join(',')})`).all(...walkIds) as { id: number; combination_ids: string | null }[]).map(
          (r) => [r.id, r.combination_ids] as const
        )
  );
  const accountById = new Map(
    walkIds.length === 0
      ? []
      : (db.prepare(`SELECT entity_id, accountnumber, balance_minor FROM account WHERE entity_id IN (${walkIds.map(() => '?').join(',')})`).all(...walkIds) as {
          entity_id: number;
          accountnumber: string | null;
          balance_minor: number;
        }[]
        ).map((a) => [a.entity_id, a] as const)
  );

  const result: ReportRow[] = [];
  for (const w of walk) {
    if (w.depth < 1) continue;
    const rpt = reportByCategoryId.get(w.categoryId);
    if (!rpt) continue;
    const category = categoryById.get(w.categoryId)!;
    const rel = w.relation_id !== null ? relById.get(w.relation_id) : undefined;
    const relParent = rel && rel.parent_id !== null ? relParentById.get(rel.parent_id) : undefined;
    const relParentIsLedgers = relParent?.name === 'Ledgers';
    const parentE = relParentIsLedgers && w.parent_id !== null ? parentById.get(w.parent_id) : undefined;
    const account = accountById.get(w.id);
    result.push({
      report: rpt.name,
      category: category.name,
      account: parentE?.name ?? w.name,
      account_id: w.id,
      depth: w.depth,
      combination_ids: combinationIdsById.get(w.id) ?? null,
      accountnumber: account?.accountnumber ?? null,
      balance_minor: account?.balance_minor ?? null,
    });
  }
  result.sort((a, b) => a.report.localeCompare(b.report) || a.category.localeCompare(b.category) || a.account.localeCompare(b.account));
  return result;
}

export interface ChartRow {
  id: number;
  name: string;
  depth: number;
  path: string;
  accountnumber: string | null;
  balance_minor: number | null;
}

export function setAccountCurrency(accountName: string, currency: string | null, entityId?: number): void {
  const id = entityId ?? Entity.get(accountName)?.id;
  if (id == null) throw new ValidationError(`No such account: "${accountName}".`);
  db.prepare(`INSERT INTO account (entity_id) VALUES (?) ON CONFLICT (entity_id) DO NOTHING`).run(id);
  const result = db.prepare(`UPDATE account SET currency = ? WHERE entity_id = ?`).run(currency, id);
  if (result.changes !== 1) throw new ValidationError(`No such account: "${accountName}".`);
}

export function ensureCurrencyAccount(baseAccountId: number, currency: string, userId: UserId): { name: string; id: number } {
  const base = Entity.get(baseAccountId);
  if (!base || base.parent_id === null) throw new ValidationError(`No such account id: ${baseAccountId}.`);
  const currencyAccountName = `${base.name} (${currency})`;
  const existing = Entity.getUnder(currencyAccountName, base.parent_id) ?? Entity.create(currencyAccountName, base.parent_id, userId);
  setAccountCurrency(currencyAccountName, currency, existing.id);
  return { name: currencyAccountName, id: existing.id };
}

export function ensureProfitCenterRetainedEarningsAccount(baseAccountId: number, profitCenterName: string, userId: UserId): { name: string; id: number } {
  const base = Entity.get(baseAccountId);
  if (!base || base.parent_id === null) throw new ValidationError(`No such account id: ${baseAccountId}.`);
  const pcAccountName = `${base.name} (Profit Center: ${profitCenterName})`;
  const existing = Entity.getUnder(pcAccountName, base.parent_id) ?? Entity.create(pcAccountName, base.parent_id, userId);
  return { name: pcAccountName, id: existing.id };
}

export function resolveCashAtBankAccount(business: BusinessName, currency: string | undefined, userId: UserId): { name: string; id: number } {
  requireEntity(business, typeBusinessName, requireEntity('Businesses', typeRootName));
  const assetId = resolveBusinessCoaAccountId(business, 'Asset');
  const existing = Entity.getUnder('Cash at Bank', assetId);
  const homeCurrency = getBusinessHomeCurrency(business) ?? undefined;
  const effectiveCurrency = currency ?? homeCurrency;

  if (!effectiveCurrency || effectiveCurrency === homeCurrency) {
    const legacyCashAndBank = Entity.getUnder('Cash and Bank', assetId);
    if (legacyCashAndBank) return { name: legacyCashAndBank.name, id: legacyCashAndBank.id };
    if (existing) return { name: existing.name, id: existing.id };
    const created = Entity.create('Cash at Bank', assetId, userId);
    return { name: created.name, id: created.id };
  }

  const currencyBase = existing ?? Entity.create('Cash at Bank', assetId, userId);
  const currencyLeaves = Entity.children(currencyBase.id).filter((c) => /\([A-Za-z]{3}\)$/.test(c.name));
  const existingLeaf = currencyLeaves.find((c) => c.name.endsWith(`(${effectiveCurrency})`));
  if (existingLeaf) return existingLeaf;
  return ensureCurrencyAccount(currencyBase.id, effectiveCurrency, userId);
}

// Structural plumbing the hierarchy/contact-type link mechanisms create as
// real, named child entities of their own (e.g. "Acme Corp — Contact
// Type: Customer") — never real accounts, excluded from the linked-rows
// walk below the same way this report already only shows real CoA
// leaves, not its own internal wiring.
function isStructuralWiringName(name: string): boolean {
  return name.includes(' — Hierarchy: ') || name.includes(' — Contact Type: ');
}

// Replaces a `WITH RECURSIVE walk ... current_entities` CTE this file used
// to run inline (twice — once per call site below), joined to `account`
// in the same statement: a category-4 site. The tree walk itself (depth +
// " > "-joined path, exactly matching the original SQL's own path-building)
// now happens here via the EntityDriver; only the resulting plain id list
// crosses back into SQL, to read `account.accountnumber`/`balance_minor`
// by id — a plain, non-entity table lookup, not a current_entities join.
// `excludeStructuralWiring` reproduces the second call site's own
// recursive-step filter: a node that fails the check is both excluded AND
// never descended into, same as the original CTE's recursive branch
// (its WHERE clause doesn't apply to the root/base case either way).
function walkChartTree(rootId: number, excludeStructuralWiring: boolean): Omit<ChartRow, 'accountnumber' | 'balance_minor'>[] {
  const root = Entity.get(rootId);
  if (!root) return [];
  const out: Omit<ChartRow, 'accountnumber' | 'balance_minor'>[] = [];
  function recurse(node: EntityNode, depth: number, path: string): void {
    out.push({ id: node.id, name: node.name, depth, path });
    for (const child of Entity.children(node.id)) {
      if (excludeStructuralWiring && isStructuralWiringName(child.name)) continue;
      recurse(child, depth + 1, `${path} > ${child.name}`);
    }
  }
  recurse(root, 0, root.name);
  return out;
}

function withAccountData(nodes: Omit<ChartRow, 'accountnumber' | 'balance_minor'>[]): ChartRow[] {
  if (nodes.length === 0) return [];
  const ids = nodes.map((n) => n.id);
  const accountRows = db
    .prepare(`SELECT entity_id, accountnumber, balance_minor FROM account WHERE entity_id IN (${ids.map(() => '?').join(',')})`)
    .all(...ids) as { entity_id: number; accountnumber: string | null; balance_minor: number }[];
  const accountByEntityId = new Map(accountRows.map((a) => [a.entity_id, a]));
  return nodes.map((n) => {
    const account = accountByEntityId.get(n.id);
    return { ...n, accountnumber: account?.accountnumber ?? null, balance_minor: account?.balance_minor ?? null };
  });
}

export function getChartOfAccounts(business: string): ChartRow[] {
  const rootId = resolveBusinessReportsCoaRootId(business);
  const rows = withAccountData(walkChartTree(rootId, false)).filter((r) => r.depth >= 1);

  const linkedRows: ChartRow[] = [];
  for (const row of rows) {
    for (const childRootName of getHierarchyChildren(row.name, 'Header Account')) {
      const childRoot = Entity.get(childRootName);
      if (!childRoot) continue;
      const descendants = withAccountData(walkChartTree(childRoot.id, true)).filter((r) => r.depth >= 1);
      for (const d of descendants) {
        linkedRows.push({ ...d, depth: row.depth + d.depth, path: `${row.path} > ${d.path}` });
      }
    }
  }

  return [...rows, ...linkedRows].sort((a, b) => a.path.localeCompare(b.path));
}

// Shared business/ledger id resolution — same pattern as db-journal.ts's
// identical local helpers, duplicated here rather than shared across files
// (small, local, per-file helpers, not a new cross-file abstraction).
function resolveBusinessEntityId(business: string): number | undefined {
  return Entity.get(business, 'Businesses')?.id;
}
function resolveLedgerEntityId(business: string, ledger: string): number | undefined {
  const businessId = resolveBusinessEntityId(business);
  if (businessId === undefined) return undefined;
  const ledgersRoot = Entity.getUnder('Ledgers', businessId);
  return ledgersRoot ? Entity.getUnder(ledger, ledgersRoot.id)?.id : undefined;
}

function resolveAccountHierarchyGroup(accountName: string, hierarchyPath: string[]): string | undefined {
  if (hierarchyPath.length === 0) return undefined;
  let current: string | undefined = accountName;
  for (const hierarchyName of hierarchyPath) {
    if (!current) return undefined;
    current = getHierarchyParent(current, hierarchyName);
  }
  return current;
}

// Both of these replace a `WITH RECURSIVE ... current_entities` CTE this
// file used to run inline — a category-4 join (current_entities joined
// against account/journal in the same statement), so the walk itself now
// happens here via the EntityDriver, and only a plain id list crosses back
// into SQL (`a.entity_id IN (...)`), keeping the financial query itself
// entity-backend-agnostic. `exactly(name)` guards each `findAll` nameSuffix
// lookup down to a true exact match (nameSuffix is `LIKE '%suffix'` under
// the hood, so e.g. a hypothetical "Our Chart of Accounts" would also
// match the suffix — there's no such entity in this domain, but filtering
// exactly in TS costs nothing and removes the possibility outright).
function exactly<T extends { name: string }>(name: string, nodes: T[]): T[] {
  return nodes.filter((n) => n.name === name);
}

// The real, chart-of-accounts subtree(s) — every business has its own
// "Chart of Accounts" root (plus one global template under Application),
// so, matching the original SQL's unscoped `WHERE name = 'Chart of
// Accounts'`, this walks every entity with that exact name, not just one
// business's. A root's own descent stops at (but still includes) any
// entity with a `contact` row — that entity's own sub-ledger detail isn't
// walked further, same as the original CTE's `WHERE NOT EXISTS (SELECT 1
// FROM contact WHERE entity_id = r.id)` guard on the *parent* side of the
// recursive step.
// Exported for getEntityTree (db.ts), which needs the exact same
// contact-stopping real-accounts walk for its own is_postable_account flag.
export function realAccountIds(): Set<number> {
  const roots = exactly('Chart of Accounts', Entity.findAll({ nameSuffix: 'Chart of Accounts' }));
  const contactEntityIds = new Set((db.prepare(`SELECT entity_id FROM contact`).all() as { entity_id: number }[]).map((r) => r.entity_id));
  const ids = new Set<number>();
  function walk(id: number): void {
    if (ids.has(id)) return;
    ids.add(id);
    if (contactEntityIds.has(id)) return;
    for (const child of Entity.children(id)) walk(child.id);
  }
  for (const root of roots) walk(root.id);
  return ids;
}

export function getLedgerBalancesByHierarchyStructural(
  businessName: BusinessName,
  ledgerName: LedgerName,
  hierarchyPath: string[],
  fromDate?: string,
  toDate?: string,
  excludeCloseEntries = false
): Map<number, Map<string | null, number>> {
  const ledgerId = resolveLedgerEntityId(businessName, ledgerName) ?? -1;
  const accountIds = [...allAccountIds()];
  if (accountIds.length === 0) return new Map();
  const rows = db
    .prepare(
      `SELECT a.entity_id AS id, SUM(jo.amount_minor) AS balance_minor
       FROM account a
       JOIN journal_occurrences jo ON jo.account_id = a.entity_id
       JOIN journal j ON j.id = jo.journal_id
       WHERE jo.ledger_id = ?
         AND (? IS NULL OR jo.transdate >= ?)
         AND (? IS NULL OR jo.transdate <= ?)
         AND (? = 0 OR j.reference NOT LIKE 'CLOSE-%')
         AND a.entity_id IN (${accountIds.map(() => '?').join(',')})
       GROUP BY a.entity_id`
    )
    .all(ledgerId, fromDate ?? null, fromDate ?? null, toDate ?? null, toDate ?? null, excludeCloseEntries ? 1 : 0, ...accountIds) as {
    id: number;
    balance_minor: number;
  }[];
  const nameById = new Map(Entity.getMany(rows.map((r) => r.id)).map((e) => [e.id, e.name]));
  const result = new Map<number, Map<string | null, number>>();
  for (const r of rows) {
    const accountName = nameById.get(r.id);
    const group = accountName !== undefined ? (resolveAccountHierarchyGroup(accountName, hierarchyPath) ?? null) : null;
    if (!result.has(r.id)) result.set(r.id, new Map());
    result.get(r.id)!.set(group, r.balance_minor);
  }
  return result;
}

export function getLedgerBalances(businessName: BusinessName, ledgerName: LedgerName, fromDate?: string, toDate?: string, excludeCloseEntries = false): Map<number, number> {
  const ledgerId = resolveLedgerEntityId(businessName, ledgerName) ?? -1;
  const accountIds = [...allAccountIds()];
  if (accountIds.length === 0) return new Map();
  const rows = db
    .prepare(
      `SELECT a.entity_id AS id,
              COALESCE(SUM(CASE WHEN jo.ledger_id = ?
                                 AND (? IS NULL OR jo.transdate >= ?)
                                 AND (? IS NULL OR jo.transdate <= ?)
                                 AND (? = 0 OR j.reference NOT LIKE 'CLOSE-%')
                                 THEN jo.amount_minor ELSE 0 END), 0) AS balance_minor
       FROM account a
       LEFT JOIN journal_occurrences jo ON jo.account_id = a.entity_id
       LEFT JOIN journal j ON j.id = jo.journal_id
       WHERE a.entity_id IN (${accountIds.map(() => '?').join(',')})
       GROUP BY a.entity_id`
    )
    .all(ledgerId, fromDate ?? null, fromDate ?? null, toDate ?? null, toDate ?? null, excludeCloseEntries ? 1 : 0, ...accountIds) as {
    id: number;
    balance_minor: number;
  }[];
  return new Map(rows.map((r) => [r.id, r.balance_minor]));
}

export interface TrialBalanceRow {
  id: number;
  name: string;
  accountnumber: string | null;
  debit_minor: number;
  credit_minor: number;
  currency: string | null;
  has_quantity_postings: boolean;
}

export interface TrialBalanceCurrencySubtotal {
  currency: string | null;
  total_debit_minor: number;
  total_credit_minor: number;
  balanced: boolean;
}

export interface TrialBalance {
  rows: TrialBalanceRow[];
  total_debit_minor: number;
  total_credit_minor: number;
  by_currency: TrialBalanceCurrencySubtotal[];
}

export function getTrialBalance(businessName: BusinessName, ledgerName: LedgerName, asOfDate?: string): TrialBalance {
  const balances = getLedgerBalances(businessName, ledgerName, undefined, asOfDate);
  // Stays raw SQL (category 4): needs e.combination_ids directly, which
  // EntityNode/getMany deliberately don't carry — combination_ids is the
  // one other approved JSON exception, explicitly out of the Entity-driver
  // migration's scope, so this join is the simplest way to get both an
  // account's identity and its combination_ids in one read.
  const accounts = db
    .prepare(`SELECT e.id, e.name, e.parent_id, e.combination_ids, a.accountnumber, a.currency FROM account a JOIN current_entities e ON e.id = a.entity_id`)
    .all() as { id: number; name: string; parent_id: number | null; combination_ids: string | null; accountnumber: string | null; currency: string | null }[];

  const relevantAccounts = accounts.filter((a) => (balances.get(a.id) ?? 0) !== 0);
  const nameCounts = new Map<string, number>();
  for (const a of relevantAccounts) nameCounts.set(a.name, (nameCounts.get(a.name) ?? 0) + 1);

  const quantityAccountIds = new Set(
    (
      db
        .prepare(`SELECT DISTINCT jl.account_id AS id FROM journal_line jl JOIN journal j ON j.id = jl.journal_id WHERE j.reference LIKE '%-QTY'`)
        .all() as { id: number }[]
    ).map((r) => r.id)
  );
  const excludedIds = nonMoneyAccountIds();

  const rows: TrialBalanceRow[] = accounts
    .map((a) => {
      const balance_minor = balances.get(a.id) ?? 0;
      const displayName = a.combination_ids != null ? getCombinationDisplayName(a.id) : (nameCounts.get(a.name) ?? 0) > 1 ? getQualifiedDisplayName(a.id) : a.name;
      return {
        id: a.id,
        name: displayName,
        accountnumber: a.accountnumber,
        debit_minor: balance_minor > 0 ? balance_minor : 0,
        credit_minor: balance_minor < 0 ? -balance_minor : 0,
        currency: a.currency,
        has_quantity_postings: quantityAccountIds.has(a.id),
      };
    })
    .filter((r) => r.debit_minor !== 0 || r.credit_minor !== 0)
    .sort((a, b) => (a.accountnumber ?? '').localeCompare(b.accountnumber ?? '') || a.name.localeCompare(b.name));

  const currencyTotals = new Map<string | null, { debit: number; credit: number }>();
  for (const r of rows) {
    const entry = currencyTotals.get(r.currency) ?? { debit: 0, credit: 0 };
    entry.debit += r.debit_minor;
    entry.credit += r.credit_minor;
    currencyTotals.set(r.currency, entry);
  }
  const by_currency: TrialBalanceCurrencySubtotal[] = [...currencyTotals.entries()]
    .map(([currency, { debit, credit }]) => ({ currency, total_debit_minor: debit, total_credit_minor: credit, balanced: debit === credit }))
    .sort((a, b) => (a.currency ?? '').localeCompare(b.currency ?? ''));

  // Combined totals are real-money-only: a quantity-, Level- or order-
  // tracking pseudo-account, or a synthetic-unit-currency capacity/
  // combination-counter account (see nonMoneyAccountIds' comment — NOT
  // the same thing as a null `currency`, which just means "home currency"
  // for an ordinary real account), is often deliberately single-line/
  // unbalanced by design (db-stock.ts's setLevelFigure/placeOrder, via
  // commitStagedQuantityMovement's `requireBalance: false`), so including
  // it here would both corrupt the dollar total and break the fundamental
  // debit==credit identity for reasons that have nothing to do with real
  // money. `rows` itself (and `by_currency`) keeps every account visible
  // for drill-down/diagnostics — only the headline total excludes them.
  const moneyRows = rows.filter((r) => !excludedIds.has(r.id));
  return {
    rows,
    total_debit_minor: moneyRows.reduce((s, r) => s + r.debit_minor, 0),
    total_credit_minor: moneyRows.reduce((s, r) => s + r.credit_minor, 0),
    by_currency,
  };
}

// --- Reports by currency (docs/pm-reports-reference.md, "Reports by currency") ---

/** An account's currency as reports show it: its own, or, when it has none
 * (or the home currency's own code), the business's home currency ('' when
 * the business has none set). */
export function reportCurrencyOf(business: BusinessName, accountCurrency: string | null): string {
  const home = getBusinessHomeCurrency(business) ?? '';
  return accountCurrency === null || accountCurrency === '' ? home : accountCurrency;
}

/** Every account's own currency (none: the home currency). */
function accountCurrencies(): Map<number, string | null> {
  const rows = db.prepare(`SELECT entity_id AS id, currency FROM account`).all() as { id: number; currency: string | null }[];
  return new Map(rows.map((r) => [r.id, r.currency]));
}

/** Whether an account's amounts are in `currency` (the business's home
 * currency when not given); an account with no account record is in the
 * home currency. */
export function inReportCurrency(business: BusinessName, currency?: string): (accountId: number) => boolean {
  const home = getBusinessHomeCurrency(business) ?? '';
  const wanted = currency === undefined || currency === '' ? home : currency;
  const own = accountCurrencies();
  return (accountId) => reportCurrencyOf(business, own.get(accountId) ?? null) === wanted;
}

/** The currencies a ledger has amounts in, as of a date: the business's
 * home currency first, then the others in order (each report screen's
 * Currency choices). */
export function getReportCurrencies(businessName: BusinessName, ledgerName: LedgerName, asOfDate?: string): string[] {
  const home = getBusinessHomeCurrency(businessName) ?? '';
  const balances = getLedgerBalances(businessName, ledgerName, undefined, asOfDate);
  const own = accountCurrencies();
  const money = new Set(getBusinessReports(businessName).map((r) => r.account_id));
  const found = new Set<string>();
  for (const [id, balance] of balances) {
    if (balance === 0 || !money.has(id)) continue;
    found.add(reportCurrencyOf(businessName, own.get(id) ?? null));
  }
  found.delete(home);
  return [home, ...[...found].sort()];
}

export interface StatementLine {
  name: string;
  accountnumber: string | null;
  debit_minor: number;
  credit_minor: number;
    is_contra: boolean;
}

export interface BalanceSheet {
  assets: StatementLine[];
  liabilities: StatementLine[];
  equity: StatementLine[];
    assets_tree: CategoryTreeNode[];
  liabilities_tree: CategoryTreeNode[];
  equity_tree: CategoryTreeNode[];
  total_assets_minor: number;
  total_liabilities_minor: number;
  total_equity_minor: number;
  balanced: boolean;
  /** The currency every amount here is in. */
  currency: string;
}

export function getBalanceSheet(businessName: BusinessName, ledgerName: LedgerName, asOfDate?: string, currency?: string): BalanceSheet {
  const inCurrency = inReportCurrency(businessName, currency);
  const balances = new Map([...getLedgerBalances(businessName, ledgerName, undefined, asOfDate)].filter(([id]) => inCurrency(id)));
  // Real money only, by construction: every row here already came from
  // getBusinessReports' own Chart-of-Accounts walk, and every pseudo-
  // account nonMoneyAccountIds excludes elsewhere (quantity/Level/Order-
  // tracking, synthetic-unit-currency capacity/combination counters)
  // lives under a different, non-CoA root entirely — confirmed directly
  // to never appear in this walk's own rows. No separate exclude-filter
  // is needed here (unlike getTrialBalance, which reads every account in
  // the system, CoA or not, and so does need one).
  const rows = getBusinessReports(businessName)
    .filter((r) => r.report === 'Balance Sheet')
    .map((r) => ({ ...r, balance_minor: balances.get(r.account_id) ?? 0 }))
    .filter((r) => r.balance_minor !== 0);

  const toLine = (r: (typeof rows)[number], normalSide: 'debit' | 'credit'): StatementLine => {
    const { debit_minor, credit_minor, is_contra } = Currency.toDebitCredit(r.balance_minor, normalSide);
    return {
      name: r.account,
      accountnumber: r.accountnumber,
      debit_minor,
      credit_minor,
      is_contra,
    };
  };

  const assets = rows.filter((r) => r.category === 'Asset').map((r) => toLine(r, 'debit'));
  const liabilities = rows.filter((r) => r.category === 'Liability').map((r) => toLine(r, 'credit'));
  const equity = rows.filter((r) => r.category === 'Equity').map((r) => toLine(r, 'credit'));

  const accountIdByName = new Map(rows.map((r) => [r.account, r.account_id]));
  const assets_tree = buildCategoryTree(assets, accountIdByName, 'Asset', 'debit', resolveBusinessCoaAccountId(businessName, 'Asset'));
  const liabilities_tree = buildCategoryTree(liabilities, accountIdByName, 'Liability', 'credit', resolveBusinessCoaAccountId(businessName, 'Liability'));
  const equity_tree: CategoryTreeNode[] = equity.map((l) => ({ name: l.name, accountnumber: l.accountnumber, is_leaf: true, debit_minor: l.debit_minor, credit_minor: l.credit_minor, is_contra: l.is_contra, children: [] }));

  const balanceSheetLedgerId = resolveLedgerEntityId(businessName, ledgerName) ?? -1;
  // Was a `WITH RECURSIVE walk ... current_entities` CTE — a category-4
  // join (current_entities' own id-walk feeding a journal_occurrences
  // filter in the same statement). The walk now happens via the
  // EntityDriver; only the resulting plain id list crosses back into SQL.
  // Unscoped exact-name lookup (possibly several matches, same as the
  // original SQL's unscoped `WHERE name IN (...)`) — see `exactly` above.
  const sumHierarchyDescendants = (headerAccountName: string): number => {
    const hierarchyChildren = getHierarchyChildren(headerAccountName, 'Header Account');
    const startNames = [headerAccountName, ...hierarchyChildren];
    const alreadyCapturedIds = new Set(rows.map((r) => r.account_id));
    const walkIds = new Set<number>();
    for (const name of startNames) {
      for (const root of exactly(name, Entity.findAll({ nameSuffix: name }))) {
        for (const node of Entity.descendantsWithDepth(root.id)) walkIds.add(node.id);
      }
    }
    const targetIds = [...walkIds].filter((id) => !alreadyCapturedIds.has(id) && inCurrency(id));
    if (targetIds.length === 0) return 0;
    const row = db
      .prepare(
        `SELECT COALESCE(SUM(jo.amount_minor), 0) AS total
         FROM journal_occurrences jo
         WHERE jo.account_id IN (${targetIds.map(() => '?').join(',')})
           AND jo.ledger_id = ?
           AND (? IS NULL OR jo.transdate <= ?)`
      )
      .get(...targetIds, balanceSheetLedgerId, asOfDate ?? null, asOfDate ?? null) as { total: number };
    return row.total;
  };

  const receivableTotal = sumHierarchyDescendants('Accounts Receivable');
  if (receivableTotal !== 0) {
    const line: StatementLine = {
      name: 'Accounts Receivable',
      accountnumber: null,
      debit_minor: receivableTotal > 0 ? receivableTotal : 0,
      credit_minor: receivableTotal < 0 ? -receivableTotal : 0,
      is_contra: receivableTotal < 0,
    };
    assets.push(line);
    assets_tree.push({ ...line, is_leaf: true, children: [] });
  }
  const payableTotal = sumHierarchyDescendants('Accounts Payable');
  if (payableTotal !== 0) {
    const line: StatementLine = {
      name: 'Accounts Payable',
      accountnumber: null,
      debit_minor: payableTotal > 0 ? payableTotal : 0,
      credit_minor: payableTotal < 0 ? -payableTotal : 0,
      is_contra: payableTotal > 0,
    };
    liabilities.push(line);
    liabilities_tree.push({ ...line, is_leaf: true, children: [] });
  }

  const { net_income_minor } = getProfitAndLoss(businessName, ledgerName, undefined, asOfDate, false, currency);
  if (net_income_minor !== 0) {
    const raw = -net_income_minor;
    const line: StatementLine = {
      name: 'Current Year Earnings',
      accountnumber: null,
      debit_minor: raw > 0 ? raw : 0,
      credit_minor: raw < 0 ? -raw : 0,
      is_contra: raw > 0,
    };
    equity.push(line);
    equity_tree.push({ ...line, is_leaf: true, children: [] });
  }

  const total_assets_minor = assets.reduce((s, l) => s + l.debit_minor - l.credit_minor, 0);
  const total_liabilities_minor = liabilities.reduce((s, l) => s + l.credit_minor - l.debit_minor, 0);
  const total_equity_minor = equity.reduce((s, l) => s + l.credit_minor - l.debit_minor, 0);

  return {
    assets,
    liabilities,
    equity,
    assets_tree,
    liabilities_tree,
    equity_tree,
    total_assets_minor,
    total_liabilities_minor,
    total_equity_minor,
    balanced: total_assets_minor === total_liabilities_minor + total_equity_minor,
    currency: currency || (getBusinessHomeCurrency(businessName) ?? ''),
  };
}

export interface ProfitAndLoss {
  income: StatementLine[];
  expenses: StatementLine[];
    cogs_expenses: StatementLine[];
    operating_expenses: StatementLine[];
    income_tree: CategoryTreeNode[];
  cogs_tree: CategoryTreeNode[];
  operating_expenses_tree: CategoryTreeNode[];
  total_income_minor: number;
  total_expenses_minor: number;
    gross_profit_minor: number;
  net_income_minor: number;
}

export interface CategoryTreeNode {
  name: string;
  accountnumber: string | null;
    is_leaf: boolean;
  debit_minor: number;
  credit_minor: number;
  is_contra: boolean;
    children: CategoryTreeNode[];
}

export function buildCategoryTree(lines: StatementLine[], accountIdByName: Map<string, number>, rootName: string, normalSide: 'debit' | 'credit' = 'debit', knownRootId?: number): CategoryTreeNode[] {
  const lineByAccountId = new Map(lines.map((l) => [accountIdByName.get(l.name), l]));

  const tree = Hierarchy.buildTree(
    rootName,
    (name, id) => {
      const line = id != null ? lineByAccountId.get(id) : undefined;
      return { amount_minor: line ? Currency.fromDebitCredit(line.debit_minor, line.credit_minor) : 0 };
    },
    undefined,
    knownRootId
  );

  function toCategoryNode(n: HierarchyTreeNode): CategoryTreeNode | null {
    const line = n.accountId != null ? lineByAccountId.get(n.accountId) : undefined;
    const children = n.children.map((c) => toCategoryNode(c)).filter((c): c is CategoryTreeNode => c !== null);
    const isLeaf = line !== undefined;
    if (!isLeaf && children.length === 0) return null;
    if (isLeaf) return { name: line.name, accountnumber: line.accountnumber, is_leaf: true, debit_minor: line.debit_minor, credit_minor: line.credit_minor, is_contra: line.is_contra, children: [] };
    const { debit_minor, credit_minor } = Currency.toDebitCredit(n.total.amount_minor, normalSide);
    return { name: n.name, accountnumber: null, is_leaf: false, debit_minor, credit_minor, is_contra: false, children: children.sort((a, b) => a.name.localeCompare(b.name)) };
  }

  const topLevel = tree.children.map((c) => toCategoryNode(c)).filter((c): c is CategoryTreeNode => c !== null);
  topLevel.sort((a, b) => a.name.localeCompare(b.name));
  return topLevel;
}

export function getProfitAndLoss(businessName: BusinessName, ledgerName: LedgerName, fromDate?: string, toDate?: string, excludeCloseEntries = true, currency?: string): ProfitAndLoss {
  const inCurrency = inReportCurrency(businessName, currency);
  const balances = new Map([...getLedgerBalances(businessName, ledgerName, fromDate, toDate, excludeCloseEntries)].filter(([id]) => inCurrency(id)));
  return buildProfitAndLossFromBalances(businessName, balances);
}

export function buildProfitAndLossFromBalances(business: string, balances: Map<number, number>): ProfitAndLoss {
  // Real money only, by construction — see getBalanceSheet's identical note.
  const rows = getBusinessReports(business)
    .filter((r) => r.report === 'Profit and Loss Statement')
    .map((r) => ({ ...r, balance_minor: balances.get(r.account_id) ?? 0 }))
    .filter((r) => r.balance_minor !== 0);

  const nameCounts = new Map<string, number>();
  for (const r of rows) nameCounts.set(r.account, (nameCounts.get(r.account) ?? 0) + 1);

  const toLine = (r: (typeof rows)[number], normalSide: 'debit' | 'credit'): StatementLine => {
    const { debit_minor, credit_minor, is_contra } = Currency.toDebitCredit(r.balance_minor, normalSide);
    const isDuplicated = (nameCounts.get(r.account) ?? 0) > 1;
    const name = r.combination_ids != null ? getCombinationDisplayName(r.account_id) : isDuplicated ? getQualifiedDisplayName(r.account_id) : r.account;
    return {
      name,
      accountnumber: r.accountnumber,
      debit_minor,
      credit_minor,
      is_contra,
    };
  };

  const income = rows.filter((r) => r.category === 'Income').map((r) => toLine(r, 'credit'));
  const expenseRows = rows.filter((r) => r.category === 'Expense');
  const expenses = expenseRows.map((r) => toLine(r, 'debit'));

  const cogsId = Entity.get('COGS')?.id ?? -1;
  const cogsAccountIds = new Set(Entity.findAll({ relationId: cogsId }).map((e) => e.id));
  const cogs_expenses = expenseRows.filter((r) => cogsAccountIds.has(r.account_id)).map((r) => toLine(r, 'debit'));
  const operating_expenses = expenseRows.filter((r) => !cogsAccountIds.has(r.account_id)).map((r) => toLine(r, 'debit'));

  const accountIdByName = new Map(rows.map((r) => [r.account, r.account_id]));
  const incomeRootId = resolveBusinessCoaAccountId(business as BusinessName, 'Income');
  const expenseRootId = resolveBusinessCoaAccountId(business as BusinessName, 'Expense');
  const income_tree = buildCategoryTree(income, accountIdByName, 'Income', 'credit', incomeRootId);
  const cogs_tree = buildCategoryTree(cogs_expenses, accountIdByName, 'Expense', 'debit', expenseRootId);
  const operating_expenses_tree = buildCategoryTree(operating_expenses, accountIdByName, 'Expense', 'debit', expenseRootId);

  const total_income_minor = income.reduce((s, l) => s + l.credit_minor - l.debit_minor, 0);
  const total_expenses_minor = expenses.reduce((s, l) => s + l.debit_minor - l.credit_minor, 0);
  const cogs_minor = cogs_expenses.reduce((s, l) => s + l.debit_minor - l.credit_minor, 0);

  return {
    income,
    expenses,
    cogs_expenses,
    operating_expenses,
    income_tree,
    cogs_tree,
    operating_expenses_tree,
    total_income_minor,
    total_expenses_minor,
    gross_profit_minor: total_income_minor - cogs_minor,
    net_income_minor: total_income_minor - total_expenses_minor,
  };
}

export interface ProfitAndLossByGroup {
  group: string | null;
  profitAndLoss: ProfitAndLoss;
}

export function getProfitAndLossByHierarchy(businessName: BusinessName, ledgerName: LedgerName, hierarchyPath: string[], fromDate?: string, toDate?: string): ProfitAndLossByGroup[] {
  const balancesByGroup = getLedgerBalancesByHierarchyStructural(businessName, ledgerName, hierarchyPath, fromDate, toDate, true);

  const byGroup = new Map<string | null, Map<number, number>>();
  for (const [accountId, groupMap] of balancesByGroup.entries()) {
    for (const [groupName, balance] of groupMap.entries()) {
      if (!byGroup.has(groupName)) byGroup.set(groupName, new Map());
      byGroup.get(groupName)!.set(accountId, balance);
    }
  }

  return Array.from(byGroup.entries())
    .sort(([a], [b]) => (a ?? '').localeCompare(b ?? ''))
    .map(([group, balances]) => ({
      group,
      profitAndLoss: buildProfitAndLossFromBalances(businessName, balances),
    }));
}

export function getProfitAndLossForHierarchyGroup(
  businessName: BusinessName,
  ledgerName: LedgerName,
  hierarchyPath: string[],
  groups: { name: string; parentName: string | null }[],
  groupName: string,
  fromDate?: string,
  toDate?: string
): ProfitAndLoss {
  const descendants = new Set<string>([groupName]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const g of groups) {
      if (g.parentName && descendants.has(g.parentName) && !descendants.has(g.name)) {
        descendants.add(g.name);
        grew = true;
      }
    }
  }
  const balancesByGroup = getLedgerBalancesByHierarchyStructural(businessName, ledgerName, hierarchyPath, fromDate, toDate, true);
  const combined = new Map<number, number>();
  for (const [accountId, groupMap] of balancesByGroup.entries()) {
    let total = 0;
    for (const [group, balance] of groupMap.entries()) {
      if (group !== null && descendants.has(group)) total += balance;
    }
    if (total !== 0) combined.set(accountId, total);
  }
  return buildProfitAndLossFromBalances(businessName, combined);
}

export interface ProfitAndLossByGroupNode extends ProfitAndLossByGroup {
  children: ProfitAndLossByGroupNode[];
}

export function getProfitAndLossByHierarchyTree(businessName: BusinessName, ledgerName: LedgerName, hierarchyPath: string[], hierarchyName: string, fromDate?: string, toDate?: string): ProfitAndLossByGroupNode[] {
  const flat = getProfitAndLossByHierarchy(businessName, ledgerName, hierarchyPath, fromDate, toDate);
  const groups = getHierarchyGroups(businessName, hierarchyName);
  const parentByName = new Map(groups.map((g) => [g.name, g.parentName]));

  const emptyProfitAndLoss: ProfitAndLoss = {
    income: [],
    expenses: [],
    cogs_expenses: [],
    operating_expenses: [],
    income_tree: [],
    cogs_tree: [],
    operating_expenses_tree: [],
    total_income_minor: 0,
    total_expenses_minor: 0,
    gross_profit_minor: 0,
    net_income_minor: 0,
  };

  const nodesByName = new Map<string | null, ProfitAndLossByGroupNode>();
  for (const entry of flat) {
    nodesByName.set(entry.group, { ...entry, children: [] });
  }
  for (const entry of flat) {
    if (entry.group === null) continue;
    let current: string | null = parentByName.get(entry.group) ?? null;
    while (current !== null && !nodesByName.has(current)) {
      nodesByName.set(current, { group: current, profitAndLoss: emptyProfitAndLoss, children: [] });
      current = parentByName.get(current) ?? null;
    }
  }

  const roots: ProfitAndLossByGroupNode[] = [];
  for (const [name, node] of nodesByName.entries()) {
    if (name === null) {
      roots.push(node);
      continue;
    }
    const parentName = parentByName.get(name) ?? null;
    if (parentName !== null && nodesByName.has(parentName)) {
      nodesByName.get(parentName)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortNode = (n: ProfitAndLossByGroupNode) => {
    n.children.sort((a, b) => (a.group ?? '').localeCompare(b.group ?? ''));
    n.children.forEach(sortNode);
  };
  roots.sort((a, b) => (a.group ?? '').localeCompare(b.group ?? ''));
  roots.forEach(sortNode);
  return roots;
}

export interface TrialBalanceComparisonRow {
  id: number;
  name: string;
  accountnumber: string | null;
  a_debit_minor: number;
  a_credit_minor: number;
  b_debit_minor: number;
  b_credit_minor: number;
}

export interface TrialBalanceComparison {
  ledgerA: LedgerName;
  ledgerB: LedgerName;
  rows: TrialBalanceComparisonRow[];
}

export function getTrialBalanceComparison(businessName: BusinessName, ledgerA: LedgerName, ledgerB: LedgerName): TrialBalanceComparison {
  const balancesA = getLedgerBalances(businessName, ledgerA);
  const balancesB = getLedgerBalances(businessName, ledgerB);
  const accountRows = db.prepare(`SELECT entity_id AS id, accountnumber FROM account`).all() as { id: number; accountnumber: string | null }[];
  const accountNames = new Map(Entity.getMany(accountRows.map((r) => r.id)).map((e) => [e.id, e.name] as const));
  // The original INNER JOIN silently dropped any account whose entity_id
  // had no current_entities row; mirrored here rather than defaulting to
  // an empty name.
  const accounts = accountRows
    .filter((r) => accountNames.has(r.id))
    .map((r) => ({ id: r.id, name: accountNames.get(r.id)!, accountnumber: r.accountnumber }));

  const rows: TrialBalanceComparisonRow[] = accounts
    .map((acct) => {
      const a = balancesA.get(acct.id) ?? 0;
      const b = balancesB.get(acct.id) ?? 0;
      return {
        id: acct.id,
        name: acct.name,
        accountnumber: acct.accountnumber,
        a_debit_minor: a > 0 ? a : 0,
        a_credit_minor: a < 0 ? -a : 0,
        b_debit_minor: b > 0 ? b : 0,
        b_credit_minor: b < 0 ? -b : 0,
      };
    })
    .filter((r) => r.a_debit_minor || r.a_credit_minor || r.b_debit_minor || r.b_credit_minor)
    .sort((x, y) => (x.accountnumber ?? '').localeCompare(y.accountnumber ?? '') || x.name.localeCompare(y.name));

  return { ledgerA, ledgerB, rows };
}

export interface ProfitAndLossComparisonLine {
  name: string;
  accountnumber: string | null;
  a_minor: number;
  b_minor: number;
  variance_minor: number;
}

export interface ProfitAndLossComparison {
  ledgerA: LedgerName;
  ledgerB: LedgerName;
  income: ProfitAndLossComparisonLine[];
  expenses: ProfitAndLossComparisonLine[];
  a_total_income_minor: number;
  b_total_income_minor: number;
  a_total_expenses_minor: number;
  b_total_expenses_minor: number;
  a_net_income_minor: number;
  b_net_income_minor: number;
  net_income_variance_minor: number;
}

export interface CloseBooksResult {
  reference: string;
  netIncomeMinor: number;
  accountsZeroed: number;
    groupBreakdown: { group: string | null; netIncomeMinor: number }[];
    profitCenterBreakdown: { profitCenter: string | null; netIncomeMinor: number }[];
}

export interface CloseBooksLine {
  account: string;
  accountId?: number;
  amount_minor: number;
}
interface ComputedClose {
  lines: CloseBooksLine[];
  netIncomeMinor: number;
  accountsZeroed: number;
  groupBreakdown: { group: string | null; netIncomeMinor: number }[];
  profitCenterBreakdown: { profitCenter: string | null; netIncomeMinor: number }[];
}

function computeCloseLines(businessName: BusinessName, ledger: LedgerName, asOfDate: string, retainedEarningsAccount: string, hierarchyPath: string[], userId?: UserId): ComputedClose {
  const balancesByGroup = getLedgerBalancesByHierarchyStructural(businessName, ledger, hierarchyPath, undefined, asOfDate);
  const rows = getBusinessReports(businessName).filter((r) => r.report === 'Profit and Loss Statement' || r.category === 'Income' || r.category === 'Expense');

  let netIncomeMinor = 0;
  let accountsZeroed = 0;
  const netByGroup = new Map<string, { group: string | null; currency: string | null; profitCenter: string | null; net: number }>();
  const lines: CloseBooksLine[] = [];

  for (const r of rows) {
    const groupBalances = balancesByGroup.get(r.account_id);
    if (!groupBalances) continue;
    const currency = (db.prepare(`SELECT currency FROM account WHERE entity_id = ?`).get(r.account_id) as { currency: string | null } | undefined)?.currency ?? null;
    const profitCenter = getAccountProfitCenter(r.account_id);
    let accountTotal = 0;
    for (const [groupName, balance] of groupBalances) {
      if (balance === 0) continue;
      accountTotal += balance;
      const key = `${groupName ?? ''}\u0000${currency ?? ''}\u0000${profitCenter ?? ''}`;
      const existing = netByGroup.get(key) ?? { group: groupName, currency, profitCenter, net: 0 };
      existing.net -= balance;
      netByGroup.set(key, existing);
    }
    if (accountTotal === 0) continue;
    lines.push({ account: r.account, accountId: r.account_id, amount_minor: -accountTotal });
    netIncomeMinor -= accountTotal;
    accountsZeroed += 1;
  }

  if (accountsZeroed > 0) {
    const netByCurrencyProfitCenter = new Map<string, { currency: string | null; profitCenter: string | null; net: number }>();
    for (const { currency, profitCenter, net } of netByGroup.values()) {
      const key = `${currency ?? ''}\u0000${profitCenter ?? ''}`;
      const existing = netByCurrencyProfitCenter.get(key) ?? { currency, profitCenter, net: 0 };
      existing.net += net;
      netByCurrencyProfitCenter.set(key, existing);
    }
    for (const { currency, profitCenter, net } of netByCurrencyProfitCenter.values()) {
      if (net === 0) continue;
      if ((currency || profitCenter) && userId) {
        const retainedEarningsId = Entity.get(retainedEarningsAccount)!.id;
        const target = profitCenter ? ensureProfitCenterRetainedEarningsAccount(retainedEarningsId, profitCenter, userId) : { id: retainedEarningsId, name: retainedEarningsAccount };
        const tagged = currency ? ensureCurrencyAccount(target.id, currency, userId) : target;
        lines.push({ account: tagged.name, accountId: tagged.id, amount_minor: -net });
      } else {
        lines.push({ account: retainedEarningsAccount, amount_minor: -net });
      }
    }
  }

  const groupBreakdown = (() => {
    const netByGroupCurrency = new Map<string, { group: string | null; currency: string | null; net: number }>();
    for (const { group, currency, net } of netByGroup.values()) {
      const key = `${group ?? ''}\u0000${currency ?? ''}`;
      const existing = netByGroupCurrency.get(key) ?? { group, currency, net: 0 };
      existing.net += net;
      netByGroupCurrency.set(key, existing);
    }
    return Array.from(netByGroupCurrency.values())
      .filter(({ net }) => net !== 0)
      .map(({ group, net }) => ({ group, netIncomeMinor: net }))
      .sort((a, b) => (a.group ?? '').localeCompare(b.group ?? ''));
  })();

  const profitCenterBreakdown = (() => {
    const netByProfitCenter = new Map<string | null, number>();
    for (const { profitCenter, net } of netByGroup.values()) {
      netByProfitCenter.set(profitCenter, (netByProfitCenter.get(profitCenter) ?? 0) + net);
    }
    return Array.from(netByProfitCenter.entries())
      .filter(([, net]) => net !== 0)
      .map(([profitCenter, net]) => ({ profitCenter, netIncomeMinor: net }))
      .sort((a, b) => (a.profitCenter ?? '').localeCompare(b.profitCenter ?? ''));
  })();

  return { lines, netIncomeMinor, accountsZeroed, groupBreakdown, profitCenterBreakdown };
}

export interface CloseBooksPreview {
  lines: CloseBooksLine[];
  netIncomeMinor: number;
  accountsZeroed: number;
  groupBreakdown: { group: string | null; netIncomeMinor: number }[];
  profitCenterBreakdown: { profitCenter: string | null; netIncomeMinor: number }[];
}


// --- Year-end translation (docs/pm-reports-reference.md, "Year-end translation") ---

export interface TranslationLine {
  currency: string;
  net_assets_minor: number;
  /** The rate used, to four decimal places (13600 is 1.3600). */
  rate: number;
  translated_minor: number;
  posted_minor: number;
}

/** Every foreign currency's net assets as at `date`, valued into the home
 * currency at its pair's sell rate (its buy rate when it has none): held in
 * Foreign Net Assets (<currency>), the other side in Foreign Currency
 * Translation Reserve, only the difference from what is already held being
 * posted (TRANSLATE-<ledger>-<date>-<n>). */
/** What the year-end translation would post as at `date`, posting nothing:
 * each foreign currency's line, the home clearing balance to move, and the
 * entry's lines (account, amount). */
export function previewTranslation(business: BusinessName, ledger: LedgerName, date: string): { lines: TranslationLine[]; clearing_moved_minor: number; postings: { account: string; amount_minor: number }[] } {
  const home = getBusinessHomeCurrency(business);
  if (!home) throw new ValidationError(`"${business}" has no home currency to translate into.`);
  const foreign = getReportCurrencies(business, ledger, date).filter((c) => c !== home && c !== '');
  const assetRoot = resolveBusinessCoaAccountId(business, 'Asset');
  const held = getLedgerBalances(business, ledger, undefined, date);
  const heldIn = (name: string) => {
    const id = Entity.getUnder(name, assetRoot)?.id;
    return id !== undefined ? (held.get(id) ?? 0) : 0;
  };
  const lines: TranslationLine[] = [];
  for (const currency of foreign) {
    const rate = getCurrencyExchangeRate(business, currency, home, 'sell') ?? getCurrencyExchangeRate(business, currency, home, 'buy');
    if (rate === null) throw new ValidationError(`There is no exchange rate from ${currency} to ${home} to translate ${currency} at.`);
    const sheet = getBalanceSheet(business, ledger, date, currency);
    // Its clearing account is the other half of the home currency's: left out (docs/pm-reports-reference.md)
    const net = sheet.total_assets_minor - sheet.total_liabilities_minor - heldIn(`FX Conversion Clearing (${currency})`);
    const translated = Math.round((net * rate) / 10000);
    lines.push({ currency, net_assets_minor: net, rate, translated_minor: translated, posted_minor: translated - heldIn(`Foreign Net Assets (${currency})`) });
  }
  // What the foreign currency held cost, now in the translated net assets: into the reserve
  const clearingMoved = 0 - heldIn(`FX Conversion Clearing (${home})`) || 0;
  const postings = lines.filter((l) => l.posted_minor !== 0).map((l) => ({ account: `Foreign Net Assets (${l.currency})`, amount_minor: l.posted_minor }));
  if (clearingMoved !== 0) postings.push({ account: `FX Conversion Clearing (${home})`, amount_minor: clearingMoved });
  // One line to the reserve: the other side of them all
  const reserveMinor = postings.reduce((t, p) => t + p.amount_minor, 0);
  if (reserveMinor !== 0) postings.push({ account: TRANSLATION_RESERVE, amount_minor: -reserveMinor });
  return { lines, clearing_moved_minor: clearingMoved, postings: postings.length > 1 ? postings : [] };
}

const TRANSLATION_RESERVE = 'Foreign Currency Translation Reserve';

/** Posts the year-end translation (previewTranslation), creating its
 * accounts when first needed: TRANSLATE-<ledger>-<date>-<n>, or nothing
 * when nothing has changed. */
export function translateToReportingCurrency(business: BusinessName, ledger: LedgerName, date: string, userId: UserId): { reference: string | null; lines: TranslationLine[]; clearing_moved_minor: number } {
  const preview = previewTranslation(business, ledger, date);
  if (preview.postings.length === 0) return { reference: null, lines: preview.lines, clearing_moved_minor: preview.clearing_moved_minor };
  const assetRoot = resolveBusinessCoaAccountId(business, 'Asset');
  const equityRoot = resolveBusinessCoaAccountId(business, 'Equity');
  for (const p of preview.postings) {
    const root = p.account === TRANSLATION_RESERVE ? equityRoot : assetRoot;
    if (!Entity.getUnder(p.account, root)) Entity.create(p.account, root, userId);
  }
  const ledgerId = resolveLedgerEntityId(business, ledger) ?? -1;
  const prefix = `TRANSLATE-${ledger}-${date}-`;
  const earlier = db.prepare(`SELECT COUNT(DISTINCT reference) AS n FROM journal WHERE ledger_id = ? AND reference LIKE ?`).get(ledgerId, `${prefix}%`) as { n: number };
  const reference = `${prefix}${earlier.n + 1}`;
  const description = `Foreign net assets translated into ${getBusinessHomeCurrency(business)}`;
  for (const p of preview.postings) stageLine({ reference, business, ledger, description, transdate: date, account: asAccountName(p.account), amount_minor: p.amount_minor });
  postJournalEntry(reference, business, ledger, userId);
  return { reference, lines: preview.lines, clearing_moved_minor: preview.clearing_moved_minor };
}
export function previewCloseBooks(businessName: BusinessName, ledger: LedgerName, asOfDate: string, retainedEarningsAccount: string, hierarchyPath: string[] = []): CloseBooksPreview {
  const computed = computeCloseLines(businessName, ledger, asOfDate, retainedEarningsAccount, hierarchyPath);
  if (computed.accountsZeroed === 0) {
    throw new ValidationError(`Nothing to close for "${ledger}" as of ${asOfDate} — every Income/Expense account is already zero.`);
  }
  return computed;
}

export function closeBooks(business: BusinessName, ledger: LedgerName, asOfDate: string, retainedEarningsAccount: string, userId: UserId, hierarchyPath: string[] = []): CloseBooksResult {
  const reference = `CLOSE-${ledger}-${asOfDate}`;
  const computed = computeCloseLines(business, ledger, asOfDate, retainedEarningsAccount, hierarchyPath, userId);

  if (computed.accountsZeroed === 0) {
    throw new ValidationError(`Nothing to close for "${ledger}" as of ${asOfDate} — every Income/Expense account is already zero.`);
  }

  for (const line of computed.lines) {
    stageLine({
      reference,
      business,
      ledger,
      transdate: asOfDate,
      account: asAccountName(line.account),
      accountId: line.accountId,
      amount_minor: line.amount_minor,
      memo: line.account === retainedEarningsAccount ? 'Year-end close — net income retained' : 'Year-end close',
    });
  }

  postJournalEntry(reference, business, ledger, userId);

  return { reference, netIncomeMinor: computed.netIncomeMinor, accountsZeroed: computed.accountsZeroed, groupBreakdown: computed.groupBreakdown, profitCenterBreakdown: computed.profitCenterBreakdown };
}

export interface RolloverResult {
  newLedger: LedgerName;
  accountsCarriedForward: number;
  openingBalanceReference: string;
}

export interface RolloverLine {
  account: string;
  amount_minor: number;
}
export interface ResolvedRollover {
  reference: string;
  lines: RolloverLine[];
  accountsCarriedForward: number;
}

export function resolveRolloverLines(business: BusinessName, oldLedger: LedgerName, newLedger: LedgerName, asOfDate: string, userId: UserId): ResolvedRollover {
  const businessId = Entity.get(business, 'Businesses')?.id;
  if (!businessId) throw new ValidationError(`No real business named "${business}".`);
  const ledgersRootId = Entity.getUnder('Ledgers', businessId)?.id;
  if (!ledgersRootId) throw new ValidationError(`No real "Ledgers" node for "${business}" — this business was not created with the current, real structure.`);
  const newLedgerId = Entity.getUnder(newLedger, ledgersRootId)?.id;
  if (!newLedgerId) throw new ValidationError(`No real ledger named "${newLedger}" under "${business}" — create it first.`);

  const bs = getBalanceSheet(business, oldLedger, asOfDate);
  const usedLines = [...bs.assets, ...bs.liabilities, ...bs.equity].filter((l) => l.debit_minor !== 0 || l.credit_minor !== 0);

  if (usedLines.length === 0) {
    throw new ValidationError(`Nothing to carry forward for "${oldLedger}" as of ${asOfDate} — every Balance Sheet account is already zero.`);
  }

  for (const line of usedLines) {
    const coaLeafId = resolveBusinessCoaAccountId(business, line.name);
    const existing = Entity.getUnder(newLedger, coaLeafId);
    if (!existing) {
      const node = Entity.create(newLedger, coaLeafId, userId);
      Entity.relate(node.id, null, userId, newLedgerId);
    }
  }

  const reference = `ROLLOVER-${newLedger}-${asOfDate}`;
  const lines: RolloverLine[] = usedLines.map((line) => ({ account: line.name, amount_minor: line.debit_minor - line.credit_minor }));

  return { reference, lines, accountsCarriedForward: usedLines.length };
}

export function rolloverToNewPeriod(business: BusinessName, oldLedger: LedgerName, newLedger: LedgerName, asOfDate: string, userId: UserId): RolloverResult {
  const resolved = resolveRolloverLines(business, oldLedger, newLedger, asOfDate, userId);

  for (const line of resolved.lines) {
    stageLine({
      reference: resolved.reference,
      business,
      ledger: newLedger,
      transdate: asOfDate,
      account: asAccountName(line.account),
      amount_minor: line.amount_minor,
      memo: `Opening balance carried forward from ${oldLedger}`,
    });
  }
  postJournalEntry(resolved.reference, business, newLedger, userId);
  setActiveLedger(business, newLedger, userId);

  return { newLedger, accountsCarriedForward: resolved.accountsCarriedForward, openingBalanceReference: resolved.reference };
}

export interface SalesReportLine {
  invoice_date: string;
  reference: string;
  item_name: string | null;
  description: string;
  quantity: number | null;
  unit_price_minor: number | null;
  amount_minor: number;
}

export interface SalesGroupSummary {
  group: string;
  quantity: number;
  amount_minor: number;
}

export interface SalesReport {
  detailed: SalesReportLine[];
  /** By the item hierarchy `hierarchy`, or by item when it is null. */
  group_summary: SalesGroupSummary[];
  hierarchy: string | null;
  total_quantity: number;
  total_amount_minor: number;
}

/** Every posted sale in a period, line by line, and summed by one of the
 * business's item hierarchies (the first it created, unless one is named),
 * or by item when it has none (docs/pm-domain-reference.md). */
export function getSalesReport(business: BusinessName, ledger: LedgerName, fromDate?: string, toDate?: string, itemHierarchy?: string): SalesReport {
  const businessId = resolveBusinessEntityId(business) ?? -1;
  const ledgerId = resolveLedgerEntityId(business, ledger) ?? -1;
  // item_name is resolved below via Entity.getMany, not joined in SQL here
  // (current_entities is a category-4 join site — SQL returns ids only,
  // the driver resolves names, the join happens in TypeScript, so this
  // stays backend-agnostic for entities).
  const rawRows = db
    .prepare(
      `SELECT i.invoice_date, i.reference, l.description,
              l.quantity, l.unit_price_minor, l.amount_minor, l.item_id
       FROM invoice_detail_line l
       JOIN invoice i ON i.id = l.invoice_id
       WHERE i.business_id = ?
         AND i.ledger_id = ?
         AND i.invoice_type = 'AR'
         AND i.document_type = 'invoice'
         AND i.status = 'posted'
         AND (? IS NULL OR i.invoice_date >= ?)
         AND (? IS NULL OR i.invoice_date <= ?)
       ORDER BY i.invoice_date, i.reference, l.line_order`
    )
    .all(businessId, ledgerId, fromDate ?? null, fromDate ?? null, toDate ?? null, toDate ?? null) as (Omit<SalesReportLine, 'item_name'> & { item_id: number | null })[];

  const itemIds = [...new Set(rawRows.map((r) => r.item_id).filter((id): id is number => id !== null))];
  const itemNameById = new Map(Entity.getMany(itemIds).map((e) => [e.id, e.name]));
  const rows: (SalesReportLine & { item_id: number | null })[] = rawRows.map((r) => ({
    ...r,
    item_name: r.item_id !== null ? (itemNameById.get(r.item_id) ?? null) : null,
  }));

  const itemHierarchies = getBusinessHierarchy(business).filter((g) => g.of === 'Items').map((g) => g.hierarchy);
  const hierarchy = itemHierarchy && itemHierarchies.includes(itemHierarchy) ? itemHierarchy : (itemHierarchies[0] ?? null);
  const other = '(—)';
  const groupOf = (r: { item_name: string | null; description: string }): string =>
    hierarchy === null ? (r.item_name ?? r.description) : (r.item_name ? getHierarchyParent(r.item_name, hierarchy) : undefined) ?? other;

  const summaryMap = new Map<string, { quantity: number; amount_minor: number }>();
  let total_quantity = 0;
  let total_amount_minor = 0;
  const detailed: SalesReportLine[] = [];
  for (const r of rows) {
    const { item_id, ...line } = r;
    detailed.push(line);
    const group = groupOf(line);
    const existing = summaryMap.get(group) ?? { quantity: 0, amount_minor: 0 };
    existing.quantity += line.quantity ?? 0;
    existing.amount_minor += line.amount_minor;
    summaryMap.set(group, existing);
    total_quantity += line.quantity ?? 0;
    total_amount_minor += line.amount_minor;
  }
  const group_summary = [...summaryMap.entries()]
    .map(([group, v]) => ({ group, ...v }))
    .sort((a, b) => b.amount_minor - a.amount_minor);

  return { detailed, group_summary, hierarchy, total_quantity, total_amount_minor };
}

export function getProfitAndLossComparison(businessName: BusinessName, ledgerA: LedgerName, ledgerB: LedgerName): ProfitAndLossComparison {
  const plA = getProfitAndLoss(businessName, ledgerA);
  const plB = getProfitAndLoss(businessName, ledgerB);

  function mergeLines(
    linesA: StatementLine[],
    linesB: StatementLine[],
    sign: 1 | -1
  ): ProfitAndLossComparisonLine[] {
    const names = new Set([...linesA.map((l) => l.name), ...linesB.map((l) => l.name)]);
    const rawBalance = (l: StatementLine | undefined) => (l ? l.debit_minor - l.credit_minor : 0);
    return Array.from(names).map((name) => {
      const la = linesA.find((l) => l.name === name);
      const lb = linesB.find((l) => l.name === name);
      const accountnumber = la?.accountnumber ?? lb?.accountnumber ?? null;
      const a_minor = sign * rawBalance(la);
      const b_minor = sign * rawBalance(lb);
      return { name, accountnumber, a_minor, b_minor, variance_minor: b_minor - a_minor };
    });
  }

  return {
    ledgerA,
    ledgerB,
    income: mergeLines(plA.income, plB.income, -1),
    expenses: mergeLines(plA.expenses, plB.expenses, 1),
    a_total_income_minor: plA.total_income_minor,
    b_total_income_minor: plB.total_income_minor,
    a_total_expenses_minor: plA.total_expenses_minor,
    b_total_expenses_minor: plB.total_expenses_minor,
    a_net_income_minor: plA.net_income_minor,
    b_net_income_minor: plB.net_income_minor,
    net_income_variance_minor: plB.net_income_minor - plA.net_income_minor,
  };
}

