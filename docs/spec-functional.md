# Functional Specification

What the system does, for whom, and by what rules, without saying how
it is built. With this document, the screens' purposes and the
acceptance scenarios at its end, an implementation in any language and
on any storage should behave as this one does. The companion
*Implementation Specification* (`docs/spec-implementation.md`) records
every decision about how this system is built.

Both are distilled from the User Manual and the Programmer's Manual,
which stay the sources of truth. `make check-specs` fails when a screen,
a posting rule, a call or a Makefile target is missing from them.

Conventions used here:

- **Money** is held as whole minor units (cents) of its currency.
  Quantities are held in an item's own unit. Every calculation that
  divides rounds **half up** to the minor unit, unless a rule says
  otherwise.
- **Dates** are calendar days, written YYYY-MM-DD. A period "from A to B"
  includes both A and B.
- A **refusal** is an operation rejected with a message to the user.
  A refused operation changes nothing.

## 1. Purpose and principles

The system is a multi-business, multi-ledger, multilingual double-entry
accounting and operations application for small businesses: buying,
selling, stock, payroll, jobs and projects, fixed assets, loans, taxes
and the year end. It is used through a web interface, a character
terminal interface, and a programmable call interface. All three offer
the same operations.

These principles hold everywhere:

1. **Double entry.** Every amount is a line of a journal entry. The
   lines of an entry add up to zero, separately for every unit: the home
   currency, each foreign currency, each item's quantity, each storage
   space's unit.
2. **Nothing is removed, only reversed.** A posted entry is never
   changed or deleted. A correction is a reversal entry, plus a new
   entry when needed. A thing (a contact, an account, an item) is
   retired, not deleted, once anything refers to it. The history of
   every change is kept, with who made it and when, and the Structured
   Editor shows a thing's history.
3. **Nothing is built in.** Classifications are data the business
   defines. These include hierarchies of locations, items and contacts,
   the rules stated in them, contact, address and phone types, tax
   codes, pay items, asset classes, benefit categories and income tax
   treatments. The application ships **prototypes**: libraries of
   ready-made data, such as a country's GST, payroll or depreciation
   rules. A business copies a prototype to make it its own, and may then
   change its copy.
4. **Global first, local on first use.** The application holds
   defaults: the vocabulary, menus, roles, contact types, charts of
   accounts and prototypes. A business sees the application's default
   until it changes it. Its change is then its own and affects no other
   business.
5. **Every word is translatable.** Every text on every screen, menu,
   message and document is a vocabulary word, shown in the user's
   language. A business may prefer an alternate word for a concept, for
   example *Vendor* or *Supplier* for *Provider*.
6. **Schedules are recurring journals.** Anything that recurs (rent,
   depreciation, a loan's repayments, a prepayment's monthly charge) is
   a recurring journal entry that posts each occurrence when its day
   comes.

## 2. Businesses, ledgers, users and sessions

- **The Global Business** exists from installation, with its own
  administrator (`admin`) and Administrator role. It never trades and
  has no ledger. Businesses are created from it.
- **A business** is created with:
  - a name;
  - a **business type** (Sole Trader, Partnership, Pty Ltd Company or
    Incorporated Company), which gives it its chart of accounts;
  - its home currency and any secondary currencies;
  - its partners (for a partnership);
  - its financial year start (a date, of which the month and day
    matter) and its reporting frequency.

  Creating it makes two ledgers, **Actual** and **Budget**, and the
  business's own administrator, `<business> Admin`, whose password is
  shown once.
- The business types differ in their equity accounts. A sole trader has
  Owner's Capital and Owner's Drawings. A partnership has Partners'
  Capital, Current Accounts and Drawings. A company has Share Capital,
  Reserves and Dividends. Every type has Retained Earnings.
- **A ledger** is a separate set of books of the business: Actual,
  Budget, or one created at a year-end rollover. Every account and entry
  lives in one ledger. A ledger may be locked through a date: no entry
  may be posted on or before it.
- **Users and roles** belong to a business. A user signs in once and
  works in any business where they are a user, with that business's
  roles. Roles limit which menus and screens are offered. Passwords have
  at least 8 characters. An inactive user cannot sign in, and their open
  sessions end.
- **A session** carries the user, the business and the ledger, chosen
  on `/session`.
- **Profit centres** are a business's own: lines of it with a profit of
  their own at every location (soft drinks; beer, wine and spirits;
  parts; labour), added on Business Structure (Profit Centers), each
  name once. A profit centre stands for a value of a hierarchy of items
  (a Category, a Menu, a Product Line); an item, a service or a recipe
  can be named to a profit centre of its own, which wins (§ 3.2, § 24). A user's own settings
  are their page size, number format, date format, language and
  password.
- **Recording.** While a user records, every operation of theirs that
  changed something is written down as a replayable test step (*§ 25*).

## 3. Accounts

### 3.1 The chart

A business's chart of accounts is its business type's chart. It has
five statement types: Asset, Liability, Equity, Income and Expense.
Accounts nest. A **header** is a total account: it is never posted to.

- A business may open an account under another, rename an account
  (other than the five types), and close an account it opened that has
  no postings and nothing under it.
- Accounts the system needs are opened on first use, under their type,
  when absent. Examples are Income Tax Payable, Prepayments and Freight
  Out.
- **Header accounts by contact type.** Each contact type names the
  header its contacts' accounts sit under: Customers under Accounts
  Receivable, Providers under Accounts Payable, and so on. Each contact
  has its own account under its type's header.

### 3.2 Product accounts: one account per product

Four headers are mandatory in every business: **Sales Revenue**, **Cost
of Goods Sold**, **Inventory** and **Write-offs**. Under each header:

1. **Miscellaneous**, for postings with no product.
2. Then the **Cartesian product** of a location and an item — the
   fundamental account of Sales Revenue, Cost of Goods Sold and
   Inventory — nested in this order:
   - the location;
   - the item;
   - each hierarchy a **product shape** names, which tells one of an
     item apart from another (for example a Size, a Container and a
     Temperature: themselves a Cartesian product, *375ml × Aluminium Can
     × Cold*).

Rules for the dimensions:

- The business's other hierarchies of locations and items (a Division,
  a Category, a Menu) and its profit centres are not levels of the
  chart: every report can group the accounts by them, so income, cost
  of goods sold and stock can be compared at any level.
- A hierarchy a shape names *tells apart*: a posting gives its value,
  else the item's or location's own value, else Miscellaneous.
- A dimension the business has nothing of drops out.
- Every level but the last is a total. The last is the product's own
  account, for example *Sales Revenue › Main Street › Umbrella ›
  Large*.

A product account is opened by the first posting that needs it. Until
then the chart shows it, and each total above it, as **virtual**.
Choosing a virtual account shows nothing. On the statements a product's
account is shown as one line named by what sets its price: the item,
then its values of the hierarchies the product shapes name, in the
shapes' order (brand, size, style), each name once — *Umbrella — Large*.
Its location, categories and profit centre are not in the line's name:
the statements' trees, which keep the nesting, say them. The account
still belongs to every value, and is reported under each.

**Profit centres.** A profit centre is reported on top of the accounts
of its items, never nested in them: the accounts stay one per location
and item. Nothing is posted when an item is named to another profit
centre; its whole history is then reported there.

A posting entered by hand names an account by its path from the header,
for example *Sales Revenue › Pier › Umbrella*. A header's own name
reaches its Miscellaneous. A total cannot be posted to.

### 3.3 Quantities, commitments and storage

- **Quantities** are kept beside the money, in each item's unit. Each
  product has On Hand, Units Bought, Units Sold, Written Off, Issued,
  Assembled and Count Adjustment.
- **Commitments** (orders not yet delivered) are kept in memorandum
  counter accounts.
- Neither quantities nor commitments appear on a statement.
- **Storage** is kept in accounts too. A location has a capacity in
  each **storage space**, which is a combination of values of
  hierarchies the business defines (High or Low, Inside or Outside, or
  any product of such factors). Each space has **Capacity Installed**,
  **Capacity Remaining** and **Capacity Occupied**, in a unit of its
  own. Setting a capacity posts the change. A movement of a product into
  or out of a location takes or frees space in each space whose values
  the product has. Opening a container frees the container's space and
  takes the space of what it held. Free space can be converted from one
  space into another at the rate between their units. The stock listing
  marks a location as over capacity in any space whose Remaining is
  below zero.

## 4. The journal

- **An entry** has a reference, a date, lines (account and amount;
  positive is a debit) and relations: what it was for, such as its
  counterparty, item, location, invoice or recurring journal. An entry
  is refused when:
  - it is in the Global Business;
  - it is dated on or before the ledger's lock date;
  - it names an account outside the ledger;
  - its lines do not add up to zero within each unit;
  - its reference already exists in the ledger.

  A line of nothing is left out.
- **Books and numbers.** Each entry is numbered in its book, next in
  sequence in the ledger, with no gaps (a posting refused takes no
  number): `MAN-000 000 001`. The books are MAN (the general journal:
  staged, reversed and recurring entries), SAL (sales: invoices, and
  sales, orders and proposals on account), PUR (purchases: invoices,
  purchases and orders on account, freight, landed costs, returns to
  suppliers), REC (cash receipts: receipts from customers, cash sales,
  loans drawn, currency sold, bad debts recovered, money in from the
  bank's own items), PAY (cash payments: payments to providers, cash
  purchases, cards, petty cash, claims, loan repayments, currency
  bought, tax settled, money out in the bank's own items), STK (stock:
  counts, transfers, assemblies, issues, dispatches, receipts, write-offs,
  quality moves, storage), PRL (payroll: wages, time) and ADJ
  (adjustments: accruals, depreciation, provisions, disposals, FX
  translation, profit allocation, closing and opening). Each posting
  rule names its book; the code is refused if one does not. The
  journal shows the number as the entry's reference and the entry's
  own reference as its description when it has none; an entry is found
  by either.
- **References** are unique in a ledger. An operation that makes its
  own reference takes the next free one by adding `-2`, `-3`, … when
  the base is taken. Standard references are given with each event in
  § 5.
- **Reversal.** Any entry may be reversed once, as `<reference>-REVERSAL`
  with every line negated, dated the day given. A reversed entry is
  left out wherever the system works out what is current: asset
  histories, provisions and loan histories.
- **Staged entries.** A journal can be typed a line at a time and kept
  as a staged entry until it is posted or discarded. Batches awaiting
  approval (payables, payments, general ledger vouchers) are staged
  entries. Until it is posted, a staged entry's lines can be listed and
  one taken out; staging that account again brings it back.
- **Recurring journals.** A recurring journal is a template with:
  - a start date and a recurrence: weekly, monthly, quarterly or yearly;
  - a number of occurrences, or none (repeats until ended);
  - lines that must balance.

  Each occurrence whose day has come and is not yet posted is posted.
  The first is posted under the template's reference and the rest as
  `<reference>-<date>`, each related to the template. This happens
  whenever the journal or the recurring entries are read or listed, and
  when the template is made. A monthly occurrence on the 31st falls on
  the last day of a shorter month. A recurring journal may be **ended**
  on a day: no occurrence after it is posted. Some recurring journals
  work out each occurrence's lines when it is posted, rather than from
  fixed lines: depreciation, loan instalments and prepayment charges.
- **Periods.** A ledger's reporting periods follow the business's
  financial year start and reporting frequency. A period can be closed,
  which locks the ledger through it, and reopened.

## 5. Business events and their postings

Every journal entry the system posts automatically is posted by one of
the events below, and nothing else posts. An event computes its figures,
posts one balanced entry, and relates the entry to what it concerns. A
line of zero is left out, and no account is opened for it.

