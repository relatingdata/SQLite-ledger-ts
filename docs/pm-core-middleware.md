# The Core Middleware

The middleware is the layer that turns a form into rows in two stores,
using four calls: the core, one Erlang file (`core/core.erl`, "The core
in Erlang", below), and on it the application's own code, its Functions,
Posting rules and Calls, kept as LFE in `application/application.entities`
and compiled when the backend starts (`server/`, "The backend"). The
backend serves every screen of the web and terminal frontends, and the
step runner drives every test and tutorial through it.

## The design in one page

**Two stores, and nothing else** (the schema in `core/core.erl`):

- `entities` holds every thing and every relation of a thing: an id, a
  name, a parent, an optional relation to another entity, who wrote the
  row and when. It is append-only; a change is a newer row for the same id.
- The journal holds every amount. The header (`journal`) has the entry and
  its date. Each line (`journal_line`) has the entry, the account and the
  amount. Business, ledger, reference, description, user, reversal and
  recurrence are not columns: they are entities, or relations of entities.

SQLite is the only record: every read is a query. A whole tree is read
in one (`core:subtree`), and a read a page makes several times over is
kept until anything is written (`server:remembered`, the core's
`stamp`).

**Three globals.** `core:instance(Core, User, Business, Ledger)` returns
an instance (`instance`; a call's is `inst`, from its session). The
user, the business and the ledger are fixed for its life and are never
passed to an operation. Every row written is stamped with the user;
every name is looked up inside the business; every account and entry lives
inside the ledger.

**One rule for relations.** Everything recorded about a thing is a
relation: a child of the thing, named after the relation, whose relation
column holds its target. The `Target` is a value (a child of the relation
whose name is the value), another entity, or the entity `Active` for yes.

**Four calls** on an instance: `core:create(I, Name, Parent)`,
`core:relate(I, Thing, Relation, Target)`, `core:copy(I, Prototype, Under)`
and `core:post(I, Reference, Lines, Options)`. `post` refuses an entry in the Global
Business, on or before the ledger's `Locked Through` date, naming an
account outside the instance's ledger, whose lines do not add up to zero
within each unit, or whose reference the ledger already has. A refusal is
thrown as `refused` (`refuse`); a missing name as `not_found`
(`not-found`).

**Global first, local on first use.** `Application` sits beside
`Businesses` and holds the prototypes and defaults: vocabulary, menus,
roles, contact types, hierarchy prototypes and the chart of
accounts. A lookup (`lookup`) tries the business first and then
Application, and creates nothing. The first write makes a local instance
related `Instance Of` to the global one (`localise`, `chart-account`).
Renaming is a local instance under the new name (`rename-thing`), so a
business can show "Income Statement" for "Profit and Loss Statement".

**Business types are the charts of accounts, and are application data.**
The business types (Sole Trader, Partnership, Pty Ltd Company,
Incorporated Company) are in `application/application.entities` under
`Business Types`, each holding its own chart of accounts, never in the
code: the loader (`loader:load`) writes them into `Application` with
the rest of the file. A business's chart is its business type
(`chart-root`), Sole Trader when created without one. They differ in equity: a sole trader's Owner's Capital and
Owner's Drawings, a partnership's Partners' Capital, Current Accounts and
Drawings, a company's Share Capital, Reserves and Dividends; each has
Retained Earnings, which the year-end close posts to, and the four headers
the operations post under (`Header`), marked `(Header . yes)`.

**The Global Business** (`global-business`) exists from installation with
its own `admin` user and Administrator role. It is the only place a
business can be created from, it has no ledger, and it never trades.
Users and roles belong to a business; there is none above the businesses.

**Mandatory headers and the minimal Cartesian product.** Four header
accounts are mandatory in every business: Sales Revenue, Cost of Goods
Sold, Inventory and Write-offs. A header is a total account: it is
never posted to, and `getAccounts` gives it `postable` false. Under
each is `Miscellaneous` (`miscellaneous`), the null product, then the
Cartesian product of the business's dimensions (`product-dimensions`),
nested in this order: the Location, the Item, then each hierarchy a
product shape names (`shape-hierarchies`), which tells one of an item
apart from another (a Size, a Container, a Temperature: themselves a
Cartesian product). The account of a location and an item, with its
shape's values, is the fundamental account of Sales Revenue, Cost of
Goods Sold and Inventory; everything else is built on top of it in
reports and names. The business's other hierarchies of locations and
items (a Division, a Category) and its profit centers are not levels
of the chart: the reports group the accounts by them (`axis-value`:
the account's item's or location's value, or its item's profit center),
so income, cost of goods sold and stock can be compared at any level,
in as many statements as are wanted. A hierarchy a shape names tells
apart: a posting gives its value (a combination: `completePosSale`'s
and `receiveIntoStorageStock`'s shape and values), an item's or
location's own value when it has one (`normal-product`), else
Miscellaneous. A dimension the business has nothing of drops out. Each
value but the last is a total account (`product-total`, `Header`, its
`Total Of` the dimension); the last is the product's own account
(`leaf-name`): Sales Revenue › Main Street › Umbrella › Large. A
hierarchy a posting gives that is no dimension (a lot's) is part of the
account's name, each name once (`distinct-names`, in `product-name` and
`leaf-name`: a component named the same as an earlier one is left out).

On the statements a product account is shown by what sets its price
(`combination-name`, kept as its `Combination`): the item, then its
values of the hierarchies the business's product shapes name, in the
shapes' order (`shape-hierarchies`: brand, size, style), each once:
*Umbrella — Large*. Its location, categories and profit center are not
in the line's name; the statement's tree it is nested in says them
(*Write-offs › Pier › Umbrella › Large*), since where a sale
happened is plain to whoever reads it, and what tells the items apart is
not. A product with no item is shown by its `product-name`. Only the
name is short: the account is still related to every value (its
`Dimensions`), which is how it is found (`same-product?`) and reported
along each axis. Two accounts can share a line's name (the same umbrella
at two locations); the tree tells them apart.

There is one account per product, never a tag on a journal line, and
it is created by the first posting that needs it, by hand or by an
operation (`product-under`, which finds it anywhere under the header,
`find-product-account`, else opens it and the totals above it,
`open-product`). Until then the chart shows it, and each total above
it, as **virtual** (`virtual-products`, `virtual-paths`,
`combinations`): `getAccounts` lists, after each mandatory header,
Miscellaneous and, for each location and item, every path not opened
under it, with `virtual` true: a classing hierarchy its own value or
Miscellaneous, a telling-apart one its own value or every value. The chart's own accounts not opened yet are virtual
too. On the Chart of Accounts screen a virtual account is tagged
*virtual* and choosing it shows nothing.

A posting by hand names an account (`account-named`). `getAccounts`
gives each account the name a posting by hand gives it, `post_as`
(`post-as`), and its names from its type down, `path`, both joined by
` › ` (`path-separator`). A header's name reaches its Miscellaneous
(the journal offers it as *Header — Miscellaneous*); anything else
under a header is reached by its path from the header, virtual or not
(`account-at-path`: the account opened, else the product its names
give, `path-product`, opened now); a total is refused. The search by
a bare name does not look under a header (`find-account-named`), so
the Expense account called Miscellaneous is still the one its name
reaches. On a statement's lines (the Trial Balance, the Balance Sheet,
the Profit and Loss) a product's account is named by its item and shape
values, its `Combination` (`statement-name`, `combination-name`):
Umbrella — Large, so the nested accounts read as one line each; the
statements' trees keep the nesting, and with it the location,
categories and profit center.

**Storage.** A location's storage is kept in accounts too, one per
storage space: a combination of values of hierarchies the business
defines (`as-space`), High or Low, Inside or Outside, or any Cartesian
product of any number of such factors. No hierarchy, value or space is
built in. The spaces a location can have (`storage-spaces`) are every
combination of each product shape's hierarchies, and any other
combination a capacity was set in. A space's account is `Capacity
Installed` for the location and those values, with `Capacity
Remaining` and `Capacity Occupied` beside it, in the session's ledger
or else Actual (`storage-instance`), its unit `SPACE-` and its values
(`space-unit`). Setting a capacity (`setStorageCapacity`, the
*Storage Capacity* form on Locations, `define-capacity`) posts the
change (`storage-definition`), which opens them; `location-capacity`
reads it back, undefined while the account is virtual. A movement of a
product into or out of a location (`movement-space`) takes or frees
each space set there whose values the product has, given by the
movement or its item's own (a tag); opening containers
(`openStorageContainer`) frees the space of the container's value and
takes the space of what it held, both values of the hierarchy it names.
`convertStorageSpace` converts free space from one space into another
at the rate between their units. The stock listing marks a location
over capacity in each space whose Remaining is below zero. An item's
`kept_in` (`kept-in`) is its own values of the product shapes'
hierarchies, which the sale and purchase lines show. `getAccounts`
lists storage after the five statement types (`storage-rows`):
Storage, each location, and under it each space nested by its values,
`type` Storage, virtual until set, never posted to by hand.

Quantities live beside the money under
`Quantities` (`quantity-account`), in the item's own unit, and
commitments under `Memorandum` (`memo-account`); neither appears on a
statement. `account-types` names the five statement types.

Tested by:

- "each mandatory header is a total account over Miscellaneous and the Cartesian products, virtual until the first posting to each" (`backend/test/core-api.test.ts`)
- "the fundamental product account is a location and an item, then what tells items apart (a Cartesian product); divisions and categories are reported on top; any of them opens on its first posting, by hand or not" (`backend/test/core-api.test.ts`)
- "a location's storage is an account per space, any combination of hierarchies' values, virtual until its capacity is set" (`backend/test/core-api.test.ts`)
- "a lot is a value of a hierarchy the business names, the expiring lots report finds it by its expiration date, and stock is used from the lot that expires first" (`backend/test/core-api.test.ts`)
- "pay is the business's own pay items: withholdings and on-costs by rate or scale, each cost once, direct with the time booked to a job and the rest indirect" (`backend/test/core-api.test.ts`)
- "a payroll prototype makes a country's or a province's pay items, accounts and payees the business's own" (`backend/test/core-api.test.ts`)
- "payroll-prototype" (`shared-fixtures/tests/payroll-prototype.csv`)

## The core in Erlang (`core/core.erl`)

The core is one file implementing the core calls, in Erlang, with
SQLite: `core/core.erl`. What is built on it (operations, reports, the
calls the screens make) is entity data run on those calls: the
entities' LFE (*The backend*, below). SQLite is reached through esqlite 0.10.0, which
`core/fetch_deps.sh` fetches and builds with SQLite compiled in
(`make core-erlang`).

- **Opening.** `core:open(Path)` opens or creates the database, with
  `Root` and `Active`; `core:close(Core)`. `core:instance(Core, User,
  Business, Ledger)` is an instance: the user must be a user of the
  business and not retired, and the ledger must exist (none for the
  Global Business); otherwise `{not_found, Message}` is thrown.
  `core:installer(Core)` is the installation's
  own instance, in no business and no ledger.
- **The four writes**, each one transaction on an instance, stamped with
  its user: `create(I, Name, Parent)` (get-or-create), `relate(I, Thing,
  Relation, Target)` (a value as a binary, an entity by its id, `true` for
  Active, `false` or `null` for none), `copy(I, Prototype, Under)` (a
  relation to one of the prototype's own children repointed at the copy),
  and `post(I, Reference, [{Account, Amount}], #{date, relations})`, which
  adds lines to one account together, leaves out a line of nothing, and
  throws `{refused, Message}`: in the Global
  Business or for the installer, on or before the ledger's `Locked
  Through`, for an account outside the ledger, when the lines do not add
  up to zero within each unit (an account's own `Unit`, else its
  prototype's), and for a reference the ledger already has. A refused
  write leaves nothing behind.
- **The reads**, on the core or an instance: `get` (an entity as it is
  now, `#{id, name, parent, relation}`), `child`, `children`, `related`,
  `value`, `kind_of`, `within`, `subtree` (a whole tree, in one query),
  `history` (every version of an entity and of each entity under it, in
  the order written, each `#{id, name, parent, relation, by, at}`: what
  `getEntityHistory` shows, through `entity-history`, as when, by whom,
  what and its value, a relation's first empty version and things under
  it with a Kind of their own left out),
  and on the journal `entry_lines`, `account_lines`, `balance` and `sums`
  (by date range, leaving out some entries); `root` and `active` (the
  ids of Root and Active, kept from opening) and `stamp` (the last
  entity row and journal line written).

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

The backend: the Erlang core,
the application's entities loaded into it when it starts, and the calls
the screens make written as LFE code inside those entities. `make
backend-erlang` runs it (`PORT`, `CORE_DB_PATH`, `APPLICATION_ENTITIES`).
It serves the same protocol, so the frontends do not change. Every call
the screens and the step runner make is one of its Calls (all 386 the
TypeScript backend it replaced served, and `createRecurringJournalSimple`),
so every standalone test and the four tutorials pass on it (`make
test-steps-erlang`).

While a user records (`startRecording`, `stopRecording`,
`getRecordingStatus`), `server.erl` writes each call of theirs that
succeeded and changed something to `<user>.recording` as a step the
step runner replays: the screen it came from (its `X-Screen-Name`
header) or the API, the call's name, values and lines (*Debugging*,
"Recording and replaying"). Making a user inactive ends their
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
- **`server/server.erl`** (`server:main`) serves `POST /api/call`, the one
  wire format (the running version too is a call, `getHealth`), on a plain HTTP/1.1 server of its own (gen_tcp, a process per connection, answering CORS preflights), keeps the sessions in an ETS table
  (`put_session`, `drop_session`), and writes each value of a reply as
  one field of the protocol's CSV (`field`).
- **A read changes nothing.**
  - **Which calls are reads.** A call whose name is `get` or `list` and a
    capital only reads, and so does one that declares
    `(Changes . nothing)` (the loader keeps these in `read_calls`).
  - **How the server holds them to it.** `server.erl` runs such a call as
    one transaction (`core:transaction`). It refuses the call if the
    core's stamp has moved on by its end, which takes back all it wrote.
    Whenever one fails, refused or not, the reads kept by `remembered`
    are forgotten (`invoke`, `reads`).
  - **Previews.** A preview declares `(Changes . discarded)`
    (`dry_calls`). It runs as one transaction that is always taken back,
    so it shows what it would do and keeps nothing: `previewTranslation`,
    `previewReconciliation`, `previewAssembly`, `previewCloseBooks`,
    `getReconciliation`.
  - **Registers made with their owners.** So a read never has to make an
    account, a branch or a posting:
    - each business has its registers from its making
      (`make-business-branches`: Asset Classes, Bank Statements, Benefit
      Categories, Checklists, Income Tax, Inspections, Instruments,
      Nonconformances, Price Lists, Profit Centers, Profit Shares,
      Projects, Restock Runs, Shipping Methods, Stock Takes);
    - each ledger has its registers from its making
      (`make-ledger-registers`: Accounts, Accruals, Fixed Assets, Fringe
      Benefits, Expense Claims, Landed Costs, Loans, Prepayments,
      Recurring Journals, Staged);
    - reads find what they need without making it
      (`existing-accounts-root`, `existing-chart-account`,
      `existing-cash-at-bank`, `existing-contact-account`, `things-in`,
      `value-in`).
  - **What falls due.** The system posts it each day: `server.erl` makes
    the call `postAllDue`, with no session (it refuses any user's), when
    it starts and on each new day in UTC (`daily`, checked hourly). It
    posts what is due in every business and ledger as the system
    (`core:system`), each ledger on its own: one that fails is logged and
    tried again the next day, and the others are posted (D-8).
  - **Tests.**
    - "D-8: a read changes nothing, so none is recorded: a contact's credit status, the cash flow forecast, a currency shortfall, the reports and the listings that posted what had fallen due; that is posted by the system each day" (`backend/test/core-api.test.ts`)
    - "no call named get or list, nor any declared to change nothing, changes a business just made, called with blank values or the business's own names (D-8, review 1 of the defect lifecycle)" (`backend/test/core-api.test.ts`)
  - **What the reads return.** Each read the sweep made is also tested for what it gives back, from a business set up for it:
    - "the installation's reference reads: its version, languages, roles, business types and their charts, vocabulary, contact person types and FBT prototypes" (`backend/test/core-api.test.ts`)
    - "a business's set-up reads: its ledgers and periods, users, tax codes, asset classes, benefit categories, address bindings, shapes, people, tills, hierarchies, items, contacts and banks" (`backend/test/core-api.test.ts`)
    - "a business's trading reads: what is owed and its history, an allocation, an invoice, the sales and stock movement reports, stock below reorder, bills of materials, a job's cards, dispatches, staged payments, a reconciliation and a journal entry" (`backend/test/core-api.test.ts`)
    - "D-9: the trial balance and profit and loss of two ledgers are compared, once each has postings" (`backend/test/core-api.test.ts`)
    - "D-10: an assembly's preview costs its materials where they are held" (`backend/test/core-api.test.ts`)
    - "D-11: an item's place at a location is kept, and the stock take and the restock picking list walk the places in the business's own order" (`backend/test/core-api.test.ts`)
    - "D-12: the stock movement report shows only what was received, moved and sold, not stock used or written off" (`backend/test/core-api.test.ts`)

Passwords are hashed with PBKDF2-SHA256 (`hash-password`,
`verify-password`); the installed administrator's hash is in the file.

### Posting rules

A posting rule says which accounts an event debits and credits, and by
how much, as data the loader compiles (`loader:posting`). Every journal
entry the Erlang backend posts is posted by one: the loader refuses to
compile a function (other than `post`, which the rules call) or a call
that posts directly, naming it (`loader:only_rules_post`). Each rule
says it posted once its posting is made (`loader:posted`): with `POSTING_RULES_LOG` set,
its name is written to that file, a line each time (its folder made
when missing; a write that fails fails the posting), which is how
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
| `(book FORM)` | the book the entry is numbered in: `MAN`, `SAL`, `PUR`, `REC`, `PAY`, `STK`, `PRL` or `ADJ`; required, the loader refusing a rule without one (`loader:posting/3`) |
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

Tested by "each journal entry is numbered in its book: manual, sales,
purchases, receipts, payments, stock, payroll or adjustments, in
sequence with no gaps" and "the code is refused if any posting rule
names no book, so every entry is numbered in one"
(`backend/test/core-api.test.ts`).

`post` numbers each entry next in its book in the ledger
(`book-number`: `SAL-000 000 123`), keeping it on the entry as `Number`
and the last of each book on the ledger as `Last <book>`; as it is
written in the posting's transaction, a posting refused rolls its
number back, so a book has no gaps. `entry` finds an entry by its own
reference or by its number; `entry-summary` (the journal list) gives
the number as the reference and the own reference as the description
where there is none. A rule that serves two books says which from its
own fields: an invoice or an on-account posting by its side (AR: SAL,
AP: PUR), a settlement by its side (REC or PAY), a cash sale or
purchase with a counterparty as SAL or PUR, the bank's own items by
whether the bank account gains.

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
| `quality-move` | from, to (products, a lot's dimension kept), quantity, reference \| date | the destination's On Hand the quantity; for stock not kept in lots, its Inventory the cost | the source's |
| `quality-scrap` | of (the product, its lot when kept in lots), quantity, reference \| date | Written Off the quantity; for stock not kept in lots, Write-offs the cost | On Hand the quantity; Inventory the cost |
| `supplier-return` | of, quantity, supplier, reference \| date | Returned the quantity; for stock not kept in lots, the supplier the cost and the tax claimed on it (the item's tax code) | On Hand the quantity; Inventory the cost; the tax code's account the tax claimed |
| `lot-consumption` | of (the product with its lot), quantity, reference \| date | Consumed the quantity | the lot's On Hand the quantity (no money: lots are received as a quantity) |
| `stock-issue` | item, location, quantity, into (an account), reference \| date | Issued the quantity; the account the cost | On Hand the quantity; Inventory the cost |
| `order` | side (purchase or sales), reference, counterparty, item, quantity, value \| date | the order counter accounts (`order-lines`): nothing is owed yet | |
| `wages` | employee, gross, direct, items \| paid, wages-account | the wages account the gross less the direct part; the employee each withholding; each on-cost's direct share to the accounts the time was charged to and the rest to its expense account; when paid, the employee the net | the employee the gross less the direct part; each pay item's payee (or payable account) its amount; when paid, Cash and Bank the net |
| `landed-cost` | reference, lines, invoice \| date | each good's Inventory account its share of what is on hand, its Cost of Goods Sold account the rest (`land-cost`) | Landed Costs |
| `freight` | dispatch, freight \| date | Freight Out (opened under Expense) | Cash and Bank |
| `time-card` | job, cost, employee, reference \| date | the job's Work in Progress (a direct cost) | the employee (what they are owed) |
| `job-close` | job, cost \| date | Job Costs (opened under Expense) | the job's Work in Progress |
| `assembly` | assembly, quantity, from, to \| reference (`ASSEMBLY-…`), date | the assembly's On Hand at the destination the quantity and Inventory the materials' cost; each material's Assembled | each material's On Hand at the source and Inventory its cost; the assembly's Assembled |
| `container-opening` | location, item, from, containers, to, units | the space of what was inside (to) taken up | the containers' space (from) freed |
| `currency-purchase` | currency, quantity, total \| date | the currency's cash the quantity; the home currency's clearing account the total | the home cash the total; the currency's clearing account the quantity |
| `currency-sale` | the same | the home cash the total; the currency's clearing account the quantity | the currency's cash the quantity; the home clearing account the cost; FX Gain/Loss (opened under Income) the gain |
| `clocking-on` | resource, rate, service, expense | the order counter accounts for an hour of the service item at the rate | |
| `clocking-off` | order, resource, cost, hours, payee | the project's expense account the cost | the payee the cost; the order released |
| `proposal` | reference, prototype, client, item, total \| date, target | the order counter accounts: a sales order for the item at the total, a draft | |
| `proposal-change` | proposal, item, change \| date | the order counter accounts: the order's value moved by the change | |
| `proposal-acceptance` | proposal, client, item, total \| date | the client the total | Sales Revenue the total; the order released, with each change |
| `on-account` | side, counterparty, amount, tax, reference, invoice \| revenue-account, tax-account, date | a sale (AR): the customer, amount and tax; a purchase (AP): the expense account (Expense if none) and the tax account | a sale: the revenue account (Sales Revenue if none) the amount and the tax account (Sales Tax Payable if none) the tax; a purchase: the provider |
| `count` | of, counted, difference, value, year-end \| reference, date | On Hand the difference; Inventory the value | Count Adjustment the difference; Write-offs the value |
| `closing` | as-of, retained | each income and expense account's balance, closed (`closing-lines`) to the retained earnings account | |
| `closing-correction` | correction, of, value, closed-on | Write-offs the value | Retained Earnings the value |
| `opening` | as-of, lines, carried-from | every balance carried into the new ledger (`rollover`'s lines) | |
| `carried-adjustment` | reference, lines, date, carried-from | in the next ledger: each balance sheet line of an entry posted late in the earlier one, to the same account (`mirror`) | Retained Earnings its income and expense (`carry-late`) |
| `spend-posting` | reference, source, expense, cost, tax-account, claimable, gross, date, description, relations | the expense its cost, the tax account the claimable tax | the card or float the whole (`spend`) |
| `petty-cash-top-up` | reference, float, bank, amount, date | the float | the bank (`top-up`) |
| `claim-reimbursement` | reference, claims, bank, amount, date | the employee's Expense Claims account | the bank (`reimburseEmployee`) |
| `card-payment` | reference, card, bank, amount, date | the card | the bank (`payCreditCard`) |
| `accrual` | reference, debit-account, credit-account, amount, date \| description | an accrued expense, or Accrued Income | Accrued Expenses, or the income accrued (`accrue`) |
| `opening-correction` | correction, of, difference, value, opened-on, carried-from | in the new ledger: On Hand the difference; Inventory the value | Brought Forward the difference; Retained Earnings the value |
| `reversal` | entry \| date | every line of the entry, negated | |
| `staged-entry` | reference, lines \| date, description | each staged line, its account by name | |
| `recurring-occurrence` | reference, lines, date, template \| description | each line of the recurring journal, its account by name; related to the journal | |
| `bank-items` | account, statement-date, postings | the bank's own items on a statement, each to the bank account or its category's account | |
| `translation` | date, postings | foreign balances translated into the reporting currency (`preview-translation`) | |
| `space-conversion` | location, from, to, quantity, to-quantity \| reference | the first tier's Installed the quantity; the second's Remaining what it converts to | the first tier's Remaining; the second's Installed |
| `storage-definition` | location, space, delta | the space's Remaining the change | its Installed |

`invoicing` posts under the invoice's reference and date; for a
counterparty in a foreign currency the account and the tax account are
their siblings in that currency, and with no tax account it uses the
invoice's tax rate's account, or Sales Tax Payable. `post-invoice`
refuses an invoice that is not a draft, posts it with `invoicing` and
marks it posted. The stock rules refuse an item that is not stock and a
quantity that is not positive; those that take stock away refuse more
than the location holds; `stock-transfer` moves stock between any two
locations, carrying its first-in, first-out layers to the destination. The cost is the first-in, first-out cost of what
leaves (`cost-of`).

`stock-issue` returns the cost it issued. `order` relates the entry
to the counterparty and the item, with its `Status` placed. `wages`
posts what `pay-wages` works out, as `WAGES-…`, and returns
`#(Gross Withheld On-costs Net)`. `pay-wages` pays by the hour (the
employee's `Wage Per Hour` times the hours, which must be given) or a
pay period of salary (`Salary Per Year` over the business's `Pay Periods
Per Year`, `pay-periods`, no hours), refusing an employee with neither.
The direct part is the time booked to jobs (`time-card`) and projects
(`clock-off`) since the employee was last paid (`note-direct`,
`unpaid-direct`, `clear-direct`): each a cost of what it was booked to
and owed to the employee when booked, so the pay charges only the rest
to the wages account (indirect), and refuses a pay smaller than the
time booked. Each of the business's pay items (`pay-items`,
`pay-items-for`: everyone's, or those for a value of a hierarchy the
employee is in) comes to its `Rate` percent of the gross, or its
progressive `Scale` (`scale-amount`: From:Percent brackets) on the
gross over a year (`Over` Pay: times the pay periods, then divided by
them), or cumulatively on the employee's or the business's year to date
in this ledger (`Employee year to date`, `Business year to date`: `ytd`,
`ytd-key`, `note-pay-item`, what it has come to so far taken off; a wage
base or a threshold is a bracket of the scale), rounding half up
(`pay-item-amount`). A
`Withholding` (income tax, a levy) is taken from what the employee is
owed, a `Pre-tax` item (salary sacrificed before tax) from the gross
before the withholdings are worked out on what is left; an `On-cost` (superannuation, payroll tax) is charged in the same
direct and indirect shares as the wage (`pay-item-lines`); each is owed
to its payee's own account, else its payable account (`pay-item-payable`,
`pay-account`). Nothing about income tax, levies, superannuation or
payroll tax is built in: a business makes its own (`setPayItem`,
`set-pay-item`, `listPayItems`, `removePayItem`, `setPayPeriods`,
`getPayPeriods`), or starts from a **payroll prototype**.

The payroll prototypes are application data (`Payroll Prototypes`, each
a `Payroll Prototype` of `Pay Item`s with their relations, its `Country`,
the one it `Extends`, its `Pay Periods Per Year` and the `Source` of its
figures): Australia (PAYG withholding by the 2026-27 scale, with and
without the tax-free threshold, the Medicare levy and its low-income
band, the superannuation guarantee) and each state's and territory's
payroll tax; the United States (federal withholding by filing status,
Social Security to its wage base, Medicare and its additional rate,
FUTA), California and Texas; Canada (federal tax, CPP and CPP2, EI, each
employer share), Ontario (with its employer health tax), British
Columbia and Alberta. A threshold that tapers is the bracket that gives
the same tax; what a scale cannot say (a rate that depends on total
wages, a surtax, a credit other than the basic personal amount) is
named in the prototype's Source. `listPayrollPrototypes`
(`payroll-prototypes`) lists them; `applyPayrollPrototype`
(`apply-payroll-prototype`) makes one's items the business's own, the
one it extends first, each payee a provider and each hierarchy an item
applies to one of contacts with its value (an employee's filing status,
whether they claim the tax-free threshold), and its pay periods the
business's unless it has its own; `savePayrollPrototype`
(`save-payroll-prototype`) saves a business's items as a new one.

`freight` posts `SHIP-<dispatch>` (`ship`, *Shipping*),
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
`proposal-acceptance` (as `<reference>-ACCEPTED`). `addQuotationLine`
(`add-proposal-line`) adds a line to a draft or sent proposal, or
changes the one of that component (`set-line`; Material, Labour or
Plant), and posts `proposal-change` for the change in its total (as
`<reference>-CHANGE`, `-CHANGE-2` after, marked `Proposal Change`, its
`Order` the proposal); `proposal-acceptance` releases those too.
`getQuotationLines` lists a proposal's lines (`get-lines`).

Tests (*Testing: Unit*, "Running the tests"):
- "proposal-lines" (`shared-fixtures/tests/proposal-lines.csv`, by `make test-steps`)
- "a draft sales invoice is picked line by line where its stock is kept, and dispatched only once every line is picked: each line sold from the location and the invoice posted" (`backend/test/core-api.test.ts`)
- "the menu is the business's and the user's own: an item renamed, hidden or moved up, and put back, nothing removed" (`backend/test/core-api.test.ts`)
- "a proposal's lines are added to and changed after it is made, its order following its total, and accepting it invoices the total and releases the whole order" (`backend/test/core-api.test.ts`)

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

## The calls, by area

Each area's calls are Calls of `application/application.entities`, built
on its Functions and Posting rules; the names below are theirs.

| Area | What it holds |
|---|---|
| Operations | What the business does, written only in terms of the four calls; among them `hierarchy-tree`, a hierarchy as a tree: every value, then every item or location in one, each with the value it is within. |
| Reports | `cashFlowStatement` (`cash-flow-statement`), `grossProfit` (`gross-profit`), `trialBalance`, `profitAndLoss`, `balanceSheet` (each for one currency, `unit-for`, from `money-balances`: the balances of the statement accounts in a currency over a range), `profitAndLossByAxis`, `inventoryListing`. |
| Bank reconciliation | Bank reconciliation: `importStatement`, `statement-lines`, `auto-match`, `previewReconciliation`, `postBankItems`, `closeReconciliation`, `reconcilableAccounts`. |
| Reorder levels | Reorder levels: `setItemLocationLevels`, `item-levels`, `proposePurchaseOrders`, `generatePurchaseOrders`. |
| Invoices | Invoices: `createInvoice`, `invoice`, `invoices`, `postInvoice`, `discardDraftInvoice`, `proposeSalesInvoices`, `order-deliveries`, `generateSalesInvoices`. |
| Shipping | Shipping: `shipments`, `ship`, `markDelivered`. |
| Tax rates | Tax rates: `setTaxRate`, `taxRates`, `taxRate`, `removeTaxRate`, `tax-on`. |
| Foreign currency | Foreign currency: `homeCurrency`, `currencies`, `in-currency`, `cash-in`, tills (`createPosTerminal`, `terminalCurrency`, `terminalDrawers`, `sale-currency`), rates (`setExchangeRate`, `exchange-rate`), trades (`buyCurrency`, `sellCurrency`) and the year-end translation (`previewTranslation`, `translate`). |
| Signing in, users and the vocabulary | signing in (`login` replies the token and the user's id, name, roles, page size, number and date formats), `logout`, `whoAmI`, `getMe`, the user's own settings (`changeOwnPassword`, `setOwnPageSize`, `setOwnNumberFormat`, `setOwnDateFormat`), the session (`selectBusiness`, `setSessionBusiness`, `switchSession`, `getBusinesses`, `getLedgers`, `getActiveLedger`), `getBusinessTypes`, languages and translations (`getLanguages`, `getLanguageDirection`, `setLanguageDirection`, `getDefaultLanguage`, `setDefaultLanguage`, `getLocalizedText`), recording (`getRecordingStatus`, `startRecording`, `stopRecording`) and `getMenuTree` (the menu with the business's and the user's changes: `setMenuOverride` renames or hides a `Menu Section` or `Menu Link` for the business or the user, kept as a `Menu Override` named by its id under the business's `Menu Overrides` or the user's; `reorderEntities` moves items up or down, every sibling's place kept as the business's `Position`; `deleteMenuOverride` clears a change; the user's change wins over the business's, a hidden item is left out (`menu-instance`, `menu-ordered`, `menu-override`); `getMenuItems` lists them all, hidden ones too, for Configuration › Menu); `encode-list` writes a list in one field. a user signs in as a user of the Global Business and works in a business as one of its users, holding that business's roles. `getUsers` lists the business's users with their roles and whether they may sign in, `getRoles` the application's roles; `createUser` makes a user who can sign in and makes them a user of the session's business with the roles given; `setUserRolesApi`, `setUserActiveApi` (an inactive user cannot sign in, and their sessions end) and `changeUserPassword` take the id the list gave; `getUserRoleMatrix`, `setUserRoleInBusiness` (making the user one of the business's users if need be) and `unsetUserRoleInBusiness` work on the business named. Passwords have at least 8 characters. the vocabulary a business sees is the application's words and its own; `getVocabularyWords` gives each word's text in every language it has one in, `setTranslation` sets a word's text in a language (a text not yet a word becomes one; changes made in the Global Business go to the application's vocabulary, otherwise to the business's own instance of the word), and `deleteVocabularyWord` retires a word no language translates. `getConceptsWithAlternates` lists the application's words that carry `Alternates` (Provider: Provider, Vendor, Supplier; Customer: Customer, Client); `setVocabularyPreference` and `deleteVocabularyPreference` set or clear the business's `Preferred Alternate` for one, and the business is then shown that alternate's text. |
| Accounts | `accounts`: the business's accounts as one list, its chart's and those it opened below them, each with its type, parent, whether it is a header or can be posted to, its unit and balance. `openAccount` opens an account under another (a chart account made the business's own); `renameAccount` renames one (not one of the five types; a chart account becomes the business's own under its new name); `closeAccount` closes one the business opened that has no postings and nothing under it. An account's name is the business's only. |
| E-invoices and PDFs | Invoices as documents: `exportInvoiceAsEInvoice` (a posted invoice as a UBL 2.1, Peppol BIS Billing 3.0 document, in the home currency: each line's `ClassifiedTaxCategory` and a `TaxSubtotal` per tax code, `ubl-tax-category`: S above nothing, Z at nothing, O for no code, the code as Name and its rate as Percent under the VAT scheme), `ubl-tag`, `importEInvoice` (a provider's e-invoice as a draft purchase invoice, each line taxed by the business's tax code of its category's Name, else its Percent of the line; with a purchase order's reference, its provider and total checked against the order, a cent a line allowed, each difference listed), `billed-lines` (what a reference billed, an invoice's lines or a sale's item, quantity, revenue and tax) and `pdf-document` (those lines as a PDF with the customer's address, in the customer's `Preferred Language`, else the application's default). |
| Recurring journals | Recurring journal entries: an entry that repeats weekly, monthly or yearly from a start date, a set number of times or until it is ended, kept as a template in the ledger (`Recurring Journals`, kind `Recurring Journal`, with its `Start Date`, `Recurrence`, `Occurrences` and `Description`; its lines kind `Recurring Line`, named by account, with `Amount` and `Memo`). `create-recurring` refuses lines that do not balance; `post-due` posts each occurrence whose date has come and is not yet posted (the first under the entry's reference, the rest as `<reference>-<date>`, each related to the template by `Recurring Journal`), and is run when the entry is made and each day by the system (`postAllDue`), never by listing them (D-8); `occurrenceDate` (a monthly entry on the 31st falls on the last day of a shorter month), `occurrences-through`, `next-occurrence`, `recurringJournals`, . |
| Staged entries | Staged entries, kept in the ledger (`Staged`, kinds `Staged Entry` and `Staged Line`) until posted or discarded: `stageLine`, `stagedEntries`, `post-staged`, `discard-staged`. A journal typed a line at a time and the batches awaiting approval both use them. |
| The ledger | `getAccounts`, `openAccount`, `renameAccount`, `closeAccount` (the Chart of Accounts screen), the journal typed by hand (`stageLine`, `postJournalEntry`), the batches (`listStagedEntries`, `listStagedPayments` — those paying a provider — and `discardStagedEntry`), a staged entry's lines (`getStagedLines`) and one of them taken out (`removeStagedLine`: the `Staged Line` retired; staging its account again brings it back), recurring entries (`listRecurringJournals` with each one's next occurrence, `createRecurringJournal` from its line items), posted entries (`listJournalEntries`, each an occurrence of a recurring entry showing its recurrence; `getJournalEntry`, `reverseJournalEntry`) and the period lock (`getPeriodStatus`, `closePeriod`, `reopenPeriod`). |
| Reports and the year end | the Trial Balance (`getTrialBalance`: its rows in every currency, the home currency's totals, each currency's totals), `getProfitAndLoss` and `getBalanceSheet` (each statement's lines and its accounts as a tree, totals rolled up; cost of goods sold apart in the Profit and Loss), and the year end: `getReportingPeriods` (from the business's financial-year start and reporting frequency), `previewCloseBooks`, `closeBooks` (a closing entry, which the Profit and Loss leaves out), `createLedger`, `resolveRolloverLines` (the rollover worked out and not kept, `preview-rollover`) and `rolloverToNewPeriod`. two ledgers of a business side by side, `getTrialBalanceComparison` (each account's debit and credit in each) and `getProfitAndLossComparison` (income and expenses in each, closing entries left out; the variance is the second ledger less the first); and `getStockOutRiskReport`, each item and location whose daily use over the window would run it out before its quickest source's `Lead Time Days`. |
| Structure, items and stock | locations (`listLocations`, `createLocation`, `saveLocation`, `deleteLocation` — refused for a location with stock or postings — and `getLocationOpenHours`, `setLocationOpenHours` from line items) and `getHierarchy` (each hierarchy's values and what it is of). Its items (`listItems`, `createItem`, `deleteItem` — refused with stock or postings — `getItem`, `setItem`), hierarchies and their values (`createHierarchy`, `deleteHierarchy`, `createHierarchyValue`, `deleteHierarchyValue`), tags (`setHierarchyTag`, `getHierarchyTag`, `deleteHierarchyTag`, `getHierarchyAssignments`), item sources (`listItemSources`, `addOrUpdateItemSource`, `deleteItemSource`: one relation `Source: <provider>` on the item each, with its price, currency, package quantity and `Lead Time Days`, the preferred one its `Preferred Source`) `getHierarchyTree`, and profit centers (`getProfitCenters`, `createProfitCenter`: below, "Profit centers"). Its `getInventoryListingByLocation` (each location's stock, group, total and fullness, with each item's levels), `setItemLocationLevels` (min, max, reorder) and `completeCashPurchase` (each line received at its cost, paid on the spot). Its `receiveItems` (a quantity only), `transferItems`, `writeOffItems` (at the stock's first-in, first-out cost), `getItemLocation`, `getBelowReorderStock`, `lookupByUpc`, and stock takes (`createStockTake` — kind `Stock Take`, a `Count Line` per item held, with what the books expect — `getStockTake`, `recordStockTakeCount`, `completeStockTake` through `ops.stockTake`). `receiveIntoStorageStock` (stock received at a location, into a value of a storage hierarchy when one is given, a quantity only), `openStorageContainer` (`ops.openContainer`), `convertStorageSpace` (`convert-space`: free space in one storage space turned into space in another at the sell rate from `SPACE-<FROM>` to `SPACE-<TO>`, the location's capacities changing by as much), `setStorageCapacity` (a location's capacity in a storage space), `getStorageSpaceReport` (`ops.storageSpace`: each location's installed, occupied and remaining space in each space it has set), `receiveLot` (stock received at a location as a value of a hierarchy the business names, with its `Received Date` and `Expiration Date`), `getExpiringStock` (each lot held that expires within so many days: any value of the account's dimensions with an `Expiration Date`), `consumeFromLots` (`consume-lots`: a quantity of an item at a location used from its lots, the one that expires first first, refused when they hold less, each lot's part a `lot-consumption`; `lots-held` finds them), and the business's product shapes (`getProductShapes`, `defineProductShape`: kind `Product Shape` under `Product Shapes`, its `Dimensions` each a hierarchy). `getLocationByName`, `saveHierarchyPrototype` and `createHierarchyFromPrototype` (`ops`), `getHierarchyLinksPointingAt` (the things whose hierarchy relation points at a value), `saveBusinessTypeAnswers` (each an `Answer: <question>` of the business) and `getLedgerDateRange` (the dates of a ledger's first and last entries), `getNominatedBankAccounts` (the real bank accounts the business nominated, with their routing details and numbers), `getScheduleAtLocation` (each employee's weekly schedule at a location, day by day) and `getBusinessConfigurationReport` (everything the business's setup captured: its addresses and phones, partners, nominated bank accounts, currencies, hierarchies and their values, locations, items, answers and business type). |
| Contacts | creating customers, providers, manufacturers (`createManufacturer`) and employees, `listContacts` (of a type), a contact's details (`getContact`, `setContact`, each a relation of the contact) and its typed addresses, phones and contact people (`getTypedAddresses`, `setTypedAddress`, `deleteTypedAddress`, `getTypedPhones`, `setTypedPhone`, `deleteTypedPhone`, `getTypedContactPersons`, `setTypedContactPerson`, `deleteTypedContactPerson`), one record per type, the types from the application data, less those the business retires, and the business's own (`type-names`, `listContactTypes`, `createContact` of any of them, `listAddressTypes`, `listPhoneTypes`, `listContactPersonTypes`; `addContactDetailType`, `add-type`, a contact type with its `Header Account`; `retireContactDetailType`, `retire-type`, which keeps every record of the type; `type-list`); an employee's manager (`setEmployeeManager`, `deleteEmployeeManager`) and value of any hierarchy (`setEmployeeGroup`), the organisation charts (`getOrgChartStructure`: each employee, where they work and their manager, `getOrganizationChart` by where people work) and `payEmployeeWages` (`ops.payWages`; paid now unless on account). A location holds typed addresses, phones and contact people just as a contact does. a customer registers at the self-service terminal with no one signed in (`registerCustomer`): a contact of the Global Business of type Customer, with its details, `Card Label`, `Password Hash` and `Verification Status` pending, made by the installation's own user (`INSTALL_USER`); staff list those awaiting verification (`listPendingCustomers`) and approve or reject each (`verifyCustomer`); a registered customer signs in at the terminal with their name and password (`authenticateCustomer`, open, `verify-password`), told where their registration stands (pending, active or rejected), a wrong name or password refused the same way (400, "Incorrect name or password.": not 401, which would sign the staff member at the screen out). an employee's weekly schedule at each location they work at (`getEmployeeSchedule`, `setEmployeeSchedule`, whose lines replace the schedule held there), kept under the employee's `Schedules`, a node per location holding a node per day with its `Starts` and `Ends`. |
| The entity tree | for the Entity Editor and the entity tree: `getEntityTree` (the store's things and folders, a business's or all, with an account's balance and unit; relations are shown on their thing, not as entities), `createEntity`, `supersedeEntity` (rename and relation; an entity is not moved to another parent), `renameEntity` and `revokeEntity` (retires it; refused with postings or things under it). |
| Two axes at once | the reports that break the business down along two axes at once (`frontend/src/lib/matrix-api.ts`); an axis is Item, Location, Consolidated or one of the business's hierarchies. `getAxisValues` gives each axis's values and the side it groups (item or location); `getProfitAndLossByAxis` a full Profit and Loss (`encode-profit-and-loss`, which the Profit and Loss itself uses) for each value of an outer axis and, within it, of an inner one, either narrowed to one value, closing entries left out (an account falls along an axis by `axis-value`, `reports.UNASSIGNED` when it has no value there); `getCube` a total per measure for each row value and column value, the measures given one a field (`postings:±<account>|<account>`, the balances of the accounts under those named, signed; `onHand`; `stockValue`, the value held; `onHandAt:cost` or `onHandAt:retail`). |
| Banking | an account of the chart is registered as a bank account with a `Bank Scope` (the business or a group of it) and an optional `Overdraft Limit` (`getBankAccounts`, `registerBankAccount`, `unregisterBankAccount`); the bank accounts a business banks with (`nominateBankAccount`) and its Cash at Bank accounts for each bank account and currency (`buildBankCurrencyStructure`, `addBankAccount`, which keeps the routing detail and account number); currencies (`addBusinessCurrency`, `setContactCurrency`, `setCurrencyExchangeRate`, `buyCurrency`, `sellCurrency`, `previewTranslation`, `translateToReportingCurrency`, and a location's further `Currencies`: `getLocationCurrencies`, `nominateLocationCurrency`); the cash position (`getCashPosition`: the registered accounts' balances and overdraft limits by currency, and the headroom) and `getCashFlowForecast` (home-currency cash from the registered accounts, what customers owe coming in and what is owed to providers going out on their due dates, and each recurring entry's future occurrences for what they move in those accounts, the lowest balance and the first date it falls below the overdraft limit); and bank reconciliation (`previewReconciliation`, `postBankItems`, `closeReconciliation`). |
| Invoices and receivables | invoices as the invoice screens read them (`listInvoices`, `getInvoiceById`, each followed by its tax code), written and posted (`createInvoice` from its line items, `postInvoiceById`), the drafts awaiting approval (`listDraftInvoices`, `discardDraftInvoice`), `generateSalesInvoices`, `generatePurchaseOrders`, tax rates (`listTaxRates`, `setTaxRate`, `removeTaxRate`), `getInvoiceOutstanding` (what is left after allocations), `allocatePaymentToInvoice` (kept on the invoice, `Allocations`), receipts and payments staged and posted against the cash in the contact's currency (`stageARReceipt`, `postARReceipt`, `stageAPPayment`, `postAPPayment`), and receipts and payments recorded with their allocation and credit notes in one transaction (`proposeAllocation`, `recordSettlement`, `listCreditNotes`; *Receipts, payments and credit notes*). an invoice falls due (`due-date`) its counterparty's `Payment Terms Days` (30 if none) after its date; `getAgedInvoices` lists each posted invoice with something outstanding on a date, its days overdue bucketed by those terms (1–30, 31–60, 61–90, over 90 for 30 days), `getAgedSummary` sums them by counterparty; `getCustomerStatement` gives a customer's invoices and credit notes to a date with what each has been paid (allocations dated by then) and what is owed (`allocated`); `getCounterpartyHistory` every line of a counterparty's posted invoices; `getCreditStatus` the balance of a contact's own account (`contact-account`) against its `Credit Limit`; `getReminderCandidates`, `sendReminder` (the `Reminder Level` goes up, to at most 3) and `resetReminder`; and `getSalesReport`, each posted sales line in a period and the lines summed by a hierarchy of their items. `postOnAccountInvoice` (an invoice and its stock movement together: each item line a purchase into, or a sale from, the location on account with the counterparty; any other line to the revenue or expense account and the tax account; the invoice then posted), `exportInvoiceAsEInvoice`, `importEInvoice` and `exportInvoicePdf` (base64, written by `pdf-document`). `getInvoiceById` replies `1` and the invoice. |
| Jobs, the till, orders and assembly | jobs (`createJob`, `issueToJob`, `bookTimeToJob`, `closeJob`, `getJobCards`) and shipping (`listUnshippedDispatches`, `recordShipment`, `markDelivered`); tills (`getPosTerminals`, `getTerminalDrawers`, `createPosTerminal`) and `completePosSale` (each line sold at its price, else the item's retail price, in the drawer's currency; the change due); `placePurchaseOrder`, `placeSalesOrder`, `getOrderStatus` (the quantity and value not yet delivered), `receiveOrder` (received against a purchase order into a location) and `dispatchOrder` (delivered against a sales order from a location, its cost first in, first out); a restock run's picking list (`getRestockPickingList`, `confirmRestockPickedLine`, kept under `Restock Runs`) and `dispatchRestockRun` (its lines transferred), a draft sales invoice's picking list (`getPickingList`: each line of an item the business has, `stock-lines`, with where the item is kept, its values of the business's item hierarchies, and whether it is `Picked`), `confirmPickedLine` (a line marked `Picked`) and `dispatchOrderFromPickingList` (refused while a line is unpicked; `dispatch-invoice` sells each stock line from the location with `sell`, posts the other lines with `on-account`, and marks the invoice posted), and `getStockMovementReport` (receipts, transfers and sales read from each entry's on-hand lines, with the item's and location's hierarchy values and a sale's revenue). a quotation (`createQuotation`) or request for quotation (`createRfq`) is a sales or purchase order placed in draft, the entry marked `Quotation` with its `Direction` (AR or AP), `Quotation Status`, `Unit Price`, `Quantity Quoted`, `Location`, `Description` and `Expiry Date`; `listQuotations`, `markQuotationSent`, `acceptQuotation` (a change of status only: the commitment was made when it was drafted) and `rejectQuotation` (its entry reversed, so the order has nothing left; once accepted it cannot be rejected); and an employee clocked on and off a project (`clockInToProject`, `clockOutOfProject`, `getOpenProjectClock`: the open clock's order, project expense account and when it began). an item's bill of materials is its recipe's Material lines (`listAssemblyItems`, `getBomComponents`, `setBomComponent`, `deleteBomComponent`), `previewAssembly` and `assembleFromBom`. |
| Businesses | `Create Business` (a business of a business type, its Actual and Budget ledgers, and its own administrator `<business> Admin` with a password shown once) and `getBusinessTypeAccounts` (a business type's chart). |

Besides the calls: `server/server.erl` serves them over HTTP (*The backend*, above); a password is hashed with PBKDF2-SHA256 (`hash-password`) and checked (`verify-password`), for users and self-registered customers alike; while a user records, `server.erl` writes down the calls that changed something as steps the step runner replays (`start_recording`, `recording`, `stop_recording`, `record_call`); and `backend/scripts/core-api-client.ts` (`CoreApiClient`, `ApiReply`, `CORE_API_VERIFY`, `runStepViaFrontendApi`) is the step runner's client of the backend.

## Foreign currency

The rules of `docs/multicurrency-design.md`, in the core's own terms: an
account in a
foreign currency is one whose `Unit` is the currency, so `post` already
requires each entry to add up to zero in it, as for any quantity, and a
report reads one unit: `''` (money) for the home currency, the
currency's code for another (`unit-for`; `trialBalance`,
`profitAndLoss` and `balanceSheet` take a `currency`).

- `in-currency` is an account's sibling in a
  currency, `<name> (<currency>)`, with its item and location;
  `cash-in` the bank account for it (`Cash and Bank` for
  the home currency, the account under `Cash at Bank` in the currency,
  `Cash at Bank (<currency>)` when there is none). `currencies`:
  the business's secondary currencies, those of its exchange rates and
  the units of its accounts under `Cash at Bank`.
- A till (`createPosTerminal`, kind `Terminal`, under the location's
  `Terminals`) may take a currency (its `Unit`). `sell` with a `Trade`'s
  `currency` puts the cash, revenue and tax in it; the cost of what is
  sold stays in the currency the stock was bought in. A till may instead
  have a cash drawer for each currency (its `Drawers`, `terminalDrawers`):
  a sale there is in the currency it is paid in (`sale-currency`; refused
  when the till has no drawer for it).
- Currencies apart from bank accounts: `addCurrency` records a foreign
  currency as traded (the business's `Secondary Currencies`), refusing a
  code that is not three letters, the home currency, or one already
  traded; it opens no account. `addBankAccount` opens `Cash at Bank —
  <bank> (<currency>)` under Cash at Bank, in the currency (Unit) or the
  home currency, any number of them, several in one currency, recording
  a new foreign currency as traded. `bank-accounts-in` lists the accounts
  holding a currency (for the home currency, Cash and Bank first).
- A customer or provider in a foreign currency: `setContactCurrency`
  gives its account that Unit (refused once it has postings);
  `contactCurrency` reads it. `invoices.postInvoice` posts its invoices
  to the revenue or expense and tax accounts' siblings in it
  (`in-currency`); `receiveFromCustomerSimple` receives into `cash-in` of
  its currency.

- Rates (`setExchangeRate`, kind `Exchange Rate`, `<from> in <to>` under
  the business's `Exchange Rates`) hold `Buy Rate` and `Sell Rate` to four
  decimal places as integers.
- `buyCurrency` posts the home bank against `FX Conversion Clearing`
  (the cost) and the currency's bank against its clearing (the
  quantity), the entry marked `Currency Traded`, `Trade Side` `Bought`,
  `Trade Quantity` and `Trade Cost`.
- **What is held of a currency** (`currency-lots`) is every amount that
  came into its bank accounts (the accounts under Cash at Bank in it),
  oldest first, read from their lines: each amount in is a lot at its
  cost in the home currency (a purchase's `Trade Cost`; otherwise its
  entry's `Home Value`; otherwise none), and each amount out takes from
  the oldest lots.
- **A receipt in a foreign currency** (`settlement` for a customer, a
  sale at a till in it) is marked `Home Value` (`home-value`): the
  amount at the currency's buy rate in the home currency, rounded half
  up, when there is one.
- `sellCurrency` takes from what is held, oldest first, no more than is
  held. Its cost is what the lots cost (a lot with no cost at the price
  it is sold for), and the difference is posted to `FX Gain/Loss`.
- **Paying in a foreign currency with less of it held than the payment**:
  the shortfall is bought first (`cover-shortfalls`), at the currency's
  sell rate, as a purchase of it (`buyCurrency`, as `<reference>-FX`),
  its cost the shortfall at that rate rounded half up. The price must
  have been approved: the payment carries the cost it was shown, and is
  refused, giving the shortfall, the rate and the cost, when it does not
  carry that cost; it is refused when there is no sell rate.
  `currencyShortfall` (the currency and the amount to be paid) says what
  is held, the shortfall, the rate and its cost; `entry-shortfalls` says
  it for each currency an entry's lines pay out of its bank accounts,
  and `cover-shortfalls` buys them all, at one approved cost (each as
  `<reference>-FX-<currency>` when there is more than one). This applies to a
  payment to a provider (`recordSettlement`, side AP, its
  `approvedFxCostMinor`) and to approving a staged entry
  (`postJournalEntry`, its `approvedFxCostMinor`), for each currency
  the entry pays out of.
- `previewTranslation` and `translate` (`TRANSLATE-<ledger>-<date>-<n>`)
  state each foreign currency's net assets, its clearing half left out,
  at its rate for the date (`translation-rate`: the Dated Exchange Rate
  kept for that day, `Rate <date>` under the pair, else the sell rate,
  else the buy rate) in `Foreign Net Assets (<currency>)`, the home
  clearing balance and the other side in the business's translation
  account (`translation-account`), posting only what changed. A
  currency is left out only when its net assets are nil and nothing was
  stated for it before (the account is opened when first posted to), so
  cash bought, whose clearing half nets the foreign balance sheet to
  nil, is still stated. The translation account is `Unrealised FX
  Gain/Loss` (Income) when the business's `Translation Treatment` is
  `profit` (`setTranslationTreatment`: its own foreign money, debtors
  and creditors revalued through profit each month end), else `Foreign
  Currency Translation Reserve` (Equity, `reserve`, the default: a
  foreign operation). `setDatedExchangeRate` keeps a pair's rate for a
  day (a real date, a rate above nil; setting it again replaces it) and
  `listDatedExchangeRates` lists them by pair and day; the Currencies
  screen keeps them (`formActions.setDatedRate`, `setTreatment`;
  `sources.datedRates`).

Over the frontend API: `currencyShortfall`, the border tutorial's steps
(`createPosTerminalSimple`, `setExchangeRateSimple`,
`posSaleAtTerminalSimple`, `buyCurrencySimple`, `sellCurrencySimple`,
`translateToReportingCurrencySimple`), `getBalanceSheet` with a
`currency`, and for its checks `getReportCurrencies`,
`getTrialBalanceByCurrency` and `getAccountBalance`.

Tests (*Testing: Unit*, "Running the tests"):
- "foreign-currency-shortfall" (`shared-fixtures/tests/foreign-currency-shortfall.csv`, by `make test-steps`)
- "fx-revaluation" (`shared-fixtures/tests/fx-revaluation.csv`, by `make test-steps`)
- "foreign money is revalued at each month end at that day's own rate, through profit or into the reserve as the business chooses, posting only what changed" (`backend/test/core-api.test.ts`)

## Bank reconciliation

The statement is read with `parse-statement` (a header row, then a line
per transaction; `statement-error`), `classify-statement-line`,
`bank-item-category` and `days-between`.

- A statement's lines are things (kind `Statement Line`) under the
  business's `Bank Statements`, one folder per account, each with `Date`,
  `Amount`, `Description` and `Reference`; a line already imported is not
  imported again.
- `auto-match` relates each unmatched line on or before the statement date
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

## Reorder levels

An item's levels at a location are a relation of the item, `Levels:
<location>`, to the location, holding `Min`, `Max` and `Reorder`
(`setItemLocationLevels`, `item-levels`). The same node holds the item's
place there (`setItemPlace`, `set-item-place`, `place-of`): `Place`, the
names of the business's hierarchies of places in the order they are
walked, and a relation `Place: <hierarchy>` to the value of each. Nothing
about places is built in; a place is refused unless each hierarchy and
value is the business's. `walking-order` sorts lines by place: each
hierarchy in turn, by the position of the value among the hierarchy's
own values (`hierarchy-values-of`, the order the business gave them);
no place last. `format-place` shows a place as `Aisle: North, Bay: 3`,
the form the Inventory Listing also reads back (D-11, D-15).
`proposePurchaseOrders` proposes, for each item at or below its reorder level at a
location, enough to bring it to its maximum (twice the reorder level
when it has none), less what is on order for the item (`on-order`,
shared across locations), in whole packages of its source: its
`Preferred Source` relation, otherwise the first `Source:` recorded.
`generatePurchaseOrders` places each (`ops.placePurchaseOrder`, which
takes a date) as `PO-AUTO-<date>-<n>`.

Over the frontend API: `setItemLocationLevelsSimple`,
`proposePurchaseOrders`, `generatePurchaseOrdersSimple`, and
`addItemSourceSimple`, which marks the preferred source.

## Invoices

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

## Receipts, payments and credit notes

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

## Shipping

A shipment is a thing (kind `Shipment`) under the business's
`Shipments`, named by its delivery (`order-deliveries`: a sale
related to an Order, debiting a customer, which `proposeSalesInvoices`
uses too), with its `Carrier`, `Tracking`, `Shipped`, `Freight` and
`Delivered`. `ship` posts freight as `SHIP-<dispatch>`, Freight Out
(opened under Expense) debited and Cash and Bank credited. Over the
frontend API: `shipDispatchSimple`, `markDeliveredSimple` and
`listShipments`.

Tests (*Testing: Unit*, "Running the tests"):
- "shipping" (`shared-fixtures/tests/shipping.csv`, by `make test-steps`)

## Goods & Services

The catalog reads the business's items (kind `Item`) as what it sells:
goods, or a service (`Storable` no), with `Unit Of Measure`, `Barcode`,
`Retail Price` and its group: its value (`group-of`, set by
`set-group`) in an item hierarchy the business names and the caller
passes in. `catalog` lists them by group then name; `findByBarcode`
finds one; `saveCatalogItem` adds or changes one, a field left out left
as it is, a barcode one entry's only, a group refused without its
hierarchy or in a hierarchy of locations. Over the
frontend API: `saveCatalogItem` (the screens'), `saveCatalogItemSimple` (the steps'), `listCatalog` and
`findByBarcode`.

Tests (*Testing: Unit*, "Running the tests"):
- "goods-services" (`shared-fixtures/tests/goods-services.csv`, by `make test-steps`)

## Jobs

A job is a thing (kind `Job`) under the business's `Jobs`, with its
`Status` and `Customer`; its cards are things under it (kind `Job
Card`). `openJob` opens it with its account, `Work in Progress — <job>`
under Work in Progress (an Asset). `issueToJob` books a stores card
through `stock-issue`: the item leaves its location at its first-in,
first-out cost, which moves from its inventory account into the job's,
the quantity balanced by the item's `Issued` counter, in one entry.
`bookTime` books a time card at the employee's `Wage Per Hour`, Wages
Payable credited. `job` and `jobs` read them back; `closeJob` moves the
cost to Job Costs (`JOB-<job>-CLOSE`). Over the frontend API:
`openJobSimple`, `issueToJobSimple`, `bookTimeToJobSimple`,
`closeJobSimple` and `listJobs`.

Tests (*Testing: Unit*, "Running the tests"):
- "jobs" (`shared-fixtures/tests/jobs.csv`, by `make test-steps`)

## Tax rates

A tax rate is a thing (kind `Tax Rate`) under the business's `Tax
Rates`, with its `Rate` (hundredths of a percent) and `Jurisdiction`;
its account, `<name> Payable`, is opened under Liability when it is
added. `removeTaxRate` marks it `Removed`; adding it again restores it.
An invoice created with a `taxCode` is related to its rate (`Tax
Code`) and taxes each line given no tax at it; `invoices.postInvoice`
given no tax account posts the tax to the rate's account. Over the
frontend API: `addTaxRateSimple`, `createTaxedSalesInvoiceSimple`, and
`listInvoices` with each invoice's `tax_code`.

A tax rate is also a tax code (`set-tax-code`, `setTaxCode`): with the
share of its tax a purchase claims back (`Claimable`, a percentage, 100
unless said; 0 for a tax that cannot be claimed, a sales tax or blocked
input tax), whether it is a reverse charge (`Reverse Charge`: the buyer
charges the tax itself and claims it back), and the account its tax goes
to (`Account`, else `<name> Payable`). `listTaxCodes` lists them.
A `sell` or `purchase` given a `tax-code` (`completeCashPurchase` or
`completePosSale` whose tax account names a code, `cashPurchaseTaxedSimple`,
`cashSaleTaxedSimple`; an on-account invoice whose tax account names one,
or an invoice related to its code) is taxed by `tax-treatment`: the tax
given, else the code's rate of the net. A sale credits the code's account
the tax; a purchase debits it the claimable part and adds the rest to the
cost (Inventory, or Cost of Goods Sold), and a reverse charge credits it
the tax as well, so it nets to nothing but appears on both sides of the
return. The entry carries what the return needs: `Tax Code`, `Tax Side`
(Sales or Purchases), `Tax Net`, `Tax Amount`, `Tax Claimable` and `Tax
Reverse`.

An item may have its own `Tax Code` (`setItemTaxCode`, blank to clear);
`item-tax-code` gives it, else the code it is given. `sell` and `purchase`
tax by the item's code before the sale's. `create-invoice` taxes each line
by its own `tax-code`, else its item's, else the invoice's, keeping the
line's `Tax Code` when it is not the invoice's (`read-invoice` lines carry
`tax-code`, blank for the invoice's). `invoicing` groups the lines by code
(`invoice-tax-groups`, each group through `tax-treatment`): one credit or
debit to each code's account; with one code the entry carries its tax
relations as before, with several `post-invoice` gives the entry a `Tax
Line` child for each (`Tax <code>`) carrying them, and `tax-figures` reads
an entry's Tax Lines when it has them, else the entry. The shop taxes an
item line by `shop-tax-code` (the item's code, else the shop's; the
shop's alone for shipping) and passes it as the line's `tax-code`.

Tests (*Testing: Unit*, "Running the tests"):
- "item-tax-codes" (`shared-fixtures/tests/item-tax-codes.csv`, by `make test-steps`)
- "an item taxed by its own code beside others: GST-free bread and taxed cola on one invoice, at the till and in the shop, each reported under its own code" (`backend/test/core-api.test.ts`)

A code's jurisdiction is a thing (kind `Tax Jurisdiction`, `tax-jurisdiction`)
under `Tax Jurisdictions`, with its `Authority` (a provider,
`setTaxAuthority`), and its
return's boxes (kind `Tax Return Box`, `setTaxReturnBox`,
`tax-return-boxes`): each a `Label`, an `Order` and a `Formula` of terms
added or taken away (`tax-term`): `Side.Measure` (sales or purchases;
net, tax, gross, claimable or reverse) over all the jurisdiction's codes
or those after a colon, `[Box]` an earlier box, or a number.
`listTaxJurisdictions` lists them. `getTaxReturn` (`tax-return`) works
each box out over the taxed entries dated in a period (`tax-figures`);
`settleTaxReturn` (`settle-tax-return`) posts `tax-settlement`
(`TAX-<jurisdiction>-<to>`): each code's account debited what its period
owes, the authority credited the net (debited a refund), marked with
the jurisdiction (`Tax Jurisdiction`) and the period's end (`Settled
To`). Each ledger settles its own returns: `settled-through` is the
latest period the ledger's settlements not reversed cover, and a period
at or before it is refused.

Tax prototypes (`Tax Prototypes`, kind `Tax Prototype`) are application
data: a jurisdiction, its authority, its codes and its return's boxes.
There are Australia's GST (its Business Activity Statement's G1–G4, G10,
G11, 1A and 1B), the United Kingdom's VAT (boxes 1–9, a reverse charge,
blocked input tax), New Zealand's GST, Canada's GST/HST (lines 101, 105,
108, 109), British Columbia's PST and California's sales tax, which
cannot be claimed. `listTaxPrototypes` lists them; `applyTaxPrototype`
(`apply-tax-prototype`) makes one's codes, boxes and authority (a
provider) the business's own.

Tests (*Testing: Unit*, "Running the tests"):
- "tax-rates" (`shared-fixtures/tests/tax-rates.csv`, by `make test-steps`)
- "tax-returns" (`shared-fixtures/tests/tax-returns.csv`, by `make test-steps`)
- "a tax prototype makes the codes, return boxes and authority; purchases claim their tax and the return settles it" (`backend/test/core-api.test.ts`)

## Fixed assets and depreciation

An asset class (kind `Asset Class`, `set-asset-class`, `setAssetClass`,
`listAssetClasses`) under the business's `Asset Classes` says how its
assets depreciate in the books (`Method`, `Life`, `Rate`, `Table`) and
for tax (`Tax Method`, `Tax Life`, `Tax Rate`, `Tax Table`), and the
`Account` under Fixed Assets their cost goes to (`fixed-asset-account`),
with `Accumulated Depreciation: <account>` beside it (`accumulated-name`).
A method is `Straight line` (the cost less the residual value over the
life), `Diminishing value` (the written-down value at the rate, 200% over
the life unless said, `dv-rate`), `Table` (each year in service its
percentage of the cost, `table-depreciation`, `table-percents`) or
`None`; nothing is built in.

A fixed asset (kind `Fixed Asset`, in the ledger's own register,
`assets-root`) is bought from
a provider by `acquire-asset` (`acquireFixedAsset`): a purchase invoice
on account (`post-on-account`, its reference given or `ASSET-<name>`)
of its cost to its class's account, taxed by a tax code like any
purchase, so GST on a capital purchase is claimed and appears on the
return and tax that cannot be claimed is part of the cost; the invoice
is paid as any other. The asset keeps its class, `In Service`, `Cost`
and `Residual`, and the invoice's entry (`invoice-entry`) is marked as
its acquisition (`mark-asset-entry`). Its depreciation is a recurring
journal (`start-asset-schedule`, `DEP-<name>`, `asset-schedule`): yearly
from its first financial year end (`book-year-start`: the business's
Financial Year Start, else its income tax prototype's Year Start, else
its depreciation prototype's Tax Year Start, else 01-01), as many times as its book schedule (`book-schedule`,
`schedule-years`) has years, the template related to the asset so each
occurrence's amount is that year's (`recurring-lines`); `post-due` posts
each as it falls due (each day, `postAllDue`), marked as the asset's depreciation. Each entry about an asset carries
`Asset`, `Asset Event` (Acquired, Depreciated, Disposed) and `Asset
Amount`, so what a ledger holds of an asset is read from its entries
(`asset-history`, `asset-state`, `assets-of`, leaving out what is
reversed), never stored. `getDepreciationSchedule` shows the book
schedule, each year Posted, To come or Ended. Nothing is removed:
`dispose-asset` (`disposeFixedAsset`) reverses (`reverse-entry`) any
occurrence dated after the day, ends the recurring journal on the day
(`Ended`, which `occurrences-through` honours), and depreciates the part
of the year to the day (`part-year-depreciation`, `depreciation`; dates
by `next-day`, `prev-day`, `shift-day`); sold, it raises a sales
invoice on account to the customer of the proceeds to the class's
account, taxed by its code; then `asset-disposal` (`DISPOSAL-<name>`)
takes the accumulated depreciation off and credits the class's account
its cost less the proceeds, the difference to `Gain on Disposal of
Assets` or `Loss on Disposal of Assets`. Scrapped, there is no
invoice. `listFixedAssets` lists them.

Depreciation for tax is a schedule, not posted:
`tax-depreciation-schedule` (`getTaxDepreciation`, `schedule-years`) works
the class's tax method on the cost a tax year at a time (`year-end`,
years starting on a day, MM-DD), the first year by its share of days
held and a Table year by year; `Straight line mid-month` counts months,
the first from the middle of the month it went into service
(`months-through`). Once the asset is disposed of, its schedule stops
at the day: the year it goes in by its share of the year's days to the
day, closing at what is left of it for tax, and no year after; the
balancing adjustment is what it sold for less that (`tax-disposal`),
income when it sold for more, a deduction when for less, which
`getTaxDepreciation` gives on that year (`soldFor`, `adjustment`). A class whose tax method is `Pool` keeps no schedule
of its own: its assets are in a `Tax Pool` with the other classes
naming it (`tax-pool-schedule`, `pool-years`, `getTaxPool`), each tax
year the additions at cost, disposals at their proceeds (no more than
their cost), the balance written down at the `Tax Rate`, or written
off whole when no more than its `Tax Small Pool`, and a balancing charge
when disposals take it below nothing. Depreciation prototypes (`Depreciation
Prototypes`, kind `Depreciation Prototype`) are application data with
their `Tax Year Start`: Australia's effective lives (diminishing value
for tax, capital works at 2.5%), the United Kingdom's capital allowances
(the main pool at 18% and the special rate pool at 6% as pools, small
pools of £1,000 written off, full expensing and zero-emission cars at
100%, structures and buildings at 3%) and the United States' MACRS
(5-year and 7-year half-year tables, 27.5 and 39 years straight line by
the mid-month convention).
`listDepreciationPrototypes` lists them; `applyDepreciationPrototype`
(`apply-depreciation-prototype`) makes one's classes the business's own.

Tests (*Testing: Unit*, "Running the tests"):
- "fixed-assets" (`shared-fixtures/tests/fixed-assets.csv`, by `make test-steps`)
- "fixed-assets-example" (`shared-fixtures/tests/fixed-assets-example.csv`, by `make test-steps`: the worked example of the User Manual's Chapter 6b, whose figures it checks)
- "a fixed asset is bought on a purchase invoice, depreciated by its recurring journal, scheduled for tax by its class, and sold on a sales invoice at a gain or a loss" (`backend/test/core-api.test.ts`)

## Bad and doubtful debts

The business's rules for doubtful debts (kind `Doubtful Debt Rule`,
under `Doubtful Debt Rules`; `set-doubtful-debt-rule`,
`setDoubtfulDebtRule`, `doubtful-debt-rules`, `listDoubtfulDebtRules`)
each say what share (`Percent`) to provide for once a debt is so many
days overdue (`Overdue Days`); no share retires a rule. A customer may
have its own share whatever the age (`Doubtful Percent`,
`setDoubtfulPercent`); the larger applies (`doubtful-share`).
`doubtful-debts` (`getDoubtfulDebts`) takes each receivable outstanding
on a day (`aged`) and its share of what is owed net of tax
(`net-share`: the tax comes back when written off).
`provide-doubtful-debts` (`provideDoubtfulDebts`) brings the Provision
for Doubtful Debts (`provision-account`, held `provision-balance`) to
the total, the difference to Doubtful Debts (`doubtful-debt-provision`,
`PROVISION-<date>`).

`write-off-debt` (`writeOffDebt`, `bad-debt-write-off`,
`WRITE-OFF-<invoice>`) credits the customer what is still owed on a
sales invoice; its tax (if the invoice has a tax code) is debited to the
code's account, the entry carrying the code with a negative sale
(`Tax Net`, `Tax Amount`), so the return claims it back; the rest from
the provision as far as it goes, then Bad Debts. The write-off is
allocated to the invoice (`add-allocation`), which is then settled, and
the entry is marked `Written Off`. `recover-debt` (`recoverDebt`,
`bad-debt-recovery`, `RECOVERED-<invoice>`) takes money later received
for a debt written off into an account; its tax in proportion owed
again (a positive sale on the return), the rest Bad Debts Recovered.

Tests (*Testing: Unit*, "Running the tests"):
- "bad-debts" (`shared-fixtures/tests/bad-debts.csv`, by `make test-steps`)
- "doubtful debts are provided for by the business's own rules, written off with their GST claimed back, and recovered" (`backend/test/core-api.test.ts`)

## Loans and interest

A loan (kind `Loan`, in the ledger's own register, `loans-root`, `loan`)
is drawn from a lender by `borrow` (`borrowLoan`): its `Lender`,
`Principal`, `Rate` a year, `Start`, `Term` in months, `Frequency`
(monthly, quarterly or yearly), `Method` (Principal and interest,
Interest only, Equal principal), `Fee` and where its instalments are
`Paid From` (an account, or the lender to owe them to;
`paid-from-name`). `loan-drawdown` (`LOAN-<name>-DRAWN`) credits its own
account under Loans (`loan-account`, `loans-header`) the principal and
puts the money less the fee into an account, the fee to Unamortised
Borrowing Costs (`unamortised-account`). Its repayments are a recurring
journal (`start-loan-schedule`, `LOAN-<name>`, `loan-schedule-ref`)
related to the loan, one occurrence an instalment; `recurring-lines`
works each out when it posts (`loan-lines`): the interest at the rate
on what is owed then (`loan-balance`, from `loan-history`, leaving out
what is reversed), the principal by the method (`loan-instalment`,
`loan-terms`: principal and interest at the instalment of the annuity,
the rest at the last), and the fee's share (`loan-fee-share`) charged to
Borrowing Costs. Each entry is marked `Loan`, `Loan Event` (Drawn,
Repaid, Extra, Paid Out), `Loan Principal` and `Loan Interest`; the
recurring journal posts with those marks (`recurring-occurrence`'s
marks, as an asset's depreciation is marked). `loan-schedule` is the
loan as drawn; `getLoanSchedule` shows each instalment posted, or to
come on what is owed after the last; `listLoans` each loan and what is
owed today.

`repay-loan` (`repayLoan`, `loan-repayment`) repays principal early
(`LOAN-<name>-EXTRA`), so later instalments are smaller or fewer; all
that is owed pays it out (`LOAN-<name>-PAYOUT`): interest to the day
since the last instalment, the rest of the fee charged, the recurring
journal ended on the day, and any instalment dated after it reversed.
`accrue-loan-interest` (`accrueLoanInterest`, `loan-accrual`,
`ACCRUE-<name>-<date>`) accrues each loan's interest since its last
instalment to a day, Interest Expense debited and Accrued Interest
credited, and schedules its reversal for the next day
(`schedule-reversal`), so a reversal after the year end lands in the next
year's ledger. Recurring journals also recur
quarterly (`occurrence-date`).

Tests (*Testing: Unit*, "Running the tests"):
- "loans" (`shared-fixtures/tests/loans.csv`, by `make test-steps`)
- "a loan is drawn, repaid by its recurring journal with interest on what is owed, repaid early, paid out, and its interest accrued at the year end" (`backend/test/core-api.test.ts`)

## Business income tax

Nothing about income tax is built in. An **income tax prototype**
(application data `Income Tax Prototypes`, each an `Income Tax
Prototype`: Australia's company at 30% and its base rate entity at 25%,
the United Kingdom's company at 19% to 25% with marginal relief, the
United States' C corporation at 21%, a partnership's, a sole trader's)
is made the business's own by `apply-income-tax-prototype`
(`listIncomeTaxPrototypes`, `applyIncomeTaxPrototype`) under its
`Income Tax` (`income-tax-settings`): its `Treatment` (Company,
Partners, Owner), a company's `Scale` (From:Percent, worked by
`scale-amount`: the UK's marginal relief is the same as 26.5% on the
profits between its limits), its `Deferred Tax Rate` and its `Year
Start`, which the financial year also follows (`book-year-start`) when
the business has none of its own. `income-tax-year` is the year ending
on a day.

`income-tax` (`getIncomeTax`) works a year out. The profit before tax
(`profit-before-tax`) is every Income and Expense account's movement in
the year but for Income Tax Expense and Deferred Tax Expense. For a
company, the taxable income is that less the increase in the temporary
differences (`temporary-differences`: what the fixed assets held are
carried at in the books, `book-schedule`, less what is left of them for
tax, `tax-depreciation-schedule` or a pool's `tax-pool-schedule`, read
by `closing-on`), so book depreciation is added back and tax
depreciation taken off; the losses of earlier years not yet used
(`losses-brought-forward`, from each provision's `Taxable Income`) come
off it, the tax is the scale on what is left, and the deferred tax
liability is the differences at the deferred tax rate. For partners, the
profit is shared by their profit shares (`profit-shares`,
`partner-shares`: the business's `Partners`, each one's `Profit
Share` set by `set-profit-share`, `setProfitShare`,
`listProfitShares`, equal when none is set, the last taking what
rounding leaves); for an owner it is all the owner's.

`provide-income-tax` (`provideIncomeTax`) provides for a year whose
books are not closed (`income-tax-closed?`), reversing the year's
earlier provision first (`income-tax-entries`, `reverse-entry`), so
providing again replaces it. For a company `income-tax-provision`
(`INCOME-TAX-<year end>`) debits Income Tax Expense and credits Income
Tax Payable the tax, and brings Deferred Tax Liability to what the
differences call for against Deferred Tax Expense, marked `Income Tax
Year` and `Taxable Income`; for partners or an owner
`profit-allocation` (`PROFIT-<year end>`) carries the profit from
Retained Earnings to each partner's current account
(`partner-account`: under Partners' Current Accounts when the chart has
it) or to Owner's Capital, marked `Profit Year`.

Tests (*Testing: Unit*, "Running the tests"):
- "income-tax" (`shared-fixtures/tests/income-tax.csv`, by `make test-steps`)
- "business income tax is by what the business is, as data: a company taxed by its scale with deferred tax on its assets and losses carried forward, a partnership's profit shared, a sole trader's the owner's" (`backend/test/core-api.test.ts`)

## The online shop

A business opens its online shop with `setOnlineShop` (the business's
`Online Shop` yes, and `Online Shop User` the user opening it). The shop's
calls are open (no session): `shop` finds the business by name, refuses
unless it is open, and serves it as that user in its Actual ledger, so
every order is someone's. `shopCatalog` (`shop-catalog`) lists the items
in which every word of the search (any case) is found among their words
(`shop-words`: name, barcode, unit, and the value in each of the
business's hierarchies), only those on hand when in-stock is yes, each
with its unit, its price as listed (`price-for`; the retail price for no
one), where it came from, before tax and with tax (`shop-taxed`), and
how many are on hand across the locations (`inventory-listing`; blank
for a service); items with no price are left out. Sorted by price,
price-desc or name, else by relevance (the name starting with the
search, then holding it, then the rest), then name. `shop-taxed` splits a
listed amount by the shop's tax code (`Shop Tax Code`; none, no tax):
out of it, rounded half up, when `Shop Prices Include Tax` is yes, else
on top (`tax-on`). `setShopSettings` sets the tax code, whether prices
include it, and the shop's `Shop Title`, `Shop Description` and `Shop
Keywords`, which `shopProfile` returns with the business's name, home
currency and locations. A customer named must sign in (`shop-customer`): a contact
registered at the terminal (`terminal-contacts`) whose password verifies
and whose registration is active; the first time, they are made a
customer of the business (`create-contact`). `shopPickupLocations` lists
the locations. `placeShopOrder` (`shop-order`) takes lines of item and
quantity and makes a draft sales invoice from the `online` source
under the shop's tax code (`create-invoice`, `WEB-<date>-<n>`,
`free-web-reference`), each line at the customer's price for its
quantity, before tax and its tax (`shop-taxed`); delivered, with a
`Shipping: <method>` line (`shop-shipping`), related `Fulfilment` (pickup
or delivery) and `Pickup Location` (a location of the business) or
`Delivery Address` and `Shipping Method`; staff pick and dispatch it like
any draft sales invoice. `Shipping Method`s are the business's
(`setShippingMethod`, a `Price` as listed and an optional `Free Over`; no
price retires one; `shipping-methods`, `shopShippingMethods` with the
price with tax): `shop-shipping` charges the chosen one's price, nothing
once the goods with tax reach its Free Over; with none set, delivery is
free; with some, one must be chosen. `shopOrders` lists the customer's
online invoices with their fulfilment, total with tax, tax and status.

Tests (*Testing: Unit*, "Running the tests"):
- "online-shop" (`shared-fixtures/tests/online-shop.csv`, by `make test-steps`)
- "the online shop, once a business opens it, lets anyone search its catalog by every word, sorted and filtered, and a verified customer order at their own prices for pickup or delivery by a shipping method, with the shop's tax, as draft sales invoices staff pick and dispatch" (`backend/test/core-api.test.ts`)

## The statement of cash flows

`cash-flow-statement` (`getCashFlowStatement`) is the indirect method over
a period (the start of the financial year of its end to today when not
given), closing and opening entries left out (`money-balances`): the net
profit (income and expense, negated), then every balance sheet account's
movement, negated (an asset rising uses cash), grouped by its activity
and by its header (`header-of`, else its own name), lines of nothing
left out. `cash-flow-activity` decides the activity: the `Cash Flow`
value of the account or the nearest account above it
(`setCashFlowActivity`: Cash, Operating, Investing or Financing, blank
to clear); else Cash for a registered bank account (`Bank Scope`) or one
under Cash and Bank or Cash at Bank, Financing for Equity and anything
under Loans, Investing for an asset class's `Account`, Operating for the
rest. The cash accounts' own movement, negated back, is the net change;
the cash at the end is their balance at the end, at the start that less
the net change. Because every entry balances, operating, investing and
financing come to the net change.

Tests (*Testing: Unit*, "Running the tests"):
- "cash-flow-statement" (`shared-fixtures/tests/cash-flow-statement.csv`, by `make test-steps`)
- "the statement of cash flows starts from the net profit and adds each balance sheet account's movement by activity, as data, coming to the cash accounts' own movement" (`backend/test/core-api.test.ts`)

## Landed costs

`land-cost` (`addLandedCost`) makes freight, duty or insurance part of
the cost of the goods of a purchase invoice. The payee's bill is posted
on account (`post-on-account`, AP, `LANDED-<invoice>` unless a reference
is given) to Landed Costs (`pay-account`, an asset that clears), taxed
by its tax code. The invoice's goods are its purchase entries (`Invoice`,
not reversed), each with its Inventory line (`header-of`) and the
quantity on its On Hand account; the amount is spread by their value, or
by their quantity (basis `quantity`), rounded half up, the last the
rest. Each share goes in proportion to what is still on hand of what
was bought (`on-hand`, at most the quantity bought) to the goods'
Inventory account, the rest to their Cost of Goods Sold account, the same
product (`account-product`: its Item, Location and Dimensions); Landed
Costs is credited (`landed-cost`, `<reference>-SPREAD`, `Landed On` the
invoice). Value posted to Inventory with no quantity joins the layers on
hand (`replay-layers`), so the cost reaches cost of goods sold when they
are sold. Each is kept in the ledger's register (`landed-costs-root`,
kind `Landed Cost`: Invoice, Payee, Amount, Basis, Entry, Kept);
`listLandedCosts` lists them with what went into stock and what into
cost of goods sold. `purchaseGoodsOnAccountSimple` (a purchase invoice of
one line of goods) is for the steps.

Tests (*Testing: Unit*, "Running the tests"):
- "landed-costs" (`shared-fixtures/tests/landed-costs.csv`, by `make test-steps`)
- "a landed cost is billed on account and spread over the goods of a purchase invoice by value or quantity, into stock for what is on hand and cost of goods sold for what is sold" (`backend/test/core-api.test.ts`)

## Price lists

A `Price List` is the business's own (`Price Lists` branch;
`createPriceList`, `getPriceLists` with each one's prices and the
customers on it). Its `Price`s (`set-list-price`, `setListPrice`;
`getPriceListPrices`, of one list or all) are each an `Item`, a
`Minimum Quantity`, a `Price` and optional `From` and `To` days, keyed
by item, minimum and From: setting the same again replaces it, no price
retires it (`Retired`), nothing is removed (`price-list-prices` leaves
retired ones out). A contact's `Price List` (`setContactPriceList`,
blank to take it off) decides what it pays: `price-for` (`getPrice`)
takes the lowest of the list's prices for the item whose minimum is at
or below the quantity and whose days include the day, the larger
minimum on a tie, else the item's `Retail Price`; it returns where the
price came from. `completePosSale` prices a line given no price by
`price-for` for the sale's customer.

Tests (*Testing: Unit*, "Running the tests"):
- "price-lists" (`shared-fixtures/tests/price-lists.csv`, by `make test-steps`)
- "a customer on a price list pays the lowest of its prices that fit the quantity and the day, else the retail price, at the till too" (`backend/test/core-api.test.ts`)

## Gross profit and stock turns

`gross-profit` (`getGrossProfit`) compares sales with their cost from the
fundamental accounts: those under Sales Revenue, Cost of Goods Sold,
Write-offs and Inventory (`header-of`: the second name of an account's
path), each grouped by `axis-value` along the axis asked for, and only
those whose value along a second axis is the one given (Within). Over
the period (the start of the financial year of its end, `book-year-start`,
to today, when not given): sales and cost leave closing entries out;
inventory is its balance at the end, and at the start that less what
moved in the period, opening entries not counting as movement, so a
period beginning a ledger starts with its opening stock.
`gross-profit-measures` works out, per group and for the whole: gross
profit (sales less cost of goods sold), margin (gross profit as a
percentage of sales, one place), the average inventory (half the start
and end, rounded half up), stock turns (cost over the average, two
places), days of stock (the average over cost, times the period's days,
one place) and the gross margin return on inventory (gross profit over
the average, two places); a ratio is blank when what it divides by is
nothing. The whole is the last row, `total` yes.

Tests (*Testing: Unit*, "Running the tests"):
- "gross-profit" (`shared-fixtures/tests/gross-profit.csv`, by `make test-steps`)
- "gross profit and stock turns compare sales with their cost at any level of the fundamental accounts, within any value of another" (`backend/test/core-api.test.ts`)

## Credit cards and petty cash

A credit card is an account under Credit Cards, a liability
(`credit-cards-header`; `addCreditCard`, its `Card Limit`); a petty cash
float an account under Petty Cash, an asset whose `Cash Flow` is Cash
(`petty-cash-header`; `addPettyCash`, its `Float`, filled at once).
`spending-accounts` lists both as #(Account Kind Limit) and
`spending-account` finds one by name; `reconcilable-accounts` includes
them. `spend` (`spendFromAccount`) records a receipt through `post-receipt`: the amount paid,
tax included, its tax taken out by the code's rate (rounded half up) and
treated as a purchase (`tax-treatment`); `spend-posting`
(`CARD-<date>` or `PETTY-<date>`) debits the expense the rest plus any
tax not claimable and the code's account the claimable tax, and credits
the card or float the whole, with the code's relations for the return.
A card is refused past its limit (when it has one), a float past what it
holds. `top-up` (`topUpPettyCash`) fills a float back to its Float from a
bank account (`petty-cash-top-up`, `TOPUP-<date>`; nothing when full);
`payCreditCard` pays a card from a bank account, all it owes unless an
amount is given (`card-payment`, `CARDPAY-<date>`).
`listSpendingAccounts` gives each with its balance, limit or float, what
is left to spend and what a float needs to be full.

Tests (*Testing: Unit*, "Running the tests"):
- "cards-and-petty-cash" (`shared-fixtures/tests/cards-and-petty-cash.csv`, by `make test-steps`)
- "a credit card owes what is spent on it to its limit until paid from the bank, and a petty cash float pays receipts and is topped up by what was spent, each receipt's tax taken out of it" (`backend/test/core-api.test.ts`)

## Quality: checklists, inspections and held stock

The business writes its own checklists (`createChecklist`: a Checklist
under Checklists, its Stage receiving, in-process, final or monitoring,
and an Item, Supplier and Location it is for, any or none) and their
checks (`addCheck`: a Check, `Check <n>`, with its Order, Question and
Check Kind, pass-fail, measure or text; a measure's Lower Limit, Upper
Limit and Unit, each limit a number or blank). `listChecklists` and
`getChecklist` read them back.

`startInspection` begins an Inspection, `INSP-<n>` under Inspections, of
an item at a location (`quality-product`: of a lot when one is named,
refused when that lot is not held there) against a checklist with checks:
its Quantity, Date, Inspector and Status open. `recordInspectionResult`
answers one check by number (`check-result`: pass or fail, any case; a
measure a number within its limits, both inclusive; a note any answer;
blank refused), an Inspection Result `Result <n>` with its Answer and
Passed, replaced when answered again. `finishInspection` refuses until
every check is answered; it passes when every answer passed. A failed
inspection holds the stock inspected (`hold-stock`), its supplier the
checklist's, the report's description naming each failed check with its
answer. `getInspection` lists its checks with limits, answers, whether
each passed, how many times each was answered and its first answer, and
`listInspections` the inspections, latest first.

`hold-stock` (and `holdStock`, by hand, with a reason) needs the
business's quarantine location (`setQuarantineLocation`, a Quarantine
Location of the business; `quarantine-location` refuses without one). It
moves the stock there (`quality-move`, `NCR-<n>-HOLD`), so it is no
longer on hand where it was; a lot keeps its dimension, so lot use
(`consume-lots`) passes it over. At the quarantine location
(`quarantined?`):

- `require-on-hand`, through which every sale, transfer, write-off,
  dispatch, issue and assembly takes stock, refuses all but a release (a
  rework is one), a scrapping or a return;
- `consume-lots`, and `useInInspection` for a reagent, refuse to use lots;
- `stock-take` refuses a count that differs from what is held.

Stock reaches the quarantine location only by being held:
`require-not-into-quarantine` refuses a purchase, a receipt (`stock-receipt`),
a transfer or an assembly into it. `setQuarantineLocation` refuses
another location while any report holds stock. So held stock leaves only
as its report decides (D-6). Holding stock
opens a Nonconformance, `NCR-<n>` under Nonconformances: Item, Location
(where from), Lot, Quantity, Held, Date, Description, Status open, and
its Inspection and Supplier when known. `disposeNonconformance` records
what becomes of all or part of what is held, a Disposition (`Disposition
<n>`: Disposition, Quantity, Date, Note, Entry Reference, its entry
`NCR-<n>-<DISPOSITION>-<k>`): release (used as is, or passed when
inspected again) and rework move it back to where it came from
(`quality-move`); scrap writes it off (`quality-scrap`); return sends it
to the supplier, the report's unless one is named (`supplier-return`); stock held by hand has none, so a return of it names one.
Held goes down by the quantity and the report closes at nil; more than
is held, or anything on a closed report, is refused.
`listNonconformances` lists the reports, latest first, with what became
of each. The screens are Checklists (`/quality/checklists`),
Inspections (`/quality/inspections`) and Nonconformances
(`/quality/nonconformances`), under Quality.

Tests (*Testing: Unit*, "Running the tests"):
- "quality-inspection" (`shared-fixtures/tests/quality-inspection.csv`, by `make test-steps`)
- "stock failing its checklist is held at the quarantine location under a nonconformance report, then released, reworked, scrapped or returned to its supplier, lots kept apart" (`backend/test/core-api.test.ts`)

## Quality: instruments, reagents, control samples and the review

`addInstrument` keeps an Instrument (under Instruments) and its Calibration
Interval in days; `calibrateInstrument` a Calibration (`Calibration <n>`:
Order, Date, Result pass or fail, Due the day plus the interval when it
passed, Certificate, By). `calibration-on` says whether an instrument was
in calibration on a day: its latest calibration on or before the day
passed and is due after it (`in-calibration`), else `due`,
`out-of-calibration` (it failed) or `never`. `listInstruments` lists
them with that status on a day.

`useInInspection` records what an open inspection is made with, a Use
(`Use <n>`: Use Kind, Used, Lot, Expiration Date): an instrument only
while in calibration on the inspection's day; a reagent, an item kept in
lots, only of a lot held at the location named that has not expired by
that day. `getBatchRecord` lists the inspections of an item's lot, by
stage (receiving, in-process, final, then monitoring) then day and
number, with what each used. When an instrument fails a calibration,
`instrumentImpact` lists every finished inspection that used it from its
last passed calibration before that failure up to the failure, to be
tested again.

`recordInspectionResult` keeps, on each answer, Times Answered, the First
Answer and Changed To Pass when a failing answer became a passing one.
`startControlInspection` gives a control sample: an Inspection like any
other (numbered with them, shown as an item, location and lot), its
Control Expected pass or fail, which `listInspections` and
`getInspection` do not show. `finishInspection` holds nothing for it and
keeps its Control Outcome: correct, false positive (a good sample failed)
or false negative (a bad one passed).

`qualityReview` takes the finished inspections between two days and
groups them by inspector, checklist, the checklist's supplier and each
instrument used. Of each group's ordinary inspections it gives the
count, the failures, the rate in basis points and z in hundredths,
(failed - n p) / sqrt(n p (1 - p)) with p the failure rate of all the
ordinary inspections (0 when p is 0 or 1); of its control samples the
count, false positives and false negatives; the answers changed to pass;
and the passing measures within a tenth of their range of a limit
(`measure-near-limit`) out of all measures. Flags: `failure rate high` or
`low` (five or more inspections, z at least 2 either way), `control
sample missed`, `answers changed to pass` (two or more), `readings
bunched near limits` (more than half of five or more measures). The
screens are Instruments (`/quality/instruments`) and Quality Review
(`/quality/review`, the control samples, the review and the batch
record); Inspections records the instruments and reagents used, and an
inspection's answers show each answer given more than once, how often and
the first given.

Tests (*Testing: Unit*, "Running the tests"):
- "quality-review" (`shared-fixtures/tests/quality-review.csv`, by `make test-steps`; what it shows on the screens by `make test-steps-browser`)
- "inspections use instruments in calibration and unexpired reagents; control samples catch false results; the review flags failure rates far from the rest, answers changed to pass and readings bunched near limits" (`backend/test/core-api.test.ts`)
- "a failed calibration puts in doubt only what was tested since the last good one; a good control sample failed holds nothing; the review compares each supplier and flags a rate far below, but not under five inspections" (`backend/test/core-api.test.ts`)

## Bank files

`setPayeeBankDetails` keeps where a contact (a supplier, an employee) is
paid: Routing Detail (a BSB, `aba-bsb`: six digits, kept as 000-000),
Account Number (`aba-account`: one to nine digits or hyphens) and
Account Title (the contact's name when blank). `setBankFileDetails`
keeps a bank account's: its Routing Detail and Account Number, Bank Code
(three letters, upper-cased), APCA User Name and APCA User Id (six
digits). `exportBankFile` makes the bank file (`bank-file`) of what a
bank account paid payees on a day (`aba-payments`): each entry of that
day crediting the account is one payment, of what the account was
credited, to its payee, the one contact whose account it debits (the
account's Contact, else the contact it is named for, as an employee's
expense claims account: `payee-of`); an entry with no payee (a bank fee,
a card paid) is left out and one with two is refused. The file is the
Australian Banking Association's (ABA, Cemtex, Direct Entry): a
descriptive record (0: reel 01, bank code, user name, user ID, the
description cut to 12, the day as DDMMYY), a detail record (1) crediting
(50) each payee's BSB and account its amount in cents, the account title,
the entry's reference as the lodgement reference, the paying account as
the trace and the user name as remitter, then, balanced, a debit (13) of
the total from the paying account, and the file total record (7: 999-999,
net, credits, debits, the count of detail records). Each record is 120
characters of printable ASCII (`aba-ascii`), ended CR LF; text is cut
and padded with blanks (`aba-text`), numbers padded before
(`aba-right`). Refused without the bank's details, without payments on
the day, or naming the payees without bank details. It returns the file's
name (`<bank>-<day>.aba`), the payments, their total and the content in
base64; the Bank Files screen (`/gl/bank-files`) offers it as a download
(`formOutcomes.bankFile`).

Tests (*Testing: Unit*, "Running the tests"):
- "bank-files" (`shared-fixtures/tests/bank-files.csv`, by `make test-steps`)
- "a bank file holds a day's payments from a bank account, a credit to each payee's BSB and account, optionally balanced by the paying account's debit, each record 120 characters" (`backend/test/core-api.test.ts`)

## Documents kept with the books

`attachDocument` keeps a document with what a reference names
(`attachable`: an entry of the ledger, else an invoice, else an expense
claim; refused otherwise): an `Attachment` child, `<n> <file name>`,
with File Name, Media Type (`application/octet-stream` when none is
given), Size (the bytes of the decoded content) and Content (base64). A
document that does not decode is refused, as is one over 5 MB; one is
never removed, and another is numbered beside it. `listAttachments`
lists a reference's documents (name, file name, media type, size) and
`getAttachment` returns one's file name, media type and content. The
Documents screen (`/gl/documents`) keeps one with the `document`
control of `Form.svelte`, which reads the chosen file as a data URL
and gives its value as JSON of name, type and base64; its outcome
(`formOutcomes.attachedDocuments`) offers each as a download link, an
Outcome's `files`.

Tests (*Testing: Unit*, "Running the tests"):
- "documents" (`shared-fixtures/tests/documents.csv`, by `make test-steps`)
- "a document is kept with an entry, an invoice or an expense claim by its reference, numbered beside the others, and returned as it was given" (`backend/test/core-api.test.ts`)

## Expense claims

`submitExpenseClaim` keeps an employee's claim (an `Expense Claim`,
`CLAIM-<n>`, in the ledger's register `expense-claims-root`): Employee
(one of the business's employees), Payee, Expense (an account), Amount
with tax, Tax Code, Date, Receipt, Memo, Status submitted; it posts
nothing. `decideExpenseClaim` decides a submitted claim once: approve
posts it as a receipt (`post-receipt`, the shared core of `spend`) owed
to the employee's account under Expense Claims, a liability
(`claim-account`), its reference the claim's name, and keeps its Entry;
decline keeps a reason (`Declined Because`). `reimburseEmployee` pays
the employee all their claims account holds from a bank account
(`claim-reimbursement`, `REIMBURSE-<date>`) and marks their approved
claims reimbursed (`Reimbursed By`). `listExpenseClaims` lists them,
newest first, a declined one with why (`Declined Because`); the Expense
Claims screen shows it.

Tests (*Testing: Unit*, "Running the tests"):
- "expense-claims" (`shared-fixtures/tests/expense-claims.csv`, by `make test-steps`)
- "an expense claim waits for approval, then posts the expense and its tax owed to the employee, who is reimbursed from the bank" (`backend/test/core-api.test.ts`)

## Accruals and the change of ledgers

An amount earned or incurred by a day but not yet invoiced is an
`Accrual` in the ledger's own register (`accruals-root`). `accrue`
(`accrueAmount`) posts it (`accrual`, `ACCRUE-<name>-<date>`): an
expense debited and Accrued Expenses (a liability) credited, or, for an
account of the Income type (`type-of`), Accrued Income (an asset)
debited and the income credited; no tax (the invoice carries it). It is
reversed on a later day, the day after unless said, by
`schedule-reversal`: a recurring journal `<reference>-REVERSAL` of one
occurrence, every line of the entry negated, each named by its whole
path (`account-path`), related to the entry (`Reversal Of`).
`listAccruals` lists the accruals of the ledger and of those carried
forward into it, each `pending` or `reversed in <ledger>`
(`accrual-state`).

A schedule does not stop at the end of an accounting period:

- `post-due` posts the recurring journals of the ledger and of every
  ledger carried forward into it (`ledger-and-earlier`), each
  occurrence in the ledger its day belongs in (`ledger-for-date`): a
  ledger whose balances were carried forward keeps the days up to the end
  of the period it closed (`carried-year-end`, `period-last-day`: the
  rollover's day when it ends a financial year, else the day before) and
  passes later days to the ledger it was carried to, each line to the
  same account there (`mirror`). So an accrual's reversal, a
  prepayment's later months, a loan's instalments and depreciation
  carry on in the new year's ledger.
- `rollover` first reverses, in the old ledger, every occurrence of a
  recurring journal already posted there for a day after that period
  (`reverse-entry` on its own day), then carries the balances
  (`carry-balances`), then posts what is due in the new ledger
  (`post-due`): what was posted early is moved, never removed.
- An accrual made in a ledger after its balances were carried forward
  also corrects the next ledger's opening (`carry-late`,
  `carried-adjustment`, `<reference>-CARRIED` dated its opening day):
  its balance sheet lines to the same accounts, its income and expense
  to Retained Earnings, and on to any ledger after that.
- `ledger-chain` is every ledger linked by rollovers, the earliest
  first (`ledger-and-later`); a prepayment's charges are summed across
  it (`prepaid-recognised`), and `listPrepayments` lists those of the
  ledger and of the ledgers carried forward into it.

Tests (*Testing: Unit*, "Running the tests"):
- "accruals" (`shared-fixtures/tests/accruals.csv`, by `make test-steps`)
- "an accrual reverses by itself, and its reversal, a prepayment's later months and a late accrual each land in the ledger of the period they belong to after a rollover" (`backend/test/core-api.test.ts`)

## Prepayments and insurance

A cost paid ahead for some months (business insurance, key person
insurance, a subscription, a lease paid in advance) is a `Prepayment` in
the ledger's own register (`prepayments-root`). `prepay`
(`prepayExpense`) buys it from a provider on a purchase invoice on
account (`post-on-account`, `PREPAID-<name>-INVOICE` unless a reference
is given) to Prepayments (`prepayments-account`), its tax claimed by its
tax code; what cannot be claimed stays in the prepaid `Total`. The total
is charged to its expense account a month at a time by a recurring
journal (`PREPAID-<name>`, monthly, as many occurrences as months)
related to it (`Prepayment`); `recurring-lines` works out each month's
share when it posts (`prepaid-share`: equal shares, the last the rest),
each occurrence marked `Prepayment` and `Prepaid Amount`.
`listPrepayments` lists each with what is charged so far
(`prepaid-recognised`) and still prepaid. Its months after the year end
are charged in the next year's ledger ("Accruals and the change of
ledgers").

Tests (*Testing: Unit*, "Running the tests"):
- "prepayments" (`shared-fixtures/tests/prepayments.csv`, by `make test-steps`)
- "a cost paid ahead is charged a month at a time by its recurring journal, and a pre-tax deduction comes off before the withholdings" (`backend/test/core-api.test.ts`)

## Fringe benefits tax

Nothing about fringe benefits is built in. An **FBT prototype**
(application data `FBT Prototypes`, each an `FBT Prototype`; Australia
is the one shipped: rate 47, year from 04-01, gross-ups 2.0802 and
1.8868, reporting threshold 2000.00, and its `Benefit Category`s:
executive car by the statutory formula or operating cost, leased
vehicle, child care, school fees, education for dependants, an
employee's higher education, compulsory training, and the rest) is
made the business's own by `apply-fbt-prototype` (`listFbtPrototypes`,
`applyFbtPrototype`), under its `Benefit Categories` (`fbt-settings`:
`FBT Year Start`, `FBT Rate`, `Type 1 Gross-up`, `Type 2 Gross-up`,
`Reporting Threshold`; `listBenefitCategories`). Each category has a
`Method` (Statutory, Operating cost, Expense payment, Exempt), a
`Statutory Rate`, an `Otherwise Deductible` share, a `Gross-up Type`
and whether it is `Reportable`.

`record-benefit` (`recordFringeBenefit`) records a `Fringe Benefit`
(`benefits-root`) given an employee in a category from a day (to a day):
its cost, a car's base value and business use, the employee's
contribution, and its own otherwise deductible share; `listFringeBenefits`
lists them. `benefit-value` is its taxable value in an FBT year
(`fbt-year`): a car by its base value at the statutory rate over the
days it was available, or its operating cost less the business use; an
expense payment its cost less the share the employee could have
deducted; less the contribution, never below nothing. `fbt-return`
(`getFbtReturn`) totals the values by gross-up type, grosses them up,
works out the tax, and reports each employee's reportable benefits
grossed up at the type 2 rate over the threshold. `lodge-fbt`
(`lodgeFbtReturn`, `fbt-liability`) charges the tax once a year
(`fbt-lodged`): Fringe Benefits Tax debited, FBT Payable credited.

Tests (*Testing: Unit*, "Running the tests"):
- "fringe-benefits" (`shared-fixtures/tests/fringe-benefits.csv`, by `make test-steps`)
- "fringe benefits are valued by their categories as data, grossed up by type, taxed for the FBT year, reported per employee, and lodged once" (`backend/test/core-api.test.ts`)
- "credit limits, reminders, the cash position and forecast, stock-out risk, the period lock, quotations, invoice PDFs, customer self-registration and sign-in and a preferred word each give their figures" (`backend/test/core-api.test.ts`)
- "invoices are posted, paid and discarded by id, orders are received and dispatched against, a stock take is completed, and tax rates, pay items, words, user settings, locations, items, managers and phones are kept" (`backend/test/core-api.test.ts`)
- "currencies are bought, sold and translated, banks and locations set up, tax authorities and return boxes kept, users, languages, hierarchies, contact people, item sources, journals, staged entries, entities, the till and the project clock each do what they say" (`backend/test/core-api.test.ts`)

## Profit centers

A profit center is a line of a business with a profit of its own, at
every location: soft drinks, or beer, wine and spirits; parts, or
labour. Kind `Profit Center` under the business's `Profit Centers`,
made by `createProfitCenter` (`create-profit-center`: a name the
business has not used) and listed by `getProfitCenters` (each one's
category and the items named to it).

What belongs to a profit center is data. `setProfitCenterCategory`
makes it stand for a value of any hierarchy of items the business makes
(its `Covers`): a Category, a Menu, a Product Line. Every item with that
value, or a value within it, is the profit center's. `setItemProfitCenter`
names an item to a profit center of its own, whatever its hierarchies
say: a service (Labour), or a recipe (a Rum and Cola, a pre-framed
window, made from its Bill of Materials, so its cost of goods sold is
the cost of what went into it); a blank name goes back to its
hierarchies. `item-profit-center` decides: the item's own, else the
profit center standing for the nearest of its values (`value-chain`),
else none.

A profit center is reported on top of the accounts, never nested in
them: the accounts stay one per location and item (and its shape's
values). Nothing is posted when a profit center's items change; an item
named to another profit center takes its whole history with it, since
the reports ask the item where it belongs each time.

Reports find a profit center as an axis: `getAxisValues` lists
`Profit Center` and its values in the group `account` when the
business has any, and `getProfitAndLossByAxis` groups each account by
its item's profit center (`axis-value`).

Closing (`closing`, `closing-lines`): each Income and Expense
account's balance is closed as before, and the net of the accounts of
each profit center's items goes to its own retained earnings, a sibling
of the account named, `<retained> (<profit center>)`, made by the first
close that needs it (`retained-account`, `retained-lines`); the rest
to the account named. `closeBooks` and `previewCloseBooks` give the
net income of each in `profitCenterBreakdown` (blank for the rest). The
rollover carries each retained earnings account forward like any other.

Tests (*Testing: Unit*, "Running the tests"):
- "profit-centers" (`shared-fixtures/tests/profit-centers.csv`, by `make test-steps`)
- "a profit center is a line of the business at every location, reported on top of the accounts of its items: they stay one per location and item, an item moving to another takes its whole history with it, and each closes to its own retained earnings" (`backend/test/core-api.test.ts`)

## Operations

Configuration records things and their relations:

- Businesses and users: `createBusiness`, `createUser`,
  `user-roles`, `setUserRoles`.
- Banking: `nominateBankAccount`, `buildBankCurrencyStructure`.
- Things: `createLocation`, `createItem`, `storable?`,
  `createContact`, `create-employee`, `setEmployeeManager`, `create-plant`,
  `ensure-skill`, `tag-skill`, `set-item-source`, `item-source`.
- Hierarchy: `set-group`, `group-of`, `rename-by-name`.
- Recipes (bills of materials, prototypes, proposals, projects):
  `set-line`, `get-lines`, `removeLine` (a line retired),
  `recipe-owner`, `create-prototype`,
  `instantiate-proposal`, `accept-proposal`, `schedule-risk`, `project-margin`.

Each transaction posts one entry: one event, however many lines, with money
and every quantity unit each adding up to zero on their own.

- Trading: `purchase` and `sell` take a `Trade`. Only the item, the
  quantity and the unit amount are required. With no counterparty the trade
  is for cash; with no location the business does not distinguish its
  places; tax and the order delivered are optional. `payment` settles a
  contact's account.
- Orders: `placePurchaseOrder` and `placeSalesOrder` post only to counter
  accounts, so an order changes nothing the business reports; `on-order`
  reads what remains.
- Stock: `stock-receipt`, `stock-dispatch`, `stock-transfer`, `writeOff`,
  `stockTake`, `openContainer`, `convert-space`, `storageSpace`, `previewAssembly` (each material an assembly
  would use and its cost, first in, first out; nothing posted), and `assemble` (from a recipe's Material
  lines; *Project Builder*, "Assembling from a bill of materials"). A service item (Storable = no) is refused
  by all of them.
- Cost of stock leaving (a sale's cost of goods sold, a transfer, a
  write-off, stock missing at a count) is first in, first out, per item and
  location, from layers read back from the journal (`stock-layers`,
  `cost-of`): each entry that brings quantity into On Hand with value into
  Inventory is one layer, a transfer arrives as the source's layers (its
  `From Location` relation), and stock found at a count is valued at the
  newest layer's unit cost (`cost-of-found`).
- The year-end stock take (`stock-take`, at year end) is
  the count the year's accounts rest on. It is recorded even when it agrees
  with the books (with the count as its `Counted` relation, and marked
  `Year End Count`), values any difference at the average cost held, and
  merges the item's layers at that location into one at their average
  cost.
- The year-end count is per item per location. `stock-take-sheet` lists
  each item at each location (what the books hold and any
  count confirmed for the date) for a point-of-sale terminal or a phone
  app; `confirm-count` confirms one line, with the number counted or, left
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
  `Carried Forward To` relation and the new ledger's `Opened On`, by
  which scheduled entries find the ledger their day belongs in
  ("Accruals and the change of ledgers").
- People and plant: `clockInToProject`, `clockOutOfProject`, `clock-on`,
  `clock-off`, and `payEmployeeWages` (`pay-wages`); the pay items and pay
  periods are the business's own.
- Corrections and period end: `reverse-entry`, `closePeriod`, `closeBooks`
  (its lines from `closing-lines`), `createLedger`, `rollover`
  (`preview-rollover` works it out and keeps nothing). Each ledger has its own accounts; `rollover`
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

Each call takes its arguments in the order of its step screen's fields in
`shared-fixtures/steps.entities` (checked by a unit test). Reads
(`exists`, `getTrialBalance`, `getProfitAndLoss`, `getBalanceSheet`,
`getProfitAndLossByAxis`, `getInventoryListing`, `getUserRoles`,
`getRecipeLines`, `getProject`, `getEntry`, `getItemSource`, `getGroup`,
`getTranslation`, `getStockTakeSheet`) are calls like any other. The
year-end count is confirmed with `confirmStockCount` (an empty count
confirms the books' quantity) and `completeYearEndStockTake` (the
automatic option).

The backend (`server/server.erl`) serves it at `/api/call`, its only
mount (the running version is the call `getHealth`). `PORT` sets its port (default
3001).

## Running it

The step runner drives every core step through the frontend API, exactly
as a frontend would: session screens become `login`, `selectBusiness` and
`switchSession`; data screens call their `api_function` with the step's
values; every verify (`CORE_API_VERIFY`) is answered by API reads. The
calls go over HTTP to the backend at `STEP_RUNNER_API_URL`; with none
set, the step runner starts an Erlang backend of its own on a fresh
database, on a free port (`backend/scripts/erlang-backend.ts`), and stops
it when it is done.

- `make test-e2e-tutorials` runs the Retail, Manufacturing, Project
  Builder and Border Trading fixtures that way, each through
  `test-e2e-tutorial`, `test-e2e-manufacturing-tutorial`,
  `test-e2e-project-builder-tutorial` and `test-e2e-border-tutorial`.

The backend the screens use keeps its database, `backend/data/core.sqlite`, removed by
`make reset-db`. A run with any failed step exits non-zero.

The languages, the menu and the types of contacts (with each type's
header account), locations, addresses, phones and contact people are
application data (`application/application.entities`), loaded at
installation with the business types (`APPLICATION_BRANCHES`); the
translations are the vocabulary's `Translation: <language>` relations.

## Steps only the tests use

Besides the screens' calls, the backend serves calls only the steps use:
each a step screen of `shared-fixtures/steps.entities` with no page of its own,
whose values are the step's, in the screen's field order. Each does one
thing a page does in several gestures:

| Call | What it does |
|---|---|
| `createCustomerSimple`, `createProviderSimple`, `createEmployeeAt` | a customer, a provider; an employee working at a location |
| `createUncategorizedItem`, `setItemCostAndPackSize` | an item; its cost and package quantity from a provider (its source) |
| `createUserSimple`, `setUserRolesSimple` | a user who can sign in, with roles (a comma-separated list); a user's roles |
| `createHierarchySimple`, `createHierarchyValueSimple`, `createItemGroupValue`, `addItemGroupValueViaStructurePopup`, `addLocationGroupValueViaStructurePopup` | a hierarchy of items or locations; a value of one (made if not there) |
| `createHierarchyValueWithin`, `setHierarchyParentSimple`, `setLocationGroup`, `tagItemHierarchy` | a value made within another; an item, location or value put in a value of a hierarchy |
| `setAddressSimple` | a contact's or location's address of a type, its lines one by one (`setTypedAddress` takes them as a record) |
| `saveHierarchyPrototypeSimple`, `createHierarchyFromPrototypeSimple` | a hierarchy kept as a prototype; a hierarchy made from one |
| `setEmployeeGroup`, `setEmployeeManagerViaStructurePopup` | the Structure screen's org chart: an employee put in a value of a hierarchy; an employee's manager |
| `renameEntitySimple` | a thing renamed by its name (and its parent's, where two share a name) |
| `addBusinessCurrencySimple`, `setContactCurrencySimple`, `nominateBankAccountSimple`, `buildBankCurrencyStructureSimple`, `addBankAccountSimple` | a currency of the business; a contact's currency; a bank account the business banks with; its Cash at Bank account in a currency; a bank account opened in one |
| `cashPurchaseSimple`, `cashSaleSimple`, `posSaleSimple`, `posSaleInLedgerSimple`, `posSalePaidInSimple` | one line bought or sold on the spot at a location (in a ledger; at a till, paid into one of its drawers) |
| `createPurchaseOrderInCartons` | a purchase order in cartons, the quantity in the item's units by its source's package quantity |
| `receiveStockWithCombination`, `transferItemsSimple` | stock received into a value of a storage hierarchy; stock moved between two locations |
| `assembleFromBomSimple` | an assembly made from its bill of materials |
| `stageJournalLine`, `postJournalEntrySimple`, `reverseEntrySimple` | a line of a journal entry staged; the entry posted; a posted entry reversed by its reference |
| `postOnAccountInvoiceSimple` | an on-account invoice of one line that is not stock, posted |
| `closeBooksSimple`, `rolloverToNewPeriodSimple` | the year closed; its balances carried into a new ledger |

Among the others, `approveStagedEntrySimple`, `stagePaymentSimple`,
`setEmployeeSalarySimple` and
`createRecurringJournalSimple` (a recurring journal of two lines);
`setTranslationSimple` and `createEntitySimple` change the vocabulary as
the Translations screen does (`add-word`: the application's own in the
Global Business, else the business's); and `Check Entity Exists` finds a
ledger by name. Menu access by role, and translations beyond one relation
per language, are not served.

## Tests

Tests (*Testing: Unit*, "Running the tests"):
- "user-roles-change-again" (`shared-fixtures/tests/user-roles-change-again.csv`): a user's roles changed again and again, through `setUserRolesApi`
- "the frontend API refuses a call without a session, an unknown function, and a wrong password" (`backend/test/core-api.test.ts`)
- "the session holds the user, the business and the ledger; a form never has to send them" (`backend/test/core-api.test.ts`)
- "every call takes its step screen's fields, in their order" (`backend/test/core-api.test.ts`)
