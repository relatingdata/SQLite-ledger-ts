# Frontend Reference

## How much of Svelte this application actually uses

**Reactivity.** Most components use runes (`$state`, `$derived`,
`$props`); a few still use the legacy `$:` statement
(`docs/svelte-5-runes-migration-plan.md` tracks them).

**Shared state** is one module, `frontend/src/lib/state.svelte.ts`,
built on runes: `auth`, `session`, `translations`, the menu
(`menuTree`, `screenTitle`) and the unsaved-changes flag. A component
reads a value through its `current` property (`auth.current`,
`translations.current['Save']`). There are no `svelte/store` stores for
shared state and no state-management library.

**Components.** Most screens are one `+page.svelte` (markup, `<style>`
and `<script>` together). Shared pieces live in
`frontend/src/lib/components/` where the same shape is needed in more
than one place (`AddressList.svelte`, `OrgChartNode.svelte`,
`WeeklyHoursGrid.svelte`, …). Every screen is generated from
`application/application.entities` ("Generated transaction and report
screens", below).

**Dependencies** beyond Svelte and SvelteKit: `@keenmate/svelte-treeview`
(the Entity Tree page's tree) and `svelte-dnd-action` (drag and drop in
`AxisChooser.svelte`). Every other button, table and form is plain HTML
and CSS.

## CSS: one shared stylesheet, one panel standard

`frontend/src/lib/app.css`, imported once, globally, from the root
layout (`frontend/src/routes/+layout.svelte`). Holds the CSS custom
properties for color (`--paper`, `--paper-dim`, `--ink`, `--ink-soft`,
`--rule`, `--brass-dark`, and a few more), the native `fieldset`/
`legend` reset, and the single most load-bearing rule in the file,
`fieldset.page-title`.

**Every screen is exactly one, single, outer `<fieldset
class="page-title">`**, with its own name on the top border (a native
`<legend>`) and, when a screen has instructions, those instructions in
a directly-nested, tinted sub-box (`.intro`) — never a separate,
floating element above the panel, never a second, independent box
below it. Further, legitimately-distinct sub-panels a screen may need
(Business Setup's tree and detail panes; a Balance Sheet's own
Assets/Liabilities/Equity) nest *inside* the one outer box, never
beside it as separate panels.

```css
fieldset.page-title {
  display: flex;
  flex-direction: column;
  flex: 1;
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--rule);
  border-radius: 6px;
  background: var(--paper);
  padding: 0 1.2rem 0.9rem;
  margin: -14px 0 0;      /* see below */
}

fieldset.page-title:has(> .intro),
fieldset.card-legend:has(> .intro) {
  background: var(--paper-dim);
}
```

`:has(> .intro)` tints only a panel that has an `.intro` child. The
`margin: -14px 0 0` corrects for a native
HTML rendering fact: a `<legend>` straddles its own fieldset's top
border (half above, half below), so the fieldset's visible border
line sits below its raw bounding-box top — the negative margin pulls
the visible border up to align with a plain, non-fieldset sibling
(e.g. `<aside class="sidebar">`) that has no such offset.

`fieldset.card-legend` is the same pattern's sibling, used where a
panel's title and its direct content (a login form, a picker) are
conceptually one thing from the start, rather than a title merged into
an existing content area afterward.

**`<fieldset>` can never legally carry an interactive ARIA role** —
its fixed, implicit "group" semantic can't be overridden
(`role="toolbar"` is rejected outright by Svelte's a11y linter;
`role="group"` is redundant and still non-interactive to the linter).
The fix: move interactive semantics (`role="toolbar"`, `tabindex="0"`,
the keydown handler, `aria-describedby`, `aria-keyshortcuts`) onto a
plain, inner `<div>` wrapping just the list content, leaving the outer
`<fieldset>`/`<legend>` purely for its visual role. A test script
driving such a panel must target this inner element (e.g.
`.tree-panel [role="toolbar"]`), not the outer fieldset.

Each `+page.svelte` also has its own `<style>` block, and some restate
rules the shared stylesheet already sets.

**The top bar** (`.top-bar`, in `+layout.svelte`) uses the same
`fieldset`/`legend` mechanism, with a two-part flex row
(`justify-content: space-between`) so the current user/business/
ledger/language context sits at the left edge while "Change
password"/"Log out" sit at the right — both still genuinely part of
the one, same native legend.

## The data-entry screen pattern

```svelte
<fieldset class="page-title">
  <legend>{translations.current['Screen Name'] ?? 'Screen Name'}</legend>
  <p class="intro">{...instructions...}</p>

  {#if loading}
    <p>Loading…</p>
  {:else}
    {#if error}<p class="error">{error}</p>{/if}
    {#if message}<p class="success">{message}</p>{/if}
    <!-- fields or list -->
    <button class="btn" onclick={save} disabled={saving}>Save</button>
  {/if}
</fieldset>
```

Every field group inside is its own plain, nested `<fieldset>` (no
class needed — the global stylesheet's plain `fieldset` reset already
gives it a border and embedded legend), never a `<label>`-wrapped
`<input>` — the same native mechanism as the outer panel, all the way
down.

### Every transaction-posting screen and its backend calls

| Screen (route) | Backend calls |
|---|---|
| Invoiced Sale (`/arap/ar-sale`) | `postOnAccountInvoice` |
| AR Receipt (`/arap/ar-receipt`) | `proposeAllocation`, `recordSettlement` |
| Invoiced Purchase (`/arap/ap-purchase`) | `postOnAccountInvoice` |
| AP Payment (`/arap/ap-payment`) | `proposeAllocation`, `currencyShortfall`, `recordSettlement` |
| Cash Sale (`/arap/cash-sale`) | `completePosSale` |
| Cash Purchase (`/arap/cash-purchase`) | `completeCashPurchase` |
| POS Terminal (`/pos`) | `completePosSale` |
| General Journal (`/post`) | `stageLine`, `postJournalEntry` |
| Purchase Order (`/stock/po`) | `placePurchaseOrder` |
| Sales Order (`/stock/so`) | `placeSalesOrder` |
| Stock Receipt (`/stock/stock-receipt`) | `receiveOrder` |
| Stock Dispatch (`/stock/stock-dispatch`) | `dispatchOrder` |
| Stock Transfer (`/stock/transfer`) | `transferItems` |
| Stock Take (`/stock/stock-take`) | `completeStockTake` |
| Write-offs & Expiration (`/stock/write-offs`) | `writeOffItems`, `receiveLot`, `consumeFromLots` (Use stock from its lots), `getExpiringStock` |
| HR wage payment (`/hr`) | `payEmployeeWages` |
| Recurring transactions (`/post`, recurring; listed on `/recurring`, `listRecurringJournals`) | `createRecurringJournal` |
| Exchange Rates (`/exchange-rates`) | `setCurrencyExchangeRate`, `buyCurrency`, `sellCurrency` |
| Reconciliation (`/reconciliation`) | `importStatement`, `previewReconciliation`, `postBankItems`, `closeReconciliation` |
| Generate Purchase Orders (`/order-entry/generate-po`) | `proposePurchaseOrders`, `generatePurchaseOrders` |
| Generate Sales Invoices (`/order-entry/generate-invoices`) | `proposeSalesInvoices`, `generateSalesInvoices` |
| Assembly BOM Transfer (`/logistics/assembly-bom`) | `listAssemblyItems`, `previewAssembly`, `assembleFromBom` |
| Shipping (`/shipping`) | `listUnshippedDispatches`, `recordShipment`, `listShipments`, `markDelivered` |
| Price Lists (`/price-lists`) | `getPriceLists`, `createPriceList`, `getPriceListPrices`, `setListPrice`, `setContactPriceList` |
| Goods & Services (`/goods-services`) | `listCatalog`, `saveCatalogItem`, `findByBarcode`, `setItemTaxCode` (An item's own tax code: `formActions.saveItemTaxCode`, `sources.items`, `sources.taxRates`) |
| Jobs (`/jobs`) | `listJobs`, `getJobCards`, `createJob`, `issueToJob`, `bookTimeToJob`, `closeJob` |
| Taxes (`/setup/taxes`) | `listTaxCodes`, `setTaxCode`, `removeTaxRate`, `listTaxPrototypes`, `applyTaxPrototype`, `listTaxJurisdictions`, `setTaxAuthority`, `setTaxReturnBox`, `getTaxReturn`, `settleTaxReturn` |
| Currencies (`/setup/currencies`) | `listBusinessCurrencies`, `addBusinessCurrency`, `addBankAccount`, `setDatedExchangeRate` (`formActions.setDatedRate`), `listDatedExchangeRates` (`sources.datedRates`), `setTranslationTreatment` (`formActions.setTreatment`) |
| Payable Batch (`/vouchers/payable`) | `listDraftInvoices`, `postInvoiceById`, `discardDraftInvoice` |
| Payment Batch (`/vouchers/payment`) | `stageAPPayment`, `listStagedPayments`, `stagedShortfalls`, `postJournalEntry`, `discardStagedEntry` |
| General Ledger Batch (`/vouchers/general-ledger`) | `listStagedEntries`, `postJournalEntry`, `discardStagedEntry`, `getStagedLines`, `removeStagedLine` (an entry chosen under **Lines of** lists its lines, each with Remove) |
| Bad Debts (`/arap/bad-debts`) | `getDoubtfulDebts`, `provideDoubtfulDebts`, `writeOffDebt`, `recoverDebt`, `listDoubtfulDebtRules`, `setDoubtfulDebtRule`, `setDoubtfulPercent` |
| Income Tax (`/gl/income-tax`) | `getIncomeTax`, `provideIncomeTax`, `listIncomeTaxPrototypes`, `applyIncomeTaxPrototype`, `listProfitShares`, `setProfitShare` |
| Accruals (`/gl/accruals`) | `listAccruals`, `accrueAmount` |
| Checklists (`/quality/checklists`) | `createChecklist` (`formActions.checklistAction`), `addCheck` (`formActions.checkAction`), `listChecklists` (`formRecords.checklistRows`, `sources.checklistNames`) |
| Inspections (`/quality/inspections`) | `setQuarantineLocation` (`formActions.quarantineAction`), `startInspection` (`formActions.startInspectionAction`), `recordInspectionResult` (`formActions.resultAction`), `useInInspection` (`formActions.useInstrumentAction`, `formActions.useReagentAction`), `finishInspection` (`formActions.finishInspectionAction`), `getInspection` (`formOutcomes.inspectionDetail`), `listInspections` (`formRecords.inspectionRows`, `sources.openInspections`, `sources.allInspections`) |
| Nonconformances (`/quality/nonconformances`) | `holdStock` (`formActions.holdAction`), `disposeNonconformance` (`formActions.disposeAction`), `listNonconformances` (`formRecords.nonconformanceRows`, `sources.openNonconformances`) |
| Instruments (`/quality/instruments`) | `addInstrument` (`formActions.instrumentAction`), `calibrateInstrument` (`formActions.calibrateAction`), `listInstruments` (`formRecords.instrumentRows`, `sources.instrumentNames`), `instrumentImpact` (`formOutcomes.impactOutcome`) |
| Quality Review (`/quality/review`) | `startControlInspection` (`formActions.controlAction`), `qualityReview` (`formOutcomes.reviewOutcome`), `getBatchRecord` (`formOutcomes.batchOutcome`) |
| Bank Files (`/gl/bank-files`) | `setPayeeBankDetails` (`formActions.payeeBankAction`), `setBankFileDetails` (`formActions.bankFileDetailsAction`), `exportBankFile` (`formOutcomes.bankFile`); choices `sources.contactNames`, `sources.payingBanks` |
| Documents (`/gl/documents`) | `attachDocument` (`formActions.attachAction`), `listAttachments` and `getAttachment` (`formOutcomes.attachedDocuments`) |
| Expense Claims (`/gl/expense-claims`) | `listExpenseClaims` (`formRecords.expenseClaimRows`), `submitExpenseClaim` (`formActions.submitClaimAction`), `decideExpenseClaim` (`formActions.decideClaimAction`, `sources.submittedClaims`), `reimburseEmployee` (`formActions.reimburseAction`); choices `sources.employees`, `sources.expenseAccounts`, `sources.taxRates`, `sources.payingBanks` |
| Cards and Petty Cash (`/gl/cards`) | `listSpendingAccounts` (`formRecords.spendingAccountRows`), `spendFromAccount` (`formActions.spendAction`), `topUpPettyCash` (`formActions.topUpAction`), `payCreditCard` (`formActions.payCardAction`), `addCreditCard` (`formActions.addCardAction`), `addPettyCash` (`formActions.addFloatAction`); choices `sources.spendingSources`, `sources.cardNames`, `sources.floatNames`, `sources.payingBanks`, `sources.expenseAccounts`, `sources.taxRates` |
| Prepayments (`/gl/prepayments`) | `listPrepayments`, `prepayExpense`, `listTaxCodes` |
| Fringe Benefits (`/hr/fringe-benefits`) | `listFringeBenefits`, `recordFringeBenefit`, `listBenefitCategories`, `listFbtPrototypes`, `applyFbtPrototype`, `getFbtReturn`, `lodgeFbtReturn` |
| Loans (`/gl/loans`) | `listLoans`, `borrowLoan`, `getLoanSchedule`, `repayLoan`, `accrueLoanInterest` |
| Depreciated Assets (`/gl/fixed-assets`) | `listFixedAssets`, `acquireFixedAsset`, `getDepreciationSchedule`, `disposeFixedAsset`, `listAssetClasses`, `setAssetClass`, `listDepreciationPrototypes`, `applyDepreciationPrototype`, `getTaxDepreciation` |
| Year End Close and FX Adjustment (`/setup/yearend`, `/gl/fx-adjustment`) | `previewTranslation`, `translateToReportingCurrency` |

Each call does its whole operation in one transaction, posting what it
posts as entries through the core (*The Core Middleware*); a screen
builds no journal lines of its own.

The Cash screen (`/cash`) is an index of tiles: the cash sale and
purchase, receipt and payment, Reconciliation and Exchange Rates.

An entry typed a line at a time, or held for a second person to approve,
is staged in the ledger until posted or discarded (*The Core
Middleware*, "The calls, by area").

Every screen is built: none uses the stub template (`not-implemented`,
marked ⚠️ in the menu) now. The Screens Inventory below would mark one
"Not implemented".

## Screens inventory

The Screens Inventory, every route with its source file, size and
whether it is implemented, is generated from the route tree by
`make screens-inventory` (`scripts/generate-screens-inventory.ts`) into
`docs/screens-inventory.md`; the manual build regenerates it and
includes it after this chapter. It counts the generated pages too, so
the manual is built after `make generate`.

## `frontend/src/lib/api.ts` — the API module, made from the entities

`api.ts` is generated, by `make generate` (`generator/src/app-api.lfe`),
from `application/application.entities`; it is not edited. It holds one
exported interface for each Record under `Application/Records` (its
Fields, in order, each with its `Type`, `string` when none is given, and
`(Optional . yes)` for an optional one) and one client function for each
Call that has a `Client`, the function's name (*Application
Configuration*, "The frontend's calls"). Everything the client functions
share is `frontend/src/lib/api-runtime.ts`, which `api.ts` re-exports, so
the screens import every name from `$lib/api`: the request wrapper, the
CSV codec, the branded names, the decoders of encoded lists, and the few
types that are not plain records (unions, and records built from
others). The generator imports from the runtime each name the generated
text uses.

Every backend call is one `POST /api/call` whose body is CSV: the
first line is the call's name and its positional values, and any
further lines are line items (a cart's lines, a journal's lines).
`callRaw`/`callRawWithLines` send it with the bearer token from
`auth.current`, turn an `error` response line or an unreachable
backend into an `ApiError`, and clear the session on a `401`.
`callRow` reads a one-line result (`ok,value,…`) and `callTable` a
header row and data rows. Each call's positional order is its lambda's
arguments in the entities (its Call in `application/application.entities`). There is
no other request: the running version too is a call (`getHealth`), for
`checkVersion`.
`frontend/src/lib/matrix-api.ts` makes its own `/api/call` requests
(below).

![A screen's call: api.ts sends one CSV request to /api/call, the core's call entry reads it and runs one operation, and the reply comes back as a row, a table or an error.](diagrams/frontend-call-flow.svg)

**Branded types are declared again here, not imported**: the frontend
and backend are separate TypeScript projects. `BusinessName`,
`LedgerName`, `AccountName` and the rest, with `asBusinessName`,
`asLedgerName` and the other `as…Name()` functions, name the
kinds of thing the core's calls take by name.

**`checkVersion()`** compares the frontend's own build-time
`__APP_VERSION__` against the backend's live-reported version
(`compareVersions`, a proper numeric dot-separated comparison, never a
lexical string compare — `"0.0.0.99" > "0.0.0.100"` lexically but not
numerically). Whichever side is older is out of date: the frontend
reloads itself fully; the backend can't be restarted from here, so a
console warning is the most this call can do.

**Pass the resolved account id, not only the name.** Two accounts can
share a name (Open Container's `Remaining`/`Occupied` leaves, one per
combination), so wherever the backend has resolved an account id
(`StagedLine.accountId`, the per-line `accountId` of `CloseBooksPreview`,
the Storage Capacity accounts) the frontend sends that id back when
staging, and the core finds the account by that id.

**What an action posts is the core's to decide.** Open Container
(`openStorageContainer`), Receive Into Storage (`receiveIntoStorageStock`),
Close Books (`closeBooks`) and Rollover (`rolloverToNewPeriod`) are each
one call; a screen builds no journal lines of its own. Where a screen
shows what would be posted before it is, a preview call works it out
and keeps nothing (`previewCloseBooks`, `resolveRolloverLines`).

The screen calls them in order and posts the lines. Every other
posting screen makes one backend call that does the whole operation
in one transaction (`completePosSale`, `completeCashPurchase`,
`transferItems`, `postOnAccountInvoice`, `createLocation`, …).

**Notes on particular calls:**

- `createProvider`/`createCustomer`/`createEmployeeContact` give the
  new entity its Contact Type at once.
- `saveLocation` and `createLocation` both pass the business, so the
  core finds the location under that business's `Locations`.
- `getActiveLedger` backs the Session screen's ledger picker;
  `getProfitCenters`, `createProfitCenter`, `setProfitCenterCategory`
  and `setItemProfitCenter` back Business Structure's Profit Centers.
- `getUserRoleMatrix`/`setUserRoleInBusiness` are the per-business
  User × Role matrix, beside the global `getUsers`/`setUserRolesApi`.
- `ItemSourceInput.currency`: `null` means the business's own home
  currency; a non-null value is a separate, independently-priced row
  for the same item/provider pair, never a currency conversion.
- `listItems` and `listLocations` require the business.
- `convertStorageSpace`/`openStorageContainer` use the product
  combination mechanism, with hierarchies set up on `/setup/hierarchy`.
- `LocationInput.timezone` is a real IANA identifier, required, since
  a location's transactions record against that location's own local
  calendar day.
- `getLocationCurrencies`/`nominateLocationCurrency`: the further
  currencies a location trades in, usually none.
- `getStorageSpaceReport`: Storage Capacity accounts live under each
  Location, structurally outside Chart of Accounts, so the Trial
  Balance never shows them — this report reads them directly, grouped
  by location and storage-unit currency (`SPACE-CARTON`,
  `SPACE-BOTTLE`).

Some exports in `api-runtime.ts` are commented out with `// UNUSED
(checkpoint N)`; `docs/unused-functions.md` lists them.

## `frontend/src/lib/canned-journal.ts` — fresh references

No screen works out journal lines itself: what an action posts is the
core's to decide (Receive Into Storage calls `receiveIntoStorageStock`,
Open Container `openStorageContainer`, each one call). The module keeps
only **`freshReference`**, which makes a reference of the form
`<PREFIX>-<timestamp>-<random>` for an action that needs one.

