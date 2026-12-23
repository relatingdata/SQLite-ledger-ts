# System Overview

This manual describes the system as it is, with what a programmer
needs to reimplement any part of it. Why it is so, what was rejected
and what went wrong on the way are in the **Historical Design &
Decision Log** (`make historical-manual`).

## What this is

A double-entry ledger application ("Better Brighter Multi-Ledger") on
a small SQLite schema: the `entities` table holds the whole tree
(businesses, accounts, locations, items, vocabulary, translations,
users), and `journal` and `journal_line` hold the postings (*Build, Run
& Tooling*, "The three tables"). See Part II, "The Entity Model," for
the one mechanism everything else in this system is built on.

## The two halves, and how they talk

- **Backend** — the Erlang backend: `core/` (the core, one Erlang file,
  with SQLite) and `server/` (the HTTP server, and the loader that
  compiles the code kept as LFE in `application/application.entities`:
  its Functions, Posting rules and Calls). `make backend` (or `make
  backend-erlang`) runs it on port 3001; `make dev` runs it with the
  web frontend. It owns the database; the frontends never touch SQLite
  directly. Every behaviour, and every fix, is in
  `application/application.entities`. (It replaced a TypeScript backend,
  `backend/src`, removed on 2026-12-13 once the Erlang backend served
  every screen; generating that one from the entities would have meant
  translating their LFE into TypeScript, a second implementation of the
  same rules.)
- **Frontend** — `frontend/src/`, SvelteKit 5 + Svelte 5 (runes) + Vite,
  talks to the backend only over its HTTP API.
- **Middleware** — the business rules that turn what a form carries into
  journal entries and records — is the **core** and the entities' code
  on it: two stores and four calls, reached through the frontend API at
  `/api/call` by the web and terminal frontends and by the step runner.
  See "The Core Middleware." (The original middleware it replaced is
  described, as history, in the Historical Design & Decision Log.)