| Event | Given | Debits | Credits |
|---|---|---|---|
| `purchase` | item, quantity, unit cost; optionally location, counterparty (none: cash), tax or tax code, currency, reference (`PURCHASE-…`), date, the order it delivers | stock: Inventory the cost (a new cost layer) and On Hand the quantity; a service: Cost of Goods Sold; the claimable tax to the tax account | the provider, or Cash and Bank: cost and tax; for stock, Units Bought the quantity |
| `sell` | item, quantity, unit price; the same options (`SALE-…`) | the customer, or the cash (in the sale's currency): price and tax; for stock, Cost of Goods Sold the first-in-first-out cost and Units Sold the quantity | Sales Revenue the price; the tax account the tax; for stock, Inventory the cost and On Hand the quantity |
| `order` | side (purchase or sales), counterparty, item, quantity, value | memorandum counter accounts only: an order changes nothing the business reports | |
| `on-account` | side, counterparty, amount, tax, reference; optionally revenue or expense account and tax account | a sale: the customer, amount plus tax; a purchase: the expense account (Expense if none) and the tax account | a sale: the revenue account (Sales Revenue if none) and the tax account (Sales Tax Payable if none); a purchase: the provider |
| `invoicing` | an invoice | a sale: the customer, total plus tax; a purchase: the expense account and the tax account | a sale: the revenue account and the tax account; a purchase: the provider |
| `settlement` | side, counterparty, amount, reference | a receipt: the cash in the counterparty's currency; a payment: the provider | the other side |
| `stock-receipt` | item, location, quantity | On Hand | Units Bought |
| `stock-dispatch` | item, location, quantity | Units Sold | On Hand |
| `stock-transfer` | item, from, to, quantity | the destination's On Hand and Inventory (the source's cost layers carried) | the source's |
| `write-off` | item, quantity, location (`WRITEOFF-…`) | Written Off the quantity; Write-offs the cost | On Hand; Inventory |
| `quality-move` | stock put on hold or released (`NCR-<n>-HOLD`, `-RELEASE-`, `-REWORK-`) | the destination's On Hand; Inventory the cost unless kept in lots | the source's |
| `quality-scrap` | held stock scrapped (`NCR-<n>-SCRAP-<k>`) | Written Off; Write-offs the cost unless kept in lots | On Hand; Inventory |
| `supplier-return` | held stock returned (`NCR-<n>-RETURN-<k>`) | Returned; the supplier the cost and the tax claimed unless kept in lots | On Hand; Inventory; the tax code's account |
| `lot-consumption` | the lot, quantity (`CONSUME-<item>` unless given) | Consumed the quantity | the lot's On Hand the quantity |
| `stock-issue` | item, location, quantity, into account | Issued the quantity; the account the cost | On Hand; Inventory |
| `count` | a stock count's difference and value (`STOCKTAKE-…`, `YEAR-END-COUNT-…`) | On Hand the difference; Inventory the value | Count Adjustment; Write-offs |
| `assembly` | assembly item, quantity, from and to locations (`ASSEMBLY-…`) | the assembly's On Hand at the destination and Inventory the materials' cost; each material's Assembled | each material's On Hand and Inventory at the source; the assembly's Assembled |
| `container-opening` | location, item, containers, the space they free and the space their contents take | the contents' space taken up | the containers' space freed |
| `storage-definition` | location, space, change of capacity | the space's Remaining | its Installed |
| `space-conversion` | location, from space, to space, quantities (`STORAGE-CONVERT-…`) | the first space's Installed; the second's Remaining | the first's Remaining; the second's Installed |
| `wages` | employee, gross, the part booked to jobs and projects, pay items; whether paid now (`WAGES-…`) | the wages account the gross less the booked part; each on-cost's share to the accounts the time was charged to and the rest to its expense account; when paid, the employee the net | the employee the gross less the booked part; each pay item's payee its amount; when paid, Cash and Bank the net |
| `time-card` | job, employee, hours' cost | the job's Work in Progress | the employee |
| `job-close` | job, its cost (`JOB-<job>-CLOSE`) | Job Costs | the job's Work in Progress |
| `freight` | a dispatch, the freight (`SHIP-<dispatch>`) | Freight Out | Cash and Bank |
| `landed-cost` | freight, duty or insurance landed on a purchase invoice's goods (`<bill>-SPREAD`) | each good's Inventory for what is on hand, its Cost of Goods Sold for what is sold | Landed Costs |
| `clocking-on` | resource, hourly rate, service item, project expense account (`CLOCK-…`) | memorandum: an order for an hour of the service at the rate | |
| `clocking-off` | the clock's order, resource, hours, cost, payee (`<order>-RECEIPT`) | the project's expense account the cost | the payee (the employee, the hire provider, or Other Income for owned plant); the order released |
| `proposal` | reference, prototype, client, header item, total | memorandum: a draft sales order at the total | |
| `proposal-change` | proposal, header item, change in its total (`<reference>-CHANGE`, `-CHANGE-2` …) | memorandum: the order's value moved by the change | |
| `proposal-acceptance` | proposal, client, total (`<reference>-ACCEPTED`) | the client the total | Sales Revenue the total; the order released, with every change |
| `currency-purchase` | currency, quantity, home-currency total (`BUY-<currency>-…`) | the currency's cash the quantity; the home clearing account the total | the home cash the total; the currency's clearing account the quantity |
| `currency-sale` | currency, quantity, total (`SELL-<currency>-…`) | the home cash the total; the currency's clearing account the quantity | the currency's cash the quantity; the home clearing account the cost of what was held, oldest first; FX Gain/Loss the gain |
| `translation` | the change in each foreign currency's net assets at its rate for the day (`TRANSLATE-…`) | Foreign Net Assets (<currency>) | Foreign Currency Translation Reserve, or Unrealised FX Gain/Loss when differences go to profit (or the reverse) |
| `bank-items` | a bank account, a statement date, the bank's own items (`BANK-<date>-<n>`) | each item to the bank account or to its category's account (Bank Charges, Interest Received or Paid, Bank Suspense) | the other side |
| `tax-settlement` | a jurisdiction, a period (`TAX-<jurisdiction>-<to>`) | each tax code's account what the period owes | the tax authority the net (debited for a refund) |
| `closing` | the year end, the retained earnings account (`CLOSE-<date>`) | every Income and Expense account's balance, closed | Retained Earnings |
| `closing-correction` | a year-end count confirmed after closing (`CLOSE-<date>-<n>`) | Write-offs the value | Retained Earnings |
| `opening` | the new ledger's opening balances (`OPENING-<date>`) | every balance carried forward, each item's stock at each location as one layer at its average cost | |
| `opening-correction` | a late year-end count (`OPENING-<date>-<n>`) | in the new ledger: On Hand and Inventory | Brought Forward; Retained Earnings |
| `reversal` | an entry (`<reference>-REVERSAL`) | every line of the entry, negated | |
| `staged-entry` | a staged entry's lines | each line as typed | |
| `recurring-occurrence` | a recurring journal's occurrence | its lines, fixed or worked out for the occurrence | |
| `depreciation` | an asset, a year's or part year's amount (`DEP-<asset>…`) | Depreciation | Accumulated Depreciation: <asset class's account> |
| `asset-disposal` | an asset, its accumulated depreciation, its cost, the proceeds (`DISPOSAL-<asset>`) | Accumulated Depreciation its total; Loss on Disposal of Assets a loss | the class's account the cost less the proceeds; Gain on Disposal of Assets a gain |
| `doubtful-debt-provision` | the provision needed (`PROVISION-<date>`) | Doubtful Debts the increase | Provision for Doubtful Debts the increase (the reverse for a decrease) |
| `bad-debt-write-off` | a sales invoice still owed (`WRITE-OFF-<invoice>`) | the tax code's account its tax; the provision as far as it goes; Bad Debts the rest | the customer what is owed |
| `bad-debt-recovery` | money received for a debt written off (`RECOVERED-<invoice>`) | the account it went into | the tax account the tax in proportion; Bad Debts Recovered the rest |
| `loan-drawdown` | a loan (`LOAN-<name>-DRAWN`) | the account the money went into, the principal less the fee; Unamortised Borrowing Costs the fee | the loan's own account under Loans the principal |
| `loan-repayment` | extra principal or a payout (`LOAN-<name>-EXTRA`, `-PAYOUT`); also each instalment's lines | the loan's account the principal; Interest Expense the interest; Borrowing Costs the fee's share | where it is paid from (an account, or the lender), the payment; Unamortised Borrowing Costs the fee's share |
| `loan-accrual` | each loan's interest to a day (`ACCRUE-<name>-<date>`), reversed the next day | Interest Expense | Accrued Interest |
| `spend-posting` | a receipt paid by card or from petty cash (`CARD-<date>`, `PETTY-<date>`), its tax taken out | the expense, the tax account's claimable tax | the card or float |
| `petty-cash-top-up` | a petty cash float filled back to its float (`TOPUP-<date>`) | the float | the bank |
| `claim-reimbursement` | what an employee is owed for approved claims, paid (`REIMBURSE-<date>`) | the employee's Expense Claims account | the bank |
| `card-payment` | a credit card's statement paid (`CARDPAY-<date>`) | the card | the bank |
| `accrual` | an amount earned or incurred but not yet invoiced (`ACCRUE-<name>-<date>`), reversed on a later day | the expense, or Accrued Income | Accrued Expenses, or the income |
| `carried-adjustment` | an entry posted in a ledger after it was carried forward (`<reference>-CARRIED`), in the next ledger's opening | its balance sheet lines | Retained Earnings its income and expense |
| `income-tax-provision` | a company's tax for a year and the change in its deferred tax (`INCOME-TAX-<year end>`) | Income Tax Expense the tax; Deferred Tax Expense the change | Income Tax Payable the tax; Deferred Tax Liability the change |
| `profit-allocation` | a partnership's or sole trader's year's profit (`PROFIT-<year end>`) | Retained Earnings the profit | each partner's current account its share, or Owner's Capital the whole (a loss the other way) |
| `fbt-liability` | an FBT year's tax, once (`FBT-<year end>`) | Fringe Benefits Tax | FBT Payable |

### 5.1 Common rules for trading

- `sell` and `purchase` refuse a quantity that is not positive. `sell`
  refuses more stock than the location holds. Service items (not
  storable) carry no quantity and no cost.
- **Cost is first in, first out**, per item and location. Each receipt
  with value is a cost layer. A transfer carries the source's layers to
  the destination. Stock found at a count is valued at the newest
  layer's unit cost.
- **Tax treatment.** A trade or invoice taxed by a **tax code** takes
  the tax given, else the code's rate of the net.
  - A sale credits the code's account the tax.
  - A purchase debits the code's account the **claimable** share and
    adds the rest to the cost.
  - A **reverse charge** credits the code's account the tax as well, so
    the tax nets to nothing but appears on both sides of the return.

  Every taxed entry carries its code, side (Sales or Purchases), net,
  tax, claimable and reverse-charge amounts, which are what the tax
  return is worked from.