## `/editor` — the generic entity editor

Generated from the list template, the list beside its forms
(`(Layout . side)`): `grids.entities` lists every entity in tree order,
its name indented by depth, with its parent and relation (the table
can have thousands of rows); a name that runs over a line or past 80
characters (code, a document) is shown by its first line, cut at 80,
with an ellipsis. Insert opens the New entity form, Delete
deletes the selected entity (`rowActions.deleteEntity`, after asking).
Under the selected entity's forms, **History** (`rowLoads.entityHistory`,
`getEntityHistory`) says everything ever said about it: each name it
had and each relation set or cleared, when and by whom.

Tests (*Testing: Unit*, "Running the tests"):
- "entity-history" (`shared-fixtures/tests/entity-history.csv`)

**`sources.parentableEntities`** is the parent/relation picker's list:
it leaves out Vocabulary's direct children that have no children of
their own (UI words and help-text sentences), but keeps the ones that
do, such as `Customers`, `Vendors` and `Relationship Types`, which are
real parents. The table still shows everything.

**Edit** (`rowLoads.entityEdit`, `formActions.saveEntity`): the
selected entity's name, parent, relation and account number. **The
re-parent guard rail** (§5 of
`docs/translator-form-and-guard-rails-plan.md`): a save that changes
the parent first asks, showing both the current and the proposed
parent, as a structural move is not an ordinary rename or relation
change. A second guard rail (§5) shows every entity that reaches the
selected one via a hierarchy link (`getHierarchyLinksPointingAt`), a
visible "why is this here" trail.

**Contact details** (`rowLoads.entityContact`,
`formActions.saveEntityContact`): the email and payment terms, the
fields that still live directly on the contact record; addresses,
phones and contact persons are handled entirely by the shared
`AddressList`/`PhoneList`/`ContactList` components. `setContact`
replaces every contact field, so the save sends the reminder level and
preferred language it read.

**New entity** (`formActions.createEntityNamed`) asks before creating
an entity whose name matches an existing one ignoring case, spaces and
punctuation. A new provider (under Accounts Payable, with no relation)
is created with `createProvider`, which gives it its Contact Type
(`docs/contact-types-and-translations.md`), and a new customer (under
Customers) with `createCustomer`.

Tests (*Testing: Unit*, "Running the tests"):
- "contact-addresses-by-keyboard" (`shared-fixtures/tests/contact-addresses-by-keyboard.csv`)

## `/login` — the login screen

