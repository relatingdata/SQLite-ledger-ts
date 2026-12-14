# TODO / Future Work

What is known to be open, so it does not live only in chat history. Not
a commitment or a sequence. Checked against the code on 2026-12-14:
what is built is described in the manuals, not here, and was removed
from this list.

## Simplifications agreed (2026-12-13)

- **More record kinds**: Location and Item declare their fields
  (Programmer's Manual, "Record kinds"); contacts, hierarchies, users,
  words and the rest still read and write their own, and an item's
  changes and lookups do not use its declaration yet.
- **More step fields from the screens**: 73 step fields name their
  generated screen's field; the rest keep a selector of their own (pages
  not generated, positions such as `select >> nth=1`, and dates), which
  would need the screens' fields to say more.
- **Behaviours as declarations: considered, not done.** Of the 356
  behaviours the commonest shapes (a list of names as options, one call
  then a message) are a handful each, and each varies in what it sends
  and says; a declaration of them would hold the same TypeScript in
  smaller pieces. They stay TypeScript, kept in the entities.
- **Product and location as tags** on journal lines rather than an
  account each.

## Accounting

- **Fixed assets and depreciation**: an asset register, depreciation
  schedules, disposal. Only a `Fixed Assets` account exists.
- **Non-current assets and investments**: held for appreciation, valued
  on their own basis, never through Cost of Goods Sold; an "investment
  grade" mark keeping rare stock out of margin figures.
- **Tax periods and remittance**: Sales Tax Payable and Purchases Tax
  Claimed have balances, but nothing says when they are due (monthly,
  quarterly, per jurisdiction), so neither a return nor the cash
  forecast can use them.
- **Tax in more than one jurisdiction**, treaty relief. A tax rate has
  a jurisdiction label only.
- **Tax forms** (1099-style reporting).
- **CSV import of AR/AP batches** (bank statements can be imported;
  invoices cannot).
- **Price lists** as their own concept (an item has a price per
  currency, nothing more), dated, per customer group or channel.
- **A specials magazine**, weekly or monthly: a dated selection of items
  at special prices (a price list of its own, valid from and to), laid
  out as a printable and emailable catalogue from the item pictures and
  descriptions, the specials applied automatically at the till, on
  orders and in the web store while it runs, and its sales reported
  against the same weeks before.
- **A web store with home delivery**: customers browse the catalogue
  (with the current specials), see stock at their nearest location,
  order and pay online, and choose delivery (or click and collect); an
  order becomes a sales order, picked, dispatched and shipped through
  the existing order, dispatch and shipping steps, with a delivery fee,
  delivery areas and slots, and the customer told as it moves. The
  customer terminal's self-registration is a starting point.
- **Credit notes**: used only when the next payment is recorded, not
  when an invoice is posted; Aged Receivables and Payables ignore them;
  no refund of one; no credit note for goods returned.
- **Remittance advice**: none for payments to providers (which invoices
  a payment settles), and no slip on the Customer Statement.

## Multi-currency

- **Stock valuation per currency**, and **Profit and Loss / profit
  center reports split per currency** (the Balance Sheet already takes
  a currency).
- **Amounts shown at their own currency's precision**: `formatAmount`
  takes a unit code (no decimals for JPY, three for BHD), but no screen
  passes one.
- **Choosing the currency at the moment of payment** at a till or on a
  cash sale, routed to the matching drawer or bank account.

## Stock and pricing

- **Packaging tiers as reusable entities** (bottle / six-pack / carton,
  chosen on the POS screen), each with its **price history** (price
  lots), and a **target-margin report** (an overall margin target solved
  per category over the budgeted mix).
- **Storage capacity is tracked but not enforced**: whether going over
  should warn or refuse is undecided; whether refrigerated space is its
  own tier too.

## Payroll and people

- **Wages from recorded hours**: wages are paid on hours typed in;
  nothing derives them from schedules, sign-ons or time cards (jobs and
  projects do record time).
- **PAYG income tax withholding** (only the Medicare levy is withheld).
- **Leave**: accrual, balances, paying leave taken.
- **Casual employees**, with a loading, and which absence a shift
  covered.
- **HR records**: training with cost and expiry, superannuation fund per
  employee, employment documents (contracts, visas, certificates) with
  expiry, a dated history of moves between locations.
- **POS clerk sign-on and sign-off** with a PIN, shared by every
  terminal at a location, an idle terminal locking itself, and the
  sign-on times serving as time cards.

## Setting up and running a business

- **One guided setup**: business, then its divisions, then each
  location with its address, phones and staff, in one flow (today three
  screens and the entity editor); a guided new location.
- **The daily cash cycle**: a till's float at the start of trading,
  takings banked during the day (till, maybe a safe, then the bank),
  each with a banking slip and its own entry, per currency, several
  tills at one location (POS terminals already have drawers).

## Reporting

- **XBRL / xBRL-JSON export**; ASIC/AASB reporting for Australia.
- **`getProfitAndLossComparison` has no gross/net split**, unlike the
  Profit and Loss.
- **A historical Cashflow Statement** and a **Statement of Owner's
  Equity** (capital, drawings, net income over a period).
- **The cash flow forecast** (`getCashFlowForecast`, see
  `docs/cash-flow-and-growth-planning.md` and
  `docs/future-dated-projection-and-capacity-planning.md`): customers'
  real payment habits, what-if credit terms, trends over several periods
  and suggested budget revisions (accepted only by a person).
- **An advisory layer** (AI): margin movements noticed and explained,
  configured rates checked against a jurisdiction's rules, permit and
  licence expiry reminders. Far off; needs care over privacy and
  liability.

## Relationships and records

- **Relationship types between entities** (a trustee of a trust, say)
  through the same relation pattern as everything else; none is built
  yet. Whether Person, Employee and Role should become concepts of their
  own is open (record kinds, above, may settle it).

## Screens and languages

- **Contacts and Items lists may not be paged** (Invoices is); check.
- **A language added on the Translations screen** does not get its own
  name translated into the other languages, or theirs into it.
- **More languages and variants**: Swiss German on its own, French
  Canadian, Chinese and Japanese (fonts, name order, J-GAAP).

## The User Manual

- **A list of figures and an index** (the glossary is in already).
- **A note that this is the English edition**, naming the other
  languages.
- **Translated manuals**: each language's screenshots retaken in that
  language and its prose rewritten, not translated word for word; about
  the work of the English manual again, per language.
- **Which manual standard** to follow, if any.