- A counterparty in a foreign currency is posted to the revenue, expense
  and tax accounts' siblings in that currency, named `<account>
  (<currency>)`.

## 6. Contacts and people

- **A contact** is a customer, provider, employee, manufacturer, or a
  contact of any further type the business adds. Each type names the
  header account its contacts' accounts sit under. A contact has
  details, typed addresses, typed phones and typed contact people: one
  record of each type, the types being the application's, less those
  the business retires, plus the business's own. Retiring a type keeps
  every record of it. A location holds typed addresses, phones and
  contact people in the same way.
- A contact may have a currency (§ 14), payment terms in days (30 if
  none), a credit limit, a reminder level (0–3), a preferred language
  for its documents, and its own doubtful-debt share (§ 19).
- **Employees** work at locations, may have a manager, may be in values
  of the business's hierarchies (a team, a filing status), and are paid
  by the hour (`Wage Per Hour`) or by salary (`Salary Per Year`). Each
  has a weekly schedule at each location they work at: per day, a start
  and an end. Organisation charts show employees by manager and by
  where they work.
- **Skills and plant.** A skill is held by a contact with its own hourly
  rate. A contractor is a contact with skills. Plant is equipment with
  an hourly rate, owned or hired (with its hire provider).
- **Self-registered customers.** At the customer terminal, a customer
  may register with no one signed in. Staff see registrations awaiting
  verification and approve or reject each. A registered customer signs
  in at the terminal with their name and password and is told whether
  their registration is waiting, active or rejected; a wrong name or
  password is refused without saying which.

## 7. Locations, hierarchies and rules

- **Locations** are any places items are held: shops, warehouses,
  factories, in transit. A location has open hours per day, further
  currencies it trades in, tills, storage capacities, and typed
  addresses and phones. A location with stock or postings cannot be
  deleted.
- **Hierarchies.** A business names its own hierarchies. Each is of
  Items, Locations, Contacts or Anything, and has values that may nest.
  A thing is put in one value of a hierarchy. A value within another
  counts as in it. Address lines (city, region, postal code, country)
  may be bound to a hierarchy: the line must then be one of its values,
  and saving the address puts the holder in that value. A hierarchy can
  be saved as a prototype and made again from it. No hierarchy name
  appears in the program: "Division" and "Category" are only
  suggestions.
- **Location rules** limit three uses: Point of Sale, Restock and
  Transfer. A rule is stated in one hierarchy: the value the source is
  in (From), the value the destination is in (To), or that both are in
  the same value (Same). With no rule for a use there is no limit.
  Otherwise, for each hierarchy its rules name, one of the rules must
  match. Sales, transfers and restock runs refuse what the rules do not
  allow, and screens offer only allowed locations.

## 8. Items

- **An item** has a name, a unit of measure, a barcode (unique in the
  business), a retail price, whether it is **storable** (a service is
  not), and its values in item hierarchies. An item with stock or
  postings cannot be deleted.
- **Sources.** Each provider an item is bought from is a source, with
  its cost, currency, package quantity and lead time in days. One source
  is preferred.
- **Levels** per item and location: minimum, maximum and reorder level.
- **Place** per item and location: where it is kept there, a value of
  each of the business's own hierarchies of places it names (an aisle,
  a bay and a tier; a zone and a slot; as many as it likes). Nothing
  about places is built in. Stock takes and picking lists walk the
  places: by each hierarchy in turn, its values in the order the
  business gave them; an item with no place comes last.
- **Product shapes** name the hierarchies that tell one of an item apart
  from another (§ 3.2).
- **Lots.** Stock may be received as a lot, a value of a hierarchy the
  business names, with its received and expiry dates. A report lists
  lots expiring within a number of days. Stock used from its lots is
  taken from the lot that expires first, then the next; using more than
  the lots hold is refused.
- **Recipes.** An item's recipe (its bill of materials) has lines of
  three kinds: **Material** (an item used up), **Labour** (a skill's
  hours) and **Plant** (equipment's hours). Each line has a quantity, a
  unit and, as needed, a price, duration and scheduled start and end.
- **The catalogue** (Goods & Services) lists items by group, then name:
  goods or services, unit, barcode, retail price.

## 9. Buying and selling

- **Orders.** A purchase order or sales order commits without moving
  anything (§ 5, `order`). Receiving against a purchase order into a
  location, or dispatching against a sales order from one, posts the
  purchase or sale and releases that much of the order. Order status
  shows the quantity and value not yet delivered.
- **Generated orders.** For each item at or below its reorder level at a
  location, the system proposes enough to bring it to its maximum (twice
  the reorder level when there is no maximum), less what is already on
  order, in whole packages of the preferred source (else the first
  source). Placing the proposals makes orders `PO-AUTO-<date>-<n>`.
- **Quotations and requests for quotation** are sales or purchase orders
  placed in draft, with a status (draft, sent, accepted, rejected), unit
  price, quantity, location, description and expiry date. Accepting
  changes only the status. Rejecting reverses the order's entry. An
  accepted quotation cannot be rejected.
- **On-account purchase and sale.** An invoice and its stock movement
  are posted together: each item line is a purchase into, or a sale
  from, a location; any other line goes to the revenue or expense
  account and the tax account.
- **Cash purchase and cash sale.** These are an on-account purchase or
  sale with the business's own Cash provider or customer, paid in full
  at once.
- **The till (POS).** A till belongs to a location. It may be in a
  foreign currency, or have a cash drawer per currency. A sale there is
  in the currency it is paid in, and is refused when the till has no
  drawer for it. Each line sells at its price, else the item's retail
  price. The change due is shown.
- **Proposals and projects** (§ 17) and **assembly** (§ 10) complete the
  ways of trading.

## 10. Stock

- **Receive**, **transfer** between any two locations (allowed by the
  location rules), **write off** (at first-in-first-out cost), **issue**
  to a job, and **assemble** an item from its bill of materials. An
  assembly takes the materials from one location at their cost and puts
  the assembled items into another. It is refused for an item with no
  Material line, a service, or more of a material than the source holds.
  A preview lists what an assembly would use and cost.
- **Restock runs.** Suggestions from the below-reorder report become a
  picking list. Each line is confirmed as picked, and the run is
  dispatched as transfers.
- **Picking a sales invoice.** A draft sales invoice's stock lines are
  listed with where each item is kept, at the location it is sent from.
  Each is ticked once picked; dispatch is refused until every line is.
  Dispatching sells each line's stock from the location (as a sale on
  account), posts the rest of the invoice to Sales Revenue, and posts
  the invoice.
- **Stock takes.** A stock take lists each item held with what the books
  expect. Counts are recorded, and completing it posts the differences
  (`count`): missing stock at its oldest cost first, found stock at the
  newest layer's cost.
- **The year-end count** is per item per location. It is recorded even
  when it agrees with the books, values any difference at the average
  cost held, and merges the item's cost layers there into one at their
  average cost. A line can be confirmed with a count, or empty to
  confirm the books' quantity. "Complete" confirms every unconfirmed line
  at the books' quantity. The business trades on in the new ledger while
  the count is done. A count confirmed after the year was closed and
  rolled over corrects both ledgers (`closing-correction`,
  `opening-correction`), so the new year's profit is untouched.
- **Storage** (§ 3.3): set capacities, receive into a storage value,
  open containers, convert space, and report installed, occupied and
  remaining space per location and space.
- Service items are refused by every stock operation.

## 11. Invoices, receipts and payments

- **An invoice** has its type (AR or AP), counterparty, date, source
  (manual or POS), status (draft, posted or void), an optional tax code,
  and lines (description, amount, tax, and optionally quantity, unit
  price and item). A line given no tax is taxed at the invoice's code.
  A draft can be posted once (`invoicing`) or discarded (void). A posted
  invoice cannot be discarded.
- **Generated sales invoices.** Deliveries against sales orders not yet
  on an invoice are gathered by customer into invoices
  `INV-AUTO-<date>-<n>`, a line per delivery. These are recorded as
  posted without posting again, because the delivery already posted the
  sale.
- **Due date and ageing.** An invoice falls due its counterparty's
  payment terms after its date. The aged report buckets what is
  outstanding on a date by days overdue: 1–30, 31–60, 61–90 and over 90
  for 30-day terms (scaled to the terms). It can be summarised by
  counterparty.
- **Outstanding** is an invoice's total and tax, less everything
  allocated to it: payments, credit notes and write-offs.
- **Allocation proposal.** An amount settles a counterparty's posted
  invoices with something outstanding, oldest first (by date, then by
  creation). Its open credit notes are used first, then the amount pays
  each invoice in turn, in full while it lasts, then in part. What is
  left over is the overpayment. Proposing changes nothing.
- **Recording a receipt or payment** is one all-or-nothing operation:
  1. post the settlement;
  2. use the open credit notes as proposed;
  3. allocate the amount as the user's lines say, or as proposed when
     there are none. A line for more than its invoice has outstanding,
     for an invoice not posted or not the counterparty's, or lines
     totalling more than the amount, are refused;
  4. record any overpayment as a **credit note** `CN-<reference>`. A
     credit note posts nothing, because the overpayment is already on
     the counterparty's account.

  The reply gives the credit used, the amount allocated and the credit
  note's reference.
- **Customer statement** to a date: the posted invoices and credit
  notes (as negatives), what each has been paid, what is outstanding,
  and what is owed in total (negative when the business owes the
  customer).
- **Credit status**: the balance of a contact's account against its
  credit limit, whether it is over, and the headroom.
- **Reminders**: candidates are customers with overdue invoices. Sending
  a reminder raises the reminder level by one, to at most 3. A reset
  brings it back to 0.
- **E-invoices and PDFs.** A posted sales invoice can be exported as a
  UBL 2.1 Peppol BIS Billing 3.0 document in the home currency (each
  line with its tax category, each tax code with its own subtotal:
  standard above nothing, zero-rated at nothing, not subject with no
  code), or as a
  PDF on A4 pages with the customer's address, in the customer's
  preferred language (else the default). A provider's e-invoice can be
  imported as a draft purchase invoice, each line taxed by the
  business's code of its category's name, else its percentage. When it
  quotes a purchase
  order's reference, its provider and total are checked against the
  order, a cent a line allowed, and each difference is listed.

## 12. Approval batches

Payables (bills), payments to providers and general ledger vouchers can
be **staged** by one person and **approved** (posted) or **discarded** by
another. Approving a payment out of a foreign currency the business
holds too little of first buys the shortfall (§ 14) at the price shown.

## 13. Banking

- **Bank accounts.** An account of the chart is registered as a bank
  account, for the business or a group of it, with an optional overdraft
  limit. The business nominates the banks it banks with, and opens
  accounts per bank and currency under Cash at Bank (`<bank>
  (<currency>)`), keeping each account's routing detail and number.
- **Cash position**: the registered accounts' balances and overdraft
  limits by currency, and the headroom.
- **Cash-flow forecast** in the home currency. It starts from the
  registered accounts. It adds what customers owe and subtracts what is
  owed to providers on their due dates, and each recurring entry's
  future occurrences that move those accounts. It shows the lowest
  balance and the first date the balance falls below the overdraft
  limit.
- **Bank reconciliation.**
  - **Importing.** A statement file (a header row, then a line per
    transaction: date, amount, description, reference) is imported per
    account. A line already imported is not imported again.
  - **Matching.** Each unmatched line on or before the statement date is
    matched to an unmatched entry posting the same amount to the account
    within seven days. An entry whose name or description the statement
    quotes is preferred.
  - **Preview.** The preview shows the bank's own items, classified as
    Bank Charges, Interest Received or Paid, or Bank Suspense. It also
    shows unpresented payments and uncredited deposits with their age,
    and the difference.
  - **The bank's items** are posted (`bank-items`), opening their
    accounts when absent.
  - **Closing** is refused while items are unposted or the difference
    is not zero. It records the reconciliation with the statement
    balance. Lines on or before it are never matched again.
  - Reconcilable accounts are Cash and Bank and every account under Cash
    at Bank.

## 14. Foreign currency

- An account in a foreign currency has that currency as its unit, so
  every entry balances within it. Reports read one currency at a time,
  the home currency by default.
- **Secondary currencies** are recorded as traded. A code must be three
  letters, not the home currency, and not already traded.
- **Exchange rates** per pair hold a buy rate and a sell rate to four
  decimal places.
- **A customer or provider in a foreign currency** is posted to the
  accounts' siblings in that currency, and pays and is paid in it. Its
  currency cannot change once it has postings.
- **What is held of a currency** is every amount that came into its bank
  accounts, oldest first, each a lot at its home-currency cost: a
  purchase's cost, else the entry's home value, else none. Each amount
  out takes from the oldest lots.
- **A receipt in a foreign currency** is marked with its home value at
  the buy rate.
- **Buying a currency** posts `currency-purchase`. **Selling one** takes
  from what is held, oldest first, no more than is held. The cost is
  what the lots cost, a lot with no cost being taken at the sale price,
  and the difference is posted to FX Gain/Loss.
- **Paying out more of a currency than is held.** The shortfall is first
  bought at the sell rate, as `<reference>-FX`, or
  `<reference>-FX-<currency>` when several currencies are short. The
  cost must have been approved: the payment carries the cost the user
  was shown, and is refused, stating shortfall, rate and cost, when it
  does not. It is refused when there is no sell rate. This applies to a
  payment to a provider and to approving a staged entry.
- **Translation** at the year end, or at any date such as each month
  end, states each foreign currency's net assets at the rate kept for
  that day, else its sell rate, posting only what changed
  (`translation`). The other side goes to Unrealised FX Gain/Loss
  (Income) when the business chose profit (its own foreign money,
  debtors and creditors revalued through profit), else to Foreign
  Currency Translation Reserve (Equity, the default, for a foreign
  operation). A currency held as cash bought is stated even though its
  own balance sheet nets to nil with its clearing half.

## 15. Taxes on sales and purchases

- **A tax code** has:
  - a rate (to hundredths of a percent) and a jurisdiction;
  - the share of its tax a purchase claims back (100% unless set; 0 for
    a tax that cannot be claimed, such as a sales tax or blocked input
    tax);
  - whether it is a reverse charge;
  - its account (else `<code> Payable`, opened under Liability).

  A removed code is marked removed, and adding it again restores it.
- **A jurisdiction** has its authority (a provider) and its return's
  boxes. Each box has a label, an order and a formula: terms added or
  taken away. A term is one of:
  - `Side.Measure`: sales or purchases; net, tax, gross, claimable or
    reverse; over all the jurisdiction's codes, or those listed after a
    colon;
  - an earlier box, `[Box]`;
  - a number.
- **An item's own tax code** taxes it wherever it is sold or bought
  (invoice, till, cash sale or purchase, online shop) before the code
  the sale names. An invoice line is taxed by its own code, else its
  item's, else the invoice's; an invoice taxed by several codes posts
  each code's tax to its account and reports each under its code.
- **The return** for a period works each box out over the taxed entries
  dated in it. **Settling** it posts `tax-settlement`. Each ledger
  settles its own returns. A period at or before the latest period
  settled and not reversed is refused.
- **Tax prototypes**, each a jurisdiction, its authority, codes and
  boxes:
  - Australia's GST: the Business Activity Statement's G1–G4, G10, G11,
    1A and 1B;
  - the United Kingdom's VAT: boxes 1–9, a reverse charge, blocked
    input tax;
  - New Zealand's GST;
  - Canada's GST/HST: lines 101, 105, 108 and 109;
  - British Columbia's PST;
  - California's sales tax, which cannot be claimed.

## 16. Payroll

- **Pay.** An employee is paid by the hour (wage × hours; the hours are
  required) or by a pay period of salary (salary per year ÷ the
  business's pay periods per year; no hours). An employee with neither
  is refused.
- **Time already booked** to jobs and projects since the last pay is
  the **direct** part. It was charged and owed when booked, so the pay
  charges only the rest to the wages account. A pay smaller than the
  time booked is refused.
- **Pay items** are the business's own; nothing is built in. Each
  applies to everyone, or to those in a value of a hierarchy. Each has a
  kind:
  - **Withholding**: taken from the employee, such as income tax or a
    levy;
  - **On-cost**: paid by the business on top, such as superannuation or
    payroll tax, charged in the same direct and indirect shares as the
    wage;
  - **Pre-tax**: salary sacrificed before tax, taken from the gross
    first, so the withholdings are worked out on what is left. On-costs
    stay on the gross.

  An item comes to:
  - a **rate** percent of its base; or
  - a progressive **scale** of From:Percent brackets, applied on the
    base over a year (multiplied by the pay periods, then divided by
    them); or
  - a scale applied cumulatively on the employee's or the business's
    year to date in the ledger, less what it has come to so far (a wage
    base or threshold is a bracket).

  Amounts are rounded half up. Each item is owed to its payee, else to
  its payable account.
- **Payroll prototypes**, each with its country, the prototype it
  extends, its pay periods and the source of its figures:
  - Australia: PAYG by the 2026-27 scale with and without the tax-free
    threshold, the Medicare levy and its low-income band, the
    superannuation guarantee, and each state's and territory's payroll
    tax;
  - the United States: federal withholding by filing status, Social
    Security to its wage base, Medicare and its additional rate, and
    FUTA, plus California and Texas;
  - Canada: federal tax, CPP and CPP2, EI, each employer share, plus
    Ontario (with its employer health tax), British Columbia and
    Alberta.

  A tapering threshold is expressed as the bracket that gives the same
  tax. What a scale cannot say is named in the prototype's source.
  Applying a prototype copies its items (the one it extends first),
  makes each payee a provider, and makes each hierarchy an item applies
  to a hierarchy of contacts with its value. A business's items can be
  saved as a new prototype.
- Paying returns gross, withheld, on-costs and net. Wages are paid now
  unless recorded on account.

## 17. Jobs, projects and shipping

- **A job** is work for a customer whose cost is gathered as spent. It
  has its own Work in Progress account. Items are issued to it at their
  cost, and time is booked at the employee's hourly wage (owed to the
  employee). Closing it moves its cost to Job Costs.
- **Prototypes and proposals.** A prototype is a recipe kept as a
  template. A proposal made from one is a draft sales order for a
  header item at the prototype's total, the sum of its lines' prices,
  carrying a copy of the lines. A prototype with no lines cannot be
  proposed. Until it is accepted, a line can be added to the proposal
  (Material, Labour or Plant), or the line of a component it has
  changed; its order moves by the change in its total. An accepted
  proposal's lines do not change.
- **Accepting a proposal** invoices the client the quoted total and,
  given a name, makes a **project**. A project has its client,
  requested start, target completion date, proposal, the lines, an
  invoicing milestone due on the target date, and its own expense
  account `<project> — Labour & Plant`.
- **Scheduling.** Each Labour and Plant line with a start and a duration
  gets the first window of that many days, at or after the wanted
  start, in which no other project has booked the same resource. A
  conflict moves the booking later and is never refused. When the last
  booking ends after the target date, the project and its milestone
  carry a schedule risk.
- **Looking at projects.** The projects are listed with each one's
  client, dates, schedule risk, quoted total, cost so far and margin; a
  project's milestones and its lines as quoted and booked; where a
  resource is booked; the prototypes with their lines and totals; the
  plant; and a contact's skills, one of which can be taken off (tagging
  it again puts it back).
- **Clocking on and off.** An employee or an item of plant clocks on to
  a project's expense account and later clocks off. The hours worked at
  the rate are charged to the project and owed to the employee, the
  hire provider, or Other Income for owned plant. A resource already
  clocked on cannot clock on again.
- **Margin**: the quoted total against what the project's expense
  account has cost.
- **Shipping.** A shipment is recorded per delivery, with carrier,
  tracking, date shipped and freight. Freight posts `freight`. A
  shipment can be marked delivered.
- **Employee schedules** are separate from project clocking. There is no
  Gantt chart and no dependency between tasks.

## 18. Fixed assets and depreciation

- **Asset classes** are the business's own. Each class has:
  - a book method, life, rate and table;
  - a tax method, life, rate and table;
  - the Fixed Assets account its cost goes to, with `Accumulated
    Depreciation: <account>` beside it.

  The methods are:
  - **Straight line**: the cost less the residual value, over the life;
  - **Diminishing value**: the written-down value at the rate, which is
    200% over the life unless set;
  - **Table**: each year in service, its percentage of the cost;
  - **Straight line mid-month** (tax): counts months, the first from the
    middle of the month the asset went into service;
  - **Pool** (tax): see below;
  - **None**.
- **Buying an asset** is a purchase invoice on account from a provider,
  of its cost to its class's account, taxed by a tax code like any
  purchase. Its reference is given, or `ASSET-<name>`. The asset keeps
  its class, in-service date, cost and residual value.
- **Book depreciation is a yearly charge** by a recurring journal
  `DEP-<asset>`. It posts at each financial year end, as many times as
  the book schedule has years, each occurrence that year's amount.
  - **The first year** is the full year's charge × the days held (from
    the in-service day to the year end, both included) ÷ the days in
    that year (365, or 366 when the year includes 29 February).
  - **The last year** is what is left, so the asset ends at its
    residual value.
  - **The financial year** starts on the business's own financial year
    start, else its income tax prototype's year start, else its
    depreciation prototype's tax year start, else 1 January.
- **The schedule** shows each year: opening, depreciation, closing, and
  Posted, To come or Ended.
- **Disposal** (sale or scrapping) on a day:
  1. any occurrence dated after the day is reversed;
  2. the recurring journal is ended on the day;
  3. the part year to the day is charged (the year's charge × days to
     the day ÷ days in the year);
  4. a sale raises a sales invoice on account to the customer, of the
     proceeds to the class's account, taxed by its code;
  5. `asset-disposal` takes the accumulated depreciation off, credits
     the class's account the cost less the proceeds, and posts the
     difference to Gain or Loss on Disposal of Assets.

  The asset stays in the register, marked Disposed, with its history.
- What a ledger holds of an asset (cost, depreciation, events) is read
  from its entries, leaving out reversed ones. Each entry is marked
  with the asset, the event (Acquired, Depreciated, Disposed) and the
  amount.
- **Tax depreciation** is a schedule for the tax return, never posted.
  The class's tax method is worked a tax year at a time on the cost,
  with the first year by its share of days held.
  - **After a disposal** the schedule stops at the day. The year of
    disposal is charged by its share of days to the day, closing at the
    asset's tax value then. It also shows the proceeds and the
    **balancing adjustment**, proceeds less tax value: income when
    positive, a deduction when negative.
  - **Pooled classes** keep no schedule per asset. Each tax year a pool
    adds the additions at cost and takes off the disposals at their
    proceeds (no more than their cost). It writes the balance down at
    the pool's rate, or off whole when it is no more than the small-pool
    limit. A balancing charge arises when disposals take the pool below
    nothing.
- **Depreciation prototypes**, each with its tax year start:
  - Australia's effective lives: diminishing value for tax, capital
    works at 2.5%;
  - the United Kingdom's capital allowances: main pool 18% and special
    rate pool 6% as pools, small pools of £1,000 written off, full
    expensing and zero-emission cars at 100%, structures and buildings
    at 3%;
  - the United States' MACRS: 5- and 7-year half-year tables, and 27.5
    and 39 years straight line by the mid-month convention.

  A worked example over five years is the User Manual's Chapter 6b and
  the acceptance scenario `fixed-assets-example`.

## 19. Bad and doubtful debts

- **Rules**: a share (percent) to provide for once a debt is so many
  days overdue. Setting a share of 0 retires a rule. A customer may have
  its own share whatever the age. The larger of the two applies.
- **Doubtful debts on a day**: each receivable outstanding, its age and
  share. The share is of what is owed net of tax, because the tax comes
  back when the debt is written off. Providing brings the Provision for
  Doubtful Debts to the total (`doubtful-debt-provision`).
- **Writing off** what is still owed on a sales invoice
  (`bad-debt-write-off`). The tax is claimed back on the return as a
  negative sale. The rest is taken from the provision as far as it
  goes, then from Bad Debts. The write-off is allocated to the invoice,
  which is then settled.
- **Recovering** money later received for a debt written off
  (`bad-debt-recovery`): the tax is owed again in proportion, as a
  positive sale on the return.

## 20. Loans and interest

- **A loan** is drawn from a lender. It has a principal, an annual rate,
  a start date, a term in months, and a frequency (monthly, quarterly or
  yearly). Its method is principal and interest (an annuity
  instalment, the last taking the rest), interest only, or equal
  principal. It may carry a fee. Its instalments are paid from an
  account, or owed to the lender. Drawing posts `loan-drawdown`, the fee
  going to Unamortised Borrowing Costs.
- **Repayments** are a recurring journal `LOAN-<name>`, one occurrence an
  instalment. Each is worked out when it posts:
  - the interest at the rate on what is owed then;
  - the principal by the method;
  - the fee's share charged to Borrowing Costs.
- **Extra repayments** make later instalments smaller or fewer.
  **Paying out** all that is owed charges:
  - interest to the day since the last instalment;
  - the rest of the fee.

  It then ends the recurring journal on the day and reverses any later
  instalment.
- **Accrual** to a day accrues each loan's interest since its last
  instalment, reversed the next day.
- The loan schedule shows each instalment, posted or to come on what is
  owed after the last. The loan list shows what is owed today.

## 20e. The online shop

A business opens or closes its shop; closed, the shop refuses. Open, it
is served with no one signed in, as the user who opened it. Anyone can
search the catalog: every word found in an item's name, barcode, unit or
hierarchy values; by best match, price or name; optionally in stock
only: unit, price with and before tax, stock on hand across locations
(none shown for a service). The shop has a tax code (or none) and
prices with or without it; each order line's tax is taken out or added,
and the invoice carries the code. Shipping methods (price, free over a
value of goods) are chosen for delivery; none set, delivery is free.
The page carries its title, description, keywords, canonical address,
Open Graph tags and schema.org JSON-LD (the store and its first 50
items with price and stock). A customer registered at
the terminal, verified by staff, signs in by name and password and sees
their price-list prices; the first sign-in makes them a customer of the
business. An order is items and quantities, picked up at a location or
delivered to an address by a shipping method; it becomes a draft sales invoice from the online source,
WEB-<date>-<n>, each line at the customer's price, for staff to pick and
dispatch. A customer lists their orders, each draft (being prepared) or
posted (sent).

## 20d. The statement of cash flows

By the indirect method over a period (the financial year to date when
not given), closing and opening entries left out: the net profit, then
each balance sheet account's movement with its sign turned (an asset
rising uses cash), grouped by activity and by the header it is under.
An account's activity is its own Cash Flow or the nearest above it
(Cash, Operating, Investing, Financing); else cash for bank accounts and
those under Cash and Bank or Cash at Bank, financing for Equity and
Loans, investing for the asset classes' accounts, operating for the
rest. The three activities come to the cash accounts' own change.

## 20c. Landed costs

Freight, duty or insurance billed by a provider is landed on a purchase
invoice: the bill is posted on account to Landed Costs with its tax
code, then spread over the invoice's goods by value or by quantity (the
last share the rest). Each share goes into the goods' Inventory in
proportion to what is still on hand of what was bought, the rest into
their Cost of Goods Sold, the same location, item and shape accounts;
Landed Costs clears. Stock on hand carries the cost until it is sold.

## 20b. Price lists

A price list is the business's own. It prices an item from a minimum
quantity, for good or between two days; the same item, minimum and
start set again replaces the price, no price retires it. A customer is
put on one list. A customer pays the lowest of the list's prices that
fit the quantity and the day (the larger minimum on a tie), else the
item's retail price. The till prices a line given no price that way.

## 20a. Gross profit and stock turns

The fundamental accounts (each location's each item in each shape)
under Sales Revenue, Cost of Goods Sold, Write-offs and Inventory are
grouped by any axis (item, location, profit center, any hierarchy of
items, locations or accounts) and may be narrowed to one value of
another. Over a period (the start of the financial year to today when
not given), each group and the whole show sales, cost of goods sold,
gross profit, margin, write-offs, stock at the start (the end less what
moved, opening entries not counted), at the end and on average, stock
turns (cost over average stock), days of stock (average stock over cost,
times the days) and the return on stock (gross profit over average
stock); a ratio is blank when it would divide by nothing.

## 20k. Quality: instruments, reagents, control samples and the review

An instrument can be used in an inspection only while it is in
calibration on the inspection's day: its latest calibration passed and
has not fallen due; one never calibrated, overdue or failed is refused.
[FR-20k.1]

A reagent, an item kept in lots, can be used only from a lot not
expired by the inspection's day. [FR-20k.2] It can be used only from a
lot held at the location it is said to be kept at. [FR-20k.3]

When an instrument fails a calibration, the inspections it was used in
up to then are listed, to be tested again. [FR-20k.4] Only those since
its last good calibration are listed. [FR-20k.5]

A batch's record lists its inspections, those before (receiving) first,
then those during (in-process), then those after (final, monitoring),
each with what it used. [FR-20k.6] It leaves control samples out.
[FR-20k.7]

A control sample, whose outcome is known, is given to an inspector as
ordinary stock, listed like any other inspection. [FR-20k.8] Finished,
it holds nothing, whatever its result. [FR-20k.9] A bad sample passed is
a false negative. [FR-20k.10] A good sample failed is a false positive.
[FR-20k.11]

Each answer counts how often it was given, and keeps the first given.
[FR-20k.12] An answer that failed and was then answered to pass is
marked changed to pass, and the review counts them. [FR-20k.13]

The review compares the failure rate of each inspector, each instrument
and each checklist with that of all inspections, z = (failed - n p) /
sqrt(n p (1 - p)). [FR-20k.14] It compares each supplier's the same way,
the supplier of the checklist. [FR-20k.15] It flags a rate far above,
z at least 2. [FR-20k.16] It flags a rate far below, z at most -2.
[FR-20k.17] It flags neither with fewer than five inspections.
[FR-20k.18] It flags a control sample missed, either way. [FR-20k.19]
It flags two or more answers changed to pass. [FR-20k.20] It flags more
than half of five or more readings within a tenth of their range of a
limit. [FR-20k.21]

## 20j. Quality: inspections and held stock

The business writes its own checklists, each of a stage: receiving,
in-process, final or monitoring. [FR-20j.1] A checklist may be for an
item, a supplier or a location. [FR-20j.2] Each check is a pass or
fail, a measure within limits, or a note. [FR-20j.3]

Stock is inspected against a checklist, each check answered. [FR-20j.4]
A measure outside its limits fails. [FR-20j.5] A check answered fail
fails. [FR-20j.6] Answering again replaces the answer. [FR-20j.7] The
inspection is finished only once every check is answered. [FR-20j.8]

A failed inspection holds the stock inspected. [FR-20j.9] Stock is held
by hand too, with a reason. [FR-20j.10] Held stock is moved to the
business's quarantine location under a numbered nonconformance report,
so it is no longer on hand where it was. [FR-20j.11] A lot held keeps
its lot, and lot use passes it over. [FR-20j.12] At the quarantine
location it cannot be sold, moved, counted, written off or used, but
only released, reworked, scrapped or returned. [FR-20j.13]

What becomes of held stock is recorded on its report, all or part at a
time. [FR-20j.14] Released or reworked, it goes back to where it came
from. [FR-20j.15] Scrapped, it is written off at cost. [FR-20j.16]
Returned, the supplier owes the cost and the tax claimed on it.
[FR-20j.17] A report closes when nothing is left held, and is kept,
with what became of each part. [FR-20j.18]

Stock reaches the quarantine location only by being held. [FR-20j.19]
The quarantine location is not changed while stock is held there.
[FR-20j.20]

## 20i. Bank files

The payments a bank account made on a day, each entered and posted as
usual, are written as one bank file in the Australian Banking
Association's format (ABA) to upload to the bank: a credit to each
payee's BSB and account of what the bank paid in that entry, each record
120 characters. [FR-20i.1] The file is optionally balanced by a debit of
the total from the paying account. [FR-20i.2]

The business's BSB, account number, bank code, user name and six-digit
user ID are kept first; each is checked, and a file is refused without
them. [FR-20i.3] Each payee's BSB and account are kept; a file is
refused while any payee lacks them, naming each. [FR-20i.4]

## 20h. Documents kept with the books

A document (a receipt, a supplier's invoice, a contract), of any kind of
file, is kept with the entry its reference names. [FR-20h.1] It is kept
with an invoice the same way. [FR-20h.2] It is kept with an expense
claim the same way. [FR-20h.3] A document is at most 5 MB. [FR-20h.4]
It is kept for good, beside any other kept with the same reference, each
numbered: one given again under the same name is kept as another.
[FR-20h.5] The documents of a reference are listed and each
can be downloaded as it was given. [FR-20h.6]

## 20g. Expense claims

An employee's claim for what they paid is entered as the receipt reads,
tax included, and posts nothing until decided, once. [FR-20g.1]
Approved, it posts like a card receipt, the employee's account under
Expense Claims (a liability) credited. [FR-20g.2] Declined, it keeps its
reason, which the claims show. [FR-20g.3] Reimbursing pays an employee
all they are owed from the bank and marks their approved claims
reimbursed. [FR-20g.4]

## 20f. Credit cards and petty cash

A credit card is owed what is spent on it. [FR-20f.1] It may have a
limit, or none. [FR-20f.2] A petty cash float is cash kept at a fixed
amount. [FR-20f.3] A receipt paid with either is entered as it reads,
tax included: its tax by the code's rate is taken out and claimed (as a
purchase), the rest is the expense, the card or float credited the
whole. [FR-20f.4] A card is refused past its limit. [FR-20f.5] A float
is refused past what it holds. [FR-20f.6] A float is topped up from the
bank by what it lacks of its float. [FR-20f.7] A card is paid from the
bank, all it owes unless an amount is given. [FR-20f.8] Both are among
the accounts to reconcile, petty cash as cash. [FR-20f.9]

## 21. Prepayments, accruals and the change of ledgers

An amount earned or incurred by a day but not yet invoiced is accrued
to that day: an expense to Accrued Expenses, or Accrued Income to an
income account, before tax. It reverses by itself on a later day, the
day after unless said, by a recurring journal of one occurrence
(`<reference>-REVERSAL`). The accruals list shows each one and whether
it has reversed, and in which ledger.

Every schedule (an accrual's reversal, a prepayment's months, a loan's
instalments, depreciation) posts each occurrence in the ledger of the
period its day belongs to. A ledger carried forward keeps the days to
the end of the period it closed (the rollover's day when that ends a
financial year, else the day before). The rollover reverses, in the old
ledger, any occurrence already posted there for a later day, and posts
it in the new ledger. An accrual made in the old ledger after the
rollover also corrects the new ledger's opening: its balance sheet
lines carried, its income and expense to Retained Earnings.

A cost paid ahead for some months is bought from a provider on a
purchase invoice to Prepayments, with its tax claimed by its tax code.
Examples are business insurance, key-person insurance, a subscription
and rent in advance. What cannot be claimed stays in the prepaid total.
A recurring journal `PREPAID-<name>` charges the total to its expense
account a month at a time, in equal shares, the last taking the rest.
The list shows what is charged so far and still prepaid.

## 22. Fringe benefits tax

- **An FBT prototype** makes a country's benefit categories, rate,
  gross-up rates, reporting threshold and FBT year the business's own.
  Australia's is shipped: rate 47%, year from 1 April, type 1 gross-up
  2.0802, type 2 gross-up 1.8868, reporting threshold $2,000. Its
  categories include an executive car (statutory formula or operating
  cost), a leased vehicle, child care, school fees, education for
  dependants, an employee's higher education and compulsory training.
- **A category** has a method (Statutory, Operating cost, Expense
  payment, Exempt), a statutory rate, an otherwise-deductible share, a
  gross-up type, and whether it is reportable.
- **A benefit** is given an employee in a category from a day (to a
  day). It records its cost, a car's base value and business use, the
  employee's contribution, and its own otherwise-deductible share.
- **Taxable value** in an FBT year:
  - a car by its base value × the statutory rate × days available ÷
    days in the year, or by its operating cost less the business use;
  - an expense payment by its cost less the share the employee could
    have deducted;
  - in every case less the employee's contribution, never below
    nothing.
- **The return** totals the values by gross-up type, grosses them up,
  and works out the tax at the rate. It reports each employee's
  reportable benefits, grossed up at the type 2 rate, when over the
  threshold. Lodging posts `fbt-liability`, once per FBT year.

## 23. Business income tax

- **An income tax prototype** makes a treatment the business's own:
  - **Australia: Company**: 30%;
  - **Australia: Company (base rate entity)**: 25%;
  - **United Kingdom: Company**: 19% to £50,000, 26.5% between £50,000
    and £250,000 (the same as marginal relief at 3/200), and 25% above;
  - **United States: C corporation**: 21%, federal only;
  - **Partnership**: to the partners;
  - **Sole trader**: to the owner.

  A company prototype has its scale, deferred tax rate and income year
  start (Australia 1 July, United Kingdom 1 April, United States
  1 January).
- **The income year** ends on a given day, else the one today is in.
- **Profit before tax** is the movement in the year of every Income and
  Expense account, except Income Tax Expense and Deferred Tax Expense.
- **A company's tax**:
  1. **Temporary differences** on a day are the book value of the fixed
     assets held less their tax value (a pool's balance for pooled
     classes).
  2. **Taxable income** is the profit before tax less the year's
     increase in temporary differences. Book depreciation is added back
     and tax depreciation taken off.
  3. Tax losses of earlier years not yet used are set off.
  4. **The tax** is the scale applied to what is left.
  5. **The deferred tax liability** is the temporary differences at the
     end × the deferred tax rate.
- **A partnership's profit** is shared by the partners' profit shares
  (equal unless set; set shares must name partners of the business),
  the last partner taking what rounding leaves. **A sole trader's**
  profit is all the owner's.
- **Providing for a year** is refused once the year's books are closed.
  It first reverses any earlier provision for the year, so providing
  again replaces it.
  - **A company** posts `income-tax-provision`: the tax, and Deferred
    Tax Liability brought to the new balance.
  - **A partnership or sole trader** posts `profit-allocation` to the
    partners' current accounts, or to Owner's Capital.

## 24. Periods and the year end

- **Closing a period** rejects posting on or before a date. **Reopening**
  lifts it at once for a correction.
- **Closing the books** for a year posts one closing entry (`closing`),
  zeroing every Income and Expense account into Retained Earnings (or a
  chosen equity account). The net of the accounts of each profit
  centre goes instead to that profit centre's own retained earnings,
  *Retained Earnings (Downtown)*, an account beside the one chosen,
  opened by the first close that needs it; the close reports each
  profit centre's net income. The Profit and Loss leaves closing entries
  out. A preview shows the entry before it is posted.
- **Rolling over** creates a new ledger and posts its opening entry
  (`opening`): every balance carried forward, each item's stock at each
  location arriving as one cost layer at its average cost, the cost the
  year-end count established. A preview shows the lines without keeping
  them. The old ledger records which ledger it was carried forward to,
  and the new one when it was opened.
- **Translation** of foreign currencies at the year end (§ 14).
- **Income tax provision** (§ 23) comes before the books are closed.

## 25. Reports

Every report reads one ledger, and the money reports read one currency,
the home currency by default.

- **Trial Balance**: every account with a balance, in debit or credit,
  per currency, with each currency's and the home currency's totals.
  Every ledger balances.
- **Profit and Loss**: income and expenses for a period, with cost of
  goods sold shown apart. It can be broken down by two nested axes at
  once (Item, Location, Consolidated, any hierarchy, or Profit Center
  when the business has profit centres), either narrowed to one value.
  An account falls along an axis by its product's value (for Profit
  Center, its own), or as unassigned.
- **Balance Sheet**: assets, liabilities and equity at a date, as a
  tree with totals rolled up.
- **Ledger comparison**: two ledgers side by side (Actual against a
  budget, or two budgets), for the Trial Balance and the Profit and
  Loss. The variance is the second ledger less the first.
- **Aged receivables and payables** (§ 11), **customer statement**,
  **reminders**.
- **Sales report**: every posted sale in a period, summed by a hierarchy
  of the items and line by line.
- **Sales and margin**: sales against their cost, by any two of item,
  category, location and the business's hierarchies, as a pivot table
  shaded from weakest to strongest margin.
- **Stock on hand**: quantity, cost (first in, first out) and value at
  retail price, by any two of item, category, location and hierarchies.
- **Stock movement**: receipts, transfers and sales, grouped by a
  hierarchy, location, provider or category, each with its values and a
  sale's revenue.
- **Below reorder**: every item at every location at or below its
  reorder level, with proposed orders (§ 9).
- **Stock-out risk**: each item and location whose daily use over a
  window would run it out before its quickest source's lead time.
- **Storage space**: installed, occupied and remaining per location and
  space.
- **Expiring stock** (§ 8), **cash position** and **cash-flow forecast**
  (§ 13).
- **Business configuration**: everything the business's setup captured:
  name, addresses, phones, partners, nominated banks, currencies,
  hierarchies and their values, locations, answers to setup questions,
  business type.
- **The journal** lists posted entries. Each entry opens with its lines
  and relations and can be reversed there. Occurrences of recurring
  journals show their recurrence.
- **A cube report** gives totals per measure for each row value and
  column value of two axes. A measure is the signed balance of named
  accounts, quantity on hand, stock value, or on hand at cost or at
  retail.

## 26. Languages, vocabulary, users and tools

- **Languages.** Each language has a direction (left-to-right or
  right-to-left). There is a default language. The shipped languages are
  English, German, French, Danish, Italian, Hebrew and Arabic, and every
  text the application shows has a translation in each. A language can
  be added and any word's translation edited (on `/setup/translations`).
  A change made in the Global Business goes to the application's
  vocabulary; one made elsewhere goes to the business's own. A word no
  language translates can be retired.
- **Preferred alternates.** A concept with alternate words shows the
  alternate the business prefers, everywhere: Provider (Provider,
  Vendor, Supplier) and Customer (Customer, Client).
- **Users** (`/setup/users`): list users with their roles and whether
  they may sign in; create a user with roles; change roles, activity and
  password. A role matrix sets roles per business.
- **The menu** is application data, by section: General Ledger,
  Accounts Receivable, Accounts Payable, Cash, Stock, HR, Reports,
  Setup and so on. A screen not yet implemented is shown marked with a
  caution sign, never hidden by the application. A business can rename,
  hide or move up any section or link for all its users, and a user for
  themselves alone (a user's change over the business's); Reset puts it
  back as the application has it (`/setup/menu`).
- **Keyboard.** Arrow keys move along the top bar and sidebar. Esc
  returns from the panel to the sidebar, asking first when there is an
  unsaved edit.
- **The entity editor and tree** (`/editor`, `/setup/tree`) show every
  thing of the application or a business in hierarchy order. A thing
  can be created, renamed, related or retired. Retiring is refused with
  postings or things under it.
- **The terminal interface** offers the same screens in a character
  terminal, with the same calls and data.
- **Recording and replay.** While recording, each successful change a
  user makes is written as a test step, which can be replayed on a new
  database to reproduce it.

## 27. Screens

Each screen below is reached from the menu (or, for `/login`,
`/session`, `/customer-terminal`, before choosing a business). Its full
behaviour is the operations of the sections above. Its title and
description are those the user sees, in their language.

| Screen | Title | What it is for | Tabs and parts |
|---|---|---|---|
| `/` | Welcome | Choose where to go from the menu on the left. |  |
| `/account/password` | Account Settings |  | Page size; Number and date format; Change password |
| `/arap` | AR / AP | Purpose-built entry screens for the most common transactions — each posts through the same atomic journal mechanism as everything else. | AR Sale; AR Receipt; AP Purchase; AP Payment |
| `/arap/ap-payment` | AP Payment | A payment to a provider — debits their Accounts Payable balance, credits Cash and Bank. | Allocation proposed, the oldest invoice first |
| `/arap/ap-purchase` | AP Purchase | A purchase from a provider on credit — debits an expense or asset account, credits their Accounts Payable balance. |  |
| `/arap/ar-receipt` | AR Receipt | A receipt from a customer — debits Cash and Bank, credits their Accounts Receivable balance. | Allocation proposed, the oldest invoice first |
| `/arap/ar-sale` | AR Sale | A sale to a customer on credit — debits their Accounts Receivable balance, credits Sales Revenue. |  |
| `/arap/bad-debts` | Bad Debts | Debts the business may not be paid. | Tabs: Provision, Write Off, Rules. Doubtful debts; Provide for doubtful debts; Write off a debt; Recover a debt written off; Rules; Add or change a rule; A customer's own share |
| `/arap/cash-purchase` | Cash Purchase | A purchase from the 'Cash' provider — posted exactly like any on-account purchase, then paid off in full the same instant, so the balance is real even if only for a moment. |  |
| `/arap/cash-sale` | Cash Sale | A sale to the 'Cash' customer — posted exactly like any on-account sale, then paid off in full the same instant, so the balance is real even if only for a moment. |  |
| `/arap/landed-costs` | Landed Costs | Freight, duty and insurance paid to bring goods in, billed on account and spread over a purchase invoice's goods by value or quantity, into stock or cost of goods sold. | Landed Costs; Land a cost |
| `/arap/picking` | Pick and Dispatch | A draft sales invoice picked and sent: tick each line once its stock is in hand, then dispatch. | Picking List |
| `/arap/quotations` | Quotations | A quote to a customer — a real Sales Order, staged but not yet posted. |  |
| `/arap/rfq` | RFQ (Request for Quotation) | A request sent to a provider — a real Purchase Order, staged but not yet posted. |  |
| `/cash` | Cash | Money in and out straight through the bank, with no receivable or payable, and the bank itself: its statements and its currencies. | Cash Sale; Cash Purchase; Receipt; Payment; Reconciliation; Exchange Rates |
| `/contacts` | Contacts |  | Employees; Customers; Providers; Manufacturers; History |
| `/shop` | Shop | Open without signing in: search the catalog, sign in as a verified customer for your own prices, order for pickup at a location or delivery to an address, and see your orders; staff open or close it. | Find; Your order; Your orders; The online shop (staff) |
| `/customer-terminal` | Register as a customer | Fill in your details below. |  |
| `/editor` | Structured Editor | Create, rename, reparent, or change the relation of any entity directly. | Edit; Contact details; History; New entity |
| `/exchange-rates` | Exchange Rates | A foreign currency is bought and sold like any other item: its exchange rates are its buy and sell prices in another currency, to four decimal places, and each trade has a quantity and a total. | A currency's rates; Buy a currency; Sell a currency |
| `/gl/fixed-assets` | Depreciated Assets | The business's fixed assets: each bought from a provider on a purchase invoice at its cost into its class's account, depreciated in the books by its class's method into the class's accumulated depreciation, and sold to a customer on a sales invoice, or scrapped, with a gain or a loss. | Tabs: Register, Depreciate, Sale of Asset, Asset Classes, Tax Depreciation. Assets; Purchase of Asset; Depreciation schedule; Depreciated assets held; Sale of Asset; Start from a prototype; Asset classes; Add or change an asset class; Tax depreciation; Tax pool |
| `/gl/fx-adjustment` | FX Adjustment | Each foreign currency's net assets as at a date, valued into the home currency at the rate kept for that day (a month end's, on Currencies) or else its sell rate, against the translation reserve or, when the business's differences go to profit, Unrealised FX Gain/Loss: the same entry the Year End Close makes at the year end, at any date, such as each month end. Translating a date again posts only the difference. | State the year in the home currency |
| `/gl/income-tax` | Income Tax | The business's own income tax, by what it is. | Tabs: Year, Settings. The year's income tax; Provide for the year; Start from a prototype; Partners' profit shares; A partner's share |
| `/gl/loans` | Loans | The business's loans: each drawn from a lender into an account, owed on its own account under Loans, and repaid by its own recurring journal, an instalment each period, the interest worked out on what is owed then. | Tabs: Loans, Schedule, Repayments, Year End. Loans; Borrow; Instalments; Extra repayment or payout; Accrue interest at the year end |
| `/reports/gross-profit` | Gross Profit and Stock Turns | Sales against their cost at any level of the fundamental accounts, grouped by item, location, profit center or any hierarchy, within one value of another, with gross profit, margin, write-offs, stock at the start, end and on average, stock turns, days of stock and the return on stock. | one table, the whole as its footer |
| `/quality/checklists` | Checklists | The checks the business makes, written by the business: a checklist for goods received from a supplier, for a step of making, for finished goods before they leave, or for regular monitoring (a cool room's temperature), each check a pass or fail, a measure within limits, or a note. Checklists are used by Inspections. | A checklist; A check; The checklists |
| `/quality/inspections` | Inspections | Stock checked against a checklist: begun with the stock inspected, each check answered, then finished. An inspection that fails puts the stock on hold at the quarantine location, under a nonconformance report, so it cannot be sold, picked or used until it is dealt with. | Where held stock is kept; Start an inspection; Answer a check; Finish an inspection; An inspection's answers; The inspections |
| `/quality/instruments` | Instruments | The instruments tests are made with (thermometers, scales, gauges, analysers) and their calibrations. An inspection can use an instrument only while it is in calibration; when one fails a calibration, what it tested since its last good one is listed, to be tested again. | An instrument; A calibration; The instruments; Tested since its last good calibration |
| `/quality/review` | Quality Review | For whoever oversees the inspectors. Control samples, whose outcome is known, are given to inspectors as ordinary stock: a good one failed is a false positive, a bad one passed a false negative. The review compares failure rates by inspector, instrument, checklist and supplier with the rate of all inspections, and flags rates far above or below it, missed control samples, answers changed from fail to pass, and readings bunched just inside the limits. A batch's record lists its inspections before, during and after. | A control sample; The review; A batch's record |
| `/quality/nonconformances` | Nonconformances | Stock that does not conform, held at the quarantine location under a report: raised by a failed inspection or by hand, as on a customer's complaint. What becomes of it is recorded on the report: released to be used as it is, reworked and put back, scrapped as a write-off, or returned to its supplier for credit. A report closes when nothing is left held. | Hold stock; What becomes of held stock; The reports |
| `/gl/bank-files` | Bank Files | Paying suppliers and staff through the bank: a bank file (ABA, also called Cemtex or Direct Entry) of the payments a bank account made on a day, each to its payee's BSB and account, to upload to the bank's internet banking. The payments are entered and posted as usual first; the file only tells the bank to make them. | Where a payee is paid; The business's bank; Make a bank file |
| `/gl/documents` | Documents | The documents behind the books: a receipt, a supplier's invoice, a contract, kept with the entry, invoice or expense claim its reference names, for an auditor or the tax office to see. A document is kept for good; another can be added beside it. | Keep a document; Documents kept |
| `/gl/expense-claims` | Expense Claims | What staff paid out of their own pocket: a claim waits for approval, then posts the expense owed to the employee, who is reimbursed from the bank. | Expense Claims; A claim; Approve or decline; Reimburse an employee |
| `/gl/cards` | Cards and Petty Cash | Credit cards and petty cash floats and the receipts paid with them: a card owes until its statement is paid; a float is topped up by what was spent; each receipt's tax is taken out of it. | Cards and Petty Cash; A receipt; Top up petty cash; Pay a credit card; New credit card; New petty cash |
| `/gl/accruals` | Accruals | Amounts earned or incurred by the end of a period but not yet invoiced, each accrued on the day and reversed by itself on a later day; a reversal after the period's end lands in the next period's ledger. | Accruals; Accrue |
| `/gl/prepayments` | Prepayments | Costs paid ahead for some months — business insurance, key person insurance on an owner or a key employee, a subscription, a lease paid in advance. | Prepayments; Pay ahead |
| `/price-lists` | Price Lists | Prices of the business's own beside each item's retail price, by quantity and over days; a customer on a list pays the lowest that fits. | Price Lists; New price list; Prices; Price an item; A customer's price list |
| `/goods-services` | Goods & Services | What the business sells: goods it keeps in stock and services it does not, each with its unit, barcode and price, grouped by one of the business's own item hierarchies. | Catalog; Add or change an entry; Find by barcode |
| `/hr` | HR / Payroll | An employee is owed their pay, as a provider is owed an invoice. | Tabs: Pay Wages, Pay Items, Org Chart. Pay items; A pay item; Start from a payroll prototype; Save these pay items as a prototype; Remove a pay item; Pay periods |
| `/hr/fringe-benefits` | Fringe Benefits | Fringe benefits given employees and their families — an executive's car or leased vehicle, child care, school fees and education for dependants, an employee's higher education fees, compulsory training — and the tax on them. | Tabs: Benefits, FBT Return. Start from a prototype; This FBT year's benefits; Give a benefit; FBT return; Lodge the return |
| `/invoices` | Sales Invoices |  | Invoices; Import e-invoice (UBL 2.1; New invoice; Post to the ledger; Allocate a payment |
| `/items` | Inventory Catalog | A item's canonical details are separate from who supplies it. | Items; Sources; Add a source; Receive Into Storage; Bill of Materials; Add a component |
| `/jobs` | Jobs | Work done for a customer, its cost gathered as it is spent: materials issued from the stores on stores cards, at their average cost, and labour booked by the hour on time cards, at the employee's wage. | Jobs; Open a job; Stores card; Time card; The job's cards |
| `/journal` | Journal Entries |  |  |
| `/journal/[id]/[date]` | Journal Entry |  |  |
| `/locations` | Locations | The business's locations — shops, warehouses, offices, whatever it has. | New Location; Currencies this location trades in; Open a Container; Convert Storage; Storage Capacity |
| `/login` | Log in | Welcome to Better Brighter Multi-Ledger — please log in. |  |
| `/logistics/assembly-bom` | Assembly BOM Transfer | Assembles a quantity of an item from its bill of materials: each component leaves the location it is kept at, the finished assemblies arrive at another, and the components' cost moves with them into the assemblies. | The assembly |
| `/menu` | Menu | Every screen of this business, by section. | Switch business, ledger or language |
| `/order-entry/generate-invoices` | Generate Sales Invoices | A sales invoice for each customer, gathering their dispatches against sales orders that no invoice carries yet. | Dispatches not yet invoiced |
| `/order-entry/generate-po` | Generate Purchase Orders | A purchase order for each item at or below its reorder level at any of the business's locations: enough to bring it to its maximum level (twice its reorder level when it has none), in whole packages from its preferred supplier, less what is already on order. | Stock at or below its reorder level |
| `/pos` | POS Terminal |  | Add a foreign-currency terminal; Customer registrations awaiting verification |
| `/post` | General Journal | A direct, multi-line entry into the ledger — debits and credits across any accounts, balanced to zero. |  |
| `/projects` | Projects | Clocking in is placing a real, standing order for an employee's own product — their time, at their own real price per hour. | Live projects; Milestones; What was quoted; Add a line to a proposal; Prototypes; Plant; Take a skill off a contact |
| `/reconciliation` | Reconciliation | A bank account's statement matched against the ledger: paste the statement in (CSV, exported by the bank), import and match it, post the bank's own items (fees, interest, anything not yet entered), and close the reconciliation when it agrees. | Match the statement; Close the reconciliation |
| `/recurring` | Recurring Transactions | Journal entries that post again on a schedule — a lease, a subscription, a standing order — each set up in the General Journal with how often it repeats and how many times. |  |
| `/reports` | Reports |  | Trial Balance; Balance Sheet; Profit and Loss Statement; Compare Ledgers; Inventory and Storage |
| `/reports/aged` | Aged Receivables | What's outstanding, bucketed against each customer's own payment terms — not a fixed 30/60/90 for everyone, since account management practice genuinely varies per account. |  |
| `/reports/balance-sheet` | Balance Sheet | For {NAME} only. |  |
| `/reports/below-reorder` | Below Reorder | Every item at every location currently at or below its own reorder level — the real trigger for "time to order," distinct from the floor min level, which only says something has already gone wrong. |  |
| `/reports/business-configuration` | Business Configuration Report | Everything this business's own setup actually captured - name, addresses, phones, owner(s)/partner(s), banking details, currencies, hierarchies (such as Division), locations, and categories. |  |
| `/reports/cash-flow-statement` | Statement of Cash Flows | The indirect method: net profit and every balance sheet account's movement as operating, investing and financing activities, coming to the change in cash. | one group per activity, then the change and the cash at the start and end |
| `/reports/cash-flow-forecast` | Cash Flow Forecast | A real, forward-looking projection — not the historical Cashflow Statement. |  |
| `/reports/compare` | Compare Ledgers | Any two ledgers in {NAME} side by side — Actual against a proposed budget, or two proposed budgets against each other. |  |
| `/reports/new-stock-on-hand` | Stock on Hand | Current stock on hand, broken down by any two of Item, Category, Location and the business's own hierarchies — quantity, what it cost (first in, first out, as the books hold it), and realizable value at current retail price. |  |
| `/reports/profit-and-loss` | Profit and Loss | A P&L statement, in the same vertical, drillable layout as the original — but broken down by two independent, nested hierarchies at once. |  |
| `/reports/reminders` | Reminders | Customers with an overdue balance right now. |  |
| `/reports/sales` | Sales Report | Every posted sale for {NAME} in the selected period, summed by a hierarchy of the items, and line by line. |  |
| `/reports/sales-margin` | Sales and Margin | Sales against their cost of goods sold, broken down by any two of Item, Category, Location and the business's own hierarchies. |  |
| `/reports/statement` | Customer Statement | Every posted invoice for one customer as of a date — paid, partially paid and still outstanding — and their credit notes with what is left of each, not just the unpaid invoices the Aged Receivables report shows. |  |
| `/reports/stock-movement` | Stock Movement Report | The real, physical journey of stock — purchases received into each real warehouse, transfers on to retail outlets, and real sales — groupable by a business's own configured hierarchy (such as Division), location, provider, or category. |  |
| `/reports/stock-out-risk` | Stock-Out Risk | Every item genuinely on track to run out before a fresh order, placed today, could arrive — based on real, recent consumption and the shortest known provider lead time, not just a fixed reorder threshold. |  |
| `/reports/storage-space` | Inventory and Storage | Each real location's own, real, physical storage space — Installed, Occupied, and Remaining, per real storage unit (cartons, bottles, or whatever a business defines). |  |
| `/reports/trial-balance` | Trial Balance | Every account with a posted balance, split into its debit or credit column. |  |
| `/session` | Choose a business, ledger, and language | Pick which business you're working in, which ledger — “Actual” is the real books; anything else is a separate, isolated scenario — and which language the interface displays in. |  |
| `/setup` | Configuration |  | Entity Tree; Structured Editor; Users; Accounting Periods |
| `/setup/bank-accounts` | Bank Accounts | Registering which real accounts represent actual cash/bank accounts — distinct from the broader Chart of Accounts, since Inventory or Accounts Receivable also sit under Asset but are genuinely not cash. |  |
| `/setup/business-setup` | Business Setup | One place to set up and amend the real, whole structure of a business — groups of real Locations (with address, phone, and real weekly open hours), and each location's own real staff (with address, phone, wage/salary, and a real weekly schedule validated against that location's own open hours). | Locations; Additional locations |
| `/setup/business-structure` | Business Structure | Add locations, divisions, item categories and other hierarchies to your current business, and move things between them — the same screens as Locations, Hierarchies & Products and Inventory Catalog, in one graphical view. | Tabs: Org Chart, Item Hierarchies, Other Hierarchies. New Location; New top-level value; Hierarchies; New Hierarchy |
| `/setup/chart-of-accounts` | Chart of Accounts | Every real account, in hierarchy order, under Asset, Liability, Equity, Income, and Expense. |  |
| `/setup/contact-types` | Contact Types | The kinds of contact, contact person, address and phone the business uses. | Tabs: Contact Types, Contact Person Types, Address Types, Phone Types. Contact Types; Add a contact type; Contact Person Types; Add a contact person type; Address Types; Add an address type; Phone Types; Add a phone type |
| `/setup/currencies` | Currencies | The currencies the business transacts in: its home (native) currency, recorded when the business was created, and each foreign currency it trades, with the bank accounts holding each and its rates against the home currency, the rates kept for a month end, and where translation differences go. | Currencies; Add a currency; A customer's or provider's currency; Open a bank account; A month end's rate; Rates kept for a day; Translation differences |
| `/setup/hierarchy` | Hierarchies | A Hierarchy groups real, named values for reporting — Storage temperature, glass size, anything worth breaking a report down by — kept separate from the product’s own name. | Product Shapes |
| `/setup/location-rules` | Location Rules | Rules the business states in its own hierarchies about where its locations can sell, restock and transfer to — transfers only within the same City value, say, or restocking only from a Location Type value Warehouse to Retail. | Rules; Add a rule; Remove a rule; Address lines; Bind an address line |
| `/setup/new-business` | New Business | Creates a brand-new business and its Actual and Budget ledgers, ready to transact in. | The accounts of this business type; Nominate each real bank account; Bank accounts × currencies — tick every real combination that actually exists; General Journal; Compare Ledgers; Business Structure; Entity Tree; Locations |
| `/setup/periods` | Accounting Periods | Closing a period rejects normal posting on or before the date you choose — protecting finalized history from being altered. | Close period; Reopen period |
| `/setup/taxes` | Taxes | The business's own taxes — GST, VAT, a state sales tax — each code with its rate, its jurisdiction, the share of its tax a purchase claims back, and the liability account its tax goes to. | Tabs: Tax Codes, Returns. Start from a prototype; Tax codes; Add or change a tax code; Jurisdictions; Return; Settle a return; Who is paid; Add or change a return box |
| `/setup/translations` | Translations | Every real word or phrase this application uses, and its own, current translation into each real, existing language — add a new language below, or edit any word directly. | Add a new word; Add a new language |
| `/setup/tree` | Entity Tree | Every entity in the system, in hierarchy order — the whole application (chart of accounts, business reports, languages, vocabulary, businesses/ledgers) is one tree, walked here directly from <code>parent_id</code>. |  |
| `/setup/users` | Users |  | Roles per business; New user |
| `/setup/menu` | Menu | The menu as this business sees it: rename an item, hide it, or move it up, for the whole business or just for you. | Menu items; Rename or hide an item |
| `/setup/vocabulary` | Vocabulary | Some real, business concepts already have more than one, real, valid English name — pick which one this business prefers to see everywhere, not just in the menu. |  |
| `/setup/yearend` | Year End Close | A real, one-time close: zeros every real income and expense account, posting the real, net difference into a real equity account as one, single, balanced entry. | Close the books; State the year in the home currency; Roll over to a new period |
| `/shipping` | Shipping | A Stock Dispatch shipped: its carrier, its tracking number and the freight paid for it, then delivered. | Ship a dispatch; Shipments |
| `/stock` | Stock / Orders | Purchase and Sales Orders are commitments only — placing one never touches a real account. | Purchase Order; Stock Receipt; Sales Order; Stock Dispatch |
| `/stock/listing` | Inventory Listing | Every item at every location that carries real stock — what you have, and where. |  |
| `/stock/po` | Purchase Order | Commits to buying from a provider — memo only, no real ledger effect until a Stock Receipt fulfills it (all or item). |  |
| `/stock/restock` | Restock | Move stock from one location to another — a warehouse to a shop, a shop to a shop, or back — with the same picking, walking order, and tick-off confirmation as a customer order, but an internal transfer, no invoice or revenue involved. | Picking List |
| `/stock/so` | Sales Order | A customer's committed order — memo only, no real ledger effect until a Stock Dispatch fulfills it (all or item). |  |
| `/stock/stock-dispatch` | Stock Dispatch | Fulfills (all or item of) a Sales Order — ships and invoices in one action. |  |
| `/stock/stock-receipt` | Stock Receipt | Fulfills (all or item of) a Purchase Order. |  |
| `/stock/stock-take` | Stock Take | A physical inventory count for one location — the sheet is ordered the way you actually walk the floor (each item's place, in the order of your own hierarchies of places), not alphabetically by item name. | Start a new stock take; Complete |
| `/stock/transfer` | Stock Transfer | Move stock between any two locations — a warehouse dispatching to a shop, a shop returning stock, for example. |  |
| `/stock/write-offs` | Write-offs & Expiration | Write off broken, spoiled, or expired stock — a real transaction, reducing quantity on hand and recognizing the loss in the ledger, not just an adjustment with no accounting consequence. | Write off stock; Receive a lot; Expiring Stock |
| `/vouchers/general-ledger` | General Ledger Batch | Journal entries staged in this ledger and not yet posted: a batch for a second person to review. | Entries awaiting approval |
| `/vouchers/payable` | Payable Batch | Purchase invoices saved as drafts (Purchase Invoices, Save draft): a batch for a second person to review. | Bills awaiting approval |
| `/vouchers/payment` | Payment Batch | Payments to providers staged for a second person to approve. | Stage a payment; Payments awaiting approval |

## 28. Acceptance scenarios

These scenarios define the behaviour exactly. Each is an executable test
of the existing system (`shared-fixtures/tests/<name>.csv`, steps in
plain business terms), and a reimplementation passes when it passes
them all. Their figures are the expected results.

### 28.1 The four tutorials

- **Retail** (User Manual Chapter 3): a wine retailer. It starts as a
  one-location ice business, closes its first year, then grows with
  capital, divisions, a warehouse and outlets, employees, items tagged
  by size and packaging, a supplier with costs and pack sizes, a
  purchase order received and paid, transfers, retail sales, a named
  customer, sealed cartons opened at retail, and a further currency.
- **Manufacturing** (Chapter 4): raw materials bought, window frames
  assembled from a bill of materials, and sold.
- **Project builder** (Chapter 5): plant and skills, a prototype
  library, two clients on the same template with overlapping dates
  (the scheduler moves the second), the jobs run, and quoted price set
  against cost.
- **Border trading** (Chapter 8): two tills in two currencies, exchange
  rates, buying and selling US dollars, each currency balancing on its
  own, and the year end in the home currency.

### 28.2 The standalone scenarios

| Scenario | What it shows |
|---|---|
| `ar-receipt-allocated-to-invoice` | AR Receipt lists the chosen customer's posted invoices with something still outstanding; a receipt allocated to one leaves only the rest of it outstanding. |
| `assembly-from-bom` | Assembly BOM Transfer: two window frames assembled from their bill of materials - eight extrusions and two panes leave the raw store, two frames arrive at the finished store carrying their cost. |
| `bad-debts` | Bad debts as data: the business's own rules provide for a tenth of what is owed, net of GST, once 30 days overdue and half once 90. Two sales of $1,000 and $2,000 plus GST, long overdue, need $1,500 provided. The $2,200 owed by a customer gone is written off: its $200 GST claimed back on the return, $2,000 from the provision; $550 received for it later is $500 recovered and $50 GST owed again. |
| `bank-reconciliation` | Bank reconciliation: the owner's capital and a cheque for rent are in the books; the bank's statement has the capital, a fee and interest, and not the cheque. md, "Bank reconciliation"). 60. |
| `business-setup-divisions` | Business Setup shows the business's locations grouped by its own location hierarchy, here named Division (not by the User hierarchy of its role matrix); Insert adds a value, selecting it explains that it is a value of that reporting hierarchy, and Delete removes it again. |
| `cash-sale-storage-origin` | The Cash Sale lines show where each item is kept: its own value of the business's own storage hierarchy (here Keeping: Cold and Shelf, named by a product shape). The screenshot is the user manual's picture of it. |
| `chart-of-accounts-edit` | The Chart of Accounts adds an account under the one selected, renames it in place (still under its parent) and deletes it with the Delete key, after asking. |
| `classification-as-data-matches-built-in` | The classifications the application once built in - each location's City and its Location Type (Retail or Warehouse), and the rules built on them - made here as the business's own data (two hierarchies and four location rules) give what the built-in code gave (commit e5e89b3), output for output: a transfer only to another location in the same city (sameCityAsFrom and the stock-transfer refusal); restocking only from a warehouse to a retail outlet in its city (warehouses, outletsNear); the till only at a retail store (retailStores); the stock listing's city; a location noted with its city and type. |
| `contact-addresses-by-keyboard` | The Contacts screen and the Structured Editor both use the shared address and phone lists: no Add/Remove buttons, no single "Address line 1" field, and an address added with the keyboard alone. |
| `contact-persons` | A named person under a role can be attached to a provider: the role typed in is new, so it is created on the spot and offered for the next provider's contacts too. |
| `contact-types` | Contact, contact person, address and phone types are the business's own: the application offers some, the business adds its own and retires those it does not use. An agent is a contact type of its own, its contacts' accounts under Accounts Receivable; a warehouse dock is an address type; Fax is retired, and nothing that had it loses it. |
| `contacts-focus` | The Contacts screen shows the category of the menu link it was opened from (Customers, or Providers), and "Show everything" shows all four. |
| `currencies-setup` | Currencies: the home currency is the business's own, recorded when it is created, before any bank account. A foreign currency is traded apart from any bank account; then two bank accounts are opened in it, and one in the home currency. |
| `e-invoice-export-and-import` | 1 document, and the buyer imports that document as a draft purchase invoice from the supplier. |
| `employee-second-location-schedule` | An employee can have a weekly schedule at a second location as well as at the one they are filed under: Business Setup's "Additional locations" adds one, with its own weekly grid. |
| `entity-history` | The Structured Editor shows a provider's history: made by admin, its contact type set. |
| `every-page-opens` | Every page of the app opens with no server error and no script error. One row per route in frontend/src/routes; the one route with parameters in its path, /journal/[id]/[date], is opened by its link on the journal list, at the end. |
| `fixed-assets-example` | The worked example of the User Manual's Chapter 6b: Hills Bakery's delivery van ($44,000 from 1 October 2022), shop fit-out ($12,000 from 1 February 2023) and laptop ($2,400 from 15 August 2023), straight line in the books and diminishing value for tax; first years $4,113.70 (van, 273/365 days) and so on; the van sold for $26,000 plus GST on 15 November 2026: part year $2,079.45, gain $4,693.15, tax value $13,665.11, balancing adjustment $12,334.89. |
| `fixed-assets` | Fixed assets as data: a depreciation prototype (here the ATO's effective lives) makes the business's own asset classes. 00. 00 its first year. It is sold to a customer for $27,000 plus GST on 20 December 2026. |
| `customer-terminal-sign-in` | A customer registers at the customer terminal and signs in: the registration waits for a staff member; a wrong password is refused; once staff approve it at the POS terminal, signing in shows the account active. |
| `foreign-currency-customer` | A customer in a foreign currency: put in US dollars, invoiced in them, and paid into the business's US dollar bank account; the sale, the tax and the receipt are all in US dollars, which balance on their own. |
| `foreign-currency-shortfall` | Foreign currency held is every amount received in it, at the buy rate when it came in, used oldest first: USD a customer paid can be sold, its cost what it was worth when received. A payment in USD with less held is preceded by buying the shortfall at the sell rate, at the price approved; so is a staged payment, when it is approved. On AP Payment the price of the currency to buy is shown before saving. |
| `fringe-benefits` | Fringe benefits tax as data: the Australian FBT prototype makes the benefit categories, the FBT year from 1 April and its rates the business's own. An executive's car all year by the statutory formula, $6,000 after the employee's contribution, is type 1; school fees for the employee's children, $15,000, type 2; a compulsory course is otherwise deductible and child care on the premises exempt. 10, lodged once. |
| `general-journal-account-currency` | The General Journal's account list names each account's currency when it is not the home currency: a euro bank account shows "(EUR)", the home-currency Cash and Bank shows none. |
| `general-journal-one-side-per-line` | A General Journal line holds a debit or a credit, never both: typing a credit on a line that has a debit clears the debit. |
| `general-journal-own-chart-of-accounts` | The General Journal's account list holds only the accounts of the business's own chart of accounts prototype: English accounts, none of the German, French, Italian or Danish ones. |
| `general-ledger-batch` | The General Ledger Batch: an entry staged (through the API: a second person's batch) awaits approval, and approving it on the batch screen posts it. |
| `generate-purchase-orders` | Generate Purchase Orders: stock at or below its reorder level is ordered up to its maximum from its preferred supplier; once placed, nothing more is proposed. |
| `generate-sales-invoices` | Generate Sales Invoices: a customer's two dispatches against sales orders become one invoice; once written, nothing more is proposed. |
| `goods-services` | Goods & Services: a catalog of goods kept in stock and services not, each with its unit, barcode and price, grouped by an item hierarchy of the business's own; saving a name already in the catalog changes only what is given. |
| `help-text-in-german` | Help texts are translated whole, whatever they hold: embedded code (the entity tree's parent_id), the session's own business or ledger name in the middle of a sentence, and wording that differs between AR and AP. The test gives each its German translation, switches the session to German, and reads each page. |
| `hierarchy-prototype` | A Division hierarchy whose value South Australia holds the value Adelaide Metro, saved as a prototype by one business, starts the same hierarchy, nested the same way, in a second business. |
| `hr-pay-hourly-and-salaried` | 50) and a salaried one a month of a yearly salary ($88,000 over 12 pay periods), with no hours to enter; the org chart shows both at their location. 5% withheld, and superannuation of 12% on top. Nothing about either is built in. |
| `income-tax` | Business income tax as data: the Australian base rate entity prototype makes the business a company taxed at 25% for the income year from 1 July. $100,000 of consulting in August is the year's profit; the year's tax, $25,000, is provided for to Income Tax Payable. A sole trader's business pays no income tax itself: its year's profit, $10,000, is carried from Retained Earnings to Owner's Capital. |
| `installation-check` | The whole installation answers: the login screen lists the languages the backend serves, the administrator logs in on a fresh database and reaches the application. |
| `invoices-source-filter-and-pages` | Sales Invoices shows the business's own invoices by default, not the ones POS sales made; "Everything" shows both, paged by the user's own page size. Three manual invoices and four POS ones, five rows a page. |
| `items-categories-insert-delete` | The Items page is a tree of the values of one item hierarchy, and the items in them. Insert adds an item within the selected value; "+ Subgroup" nests a new value; Delete removes an item, then its now-empty value. |
| `jobs` | Jobs: a job's materials issued from the store on a stores card and a plumber's hours booked on a time card, both into the job's own account; closing the job moves its cost to Job Costs. |
| `loans` | 80 less a $120 fee spread over the instalments, is repaid by now. A $100,000 mortgage drawn on 1 January 2026 over 20 years at 5% has $10,000 repaid early in June, its interest since the June instalment accrued at 30 June (and reversed the next day), and is paid out in November: the December instalment already posted is reversed. |
| `location-addresses-by-keyboard` | A location's addresses and phone numbers are added and removed with the keyboard alone (Insert, Delete), with no Add or Remove buttons. |
| `location-has-no-built-in-classification` | A location is made with a name and a timezone only: the application builds in no location type (Retail, Warehouse) and no city class; a city is only a line of a postal address. Any classification of locations is a hierarchy the user defines. |
| `lots` | Yoghurt arrives in two batches, B-7 (12, expiring 20 December 2026) and B-8 (10, expiring 10 January 2027); using 15 takes all of B-7 and 3 of B-8, leaving 7 of B-8. |
| `menu-changes` | Vocabulary is renamed Words for the whole business and the sidebar shows it; Accounts Receivable is moved to the top; Reset puts Vocabulary back. |
| `overpayment-credit-note` | A receipt with no allocation given settles the customer's invoices automatically, the oldest first, in full and then in part; what is left over becomes a credit note. The credit note is used on the next invoice before the next receipt, and the statement shows it while any of it is left. A payment to a provider with nothing outstanding becomes a credit note from them. |
| `payable-batch` | Payable Batch: a bill saved as a draft awaits approval; approving it on the batch screen posts it to the expense account chosen. |
| `payment-batch` | Payment Batch: a payment to a provider is staged on the batch screen and awaits approval; approving it posts it. |
| `payroll-prototype` | A payroll prototype makes a country's and a province's pay items the business's own, with their accounts and payees: here Australia and Queensland (PAYG withholding by the 2026-27 scale, the Medicare levy, the superannuation guarantee and Queensland payroll tax). 62 net. |
| `pos-two-drawers` | A till on the border with a cash drawer for each currency: one sale paid in Canadian dollars, one in US dollars, each into its own drawer and in its own currency, each currency balancing on its own. |
| `item-tax-codes` | Under Australia's GST, bread given GST-free: two loaves at $5.00 sold for cash under GST leave GST Payable nil; two cans of cola at $3.00 add $0.60. |
| `online-shop` | The business opens its shop with GST 10% included and standard post at $10.00 free over $50.00; a customer registers, is approved, finds cola at $2.50 ($2.27 before tax) with 48 in stock, orders 6 delivered for $25.00 and sees it being prepared; the page carries structured data naming the cola. |
| `cash-flow-statement` | 24 Amber Ale bought for cash at $3.00, 2 sold for cash at $5.00: net profit $4.00, $66.00 more stock, $62.00 used by operating activities, the cash accounts' own movement. |
| `landed-costs` | 10 rum bought on account at $30.00, 5 sold, $60.00 of freight landed by value: $30.00 into stock, $30.00 into cost of goods sold; the shipper owed $60.00, Landed Costs clear. |
| `picking` | A draft sales invoice for 6 lagers at $5.00 and a $5.00 delivery is picked at the store; dispatch is refused until the lager is ticked, then posts the invoice, the customer owing $35.00. |
| `posting-rules-coverage` | 5% levy withheld and 12% superannuation on top), an entry reversed, a monthly rent recurring twice, an invoice on account, storage space converted between two spaces of the business's own Shelf (High and Low), and a year-end count that is short after the books were closed and the new year opened, so it is closed to Retained Earnings and made in the new ledger's opening stock. |
| `price-lists` | Cola at $2.50 retail; the Trade list $2.00, $1.80 from 24; a customer on Trade pays $2.00 for one, $1.80 each for thirty; a customer on no list $2.50. |
| `gross-profit` | 24 Amber Ale bought at $3.00 into Head Office, 12 moved on to Warehouse B, 2 sold there at $5.00: sales $10.00, cost $6.00, a 40.0% margin, $66.00 in stock; within Warehouse B, $30.00 in stock there. |
| `quality-review` | Stock cooked to 75-100 degrees, checked with a calibrated probe and unexpired strips: Ann passes the batch at 82, then passes a control sample known to fail at 78; the review shows false negatives 1 and control sample missed; the batch record lists Probe 2; Probe Strips lot PS-7. |
| `quality-inspection` | 20 cartons of milk at $1.50 plus GST fail their receiving inspection at 7.5 degrees against 0 to 5 and are held under NCR-1; 2 released, 3 scrapped, 15 returned: Dairy Co owed 8.25 and GST Payable 0.75; the report shows release 2; scrap 3; return 15. |
| `fx-revaluation` | US$100 bought for A$150 on 15 November, differences to profit, month-end rates 1.5200 and 1.4800: Foreign Net Assets (USD) 152.00 and Unrealised FX Gain/Loss a 2.00 gain at 30 November; 148.00 and a 2.00 loss so far at 31 December. |
| `bank-files` | $550 paid to a supplier and $44 of expense claims reimbursed from Cash and Bank on 2026-12-10; with the bank's and payees' details kept, the day's file holds two payments, 594.00, to download. |
| `documents` | A $110 stationery receipt paid by card (R-77) and its scanned receipt kept with it; the documents of R-77 list receipt.txt (1 KB) to download. |
| `expense-claims` | A $44 taxi under GST and $30 of parking claimed; the taxi approved ($40 expense, the employee owed $44), the parking declined; the employee reimbursed $44 from the bank. |
| `cards-and-petty-cash` | A $5,000 Visa and a $200 float; $110 of stationery on the card under GST puts $100 to the expense, the card owing $110; $25 of milk from petty cash; the float topped up to $200 and the card paid off: the bank down $335. |
| `accruals` | June's electricity, $300, accrued on 30 June reverses by itself on 1 July; once the year is rolled over the reversal is taken out of the old ledger and posted in the new one: Electricity $300 in the old year, -$300 in the new, Accrued Expenses carried and cleared. June rent of $1,000 accrued in the old ledger after the rollover corrects the new opening. |
| `prepayments` | Insurance as a prepayment: a year's public liability cover bought from an insurer in January 2025 for $1,200 plus GST, its GST claimed, is charged to Insurance $100 a month by its own recurring journal, PREPAID-Public liability, all of it by now; key person insurance on the owner, bought the same way, is charged to its own account. |
| `profit-centers` | Soft Drinks stands for the category Soft Drinks (cola), Liquor for Liquor (lager). Cola: 10 bought at $1.00, 4 sold at $2.00; lager: 10 at $3.00, 2 sold at $5.00. Lager is named to Soft Drinks, nothing posted, its history now reported there; one more sold costs $3.00. The year closes $10.00 to Retained Earnings (Soft Drinks). |
| `project-views` | A cabin proposed from its prototype ($8,000) is accepted as 1 Oak St; the Projects screen lists it, its milestone and booked lines, the prototype and the plant, and takes a skill off a contact. |
| `proposal-lines` | A cabin proposed from its prototype at $4,000 (footings) gains a carpenter's labour, $2,500, and its footings go up to $4,500; its order moves with each change, and accepting it invoices the client the new total, $7,000. |
| `profit-and-loss-by-division-and-category` | The Profit and Loss groups by two hierarchies at once: here each division, and within it each category. Only Warehouse B Division sold anything. |
| `purchase-order-known-suppliers` | Choosing the item on a Purchase Order narrows the providers to the item's known suppliers, the preferred one chosen and its price filled in; "Show all providers" opens the full list. |
| `replay-a-recording` | Replaying a recording: what an administrator did, recorded by the backend (startRecording, stopRecording) as "Call" rows, made again on a new database. On the pages each call is made by its screen where one makes it; the purchase with two lines has none, so it goes through the API on every path. The shop then has the same profit and loss. |
| `restock-retail-outlet` | Restock Retail Outlets: the outlet's stock below its reorder level is suggested for restocking from the warehouse in the same city; the picking list cannot be dispatched until every line is ticked off. The warehouse, the outlet and their city are the business's own data (City and Location Type hierarchies), and so are the rules that restocking goes from a Warehouse to a Retail outlet in the same City. |
| `shipping` | Shipping: a dispatch against a sales order shipped with a carrier and tracking number, its freight paid as an expense, then delivered. |
| `staged-lines` | Rent of $1,200 paid from the bank was staged with a stray $50 telephone line; the line is taken out on the batch screen and the entry, now balanced, is approved and posted. |
| `stock-listing-by-division` | The stock listing groups stock by division and then location, both collapsed until opened, and keeps a minimum level typed against an item at a location. |
| `stock-listing-over-capacity` | The stock listing warns "Over capacity" on a location holding more in a storage space than its capacity (150 on a store's Floor shelving, room for 100), and not on one within it. The space is the business's own: a Shelving hierarchy with a Floor value, and the item kept on it. |
| `stock-movement-by-hierarchy` | The stock movement report shows purchases, transfers and sales, grouped by a location hierarchy (here Division), location (transfers by where they went) or an item hierarchy (here Category). Transfers have no location hierarchy of their own. |
| `tax-rates` | Taxes: the business's own tax rates, kept on the Taxes screen. A sales invoice taxed at GST is taxed at 10% and its tax posted to GST Payable. |
| `tax-returns` | GST, VAT and sales taxes as data: a tax prototype (here Australia's GST) makes the business's own tax codes, its Business Activity Statement's boxes as formulas, and the Australian Taxation Office as the authority. 00. |
| `user-manual-pictures` | The user manual's pictures of the everyday screens, each taken of a small business this test builds: two locations in their own divisions, a beer bought, moved and sold, a supplier, a customer with a posted invoice, a rent payment and an employee. |
| `user-roles-change-again` | A user's roles can be changed again and again, for any number of users. |
| `year-end-close-and-rollover` | Year end: closing the books zeroes the year's expenses into Retained Earnings; a second close of the same date has nothing to close; the rollover then opens a new ledger with the balances carried forward. |

### 28.3 Scenarios checked directly against the calls

- A posting is refused unless it balances in every unit; a locked
  period refuses postings; references are unique per ledger.
- Profit centres: a name is used once; a profit centre stands for a
  value of any hierarchy of items and an item can be named to its own;
  the accounts stay one per location and item; an item moving takes its
  history with it; Profit Center is an axis of the Profit and Loss; the
  close sends each profit centre's net to its own retained earnings and
  reports it.
- Classification is data: hierarchies group locations, contacts and
  addresses, and rules stated in them limit where locations sell,
  restock and transfer.
- A fixed asset is bought on an invoice, depreciated yearly, and sold
  with its gain; a UK asset in a pool, and a US building by mid-month
  straight line.
- Loans: drawdown, instalments as recurring journal occurrences, extra
  repayment, payout and accrual.
- Bad debts: provision by age and customer share, write-off with tax
  relief, and recovery.
- Item tax codes: bread GST-free, cola by the sale; at the till under
  GST two loaves at $5.00 and two cans at $3.00 carry $0.60 GST; an
  invoice under GST of ten loaves ($40.00) and ten cans ($20.00) charges
  the cafe $62.00; the return shows $50.00 GST-free sales (G3) and $2.60
  GST (1A); in the shop with GST included the bread's $5.00 has no tax,
  the cola's $3.30 is $3.00 before it; the invoice's e-invoice has a
  zero-rated $40.00 subtotal and a standard $20.00 one with $2.00, and
  imported back as a bill its $2.00 is claimed (1B $4.00).
- Online shop: closed until opened; "cola 375" finds only the 375ml cola,
  by name or barcode; by price high to low 2l, chips, 375ml; in stock
  only, the 375ml and chips; with GST 10% included, chips $4.00 are
  $3.64 before tax; a registered customer is refused until verified,
  then on a price list sees $2.00; six cola and two chips by standard
  post ($10.00, free over $50.00) come to $30.00 with $2.73 GST; $50.00
  of goods ship free; one cola picked up $2.00; delivery with no method,
  pickup with no location, delivery with no address and a wrong password
  are refused.
- Statement of cash flows: $5,000 borrowed, 100 cola bought for cash and
  50 on account at $1.00, 60 sold for cash at $2.00: net profit $60.00,
  Accounts Payable $50.00, Inventory -$90.00, operating $20.00,
  financing $5,000, cash $5,020; with Loans given Investing it moves
  there.
- Landed costs: 10 rum at $30.00 and 10 gin at $10.00 on one invoice, 5
  rum sold; $80.00 of freight by value puts $30.00 into the rum's stock,
  $30.00 into its cost of goods sold and $20.00 into the gin's stock;
  $20.00 of duty by quantity $5.00, $5.00 and $10.00; the shipper owed
  $100.00; the rest of the rum then costs $185.00 when sold.
- Price lists: Trade prices cola $2.00, $1.80 from 24, and $1.50 in
  January; a cafe on Trade pays $2.00 for one, $1.80 for thirty, $1.50
  for thirty in January; a customer on no list the $2.50 retail price;
  with the $2.00 retired, the cafe pays $2.50 for one; 24 at the till
  with no price given cost the cafe $43.20.
- Gross profit and stock turns: cola 10 and 5 bought at $1.00 into the
  Store and the Pier, 4 and 5 sold at $2.00; lager 10 bought at $3.00, 2
  sold at $5.00. Over 100 days by item: cola $18.00 sales, $9.00 cost,
  50.0% margin, $3.00 average stock, 3.00 turns, 33.3 days, return 3.00;
  lager 40.0%, 0.50 turns, 200.0 days; the whole 46.4%, 1.00 turns, 100.0
  days, return 0.87. Within the Pier: no stock, so no turns.
- Quality review: an interval of nil refused; a calibration neither pass nor fail refused; a pass on 1 June due on 28 November; an instrument never calibrated, one overdue, an expired reagent lot and one not held refused; a finished inspection refused; Bob fails 4 of 6 against 4 of 19 (z 2.74, failure rate high), Cat's five fails changed to passes just inside the limits and her missed control sample flagged, Ann not; the control sample listed like any inspection; the batch record's 19 inspections in order, the control left out; after a failed calibration, the 18 inspections since 1 September in doubt and the probe refused.
- Quality: a stage other than the four, a checklist without checks, a limit not a number refused; checks numbered 1 to 3; a measure not a number and an answer neither pass nor fail refused; answering again replaces; finishing refused until every check is answered and without a quarantine location; failed at 7.5, held under NCR-1, nothing left to sell at the store; release 2, more than held refused, an unknown disposition refused, scrap 3, return the rest: the supplier owes back $24.75 and GST Payable is $0.75; a closed report refused; a hold by hand needs a reason (NCR-2) and is reworked back; a lot not held refused; a held lot passed over by lot use, then released and used first again.
- FX revaluation: US$100 bought for A$150 stated at A$155 into the reserve by default; a treatment other than profit or reserve, a day not a date and a nil rate refused; a day's rate set again replaced; with differences to profit, 30 November at 1.52 a A$2 gain, 31 December at 1.48 only the A$4 loss posted, A$2 down so far; a day without its own rate takes the sell rate. The year-end test's US$60 that cost A$90 is now stated at A$93, A$3 to the reserve.
- Bank files: refused without the bank's details, with a two-letter bank code or a five-digit BSB; refused naming the two payees without details, and a ten-digit account refused; nothing paid on the 11th refused; the 10th's file: two payments, $594.00, every record 120 characters with CR LF, the descriptive, detail and total records exactly as the format places them; balanced, a 13 debit of $594.00 from the paying account and the totals net nil.
- Documents: a receipt kept with a card entry (1 receipt.txt, text/plain, 19 bytes), a second numbered 2 beside it, one kept with an invoice; an unknown reference, a nameless document and content that does not decode refused; the content returned as given.
- Expense claims: a $44 taxi under GST and $30 parking submitted, nothing
  posted; an unknown employee refused; the taxi approved ($40 expense,
  $4 GST), the parking declined, then refused approval; reimbursed $44,
  again refused (owed nothing); the claim shows reimbursed.
- Credit cards and petty cash: a $200-limit card and a $200 float; $110
  on the card under GST: rent $100, GST $10 claimed, the card owing
  $110; $100 more refused past the limit; $25 from the float, $300
  refused (it holds $175); topped up by $25, again nothing; the card
  paid in full: the bank down $335; both reconcilable; cash at the end
  of the month -$135 (the float counts as cash).
- An accrual reverses by itself; after a rollover its reversal, a
  prepayment's later months and a late accrual land in the ledger of
  their period: $300 power and $500 fees accrued to 30 June, $1,200
  cover from January; rolled over on 1 July, the old ledger keeps
  Electricity $300, Other Income -$500, Insurance $600 and Prepayments
  $600; the new one has Electricity -$300, Other Income $500, Insurance
  $600, and Accrued Expenses, Accrued Income and Prepayments nil.
- A prepayment is charged a month at a time, and a pre-tax deduction
  comes off before the withholdings. 40 hours at $50 with a 5% pre-tax
  item, 20% income tax and 12% superannuation gives gross $2,000,
  withheld $480 ($100 pre-tax and 20% of the remaining $1,900),
  on-costs $240 (12% of the gross) and net $1,520.
- Fringe benefits are valued by their categories, grossed up by type,
  taxed for the FBT year, reported per employee, and lodged once.
- Business income tax for a UK company. Sales of £300,000 and £30,000
  of tools, written off at once for tax but over three years in the
  books, give profit £290,000, taxable £270,000, tax £67,500 and a
  deferred tax liability of £5,000. The next year £100,000 of sales
  gives taxable £100,000 and tax £22,750 (marginal relief). Providing
  again replaces the provision. An Australian company's loss is carried
  forward. A partnership's profit is split 60:40 to current accounts,
  and a sole trader's goes to Owner's Capital. A closed year cannot be
  provided for.
- Credit limits, reminders, cash position and forecast, stock-out risk,
  the period lock, quotations, invoice PDFs, self-registration and
  preferred words:
  - $800 owed against a $500 limit is over by $300;
  - reminders rise to level 3 and stop there;
  - the forecast brings an invoice in on its due date;
  - 30 of 100 sold in a two-day window is at risk against a 10-day lead
    time;
  - a locked period refuses a posting until reopened;
  - a rejected quotation is marked rejected, and an accepted one cannot
    be rejected;
  - the PDF is a PDF;
  - a registered customer is approved once;
  - preferring Supplier shows Supplier for Provider.