Generated from the forms template: the `language` parameter
(`paramLoads.loginLanguage`, `reactions.displayLanguage`) and the
`logIn` action, which goes on to `/session`. The brand name itself (the
screen's `Keep Together`) is never line-broken mid-phrase: a non-breaking
space joins each word, regardless of which translated language wraps
around it, without forcing the whole sentence onto one line (which
would risk overflow on a narrow screen).

**Display language on login** sets only the login form's language.
It is the person's earlier choice if they made one, else the system
default (`getDefaultLanguage`, the application's `Languages` › `Default`), else English. If the
language list fails to load, the form stays in English.

RTL mirroring here needs an explicit override because absolute
left/right positioning does not automatically flip with `dir="rtl"`
the way `text-align` or `flex-direction` do.

Tests (*Testing: Unit*, "Running the tests"):
- "installation-check" (`shared-fixtures/tests/installation-check.csv`)

## Smaller files: short design notes

- **`/setup/users`** (generated, list template: `grids.users` and
  `grids.businessRoles`): the per-business User × Role matrix
  is kept beside the global roles and never changes them
  (`docs/user-business-role-matrix-design.md`).
- **`/setup/hierarchy`** (generated, list template): "Save as prototype" saves the
  selected hierarchy's tree of values (`saveHierarchyPrototype`), and
  "From a prototype" (`.prototype-form`, shown once a prototype exists)
  creates a hierarchy from one under a name the business gives it
  (`createHierarchyFromPrototype`).
- **`/setup/hierarchy`**: a new shape is entered as a list
  of (dimension name, hierarchy name) rows, the shape
  `defineProductShape` takes.
- **`reports/storage-space/+page.svelte`**: storage space is counted in
  cartons and bottles, so it is shown as whole numbers, not through
  `formatAmount`.
- **`reports/new-stock-on-hand/+page.svelte`**: the axis choices are
  Item, Location and Consolidated, plus the business's hierarchies once
  they load (`getAxisValues`).
- **`/setup/bank-accounts`** (generated, list template): a bank account
  can be registered for the business or for any value of its location
  hierarchies (`bankScopes`), from the postable asset accounts not yet
  registered (`bankAccountCandidates`).
- **`lib/treeAdapter.ts`**: converts the flat, `parent_id`-based entity
  list into the dot-separated path format `@keenmate/svelte-treeview`
  expects (`"1"`, `"1.1"`, `"1.1.2"`, ...), assigning each node's
  position among its siblings by name order.
- **`lib/components/WeeklyHoursGrid.svelte`**: the local working copy
  is one row per day of the week, always all 7, with an "on" flag
  driving whether that day's times are actually included in the
  emitted `lines`.

## `frontend/src/lib/components/AddressList.svelte` — the combined address box

Address line 1/2 are combined into a single multi-line "Building &
Street Address" box in the UI, not two separate fields. Still stored
as `address_line1`/`address_line2` on the backend (no schema change):
the first line a person types becomes `address_line1`, everything
after becomes `address_line2`, joined back into one box the same way
when re-displayed.

## `frontend/src/app.d.ts` — SvelteKit app types

`version` is the frontend's own build-time version, injected by
`vite.config.ts` from the same single `VERSION` file the backend reads
at startup (see `checkVersion` in the api.ts chapter above).

## `frontend/src/lib/matrix-api.ts` — self-contained fetch wrapper

Its own small `/api/call` wrapper for the matrix reports, with the same
request shape as `api.ts`'s `callRaw` (which `api.ts` does not export).

## `/setup/chart-of-accounts` — the CoA tree

Generated from the forms template: the tree is `trees.chartOfAccounts`,
clicking an account setting the `account` parameter;
`states.accountChosen` names it, and is `editable` unless it is a
structural anchor. Under it, `formActions.addChildAccount` adds a child
(`createEntity` with the parent's id, so a name found twice in the tree
is no problem), `formActions.renameAccount` renames it (`renameEntity`,
keeping its parent and account number; its name first from
`sectionLoads.accountName`) and `formActions.deleteAccount` deletes it
(`revokeEntity`), after asking, by its button or the Delete key.

**Structural anchors**: the five top-level report categories, and the
few further anchors the reports rest on (Sales Revenue, Cost of Goods
Sold, Inventory), cannot be renamed or deleted here, even
where `revokeEntity` would allow it, because the Balance Sheet and P&L
are built on them.

Tests (*Testing: Unit*, "Running the tests"):
- "chart-of-accounts-edit" (`shared-fixtures/tests/chart-of-accounts-edit.csv`)


## The remaining screens, by route

Among the generated pages are `/account/password` (Account Settings:
the user's own password, page size, number format and date format),
`/reports/stock-out-risk` (`getStockOutRiskReport`; *The Core
Middleware*, "Reorder levels") and `/setup/tree` (the whole
entity tree, read-only, template `tree`).

Section pages of tiles, one per screen in the section (template
`tiles`): `/arap`, `/stock` and `/reports`.

Generated list pages (template `forms`): `/invoices` (Sales and Purchase Invoices:
`listInvoices`, `getInvoiceById`,
`getInvoiceOutstanding`; *The Core Middleware*, "Invoices")
and `/projects` (clocking employees in and out of projects:
`clockInToProject`, `clockOutOfProject`, `getOpenProjectClock`; *Core
Domain Reference*, "Clocking on to a project's expense account"; and the
project views: `listLiveProjects`, `getMilestones`, `getProjectCostReport`,
`listPrototypes`, `listPlant`, `listSkills`, `untagSkill`,
`addQuotationLine`; *Project Builder*, "The Projects screen").

Generated report pages (template `report`, `screen-runtime.ts`
`reports.…`): `/reports/sales` (`reports.sales`), `/reports/trial-balance`, `/reports/balance-sheet` and
`/reports/statement` (next section), `/reports/below-reorder`
(`reports.belowReorder`), `/reports/business-configuration`
(`reports.businessConfiguration`), `/reports/cash-flow-forecast`
(`reports.cashFlow`), `/reports/reminders` (`reports.reminders`),
`/reports/storage-space` (`reports.storageSpace`: each location's
installed, occupied and remaining space per storage unit,
`getStorageSpaceReport`) and `/journal` (`reports.journalEntries`: the
ledger's posted entries a page at a time, `listJournalEntries`).

Quotations (`/arap/quotations`, to a customer) and Requests for Quotation
(`/arap/rfq`, from a provider) are transaction screens (template
`transaction`) with one action, `actions.quotation`, the screen's `Side`
(AR or AP) choosing which: `createQuotation` or `createRfq` (*The Core
Middleware*, "Files", `QUOTATION_CALLS`).

## Generated transaction and report screens

The Invoiced Purchase and Sale, Purchase Order, Stock Transfer,
Statement, Trial Balance and Balance Sheet screens are generated from
`application/application.entities` (*Application Configuration as
Entities*): their pages are not source. What each does is the named
behaviour it calls, a Behaviour in the entities that `make generate`
writes into `frontend/src/lib/screen-runtime.ts` (*Application
Configuration*, "Behaviour by name"):

- **Invoiced Purchase and Sale** (`actions.purchase`, `actions.sale`).
  To the `Cash` party, the purchase or sale is completed and paid at
  once (`completeCashPurchase`, `completePosSale`); a location is
  required. Otherwise `onAccount` calls `postOnAccountInvoice`, which
  creates the invoice, receives or dispatches the lines whose item is in
  the business's catalogue at the chosen location (then required), and
  posts it, in one transaction. Tax comes from the tax-rate field
  (`totals.taxRate`).
- **Purchase Order** (`actions.purchaseOrder`). Choosing an item fetches
  its sources (`reactions.itemSources`): the provider list becomes the
  item's known providers, preferred first, with the preferred price
  filled in; an item with no sources leaves the list open. Choosing a
  provider fills that source's price (`reactions.providerPrice`). The
  order is staged and posted in one step.
- **Stock Transfer** (`actions.transfer`). The destination list holds
  the other locations the business's Transfer rules allow from the source
  (`reactions.fromLocationChanged`, `allowedLocations`; every other
  location when it has none), and
  the on-hand quantity follows the item and source
  (`reactions.onHand`, `reactions.fromLocationChanged`). One call,
  `transferItems`, moves the stock and its value at first-in-first-out
  cost (*Application Configuration*, "First in, first out").
- **Statement** (`reports.statement`): the customer's invoices and
  credit notes as of a date, with total, paid and outstanding (a credit
  note's as negatives, its status `Credit note`), and the total
  outstanding, from `getCustomerStatement`.
- **Trial Balance** (`reports.trialBalance`): one group per currency,
  each flagged when out of balance; a `SPACE-` currency is shown as a
  whole-number count, every other as money; an account with quantity
  postings carries a `qty` badge.
- **Balance Sheet** (`reports.balanceSheet`): Assets, then Liabilities
  and Equity, each a collapsible tree with its total in the debit or
  credit column by its sign; a contra amount is shown in parentheses;
  the status line says whether Assets = Liabilities + Equity.

Tests (*Testing: Unit*, "Running the tests"):
- "purchase-order-known-suppliers" (`shared-fixtures/tests/purchase-order-known-suppliers.csv`)

## `frontend/src/routes/reports/stock-movement/+page.svelte` — the Stock Movement report

The report groups by any of the business's location hierarchies,
location, provider, or any of its item hierarchies, each offered by its
own name ("(No <hierarchy>)" when a row has no value); it starts on the
first location hierarchy, else the first item hierarchy, else location.
With no hierarchy, or if they fail to load, the report still works.
Groups start collapsed, showing subtotals. A transfer, between two
locations, has no provider and no location hierarchy: it groups by
location (its destination) or by an item hierarchy, and the page says
so when another is chosen.

Tests (*Testing: Unit*, "Running the tests"):
- "stock-movement-by-hierarchy" (`shared-fixtures/tests/stock-movement-by-hierarchy.csv`)

## `/arap/landed-costs` — landed costs (generated)

Lists the ledger's landed costs (`formRecords.landedCosts`) and lands one
(`formActions.landCost`: the purchase invoice's reference, the payee from
`sources.providers`, the amount, a tax code from `sources.taxRates`, the
spread from `sources.landedBases`, the day and the bill's reference).

Tests (*Testing: Unit*, "Running the tests"):
- "landed-costs" (`shared-fixtures/tests/landed-costs.csv`)

## `/arap/picking` — Pick and Dispatch

Generated from the forms template. An invoice (`sources.draftSales`,
the draft sales invoices) and the location it is sent from choose the
**Picking List** (`formRecords.salesPicking`, `getPickingList`): each
stock line with where the item is kept, in shelf order at the location
(side, rack, then from the top down, as the restock list; D-13), ticked once picked
(`formActions.confirmSalesPick`, `confirmPickedLine`). **Dispatch and
post the invoice** (`dispatchPicked`, `dispatchOrderFromPickingList`)
is refused while a line is unpicked.

Tests (*Testing: Unit*, "Running the tests"):
- "picking" (`shared-fixtures/tests/picking.csv`)

## `/stock/restock` — the restock suggestions screen

Generated from the forms template. **Suggestions**
(`lineLoads.restockSuggestions`) list every product below its reorder
level at the location restocked (To location), with the quantity that
tops it up to its maximum, from any location (From location) to
the locations its Restock rules allow (`sources.restockDestinations`); they are
loaded again only when either changes, so edits to the lines survive generating the picking list.
The picking list (`formRecords.restockPicking`) is read back from the
backend, which remembers each line ticked off (`tickPicked`); the run
dispatches (`dispatchRestock`) only once every line is (`states.restock`:
picked).

Tests (*Testing: Unit*, "Running the tests"):
- "restock-retail-outlet" (`shared-fixtures/tests/restock-retail-outlet.csv`)

## `frontend/src/routes/reports/compare/+page.svelte` — the period comparison report

A net loss is shown in parentheses and red, never with a minus sign.
An unfavourable variance is shown in parentheses too; whether it is
unfavourable depends on the section (more Income is good, more Expense
is bad), so it is passed in, not read from the sign. The intro is
split on `{NAME}` so the business name is inserted as text, not
through `{@html}`.


## `frontend/src/lib/org-chart-layout.ts` — laying out the org chart

`layoutOrgChart(nodes)` places the boxes of the org chart
(`OrgChartNode.svelte`) without any layout library: depth gives the row,
the in-order leaf position gives the column, and a parent is centred
over its children (`BOX_WIDTH`, `BOX_HEIGHT`, `H_GAP`, `V_GAP` fix the
spacing). A box whose `parentId` is not in the set is a root; a
`managerId` pointing outside the set draws no connector; no two boxes
overlap; an empty chart lays out to nothing, zero by zero. It has no
Svelte or DOM dependency, so `frontend/test/org-chart-layout.test.ts`
tests it directly.

Tests (*Testing: Unit*, "Running the tests"):
- "layoutOrgChart: no two boxes ever overlap, and depth strictly matches containment" (`frontend/test/org-chart-layout.test.ts`)
- "layoutOrgChart: a managerId pointing outside the chart (or to a box that got filtered out) is simply ignored, never a crash" (`frontend/test/org-chart-layout.test.ts`)
- "layoutOrgChart: a dangling parentId (parent not present in this box set) is treated as a root, not dropped" (`frontend/test/org-chart-layout.test.ts`)
- "layoutOrgChart: an empty chart produces an empty, zero-sized layout" (`frontend/test/org-chart-layout.test.ts`)

## `frontend/src/lib/money.ts` — currency and quantity parsing

`parseMinorUnits` and `parseQuantity` return a non-negative amount:
direction (debit or credit, receipt or payment) comes from the field
or screen, never from a typed minus sign. Empty or invalid input is 0,
as in `journalGrid`'s `toMinorUnits`.

`parseMinorUnits(text, unitCode?)` scales by the currency's own
precision (`decimalPlacesFor`, `format.ts`): two decimals when no
currency is given, none for JPY or KRW, three for BHD or KWD. A screen
whose amount is in a known currency passes it (the Exchange Rates
screen's amount bought or sold, in the currency traded).

Tests (*Testing: Unit*, "Running the tests"):
- "parseMinorUnits reads a typed amount at its currency's own precision - two decimals by default, none for JPY, three for KWD" (`frontend/test/format.test.ts`)

## `frontend/src/routes/stock/listing/+page.svelte` — the Stock Listing report

Locations are grouped by the business's first location hierarchy, using
the value `getInventoryListingByLocation` returns; a location with
none is under "(No group)". With no location hierarchy the report still
works. Groups and locations start collapsed, showing
totals.

Tests (*Testing: Unit*, "Running the tests"):
- "stock-listing-by-division" (`shared-fixtures/tests/stock-listing-by-division.csv`)
- "stock-listing-over-capacity" (`shared-fixtures/tests/stock-listing-over-capacity.csv`)

## `/session` — the Business/Ledger/Profit Center picker

Generated from the forms template: `paramLoads.sessionChoice`,
`states.businessesExist`, `reactions.businessChosen` and
`reactions.displayLanguage`, the `ledgersOf` source (`Choices From` the business), and the `chooseSession` and
`openNewBusiness` actions; Enter anywhere continues.

**No business yet**: a new database has none. The page then says so and,
for an Administrator, offers **New Business** (`/setup/new-business`),
the one page besides `/session`, `/login`, `/customer-terminal` and
`/shop` that the layout opens without a session. Anyone else is asked to have an
Administrator create one.

**Default ledger**: the business's active ledger (set when the
business is created, moved by a rollover; `docs/active-ledger-design.md`).

**Profit Centers** are not chosen here: what an item is sold under
decides its profit center (Business Structure, Profit Centers).

**Translation**: elsewhere `translations` follows
`session.current.languageName`; there is no session while picking one,
so this page loads its translations itself, as the login page does.

## `frontend/src/lib/components/Form.svelte` — the generic form component

The generic form (`docs/one-file-per-page-consolidation-plan.md`). Its
field types are text, number, select, password and date; it has no
conditional or computed fields, so a page that decides something from
an answer does so in its own code.

Enter in any field submits the form. (In runes mode a component's
exports cannot be reached with `bind:this`, so a caller could not
trigger submit itself.)

## `/pos` — the POS terminal screen

Generated from the forms template. The store (`sources.locations`:
any location; the first chosen) and its
terminal: a POS terminal is one cash drawer in one currency
(`docs/multicurrency-design.md`): an ordinary outlet has none and sells
in the home currency; a border-town outlet may have one per currency.
The store's terminals (`sources.posTerminals`, each with its currency)
follow the store chosen and are offered only when there are any; one
more is added with `formActions.addPosTerminal`.

A sale is for cash (paid by cash, with the cash tendered, or card) or
on account to a named customer. A scan (Enter in the product field,
`lineScans.posItem`) tries an exact UPC match first, then the item of
that name, then the first whose name contains it, and adds one of it
to the cart (a `Lines` section: quantity, unit price, tax, each
editable); `states.posSale` totals the cart and the change due.
A line's price, when the screen sends none, is the item's `Retail
Price` (`completePosSale`); an item with none is refused, never sold at 0.
`formActions.completePosSale` completes the sale (`completePosSale`,
tax to Sales Tax Payable) and says its reference, total and change.

Customer self-registrations awaiting verification
(`formRecords.pendingCustomers`) are listed with Approve and Reject
(`verifyCustomer`).

The customer terminal (`/customer-terminal`) registers a customer
(`outcomes.registerCustomer`) and, under **Already registered? Sign
in**, signs one in (`outcomes.signInCustomer`, `authenticateCustomer`),
saying whether their account is active, waiting for a staff member to
verify their card, or not accepted.

Tests (*Testing: Unit*, "Running the tests"):
- "customer-terminal-sign-in" (`shared-fixtures/tests/customer-terminal-sign-in.csv`)

## `/shop` — the online shop (generated)

Open without signing in (the layout lets `/shop` through, like the
customer terminal); its business is the session's, else the address's
`business` (`Business Query`). The customer's name and password, and
pickup (a location from `sources.shopPickup`, `shopPickupLocations`) or
delivery (an address), are the screen's fields. **Find** searches
(`formOutcomes.shopSearch`, `shopCatalog`); **Your order** is a Lines
section of items and quantities (`lineLoads.emptyCart`) placed by
`formActions.placeOrder` (`placeShopOrder`); **Your orders** lists them
(`formOutcomes.shopOrderHistory`, `shopOrders`); an Administrator opens
or closes the shop (`formActions.openShop`, `setOnlineShop`), sets its
tax and what it says to search engines (`formActions.saveShopSettings`,
`setShopSettings`, tax codes from `sources.taxRates`) and its shipping
methods (`formActions.saveShippingMethod`, `setShippingMethod`), which
delivery chooses from (`sources.shopShipping`, `shopShippingMethods`).
Search takes a sort and an in-stock filter and shows prices with tax,
and before tax when they differ. The page's head (`Head`,
`heads.shopHead`, `shopProfile` and `shopCatalog`) carries the shop's
title, description, keywords, canonical address, Open Graph tags and
JSON-LD: a schema.org Store and an ItemList of its first 50 items as
Products with Offers (price with tax, in or out of stock).

Tests (*Testing: Unit*, "Running the tests"):
- "online-shop" (`shared-fixtures/tests/online-shop.csv`)

## `/setup/yearend` — Close Books and Rollover

The page is generated from the review template (*Application
Configuration*, "Templates"); its behaviour is in
`$lib/screen-runtime`.

**Parameters**: a reporting period (the `reportingPeriods` source;
offers only "Pick a period…" when the business has stored no
financial-year start and frequency), the as-of date (today) and the
retained earnings account (`equityAccounts`: the postable accounts
under Equity, Owner's Equity first and chosen). Picking a period
(`periodChosen`) sets the as-of date to its end and, when the rollover
goes into a new ledger not yet named, names it `Actual <period label>`,
which the person can change (`getReportingPeriods`).

**Close Books** (`proposals.closeBooks`, `accepts.closeBooks`): the
proposal is `previewCloseBooks`'s lines, broken down by Location and
then the business's location hierarchies (by Location only if those
fail to load). Accepting posts exactly those lines with
`stageLine`/`postJournalEntry` as `CLOSE-<ledger>-<date>`; nothing is
recomputed.

**Rollover** (`proposals.rollover`, `accepts.rollover`): into a ledger
chosen, or a new one named (created first; one left by an earlier,
unfinished rollover is used as it is). `resolveRolloverLines` returns
the opening-balance lines, which accepting posts the same way.

Tests (*Testing: Unit*, "Running the tests"):
- "year-end-close-and-rollover" (`shared-fixtures/tests/year-end-close-and-rollover.csv`)

## `/setup/menu` — the business's and the user's own menu

Generated from the forms template. **Menu items** (`formRecords.menuItems`,
`getMenuItems`) lists every section and link as the business and the user
see them, hidden ones too, with whose change each carries; **Up** moves
one a place up (`formActions.moveMenuItemUp`, `reorderEntities`) and
**Reset** clears both the business's and the user's change
(`resetMenuItem`, `deleteMenuOverride`). **Rename or hide an item**
(`changeMenuItem`, `setMenuOverride`) names an item (`sources.menuItemChoices`),
what it is shown as, whether it is hidden, and for whom (the business, or
just the user). The layout's menu (`getMenuTree`) shows a change the next
time it loads it.

Tests (*Testing: Unit*, "Running the tests"):
- "menu-changes" (`shared-fixtures/tests/menu-changes.csv`)

## `/setup/vocabulary` — per-business word-choice overrides

The page is generated from the forms template, a card per concept with
more than one name (`formRecords.vocabularyConcepts`, from
`getConceptsWithAlternates`). A choice is saved as a business-level
preference (`formActions.saveVocabulary`:
`setVocabularyPreference(concept, 'business', businessId, word)`), with
the business's id taken from the entity tree. Each concept opens on the
word the business sees now: `translations.current` for its
`defaultAlternate`, matched to the alternate that gives that text.
Choosing the default word again removes the preference. After saving,
the page reloads, so every screen shows the new word.

## `/arap/ap-payment` and `/arap/ar-receipt` — AP Payment and AR Receipt

Both are generated `forms` screens: the party (a provider or a
customer) is the screen's parameter, the payment's form (date,
reference, amount, description) saves through `recordPayment` or
`recordReceipt`, and an `Each` table under it (`outstandingPurchases`,
`outstandingSales`) shows the allocation proposed for the amount
(`proposeAllocation`, *Core Middleware*, "Receipts, payments and credit
notes"): each of the party's posted invoices with something
outstanding, the oldest first, with the credit notes used on it
(`credit`) and the amount to allocate filled in, which can be changed
before saving. If the amount is more than the invoices take, a last
row, not editable, shows what is left over as a credit note.

**Currency to buy.** On AP Payment, when less of the provider's
currency is held than the amount (`currencyShortfall`, *Core
Middleware*, "Foreign currency"), a row, not editable, shows the
shortfall, the sell rate and its cost: saving approves that price, and
sends it (its `fxCost`) with the payment, which first buys the
shortfall. If the row was shown for another amount, no price is sent
and the backend refuses, giving the price to approve.

On Payment Batch, each staged payment that pays out more of a foreign
currency than is held (`stagedShortfalls`) shows, under Currency to
buy, each currency's shortfall, rate and cost; Approve sends their cost
(its `fxCost`) with `postJournalEntry`, which buys first.

**The proposal** is read again whenever the party or the amount
changes (the Amount field `Sets` the hidden parameter `amount`) and
after each save. If it cannot be read, the table is empty and the
payment can still be recorded.

**Saving** sends the payment and the table's allocations in one call
(`recordSettlement`), which posts the payment, uses the credit notes,
allocates and writes any credit note in one transaction. Each row keeps
the amount it was proposed for (`proposedFor`); if any row was
proposed for another amount than the one saved (the amount changed and
the proposal has not been read again yet), no allocations are sent and
the backend allocates as it proposes. More allocated than paid is
refused before anything is sent. The message names the credit note
written, if any. The choices are the parties directly under Accounts
Payable or Accounts Receivable, as on AP Purchase and AR Sale.

Tests (*Testing: Unit*, "Running the tests"):
- "ar-receipt-allocated-to-invoice" (`shared-fixtures/tests/ar-receipt-allocated-to-invoice.csv`)
- "overpayment-credit-note" (`shared-fixtures/tests/overpayment-credit-note.csv`)

## `/setup/translations` — the translator screen

The page is generated from the list template, in two modes. **Edit one
word**: the words (`records.vocabularyWords`), searched by name, the
first 200 shown; the selected word's text in each language
(`formRecords.wordTranslations`), each saved on its own
(`formActions.setTranslation`); and the languages
(`records.languages`), added with a text direction (`addLanguage`) or
removed (`removeLanguage`). **Translate between languages**: for the
first 200 words found, the reference language's text beside the target
language's (`formRecords.wordsToTranslate`), each saved on its own.

**Every word** is loaded once and kept, since searching filters it as
each letter is typed, until a word, translation or language changes.
After a save the page reloads it, so the saved value is shown.

**Text direction** comes from each language's own setting, for every
input and reference column (no language is special-cased).

**Reference language** is whichever language the translator reads
while working (English to start with), falling back to English (itself
a translation under the `English` language) when it has no translation
of a word; the target language starts on the first other language
(`filters.otherThanReference`).

Tests (*Testing: Unit*, "Running the tests"):
- "help-text-in-german" (`shared-fixtures/tests/help-text-in-german.csv`)

## `/post` — the General Journal posting screen

Generated from the forms template: the date, reference, description and
recurrence are parameters (the number of occurrences only for a
recurring entry); the lines are a `Lines` section of account, memo,
debit and credit, starting from `lineLoads.journalStart`, edited by
`lineEdits.journal` (`journalGrid`, below), totalled by
`lineTotals.journal` and saved by `formActions.postJournal`: each line
staged and the entry posted, or with a recurrence a recurring journal
(`createRecurringJournal`). `states.journalEntry` is `balanced` once
the entry can be saved (Save is enabled only then), and names the
period's status, the balance, and a warning when the date falls in a
closed period. Cancel clears the entry.

**Accounts offered** (`sources.journalAccounts`): postable accounts with no
children, of the business's own Chart of Accounts prototype (the
relation each prototype account and each business carries), plus accounts with no prototype at all
(contacts, and the business's own copied accounts). A child that a
rollover made, named after the new ledger and related to it
(`rolloverToNewPeriod`), does not count as a child: the account it
carries forward is still offered, and the ledger node is not. Each is offered by the name it is posted to (`post_as`: a header's
Miscellaneous by the header's name, a product account by its path from
its header, virtual ones included), and each item by its own name, its
Inventory with no location, as the backend takes a name (`account-named`).

**One side per line**: typing a debit clears the line's credit, and the
other way round.

**Insert** adds a row at the end, whatever has focus. **Delete** removes
the row only from the account dropdown or an empty text field, so it
still deletes characters in a field with text.

Tests (*Testing: Unit*, "Running the tests"):
- "general-journal-one-side-per-line" (`shared-fixtures/tests/general-journal-one-side-per-line.csv`)
- "general-journal-own-chart-of-accounts" (`shared-fixtures/tests/general-journal-own-chart-of-accounts.csv`)
- "general-journal-account-currency" (`shared-fixtures/tests/general-journal-account-currency.csv`)

## `/contacts` — the Customers/Providers screen

Generated from the forms template: `Pick` lists set the `contact`
parameter; its details come from `sectionLoads.contactDetails` and are
saved by `formActions.saveContact`; `states.contactKind` tells an
employee (wage or salary) and gives the credit standing; its history
is `tables.counterpartyHistory`.

**Contact fields** on this screen are the ones on the contact itself;
addresses and phones are separate typed records, saved by
`AddressList`/`PhoneList` as they are edited. So although `setContact`
replaces every field, leaving the address and phone out loses nothing.

**Categories** (customers, providers, employees, …) are separate
branches of the tree; a person who is both an employee and a customer
is two entities, one in each.

**The category shown first** comes from the menu link: Customers under
Accounts Receivable, Providers under Accounts Payable.

Tests (*Testing: Unit*, "Running the tests"):
- "contacts-focus" (`shared-fixtures/tests/contacts-focus.csv`)
- "contact-addresses-by-keyboard" (`shared-fixtures/tests/contact-addresses-by-keyboard.csv`)
- "contact-persons" (`shared-fixtures/tests/contact-persons.csv`)

Contact Types (`/setup/contact-types`) has a tab for each list, contact,
contact person, address and phone types: the business's list
(`formRecords.contactsTypes`, `formRecords.peopleTypes`,
`formRecords.addressesTypes`, `formRecords.phonesTypes`), each with
**Retire** (`formActions.retireContactType`, `retirePersonType`,
`retireAddressType`, `retirePhoneType`, `retireContactDetailType`) and an
add form (`formActions.addContactType` with its header account,
`sources.headerAccounts`; `addPersonType`, `addAddressType`,
`addPhoneType`; `addContactDetailType`). The Depreciated Assets screen's
Tax Depreciation tab also shows a tax pool (`formOutcomes.taxPoolSchedule`,
`sources.taxPools`, `getTaxPool`).

Tests (*Testing: Unit*, "Running the tests"):
- "contact-types" (`shared-fixtures/tests/contact-types.csv`)
- "a business adds its own contact, address and phone types and retires the application's, removing nothing" (`backend/test/core-api.test.ts`)

## `/reports/profit-and-loss` — the two-axis P&L breakdown (generated)

Generated from its description (`application/application.entities`,
template `drill`; docs/pm-application-config.md, "One description, two
front ends"); its behaviour is in `frontend/src/lib/screen-runtime.ts`.

**Each axis is one dropdown** (`sources.axes`, `axisChoices`):
Consolidated, then each axis as a heading with its values beneath
(`(Grouped . yes)`, `groupsOf`). The value `Location` groups by every
location; `Location::Riverside Cellars` shows that location only, still
grouped by location so drill-down works. If the values fail to load,
only the headings are offered.

**One axis from each side.** Location and the business's location
hierarchies are one side, where a sale happened; Item and its item
hierarchies are the other, what was sold (`getAxes`'s `groups` says
which side each hierarchy is on). Crossing two axes from the same side
adds nothing, so each dropdown offers only the other side's axes
(`filters.againstInner`, `filters.againstOuter`, `againstAxis`). When a
change would leave the other dropdown on an axis from the same side,
that one resets to Consolidated (`reactions.outerAxisChanged`,
`reactions.innerAxisChanged`, `keepAxesApart`).

The report (`reports.profitAndLossByAxis`) returns one section per
outer value, each with its statement (`statementRows`: income, costs of
goods sold, other operating expenses, profit or loss) and a section per
inner value; `$lib/DrillSection.svelte` draws each section, closed
unless the outer axis is Consolidated, and the total line follows.

Tests (*Testing: Unit*, "Running the tests"):
- "profit-and-loss-by-division-and-category" (`shared-fixtures/tests/profit-and-loss-by-division-and-category.csv`)

## `/price-lists` — price lists (generated)

Lists the price lists (`formRecords.priceListRows`) and every price on
them (`formRecords.listPriceRows`); makes a list
(`formActions.createPriceListAction`), prices an item on one
(`formActions.setListPriceAction`, `sources.priceListNames`,
`sources.items`; a blank price retires it) and puts a customer on one
(`formActions.putCustomerOnList`, `sources.customers`; none for the
retail price).

Tests (*Testing: Unit*, "Running the tests"):
- "price-lists" (`shared-fixtures/tests/price-lists.csv`)

## `/reports/cash-flow-statement` — the statement of cash flows (generated)

Generated from its description (template `report`). The report
(`reports.cashFlowStatement`, `getCashFlowStatement`) is a group per
activity (operating, investing, financing), each line an account group
and its amount (a negative in brackets), its net as the footer, then the
net change in cash and the cash at the start and the end, from the
backend's `Total` rows.

Tests (*Testing: Unit*, "Running the tests"):
- "cash-flow-statement" (`shared-fixtures/tests/cash-flow-statement.csv`)

## `/reports/gross-profit` — gross profit and stock turns (generated)

Generated from its description (template `report`). **Group by** and
**Within** are axis dropdowns (`sources.axes`, `axisChoices`, grouped by
heading, `groupsOf`: the report template imports it whenever a screen
has a choice); a Within of `Axis::value` narrows the report to that
value, Consolidated to nothing. The report (`reports.grossProfit`,
`getGrossProfit`) is one row per group and the whole as the footer
(`total`), money in the home currency and the ratios as the backend
writes them.

Tests (*Testing: Unit*, "Running the tests"):
- "gross-profit" (`shared-fixtures/tests/gross-profit.csv`)

## `frontend/src/lib/components/TypedList.svelte` — the generic typed sub-list

The list behind every typed sub-list of an entity (addresses, phones,
contacts): loading, saving and deleting, adding a type, Insert/Delete
keys and selection. Each kind supplies its fields and display as
snippets.

Props include the block's legend ("Addresses", "Phone numbers",
"Contacts"), which property of `T` holds its type string
(`address_type`, `phone_type`, `contact_type`), whether the
in-progress form values are complete enough to save, a factory for a
fresh blank entry, a field-specific form-body snippet (receives the
live values object to mutate via `bind`, plus a ref-setter for the
field that should receive focus after Insert), and a field-specific
read-only display snippet for one item.

Each instance has its own id linking the panel to its keyboard-hint
text for screen readers. It reloads when given another entity. After
Insert, focus goes to the field to type in. Insert and Delete are
handled on the component's own root, not the window, and are the only
way to add or remove an item (there are no buttons).

## `frontend/src/lib/typed-lists.ts` — what each typed sub-list is

`typedLists` describes each `Uses` component (`AddressList`,
`PhoneList`, `ContactList`): its legend, the property holding its type,
its empty text and new-type placeholder, how it lists its types and an
entity's entries, saves and removes one (by type), whether the values
typed can be saved, a blank entry, the fields of a new entry (name,
label, placeholder) in order, and an entry as lines of text. The web's
three components give `TypedList.svelte` these and keep their own
markup; the terminal UI draws these same components.

## `frontend/src/lib/components/SelectableListEditor.svelte` — the shared flat-list+Insert/Delete shell

The same shell for flat lists (the list template, as for
`bank-accounts`; `hierarchy`'s
hierarchies and values, `translations`' words and languages,
`locations`' main list), keyed by `getId: (item: T) => string | number`.
The caller owns the selection
(`selectedId`/`onSelect`) and whether a row is being inserted
(`inserting`, set from `onInsert` and cleared when its `form`
snippet's Enter or Escape finishes, through `Form.svelte`'s
`showSubmitButton`/`onCancel` or the field's own `onkeydown`).

Each item is drawn by the caller's `row: Snippet<[T]>` inside a
selectable wrapper (`role="button"`, Enter selects); the insert row is
the `form` snippet, shown while `inserting`. The toolbar handling is
the same as `TypedList.svelte`'s, so the keys
behave the same everywhere. `emptyText` is shown when there are no
items and none is being inserted. Like the other components, it has no
unit test (the frontend tests cover plain TypeScript modules only);
the step-runner tests drive the screens that use it.

## `/setup/new-business` — the new-business wizard

Generated from the forms template; `states.newBusiness` is `new` until
the business is created (its name in the `created` parameter), then
`created`.

**Business type, which is the chart of accounts** (`businessType`, from
`sources.businessTypes`, Sole Trader by default): the choices are the
application data's business types (Sole Trader, Partnership, Pty Ltd
Company, Incorporated Company), each its own chart; the screen lists the
chosen type's accounts (`tables.businessTypeAccounts`, from
`getBusinessTypeAccounts`), and a Partnership or company passes its
partners or members. The type's questions
(`formRecords.businessTypeQuestions`) are answered in a table and saved
with `saveBusinessTypeAnswers`.

**Financial year start and reporting frequency** (the financial year
and its start from `formInitials.newBusiness`; the frequency, annual by
default, a parameter, as is the business type) are passed to
`createBusiness` by `formOutcomes.createBusiness`, which stores them
as the business's `Financial Year Start` and `Reporting Frequency`
(`getReportingPeriods` reads them back); further currencies taken as cash are optional. The home
currency (`homeCurrency`, AUD by default) is entered before creation and
passed to `createBusiness`, which records it with the business. The outcome
names the ledgers and the business's own admin user and password,
shown once.

**Bank accounts by currency**, after creation
(`docs/user-manual-ch2-configuration.md`): the person nominates bank
accounts (`formActions.nominateBank`) and names further currencies,
then ticks which bank-account × currency pairs exist
(`formRecords.bankCurrencyPairs`); only the ticked ones are created
(`formActions.buildCashAtBank`, `buildBankCurrencyStructure`). Tiles
lead on to the General Journal, Compare Ledgers, Business Structure,
the Entity Tree and Locations.

## `/setup/business-structure` — Business Structure

An editable picture of one business's locations and employees, its hierarchies of locations and of items, and their
values, using the same calls as the Locations, Setup → Hierarchies,
Business Setup and Items screens. It is a generated `forms` screen in
four tabs: Org Chart, Item Hierarchies, Other Hierarchies and Profit
Centers. Any of
them can be left alone; a business may have no locations and no
hierarchies at all.

**No hierarchy is named in the code.** The Org Chart shows one of the
business's hierarchies of locations, of contacts or of anything
(`sources.chartHierarchies`) and the Item Hierarchies tab one of
its item hierarchies, each chosen with `hierarchy-choice` buttons (the
first by default; the choices are read again after each save, so one
just created appears); "+ New Hierarchy" names a new one of that kind,
empty or from a prototype (`formActions.addLocationHierarchy`,
`addStructureItemHierarchy`). Other Hierarchies lists every hierarchy
with what it is of (`groupTrees.allHierarchies`), Insert on one adding
a value to it, and asks which kind when it creates one
(`addAnyHierarchy`).

**The org chart** (an `Org Chart` section, `orgCharts.businessOrgChart`,
drawn by `OrgChartNode.svelte`) has the values of the hierarchy
shown as boxes nested as they are, the locations in each (those in
none under Unassigned), each employee in their value of it, else at
the location they work at (`getOrgChartStructure`), and a dashed line
from each employee to their manager. Clicking a box picks it
(`picked`, `pickedKind`); Delete deletes a location or a value after
asking (`deleteOrgBox`); an employee is only (re)assigned here. The
box picked has a panel (`side-panel`) under the chart: **Move…** moves
a location, an employee or a value within a value (a value never
within itself or one it holds, `sources.orgMoveTargets`, `moveOrgBox`),
and an employee's **Reports to…** sets their manager
(`setPickedManager`). Under them are the forms for a new location and
a new value of the hierarchy shown. Nothing about departments is built
in: a team or a workshop is a value of a hierarchy the business makes.

**Profit Centers** lists the business's profit centers with each one's
category and items (`formRecords.profitCentersList`, `getProfitCenters`),
adds one (`formActions.addProfitCenter`, `createProfitCenter`; a name the
business has not used), sets the category it stands for
(`setProfitCenterCategory`) and names an item to one of its own
(`setItemProfitCenter`, blank for its category's). What a profit center does is in *Core and
middleware*, "Profit centers".

Tests (*Testing: Unit*, "Running the tests"):
- "profit-centers" (`shared-fixtures/tests/profit-centers.csv`)

**The item hierarchy** is a group tree of its values (`groupTrees.itemValues`):
Insert adds a value within the one picked, "New top-level value" one at
the top, Delete deletes the one picked, and **Move…** moves it within
another value or to the top.

**Every reposition here is a hierarchy *tag*, never a structural
reparent** — a Location ↔ a value of the location hierarchy, an item
hierarchy's value ↔ its parent value, an Employee ↔ a value, and
Employee ↔ Manager:

- **A Location's value of the location hierarchy** is a tag on the Location
  (`setHierarchyTag`/`deleteHierarchyTag`, `frontend/src/lib/api.ts`,
  the core's calls of the same names). A location's real `parent_id` never changes —
  it stays under the business's `Locations` root forever. "Moving" a
  location between values, or to "Unassigned", only changes or clears
  this tag.
- **An item hierarchy's value ↔ its parent value** is a tag on the value
  itself, via the same `setHierarchyTag`/`deleteHierarchyTag` pair —
  "moving" a value re-tags its own `Hierarchy: <hierarchy>` link
  (clearing it for "Top level"). A value's `parent_id` never changes
  either — it is an entity registered once under the business's
  Hierarchy registry (`ensureHierarchyValue`/`createHierarchyValue`)
  and never nested in the Items catalog tree, so values nest to any
  depth, as a location hierarchy's values can.
- **An Employee's value** of a hierarchy of contacts or of anything is a
  tag on the employee, the same `setHierarchyTag`/`deleteHierarchyTag`
  pair; their manager is an entity link (`setEmployeeManager`).

**Entry point**: a tile on New Business, and a "Business Structure"
entry under Configuration (a `Menu Link` of the application's `Menu`).

## `/locations` — Locations setup and storage actions

Generated from the forms template. The business's locations
(`sources.locationEntries`) are a list:
picking one sets the `location` parameter, Insert opens the New
location form (`formActions.createLocationNamed`, from
`formInitials.newLocation`) and Delete deletes the one picked
(`formActions.deleteLocation`, after asking). A location has a name,
an address, phones and a time zone; nothing classifies it but the
business's own hierarchies.

A location's storage is set with the **Storage Capacity** form
(`formActions.setStorage`): a value of one hierarchy, and of a second
if given (the call takes any number), and the capacity.

**Timezones** (`sources.timezones`) are every IANA identifier `Intl`
knows (the same data Luxon uses on the backend).

**Storage actions** (Open Container, Convert Storage Space;
`formActions.openContainer`, `formActions.convertStorage`) use the
hierarchies set up under Setup → Hierarchies (`sources.hierarchies`,
their values `sources.hierarchyValues`). Open Container is one call,
`openStorageContainer`: carton space is freed and bottle space taken
(`ops.openContainer`); it moves no stock quantity. Convert Storage
Space (`convertStorageSpace`) turns free space in one tier into space
in the other at the rate between them (`convert-space`).

**Nominated currencies** (`tables.locationCurrencies`,
`formActions.nominateLocationCurrency`, `docs/multicurrency-design.md`)
are the further currencies a location trades in, usually none.

Creating a location waits for the whole backend call, which also posts
its Storage Capacity accounts.

Tests (*Testing: Unit*, "Running the tests"):
- "location-addresses-by-keyboard" (`shared-fixtures/tests/location-addresses-by-keyboard.csv`)
- "location-has-no-built-in-classification" (`shared-fixtures/tests/location-has-no-built-in-classification.csv`)

## `/setup/location-rules` — Location Rules

Generated from the forms template. **Rules** (`formRecords.locationRules`,
`listLocationRules`) are what the business states, in its own hierarchies,
about where its locations can sell, restock and transfer to;
**Add a rule** (`formActions.addRule`, `addLocationRule`) takes the use
(`sources.locationUses`), the hierarchy, the value moved from (or sold at)
and the value moved to (`sources.valuesOfHierarchy`, Any when blank), and
whether both must be in the same value; **Remove a rule**
(`formActions.removeRule`, `removeLocationRule`). **Address lines**
(`formRecords.addressBindings`, `listAddressBindings`) are the lines of an
address bound to a hierarchy; **Bind an address line**
(`formActions.bindAddress`, `bindAddressLine`). The address form
(`AddressList`) offers a bound line's values as it is typed.

The screens follow the rules: the Point of Sale store list
(`sources.posLocations`), and the restock and transfer destinations; a
location in a list notes the values it is in (`classes` of
`listLocations`), and the Business Configuration Report lists them as its
Groups.

Tests (*Testing: Unit*, "Running the tests"):
- "classification-as-data-matches-built-in" (`shared-fixtures/tests/classification-as-data-matches-built-in.csv`)

## `/arap/cash-purchase` and `/arap/cash-sale` — Cash Purchase and Cash Sale

Generated transaction screens, each a variant of AP Purchase or AR Sale
(`Variant Of`) with the party fixed (`(Party . Cash)`).

**The party is always `Cash`**, shown as a label: a purchase from it is
`completeCashPurchase` and a sale to it `completePosSale`, each paid at
once (`actions.purchase`/`actions.sale`, `screen-runtime.ts`). A purchase or sale paid at once to a named party is an AP
Purchase or AR Sale.

**Lines**: when every line has an item, an empty one is added at the
end, so there is no Add button. The empty last line is left out when
submitting.

**Submitting** makes one call, `completeCashPurchase` or
`completePosSale` (as the POS Terminal does), which in one transaction
posts an invoice to `Cash`, receives or dispatches the stock, and
allocates the payment.

Tests (*Testing: Unit*, "Running the tests"):
- "cash-sale-storage-origin" (`shared-fixtures/tests/cash-sale-storage-origin.csv`)

## `/setup/business-setup` — org chart: groups, locations, employees

Generated from the forms template, its tree a `Group Tree` section
(`groupTrees.orgChart`) and `states.orgPicked` telling what is picked.

**The hierarchy used for locations** (the `hierarchy` parameter) is the
location hierarchy chosen with the `hierarchy-choice` buttons
(`sources.locationHierarchies`), the first by default, else none: a new
business has no hierarchy until it names one ("+ New Hierarchy"), and
no hierarchy name is in the code. "+ New Hierarchy"
(`formActions.addLocationHierarchy`) starts the new one empty or from a
prototype of locations (`sources.locationPrototypes`,
`listHierarchyPrototypes`, `createHierarchyFromPrototype`).

**The tree is the location hierarchy itself** (`getHierarchyTree`):
each value, the values within it and the locations within it, with
their employees (`getOrganizationChart`), to any depth; locations in no
value are under "Unassigned" (or "Locations" before the business has a
location hierarchy), and company-wide staff above. A selected value
offers "+ Value within", which adds a value within it
(`formActions.addOrgGroup`: `createHierarchyValue(business, hierarchy,
name, parent)`), and "Move…"; a selected location offers "Move…" too.
The move panel (`.move-panel`, `formActions.moveOrgPicked`) offers the
hierarchy's values, its current one first (`sectionLoads.moveFrom`),
and "(none)"; Move re-tags it (`setHierarchyTag`) or clears its tag
(`deleteHierarchyTag`), so a location is always in one place, and a
value is never moved within itself.

**A new location** (`formActions.addOrgLocation`: a name and a city,
Retail, in the browser's time zone) is created under the business's
`Locations` root and tagged with its group (`setHierarchyTag`), which
the reports that group by location read (Stock Listing, Stock
Movement, Bank Accounts, Year-End). `getHierarchyTree` never lists
the users and roles of the role matrix, which are not hierarchies, so
nothing groups locations by them.

**Insert/Delete on the tree**: with a group selected, Insert adds a
location in it; with a location, an employee at it
(`formActions.addEmployeeAt`, `createEmployeeContact`); otherwise a
top-level group. Delete removes what is selected
(`formActions.deleteOrgPicked`, after asking).

**Location detail** (`sectionLoads.orgLocation`,
`formActions.saveOrgLocation`): the weekly open hours,
its addresses and phones; and the location's value in each of the
business's other location hierarchies (`formRecords.locationOtherTags`,
`getHierarchyTag`), saved one by one (`formActions.saveLocationTag`:
`setHierarchyTag`/`deleteHierarchyTag`).

**Employee detail** (`sectionLoads.orgEmployee`,
`formActions.saveOrgEmployee`): a wage or a salary (giving a wage
clears the salary), and the weekly schedule at the place of
employment. "Additional locations" (`pickLists.employeeOtherLocations`)
lists the locations where the employee has a schedule
(`setEmployeeSchedule`/`getEmployeeSchedule`) besides their Place of
Employment; "+ Add a location" offers the others
(`sources.employeeNewLocations`), and each schedule is saved by
`formActions.saveOtherSchedule` (`sectionLoads.otherSchedule`).

**Pay** (`/hr`, generated): **Pay Wages** pays the employee chosen
(`outcomes.payWages`, `payEmployeeWages`) for the hours worked, or a pay
period of their salary (`states.employeePay`, `getPayPeriods`), and shows
the gross, what the pay items withheld and put on top, and the net.
**Pay Items** lists the business's own pay items (`formRecords.payItems`,
`listPayItems`) and saves one (`formActions.addPayItem`, `setPayItem`): a
withholding or an on-cost, at a rate or on a progressive scale over the
pay or the year to date, payable to a contact (`sources.contactNames`) or
an account, for everyone or for a value of a hierarchy
(`sources.chartHierarchies`, `sources.valuesOfHierarchy`); removes one
(`formActions.removePayItemNow`, `sources.payItemNames`); starts from a
payroll prototype (`formActions.applyPrototype`,
`sources.payrollPrototypes`, `applyPayrollPrototype`) or saves the
business's items as one (`formActions.savePrototype`,
`savePayrollPrototype`); and sets the pay periods per year (`sectionLoads.payPeriods`,
`formActions.savePayPeriods`, `setPayPeriods`).

Taxes (`/setup/taxes`) has two tabs. **Tax Codes** starts from a tax
prototype (`formActions.useTaxPrototype`, `sources.taxPrototypes`),
lists the codes (`formRecords.taxRates`, `listTaxCodes`; `removeTaxRate`)
and saves one (`formActions.addTaxRate`, `setTaxCode`): its rate,
jurisdiction, claimable share, reverse charge and account. **Returns**
lists the jurisdictions (`formRecords.taxJurisdictions`), shows a
jurisdiction's return for a period (`formOutcomes.showTaxReturn`,
`getTaxReturn`, `sources.taxJurisdictionNames`), settles it
(`formActions.settleReturn`, `settleTaxReturn`), names its authority
(`formActions.saveTaxAuthority`, `sources.providers`) and adds or changes
a box of its return (`formActions.saveReturnBox`, `setTaxReturnBox`).

Depreciated Assets (`/gl/fixed-assets`) has five tabs. **Register** lists
the assets (`formRecords.fixedAssets`) and buys one from a provider on a
purchase invoice (**Purchase of Asset**: `formActions.acquireAsset`,
`sources.assetClassNames`, `sources.providers`, `sources.taxRates`).
**Depreciate** shows an asset's depreciation schedule, its recurring
journal, year by year (`formOutcomes.depreciationSchedule`,
`getDepreciationSchedule`), of any asset held or disposed of
(`sources.everyFixedAssetName`). **Sale of Asset** lists the assets held
with their depreciation and book value (`formRecords.heldAssets`) and
sells one to a customer on a sales invoice, or scraps it
(`formActions.disposeAsset`, `sources.fixedAssetNames`,
`sources.customers`). **Asset Classes**
starts from a prototype (`formActions.useDepreciationPrototype`,
`sources.depreciationPrototypes`), lists the classes
(`formRecords.assetClasses`) and saves one (`formActions.saveAssetClass`).
**Tax Depreciation** shows an asset's schedule
(`formOutcomes.taxDepreciation`, `sources.everyFixedAssetName`), with what it sold for and its
balancing adjustment once it is disposed of.

Income Tax (`/gl/income-tax`) has two tabs. **Year** shows a year's
income tax (`formOutcomes.incomeTaxFor`) and provides for it
(`formActions.provideTax`). **Settings** applies an income tax prototype
(`formActions.useIncomeTaxPrototype`, `sources.incomeTaxPrototypes`),
lists the partners' profit shares (`formRecords.profitShares`) and saves
one (`formActions.saveProfitShare`, `sources.partners`).

Bad Debts (`/arap/bad-debts`) has three tabs. **Provision** shows the
doubtful debts on a day (`formOutcomes.doubtfulDebtsOn`) and provides for
them (`formActions.provideForDebts`). **Write Off** writes off a sales
invoice (`formActions.writeOffBadDebt`, `sources.receivables`) and
recovers one written off (`formActions.recover`). **Rules** lists the
rules (`formRecords.doubtfulRules`, `formActions.retireDoubtfulRule`),
saves one (`formActions.saveDoubtfulRule`) and a customer's own share
(`formActions.saveCustomerShare`, `sources.customers`).

Loans (`/gl/loans`) has four tabs. **Loans** lists them
(`formRecords.loans`) and borrows one (`formActions.borrowMoney`,
`sources.providers`). **Schedule** shows a loan's instalments
(`formOutcomes.loanScheduleOf`, `sources.loanNames`). **Repayments**
repays early or pays out (`formActions.repayMoney`). **Year End** accrues
interest (`formActions.accrueInterest`).

Accruals (`/gl/accruals`) lists them, each with the ledger its reversal
posted in (`formRecords.accruals`), and accrues one
(`formActions.accrueEntry`).

Prepayments (`/gl/prepayments`) lists them (`formRecords.prepayments`)
and pays one ahead (`formActions.prepayCost`, `sources.providers`,
`sources.taxRates`).

Fringe Benefits (`/hr/fringe-benefits`) has two tabs. **Benefits**
applies an FBT prototype (`formActions.useFbtPrototype`,
`sources.fbtPrototypes`), lists this FBT year's benefits
(`formRecords.fringeBenefits`) and gives one
(`formActions.giveBenefit`, `sources.employees`,
`sources.benefitCategories`). **FBT Return** shows a year's return
(`formOutcomes.fbtReturnFor`) and lodges it (`formActions.lodgeFbt`).

In the forms template a section with a Title is a box with its title on
the box's edge (`fieldset.section-box`, its legend), as the page's own
title is on the page's box; a section that also names a Card keeps that
class on the box. The action buttons of every template (`.btn.action`,
and a form's own button) are centred under what they act on.

Tests (*Testing: Unit*, "Running the tests"):
- "business-setup-divisions" (`shared-fixtures/tests/business-setup-divisions.csv`)
- "employee-second-location-schedule" (`shared-fixtures/tests/employee-second-location-schedule.csv`)
- "hr-pay-hourly-and-salaried" (`shared-fixtures/tests/hr-pay-hourly-and-salaried.csv`)
- "payroll-prototype" (`shared-fixtures/tests/payroll-prototype.csv`)

## `/items` — the Items catalog tree

Generated from the forms template, its catalog a `Group Tree` section
(`groupTrees.itemCatalog`).

**The tree shows one item hierarchy** (the `hierarchy` parameter),
chosen with the `hierarchy-choice` buttons among the business's item
hierarchies (`sources.itemHierarchies`, the first created by default);
"+ New Hierarchy" names a new one (`formActions.addItemHierarchy`,
`createHierarchy(business, name, 'Items')`). No hierarchy name is in
the code. A value of the hierarchy is an optional tag
(`setHierarchyTag`, `getHierarchyAssignments`), never a position in the
Items tree. Every item is created directly under the business's
`Items` root (`createEntity`, then `setItem`); a value is an entity in
the business's Hierarchy registry (`createHierarchyValue`). Every
hierarchy control is optional: a business with one item and no
hierarchy works the same way, Insert then adding an unassigned item
(*Core Domain Reference*, "No hierarchy name is in the code").

The tree is built from the chosen hierarchy's values (`getHierarchy`,
so an empty value still shows) and every `Hierarchy: <hierarchy>` link
in one call (`getHierarchyAssignments`, entity name → value), for
items and for values tagged under another value: a value with no
parent value is top level, values nest to any depth, items hang under
their value. Items with no value of the hierarchy are "Unassigned".
Each item notes how many sources it has.

**Selection** is a value or an item (`picked`, `pickedKind`,
`pickedGroup`). With a value selected, Insert adds an item in it
(`formActions.addItem`: `createEntity`, then `setItem`, because
`listItems` lists only entities with contact details, which `setItem`
gives, then `setHierarchyTag`); with an unassigned item selected, or
from "+ Item (unassigned)", an unassigned item; with nothing selected,
a top-level value (`formActions.addItemGroup`), and "+ Subgroup" adds a
value under the selected one. Delete removes the selection
(`formActions.deletePicked`, after asking: a value with
`deleteHierarchyValue`, which removes no item). `states.itemPicked`
shows the item's value as "<hierarchy>: <value>".

The selected item's details (`sectionLoads.itemDetails`,
`formActions.saveItemDetails`), its sources (`formRecords.itemSources`,
`formActions.addItemSource`, `formActions.removeItemSource`;
manufacturers and providers are global, not under any business) and
its Bill of Materials (`formRecords.bomComponents`,
`formActions.addBomComponent`, `formActions.removeBomComponent`).

**Receive Into Storage** (`formActions.receiveIntoStorage`) receives
stock into a storage combination (such as Secure), using the
hierarchies from Setup → Hierarchies. It is one call,
`receiveIntoStorageStock`: the quantity arrives in the item's on-hand
account for that location and storage value, with no money, as any
receipt of stock alone (`stock-receipt`).

Tests (*Testing: Unit*, "Running the tests"):
- "items-categories-insert-delete" (`shared-fixtures/tests/items-categories-insert-delete.csv`)

## `frontend/src/routes/+layout.svelte` — the app shell: menu, sections, keyboard nav, clock

**The menu** comes from `getMenuTree` (`docs/menu-as-entity-tree-plan.md`);
the layout filters it by role and translates it. If it fails to load,
the menu is empty and the app still works.

**The active top-bar section** is worked out from the URL on every
navigation (so a bookmark, refresh or back button shows the right
section): the section with a link to exactly this page, query
included (`/contacts?focus=customers` is Accounts Receivable's
Customers); else the current section, if one of its links opens this
page; else the first section that has one. Matching on the path alone
would send Customers to Inventory, whose Providers link also opens
`/contacts`. `/setup` has no menu link and is matched explicitly, since
a `/setup` prefix would also catch `/setup/periods` and
`/setup/yearend`, which are General Ledger's. With no match and no
earlier choice, General Ledger is active. `setActiveSectionHighlight`
only moves the highlight; `onTopBarSectionClick` also opens the
section's first link.

**Keyboard navigation** (`moveFocusWithinContainer`,
`onTopBarKeydown`, `onSidebarKeydown`, `onMainKeydown`): arrow keys move
focus to the next or previous item, stopping at the ends, and
activate it as a click would. SvelteKit focuses `<body>` after `goto()`,
so focus is set again once navigation finishes. Esc in the main panel
(`onMainKeydown`) returns to the sidebar, asking first (`confirm()`)
when `hasUnsavedEdit.current` is set.

**Redirects** (two `$effect`s): to login when not logged in, then to the
session picker when no business, ledger or language is chosen. Both
check `browser`, since `goto()` throws during server-side rendering.

**Right-to-left** (`textDirection`, `loadTextDirection`): for a
right-to-left language (`getLanguageDirection`) the sidebar is mirrored
and the menu order reversed. The CSS (`.shell[dir="rtl"] .sidebar`)
overrides only margin, padding and border, which do not flip with
`dir`; `flex-direction: row` already follows `dir`, so `row-reverse`
would reverse it twice.

**The clock** (`now`, `liveClockText`) shows the browser's date, time
and time zone (`Intl`), updated every 30 seconds. It is hidden when
`navigator.webdriver` is set, so test screenshots do not change from
run to run.

## `frontend/src/lib/format.ts` — number and date display

**`todayIsoDate`** returns today as `YYYY-MM-DD`, the default date of
several reports (an empty date would mean all of history).

**`UNIT_SCALE`/`scaleFor`/`decimalPlacesFor`**: how many smallest units
make one of a unit (a currency or any other unit). From ISO 4217: JPY,
KRW, ISK, VND and others have none (scale 1); BHD, KWD, OMR, JOD and
others have three decimals (1000); anything not listed has two (100).

**`formatAmount(smallestUnits, numberFormat, unitCode?)`** applies the
user's `number_format` pattern, not `Intl` (which formats `en-AU` with
commas, where the user may have chosen spaces). Callers pass
`auth.current?.user.number_format ?? '1 000.00'`. `unitCode` sets the
scale (default two decimals). A negative amount is shown in
parentheses, `(1,234.56)`.

**`formatDate(isoDate, dateFormat)`** applies the user's `date_format`
pattern to a `YYYY-MM-DD` date, likewise without `Intl`.

Tests (*Testing: Unit*, "Running the tests"):
- "formatAmount applies each explicit pattern directly — never Intl locale inference" (`frontend/test/format.test.ts`)
- "formatAmount respects a currency's real ISO 4217 precision when an explicit unit code is given — zero-decimal, three-decimal, and the ordinary two-decimal default all correct" (`frontend/test/format.test.ts`)
- "formatAmount's unit-code mechanism generalizes beyond currency — any unit with its own real precision, same lookup" (`frontend/test/format.test.ts`)
- "formatAmount handles small amounts, negatives, and zero correctly under every pattern" (`frontend/test/format.test.ts`)
- "formatDate applies each explicit pattern directly to a real ISO date" (`frontend/test/format.test.ts`)
- "formatDate handles null/undefined/empty gracefully, and a datetime string by taking just the date item" (`frontend/test/format.test.ts`)

## `frontend/src/lib/state.svelte.ts` — consolidated shared application state

All shared application state, as runes:

- **Auth** (`auth`, `hasRole`): the logged-in user, kept in
  `sessionStorage`, so it survives a reload but not closing the tab.
- **Unsaved edit** (`hasUnsavedEdit`): a page sets it while it has an
  unsaved edit and clears it after saving or discarding; the layout
  reads it to warn on Esc.
- **Menu** (`menuTree`, `screenTitle`): the menu tree the layout loads,
  from which a page takes its title, so renaming a menu item renames
  the page heading too (`docs/menu-as-entity-tree-plan.md`).
- **Session** (`session`, `SessionContext`): the chosen business,
  ledger and language. Nothing checks that the user may use the
  business chosen.
  Values read back from storage are cast to `BusinessName`/`LedgerName`
  here.
- **Translations** (`translations`): each vocabulary word's English name
  to its text in the session's language (`translations.current['Save']`
  may be `'Speichern'`), falling back to the English name, as the
  core's `translations` does (the business's own vocabulary first, then
  the application's). The layout reloads it when the
  language changes.

## `frontend/src/lib/pagination.ts` — the shared paginator

**`createPaginator(fetchPage, pageSize?)`** gives a list its paging:
first, previous, next and last, hiding the buttons it cannot use, and
"page n of nn" when the total is known. Each page component makes its
own. `pageSize` defaults to the user's `page_size`.

```ts
const journal = createPaginator((limit, offset) =>
  listJournalEntries(business, ledger, limit, offset)
);
onMount(journal.load);
// in the template: {#each $journal.items as item}...
// pager: <Pager paginator={journal} />
```

`PaginatedState.showPager` is false when everything fits on one page.
`totalCount`/`totalPages` are `null` when the list's call reports no
total (`FetchPageResult.totalCount` is optional); then only Newer and
Older are offered.

Tests (*Testing: Unit*, "Running the tests"):
- "invoices-source-filter-and-pages" (`shared-fixtures/tests/invoices-source-filter-and-pages.csv`)

## `frontend/src/lib/entityTree.ts` — filtering the entity tree down to real products

**`isDescendantOf`** says whether an entity is under a named ancestor
(such as `Items`). Being a postable leaf does not say that: Cash and Bank
is a leaf too.

**`isInternalItemRecord`** says whether an entity is, or is under, one of
an item's own records rather than an item: the names in
`INTERNAL_ITEM_RECORD_NAMES` (`On Order`, `Units Sold`, `Count
Adjustment`, `Write-off`, `Item Source`, `Contact`) and item-source
records (`… — Source — …`, from `addOrUpdateItemSource`). It checks
every ancestor up to `Items`, since an item source's own `Item Source`
child is two levels below the item.

**`filterToItems`**, the item dropdowns' filter: entities under `Items`
that are leaves once their internal records are set aside, so an item
with stock movements is still offered. It does not require
`is_postable_account`, which items never have.

Tests (*Testing: Unit*, "Running the tests"):
- "isDescendantOf correctly identifies real ancestry, not just any postable leaf" (`frontend/test/entityTree.test.ts`)
- "filterToItems excludes every non-product leaf, and does NOT require is_postable_account — real items never have that flag set at all" (`frontend/test/entityTree.test.ts`)
- "filterToItems still finds a tagged item once mergeContactDetail has given it its own "Contact" attribute-holder child — the real stock/po tutorial regression" (`frontend/test/entityTree.test.ts`)
- "isDescendantOf never infinite-loops on a malformed/cyclic tree" (`frontend/test/entityTree.test.ts`)

## `frontend/src/lib/journalGrid.ts` — the General Journal entry grid

The General Journal grid's logic, with no network calls. A row is
`{account, debit, credit, memo}`.

Rows are added by Insert (`addRow`), or by
`autoExpandIfTrailingRowFilled` when the last row becomes complete and
the entry still does not balance; removed by Delete (`removeRowAt`).
Nothing else changes the number of rows.

- Amounts are magnitudes: the column (debit or credit) gives the
  direction, never a minus sign.
- **`isRowFilled`**: an account and an amount. Only filled rows are
  submitted.
- **`rowsWithAmount`**: rows with an amount, account or not, for the
  footer totals and the balancing suggestion, so a suggested amount
  counts at once. `isBalanced` still needs complete rows.
- **`hasIncompleteRow`**: an amount with no account, which stops saving.
- **`ensureAtLeastOneRow`**: one blank row when the grid would be empty.
- **`addRow`**: adds a row at the end and suggests its balancing amount
  (it passes `-1` as the changed index, so the suggestion is always
  recomputed).
- **`removeRowAt`**: removes a row (a last row becomes blank instead)
  and recomputes the suggestion.
- **`computeSuggestedFill`**: the amount the last row needs to balance
  the others, or `null` when there is nothing to balance.
- **`autoBalanceTrailingRow(rows, changedIndex)`**: fills the last row
  with that amount, on the side that balances, when another row
  changed; never when the change was to the last row itself (checking
  only whether the last row is empty would leave a stale suggestion).
  It adds and removes no rows.
- **`autoExpandIfTrailingRowFilled`**: adds one blank row when the last
  row has just become complete and the entry is still unbalanced.

Tests (*Testing: Unit*, "Running the tests"):
- "an empty row is empty and not filled" (`frontend/test/journalGrid.test.ts`)
- "a row needs both an account and a nonzero amount to count as filled" (`frontend/test/journalGrid.test.ts`)
- "debit/credit totals only count active (filled) rows" (`frontend/test/journalGrid.test.ts`)
- "isBalanced requires at least two real rows and an exact zero difference" (`frontend/test/journalGrid.test.ts`)
- "addRow/removeRowAt are the only ways the row count changes — never automatic" (`frontend/test/journalGrid.test.ts`)
- "ensureAtLeastOneRow is a no-op on a non-empty grid and adds exactly one row to an empty one" (`frontend/test/journalGrid.test.ts`)
- "computeSuggestedFill returns the amount needed to balance, or null if nothing to suggest" (`frontend/test/journalGrid.test.ts`)
- "autoBalanceTrailingRow fills the last row to the correct side and amount, without changing the row count" (`frontend/test/journalGrid.test.ts`)
- "autoBalanceTrailingRow never overwrites the last row when the edit that just happened was to that row itself" (`frontend/test/journalGrid.test.ts`)
- "the exact feedback-loop bug from before: changing an already-filled row must not use its own stale value" (`frontend/test/journalGrid.test.ts`)
- "the exact bug just fixed: picking an account for the auto-balanced trailing row must not spawn a new row" (`frontend/test/journalGrid.test.ts`)
- "the real bug just fixed: building a 4-line entry incrementally (Cash, Revenue, COGS, then realizing Rent is still needed) must correctly suggest the remaining amount the instant Insert is pressed, not leave the new row blank" (`frontend/test/journalGrid.test.ts`)
- "the real reported bug: an auto-suggested amount must count toward the visible running totals immediately, even before its row has an account chosen" (`frontend/test/journalGrid.test.ts`)
- "the requested "just keep typing" workflow: completing the last row reveals a new one only if the entry is STILL unbalanced — not just because a row became filled" (`frontend/test/journalGrid.test.ts`)
- "typing a negative number into an amount field is never treated as negative — direction comes from which column, never from a typed minus sign" (`frontend/test/journalGrid.test.ts`)

