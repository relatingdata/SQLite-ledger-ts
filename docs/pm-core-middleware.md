# The Core Middleware

`backend/src/core/` is the middleware: the layer that turns a form into
rows in two stores, using four calls. The core itself is moving to one
Erlang file, `core/core.erl` ("The core in Erlang", below). The server serves every screen of
the web and terminal frontends from it, and the step runner drives every
test and tutorial through it.

## The design in one page

**Two stores, and nothing else** (`store.ts`, `CORE_SCHEMA`, class `Store`):

- `entities` holds every thing and every relation of a thing: an id, a
  name, a parent, an optional relation to another entity, who wrote the
  row and when. It is append-only; a change is a newer row for the same id.
- The journal holds every amount. The header (`journal`) has the entry and
  its date. Each line (`journal_line`) has the entry, the account and the
  amount. Business, ledger, reference, description, user, reversal and
  recurrence are not columns: they are entities, or relations of entities.

The current row of every entity is also kept in memory so that walking the
tree costs no queries. SQLite remains the only record; the index is rebuilt
on open and after any failed transaction.

**Three globals.** `Core.open(user, business, ledger)` returns an
`Instance`. The user, the business and the ledger are fixed for its life
and are never passed to a call. Every row written is stamped with the user;
every name is looked up inside the business; every account and entry lives
inside the ledger.

**One rule for relations.** Everything recorded about a thing is a
relation: a child of the thing, named after the relation, whose relation
column holds its target. The `Target` is a value (a child of the relation
whose name is the value), another entity, or the entity `Active` for yes.

**Four calls** on an `Instance`: `create(name, parent)`,
`relate(thing, relation, target)`, `copy(prototype, under)` and
`post(reference, lines, options)`. `post` refuses an entry in the Global
Business, on or before the ledger's `Locked Through` date, naming an
account outside the instance's ledger, whose lines do not add up to zero
within each unit, or whose reference the ledger already has. Refusals are
`Refused`; a missing name is `NotFound`.

**Global first, local on first use.** `Application` sits beside
`Businesses` and holds the prototypes and defaults: vocabulary, menus,
roles, contact types, location types, hierarchies and the chart of
accounts. A lookup (`Instance.lookup`, `label`) tries the business first
and then Application, and creates nothing. The first write makes a local
instance related `Instance Of` to the global one (`Instance.localise`,
`chartAccount`). Renaming is renaming the local instance, so a business can
show "Income Statement" for "Profit and Loss Statement".

**Business types are the charts of accounts, and are application data.**
The business types (Sole Trader, Partnership, Pty Ltd Company,
Incorporated Company) are in `application/application.entities` under
`Business Types`, each holding its own chart of accounts, never in the
code: installation (`Core.install`) reads them from there
(`applicationData`) into `Application`. A business's chart is its business
type (`chartRoot`), `DEFAULT_BUSINESS_TYPE` (Sole Trader) when created
without one. They differ in equity: a sole trader's Owner's Capital and
Owner's Drawings, a partnership's Partners' Capital, Current Accounts and
Drawings, a company's Share Capital, Reserves and Dividends; each has
Retained Earnings, which the year-end close posts to, and the four headers
the operations post under (`Header`), marked `(Header . yes)`.

Tests (*Testing: Unit*, "Running the tests"):
- "business types: each is its own chart of accounts, from the application data, differing in equity; a business with no type is a sole trader" (`backend/test/core.test.ts`)

**The Global Business** (`GLOBAL_BUSINESS`) exists from installation with
its own `admin` user and Administrator role. It is the only place a
business can be created from, it has no ledger, and it never trades.
Users and roles belong to a business; there is none above the businesses.

**Mandatory headers and the minimal Cartesian product.** Four header
accounts (`HEADERS`) are mandatory in every business: Sales Revenue, Cost
of Goods Sold, Inventory and Write-offs. The posting accounts under each
are the Cartesian product Location × Item (`Product`,
`Instance.productAccount`). A dimension the business does not use drops
out: with neither, the null product is one simple posting account,
`General`; with items only there is one account per item; with both, one
per item at each location. An account of the product is created by the
first posting that needs it. Quantities live beside the money under
`Quantities` (`Instance.quantityAccount`), in the item's own unit, and
commitments under `Memorandum` (`Instance.memoAccount`); neither appears on
a statement. `ACCOUNT_TYPES` names the five statement types.

## The core in Erlang (`core/core.erl`)

The core is to be one file implementing the core calls, in Erlang, with
SQLite; what is built on it (operations, reports, the calls the screens
make) is to become entity data run on those calls, and how is not yet
decided. `core/core.erl` is that one file. Today the server and every
operation still run on the TypeScript core above (`store.ts`, `core.ts`):
nothing calls the Erlang core yet but its tests.

It keeps the same two stores in the same schema, so either core reads
what the other wrote. SQLite is reached through esqlite 0.10.0, which
`core/fetch_deps.sh` fetches and builds with SQLite compiled in
(`make core-erlang`).

- **Opening.** `core:open(Path)` opens or creates the database, with
  `Root` and `Active`; `core:close(Core)`. `core:instance(Core, User,
  Business, Ledger)` is an instance: the user must be a user of the
  business and not retired, and the ledger must exist (none for the
  Global Business); otherwise `{not_found, Message}` is thrown, with the
  TypeScript core's messages. `core:installer(Core)` is the installation's
  own instance, in no business and no ledger.
- **The four writes**, each one transaction on an instance, stamped with
  its user: `create(I, Name, Parent)` (get-or-create), `relate(I, Thing,
  Relation, Target)` (a value as a binary, an entity by its id, `true` for
  Active, `false` or `null` for none), `copy(I, Prototype, Under)` (a
  relation to one of the prototype's own children repointed at the copy),
  and `post(I, Reference, [{Account, Amount}], #{date, relations})`, which
  adds lines to one account together, leaves out a line of nothing, and
  throws `{refused, Message}` as `Instance.post` does: in the Global
  Business or for the installer, on or before the ledger's `Locked
  Through`, for an account outside the ledger, when the lines do not add
  up to zero within each unit (an account's own `Unit`, else its
  prototype's), and for a reference the ledger already has. A refused
  write leaves nothing behind.
- **The reads**, on the core or an instance: `get` (an entity as it is
  now, `#{id, name, parent, relation}`), `child`, `children`, `related`,
  `value`, `kind_of`, `within`, and on the journal `entry_lines`,
  `account_lines`, `balance` and `sums` (by date range, leaving out some
  entries).

Entities are written, never changed: a new version of an entity keeps
its name and parent and changes only what it relates to, and every read
is of the `current_entities` view. There is no renaming: a business
shows another name for a thing through a local instance, a new entity
related `Instance Of` it. The core enforces the entity rule (a name once
under a parent: `create` of a name already there gives the one there,
and writing it again is refused) and the accounting rule (an entry adds
up to zero within each unit). Installation (the application data, the
Global Business) is not in it.

Tests (`core/core_tests.erl`, `make test-unit-core-erlang`):
- "create is get or create"
- "relate holds a value, an entity, yes or nothing"
- "copy repoints a relation to the prototype's own child"
- "post records an entry that adds up to zero in each unit"
- "post refuses and leaves nothing behind"
- "the installer and the global business never post"
- "an instance needs a user of the business and its ledger"

## The backend (`server/`)

The backend that is replacing the TypeScript server: the Erlang core,
the application's entities loaded into it when it starts, and the calls
the screens make written as LFE code inside those entities. `make
backend-erlang` runs it (`PORT`, `CORE_DB_PATH`, `APPLICATION_ENTITIES`).
It serves the same protocol, so the frontends do not change. Every call
the screens and the step runner make is one of its Calls (all 386 the
retired TypeScript backend served, and `createRecurringJournalSimple`),
so every standalone test and the four tutorials pass on it (`make
test-steps-erlang`).

While a user records their steps (`startRecording`, `stopRecording`,
`getRecordingStatus`), `server.erl` writes each call a screen makes
(its `X-Screen-Name` header) to `<user>.recording` as a step: the
screen's name and the call's values. Making a user inactive ends their
sessions (`drop_user_sessions`). An invoice's PDF (`exportInvoicePdf`)
is written by `pdf-document`: Helvetica text on A4 pages, no library.

- **`server/loader.erl`** (`loader:load`) reads `application.entities`
  with the generator's own reader and writes its `Application` into the
  core on every start, as the installer, in one transaction: a name is
  created once and a relation written only when it changes, so loading
  the same file again changes nothing. The rest of the file (the Global
  Business and its administrator, `admin`) goes only into a new
  database. It then compiles the code the entities hold into one
  module, `app`, with LFE's compiler: there is no interpreter.
- **Functions**: `Application/Functions/NAME`, kind `Function`, its
  `(Do . (lambda ARGS BODY …))`, becomes `(defun NAME ARGS BODY …)`. They
  are the library every call uses: the core's reads and writes by name
  (`child`, `value`, `thing`, `things`, `find-named`, `instance-of`,
  `relate`), the business's branches (`lookup`, `localise`, `existing`,
  `require`), the session's instance (`inst`), and the refusals
  (`refuse`, `not-found`, `unauthorised`).