- **The entities tooling** — `backend/entities/`: the Lisp form's reader
  and writer (`entities-text.ts`) and an in-memory store for them
  (`store.ts`), used by the scripts that print, format or check
  `application/application.entities` (*Application Configuration*, "The
  Lisp form").
- **Terminal UI** — `tui/`, the web front end's own pages rendered in
  a terminal by svelterm, so another client of `/api/call` through the
  web's own code (`docs/tui-design.md`).
- `backend`, `frontend` and `tui` are npm workspaces of the root
  `package.json`; `make install` installs all three.

## Where to find the rest of the real specification

What the application does for its user, and what each screen is
for, is in the **User Manual** (`docs/user-manual.md`, `make manual`),
the functional specification. This manual says how it is built. For a
change a user will see, read the User Manual chapter first, then this
manual for the mechanism.

Two specifications distil both manuals for a reimplementation: the
**Functional Specification** (`docs/spec-functional.md`), what the
system does without regard to how, and the **Implementation
Specification** (`docs/spec-implementation.md`), every decision about
how it is built. `make check-specs` keeps them naming every route,
posting rule, call, Makefile target and kind (*Build, Run & Tooling*,
"Gates").

The User Manual has not yet been checked against the application the
way this manual has.

## What the original middleware served

On 7 December 2026 the original middleware (TypeScript over its own SQL
schema) was retired and the core became the only backend. Of its 317
calls, 78 are not calls of the core. Each is below: replaced (by what),
removed on purpose (a built-in classification made the business's own
data), lost in the change and being restored, or restored (each lost
feature is restored the way the core does everything, with a posting
rule wherever it moves money or stock).

| Old call | Status | Now |
|---|---|---|
| addPrototypeLine | replaced | `addPrototypeLineSimple` |
| addQuotationLine | restored | `addQuotationLine`: a line added to or changed on a proposal (Core and middleware, "Posting rules") |
| authenticateCustomer | restored | `authenticateCustomer` (the customer terminal's Sign in) |
| clockPlantIn | replaced | `clockPlantInSimple` |
| clockPlantOut | replaced | `clockPlantOutSimple` |
| confirmPickedLine | restored | `confirmPickedLine` (a sales invoice's line; a restock run's is `confirmRestockPickedLine`) |
| consumeFromLots | restored | `consumeFromLots` (Write-offs & Expiration, Use stock from its lots; posting rule `lot-consumption`) |
| createDepartment | removed on purpose | departments retired: a hierarchy of contacts instead |
| createLiveProject | replaced | `acceptProjectProposalSimple`, `instantiateProjectProposalSimple` |
| createLocationType | removed on purpose | no built-in classification: a hierarchy of locations |
| createMilestone | replaced | made by accepting a proposal (its invoicing milestone) |
| createPlantItem | replaced | `createPlantItemSimple` |
| createProduct | removed on purpose | product shapes (`defineProductShape`) |
| createProfitCenter | restored | `createProfitCenter` (Core and middleware, "Profit centers") |
| createPrototype | replaced | `createPrototypeSimple` |
| deleteDepartment | removed on purpose | departments retired |
| deleteEmployeeDepartment | removed on purpose | departments retired |
| deleteMenuOverride | restored | `deleteMenuOverride` |
| dispatchItems | replaced | `dispatchOrder`, `transferItems` |
| dispatchOrderFromPickingList | restored | `dispatchOrderFromPickingList` (posting rules `sell` and `on-account`) |
| ensureSkill | replaced | `ensureSkillSimple` |
| getBusinessReports | replaced | `getTrialBalance`, `getBalanceSheet`, `getProfitAndLoss` |
| getChartOfAccounts | replaced | `getAccounts`, `getEntityTree` |
| getCoaPrototypeAccounts | replaced | `getBusinessTypeAccounts` |
| getDrillDown | replaced | `getProfitAndLossByAxis`, `getCube` |
| getEntity | replaced | `getEntityTree` |
| getEntityHistory | restored | `getEntityHistory` (Structured Editor, History) |
| getItemStorageOrigin | removed on purpose | the built-in Hot/Cold origin: the business's own storage hierarchy |
| getLedgerDateRange | lost | being restored |
| getLiveProject | replaced | `getProject` |
| getLocationTypes | removed on purpose | no built-in classification |
| getMilestones | lost | being restored: project views |
| getNominatedBankAccounts | lost | being restored |
| getOpenPlantClock | lost | being restored: project views |
| getPickingList | restored | `getPickingList` (Pick and Dispatch) |
| getPlantItem | lost | being restored: project views |
| getProfitAndLossByHierarchy | replaced | `getProfitAndLossByAxis` |
| getProfitAndLossByHierarchyTree | replaced | `getProfitAndLossByAxis` |
| getProjectCostReport | lost | being restored: project views |
| getPrototypeLines | lost | being restored: project views |
| getQuotation | replaced | `listQuotations` |
| getQuotationLines | restored | `getQuotationLines` |
| getResourceBookings | lost | being restored: project views |
| getScheduleAtLocation | lost | being restored: project views |
| getSkills | lost | being restored: project views |
| getStagedLines | restored | `getStagedLines` (General Ledger Batch, Lines of) |
| getStockOnHandMatrix | replaced | `getCube` (the stock-on-hand pivot) |
| getVocabularyAlternates | replaced | `getConceptsWithAlternates` |
| instantiateProjectProposal | replaced | `instantiateProjectProposalSimple` |
| listDepartments | removed on purpose | departments retired |
| listLineTypes | removed on purpose | a recipe line is Material, Labour or Plant |
| listLiveProjects | lost | being restored: project views |
| listPlant | lost | being restored: project views |
| listProducts | removed on purpose | product shapes (`getProductShapes`) |
| listPrototypes | lost | being restored: project views |
| listSkills | lost | being restored: project views |
| postOrderDispatch | replaced | `dispatchOrder` |
| postOrderReceipt | replaced | `receiveOrder` |
| postPurchaseOrder | replaced | `placePurchaseOrder` |
| postSalesOrder | replaced | `placeSalesOrder` |
| provisionProjectProfitCenter | replaced | the project's own expense account, made on acceptance |
| removeStagedLine | restored | `removeStagedLine` |
| reorderEntities | restored | `reorderEntities`: menu sections and links moved up or down |
| scheduleProjectRecipeLines | replaced | scheduling on acceptance |
| setEmployeeDepartment | removed on purpose | departments retired |
| setEntityRelationship | replaced | `registerBankAccount` (its group) |
| setItemProduct | removed on purpose | product shapes |
| setItemSourceLeadTime | replaced | `addOrUpdateItemSource` (its lead time), restored |
| setItemStorageOrigin | removed on purpose | the business's own storage hierarchy |
| setLineType | removed on purpose | a recipe line is Material, Labour or Plant |
| setMenuOverride | restored | `setMenuOverride` (Configuration › Menu) |
| stageOrderDispatch | replaced | `dispatchOrder` (the old screens staged and posted at once) |
| stageOrderReceipt | replaced | `receiveOrder` |
| stagePurchaseOrder | replaced | `placePurchaseOrder` |
| stageSalesOrder | replaced | `placeSalesOrder` |
| tagSkill | replaced | `tagSkillSimple` |
| untagSkill | lost | being restored: project views |
| updatePrototypeLine | replaced | `updatePrototypeLineSimple` |

## Everyday entry points

```
make install              # one install, all three workspaces
make dev                  # backend :3001, frontend :5173, together
make test                 # unit tests, the tests and tutorials on the Erlang backend, and the gates
make manual                     # User Manual PDF
make programmer-manual          # this manual
make historical-manual          # the full design/decision archive
```

Every command goes through `make`, from the repository root (*Build,
Run & Tooling*).
