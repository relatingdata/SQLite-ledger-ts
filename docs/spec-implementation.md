# Implementation Specification

How this system is built: every decision a reimplementation of the same
design would have to make, and the choices made. What the system does
is the *Functional Specification* (`docs/spec-functional.md`). Both are
distilled from the Programmer's Manual and the User Manual, which stay
the sources of truth. `make check-specs` fails when a call, a Makefile
target, a kind or a posting rule is missing from this document.

## 1. The stack

| Part | Choice |
|---|---|
| Storage | SQLite, through esqlite 0.10.0 (SQLite compiled in), one database file (`backend/data/core.sqlite`) |
| Core | Erlang/OTP 25: one file, `core/core.erl` |
| Application logic | LFE (Lisp Flavoured Erlang) v2.1.5 code kept as values inside `application/application.entities`, compiled at backend start into one module, `app` |
| HTTP server | Erlang, `server/server.erl`: a plain HTTP/1.1 server of its own (gen_tcp, a process per connection), port 3001 |
| Code generator | LFE, `generator/` (`app-entities`, `app-view`, `app-css`, `app-svelte`, `app-api`, `app-behaviour`, `app-generate`) |
| Web front end | SvelteKit 5, Svelte 5 (runes), Vite, port 5173; pages generated from the entities |
| Terminal front end | `tui/`: the same generated Svelte pages, compiled for svelterm (Svelte's custom-renderer branch, pinned commits with local patches) |
| Tooling, tests | TypeScript run by `tsx` on node (bun and deno also supported); `node:test`; Playwright as a library, with no test runner |
| Manuals | Markdown chapters, assembled by scripts and built to PDF by pandoc and xelatex |
| Not used | Python (forbidden by a gate), any ORM, any other database table, Playwright spec files |

npm workspaces: `backend`, `frontend`, `tui`. Everything runs through
the root `Makefile`.

## 2. Repository layout

| Path | Holds |
|---|---|
| `application/application.entities` | The application: data, kinds, calls, functions, posting rules, screens, behaviours, styles, vocabulary, prototypes. The single source of behaviour. ASCII only (non-ASCII as `\uXXXX` escapes) |
| `core/` | `core.erl`, its eunit tests `core_tests.erl`, `fetch_deps.sh` for esqlite |
| `server/` | `server.erl` (HTTP, sessions, recording, PDF), `loader.erl` (installs and compiles the entities) |
| `generator/` | The LFE generator; `fetch_deps.sh` pins LFE |
| `frontend/src/` | `lib/api-runtime.ts`, `lib/screen-library.ts`, shared components; generated `lib/api.ts`, `lib/screen-runtime.ts`, `lib/generated.css` and every `routes/**/+page.svelte` (ignored by git) |
| `tui/` | The terminal front end and its renderer build |
| `backend/entities/` | The entities tooling in TypeScript: `entities-text.ts` (reader and writer of the Lisp form), `store.ts` (in-memory store), `sqlite-runtime.ts` |
| `backend/scripts/` | The step runner and its client, the Erlang backend launcher, the checks, the formatters |
| `backend/test/` | `application-config.test.ts`, `core-api.test.ts` |
| `shared-fixtures/` | `steps.entities` (the step screens), the tutorials `*-steps.csv`, `tests/*.csv` (standalone tests), `common/*.csv` (shared setup), the translation CSVs |
| `scripts/` | The gates and generators of documentation |
| `docs/` | The manuals' chapters (`user-manual-ch*.md`, `pm-*.md`), generated inventories, these two specifications |
| `githooks/pre-commit` | Runs `make check-manual` |
| `.github/workflows/check.yml` | `make install`, `make test` on every push and pull request; beside it, `make test-steps-browser` in Chromium |

## 3. Storage: three tables

`make check-schema-table-count` allows no other table.

- **`entities`** is append-only. Each row has an id, a name, a parent, an
  optional relation (another entity's id), the user who wrote it, and
  when. A change is a newer row for the same id: the name and parent
  never change, only what it relates to. Every read is of the
  `current_entities` view, the latest row per id.
- **`journal`** has an entry and its date.
- **`journal_line`** has the entry, the account (an entity id) and the
  amount, a signed integer: positive is a debit.

Everything else is an entity or a relation of one: business, ledger,
reference, description, user, reversal, recurrence, invoices, staged
entries, contact details, settings, the vocabulary, and the
application's own screens.

### 3.1 The entity model

- **One rule for relations.** Everything recorded about a thing is a
  relation: a child of the thing, named after the relation, whose
  relation column holds its target. The target is one of:
  - a value: a child of the relation, named by the value;
  - another entity;
  - the entity `Active`, meaning yes.

  `null` or `false` means none.
- **A name is unique under its parent.** `create` of a name already
  there returns the existing one. There is no renaming: a business
  shows another name through a **local instance**, a new entity related
  `Instance Of` the original.
- **Root** holds `Active`, `Application` (the prototypes and defaults)
  and `Businesses`. A lookup tries the business first and then the
  Application, and creates nothing. The first write makes a local
  instance (`localise`).
- **A kind** is the `Kind` relation to `/Root/Application/Kinds/<kind>`.
  The kinds are: Account, Accrual, Action, Address Line, Address Type, Asset
  Class, Attachment, Bank Account, Behaviour, Behaviours, Benefit Category,
  Business, Business Type, Calibration, Call, Check, Checklist, Column, Command, Component, Contact,
  Contact Person Type, Contact Type, Count Line, Credit Note,
  Dated Exchange Rate, Depreciation Prototype, Disposition, Doubtful Debt Rule, Entry, Expense Claim, Exchange Rate, FBT
  Prototype, Field, Fixed Asset, Fringe Benefit, Function, Heading,
  Hierarchy, Income Tax Prototype, Inspection, Inspection Result, Instrument, Invoice, Invoice Line, Item, Job, Job
  Card, Landed Cost, Language, Ledger, Line, Loan, Location, Location Rule, Menu
  Link, Menu Override, Menu Section, Milestone, Nonconformance, Parameter, Pay Item, Payroll Prototype,
  Phone Type, Plant, Posting, Prepayment, Price, Price List, Product Shape, Profit Share,
  Project, Prototype, Question, Reconciliation, Record, Recurring
  Journal, Recurring Line, Role, Rule, Screen, Section, Shipment, Shipping Method, Skill,
  Staged Entry, Staged Line, Statement Line, Stock Take, Tax
  Jurisdiction, Tax Line, Tax Prototype, Tax Rate, Tax Return Box, Terminal,
  Tile, Use, User, Value and Word.
- **Ordered children** (kind or entity related `Ordered` to Active) are
  named `a0`, `a1`, … by the loader, and written `-` in the Lisp form.
- **A record kind** declares where a business keeps its records
  (`Under`, a branch) and its fields in order (`Name`, `Relation`,
  `Within`). Generic functions read and write those records
  (`records-of`, `record-header`, `record-row`, `record-make`,
  `record-set`). These are Location and Item.
- **Derived, never stored.** What a ledger holds of an asset or a loan,
  the outstanding amount of an invoice, cost layers, the tax return:
  all are read back from journal entries and their relations, leaving
  out what is reversed (`Reversed By`). An entry carries marks for this:
  - for assets, `Asset`, `Asset Event` and `Asset Amount`;
  - for loans, `Loan`, `Loan Event`, `Loan Principal` and `Loan
    Interest`;
  - for taxed entries, `Tax Code`, `Tax Side`, `Tax Net`, `Tax Amount`,
    `Tax Claimable` and `Tax Reverse`;
  - for tax settlements, `Tax Jurisdiction` and `Settled To`;
  - for income tax, `Income Tax Year`, `Taxable Income` and `Profit
    Year`.

### 3.2 Accounts as entities

- **Charts.** Business types are application data under `Business
  Types`, each its chart. Header accounts are marked `(Header . yes)`.
- **Units.** An account's unit is its `Unit` (else its prototype's):
  money in the home currency is the empty unit; a foreign currency's is
  its code; quantities are in their item's unit; storage spaces are in
  `SPACE-<values>`.
- **Product accounts** are opened by the first posting that needs them
  (`product-under`, `find-product-account`, `open-product`). The chart
  lists the unopened ones as virtual (`virtual-products`,
  `virtual-paths`, `combinations`). Account paths are joined by ` › `.
- **Profit centres** are kind `Profit Center` under the business's
  `Profit Centers`, each standing for a value of a hierarchy of items
  (`Covers`); an item may name its own (`Profit Center`).
  `item-profit-center` decides, each time a report or the close asks
  (`axis-value`, `closing-lines`); a profit centre is never part of a
  product account, which stays a location and an item (and its shape's
  values: `product-dimensions` is Location, Item, then the shapes'
  hierarchies).
- **Quantities and commitments** live under `Quantities` and
  `Memorandum`, beside the money and off the statements. Storage
  accounts are listed after the five statement types.
- **Accounts the system needs** are opened on demand by name under a
  type: `pay-account <name> <type>`, or `chart-account` for a chart
  account made the business's own.

## 4. The core (`core/core.erl`)

- `core:open(Path)` / `core:close(Core)`. Opening creates `Root` and
  `Active`.
- **Instances.** `core:instance(Core, User, Business, Ledger)` is an
  instance. User, business and ledger are fixed for its life and never
  passed to an operation. The user must belong to the business and be
  active, and the ledger must exist (none for the Global Business).
  `core:installer(Core)` is the installation's own instance, in no
  business.
- **Four writes**, each one transaction, stamped with the instance's
  user:
  - `create(I, Name, Parent)`: get or create;
  - `relate(I, Thing, Relation, Target)`;
  - `copy(I, Prototype, Under)`: a relation to one of the prototype's
    own children is repointed at the copy;
  - `post(I, Reference, [{Account, Amount}], #{date, relations})`: it
    adds the lines of one account together and leaves out a line of
    zero.

  `post` throws `{refused, Message}` in the Global Business or for the
  installer, on or before the ledger's `Locked Through`, for an account
  outside the ledger, for lines not summing to zero per unit, and for a
  duplicate reference. A refused write leaves nothing.
- **Reads**:
  - entities: `get`, `child`, `children`, `related`, `value`,
    `kind_of`, `within`, `subtree` (a whole tree in one query), and
    `history` (every version of an entity and of the entities directly
    under it, oldest first, with who wrote each and when);
  - the journal: `entry_lines`, `account_lines`, `balance` and `sums`
    (by date range, leaving out given entries);
  - `root`, `active` and `stamp` (the last entity row and journal line
    written).
- **Caching.** A read a page repeats is kept until anything is written,
  by `server:remembered`, keyed on the core's `stamp`.
- **Errors.** Refusals are thrown as `refused`; a missing name as
  `not_found`.

## 5. The application file and its Lisp form

- **Grammar.** One form, `(Root …)`. Each entity is
  `(NAME :KIND (> PATH) (KEY . VALUE) (KEY > PATH) CHILD …)`.
  - `-` names an ordered child.
  - `(KEY . VALUE)` relates to a value.
  - `(KEY > PATH)` relates to an entity by absolute path.
  - Bare symbols are allowed when they start with a letter or `_` and
    use only letters, digits and `_ . + $ @ -`. Anything else is a JSON
    string with every non-printable-ASCII character escaped.
  - Multi-line strings continue indented to the column after their
    opening quote.
  - Relations stay on the entity's line while it is at most 100
    characters wide.
  - `;` starts a comment outside code.
- **Code values.** `(KEY . (lambda ARGS BODY …))` or
  `(KEY . (posting FIELDS CLAUSE …))` is kept as text exactly as
  written, comments inside included.
- **The canonical form** is written by `make format-application-config`
  (`backend/scripts/entities-format.ts`, using `entities-text.ts`).
  Reading then writing gives back the same text. The same applies to
  `shared-fixtures/steps.entities`.
- **What `Application` holds**: `Calls`, `Functions`, `Postings`,
  `Behaviours`, `Records`, `Components`, `Screens`, `Styles`, `Kinds`,
  `Languages`, `Menu`, `Contact Types`, `Address Types`, `Phone Types`,
  `Contact Person Types`, `Business Types`, `Vocabulary` (words with
  `Translation: <language>` relations and `Alternates`), `Roles`, and
  the prototype libraries: `Tax Prototypes`, `Payroll Prototypes`,
  `Depreciation Prototypes`, `FBT Prototypes`, `Income Tax Prototypes`
  and hierarchy prototypes. The Global Business and its `admin` user,
  whose PBKDF2 hash is in the file, are installed only into a new
  database.
- **The edit cycle**:
  1. edit the file;
  2. `make format-application-config`;
  3. `make generate` (web pages, API module, behaviours, CSS);
  4. restart the backend, which recompiles the code.

## 6. The backend (`server/`)

### 6.1 Loading (`loader:load`)

On every start the loader reads the file with the generator's reader.
It writes `Application` into the core as the installer, in one
transaction. A name is created once and a relation written only when it
changes, so reloading an unchanged file changes nothing. It then
compiles all code with LFE's compiler into module `app`. There is no
interpreter.

- **Functions.** `Application/Functions/NAME`, kind `Function`,
  `(Do . (lambda ARGS BODY…))`, becomes `(defun NAME ARGS BODY…)`. The
  library includes:
  - reads and writes by name: `child`, `value`, `thing`, `things`,
    `find-named`, `instance-of`, `relate`;
  - branches: `lookup`, `localise`, `existing`, `require`, `branch`,
    `existing-branch`;
  - the session's instance: `inst`;
  - refusals: `refuse`, `not-found`, `unauthorised`;
  - helpers: `free-reference` (`base`, then `base-2`, …), `num` (a
    number as a binary), `or-zero`, `number-of`, `value-or`,
    `round-half-up`, `scale-amount`, `year-end`, `next-day`,
    `prev-day`, `shift-day`, `days-between`.
- **Posting rules.** `Application/Postings/NAME`, kind `Posting`,
  `(Do . (posting (FIELD … &optional FIELD …) CLAUSE …))`, becomes
  `(defun NAME (i fields) …)`.
  - **Fields.** A required field that is missing is refused ("A posting
    needs its FIELD."). An optional one is `undefined`.
  - **Clauses.** `(check FORM…)` and `(where (NAME FORM)…)` run in order,
    any number of each. `(reference F)`, `(date F)` (none means today),
    `(lines LINE…)`, `(relations F…)` (lists of `#(Relation Target)`,
    joined) and `(returns F)` (with `entry` in scope) appear at most
    once each.
  - **Lines.** A line is `(debit ACCOUNT AMOUNT)`, `(credit ACCOUNT
    AMOUNT)`, `(when TEST LINE…)`, or any other form giving a list of
    `#(AccountId Amount)`. A line of zero or `undefined` is dropped
    before its account is looked up, so no account is opened for it.
    Negative amounts are allowed.
  - **Ledger.** A rule may be given another ledger's instance
    (`for-ledger`).
  - **Only rules post.** The loader refuses to compile any function
    (other than `post`) or call that posts directly
    (`loader:only_rules_post`).
  - **Logging.** Each rule logs its name to `POSTING_RULES_LOG` when
    that is set, once its posting is made (`loader:posted`); each call
    logs its name to `CALLS_LOG` when that is set (`server:called`).
    Either log's folder is made when missing, and a write that fails
    fails the posting or the call.
  - **The rules** are: accrual, assembly, asset-disposal, bad-debt-recovery,
    bad-debt-write-off, bank-items, card-payment, carried-adjustment, claim-reimbursement, clocking-off, clocking-on, closing,
    closing-correction, container-opening, count, currency-purchase,
    currency-sale, depreciation, doubtful-debt-provision, fbt-liability,
    freight, income-tax-provision, invoicing, job-close, landed-cost, loan-accrual,
    loan-drawdown, loan-repayment, on-account, opening,
    opening-correction, petty-cash-top-up, order, profit-allocation, proposal,
    proposal-acceptance, proposal-change, purchase, quality-move, quality-scrap, recurring-occurrence, reversal,
    sell, spend-posting, settlement, supplier-return, space-conversion, staged-entry, stock-dispatch,
    stock-issue, stock-receipt, stock-transfer, storage-definition,
    lot-consumption,
    tax-settlement, time-card, translation, wages and write-off.

    What each posts is in the Functional Specification, § 5.
- **Calls.** `Application/Calls/NAME`, kind `Call`, its `Do` lambda
  becomes `call NAME` taking `session` (user, business, ledger, token)
  and `lines` (the request's further lines), then the positional
  values.
  - **Replies.** `(tuple 'row VALUES)`, `(tuple 'table HEADER ROWS)`,
    or anything else for `ok`.
  - **Refusals.** It refuses by throwing `refused`, `not_found` or
    `unauthorised`.
  - **Sessions.** `(Open . yes)` marks a call needing no session
    (`login`, `getHealth`, customer registration).
  - **Parameters.** Each call declares its parameters (`:Parameter`
    things, `Name`) in the order of its step screen's fields. A unit
    test checks this order.
  - **Writes.** A write runs in `core:transaction`.
  - **Encoding.** Numbers placed in relations or replies are binaries
    (`num`). Money is integer minor units, percents may be decimals,
    and exchange rates are integers to four decimal places.

### 6.2 Recurring journals: one mechanism for schedules

- **The template.** A recurring journal is a `Recurring Journal` in the
  ledger's `Recurring Journals`. It has `Start Date`, `Recurrence`
  (weekly, monthly, quarterly, yearly), `Occurrences` (blank for
  unending), `Description`, an optional `Ended` date, and `Recurring
  Line` children (`Amount`, `Memo`).
- **Dates.** `occurrence-date` computes each date, clamping the 31st to
  the month's end. `occurrences-through` lists the dates due by a day,
  honouring `Ended`.
- **Posting.** `post-due` posts each due occurrence not yet posted, as
  `recurring-occurrence`. The first takes the template's reference and
  the rest `<reference>-<date>`. Each is related `Recurring Journal` to
  the template and carries any marks the lines function returns. It
  runs on creation of a schedule, and each day by the system: the server
  calls `postAllDue` when it starts and on each new day after (checked
  hourly), posting in every business and ledger as the system
  (`core:system`, the installer's user). No read posts (D-8).
- **Computed lines.** `recurring-lines i r k date` returns `#(Lines
  Marks)`. A template related to an `Asset`, a `Loan` or a `Prepayment`
  has its lines computed per occurrence (the year's depreciation, the
  instalment, the month's share). Any other uses its fixed lines.
- **Ending.** Ending a schedule sets `Ended` and reverses occurrences
  dated after the day. Nothing is deleted.
- **Across ledgers.** `post-due i` takes the templates of `i` and of
  every ledger carried forward into it (`ledger-and-earlier`) and posts
  each occurrence in `(ledger-for-date source date)`: past a ledger's
  `Carried Forward To`, a day after `carried-year-end` belongs to the
  next ledger. Lines then name accounts of the next ledger (`mirror`).
  `rollover` reverses later-dated occurrences in the old ledger, carries
  the balances (`carry-balances`) and runs `post-due` on the new one.
  `schedule-reversal` makes a one-occurrence template of an entry's
  negated lines (accruals, loan interest).

### 6.3 HTTP protocol (`server/server.erl`)

One endpoint: `POST /api/call`. The text format is CSV.

```
request   functionName,value1,value2,...     one CSV line, positional;
          further lines are line items        (the call's `lines`)
reply     ok,value1,value2,...               one row
          ok\n<CSV table with header row>    a table
          error,message                      400 refused, 401 not signed in,
                                             404 not found, 500 anything else
```

- **Signing in.** `login,username,password` replies `ok,<token>,…`
  (the token, then the user's id, name, roles, page size, number format
  and date format). Every other call sends `Authorization: Bearer
  <token>`.
- **Sessions** are in an ETS table and hold the user, business and
  ledger. `selectBusiness`/`switchSession` change them and `logout`
  drops the session. Making a user inactive drops their sessions. A
  call may carry a business or ledger argument to choose which of the
  user's instances serves that one call.
- **Other server duties:**
  - CORS preflights are answered.
  - `getHealth` gives the running version.
  - Passwords are hashed with PBKDF2-SHA256 (`hash-password`,
    `verify-password`).
  - Invoice PDFs are written by `pdf-document`: Helvetica on A4, no
    library.
  - E-invoices are UBL 2.1 / Peppol BIS Billing 3.0, written by
    `ubl-tag`.
- **Recording.** While a user records (`startRecording`,
  `stopRecording`, `getRecordingStatus`), each successful call that
  changed something is appended to `<user>.recording` as a step. The
  step gives the screen it came from (the `X-Screen-Name` header) or
  `Call`, the call's name, values and lines. The step runner replays
  it (`--verify-via-recording`).
- **Environment.** `PORT` (default 3001), `CORE_DB_PATH`,
  `APPLICATION_ENTITIES`, `POSTING_RULES_LOG`, `CALLS_LOG`. Run with `make
  backend-erlang`.

## 7. Generated front ends

### 7.1 The generator

`make generate` runs `app-generate`. It is stamped by
`application/.generated` and reruns only when the entities, the
generator, `api-runtime.ts` or `screen-library.ts` change. It writes,
each only when changed:

- **`src/routes<route>/+page.svelte`** for every screen. All 90 routes
  are generated; no page is hand-written (`check-screens-described`).
- **`src/lib/api.ts`** from `Records` and `Calls`. A Call with `Client`
  gets a client function. `Takes` gives its parameters. `Sends` or
  `Values` give what it sends, and `Lines` its line items. `As table`
  marks a table reply. `Column`, `Gives` (a Record), `Field`, `Reads`
  (TypeScript reading the reply) or `Code` (the whole function) say how
  the reply is read.
- **`src/lib/screen-runtime.ts`** from `Behaviours`: one exported table
  per `Behaviours` thing (typed by its `Type`), one entry per
  `Behaviour` (`Code`, `Doc`). The tables are:
  - choices and their narrowing: `sources`, `filters`, `reactions`,
    `totals`;
  - submitting: `actions`, `downloads`;
  - reports: `reports`, `proposals`, `accepts`;
  - forms: `formInitials`, `formActions`, `formOutcomes`, `previews`,
    `formRecords`, `lineLoads`, `sectionLoads`, `paramLoads`;
  - page content: `trees`, `statuses`, `states`, `pickLists`,
    `outlines`, `tables`, `cards`, `lineActions`;
  - lists: `grids`, `gridToggles`, `rowActions`, `records`,
    `commands`.

  The generator imports each name an entry uses from
  `screen-library.ts`. A new API function used by a behaviour must be
  added to the library's import list by hand.
- **`src/lib/generated.css`** from `Styles`: one `Rule` per CSS rule
  (`Selector` plus a relation per property), scoped under `.generated`.
  `&` is the page element itself.

### 7.2 Templates

| Template | Used for | Shape |
|---|---|---|
| `transaction` | purchase, sale, orders, receipts, dispatches, transfers, quotations | header fields, a line grid of `Column`s, totals, submit `Action` |
| `report` | journal, trial balance, balance sheet, aged, statements, forecasts, comparisons | parameter fields, named `Report` returning groups of preformatted rows (trees allowed), footers, commands, print, server or client paging |
| `drill` | profit and loss, stock movement, inventory listing | sections that open to tables and sub-sections |
| `forms` | most setup and operational screens | parameters; `Section`s, each a form (`Action`, `Outcome`, `Each` records, `Lines`, `Table`, `Outline`, `Pick`, `Card`, `Tab`, `When State`, `Needs Role`) |
| `list` | bank accounts, hierarchies, translations, users, structured editor | records with insert, delete and grids |
| `tree` | the entity tree | nodes by dotted path |
| `review` | the year-end close | proposed entries, then accepted |
| `pivot` | stock on hand, sales and margin | drag-and-drop row and column axes, measures, shading |
| `tiles` | section index pages | tiles linking to screens |
| `not-implemented` | a planned screen | title and description; menu marked with a caution sign |

**Field controls** are `text`, `date`, `number`, `quantity`, `amount`,
`percent`, `textarea`, `pick`, `toggle`, `checkbox`, `choose`/`select`
(from a `Choices` source, `Empty`, `Default`, `Filter`), `one-of`,
`password` and `hidden`.

**Variants.** A screen may be a `Variant Of` another, overriding values
and merging things by `Name` (`Remove`, `After`). Cash Purchase and Cash
Sale are variants of AP Purchase and AR Sale; Sales Order of Purchase
Order; RFQ of Quotations.

**Layout rules, in the styles:**
- a button is as wide as its label;
- a form field is at most 26rem wide, a growing field at most 30rem;
- a section with a title is a fieldset with its legend on the box edge
  (`fieldset.section-box`, legend at medium size);
- action buttons (`.btn.action`) are centred.

**Paging.** Lists longer than the user's page size (20 by default) page
with shared page buttons. `(Paged . no)` turns this off;
`(Paged . server)` asks the backend for one page at a time.

### 7.3 One description, two front ends

The web page and the terminal page are the same generated Svelte page.
The terminal UI compiles it for svelterm. Nothing about a screen is
repeated in either front end.

### 7.4 Front-end conventions

- **Translations.** Every literal is looked up as `t('…')` or
  `translations.current['X'] ?? 'X'`, and the English text is the key.
  The text direction comes from the language.
- **Money and dates.** Money is entered and shown in the user's number
  format and converted to minor units (`money.ts`). Dates use the
  user's date format.
- **Errors and messages.** Validation throws `Invalid`, whose message
  is shown. A refusal from the backend is shown as the screen's error
  (`.error`).
- **Keyboard.** Arrow keys move along the top bar and sidebar. Esc goes
  to the sidebar, confirming first when there is an unsaved edit. Lists
  use Insert and Delete.

## 8. Testing

### 8.1 Levels

`make test-unit` runs six levels, each needing the one below:

| Level | Target | File(s) | What it tests |
|---|---|---|---|
| 1 | `test-unit-gates` | `scripts/check-defects.test.ts`, `scripts/check-traceability.test.ts`, `scripts/makefile.test.ts` | the repository's own gates, on scratch repositories; the Makefile's rules, by dry runs |
| 2 | `test-unit-frontend` | `frontend/test/*.test.ts` | pure functions |
| 3 | `test-unit-store` | `application-config.test.ts` | the store and the Lisp form; call parameters match step fields |
| 4 | `test-unit-core-erlang` | `core_tests.erl` | the four writes and the reads |
| 5 | `test-unit-core` | `core-api.test.ts` | the protocol over HTTP on its own backend and database |
| 6 | `test-unit-calls` | `step-runner.test.ts` | the step runner |

Every test builds its own data on its own database. Business names must
be unique within a test file, because its tests share a database.

### 8.2 The step runner (`backend/scripts/step-runner.ts`)

The one tool for end-to-end tests and data loading.

- **Data files** are CSV, one step per row: the step's screen name,
  then positional values, with no header, selectors or field names.
  - **Notes** are trailing cells: `@api`, `@ui-only`, `@check:name`,
    `@picture:path` and `@skip`.
  - **Comments** are lines starting with `#`.
  - **Directives** are `Include` (a relative path), `Set` and `Default`.
    `${name}` substitutes a variable, and `${today}` is always set.
- **Step screens** are in `shared-fixtures/steps.entities`, one `Step`
  per name, alphabetical. Each has:
  - `Path` (the route), `Opens` (a click before the fields show),
    `Submits` (the button), `Call` (the backend call), `Check` (the
    check after it), `Mode` (data, session, api or ui);
  - ordered `Field`s with `Name` (the argument), `Field` (the generated
    field's name, from which the selector is derived: an input by its
    placeholder, else the control inside the fieldset whose legend is
    the label) or `Selector`, and `Type` (`text`, `select`,
    `select_value`, `money`, `check` …).

  Placeholders must be unique on a page and contain no apostrophe.
- **Paths.** `--path api` makes each step's call over HTTP. `--path ui`
  drives Chromium through Playwright (screenshots go to
  `/tmp/step-runner-failures/` on failure). `--path text` drives the
  terminal UI through `@microsoft/tui-test`. On the API path, `ui`-mode
  steps are skipped, so fixtures need API steps for anything only the
  pages would do. A screen showing `.error` after submit fails the
  step.
- **Backend.** With no `STEP_RUNNER_API_URL`, the runner starts an
  Erlang backend on a fresh database and a free port.
- **Fixtures.**
  - Standalone tests are `shared-fixtures/tests/*.csv`, each on a fresh
    database.
  - The tutorials are `tutorial-steps.csv`,
    `manufacturing-tutorial-steps.csv`,
    `project-builder-tutorial-steps.csv` and
    `border-tutorial-steps.csv`.
  - `every-page-opens.csv` opens every route.
  - No scratch tests are allowed in `tests/`.
- **Posting coverage.** `make test-steps-erlang` sets
  `POSTING_RULES_LOG` and fails unless every posting rule is posted by
  some fixture.
- **Call coverage.** `make test` sets `CALLS_LOG`; the backend writes
  each call's name as it is made (`server:called`). A call no test made
  must be listed in the Programmer's Manual as not tested yet, and the
  list only shrinks (`check-calls-tested`).

## 9. Translations

- **Model.** A text is a vocabulary `Word` named by its English text.
  Each language is a `Translation: <language>` relation. A business may
  have its own words, which come first.
- **Sources.** Translations are loaded from `application.entities` and
  from `shared-fixtures/translations-steps.csv`. That file includes
  `translations-claude-new.csv` and `translations-claude-existing.csv`,
  whose machine translations end in ` (C)` for review. They are written
  as `"Add Vocabulary Word","<text>","Vocabulary"` plus one `"Set
  Translation","<text>","<Language>","<translation> (C)"` per language,
  with non-ASCII as `\u{hex}`.
- **The check.** `make check-translations` loads them all into a
  temporary database. It fails on any menu label, screen title,
  heading, label, placeholder, hint, intro, empty text or `t()`
  literal missing in any language, English included. Data the business
  names is exempt, as are the application data sections ending in
  "Prototypes".

## 10. The gates

`make check-manual` runs every gate and reports each failure by name.
It runs at the end of `make test`, in the pre-commit hook and in CI. No
gate has a baseline or exception list.

| Gate | Enforces |
|---|---|
| `check-docs-coverage` | every backend call and exported name, Makefile target and route is described in the Programmer's Manual |
| `check-docs-staleness` | every file path and backticked code name the manual mentions exists |
| `check-test-docs` | every test is listed in the manual, and every listed test exists |
| `check-function-inventory` | `docs/function-inventory.md` is current (`make function-inventory`) |
| `check-specs` | these two specifications name every route, posting rule, call, Makefile target and kind |
| `check-cycles` | the TypeScript import cycles are exactly those listed (none) |
| `check-schema-table-count` | only the three tables |
| `check-unused` | no unused locals in the tooling |
| `check-no-python` | no Python anywhere |
| `check-step-tests` | no Playwright specs; every page opened by `every-page-opens` |
| `check-manual-pictures` | every picture in the manuals is taken by a test |
| `check-translations` | § 9 |
| `check-hierarchy-names` | no business-defined hierarchy name appears as a literal in code |
| `check-unit-levels` | every unit test file is in exactly one level |
| `check-backend-types` | the tooling type-checks |
| `check-screens-described` | no hand-written page; menu "not implemented" marks match |
| `check-traceability` | every numbered requirement is verified by a test, and the traceability matrix is as generated |
| `check-defects` | every registered defect has a test reproducing it, and every such test an entry |
| `check-posting-rules-tested` | every posting rule is posted by some fixture |
| `check-calls-tested` | every call is made by some test, or listed in the manual as not tested yet; in `make test`, by the calls the backend logged (`CALLS_LOG`), and the list only shrinks |

`check-frontend` (`svelte-check` over the generated front end) runs in
`make test`, before `check-manual`.

## 11. Rules a change must keep

1. **The manuals are the truth.** A change updates the Programmer's
   Manual (mechanism), the User Manual (what the user sees) and these
   specifications in the same commit. The gates fail otherwise.
2. **All behaviour lives in `application/application.entities`.**
   Nothing is hand-written in the generated front ends. A new call,
   function, posting rule, screen, behaviour, style or vocabulary word
   is an entity.
3. **Only posting rules post.** Every amount goes through `post` from a
   rule, balanced per unit.
4. **Nothing is removed.** Retire, end or reverse instead. Make
   derived state readable from entries.
5. **Nothing is built in.** Classifications, rates and rules are data,
   and countries' rules are prototypes. No hierarchy name appears in
   code.
6. **Every visible text is a vocabulary word** with all seven
   translations.
7. **Every feature has tests:** a `core-api.test.ts` test of its
   figures, and a fixture exercising its screen on both the API and UI
   paths, listed in the manual. Its new posting rule must be reached.
   A new route needs a `.gitignore` entry (its generated page) and an
   `every-page-opens.csv` line.
8. **Database targets never run concurrently.** One step-runner suite
   at a time; no edits or `make generate` during a browser run.
9. **The entities file stays ASCII.**

## 12. Makefile targets

| Target | Does |
|---|---|
| `all` | install, test, and every manual |
| `install` | installs every workspace, enables the commit hook |
| `clean` | removes installs, build output and assembled manuals |
| `dev` | backend :3001 and frontend :5173 together |
| `backend`, `backend-erlang` | the Erlang backend |
| `web-frontend`, `frontend` | the SvelteKit frontend alone |
| `text-frontend` | the terminal UI, built and run |
| `tui-renderer` | builds the terminal renderer from pinned commits and patches |
| `core-erlang` | compiles the core, fetching esqlite first |
| `generator` | builds the LFE generator |
| `generate` | generates pages, API module, behaviours, CSS |
| `format-application-config` | canonical form of the entities and step screens |
| `print-screen` | prints screens' forms as written |
| `test` | unit tests, step tests on the Erlang backend, then `check-manual` |
| `test-unit`, `test-unit-gates`, `test-unit-frontend`, `test-unit-store`, `test-unit-core-erlang`, `test-unit-core`, `test-unit-calls` | the unit-test levels |
| `test-one` | backend tests whose title contains `TEST` |
| `test-steps`, `test-steps-erlang` | standalone tests and tutorials on the API path (`TEST=a,b` for some) |
| `test-steps-browser` | standalone tests in the browser |
| `test-e2e-tutorials`, `test-e2e-tutorial-docs` | the four tutorials; the tutorials as documentation |
| `reset-db`, `verify-fresh` | deletes the database; resets and tests |
| `servers-status`, `ensure-servers`, `stop-servers` | dev-server lifecycle (pid files, process groups) |
| `load-translations-api`, `load-translations-ui` | loads every translation through the step runner |
| `manual`, `programmer-manual`, `historical-manual`, `manual-terminal` | builds the manuals as PDFs |
| `tutorial-section-user-manual`, `tutorial-section-user-manual-tui`, `tutorial-section-user-manual-manufacturing-tui`, `tutorial-section-user-manual-project-builder-tui` | tutorial chapters with pictures |
| `pictures`, `manual-diagrams` | the manuals' pictures and diagrams |
| `screens-inventory`, `function-inventory`, `source-reference`, `traceability` | generated references |
| `check-manual` and each gate: `check-docs-coverage`, `check-docs-staleness`, `check-test-docs`, `check-function-inventory`, `check-cycles`, `check-schema-table-count`, `check-unused`, `check-no-python`, `check-step-tests`, `check-manual-pictures`, `check-translations`, `check-hierarchy-names`, `check-unit-levels`, `check-backend-types`, `check-screens-described`, `check-posting-rules-tested`, `check-calls-tested`, `check-specs`, `check-defects`, `check-traceability` | § 10 |
| `check-frontend`, `check-node-refs`, `knip` | further checks and reports |
| `release`, `checkpoint`, `untrack` | packaging and git housekeeping |
| `call-graph`, `svelte-call-trace`, `find-symbols`, `find-uses`, `search`, `explain-function`, `rename-identifiers`, `comment-out-functions`, `measure-comments`, `show-comments`, `strip-comments`, `analyze-classification`, `analyze-vocabulary` | analysis and refactoring aids |

## Appendix A. The calls

Every call the backend serves, its positional parameters, and whether
it replies with one row or a table. What each does is the Functional
Specification's subject; its mechanism is the Programmer's Manual's
*Core Middleware* chapter.

| Call | Parameters, in order | Reply |
|---|---|---|
| `acceptProjectProposalSimple` | `reference`, `projectName`, `targetCompletionDate` | row |
| `acceptQuotation` | `reference` | row |
| `accrueAmount` | `businessName`, `ledger`, `name`, `account`, `amountMinor`, `date`, `reverseOn` | row |
| `accrueLoanInterest` | `businessName`, `ledger`, `accrueTo` | table |
| `acquireFixedAsset` | `businessName`, `ledger`, `name`, `assetClass`, `costMinor`, `inService`, `residualMinor`, `taxCode`, `provider`, `reference` | row |
| `addBankAccount` | `businessName`, `bankName`, `currency`, `routingDetail`, `accountNumber` | row |
| `addBankAccountSimple` | `businessName`, `bankName`, `currency`, `expected` | row |
| `addBusinessCurrency` | `businessName`, `currency` | row |
| `addBusinessCurrencySimple` | `businessName`, `currency` | row |
| `addCheck` | `business`, `checklist`, `question`, `kind`, `lower`, `upper`, `unit` | row |
| `addContactDetailType` | `businessName`, `listName`, `typeName`, `headerAccount` | row |
| `addCreditCard` | `business`, `card`, `limitMinor` | row |
| `addInstrument` | `business`, `instrument`, `intervalDays` | ok |
| `addItemGroupValueViaStructurePopup` | `businessName`, `hierarchyName`, `valueName` | row |
| `addItemSourceSimple` | `itemName`, `providerName`, `priceMinor`, `preferred` | row |
| `addLandedCost` | `businessName`, `ledger`, `invoiceReference`, `payee`, `amountMinor`, `taxCode`, `basis`, `date`, `reference` | row |
| `addLocationGroupValueViaStructurePopup` | `businessName`, `hierarchyName`, `valueName` | row |
| `addLocationRule` | `businessName`, `use`, `hierarchyName`, `fromValue`, `toValue`, `sameValue` | row |
| `addOrUpdateItemSource` | `itemName`, `manufacturerName`, `vendorName`, `vendorSku`, `vendorUpc`, `priceMinor`, `currency`, `packageQuantity`, `isPreferred`, `preferenceNotes`, `leadTimeDays` | row |
| `addPettyCash` | `business`, `ledger`, `floatName`, `floatMinor`, `bank`, `date` | row |
| `addPrototypeLineSimple` | `prototypeName`, `businessName`, `kind`, `resourceOrItemName`, `quantity`, `unit`, `priceMinor`, `durationHours`, `scheduledStart` | row |
| `addQuotationLine` | `reference`, `kind`, `resourceOrItemName`, `quantity`, `unit`, `priceMinor`, `durationHours`, `scheduledStart` | row |
| `addTaxRateSimple` | `businessName`, `taxName`, `percent`, `jurisdiction` | row |
| `allocatePaymentToInvoice` | `invoiceId`, `paymentReference`, `allocatedMinor`, `allocationDate`, `paymentAccount` | row |
| `allowedLocations` | `businessName`, `use`, `fromLocation` | table |
| `applyDepreciationPrototype` | `businessName`, `prototypeName` | row |
| `applyFbtPrototype` | `businessName`, `prototypeName` | row |
| `applyIncomeTaxPrototype` | `businessName`, `prototypeName` | row |
| `applyPayrollPrototype` | `businessName`, `prototypeName` | row |
| `applyTaxPrototype` | `businessName`, `prototypeName` | row |
| `approvePayableSimple` | `businessName`, `ledger`, `expenseAccount`, `reference` | row |
| `approveStagedEntrySimple` | `businessName`, `ledger`, `reference` | row |
| `assembleFromBom` | `businessName`, `ledger`, `reference`, `assembly`, `quantity`, `fromLocation`, `toLocation`, `transdate` | row |
| `assembleFromBomSimple` | `businessName`, `ledger`, `assembly`, `quantity`, `fromLocation`, `toLocation`, `reference` | row |
| `attachDocument` | `business`, `ledger`, `reference`, `fileName`, `mediaType`, `contentBase64` | row |
| `authenticateCustomer` | `name`, `password` | row |
| `bindAddressLine` | `businessName`, `line`, `hierarchyName` | row |
| `bookTimeToJob` | `businessName`, `ledger`, `job`, `reference`, `employee`, `hours`, `date` | row |
| `bookTimeToJobSimple` | `businessName`, `job`, `reference`, `employee`, `hours` | row |
| `borrowLoan` | `businessName`, `ledger`, `name`, `lender`, `principalMinor`, `rate`, `startDate`, `termMonths`, `frequency`, `method`, `feeMinor`, `paidInto`, `paidFrom` | row |
| `buildBankCurrencyStructure` | `businessName`, `headerName`, `leafKind`, `selections`, `homeCurrency` | row |
| `buildBankCurrencyStructureSimple` | `businessName`, `bankAccountName`, `currency`, `confirmCombination` | row |
| `buyCurrency` | `businessName`, `ledger`, `currency`, `quantityMinor`, `totalMinor`, `transdate` | row |
| `buyCurrencySimple` | `businessName`, `ledger`, `currency`, `quantityMinor`, `totalMinor`, `transdate` | row |
| `calibrateInstrument` | `business`, `instrument`, `date`, `result`, `certificate`, `by` | row |
| `cashPurchaseSimple` | `businessName`, `locationName`, `itemName`, `quantity`, `unitCostMinor`, `ledger` | row |
| `cashPurchaseTaxedSimple` | `businessName`, `locationName`, `itemName`, `quantity`, `unitCostMinor`, `taxCode`, `transdate` | row |
| `cashSaleSimple` | `businessName`, `locationName`, `itemName`, `quantity`, `unitPriceMinor`, `ledger` | row |
| `cashSaleTaxedSimple` | `businessName`, `locationName`, `itemName`, `quantity`, `unitPriceMinor`, `taxCode`, `transdate` | row |
| `changeOwnPassword` | `currentPassword`, `newPassword` | row |
| `changeUserPassword` | `userId`, `password` | row |
| `clockInToProject` | `employeeName`, `projectExpenseAccount`, `businessName`, `ledger` | row |
| `clockInToProjectSimple` | `employeeName`, `projectExpenseAccount`, `businessName`, `ledger` | row |
| `clockOutOfProject` | `employeeName`, `businessName`, `ledger` | row |
| `clockOutOfProjectSimple` | `employeeName`, `businessName`, `ledger` | row |
| `clockPlantInSimple` | `plantName`, `projectExpenseAccount`, `businessName`, `ledger` | row |
| `clockPlantOutSimple` | `plantName`, `businessName`, `ledger` | row |
| `closeAccount` | `businessName`, `ledger`, `name` | row |
| `closeBooks` | `businessName`, `ledger`, `asOfDate`, `retainedEarningsAccount`, `hierarchyPath` | row |
| `closeBooksSimple` | `businessName`, `ledger`, `asOfDate`, `retainedEarningsAccount` | row |
| `closeJob` | `businessName`, `ledger`, `job`, `date` | row |
| `closeJobSimple` | `businessName`, `job` | row |
| `closePeriod` | `businessName`, `ledger`, `throughDate` | row |
| `closeReconciliation` | `businessName`, `ledger`, `account`, `statementDate`, `statementBalanceMinor` | row |
| `closeReconciliationSimple` | `businessName`, `ledger`, `account`, `statementDate`, `statementBalance`, `unpresented` | row |
| `completeCashPurchase` | `businessName`, `ledger`, `locationName`, `vendorName`, `taxAccount`, `paymentMethod`, `transdate` | row |
| `completePosSale` | `businessName`, `ledger`, `locationName`, `customerName`, `revenueAccount`, `taxAccount`, `paymentMethod`, `cashTenderedMinor`, `transdate`, `terminalName`, `paidIn` | row |
| `completeStockTake` | `id`, `businessName`, `ledger`, `varianceExpenseAccount`, `inventoryAccount`, `unitCosts` | row |
| `completeYearEndStockTake` | `asOfDate`, `businessName`, `ledger` | row |
| `confirmPickedLine` | `invoiceLineId` | row |
| `confirmRestockPickedLine` | `runReference`, `item`, `businessName`, `ledger` | row |
| `confirmStockCount` | `itemName`, `locationName`, `counted`, `asOfDate`, `businessName`, `ledger` | row |
| `convertStorageSpace` | `businessName`, `ledger`, `itemName`, `definitionDimensions`, `fromValues`, `toValues`, `quantity`, `reference` | row |
| `Create Business` | `businessName`, `financialYearLabel`, `businessType`, `secondaryCurrencies`, `partnerNames`, `financialYearStart`, `reportingFrequency`, `homeCurrency` | row |
| `createAndConfigureLocation` | `businessName`, `locationName` | row |
| `consumeFromLots` | `businessName`, `ledger`, `reference`, `itemName`, `locationName`, `quantity`, `transdate` | table |
| `createBusiness` | `businessName`, `financialYearLabel`, `businessType`, `homeCurrency`, `secondaryCurrencies` | row |
| `createChecklist` | `business`, `checklist`, `stage`, `item`, `supplier`, `location` | ok |
| `createContact` | `name`, `contactType` | row |
| `createCustomer` | `name` | row |
| `createCustomerSimple` | `businessName`, `customerName`, `parent` | row |
| `createEmployeeAt` | `businessName`, `employeeName`, `locationName` | row |
| `createEmployeeContact` | `name`, `placeOfEmployment` | row |
| `createEntity` | `name`, `parent`, `parentId`, `relation`, `accountnumber` | row |
| `createEntitySimple` | `entityName`, `parent` | row |
| `createHierarchy` | `businessName`, `hierarchyName`, `of` | row |
| `createHierarchyFromPrototype` | `businessName`, `prototypeName`, `hierarchyName` | row |
| `createHierarchyFromPrototypeSimple` | `businessName`, `prototypeName`, `hierarchyName` | row |
| `createHierarchySimple` | `businessName`, `hierarchyName`, `of` | row |
| `createHierarchyValue` | `businessName`, `hierarchyName`, `valueName`, `parentValueName` | row |
| `createHierarchyValueSimple` | `businessName`, `hierarchyName`, `valueName` | row |
| `createHierarchyValueWithin` | `businessName`, `hierarchyName`, `valueName`, `entityName` | row |
| `createInvoice` | `invoiceType`, `businessName`, `ledger`, `reference`, `counterpartyName`, `invoiceDate`, `description`, `taxCode` | row |
| `createItem` | `businessName`, `name`, `storable` | row |
| `createItemGroupValue` | `businessName`, `hierarchyName`, `valueName` | row |
| `createItemInGroup` | `businessName`, `itemName`, `hierarchyName`, `valueName` | row |
| `createJob` | `businessName`, `job`, `customer` | row |
| `createLedger` | `businessName`, `ledger` | row |
| `createLedgerSimple` | `businessName`, `ledger` | row |
| `createLocation` | `name`, `businessName`, `isBillingAddress`, `timezone` | row |
| `createManufacturer` | `name` | row |
| `createPlantItemSimple` | `plantName`, `businessName`, `hourlyRateMinor`, `ownedOrHired`, `hireVendor` | row |
| `createPosTerminal` | `locationName`, `terminalName`, `currency`, `businessName` | row |
| `createPosTerminalSimple` | `businessName`, `locationName`, `terminalName`, `currency` | row |
| `createPriceList` | `business`, `priceList` | row |
| `createProfitCenter` | `businessName`, `profitCenterName` | row |
| `createPrototypeSimple` | `prototypeName`, `businessName` | row |
| `createProvider` | `name` | row |
| `createProviderSimple` | `businessName`, `providerName`, `parent` | row |
| `createPurchaseInvoiceSimple` | `businessName`, `providerName`, `reference`, `amountMinor` | row |
| `createPurchaseOrderInCartons` | `businessName`, `providerName`, `itemName`, `cartons`, `pricePerCartonMinor`, `reference`, `ledger` | row |
| `createQuotation` | `reference`, `businessName`, `ledger`, `customer`, `item`, `quantity`, `priceMinor`, `location`, `transdate`, `description`, `expiryDate` | row |
| `createRecurringJournal` | `businessName`, `ledger`, `reference`, `startDate`, `recurrence`, `description`, `occurrences` | row |
| `createRecurringJournalSimple` | `businessName`, `ledger`, `reference`, `startDate`, `recurrence`, `debitAccount`, `creditAccount`, `amountMinor`, `occurrences` | row |
| `createRfq` | `reference`, `businessName`, `ledger`, `vendor`, `item`, `quantity`, `priceMinor`, `location`, `transdate`, `description`, `expiryDate` | row |
| `createSalesInvoiceSimple` | `businessName`, `customerName`, `reference`, `amountMinor`, `source` | row |
| `createStockTake` | `locationName`, `takeDate`, `businessName` | row |
| `createTaxedSalesInvoiceSimple` | `businessName`, `customerName`, `reference`, `amountMinor`, `taxCode` | row |
| `createUncategorizedItem` | `businessName`, `itemName` | row |
| `createUser` | `username`, `password`, `roles` | row |
| `createUserSimple` | `username`, `password`, `roles` | row |
| `currencyShortfall` | `businessName`, `ledger`, `counterparty`, `amountMinor` | row |
| `decideExpenseClaim` | `business`, `ledger`, `claim`, `decision`, `reason` | row |
| `defineProductShape` | `businessName`, `dimensions` | row |
| `deleteBomComponent` | `itemName`, `componentItem` | row |
| `deleteEmployeeManager` | `employeeName` | row |
| `deleteHierarchy` | `businessName`, `hierarchyName` | row |
| `deleteHierarchyTag` | `entityName`, `hierarchyName` | row |
| `deleteHierarchyValue` | `businessName`, `hierarchyName`, `valueName` | row |
| `deleteItem` | `businessName`, `name` | row |
| `deleteItemSource` | `id` | row |
| `deleteLocation` | `name`, `businessName` | row |
| `deleteTypedAddress` | `name`, `addressType` | row |
| `deleteTypedContactPerson` | `name`, `contactType` | row |
| `deleteTypedPhone` | `name`, `phoneType` | row |
| `deleteMenuOverride` | `menuItemKey`, `scope` | row |
| `deleteVocabularyPreference` | `conceptName`, `scope`, `scopeId` | row |
| `deleteVocabularyWord` | `word` | row |
| `discardDraftInvoice` | `invoiceId` | row |
| `discardStagedEntry` | `reference`, `businessName`, `ledger` | row |
| `dispatchOrder` | `businessName`, `ledger`, `reference`, `order`, `customer`, `item`, `location`, `quantity`, `priceMinor`, `taxMinor`, `transdate` | row |
| `dispatchOrderFromPickingList` | `invoiceId`, `locationName`, `revenueAccount`, `taxAccount` | row |
| `dispatchRestockRun` | `runReference`, `businessName`, `ledger`, `warehouseName`, `retailOutletName`, `transdate` | row |
| `dispatchSalesOrderSimple` | `businessName`, `customerName`, `salesOrder`, `dispatch`, `quantity`, `priceMinor`, `taxMinor` | row |
| `dispatchStockQuantitySimple` | `reference`, `businessName`, `ledger`, `itemName`, `locationName`, `quantity` | row |
| `disposeFixedAsset` | `businessName`, `ledger`, `name`, `disposalDate`, `proceedsMinor`, `customer`, `taxCode`, `reference` | row |
| `disposeNonconformance` | `business`, `ledger`, `nonconformance`, `disposition`, `quantity`, `date`, `supplier`, `note` | row |
| `ensureItemInventoryAccountSimple` | `businessName`, `itemName` | row |
| `ensureSkillSimple` | `skillName` | row |
| `exists` | `kind`, `thingName`, `businessName`, `ledger` | row |
| `exportBankFile` | `business`, `ledger`, `bank`, `date`, `description`, `balanced` | row |
| `exportInvoiceAsEInvoice` | `id` | row |
| `exportInvoicePdf` | `invoiceReference`, `customerName`, `date`, `businessName`, `ledger`, `lineReferences` | row |
| `findByBarcode` | `businessName`, `barcode` | row |
| `finishInspection` | `business`, `ledger`, `inspection` | row |
| `generatePurchaseOrders` | `businessName`, `ledger`, `date` | table |
| `generatePurchaseOrdersSimple` | `businessName`, `ledger`, `orderDate`, `expected` | row |
| `generateSalesInvoices` | `businessName`, `ledger`, `date` | table |
| `generateSalesInvoicesSimple` | `businessName`, `ledger`, `invoiceDate`, `expected` | row |
| `getAccountBalance` | `businessName`, `ledger`, `account`, `asOfDate` | row |
| `getAccounts` | `businessName`, `ledger` | table |
| `getActiveLedger` | `businessName` | row |
| `getAgedInvoices` | `businessName`, `ledger`, `invoiceType`, `asOfDate` | table |
| `getAgedSummary` | `businessName`, `ledger`, `invoiceType`, `asOfDate` | table |
| `getAttachment` | `business`, `ledger`, `reference`, `attachment` | row |
| `getAxisValues` | `businessName`, `ledger` | row |
| `getBalanceSheet` | `businessName`, `ledger`, `asOfDate`, `currency` | row |
| `getBankAccounts` | `businessName`, `ledger` | table |
| `getBatchRecord` | `business`, `item`, `lot` | table |
| `getBelowReorderStock` | none | table |
| `getBomComponents` | `itemName` | row |
| `getBusinessConfigurationReport` | `businessName` | row |
| `getBusinesses` | none | table |
| `getBusinessTypeAccounts` | `businessType` | table |
| `getBusinessTypes` | none | table |
| `getCashFlowForecast` | `businessName`, `ledger`, `asOfDate`, `horizonDays` | row |
| `getCashFlowStatement` | `businessName`, `ledger`, `fromDate`, `toDate` | table |
| `getCashPosition` | `businessName`, `ledger` | table |
| `getChecklist` | `business`, `checklist` | table |
| `getConceptsWithAlternates` | none | table |
| `getContact` | `name` | row |
| `getCounterpartyHistory` | `businessName`, `ledger`, `counterparty` | table |
| `getCreditStatus` | `contactName` | row |
| `getCube` | `businessName`, `ledger`, `rowAxis`, `colAxis`, `fromDate`, `toDate`, `currency`, `measure1`, `measure2`, `measure3`, `measure4`, `measure5`, `measure6`, `measure7`, `measure8`, `measure9`, `measure10`, `measure11`, `measure12` | row |
| `getCustomerStatement` | `businessName`, `ledger`, `customer`, `asOfDate` | row |
| `getDefaultLanguage` (no session) | none | row |
| `getDepreciationSchedule` | `businessName`, `ledger`, `name` | table |
| `getDoubtfulDebts` | `businessName`, `ledger`, `asOfDate` | table |
| `getEmployeeSchedule` | `employeeName` | table |
| `getEntityHistory` | `id` | table |
| `getEntityTree` | `businessName` | table |
| `getEntry` | `reference`, `businessName`, `ledger` | row |
| `getExpiringStock` | `asOfDate`, `withinDays` | table |
| `getFbtReturn` | `businessName`, `ledger`, `yearEnd` | table |
| `getGroup` | `businessName`, `thingName`, `hierarchyName` | row |
| `getHealth` (no session) | none | row |
| `getHierarchy` | `businessName` | row |
| `getHierarchyAssignments` | `hierarchyName` | row |
| `getHierarchyLinksPointingAt` | `entityId` | table |
| `getHierarchyTag` | `entityName`, `hierarchyName` | row |
| `getHierarchyTree` | `businessName`, `hierarchyName` | table |
| `getIncomeTax` | `businessName`, `ledger`, `yearEnd` | table |
| `getInspection` | `business`, `inspection` | table |
| `getInventoryListing` | `businessName`, `ledger` | row |
| `getInventoryListingByLocation` | `businessName`, `hierarchyName` | row |
| `getInvoiceById` | `invoiceId` | row |
| `getInvoiceOutstanding` | `invoiceId` | row |
| `getItem` | `name` | row |
| `getItemLocation` | `itemName`, `locationName` | row |
| `getItemSource` | `businessName`, `itemName`, `providerName` | row |
| `getJobCards` | `businessName`, `job` | table |
| `getJournalEntry` | `businessName`, `ledger`, `journalId`, `occurrenceDate` | row |
| `getLanguageDirection` (no session) | `language` | row |
| `getLanguages` (no session) | none | table |
| `getLedgerDateRange` | `businessName`, `ledger` | row |
| `getLedgers` | `businessName` | table |
| `getLoanSchedule` | `businessName`, `ledger`, `name` | table |
| `getLocalizedText` (no session) | `language`, `businessName` | row |
| `getLocationByName` | `name` | row |
| `getLocationCurrencies` | `locationName` | row |
| `getLocationOpenHours` | `locationName` | table |
| `getMe` | none | row |
| `getMenuItems` | | table |
| `getMenuTree` (no session) | `businessName` | row |
| `getMilestones` | `projectName` | table |
| `getNominatedBankAccounts` | `businessName` | table |
| `getOpenPlantClock` | `plantName` | row |
| `getOpenProjectClock` | `employeeName` | row |
| `getOrderStatus` | `reference` | row |
| `getOrganizationChart` | `businessName` | row |
| `getOrgChartStructure` | `businessName` | row |
| `getPayPeriods` | `businessName` | row |
| `getPeriodStatus` | `businessName`, `ledger` | row |
| `getPlantItem` | `plantName` | row |
| `getPosTerminals` | `locationName` | table |
| `getPickingList` | `invoiceId`, `locationName` | table |
| `getPrice` | `business`, `item`, `customer`, `quantity`, `date` | row |
| `getPriceListPrices` | `business`, `priceList` | table |
| `getPriceLists` | `business` | table |
| `getProductShapes` | `businessName` | row |
| `getProfitAndLoss` | `businessName`, `ledger`, `fromDate`, `toDate`, `group`, `hierarchyPath`, `hierarchyName` | row |
| `getGrossProfit` | `businessName`, `ledger`, `axis`, `fromDate`, `toDate`, `withinAxis`, `within` | table |
| `getProfitAndLossByAxis` | `businessName`, `ledger`, `outerAxis`, `innerAxis`, `fromDate`, `toDate`, `outerFilter`, `innerFilter`, `currency` | row |
| `getProfitAndLossComparison` | `businessName`, `ledgerA`, `ledgerB` | row |
| `getProfitCenters` | `businessName` | table |
| `getProject` | `projectName` | row |
| `getProjectCostReport` | `projectName` | table |
| `getPrototypeLines` | `prototypeName`, `businessName` | table |
| `getRecipeLines` | `ownerName`, `businessName`, `ledger` | row |
| `getQuotationLines` | `reference` | table |
| `getReconcilableAccounts` | `businessName` | table |
| `getReconciliation` | `businessName`, `ledger`, `account`, `statementDate`, `statementBalance` | row |
| `getRecordingStatus` | none | row |
| `getReminderCandidates` | `businessName`, `ledger`, `asOfDate` | table |
| `getReportCurrencies` | `businessName`, `ledger` | table |
| `getReportingPeriods` | `businessName`, `asOfDate` | table |
| `getResourceBookings` | `resourceName`, `businessName`, `excludeProject` | table |
| `getRestockPickingList` | `runReference`, `warehouseName` | row |
| `getRoles` | none | table |
| `getSalesReport` | `businessName`, `ledger`, `fromDate`, `toDate`, `itemHierarchy` | row |
| `getScheduleAtLocation` | `businessName`, `locationName` | table |
| `getSkills` | `contactName` | table |
| `getStagedLines` | `reference`, `businessName`, `ledger` | table |
| `getStockMovementReport` | `businessName`, `ledger`, `fromDate`, `toDate` | row |
| `getStockOutRiskReport` | `windowDays` | table |
| `getStockTake` | `id` | row |
| `getStockTakeSheet` | `asOfDate`, `businessName`, `ledger` | row |
| `getStorageSpaceReport` | none | row |
| `getTaxDepreciation` | `businessName`, `ledger`, `name`, `yearStart` | table |
| `getTaxPool` | `businessName`, `ledger`, `pool`, `yearStart` | table |
| `getTaxReturn` | `businessName`, `ledger`, `jurisdiction`, `fromDate`, `toDate` | table |
| `getTerminalDrawers` | `terminalName` | table |
| `getTranslation` | `concept`, `language` | row |
| `getTrialBalance` | `businessName`, `ledger`, `asOfDate` | row |
| `getTrialBalanceByCurrency` | `businessName`, `ledger`, `asOfDate` | row |
| `getTrialBalanceComparison` | `businessName`, `ledgerA`, `ledgerB` | row |
| `getTypedAddresses` | `name` | table |
| `getTypedContactPersons` | `name` | table |
| `getTypedPhones` | `name` | table |
| `getUserRoleMatrix` | `businessName` | row |
| `getUserRoles` | `username` | row |
| `getUsers` | none | table |
| `getVocabularyWords` | none | row |
| `holdStock` | `business`, `ledger`, `item`, `location`, `lot`, `quantity`, `date`, `reason` | row |
| `importEInvoice` | `xml`, `businessName`, `ledger`, `vendorName`, `poReference` | row |
| `importStatement` | `businessName`, `account`, `statement` | row |
| `instantiateProjectProposalSimple` | `prototypeName`, `reference`, `client`, `businessName`, `ledger`, `headerItem`, `transdate`, `targetCompletionDate` | row |
| `instrumentImpact` | `business`, `instrument` | table |
| `issueToJob` | `businessName`, `ledger`, `job`, `reference`, `item`, `location`, `quantity`, `date` | row |
| `issueToJobSimple` | `businessName`, `job`, `reference`, `itemName`, `location`, `quantity` | row |
| `listAccruals` | `businessName`, `ledger` | table |
| `listAddressBindings` | `businessName` | table |
| `listAddressTypes` | none | table |
| `listAssemblyItems` | none | table |
| `listAssetClasses` | `businessName` | table |
| `listAttachments` | `business`, `ledger`, `reference` | table |
| `listBenefitCategories` | `businessName` | table |
| `listBusinessCurrencies` | `businessName` | table |
| `listCatalog` | `businessName`, `hierarchy` | table |
| `listChecklists` | `business` | table |
| `listContactPersonTypes` | none | table |
| `listContacts` | `businessName`, `contactType` | table |
| `listContactTypes` | none | table |
| `listCreditNotes` | `businessName`, `ledger`, `invoiceType` | row |
| `listDatedExchangeRates` | `business` | table |
| `listDepreciationPrototypes` | none | table |
| `listDoubtfulDebtRules` | `businessName` | table |
| `listDraftInvoices` | `businessName`, `ledger`, `invoiceType` | row |
| `listExpenseClaims` | `business`, `ledger` | table |
| `listFbtPrototypes` | none | table |
| `listFixedAssets` | `businessName`, `ledger` | table |
| `listFringeBenefits` | `businessName`, `ledger`, `yearEnd` | table |
| `listHierarchyPrototypes` | `businessName` | table |
| `listIncomeTaxPrototypes` | none | table |
| `listInspections` | `business` | table |
| `listInstruments` | `business`, `asOf` | table |
| `listInvoices` | `businessName`, `ledger`, `invoiceType`, `source`, `limit`, `offset` | row |
| `listItems` | `businessName`, `limit`, `offset` | row |
| `listItemSources` | `itemName` | table |
| `listJobs` | `businessName` | table |
| `listJournalEntries` | `businessName`, `ledger`, `limit`, `offset` | row |
| `listLandedCosts` | `businessName`, `ledger` | table |
| `listLiveProjects` | `businessName` | table |
| `listLoans` | `businessName`, `ledger` | table |
| `listLocationRules` | `businessName` | table |
| `listLocations` | `businessName` | table |
| `listNonconformances` | `business` | table |
| `listPayItems` | `businessName` | table |
| `listPayrollPrototypes` | none | table |
| `listPendingCustomers` | none | table |
| `listPhoneTypes` | none | table |
| `listPlant` | `businessName` | table |
| `listPrepayments` | `businessName`, `ledger` | table |
| `listProfitShares` | `businessName` | table |
| `listPrototypes` | `businessName` | table |
| `listQuotations` | `businessName`, `ledger`, `direction` | table |
| `listRecurringJournals` | `businessName`, `ledger` | table |
| `listShipments` | `businessName`, `ledger` | table |
| `listSkills` | `businessName` | table |
| `listSpendingAccounts` | `business`, `ledger` | table |
| `listStagedEntries` | `businessName`, `ledger` | table |
| `listStagedPayments` | `businessName`, `ledger` | table |
| `listTaxCodes` | `businessName` | table |
| `listTaxJurisdictions` | `businessName` | table |
| `listTaxPrototypes` | none | table |
| `listTaxRates` | `businessName` | table |
| `listUnshippedDispatches` | `businessName`, `ledger` | table |
| `lodgeFbtReturn` | `businessName`, `ledger`, `yearEnd` | row |
| `login` (no session) | `username`, `password` | row |
| `logout` | none | row |
| `lookupByUpc` | `upc` | row |
| `markDelivered` | `businessName`, `dispatch`, `date` | row |
| `markDeliveredSimple` | `businessName`, `dispatch` | row |
| `markQuotationSent` | `reference` | row |
| `nominateBankAccount` | `businessName`, `bankAccountName`, `routingDetail`, `accountNumber` | row |
| `nominateBankAccountSimple` | `businessName`, `bankAccountName`, `routingDetail`, `accountNumber` | row |
| `nominateLocationCurrency` | `locationName`, `currencyCode` | row |
| `openAccount` | `businessName`, `ledger`, `name`, `parent` | row |
| `openContainer` | `businessName`, `locationName`, `itemName`, `containerValue`, `cartonsOpened`, `unitValue`, `unitsProduced`, `ledger`, `hierarchyName` | row |
| `openJobSimple` | `businessName`, `jobName`, `customer` | row |
| `openStorageContainer` | `businessName`, `ledger`, `locationName`, `itemName`, `definitionDimensions`, `containerValues`, `cartonsOpened`, `unitValues`, `unitsProduced`, `reference` | row |
| `payCreditCard` | `business`, `ledger`, `card`, `bank`, `amountMinor`, `date` | row |
| `payEmployeeWages` | `businessName`, `ledger`, `employeeName`, `hours`, `wagesExpenseAccount`, `paymentMethod`, `transdate` | row |
| `placePurchaseOrder` | `businessName`, `ledger`, `reference`, `provider`, `item`, `quantity`, `priceMinor`, `location`, `transdate`, `description` | row |
| `placeSalesOrder` | `businessName`, `ledger`, `reference`, `customer`, `item`, `quantity`, `priceMinor`, `location`, `transdate`, `description` | row |
| `placeShopOrder` | `business`, `customer`, `password`, `fulfilment`, `pickupLocation`, `deliveryAddress`, `shippingMethod` | row |
| `posSaleAtTerminalSimple` | `businessName`, `locationName`, `terminalName`, `itemName`, `quantity`, `unitPriceMinor`, `transdate` | row |
| `posSaleInLedgerSimple` | `businessName`, `locationName`, `ledger`, `itemName`, `quantity`, `unitPriceMinor` | row |
| `posSalePaidInSimple` | `businessName`, `locationName`, `terminalName`, `paidIn`, `itemName`, `quantity`, `unitPriceMinor`, `transdate` | row |
| `posSaleSimple` | `businessName`, `locationName`, `itemName`, `quantity`, `unitPriceMinor`, `ledger` | row |
| `postAllDue` | none | ok: what has fallen due posted in every business, by the system; the server makes it daily |
| `postAPPayment` | `reference`, `businessName`, `ledger` | row |
| `postARReceipt` | `reference`, `businessName`, `ledger` | row |
| `postBankItems` | `businessName`, `ledger`, `account`, `statementDate` | row |
| `postInvoiceById` | `invoiceId`, `revenueOrExpenseAccount`, `taxAccount`, `restockInventory` | row |
| `postJournalEntry` | `reference`, `businessName`, `ledger`, `approvedFxCostMinor` | row |
| `postJournalEntrySimple` | `reference`, `businessName`, `ledger` | row |
| `postOnAccountInvoice` | `invoiceType`, `businessName`, `ledger`, `reference`, `counterpartyName`, `invoiceDate`, `description`, `locationName`, `revenueOrExpenseAccount`, `taxAccount` | row |
| `postOnAccountInvoiceSimple` | `invoiceType`, `businessName`, `ledger`, `reference`, `counterpartyName`, `invoiceDate`, `description`, `amountMinor`, `taxMinor` | row |
| `postSalesInvoiceSimple` | `businessName`, `reference` | row |
| `prepayExpense` | `businessName`, `ledger`, `name`, `payee`, `amountMinor`, `taxCode`, `startDate`, `months`, `expenseAccount`, `reference` | row |
| `previewAssembly` | `businessName`, `ledger`, `assembly`, `quantity`, `fromLocation` | table: each material, its quantity and its cost where it is held (D-10) |
| `previewCloseBooks` | `businessName`, `ledger`, `asOfDate`, `retainedEarningsAccount`, `hierarchyPath` | row |
| `previewReconciliation` | `businessName`, `ledger`, `account`, `statementDate`, `statementBalanceMinor` | row |
| `previewTranslation` | `businessName`, `ledger`, `asOfDate` | row |
| `proposeAllocation` | `businessName`, `ledger`, `invoiceType`, `counterparty`, `amountMinor` | table |
| `proposePurchaseOrders` | `businessName` | table |
| `proposeSalesInvoices` | `businessName`, `ledger` | table |
| `provideDoubtfulDebts` | `businessName`, `ledger`, `asOfDate` | row |
| `provideIncomeTax` | `businessName`, `ledger`, `yearEnd` | row |
| `purchaseGoodsOnAccountSimple` | `businessName`, `ledger`, `reference`, `providerName`, `invoiceDate`, `locationName`, `itemName`, `quantity`, `unitCostMinor` | row |
| `qualityReview` | `business`, `from`, `to` | table |
| `receiveFromCustomerSimple` | `businessName`, `customerName`, `reference`, `amountMinor` | row |
| `receiveIntoStorageStock` | `locationName`, `businessName`, `ledger`, `reference`, `itemName`, `quantity`, `transdate`, `combinationValues`, `combinationShape` | row |
| `receiveItems` | `locationName`, `businessName`, `ledger`, `reference`, `itemName`, `quantity`, `transdate`, `combinationValues`, `combinationShape` | row |
| `receiveLot` | `businessName`, `ledger`, `reference`, `itemName`, `locationName`, `lotHierarchy`, `lotNumber`, `receivedDate`, `expirationDate`, `quantity` | row |
| `receiveOrder` | `businessName`, `ledger`, `reference`, `order`, `provider`, `item`, `location`, `quantity`, `valueMinor`, `taxMinor`, `transdate` | row |
| `receiveStockQuantitySimple` | `reference`, `businessName`, `ledger`, `itemName`, `locationName`, `quantity` | row |
| `receiveStockWithCombination` | `businessName`, `itemName`, `locationName`, `quantity`, `hierarchyName`, `storageValue`, `ledger` | row |
| `reconcileBankAccountSimple` | `businessName`, `ledger`, `account`, `statementDate`, `statementBalance`, `statement` | row |
| `recordFringeBenefit` | `businessName`, `ledger`, `description`, `employee`, `category`, `fromDate`, `toDate`, `costMinor`, `baseValueMinor`, `businessUse`, `contributionMinor`, `otherwiseDeductible` | row |
| `recordInspectionResult` | `business`, `inspection`, `check`, `answer` | row |
| `recordSettlement` | `invoiceType`, `businessName`, `ledger`, `counterparty`, `reference`, `amountMinor`, `transdate`, `description`, `approvedFxCostMinor` | row |
| `recordShipment` | `businessName`, `ledger`, `dispatch`, `carrier`, `tracking`, `shipped`, `freightMinor` | row |
| `recordStockTakeCount` | `id`, `itemName`, `countedQuantity` | row |
| `recoverDebt` | `businessName`, `ledger`, `reference`, `recoveryDate`, `amountMinor`, `paidInto` | row |
| `registerBankAccount` | `accountName`, `businessName`, `scopeName`, `overdraftLimitMinor` | row |
| `registerCustomer` (no session) | `name`, `email`, `phone`, `address_line1`, `address_line2`, `city`, `region`, `postal_code`, `country`, `preferred_language`, `password`, `card_label` | row |
| `reimburseEmployee` | `business`, `ledger`, `employee`, `bank`, `date` | row |
| `rejectQuotation` | `reference` | row |
| `removeLocationRule` | `businessName`, `ruleName` | row |
| `removePayItem` | `businessName`, `name` | row |
| `removeTaxRate` | `businessName`, `taxName` | row |
| `removeStagedLine` | `reference`, `businessName`, `ledger`, `account` | row |
| `reorderEntities` | `ids`, `direction` | row |
| `renameAccount` | `businessName`, `ledger`, `oldName`, `newName` | row |
| `renameEntity` | `id`, `name` | row |
| `renameEntitySimple` | `businessName`, `oldName`, `newName`, `parentName` | row |
| `reopenPeriod` | `businessName`, `ledger` | row |
| `repayLoan` | `businessName`, `ledger`, `name`, `repaymentDate`, `amountMinor`, `paidFrom` | row |
| `resetReminder` | `counterparty` | row |
| `resolveRolloverLines` | `businessName`, `oldLedger`, `newLedger`, `asOfDate` | row |
| `retireContactDetailType` | `businessName`, `listName`, `typeName` | row |
| `reverseEntrySimple` | `businessName`, `ledger`, `reference`, `reversalDate` | row |
| `reverseJournalEntry` | `businessName`, `ledger`, `journalId`, `occurrenceDate`, `reversalDate` | row |
| `revokeEntity` | `id` | row |
| `rolloverToNewPeriod` | `businessName`, `oldLedger`, `newLedger`, `asOfDate` | row |
| `rolloverToNewPeriodSimple` | `businessName`, `oldLedger`, `newLedger`, `asOfDate` | row |
| `saveBusinessTypeAnswers` | `businessName`, `answers` | row |
| `saveCatalogItem` | `businessName`, `hierarchy`, `itemName`, `kind`, `group`, `unit`, `barcode`, `price` | row |
| `saveCatalogItemSimple` | `businessName`, `hierarchy`, `itemName`, `kind`, `group`, `unit`, `barcode`, `price` | row |
| `saveHierarchyPrototype` | `businessName`, `hierarchyName`, `prototypeName` | row |
| `saveHierarchyPrototypeSimple` | `businessName`, `hierarchyName`, `prototypeName` | row |
| `saveLocation` | `name`, `businessName`, `isBillingAddress`, `timezone` | row |
| `savePayrollPrototype` | `businessName`, `prototypeName` | row |
| `selectBusiness` | `businessName` | row |
| `sellCurrency` | `businessName`, `ledger`, `currency`, `quantityMinor`, `totalMinor`, `transdate` | row |
| `sellCurrencySimple` | `businessName`, `ledger`, `currency`, `quantityMinor`, `totalMinor`, `transdate` | row |
| `sendReminder` | `counterparty` | row |
| `setAddressSimple` | `holderName`, `addressType`, `companyName`, `addressLine1`, `addressLine2`, `city`, `region`, `postalCode`, `country` | row |
| `setAssetClass` | `businessName`, `name`, `method`, `life`, `rate`, `table`, `taxMethod`, `taxLife`, `taxRate`, `taxTable`, `account`, `taxPool`, `smallPoolMinor` | row |
| `setBankFileDetails` | `business`, `bank`, `bsb`, `accountNumber`, `bankCode`, `userName`, `userId` | ok |
| `setBomComponent` | `itemName`, `businessName`, `componentItem`, `quantity`, `unit` | row |
| `setBomComponentSimple` | `assemblyItem`, `businessName`, `componentItem`, `quantity`, `unit` | row |
| `setCashFlowActivity` | `businessName`, `ledger`, `account`, `activity` | row |
| `setContact` | `name`, `business_name`, `phone`, `email`, `address_line1`, `address_line2`, `city`, `region`, `postal_code`, `country`, `payment_terms_days`, `credit_limit_minor`, `wage_minor_per_hour`, `salary_minor_per_year`, `preferred_language` | row |
| `setContactCurrency` | `businessName`, `contactName`, `currency` | row |
| `setContactCurrencySimple` | `businessName`, `contactName`, `currency` | row |
| `setContactPriceList` | `business`, `contact`, `priceList` | row |
| `setCurrencyExchangeRate` | `businessName`, `fromCurrency`, `toCurrency`, `buyRate`, `sellRate` | row |
| `setDatedExchangeRate` | `business`, `fromCurrency`, `toCurrency`, `date`, `rate` | ok |
| `setDefaultLanguage` | `language` | row |
| `setDoubtfulDebtRule` | `businessName`, `overdueDays`, `percent` | row |
| `setDoubtfulPercent` | `businessName`, `customer`, `percent` | row |
| `setEmployeeGroup` | `businessName`, `employeeName`, `hierarchyName`, `valueName` | row |
| `setEmployeeManager` | `employeeName`, `managerName` | row |
| `setEmployeeManagerViaStructurePopup` | `businessName`, `employeeName`, `managerName` | row |
| `setEmployeeSalarySimple` | `employeeName`, `salaryMinorPerYear` | row |
| `setEmployeeSchedule` | `employeeName`, `locationName` | row |
| `setEmployeeWageSimple` | `employeeName`, `wageMinorPerHour` | row |
| `setExchangeRateSimple` | `businessName`, `fromCurrency`, `toCurrency`, `buyRate`, `sellRate` | row |
| `setHierarchyParentSimple` | `businessName`, `entityName`, `hierarchyName`, `valueName` | row |
| `setHierarchyTag` | `entityName`, `hierarchyName`, `parentName` | row |
| `setItem` | `name`, `description`, `unitOfMeasure`, `upc` | row |
| `setItemCostAndPackSize` | `businessName`, `itemName`, `providerName`, `unitCostMinor`, `packageQuantity` | row |
| `setItemLocationLevels` | `itemName`, `locationName`, `minLevel`, `maxLevel`, `reorderLevel`, `businessName`, `ledger` | row |
| `setItemLocationLevelsSimple` | `businessName`, `itemName`, `locationName`, `minLevel`, `maxLevel`, `reorderLevel` | row |
| `setItemTaxCode` | `business`, `item`, `taxCode` | row |
| `setLanguageDirection` | `language`, `direction` | row |
| `setListPrice` | `business`, `priceList`, `item`, `minimumQuantity`, `priceMinor`, `fromDate`, `toDate` | row |
| `setLocationGroup` | `businessName`, `locationName`, `hierarchyName`, `valueName` | row |
| `setLocationOpenHours` | `locationName` | row |
| `setMenuOverride` | `menuItemKey`, `scope`, `label`, `hidden` | row |
| `setItemPlace` | `businessName`, `itemName`, `locationName`, `hierarchies`, `values` | row |
| `setItemProfitCenter` | `businessName`, `itemName`, `profitCenterName` | row |
| `setOnlineShop` | `business`, `open` | row |
| `setOwnDateFormat` | `dateFormat` | row |
| `setOwnNumberFormat` | `numberFormat` | row |
| `setOwnPageSize` | `pageSize` | row |
| `setPayItem` | `businessName`, `name`, `kind`, `rate`, `scale`, `over`, `expenseAccount`, `payableAccount`, `payee`, `appliesHierarchy`, `appliesValue` | row |
| `setPayPeriods` | `businessName`, `periods` | row |
| `setPayeeBankDetails` | `business`, `contact`, `bsb`, `accountNumber`, `accountTitle` | ok |
| `setProfitShare` | `businessName`, `partner`, `percent` | row |
| `setProfitCenterCategory` | `businessName`, `profitCenterName`, `hierarchyName`, `valueName` | row |
| `setQuarantineLocation` | `business`, `location` | ok |
| `setSessionBusiness` | `businessName` | row |
| `setShippingMethod` | `business`, `shippingMethod`, `priceMinor`, `freeOverMinor` | row |
| `setShopSettings` | `business`, `taxCode`, `pricesIncludeTax`, `title`, `description`, `keywords` | row |
| `setStorageCapacity` | `businessName`, `locationName`, `dimensions`, `values`, `capacity` | row |
| `setTaxAuthority` | `businessName`, `jurisdiction`, `authority` | row |
| `setTaxCode` | `businessName`, `name`, `percent`, `jurisdiction`, `claimable`, `reverseCharge`, `account` | row |
| `setTaxRate` | `businessName`, `taxName`, `rate`, `jurisdiction` | row |
| `setTaxReturnBox` | `businessName`, `jurisdiction`, `box`, `label`, `formula`, `order` | row |
| `setTranslationTreatment` | `business`, `treatment` | ok |
| `settleTaxReturn` | `businessName`, `ledger`, `jurisdiction`, `fromDate`, `toDate` | row |
| `setTranslation` | `entity`, `language`, `text` | row |
| `setTranslationSimple` | `concept`, `language`, `translationText` | row |
| `setTypedAddress` | `name`, `addressType`, `business_name`, `address_line1`, `address_line2`, `city`, `region`, `postal_code`, `country` | row |
| `setTypedContactPerson` | `name`, `contactType`, `person`, `phone`, `email` | row |
| `setTypedPhone` | `name`, `phoneType`, `phone`, `business_name` | row |
| `setUserActiveApi` | `userId`, `active` | row |
| `setUserRoleInBusiness` | `businessName`, `username`, `roleName` | row |
| `setUserRolesApi` | `userId`, `roles` | row |
| `setUserRolesSimple` | `username`, `roles` | row |
| `setVocabularyPreference` | `conceptName`, `scope`, `scopeId`, `preferredAlternateName` | row |
| `shipDispatchSimple` | `businessName`, `dispatch`, `carrier`, `tracking`, `freightMinor` | row |
| `shopCatalog` | `business`, `search`, `customer`, `password`, `sort`, `inStock` | table |
| `shopOrders` | `business`, `customer`, `password` | table |
| `shopPickupLocations` | `business` | table |
| `shopProfile` | `business` | row |
| `shopShippingMethods` | `business` | table |
| `spendFromAccount` | `business`, `ledger`, `source`, `payee`, `expenseAccount`, `amountMinor`, `taxCode`, `date`, `reference`, `memo` | row |
| `stageAPPayment` | `reference`, `businessName`, `ledger`, `vendor`, `amountMinor`, `transdate`, `description` | row |
| `stageARReceipt` | `reference`, `businessName`, `ledger`, `customer`, `amountMinor`, `transdate`, `description` | row |
| `stagedShortfalls` | `businessName`, `ledger` | table |
| `stageJournalLine` | `reference`, `businessName`, `ledger`, `account`, `amountMinor` | row |
| `stageLine` | `reference`, `businessName`, `ledger`, `description`, `transdate`, `account`, `accountId`, `amountMinor`, `memo` | row |
| `stagePaymentSimple` | `businessName`, `ledger`, `providerName`, `transdate`, `reference`, `amountMinor` | row |
| `startControlInspection` | `business`, `ledger`, `checklist`, `item`, `location`, `lot`, `expected`, `date`, `inspector` | row |
| `startInspection` | `business`, `ledger`, `checklist`, `item`, `location`, `lot`, `quantity`, `date`, `inspector` | row |
| `startRecording` | none | row |
| `stopRecording` | none | row |
| `submitExpenseClaim` | `business`, `ledger`, `employee`, `payee`, `expenseAccount`, `amountMinor`, `taxCode`, `date`, `reference`, `memo` | row |
| `supersedeEntity` | `id`, `name`, `parent`, `relation`, `accountnumber` | row |
| `switchSession` | `businessName`, `ledger` | row |
| `tagAddress` | `holderName`, `addressType`, `hierarchyName`, `valueName` | row |
| `tagItemHierarchy` | `businessName`, `itemName`, `hierarchyName`, `valueName` | row |
| `tagSkillSimple` | `contactName`, `skillName`, `rateMinorPerHour` | row |
| `topUpPettyCash` | `business`, `ledger`, `floatName`, `bank`, `date` | row |
| `transferItems` | `businessName`, `ledger`, `itemName`, `fromLocationName`, `toLocationName`, `quantity`, `reference`, `unused` | row |
| `transferItemsSimple` | `businessName`, `itemName`, `fromLocationName`, `toLocationName`, `quantity`, `reference`, `ledger` | row |
| `translateToReportingCurrency` | `businessName`, `ledger`, `asOfDate` | row |
| `translateToReportingCurrencySimple` | `businessName`, `ledger`, `asOfDate` | row |
| `unregisterBankAccount` | `accountName` | row |
| `unsetUserRoleInBusiness` | `businessName`, `username`, `roleName` | row |
| `untagSkill` | `contactName`, `skillName` | row |
| `updatePrototypeLineSimple` | `prototypeName`, `businessName`, `resourceOrItemName`, `newDurationHours`, `newPriceMinor` | row |
| `useInInspection` | `business`, `inspection`, `kind`, `what`, `lot`, `location` | ok |
| `verifyCustomer` | `name`, `approve` | row |
| `whoAmI` | none | row |
| `writeOffDebt` | `businessName`, `ledger`, `reference`, `writeOffDate` | row |
| `writeOffItems` | `businessName`, `ledger`, `reference`, `itemName`, `quantity`, `unitCostMinor`, `writeOffExpenseAccount`, `inventoryAccount`, `reason`, `transdate`, `locationName` | row |