- **Posting rules**: `Application/Postings/NAME`, kind `Posting`, its
  `(Do . (posting (FIELD … &optional FIELD …) CLAUSE …))`, becomes
  `(defun NAME (i fields) …)`: given the instance and a map of the
  fields, it posts one journal entry and returns it, or what its
  `returns` says (*Posting rules*,
  below).
- **Calls**: `Application/Calls/NAME`, kind `Call`, its `Do`, becomes the
  function `call NAME` taking `session` (the user, business, ledger and
  token) and `lines` (the request's line items) before the lambda's own
  arguments, which are the call's positional values. A call returns
  `(tuple 'row VALUES)`, `(tuple 'table HEADER ROWS)` or anything else
  for a plain `ok`, and refuses by throwing `refused`, `not_found` or
  `unauthorised`. `(Open . yes)` marks a call needing no session
  (`login`).
- **`server/server.erl`** (`server:main`) serves `POST /api/call` and
  `GET /api/health` with inets, keeps the sessions in an ETS table
  (`put_session`, `drop_session`), and writes each value of a reply as
  one field of the protocol's CSV (`field`).

Passwords are hashed with PBKDF2-SHA256 (`hash-password`,
`verify-password`); the installed administrator's hash is in the file.

### Posting rules

A posting rule says which accounts an event debits and credits, and by
how much, as data the loader compiles (`loader:posting`). Every journal
entry the Erlang backend posts is posted by one: the loader refuses to
compile a function (other than `post`, which the rules call) or a call
that posts directly, naming it (`loader:only_rules_post`). Each rule
first says it posted (`loader:posted`): with `POSTING_RULES_LOG` set,
its name is written to that file, a line each time, which is how
`make test-steps-erlang` checks every rule was posted (*Testing: End
to End*, "Every posting rule tested"). A rule may
be given another ledger's instance (`for-ledger`) to post there. Each field
is bound by its name: one before `&optional` is refused when missing
("A posting needs its FIELD."), one after it is `undefined`; `fields`
is the whole map. `check` and `where` clauses run in the order they
are written, any number of each, before the entry is posted; the others
describe the entry, each at most once:

| Clause | Is |
|---|---|
| `(check FORM …)` | run for what they refuse |
| `(where (NAME FORM) …)` | further names, bound in turn |
| `(reference FORM)` | the entry's reference |
| `(date FORM)` | its date; none, today |
| `(lines LINE …)` | its lines |
| `(relations FORM …)` | each a list of `#(Relation Target)`, joined |
| `(returns FORM)` | what the rule returns, with `entry` (the entry posted) in scope; none, the entry |

A line is `(debit ACCOUNT AMOUNT)` or `(credit ACCOUNT AMOUNT)`, the
account an entity. A line whose amount is 0 or `undefined` is left
out, and its account is then not looked up (so no account is opened
for it). `(when TEST LINE …)` gives its lines only when the test
holds. Any other form is a list of `#(Account Amount)` lines (the account by its id) as they
are (the space a location has in use, `capacity-lines`; the part of an
order a delivery releases, `delivery`). The core refuses an entry that
does not balance.

| Rule | Fields (optional after the bar) | Debits | Credits |
|---|---|---|---|
| `sell` | item, quantity, unit \| location, counterparty, tax, currency, reference (`SALE-…`), date, order | the customer, or the cash in the currency: price and tax; for stock, Cost of Goods Sold at the first-in, first-out cost and Units Sold the quantity | Sales Revenue the price; Sales Tax Payable the tax; for stock, Inventory the cost and On Hand the quantity |
| `purchase` | the same (`PURCHASE-…`) | stock: Inventory the cost (a new layer) and On Hand the quantity; anything else: Cost of Goods Sold; Purchases Tax Claimed the tax | the provider, or Cash and Bank: cost and tax; for stock, Units Bought the quantity |
| `settlement` | side, counterparty, amount, reference \| date, description | a receipt (AR): the cash in the customer's currency; a payment (AP): the provider's account | the other |
| `invoicing` | invoice (the entity), account \| tax-account | a sale (AR): the customer, total and tax; a purchase (AP): the account and the tax account | a sale: the account the total, the tax account the tax; a purchase: the provider |
| `stock-receipt` | item, location, quantity, reference \| date, extra | On Hand the quantity (kept under extra's dimension values when given) | Units Bought the quantity |
| `stock-dispatch` | the same | Units Sold the quantity | On Hand the quantity |
| `stock-transfer` | item, from, to, quantity, reference | the destination's On Hand the quantity and Inventory the cost | the source's |
| `write-off` | item, quantity \| location, reference (`WRITEOFF-…`) | Written Off the quantity; Write-offs the cost | On Hand the quantity; Inventory the cost |
| `stock-issue` | item, location, quantity, into (an account), reference \| date | Issued the quantity; the account the cost | On Hand the quantity; Inventory the cost |
| `order` | side (purchase or sales), reference, counterparty, item, quantity, value \| date | the order counter accounts (`order-lines`): nothing is owed yet | |
| `wages` | employee \| hours, paid | Wages the gross; the employee the levy; Superannuation Expense the super; when paid, the employee the net | the employee the gross; Medicare Levy Payable the levy; Superannuation Payable the super; when paid, Cash and Bank the net |
| `freight` | dispatch, freight \| date | Freight Out (opened under Expense) | Cash and Bank |
| `time-card` | job, cost, reference \| date | the job's Work in Progress | Wages Payable (opened under Liability) |
| `job-close` | job, cost \| date | Job Costs (opened under Expense) | the job's Work in Progress |
| `assembly` | assembly, quantity, from, to \| reference (`ASSEMBLY-…`), date | the assembly's On Hand at the destination the quantity and Inventory the materials' cost; each material's Assembled | each material's On Hand at the source and Inventory its cost; the assembly's Assembled |
| `container-opening` | location, item, containers, units | the location's carton space freed | its bottle space taken up |
| `currency-purchase` | currency, quantity, total \| date | the currency's cash the quantity; the home currency's clearing account the total | the home cash the total; the currency's clearing account the quantity |
| `currency-sale` | the same | the home cash the total; the currency's clearing account the quantity | the currency's cash the quantity; the home clearing account the cost; FX Gain/Loss (opened under Income) the gain |
| `clocking-on` | resource, rate, service, expense | the order counter accounts for an hour of the service item at the rate | |
| `clocking-off` | order, resource, cost, hours, payee | the project's expense account the cost | the payee the cost; the order released |
| `proposal` | reference, prototype, client, item, total \| date, target | the order counter accounts: a sales order for the item at the total, a draft | |
| `proposal-acceptance` | proposal, client, item, total \| date | the client the total | Sales Revenue the total; the order released |
| `on-account` | side, counterparty, amount, tax, reference, invoice \| revenue-account, tax-account, date | a sale (AR): the customer, amount and tax; a purchase (AP): the expense account (Expense if none) and the tax account | a sale: the revenue account (Sales Revenue if none) the amount and the tax account (Sales Tax Payable if none) the tax; a purchase: the provider |
| `count` | of, counted, difference, value, year-end \| reference, date | On Hand the difference; Inventory the value | Count Adjustment the difference; Write-offs the value |
| `closing` | as-of, retained | each income and expense account's balance, closed (`closing-lines`) to the retained earnings account | |
| `closing-correction` | correction, of, value, closed-on | Write-offs the value | Retained Earnings the value |
| `opening` | as-of, lines, carried-from | every balance carried into the new ledger (`rollover`'s lines) | |
| `opening-correction` | correction, of, difference, value, opened-on, carried-from | in the new ledger: On Hand the difference; Inventory the value | Brought Forward the difference; Retained Earnings the value |
| `reversal` | entry \| date | every line of the entry, negated | |
| `staged-entry` | reference, lines \| date, description | each staged line, its account by name | |
| `recurring-occurrence` | reference, lines, date, template \| description | each line of the recurring journal, its account by name; related to the journal | |
| `bank-items` | account, statement-date, postings | the bank's own items on a statement, each to the bank account or its category's account | |
| `translation` | date, postings | foreign balances translated into the reporting currency (`preview-translation`) | |
| `space-conversion` | location, from, to, quantity, to-quantity, installs \| reference | the first tier's Installed the quantity; the second's Remaining what it converts to | the first tier's Remaining; the second's Installed |

`invoicing` posts under the invoice's reference and date; for a
counterparty in a foreign currency the account and the tax account are
their siblings in that currency, and with no tax account it uses the
invoice's tax rate's account, or Sales Tax Payable. `post-invoice`
refuses an invoice that is not a draft, posts it with `invoicing` and
marks it posted. The stock rules refuse an item that is not stock and a
quantity that is not positive; those that take stock away refuse more
than the location holds, and `stock-transfer` refuses two locations in
different cities, carrying the stock's first-in, first-out layers to
the destination. The cost is the first-in, first-out cost of what
leaves (`cost-of`).

`stock-issue` returns the cost it issued. `order` relates the entry
to the counterparty and the item, with its `Status` placed. `wages`
pays by the hour (the employee's `Wage Per Hour` times the hours, which
must be given) or a month of salary (`Salary Per Year` over 12, no
hours), refuses an employee with neither, takes the Medicare levy at the
business's `Medicare Levy Rate` (1.5% if none) and superannuation at its
`Superannuation Rate` (12% if none), rounding half up, posts as
`WAGES-…` and returns `#(Gross Levy Super Net)`; `pay-wages` calls
it. `freight` posts `SHIP-<dispatch>` (`ship`, *Shipping*),
`time-card` a job's time at the employee's hourly wage (`book-time`)
and `job-close` `JOB-<job>-CLOSE` (`close-job`, *Jobs*).

`assembly` takes the recipe's Material lines, refuses an assembly
with none or more of a material than the source holds, and returns
`#(Entry Cost)`. `container-opening` refuses a location with no
storage capacity recorded. The currency rules each relate the entry to
the currency, the side, the quantity and the cost, as
`BUY-<currency>[-<date>]` or `SELL-…`; `currency-sale` sells what
was bought first, refuses more than is held and returns
`#(Entry Cost Gain)`. `clock-on` and `clock-off` (*Project Builder*) post
`clocking-on` (as `CLOCK-…`) and `clocking-off` (as
`<order>-RECEIPT`, the hours since it clocked on at the rate);
`instantiate-proposal` and `accept-proposal` post `proposal` and
`proposal-acceptance` (as `<reference>-ACCEPTED`).

The rules from `on-account` down are posted by the functions that work
out their figures: `post-on-account` (the lines of an invoice that are
not stock, as `<reference>` or the next free one), `stock-take` (a count,
as `STOCKTAKE-…` or `YEAR-END-COUNT-…`; the value is the cost of what is
missing, oldest first, or the value of what was found, and at year end
the average cost held, then `reclose` and `carry-forward`),
`close-books` (`CLOSE-<date>`, marked `Closing`), `reclose`
(`CLOSE-<date>-<correction>`), `rollover` (`OPENING-<date>` in the new
ledger), `carry-forward` (`OPENING-<date>-<correction>` there),
`reverse-entry` (`<reference>-REVERSAL`, once), `post-staged`,
`post-bank-items` (`BANK-<date>`), `translate` (`TRANSLATE-<date>`)
and `convert-space` (`STORAGE-CONVERT-…`). `receiveFromCustomerSimple`
posts `settlement`.

`sell` and `purchase` refuse a quantity that is not positive, and
`sell` refuses more stock than the location holds. Both relate the
entry to the item, the location and the counterparty, and a delivery
to its order. `settlement` refuses an amount that is not positive; `settlement` relates the entry to the counterparty and its description, and
is what `recordSettlement` posts (*Receipts, payments and credit
notes*).

## Files

| File | What it holds |
|---|---|
| `store.ts` | `CORE_SCHEMA`, `Store`, `Node`, `Line`, `DateRange`: the two stores and the in-memory index. |
| `core.ts` | `Core` (installation, entity helpers, `open`), `Instance` (the globals, the four calls, lookups, accounts), `Refused`, `NotFound`, `Target`, `Product`, `PostOptions`, `today`, and `HIERARCHY_KINDS` (what a hierarchy can group: Items or Locations). |
| `ops.ts` | What the business does, written only in terms of the four calls; among them `hierarchyTree`, a hierarchy as a tree: every value, then every item or location in one, each with the value it is within. |
| `reports.ts` | `trialBalance`, `profitAndLoss`, `balanceSheet` (each for one currency, `unitFor`, from `moneyBalances`: the balances of the statement accounts in a currency over a range, as `MoneyBalance`s), `profitAndLossByAxis`, `inventoryListing` and their result types `TrialBalance`, `ProfitAndLoss`, `BalanceSheet`, `AxisNode`, `InventoryGroup`. |
| `reconcile.ts` | Bank reconciliation: `importStatement`, `statementLines`, `autoMatch`, `previewReconciliation`, `postBankItems`, `closeReconciliation`, `reconcilableAccounts`, and the types `CoreStatementLine`, `CoreLedgerLine`, `CoreReconciliation`. |
| `reorder.ts` | Reorder levels: `setItemLocationLevels`, `itemLevels`, `proposePurchaseOrders`, `generatePurchaseOrders`, and the types `CoreLevels`, `CoreProposedOrder`. |
| `invoices.ts` | Invoices: `createInvoice` (`NewInvoice`), `invoice`, `invoices`, `postInvoice`, `discardDraftInvoice`, `proposeSalesInvoices` (`CoreUninvoicedDispatch`), `orderDeliveries`, `generateSalesInvoices`, and the types `CoreInvoice`, `CoreInvoiceLine`, `InvoiceType`, `InvoiceStatus`. |
| `shipping.ts` | Shipping: `shipments`, `ship`, `markDelivered`, and the type `CoreShipment`. |
| `tax.ts` | Tax rates: `setTaxRate`, `taxRates`, `taxRate`, `removeTaxRate`, `taxOn`, and the type `CoreTaxRate`. |
| `currency.ts` | Foreign currency: `homeCurrency`, `currencies`, `inCurrency`, `cashIn`, tills (`createPosTerminal`, `terminalCurrency`, `terminalDrawers`, `saleCurrency`), rates (`setExchangeRate`, `exchangeRate`), trades (`buyCurrency`, `sellCurrency`) and the year-end translation (`previewTranslation`, `translate`, `TranslationLine`). |
| `api.ts` | The frontend API: `CORE_CALLS` (every function a form or report calls, with its positional `params`), `callCore` (one request of the protocol in, a `CoreReply` out; a call made from a tracked screen while its user records is written down by `recordRequest`) and `callCoreAsync` (the same, waiting for a call that answers later, such as a PDF being made; `callCore` refuses such a call). |
| `context.ts` | What every call is served with: `openCore`, `resetCore`, `CORE_DB_PATH`, the token `sessions`, `instance` and `inst` (the instance a call runs in), `staged` (journal lines typed one at a time), and the types `Args`, `Scalar`, `Result`, `Session`, `CoreCall`, `Unauthorised`. |
| `calls-session.ts` | `SESSION_CALLS`: signing in (`login` replies the token and the user's id, name, roles, page size, number and date formats), `logout`, `whoAmI`, `getMe`, the user's own settings (`changeOwnPassword`, `setOwnPageSize`, `setOwnNumberFormat`, `setOwnDateFormat`), the session (`selectBusiness`, `setSessionBusiness`, `switchSession`, `setSessionProfitCenter`, `getBusinesses`, `getLedgers`, `getActiveLedger`), `getBusinessTypes`, languages and translations (`getLanguages`, `getLanguageDirection`, `setLanguageDirection`, `getDefaultLanguage`, `setDefaultLanguage`, `getLocalizedText`), recording (`getRecordingStatus`, `startRecording`, `stopRecording`) and `getMenuTree`; `encodeList` writes a list in one field. `USER_CALLS`: a user signs in as a user of the Global Business and works in a business as one of its users, holding that business's roles. `getUsers` lists the business's users with their roles and whether they may sign in, `getRoles` the application's roles; `createUser` makes a user who can sign in and makes them a user of the session's business with the roles given; `setUserRolesApi`, `setUserActiveApi` (an inactive user cannot sign in, and their sessions end) and `changeUserPassword` take the id the list gave; `getUserRoleMatrix`, `setUserRoleInBusiness` (making the user one of the business's users if need be) and `unsetUserRoleInBusiness` work on the business named. Passwords have at least 8 characters. `VOCABULARY_CALLS`: the vocabulary a business sees is the application's words and its own; `getVocabularyWords` gives each word's text in every language it has one in, `setTranslation` sets a word's text in a language (a text not yet a word becomes one; changes made in the Global Business go to the application's vocabulary, otherwise to the business's own instance of the word), and `deleteVocabularyWord` retires a word no language translates. `getConceptsWithAlternates` lists the application's words that carry `Alternates`; `setVocabularyPreference` and `deleteVocabularyPreference` set or clear the business's `Preferred Alternate` for one, and the business is then shown that alternate's text. |
| `accounts.ts` | `accounts` (and `CoreAccount`): the business's accounts as one list, its chart's and those it opened below them, each with its type, parent, whether it is a header or can be posted to, its unit and balance. `openAccount` opens an account under another (a chart account made the business's own); `renameAccount` renames one (not one of the five types; a chart account becomes the business's own under its new name); `closeAccount` closes one the business opened that has no postings and nothing under it. An account's name is the business's only. |
| `einvoice.ts` | Invoices as documents: `exportUbl` (a posted invoice as a UBL 2.1, Peppol BIS Billing 3.0 document, in the home currency), `parseUbl` (`UblInvoice`), `importUbl` (a provider's e-invoice as a draft purchase invoice; with a purchase order's reference, its provider and total checked against the order, a cent a line allowed, each difference a `Discrepancy`), `billedLines` (`BilledLine`: what a reference billed, an invoice's lines or a sale's item, quantity, revenue and tax) and `invoicePdf` (those lines as a PDF with the customer's address, in the customer's `Preferred Language`, else the application's default). |
| `recurring.ts` | Recurring journal entries: an entry that repeats weekly, monthly or yearly from a start date, a set number of times or until it is ended, kept as a template in the ledger (`Recurring Journals`, kind `Recurring Journal`, with its `Start Date`, `Recurrence`, `Occurrences` and `Description`; its lines kind `Recurring Line`, named by account, with `Amount` and `Memo`). `createRecurring` refuses lines that do not balance; `postDue` posts each occurrence whose date has come and is not yet posted (the first under the entry's reference, the rest as `<reference>-<date>`, each related to the template by `Recurring Journal`), and is run when the entry is made, when the journal or the recurring entries are listed; `occurrenceDate` (a monthly entry on the 31st falls on the last day of a shorter month), `occurrencesBetween`, `nextOccurrence`, `recurringJournals`, `templateOf`, and the types `CoreRecurringJournal`, `RecurringLine`, `Recurrence`. |
| `staging.ts` | Staged entries, kept in the ledger (`Staged`, kinds `Staged Entry` and `Staged Line`) until posted or discarded: `stageLine`, `stagedEntries`, `postStaged`, `discardStaged`, and the types `CoreStagedEntry`, `CoreStagedLine`. A journal typed a line at a time and the batches awaiting approval both use them. |
| `calls-ledger.ts` | `LEDGER_CALLS`: `getAccounts`, `openAccount`, `renameAccount`, `closeAccount` (the Chart of Accounts screen), the journal typed by hand (`stageLine`, `postJournalEntry`), the batches (`listStagedEntries`, `listStagedPayments` — those paying a provider — and `discardStagedEntry`), recurring entries (`listRecurringJournals` with each one's next occurrence, `createRecurringJournal` from its line items), posted entries (`listJournalEntries`, each an occurrence of a recurring entry showing its recurrence; `getJournalEntry`, `reverseJournalEntry`) and the period lock (`getPeriodStatus`, `closePeriod`, `reopenPeriod`). |
| `calls-reports.ts` | `REPORT_CALLS`: the Trial Balance (`getTrialBalance`: its rows in every currency, the home currency's totals, each currency's totals), `getProfitAndLoss` and `getBalanceSheet` (each statement's lines and its accounts as a tree, totals rolled up; cost of goods sold apart in the Profit and Loss), and the year end: `getReportingPeriods` (from the business's financial-year start and reporting frequency), `previewCloseBooks`, `closeBooks` (a closing entry, which the Profit and Loss leaves out), `createLedger`, `resolveRolloverLines` (the rollover worked out and not kept, `ops.previewRollover`) and `rolloverToNewPeriod`. `COMPARISON_CALLS`: two ledgers of a business side by side, `getTrialBalanceComparison` (each account's debit and credit in each) and `getProfitAndLossComparison` (income and expenses in each, closing entries left out; the variance is the second ledger less the first); and `getStockOutRiskReport`, each item and location whose daily use over the window would run it out before its quickest source's `Lead Time Days`. |
| `calls-structure.ts` | `STRUCTURE_CALLS`: locations (`listLocations`, `createLocation`, `saveLocation`, `deleteLocation` — refused for a location with stock or postings — and `getLocationOpenHours`, `setLocationOpenHours` from line items), location types (`getLocationTypes`: the application's and the business's own; `createLocationType`) and `getHierarchy` (each hierarchy's values and what it is of). Its `ITEM_CALLS`: items (`listItems`, `createItem`, `deleteItem` — refused with stock or postings — `getItem`, `setItem`), hierarchies and their values (`createHierarchy`, `deleteHierarchy`, `createHierarchyValue`, `deleteHierarchyValue`), tags (`setHierarchyTag`, `getHierarchyTag`, `deleteHierarchyTag`, `getHierarchyAssignments`), item sources (`listItemSources`, `addOrUpdateItemSource`, `deleteItemSource`: one relation `Source: <provider>` on the item each, the preferred one its `Preferred Source`) `getHierarchyTree` and `getProfitCenters` (the core keeps none). Its `STOCK_CALLS`: `getInventoryListingByLocation` (each location's stock, group, total and fullness, with each item's levels), `setItemLocationLevels` (min, max, reorder) and `completeCashPurchase` (each line received at its cost, paid on the spot). Its `MOVEMENT_CALLS`: `receiveItems` (a quantity only), `transferItems`, `writeOffItems` (at the stock's first-in, first-out cost), `getItemLocation`, `getBelowReorderStock`, `lookupByUpc`, and stock takes (`createStockTake` — kind `Stock Take`, a `Count Line` per item held, with what the books expect — `getStockTake`, `recordStockTakeCount`, `completeStockTake` through `ops.stockTake`). `STORAGE_CALLS`: `receiveIntoStorageStock` (stock received at a location, into a value of a storage hierarchy when one is given, a quantity only), `openStorageContainer` (`ops.openContainer`), `convertStorageSpace` (`ops.convertSpace`: free space in one storage tier, Bottle or Carton, turned into space in the other at the sell rate from `SPACE-<FROM>` to `SPACE-<TO>`, the location's capacities changing by as much), `getStorageSpaceReport` (`ops.storageSpace`: each location's installed, occupied and remaining space in each tier it has), `receiveLot` (stock received as a value of the items' `Lot` hierarchy, with its `Received Date` and `Expiration Date`), `getExpiringStock` (each lot held that expires within so many days), and the business's product shapes (`getProductShapes`, `defineProductShape`: kind `Product Shape` under `Product Shapes`, its `Dimensions` each a hierarchy). `SETUP_CALLS`: `getLocationByName`, `saveHierarchyPrototype` and `createHierarchyFromPrototype` (`ops`), `getHierarchyLinksPointingAt` (the things whose hierarchy relation points at a value), `saveBusinessTypeAnswers` (each an `Answer: <question>` of the business) and `getBusinessConfigurationReport` (everything the business's setup captured: its addresses and phones, partners, nominated bank accounts, currencies, hierarchies and their values, locations, items, answers and business type). |
| `calls-contacts.ts` | `CONTACT_CALLS`: creating customers, providers, manufacturers and employees, `listContacts` (of a type), a contact's details (`getContact`, `setContact`, each a relation of the contact) and its typed addresses, phones and contact people (`getTypedAddresses`, `setTypedAddress`, `deleteTypedAddress`, `getTypedPhones`, `setTypedPhone`, `deleteTypedPhone`, `getTypedContactPersons`, `setTypedContactPerson`, `deleteTypedContactPerson`), one record per type, the types from the application data (`listContactTypes`, `createContact` of any of them, `listAddressTypes`, `listPhoneTypes`, `listContactPersonTypes`); departments (`listDepartments`, `createDepartment`, `deleteDepartment`), an employee's department and manager (`setEmployeeDepartment`, `deleteEmployeeDepartment`, `setEmployeeManager`, `deleteEmployeeManager`), the organisation charts (`getOrgChartStructure` by department, `getOrganizationChart` by where people work) and `payEmployeeWages` (`ops.payWages`; paid now unless on account). A location holds typed addresses, phones and contact people just as a contact does. `CUSTOMER_TERMINAL_CALLS`: a customer registers at the self-service terminal with no one signed in (`registerCustomer`): a contact of the Global Business of type Customer, with its details, `Card Label`, `Password Hash` and `Verification Status` pending, made by the installation's own user (`INSTALL_USER`); staff list those awaiting verification (`listPendingCustomers`) and approve or reject each (`verifyCustomer`). `SCHEDULE_CALLS`: an employee's weekly schedule at each location they work at (`getEmployeeSchedule`, `setEmployeeSchedule`, whose lines replace the schedule held there), kept under the employee's `Schedules`, a node per location holding a node per day with its `Starts` and `Ends`. |
| `calls-entities.ts` | `ENTITY_CALLS`, for the Entity Editor and the entity tree: `getEntityTree` (the store's things and folders, a business's or all, with an account's balance and unit; relations are shown on their thing, not as entities), `createEntity`, `supersedeEntity` (rename and relation; an entity is not moved to another parent), `renameEntity` and `revokeEntity` (retires it; refused with postings or things under it). |
| `calls-matrix.ts` | `MATRIX_CALLS`, the reports that break the business down along two axes at once (`frontend/src/lib/matrix-api.ts`); an axis is Item, Location, Consolidated or one of the business's hierarchies. `getAxisValues` gives each axis's values and the side it groups (item or location); `getProfitAndLossByAxis` a full Profit and Loss (`encodeProfitAndLoss`, from `calls-reports.ts`, which the Profit and Loss itself uses) for each value of an outer axis and, within it, of an inner one, either narrowed to one value, closing entries left out (an account falls along an axis by `reports.axisValue`, `reports.UNASSIGNED` when it has no value there); `getCube` a total per measure for each row value and column value, the measures given one a field (`postings:±<account>|<account>`, the balances of the accounts under those named, signed; `onHand`; `stockValue`, the value held; `onHandAt:cost` or `onHandAt:retail`). |
| `calls-banking.ts` | `BANK_CALLS`: an account of the chart is registered as a bank account with a `Bank Scope` (the business or a group of it) and an optional `Overdraft Limit` (`getBankAccounts`, `registerBankAccount`, `unregisterBankAccount`); the bank accounts a business banks with (`nominateBankAccount`) and its Cash at Bank accounts for each bank account and currency (`buildBankCurrencyStructure`, `addBankAccount`, which keeps the routing detail and account number); currencies (`addBusinessCurrency`, `setContactCurrency`, `setCurrencyExchangeRate`, `buyCurrency`, `sellCurrency`, `previewTranslation`, `translateToReportingCurrency`, and a location's further `Currencies`: `getLocationCurrencies`, `nominateLocationCurrency`); the cash position (`getCashPosition`: the registered accounts' balances and overdraft limits by currency, and the headroom) and `getCashFlowForecast` (home-currency cash from the registered accounts, what customers owe coming in and what is owed to providers going out on their due dates, and each recurring entry's future occurrences for what they move in those accounts, the lowest balance and the first date it falls below the overdraft limit); and bank reconciliation (`previewReconciliation`, `postBankItems`, `closeReconciliation`). |
| `calls-invoices.ts` | `INVOICE_CALLS`: invoices as the invoice screens read them (`listInvoices`, `getInvoiceById`, each followed by its tax code), written and posted (`createInvoice` from its line items, `postInvoiceById`), the drafts awaiting approval (`listDraftInvoices`, `discardDraftInvoice`), `generateSalesInvoices`, `generatePurchaseOrders`, tax rates (`listTaxRates`, `setTaxRate`, `removeTaxRate`), `getInvoiceOutstanding` (what is left after allocations), `allocatePaymentToInvoice` (kept on the invoice, `Allocations`), receipts and payments staged and posted against the cash in the contact's currency (`stageARReceipt`, `postARReceipt`, `stageAPPayment`, `postAPPayment`), and receipts and payments recorded with their allocation and credit notes in one transaction (`proposeAllocation`, `recordSettlement`, `listCreditNotes`; *Receipts, payments and credit notes*). `RECEIVABLE_CALLS`: an invoice falls due (`dueDate`) its counterparty's `Payment Terms Days` (30 if none) after its date; `getAgedInvoices` lists each posted invoice with something outstanding on a date, its days overdue bucketed by those terms (1–30, 31–60, 61–90, over 90 for 30 days), `getAgedSummary` sums them by counterparty; `getCustomerStatement` gives a customer's invoices and credit notes to a date with what each has been paid (allocations dated by then) and what is owed (`outstandingOn`); `getCounterpartyHistory` every line of a counterparty's posted invoices; `getCreditStatus` a contact's balance against its `Credit Limit`; `getReminderCandidates`, `sendReminder` (the `Reminder Level` goes up, to at most 3) and `resetReminder`; and `getSalesReport`, each posted sales line in a period and the lines summed by a hierarchy of their items. `EINVOICE_CALLS`: `postOnAccountInvoice` (an invoice and its stock movement together: each item line a purchase into, or a sale from, the location on account with the counterparty; any other line to the revenue or expense account and the tax account; the invoice then posted), `exportInvoiceAsEInvoice`, `importEInvoice` and `exportInvoicePdf` (base64), which answers later and so is served by `callCoreAsync`. `getInvoiceById` replies `1` and the invoice. |
| `calls-operations.ts` | `OPERATION_CALLS`: jobs (`createJob`, `issueToJob`, `bookTimeToJob`, `closeJob`, `getJobCards`) and shipping (`listUnshippedDispatches`, `recordShipment`, `markDelivered`); `POS_CALLS`: tills (`getPosTerminals`, `getTerminalDrawers`, `createPosTerminal`) and `completePosSale` (each line sold at its price, else the item's retail price, in the drawer's currency; the change due); `ORDER_CALLS`: `placePurchaseOrder`, `placeSalesOrder`, `getOrderStatus` (the quantity and value not yet delivered), `receiveOrder` (received against a purchase order into a location) and `dispatchOrder` (delivered against a sales order from a location, its cost first in, first out); `RESTOCK_CALLS`: a restock run's picking list (`getRestockPickingList`, `confirmRestockPickedLine`, kept under `Restock Runs`) and `dispatchRestockRun` (its lines transferred), and `getStockMovementReport` (receipts, transfers and sales read from each entry's on-hand lines, with the item's and location's hierarchy values and a sale's revenue). `QUOTATION_CALLS`: a quotation (`createQuotation`) or request for quotation (`createRfq`) is a sales or purchase order placed in draft, the entry marked `Quotation` with its `Direction` (AR or AP), `Quotation Status`, `Unit Price`, `Quantity Quoted`, `Location`, `Description` and `Expiry Date`; `listQuotations`, `markQuotationSent`, `acceptQuotation` (a change of status only: the commitment was made when it was drafted) and `rejectQuotation` (its entry reversed, so the order has nothing left; once accepted it cannot be rejected); and an employee clocked on and off a project (`clockInToProject`, `clockOutOfProject`, `getOpenProjectClock`: the open clock's order, project expense account and when it began). `ASSEMBLY_CALLS`: an item's bill of materials is its recipe's Material lines (`listAssemblyItems`, `getBomComponents`, `setBomComponent`, `deleteBomComponent`), `previewAssembly` and `assembleFromBom`. |
| `calls-businesses.ts` | `BUSINESS_CALLS`: `Create Business` (a business of a business type, its Actual and Budget ledgers, and its own administrator `<business> Admin` with a password shown once) and `getBusinessTypeAccounts` (a business type's chart). |

Outside `core/`: `backend/src/routes/core-call.ts` (`coreCallRouter`) serves `callCoreAsync` over HTTP; `backend/src/password.ts` hashes a password with scrypt and a salt of its own (`hashPassword`) and checks one in constant time (`verifyPassword`), for users and self-registered customers alike; `backend/src/recording.ts` writes down what a user does while they record (`startRecording`, `isRecording`, `recordRequest`, `stopRecording`) as steps the step runner reads; and `backend/scripts/core-api-client.ts` (`CoreApiClient`, `ApiReply`, `CORE_API_VERIFY`, `runStepViaFrontendApi`) is the step runner's client of it.

## Foreign currency (`currency.ts`)

The rules of `docs/multicurrency-design.md`, in the core's own terms: an
account in a
foreign currency is one whose `Unit` is the currency, so `post` already
requires each entry to add up to zero in it, as for any quantity, and a
report reads one unit: `''` (money) for the home currency, the
currency's code for another (`reports.unitFor`; `trialBalance`,
`profitAndLoss` and `balanceSheet` take a `currency`).

- `inCurrency(inst, account, currency)` is an account's sibling in a
  currency, `<name> (<currency>)`, with its item and location;
  `cashIn(inst, currency)` the bank account for it (`Cash and Bank` for
  the home currency, the account under `Cash at Bank` in the currency,
  `Cash at Bank (<currency>)` when there is none). `currencies(inst)`:
  the business's secondary currencies, those of its exchange rates and
  the units of its accounts under `Cash at Bank`.
- A till (`createPosTerminal`, kind `Terminal`, under the location's
  `Terminals`) may take a currency (its `Unit`). `sell` with a `Trade`'s
  `currency` puts the cash, revenue and tax in it; the cost of what is
  sold stays in the currency the stock was bought in. A till may instead
  have a cash drawer for each currency (its `Drawers`, `terminalDrawers`):
  a sale there is in the currency it is paid in (`saleCurrency`; refused
  when the till has no drawer for it).
- Currencies apart from bank accounts: `addCurrency` records a foreign
  currency as traded (the business's `Secondary Currencies`), refusing a
  code that is not three letters, the home currency, or one already
  traded; it opens no account. `addBankAccount` opens `Cash at Bank —
  <bank> (<currency>)` under Cash at Bank, in the currency (Unit) or the
  home currency, any number of them, several in one currency, recording
  a new foreign currency as traded. `bankAccountsIn` lists the accounts
  holding a currency (for the home currency, Cash and Bank first).
- A customer or provider in a foreign currency: `setContactCurrency`
  gives its account that Unit (refused once it has postings);
  `contactCurrency` reads it. `invoices.postInvoice` posts its invoices
  to the revenue or expense and tax accounts' siblings in it
  (`inCurrency`); `receiveFromCustomerSimple` receives into `cashIn` of
  its currency.

Tests (*Testing: Unit*, "Running the tests"):
- "two cash drawers: a till with a drawer for each currency takes the currency each sale is paid in" (`backend/test/core.test.ts`)
- "currencies and bank accounts: a currency traded apart from any bank account; any number of bank accounts, several in one currency" (`backend/test/core.test.ts`)

- Rates (`setExchangeRate`, kind `Exchange Rate`, `<from> in <to>` under
  the business's `Exchange Rates`) hold `Buy Rate` and `Sell Rate` to four
  decimal places as integers.
- `buyCurrency` posts the home bank against `FX Conversion Clearing`
  (the cost) and the currency's bank against its clearing (the
  quantity), the entry marked `Currency Traded`, `Trade Side` `Bought`,
  `Trade Quantity` and `Trade Cost`.
- **What is held of a currency** (`currencyLots`) is every amount that
  came into its bank accounts (the accounts under Cash at Bank in it),
  oldest first, read from their lines: each amount in is a lot at its
  cost in the home currency (a purchase's `Trade Cost`; otherwise its
  entry's `Home Value`; otherwise none), and each amount out takes from
  the oldest lots.
- **A receipt in a foreign currency** (`settlement` for a customer, a
  sale at a till in it) is marked `Home Value` (`homeValue`): the
  amount at the currency's buy rate in the home currency, rounded half
  up, when there is one.
- `sellCurrency` takes from what is held, oldest first, no more than is
  held. Its cost is what the lots cost (a lot with no cost at the price
  it is sold for), and the difference is posted to `FX Gain/Loss`.
- **Paying in a foreign currency with less of it held than the payment**:
  the shortfall is bought first (`coverShortfalls`), at the currency's
  sell rate, as a purchase of it (`buyCurrency`, as `<reference>-FX`),
  its cost the shortfall at that rate rounded half up. The price must
  have been approved: the payment carries the cost it was shown, and is
  refused, giving the shortfall, the rate and the cost, when it does not
  carry that cost; it is refused when there is no sell rate.
  `currencyShortfall` (the currency and the amount to be paid) says what
  is held, the shortfall, the rate and its cost; `entryShortfalls` says
  it for each currency an entry's lines pay out of its bank accounts,
  and `coverShortfalls` buys them all, at one approved cost (each as
  `<reference>-FX-<currency>` when there is more than one). This applies to a
  payment to a provider (`recordSettlement`, side AP, its
  `approvedFxCostMinor`) and to approving a staged entry
  (`postJournalEntry`, its `approvedFxCostMinor`), for each currency
  the entry pays out of.
- `previewTranslation` and `translate` (`TRANSLATE-<ledger>-<date>-<n>`)
  state each foreign currency's net assets, its clearing half left out,
  at its sell rate in `Foreign Net Assets (<currency>)`, the home
  clearing balance and the other side in `Foreign Currency Translation
  Reserve`, posting only what changed.

Over the frontend API: `currencyShortfall`, the border tutorial's steps
(`createPosTerminalSimple`, `setExchangeRateSimple`,
`posSaleAtTerminalSimple`, `buyCurrencySimple`, `sellCurrencySimple`,
`translateToReportingCurrencySimple`), `getBalanceSheet` with a
`currency`, and for its checks `getReportCurrencies`,
`getTrialBalanceByCurrency` and `getAccountBalance`.

Tests (*Testing: Unit*, "Running the tests"):
- "foreign currency: a USD till, USD bought and sold like an item, each currency on its own, the year end translated into the home currency" (`backend/test/core.test.ts`)
- "foreign-currency-shortfall" (`shared-fixtures/tests/foreign-currency-shortfall.csv`, by `make test-steps`)

## Bank reconciliation (`reconcile.ts`)

The statement is read with
`backend/src/bank-statement.ts`: `parseStatement` (a header row, then a
line per transaction; `StatementRow`, `StatementError`),
`classifyStatementLine`, `BANK_ITEM_CATEGORY`, `statementKey`,
`daysBetween` and `MATCH_WINDOW_DAYS`.

- A statement's lines are things (kind `Statement Line`) under the
  business's `Bank Statements`, one folder per account, each with `Date`,
  `Amount`, `Description` and `Reference`; a line already imported is not
  imported again.
- `autoMatch` relates each unmatched line on or before the statement date
  (`Matched`) to an unmatched entry posting the same amount to the account
  within seven days, preferring one whose name or description the
  statement quotes.
- `previewReconciliation` works out the bank's own items (to Bank
  Charges, Interest Received or Paid, or Bank Suspense), the entries
  still unpresented or uncredited, with their age, and the difference.
- `postBankItems` posts the bank's own items as `BANK-<date>-<n>`,
  creating their accounts under their category when the chart has none,
  and matches them to it. `closeReconciliation` refuses while any are
  unposted or the difference is not zero, then records `Reconciled
  <date>` (kind `Reconciliation`) with its `Statement Balance`; lines on
  or before it are never matched again.
- `reconcilableAccounts`: Cash and Bank, and the accounts under Cash at
  Bank.

Over the frontend API: `reconcileBankAccountSimple`,
`closeReconciliationSimple`, `getReconcilableAccounts`,
`importStatement`, and `getReconciliation` (matched, the bank's items
unposted, unpresented, uncredited, the ledger balance, the statement
balance, the difference) for the `reconciliation_closed` check.

Tests (*Testing: Unit*, "Running the tests"):
- "bank reconciliation: the statement matched, the bank's own items posted, the cheque left unpresented, the reconciliation closed" (`backend/test/core.test.ts`)

## Reorder levels (`reorder.ts`)

An item's levels at a location are a relation of the item, `Levels:
<location>`, to the location, holding `Min`, `Max` and `Reorder`
(`setItemLocationLevels`, `itemLevels`). `proposePurchaseOrders` proposes, for each item at or below its reorder level at a
location, enough to bring it to its maximum (twice the reorder level
when it has none), less what is on order for the item (`ops.onOrder`,
shared across locations), in whole packages of its source: its
`Preferred Source` relation, otherwise the first `Source:` recorded.
`generatePurchaseOrders` places each (`ops.placePurchaseOrder`, which
takes a date) as `PO-AUTO-<date>-<n>`.

Over the frontend API: `setItemLocationLevelsSimple`,
`proposePurchaseOrders`, `generatePurchaseOrdersSimple`, and
`addItemSourceSimple`, which marks the preferred source.

Tests (*Testing: Unit*, "Running the tests"):
- "reorder levels: stock at or below its reorder level ordered up to its maximum from its preferred source, in whole packages, once" (`backend/test/core.test.ts`)

## Invoices (`invoices.ts`)

An invoice is a thing (kind `Invoice`) under the business's `Invoices`,
named by its reference, with `Invoice Type` (AR or AP), `Counterparty`,
`Date`, `Source` (manual or pos) and `Status` (draft, posted or void),
and a line per thing billed (kind `Invoice Line`: `Description`,
`Amount`, `Tax`, and where given `Quantity`, `Unit Price` and the
`Item`). `postInvoice` posts a draft once, as the entry of the
same name related to it (`Invoice`): a sale debits the customer and
credits the revenue account and Sales Tax Payable; a purchase credits
the provider and debits the expense account and the tax account.
`discardDraftInvoice` voids a draft; a posted one is refused.

`ops.placeSalesOrder` places a sales order, posted only to counter
accounts; a sale with the order's reference (`Trade.order`) delivers it.
`proposeSalesInvoices` gathers, by customer, the deliveries against
sales orders that no invoice other than a void one carries;
`generateSalesInvoices` writes each as `INV-AUTO-<date>-<n>`, a line
per delivery (`Dispatch`), recorded as posted (`Posted By` the first
delivery) rather than posted again: the delivery already posted the
sale.

Over the frontend API: `createSalesInvoiceSimple`,
`postSalesInvoiceSimple`, `createPurchaseInvoiceSimple`,
`approvePayableSimple`, `listInvoices`, `discardDraftInvoice`,
`dispatchSalesOrderSimple` (a sales order for the service item
`Services`, delivered in full), `proposeSalesInvoices` and
`generateSalesInvoicesSimple`.

Tests (*Testing: Unit*, "Running the tests"):
- "invoices: a draft posted once or discarded; deliveries against sales orders gathered into one invoice per customer, nothing posted twice" (`backend/test/core.test.ts`)

## Receipts, payments and credit notes (`calls-invoices.ts`)

A receipt from a customer (AR) or a payment to a provider (AP) is
recorded with its allocation to the counterparty's invoices in one
transaction (`recordSettlement`), so either all of it is written or
none of it is.

**The proposal.** `proposeAllocation` proposes how an amount settles a
counterparty's posted invoices with something outstanding, the oldest
first (by date, then by id). Their open credit notes are used first:
each invoice in turn takes as much of the remaining credit as it has
outstanding (`credit_minor`). The amount then pays what is left on
each invoice in turn (`allocate_minor`): in full while the amount lasts,
then in part, then nothing. Whatever of the amount is left over is the
overpayment. The proposal changes nothing.

**Recording.** `recordSettlement` (the side, the business, the ledger,
the counterparty, the reference, the amount, the date and a
description, and a line per invoice: its id and the amount allocated to
it) does, in order:

1. posts the entry, named by the reference: a receipt debits the cash
   account in the counterparty's currency and credits the customer; a
   payment debits the provider and credits the cash. An amount that is
   not positive is refused.
2. uses the counterparty's open credit notes on their outstanding
   invoices, exactly as the proposal does, before anything else.
3. allocates the amount as the lines say. With no lines, the proposal
   is used. A line for more than its invoice still has outstanding
   (after the credit notes), for an invoice not posted or not the
   counterparty's, or lines for more than the amount, are refused.
4. writes what is left of the amount, if anything, as a credit note
   for the counterparty: the overpayment.

It replies with the credit used, the amount allocated and the credit
note's reference (or nothing).

**A credit note** is a thing (kind `Credit Note`) under the business's
`Credit Notes`, named `CN-<reference>` after the receipt or payment it
came from, with its `Invoice Type` (AR or AP), `Counterparty`, `Date`,
`Amount` and `Payment` (that reference). It posts nothing: the
overpayment is already on the counterparty's account, a credit a
customer has with the business or a debit with a provider. Used on an
invoice, the use is kept on both: under the invoice's `Allocations`,
named by the credit note, and under the credit note's `Allocations`,
named by the invoice, each with its `Amount` (added to if used on the
same invoice again) and `Date`. What is left of a credit note is its
amount less what has been used. `listCreditNotes` lists a side's
credit notes: reference, counterparty, date, amount, used, open and the
payment.

**An allocation** of a payment is kept on the invoice the same way,
named `<reference>-alloc-<invoice id>`. What an invoice has
outstanding is its total and tax less everything allocated to it,
payments and credit notes alike.

**On the statement.** `getCustomerStatement` lists, with the customer's
posted invoices, their credit notes to the same date: the total is the
credit note's amount as a negative, paid what has been used of it (as a
negative), outstanding what is left (as a negative), and the status
`Credit note`. What is owed is what the invoices have outstanding less
the credit left; it is negative when the business owes the customer.

Over the frontend API: `proposeAllocation`, `recordSettlement` and
`listCreditNotes`.

Tests (*Testing: Unit*, "Running the tests"):
- "overpayment-credit-note" (`shared-fixtures/tests/overpayment-credit-note.csv`, by `make test-steps`)

## Shipping (`shipping.ts`)

A shipment is a thing (kind `Shipment`) under the business's
`Shipments`, named by its delivery (`invoices.orderDeliveries`: a sale
related to an Order, debiting a customer, which `proposeSalesInvoices`
uses too), with its `Carrier`, `Tracking`, `Shipped`, `Freight` and
`Delivered`. `ship` posts freight as `SHIP-<dispatch>`, Freight Out
(opened under Expense) debited and Cash and Bank credited. Over the
frontend API: `shipDispatchSimple`, `markDeliveredSimple` and
`listShipments`.

Tests (*Testing: Unit*, "Running the tests"):
- "shipping" (`shared-fixtures/tests/shipping.csv`, by `make test-steps`)

## Goods & Services (`catalog.ts`)

The catalog reads the business's items (kind `Item`) as what it sells:
goods, or a service (`Storable` no), with `Unit Of Measure`, `Barcode`,
`Retail Price` and its group: its value (`ops.groupOf`, set by
`ops.setGroup`) in an item hierarchy the business names and the caller
passes in. `catalog` lists them by group then name; `findByBarcode`
finds one; `saveCatalogItem` adds or changes one, a field left out left
as it is, a barcode one entry's only, a group refused without its
hierarchy or in a hierarchy of locations. Over the
frontend API: `saveCatalogItem` (the screens'), `saveCatalogItemSimple` (the steps'), `listCatalog` and
`findByBarcode`.

Tests (*Testing: Unit*, "Running the tests"):
- "catalog: goods and services with their group in an item hierarchy of the business, unit, barcode and price; a barcode is one entry only, and a blank field is left as it is" (`backend/test/core.test.ts`)
- "goods-services" (`shared-fixtures/tests/goods-services.csv`, by `make test-steps`)

## Jobs (`jobs.ts`)

A job is a thing (kind `Job`) under the business's `Jobs`, with its
`Status` and `Customer`; its cards are things under it (kind `Job
Card`). `openJob` opens it with its account, `Work in Progress — <job>`
under Work in Progress (an Asset). `issueToJob` books a stores card
through `ops.issueStock`: the item leaves its location at its first-in,
first-out cost, which moves from its inventory account into the job's,
the quantity balanced by the item's `Issued` counter, in one entry.
`bookTime` books a time card at the employee's `Wage Per Hour`, Wages
Payable credited. `job` and `jobs` read them back; `closeJob` moves the
cost to Job Costs (`JOB-<job>-CLOSE`). Over the frontend API:
`openJobSimple`, `issueToJobSimple`, `bookTimeToJobSimple`,
`closeJobSimple` and `listJobs`.

Tests (*Testing: Unit*, "Running the tests"):
- "jobs: stores cards and time cards gather the cost of a job in its own account; closing moves it to Job Costs and takes no more cards" (`backend/test/core.test.ts`)
- "jobs" (`shared-fixtures/tests/jobs.csv`, by `make test-steps`)

## Tax rates (`tax.ts`)

A tax rate is a thing (kind `Tax Rate`) under the business's `Tax
Rates`, with its `Rate` (hundredths of a percent) and `Jurisdiction`;
its account, `<name> Payable`, is opened under Liability when it is
added. `removeTaxRate` marks it `Removed`; adding it again restores it.
An invoice created with a `taxCode` is related to its rate (`Tax
Code`) and taxes each line given no tax at it; `invoices.postInvoice`
given no tax account posts the tax to the rate's account. Over the
frontend API: `addTaxRateSimple`, `createTaxedSalesInvoiceSimple`, and
`listInvoices` with each invoice's `tax_code`.

Tests (*Testing: Unit*, "Running the tests"):
- "tax-rates" (`shared-fixtures/tests/tax-rates.csv`, by `make test-steps`)

## Operations (`ops.ts`)

Configuration records things and their relations:

- Businesses and users: `createBusiness` (`NewBusiness`), `createUser`,
  `userRoles`, `setUserRoles`.
- Banking: `nominateBankAccount`, `buildBankCurrencyStructure`.
- Things: `createLocation` (`NewLocation`), `createItem`, `isStorable`,
  `createContact`, `createEmployee`, `setEmployeeManager`, `createPlant`,
  `ensureSkill`, `tagSkill`, `setItemSource`, `itemSource`.
- Hierarchy: `setGroup`, `groupOf`, `createDepartment`, `deleteDepartment`,
  `setEmployeeDepartment`, `renameByName`.
- Recipes (bills of materials, prototypes, proposals, projects):
  `RecipeLine`, `setLine`, `getLines`, `removeLine` (a line retired),
  `recipeOwner`, `createPrototype`,
  `instantiateProposal`, `acceptProposal`, `scheduleRisk`, `projectMargin`.

Each transaction posts one entry: one event, however many lines, with money
and every quantity unit each adding up to zero on their own.

- Trading: `purchase` and `sell` take a `Trade`. Only the item, the
  quantity and the unit amount are required. With no counterparty the trade
  is for cash; with no location the business does not distinguish its
  places; tax and the order delivered are optional. `payment` settles a
  contact's account.
- Orders: `placePurchaseOrder` and `placeSalesOrder` post only to counter
  accounts, so an order changes nothing the business reports; `onOrder`
  reads what remains.
- Stock: `receiveStock`, `dispatchStock`, `transferStock`, `writeOff`,
  `stockTake`, `openContainer`, `convertSpace`, `storageSpace`, `previewAssembly` (each material an assembly
  would use and its cost, first in, first out; nothing posted), and `assemble` (from a recipe's Material
  lines; *Project Builder*, "Assembling from a bill of materials"). A service item (Storable = no) is refused
  by all of them.
- Cost of stock leaving (a sale's cost of goods sold, a transfer, a
  write-off, stock missing at a count) is first in, first out, per item and
  location, from layers read back from the journal (`stockLayers`,
  `costOf`): each entry that brings quantity into On Hand with value into
  Inventory is one layer, a transfer arrives as the source's layers (its
  `From Location` relation), and stock found at a count is valued at the
  newest layer's unit cost (`costOfFound`).
- The year-end stock take (`stockTake` with `StockTakeOptions.yearEnd`) is
  the count the year's accounts rest on. It is recorded even when it agrees
  with the books (with the count as its `Counted` relation, and marked
  `Year End Count`), values any difference at the average cost held, and
  merges the item's layers at that location into one at their average
  cost.
- The year-end count is per item per location. `stockTakeSheet` lists
  each item at each location (`CountLine`: what the books hold and any
  count confirmed for the date) for a point-of-sale terminal or a phone
  app; `confirmCount` confirms one line, with the number counted or, left
  empty, the books' quantity; `completeYearEndStockTake` is the automatic
  option, confirming every line not yet confirmed at the books' quantity.
  Over the frontend API these are `getStockTakeSheet`, `confirmStockCount`
  and `completeYearEndStockTake`.
- The business trades on in the new ledger while the count is done. A
  year-end count confirmed after the old year was closed and rolled over
  corrects both ledgers: in the old one, the write-off (or write-on) dated
  at the year end, closed to Retained Earnings by a further closing entry
  if the year's books were already closed; in the new one, the same
  quantity and value in its opening stock, dated its opening date, against
  Retained Earnings and the quantity brought forward, so the new year's
  profit is untouched. `rollover` records the link: the old ledger's
  `Carried Forward To` relation and the new ledger's `Opened On`.
- People and plant: `clockInToProject`, `clockOutOfProject`, `clockPlantIn`,
  `clockPlantOut`, and `payWages` (returning a `Payslip`). The Medicare levy
  and superannuation rates are relations of the business, defaulting to the
  statutory figures.
- Corrections and period end: `reverseEntry`, `lockLedger`, `closeBooks`
  (its lines from `closingLines`), `createLedger`, `rollover`
  (`previewRollover` works it out and keeps nothing). Each ledger has its own accounts; `rollover`
  carries balances forward as the new ledger's opening entry, in which each
  item's stock at each location arrives as one layer at its average cost:
  the cost the year-end stock take established.

The `Labour` and `Plant Hire` service items are created the first time
they are needed.

## The frontend API

The core is reached through one endpoint and the same plain-text protocol
the frontends already speak to `/api/call`:

```
request   functionName,value1,value2,...     one CSV line, positional;
          further lines are line items        (a call's `lines`)
reply     ok,value1,value2,...               a single result
          ok\n<CSV table with header row>    a list
          error,message                      400 refused, 401 not signed in,
                                             404 not found, 500 anything else
```

`login,username,password` replies `ok,<token>,…`; every other call sends
`Authorization: Bearer <token>`. The token's session holds the user, the
business and the ledger: the three globals of the instance that serves each
call, so an operation never receives them. `selectBusiness` and
`switchSession` change them; `whoAmI` reports them; `logout` ends the
session. A form that still carries a business or ledger field uses it only
to choose which of the user's instances serves that one call; left empty,
the session's are used.

Each entry of `CORE_CALLS` lists its `params` in the order of its screen's
fields in `shared-fixtures/screens.csv` (checked by a unit test). Reads
(`exists`, `getTrialBalance`, `getProfitAndLoss`, `getBalanceSheet`,
`getProfitAndLossByAxis`, `getInventoryListing`, `getUserRoles`,
`getRecipeLines`, `getProject`, `getEntry`, `getItemSource`, `getGroup`,
`getTranslation`, `getStockTakeSheet`) are calls like any other. The
year-end count is confirmed with `confirmStockCount` (an empty count
confirms the books' quantity) and `completeYearEndStockTake` (the
automatic option).

The server (`backend/src/server.ts`) mounts it at `/api/call`, beside
`/api/health` (the running version). `PORT` sets the server's port
(default 3001).

## Running it

The step runner drives every core step through the frontend API, exactly
as a frontend would: session screens become `login`, `selectBusiness` and
`switchSession`; data screens call their `api_function` with the step's
values; every verify (`CORE_API_VERIFY`) is answered by API reads. By
default the calls go to `callCoreAsync` in-process; with `STEP_RUNNER_API_URL`
set they go over HTTP to a running server.

- `make test-e2e-tutorials` runs the Retail, Manufacturing, Project
  Builder and Border Trading fixtures on the core through the in-process
  API. This is the default for `test-e2e-tutorial`,
  `test-e2e-manufacturing-tutorial`, `test-e2e-project-builder-tutorial`
  and `test-e2e-border-tutorial`.
- `make test-e2e-tutorials-http` starts a backend on `CORE_HTTP_PORT`
  (default 3101), runs the same fixtures over HTTP, and stops the server.

The core keeps its own database, `backend/data/core.sqlite`, removed by
`make reset-db`. A run with any failed step exits non-zero.

The languages, the menu and the types of contacts (with each type's
header account), locations, addresses, phones and contact people are
application data (`application/application.entities`), loaded at
installation with the business types (`APPLICATION_BRANCHES`); the
translations are the vocabulary's `Translation: <language>` relations.

## Steps only the tests use

Besides the screens' calls, the core serves calls only the steps use
(each a screen of `shared-fixtures/screens.csv` with no page of its own),
among them `approveStagedEntrySimple`, `stagePaymentSimple`,
`setEmployeeSalarySimple` and `setItemStorageOriginSimple`;
`setTranslationSimple` and `createEntitySimple` change the vocabulary as
the Translations screen does (`addWord`: the application's own in the
Global Business, else the business's); and `Check Entity Exists` finds a
ledger by name. Menu access by role, and translations beyond one relation
per language, are not served.

## Tests

Tests (*Testing: Unit*, "Running the tests"):
- "the ice trader: a business, one item, and two entries" (`backend/test/core.test.ts`)
- "the null product is one simple posting account under a header" (`backend/test/core.test.ts`)
- "using locations adds the second dimension, and nothing else changes" (`backend/test/core.test.ts`)
- "the Global Business creates businesses and never trades" (`backend/test/core.test.ts`)
- "users and roles belong to a business" (`backend/test/core.test.ts`)
- "user-roles-change-again" (`shared-fixtures/tests/user-roles-change-again.csv`): a user's roles changed again and again, through `setUserRolesApi`
- "lookup is local first; renaming is renaming the local instance" (`backend/test/core.test.ts`)
- "a relation holds a value, another entity, or yes; setting one touches no other" (`backend/test/core.test.ts`)
- "an entry must add up to zero within each unit, and a refused entry leaves nothing behind" (`backend/test/core.test.ts`)
- "the journal holds only the entry and its date, the account and the amount" (`backend/test/core.test.ts`)
- "an entry cannot name an account of another business or ledger" (`backend/test/core.test.ts`)
- "a locked ledger refuses dates on or before the lock" (`backend/test/core.test.ts`)
- "a service item is ordered and sold, never stocked" (`backend/test/core.test.ts`)
- "buying and selling on credit, tax, and payment" (`backend/test/core.test.ts`)
- "an order is a commitment; a delivery related to it releases it" (`backend/test/core.test.ts`)
- "write-off, stock-take and reversal" (`backend/test/core.test.ts`)
- "stock leaves first in, first out, at the cost each receipt was bought at" (`backend/test/core.test.ts`)
- "the year-end stock take averages the cost of what is held, and the new ledger starts from it" (`backend/test/core.test.ts`)
- "the year-end count is per item per location, confirmed by hand or automatically" (`backend/test/core.test.ts`)
- "a count confirmed after the new year opened corrects both ledgers" (`backend/test/core.test.ts`)
- "wages: hourly or salaried, with the two rates as relations of the business" (`backend/test/core.test.ts`)
- "closing the books, then a new ledger with its own accounts" (`backend/test/core.test.ts`)
- "copy makes an independent instance of a prototype" (`backend/test/core.test.ts`)
- "reopening the store rebuilds the same state from the two tables" (`backend/test/core.test.ts`)
- "the frontend API refuses a call without a session, an unknown function, and a wrong password" (`backend/test/core-api.test.ts`)
- "the session holds the user, the business and the ledger; a form never has to send them" (`backend/test/core-api.test.ts`)
- "every function's values are in the order of its screen's fields in screens.csv" (`backend/test/core-api.test.ts`)
