# Chapter 2 --- Configuration

## The Configuration landing page

Everything an administrator needs to set a business up lives under **Configuration** in the top bar. The landing page itself gives real, direct shortcuts into the most common, real administrative tasks --- the Entity Tree (the whole application, walked from its one, real root, in hierarchy order), the Structured Editor (create, rename, re-parent, or delete any real entity directly --- and, under **History**, see everything ever said about the entity chosen: each name it had and each relation set or cleared, when and by whom, since nothing is ever changed in place), Users, and Accounting Periods.

![The Configuration landing page.](manual-images/m_configuration_landing.png)

## The menu --- yours to rename, hide and rearrange

**Configuration › Menu** lists every section and link of the menu as this business sees it. Choose an item to give it another name, or to hide it, either for the whole business or just for yourself (your own change wins over the business's). **Up** moves an item one place up; **Reset** puts it back as the application has it --- nothing is ever removed. The menu shows a change the next time it is loaded.

## Creating a new business

**New Business** creates a brand-new business and its first real ledger, ready to actually transact in immediately --- both a real Actual ledger for ongoing transactions and a real Budget ledger for the same financial year, since a new business genuinely needs both from day one. Only the five, top-level report categories (Asset/Liability/Equity/Income/Expense) are genuinely shared across every business in the application --- the real, named accounts underneath them are country-specific prototypes that already exist. Choosing which existing prototype most closely matches a new business's own country or jurisdiction doesn't create anything new; it simply shows which real accounts already exist to post to.

The Chart of Accounts is designed to provide the best and most insightful business reports into the financial state of your business, and deserves careful design and expert advice matched to your own, real business and its own, real future plans --- choosing the right starting prototype now is worth genuine thought, not a box ticked in passing.

A brief note on naming, since the two are easy to conflate: the **Chart of Accounts** (never "Charts of Accounts" --- always singular, one real chart) is the real, structural home for every real account a business posts to. **Business Reports** is a separate, real, genuinely different thing --- the real, shared list of report *kinds* themselves (Balance Sheet, Profit and Loss Statement, Trial Balance, and this business's own Notes to the Financial Statements), never the accounts underneath them.

Every business nominates one real **home currency** at creation --- the currency its own consolidated reports (Balance Sheet, Profit and Loss) are expressed in, and the currency assumed for any account, division, or location that hasn't nominated anything different for itself.

Setup then walks through the business's own real banking arrangement, in order:

1. **Does the business bank at one bank, or more than one?** Most businesses answer one; a business already banking at more than one real institution (common the moment more than one jurisdiction is involved) says so here.
2. **Nominate each real bank account** --- a real bank name, its own real routing detail (a BSB in Australia; the equivalent identifier elsewhere --- a sort code, routing number, or IBAN, depending on the business's own country), and its own real account number. One bank account is nominated for a single-bank business; as many as needed otherwise.
3. **Does the business trade in one currency, or more than one?** Nearly every business answers one --- its own home currency. A business genuinely near a national border, or one that otherwise takes real cash in another currency, nominates each further real currency it actually uses.
4. **A real bank-accounts-by-currencies grid** is then shown --- every nominated bank account down the side, every nominated currency across the top --- and a checkbox at each real intersection marks which combinations actually exist. A single-bank, single-currency business sees a 1×1 grid and ticks its one, obvious box; a business with two banks and two currencies sees a 2×2 grid and ticks only the real, genuine combinations it actually holds (rarely all four --- a business banking with Westpac in AUD and HSBC in USD, say, ticks two of the four possible cells, not all of them).

**The exact, same real bank-accounts-by-currencies nomination applies to each real partner's own drawing account**, for a business structured as a partnership --- each partner's own drawing account is set up the same way, bank(s) and currenc(y/ies) ticked the same way, since a partner can genuinely be paid out through more than one real bank account or in more than one real currency exactly as the business itself can.

The business type chosen is the business's chart of accounts, because the
owners' side of the balance sheet differs (a business created without a
type is a sole trader): a
**sole trader** has Owner's Capital and Owner's Drawings; a
**partnership** has Partners' Capital, Partners' Current Accounts and
Partners' Drawings; a **company** (Pty Ltd or incorporated) has Share
Capital, Reserves and Dividends. All of them have Retained Earnings and
the same assets, liabilities, income and expenses.

Sales Revenue, Cost of Goods Sold, Inventory and Write-offs are total
accounts: nothing is posted to them, they add up what is under them.
Under each there is a Miscellaneous account, for what belongs to no
item and no location, and then an account for every combination the
business can trade in, nested: each division, the locations in it,
each category, the items in it, and then whatever tells one of an item
apart from another --- a Size, a Package --- the hierarchies a product
shape names. A location or item that has no division or category is
under Miscellaneous at that level. So Sales Revenue › North › Main
Street › Rainwear › Umbrella › Large is the large umbrellas sold at
Main Street, and Sales Revenue › North adds up everything the North
division sold.

None of these accounts exists until something is posted to it --- a
sale, a purchase, a write-off, or a General Journal line --- and the
first posting creates it and the totals above it. Until then the Chart
of Accounts shows each one as **virtual**, in italics, so the whole
chart is visible from the start. In the General Journal every one of
them can be chosen, virtual or not, by its path (*Sales Revenue ›
Umbrella › Main Street › Rainwear › Large*); *Sales Revenue —
Miscellaneous* is the heading's own. The Trial Balance, Balance Sheet
and Profit and Loss name each such account by its whole combination
(*Umbrella at Main Street — Rainwear — Large*), one line each.

A location's storage is shown the same way, under **Storage** at the
end of the chart: each location, and under it every storage space the
business has defined --- any combination of values of its hierarchies,
such as Cold × Keg. The **Storage
Capacity** form on the Locations page sets a location's capacity in a
space, which creates that account; a capacity never set stays virtual.
Receiving a product whose values include a space's (a Cold Keg) takes
up that space.

![Creating a new business, with a real Chart of Accounts prototype selected for reuse.](manual-images/m_new_business.png)

## Business Setup --- divisions, locations, employees

**Business Setup** is the one, real, single place to set up and amend a business's whole, real structure at once --- the hierarchy of its locations (named by the business the first time it adds one --- "Division," "Region," "Branch," whatever it calls its own structure; a business with several location hierarchies picks which one the screen shows), each group's own real locations (with address, phone, and real weekly open hours), and each location's own real staff (with address, phone, wage/salary, and a real weekly schedule validated against that location's own open hours). This hierarchy can be as simple as "Retail" and "Wholesale", or nested, and it is a way of grouping: every report can break the figures down by it. It is not a level of the chart of accounts, where each account is simply a location and an item. A line of the business that should have a profit of its own at every location, closed to its own retained earnings (soft drinks, liquor), is a profit centre (below). The screen's own headings and field labels always follow whatever name the business actually chose, never a fixed word. There is no separate, dedicated screen for this hierarchy alone --- its setup lives here, directly alongside locations and staff, since the two are so closely related in everyday, real use. A location can also be tagged with a value of any further hierarchy of the locations the business has configured (a Region, a Store Format, and so on) --- Business Setup shows one further field per such hierarchy when adding or editing a location.

This whole tree works entirely by keyboard, the same real Insert/Delete pattern used for addresses and phone numbers elsewhere in this application: select a division, location, or employee, then press **Insert** to add something new within it --- a division selected adds a location; a location selected adds an employee. Press **Delete** to remove whatever's currently selected. There are no separate "Add" buttons scattered through the tree at all --- the hint at the bottom always states exactly what Insert and Delete will do for the current selection.

![Business Setup, showing every real division, location, and staff member together, in one, single tree.](manual-images/m_business_setup.png)

### Working at more than one location

A real employee can genuinely work a real, scheduled shift at more than one, real location --- someone splitting their week between two, real, nearby stores, for instance. Their own, primary weekly schedule (the location they're filed under in the tree) sits at the top of their own detail panel; **Additional locations**, right below it, lists every other real location they already have a real schedule at, each with its own, separate weekly grid, and a real "+ Add a location" link for a genuinely new one.

A real, single shift is capped at 12 hours, and a real, combined week --- added up across every real location together, not just one --- is capped at 48 hours; both are checked the moment a schedule is saved. The same, real person genuinely cannot be scheduled at two, real, different locations at an overlapping time on the same day either --- caught and rejected the same way. A real shift is no longer required to fall within a location's own open hours at all: real, ordinary work like cleaning or receiving a delivery routinely happens before the doors open or after they close.

![A second, real location's own weekly schedule (Harbourside Bottle Shop), alongside this employee's own primary one (Eastside Cellar Door).](manual-images/m_multi_location_schedule.png)

## Profit centres --- a line of the business with a profit of its own

A **profit centre** is a line of the business that has a profit of its own, at every location: soft drinks, or beer, wine and spirits; parts, or labour. The business adds its profit centres on **Business Structure**, under **Profit Centers** (a name once each); a business that has none never sees them.

A profit centre stands for a value of any hierarchy of items you make --- a Category (Soft Drinks), a Menu (Bar), a Product Line --- and every item with that value belongs to it. An item can also be named to a profit centre of its own, whatever its hierarchies say: the Labour service to a Labour profit centre, or a recipe to the Bar. A recipe (a Rum and Cola: rum and a mixer; or a ready-to-install pre-framed window) is an item made from its Bill of Materials, so its cost of goods sold is the cost of what went into it, whichever profit centres the rum, the cola or the glass were bought for. Leave the name blank to go back to the item's hierarchies.

**The chart of accounts is a location and an item.** Under Sales Revenue, Cost of Goods Sold and Inventory, each account is one item at one location (and its size, container, temperature, if your product shapes tell them apart): *Sales Revenue › Store › Coca Cola › 375ml › Aluminium Can › Cold*. Profit centres, categories and divisions are not levels of the chart --- they are built on top of it, in the reports. The **Profit & Loss by axis** report offers **Profit Center**, and every hierarchy, as an axis, so income against cost of goods sold can be compared at any level, in as many statements as you like.

**Gross Profit and Stock Turns** (under Reports) puts sales beside their cost at any of those levels: group by item, location, profit centre, or any hierarchy of items, locations or shapes (brand, size, container), and narrow it to one value of another (**Within**: only the Pier, only Soft Drinks). For each group it shows sales, cost of goods sold, gross profit (sales less cost) and margin (gross profit as a percentage of sales); write-offs apart; the stock at the start and the end of the period and on average (half the two); **stock turns** (cost of goods sold over the average stock: how many times the stock was sold through); **days of stock** (how many days the average stock lasts at that rate); and the **return on stock** (gross profit over the average stock: what each dollar tied up in stock earned). The period is the start of the financial year to today unless you give one. For example, over 100 days cola bought for $15.00 and sold for $28.00 at two locations, $6.00 of it still in stock at the Store: $9.00 cost, $9.00 gross profit, a 50.0% margin, $3.00 average stock, three stock turns, 33.3 days of stock and a return of 3.00 on the stock.

**Statement of Cash Flows** (under Reports) shows where the cash came from and went over a period (the financial year to date unless you give one). It starts from the net profit and adds how every balance sheet account moved: more stock or more owed by customers used cash, more owed to providers or depreciation charged kept it; that is cash from **operating activities**. Assets bought or sold are **investing activities**, and loans and the owners' money **financing activities**. The three come to the cash accounts' own change. Nothing is fixed: Equity and Loans are financing, the asset classes' accounts investing, the bank accounts and Cash and Bank cash, and the rest operating, unless an account (and what is under it) is given its own **Cash Flow**. For example, $5,000 borrowed, 100 cola bought for cash and 50 on account at $1.00, and 60 sold for cash at $2.00: net profit $60.00, $50.00 more owed to the bottler, $90.00 more stock, $20.00 from operating activities, $5,000 from financing, $5,020 more cash.

Because a profit centre is a way of reporting, naming an item to another profit centre posts nothing: its whole history --- what it sold and what that cost --- is reported under the new one from then on.

At the year end, **Close the books** sends each profit centre's net to its own retained earnings --- *Retained Earnings (Soft Drinks)*, opened beside Retained Earnings the first time it is needed --- and the rest to the account chosen; the close reports each profit centre's net income. For example, cola (10 bought at $1.00, 4 sold at $2.00) is Soft Drinks and lager (10 bought at $3.00, 2 sold at $5.00) is Liquor --- $4.00 each. Then lager is named to Soft Drinks and one more is sold: the year closes $10.00 to *Retained Earnings (Soft Drinks)*.

## Locations, in more detail

Locations are whatever places the business has --- shops, warehouses, offices. Each has a street address, phone numbers and a time zone, and nothing else is built in: whether a location is retail or a warehouse, which city or state it is in, urban or rural, is up to you, through hierarchies you define (or not). Stock moves between any two locations, and restocking goes in any direction --- warehouse to shop, shop to shop, or back --- unless you say otherwise.

**Location Rules** (Setup → Location Rules) are where you say otherwise, in your own hierarchies. A rule is for selling at the till, restocking or transferring, and names a hierarchy and its values: "transfers only within the same City", "restocking only from a Warehouse to a Retail outlet", "the till only at Retail". With no rule for something, any location can do it; with several, for each hierarchy they name one of them must hold. The screens offer only what the rules allow, and the ledger refuses the rest. A hierarchy can also be of **Anything**, so one City groups locations, customers and providers, and their addresses alike. The same screen binds an address's city, region, postal code or country line to a hierarchy: the line is then one of its values (offered as you type) and the address is grouped there.

**Storage capacity is a combination of the location and storage spaces you define yourself.** Nothing about storage is built in: a business that cares only about shelf height defines a hierarchy with High and Low; one that also cares where defines Inside and Outside, and its spaces are every combination (High Inside, Low Outside, and so on) --- any number of such factors. Cold storage is just a value you define, not a separate location. The **Storage Capacity** form on the Locations page sets how much room a location has in a space.

**Where an item is kept at a location is its place there, in your own hierarchies too.** A place is a value of each of the hierarchies you use for places, as many as suit you: an Aisle, a Bay and a Tier in a warehouse; a Zone and a Slot in a depot; a Room, a Cupboard and a Drawer in an office. On the **Inventory Listing** you type it in the Place column as each hierarchy and its value, `Aisle: North, Bay: 3, Tier: Top`, and it is shown back the same way. The **Stock Take** sheet and the picking lists for a restock or a customer's order then walk the places: by the first hierarchy, then the next, each in the order you gave its values --- so give the tiers Top, Middle, Bottom in that order, and bay 10 after bay 9, and that is how they are walked. An item with no place comes last.

**Item size within a storage section is a real, further constraint, not yet resolved to one specific design here** --- a shelf or fridge section built for 330ml cans or bottles has a fixed physical height a 750ml bottle simply cannot fit into, independent of how much numeric space is nominally left. Whether this is modeled as a size-class compatibility check alongside the existing count, or as capacity measured in a real physical unit each item consumes proportionally, is still an open design decision.

**Each location nominates the real set of currencies it actually trades in.** Nearly every location trades only in its business's own home currency; a location genuinely near a national border, or one that otherwise takes real cash in another currency, nominates that currency explicitly, alongside the home one. A Division is a real, pure reporting rollup over its own locations, never a location itself --- it has no currency of its own to nominate; its own currency exposure, when a report shows one, is simply the sum of whatever its real locations actually did.

![The Locations screen, listing every real, existing retail outlet and warehouse.](manual-images/m_locations.png)

## Items, categories, and product hierarchies for reporting

The **Items Catalog**, under Accounts Payable, is where real inventory items are created and organized (this used to be called "Parts" throughout the application — the term has changed everywhere, but the screen's own real behavior is unchanged). An item's own real, canonical details are kept separate from who actually supplies it --- the same, real item is routinely available from more than one real manufacturer or vendor, at different real prices and package sizes, and one real source can be marked preferred over the others. A new, real category can be created directly, inline, at the moment a new item needs one --- there is no need to visit a separate screen first.

![The Items Catalog, a new category's name being typed in, inline, in the tree.](manual-images/m_items_new_category.png)

Every business now gets its own, real, separate items catalog --- selecting Wine Retail Business shows only Wine Retail Business's own real items, never another business's. This mirrors the same fix already made for warehouse/retail locations: each business's own catalog lives under its own real "{Business Name} Items" home, rather than one, single, shared list every business used to see.

### A deeper hierarchy for real reporting: category, product, and item

Beyond a flat category, a real item can sit several real levels deep --- a broad category (**Beer**), a real product underneath it (**Amber**, the conceptual/brand thing a customer would actually ask for by name), and then the real, concrete, sellable item beneath that --- a specific combination of size, packaging, container material, and (for anything needing refrigeration) cold-versus-shelf storage. For example:

```
Items → Beer → Amber → Amber Ale 330ml Aluminum Can (Cold)
```

Each parenthesized detail in the item's own real name --- (Ale), (330ml), (Aluminum Can), (Cold) --- names one real, independent dimension the actual, sellable item is a genuine combination of. This is deliberately not yet a rigid, structured field for each dimension; today it's real, plain naming convention, readable by a person and consistent enough for reports (below) to group by. A later, more structured version of this same idea, where each dimension is a real, separate, independently-managed set of values, is real, planned, but not yet built --- see the Programmer's Manual for the design.

### Where an item is kept

An item's own values of the hierarchies your product shapes name --- say a Keeping hierarchy with Cold and Shelf --- say where it is kept. **Cash Sale**, **Cash Purchase**, **AR Sale** and **AP Purchase** show them in a "Storage" column next to each line as soon as the item is typed in, and stock of that item takes up that space wherever it is received.

![Two items, one kept Cold and one on the Shelf, in the business's own Keeping hierarchy, shown while typing a Cash Sale.](manual-images/storage_origin_verified.png)

### The Profit & Loss report walks this hierarchy automatically

Whatever real hierarchy exists under a category --- however many real levels deep --- the Profit & Loss report already reflects it correctly, with no separate setup step. Creating "Amber" under "Beer", and the real, sellable item under "Amber", automatically creates matching Sales Revenue and Cost of Goods Sold lines in the same real shape (Sales Revenue → Beer → Amber → the real item), the moment the first real sale posts --- so a category rolled up in the P&L always mirrors the real item structure it was built from, not a separately hand-maintained list a person has to keep in sync by hand. A Category, exactly like a Division, is a real, pure reporting rollup, never an operational unit of its own --- it nominates nothing itself; what a report shows for it is simply the sum of whatever its real items actually did.

### Buying and selling in a foreign currency are two separate, independent facts

A category or item being genuinely multi-currency on the *purchasing* side --- "Imported Beer," say, bought from an overseas brewery and invoiced in EUR --- says nothing about whether it's multi-currency on the *selling* side. The same imported beer might be sold to every domestic customer purely in the home currency, with the EUR fact confined entirely to the vendor relationship and its own real Cost of Goods Sold. Each real vendor source an item has already carries its own real currency (an item can genuinely be sourced from more than one vendor, in more than one currency, at once); a real, independently-set selling price, in a currency a location has actually nominated, is a separate, further fact --- never assumed from, or converted out of, the purchasing side's own currency.

## Goods & Services

Goods & Services (under Inventory) is the business's catalog of what it
sells, in one table: goods it keeps in stock and services it does not
(a call-out, an hour of labour), each with its unit, barcode and price.
**Grouped by** picks one of the business's own item hierarchies (see
"Making your reports insightful and more useful with Hierarchies"
below); the table shows each entry's group in it, and an entry saved
with a **Group** is put in that value, made the first time it is used,
so the catalog's groups are the ones reports roll up by. **Add or change
an entry** takes a name; saving a name already in the catalog changes
that entry, and any field left blank stays as it was. Goods or service
is chosen once, when the entry is added: a service is never received,
dispatched or counted. A barcode belongs to one entry only; **Find by
barcode** shows whose a scanned barcode is and its price.

![Goods & Services: a pipe sold by the metre and a plumber's call-out](manual-images/goods_services.png)

## Price Lists

Price Lists (under Inventory) keeps prices of the business's own beside
each item's retail price: a trade list, a wholesale list, a contract
with one customer. **New price list** makes one. **Price an item** puts
a price on a list for an item, from a quantity up if you give one
(quantity breaks: $2.00 each, $1.80 from 24) and between two days if you
give them (a January special); leaving the price blank takes it off the
list. **A customer's price list** puts a customer on a list. A customer
on a list pays the lowest of its prices that fit the quantity and the
day; when none fits, or the customer is on no list, the retail price.
The till prices a line left without a price the same way for the
customer named, and so does the customer ordering website.

## Purchase Order --- matching a vendor to what's actually being bought

Choosing which real item to order on a **Purchase Order** narrows the vendor list down to that item's own, real, known suppliers --- the ones already on record in the Parts Catalog --- with the preferred one selected automatically and its own known price filled in. Picking a different, real, known alternate instead follows that source's own price too. If a genuinely new supplier is needed --- one this item has never been bought from before --- "Show all vendors" opens the full list; nothing is ever silently blocked, known suppliers are simply the sensible default.

**A single Purchase Order assumes one, single currency for every line on it.** A vendor that itself operates across a currency border, supplying from warehouses on either side, is ordered from twice --- one real, separate order per currency --- never one order mixing them.

![Purchase Order, with "Amber Ale 330ml" selected --- the vendor list narrowed to its own two, real, known suppliers, the preferred one already chosen.](manual-images/m_po_supplier_matching.png)

## The Balance Sheet

Assets, Liabilities, and Equity each sit in their own, real, bordered box, with the two boxes on the right --- Liabilities above Equity --- always bottom-aligned against the single box on the left, so **Total Assets** and **Total Liabilities + Equity** land on the same, real, horizontal line whichever side happens to be taller. Every real total lands under the correct column too --- Debit for Assets, Credit for Liabilities and Equity --- exactly matching the individual lines above it, with a genuine deficit (an unusual, contra balance) correctly shown parenthesized on the opposite side rather than as a misleading, bare negative number.

Any real line with a small disclosure triangle next to it --- Accounts Receivable, Accounts Payable, and now Inventory --- expands to show its own, real detail underneath: every individual customer or vendor behind an AR/AP balance, or every real product behind the Inventory total, each with its own real dollar figure.

![The Balance Sheet, Assets/Liabilities/Equity each in their own box, Accounts Receivable and Inventory both expanded to show their own real detail underneath.](manual-images/m_balance_sheet.png)

## Taxes

Taxes (under Configuration) keeps the business's own taxes: GST, VAT, a
state's sales tax. Each has a name, a rate and the jurisdiction that
levies it. Adding one opens its own account for the tax owed, `GST
Payable` for GST. Saving a tax of the same name changes its rate;
**Remove** takes it off the list, and what was posted to its account
stays.

![Taxes: GST and Wine Equalisation Tax](manual-images/tax_rates.png)

A sales or purchase invoice can name a **Tax rate**. Each of its lines
with no tax of its own is then taxed at that rate, and when the invoice
is posted with the tax account left blank, the tax goes to that rate's
account.

**An item's own tax code.** Some things are taxed differently from the
rest: in Australia bread and milk are GST-free while drinks carry GST.
On Goods & Services, **An item's own tax code** gives an item its code.
From then on that item is taxed by it wherever it is sold or bought: on
an invoice, at the till, on a cash sale or purchase, and in the online
shop, whatever code the sale as a whole names. One invoice can then hold
lines under several codes: each code's tax goes to its own account and
each is reported under its own code on the tax return. For example, two
loaves at $5.00 (GST-free) and two cans at $3.00 sold at the till under
GST carry $0.60 of GST, and the return shows the $10.00 of bread as
GST-free sales.

An invoice sent as an e-invoice (UBL, Peppol) carries each line's tax
code and rate, and a subtotal for each code, so the customer's system
sees the GST-free lines apart from the taxed ones. An e-invoice received
from a provider is read the same way: each line is taxed by your tax
code of the same name, else at the rate it states.

Each tax is a **tax code**. Besides its rate, a code says how much of
its tax a purchase **claims** back (100% unless said: GST or VAT paid on
inputs is claimed back from the tax office; 0% for a sales tax, or input
tax that is blocked), whether it is a **reverse charge** (the buyer
charges the tax itself and claims it back, as for services bought from
abroad under VAT), and the **tax account** its tax goes to. A sale or
purchase given a code is taxed at it; tax that cannot be claimed becomes
part of what was bought.

**Start from a prototype** makes a country's or a province's codes the
business's own, with its return's boxes and the tax office to pay as a
provider: Australia's GST (the Business Activity Statement's G1, G2, G3,
G4, G10, G11, 1A and 1B), the United Kingdom's VAT (boxes 1 to 9), New
Zealand's GST, Canada's GST/HST, British Columbia's PST and California's
sales tax.

The **Returns** tab shows each jurisdiction, its authority and the date
it is settled through in this ledger (each ledger, Actual or a budget,
settles its own returns). **Show return** works out its return for a
period: each box's **formula** adds and takes away terms such as
`sales.tax` (the tax on sales), `purchases.claimable` (the tax claimed
on purchases), `purchases.gross:GST on capital purchases` (only that
code's purchases, tax included) or `[1A]` (an earlier box). **Settle
return** posts what each code owes for the period against the authority,
so the net is owed to (or refunded by) the tax office, and a later return
starts after it. A business can add its own boxes, or change a
prototype's, under **Add or change a return box**.

## Currencies

The home currency is the business's own: it is entered on New Business
and recorded with the business, before any bank account. A currency and
a bank account are separate things. A business may trade a currency it
holds in no account, and it may open as many bank accounts as it needs,
several in one currency if it likes.

Currencies (under Configuration) lists the home currency first, then
each foreign currency the business trades, with every bank account
holding it and its buy and sell rates against the home currency.
**Add currency** records a foreign currency; it opens no account.
**Open bank account** opens one, under Cash at Bank, in the currency
chosen: `Cash at Bank — Chase Operating (USD)`. Opening one in a
currency not traded yet adds that currency too. Rates are set on
Exchange Rates.

![Currencies: two US dollar accounts and one in the home currency](manual-images/currencies_setup.png)

A customer or provider may deal in a foreign currency: a US diner
buying from a Canadian business pays in US dollars. Choose them under
**A customer's or provider's currency**, pick their currency, and press
**Set currency**. Their invoices, receipts and payments are then in that
currency. The sale goes to `Sales Revenue (USD)` and its tax to
`Sales Tax Payable (USD)`, and their money goes into, or is paid from,
a bank account in that currency, so open one first. US dollars balance
on their own, and nothing is converted when the customer pays. Holding
the dollars is holding an item: what they gain or lose against the home
currency shows when they are sold (Exchange Rates, **Sell currency**). A contact's
currency cannot change once anything is posted to them.

![Currencies: a customer put in US dollars](manual-images/contact_currency.png)

Foreign money is restated in the home currency at the year end, and can
be at any month end too (FX Adjustment, under General Ledger). The rate
for a month end is kept under **A month end's rate**: the currency, the
day and its rate in the home currency, to four decimal places. Restating
as at that day uses it; a day without a rate of its own uses the sell
rate. **Rates kept for a day** lists them. Restating a later month end
posts only what changed since the last.

**Translation differences** says where the difference goes. *Profit* is
for the business's own foreign money, debtors and creditors: each month
end's change is an unrealised gain or loss in Unrealised FX Gain/Loss,
in the profit and loss, until the money is spent or sold. *Reserve*, the
default, is for a business run abroad: the change goes to the Foreign
Currency Translation Reserve in equity.

## Reporting across more than one currency

*Design stated here, ahead of the mechanism it describes --- see the Programmer's Manual for what's actually built today versus what this section specifies.*

The Trial Balance, the Profit and Loss statement, and the Balance Sheet each treat a business trading in more than one currency differently, on purpose:

**The Trial Balance never converts anything.** Each real currency present shows its own, real, unconverted debit and credit columns, and each currency's own columns must independently balance --- the report's whole purpose is to prove the books are genuinely correct, currency by currency, so folding in an assumed exchange rate would hide the one thing it exists to check.

**The Profit and Loss statement and the Balance Sheet offer a choice of three views**, since these reports exist to show a single, readable picture of the business, and a reader reasonably wants to see that picture in more than one way:

1. **Native, per-currency, plus a converted total.** Every real currency actually present gets its own column-pair, in its own real, unconverted amounts --- plus one further column-pair at the end, everything converted to the business's own home currency at the exchange rate in effect at the moment the report is generated, and summed.
2. **Converted, per-currency, plus a total.** The same one-column-pair-per-currency layout as above, but each currency's own column-pair is shown already converted into home-currency terms --- so a reader sees, directly, "what the USD activity was worth, in AUD" as its own column --- plus a total, the sum of those already-converted columns.
3. **One combined column-pair only.** No per-currency breakdown at all --- just the total, itself correctly computed by converting each currency's real activity to the home currency first and summing, never a currency-blind sum across raw, un-converted, incompatible numbers.

In every one of the three, the exchange rate used for conversion is the one in effect when the report is actually generated --- a live, assumed figure, stated as such, never written back into the ledger and never treated as a realized, historical fact the way an actual, completed currency conversion is.

## Vendors, Employees, and Customers are real, typed views of one, shared idea

*Design stated here, ahead of the mechanism it describes --- see the Programmer's Manual, `contact-types-and-translations.md`, for what's actually built and what still needs wiring up.*

Nothing labeled plainly "Contacts" is ever shown --- and that's deliberate, the same way a typed address or phone number (below) is never shown as a generic, undifferentiated entry either. Picking **Billing** for an address, or **Mobile** for a phone number, never first shows a plain, unlabeled "Address" or "Phone Number" concept --- the type comes first, always. A vendor, an employee, and a customer work the exact, same way: each is really the same, one, underlying kind of real, named party, seen through a real, specific lens. The same real person or company can genuinely be more than one at once --- a supplier who is also, separately, a paying customer; an employee who is also owed money as a genuine, further creditor --- without ever being forced to pick just one.

Creating "a new vendor" on the Vendors screen means, underneath: a real, named party is created, then tagged as a real **Vendor** --- never shown or asked about directly, the same way choosing "Billing" for an address never asks about the word "Address" first. The same real party, tagged as a real **Employee** too, would then genuinely appear on both real screens, its own real, shared name, address, and phone number never duplicated or re-entered.

**A real, open, genuinely unresolved question**: two real, different employees --- housemates, a couple --- can genuinely share one real home address, or one real home phone number. Today, each real employee's own address or phone number is its own, real, entirely independent record, even when the values happen to be identical --- there's no real way, yet, for two, separate people to genuinely share one, single record. Whether that's genuinely fine (most real-world systems already work this way) or whether a real, further sharing mechanism is actually needed is a real decision still to be made, not yet resolved.

## Contact, address and phone types

Contact Types (under Setup) holds the kinds of contact, contact person,
address and phone the business uses, on four tabs. The application
offers some (Customer, Provider, Employee and Manufacturer; Billing,
Delivery, Shipping and Registered Office; Mobile, Landline, Home, Fax
and Toll-Free); the business adds its own and **Retire**s those it does
not use. Nothing is removed: a contact, an address or a phone of a
retired type keeps it, and adding the type again brings it back. A new
contact type names the **header account** its contacts' own accounts go
under: Accounts Receivable for those who owe the business, Accounts
Payable for those it owes.

## Contacts --- a real, named person, under a real, direct role

Beyond a party's own address and phone number, a real, named person can be attached too --- under a real, direct role like Credit Manager, Sales Clerk, Dispatch, Store Man, or Emergency Contact. This isn't a fixed list: typing a genuinely new role that doesn't exist yet creates it on the spot, and it's immediately offered again everywhere else afterward. A contact person can be attached to a vendor, a customer, an employee, or any other real entity at all --- the same, real Insert/Delete pattern as addresses and phone numbers, with a name and, optionally, a phone number and email.

![A real "Credit Manager" contact attached to a real vendor, with name, phone, and email all shown together.](manual-images/m_contact_persons.png)

## Customers who register themselves --- the customer terminal

A shop can leave the **customer terminal** (`/customer-terminal`) open for customers: no one needs to be signed in. A customer fills in their name, email, a password and, if they like, their address and the type and last 4 digits of their card, and is told a staff member will check their card. Staff see each registration waiting on the **POS Terminal** screen, check the card, and approve or reject it.

A customer who has registered signs in on the same screen, under **Already registered? Sign in**, with their name and password. They are told where they stand: their account is active, still waiting for a staff member to verify their card, or was not accepted. A wrong name or password is refused without saying which was wrong.

## The online shop --- customers order for pickup or delivery

The **online shop** (`/shop?business=` and the business's name) lets customers order from anywhere, with no one signed in. An Administrator opens it at the foot of the shop page (**The online shop (staff)**, **Shop open**); until then it says the business does not take orders online. Orders are recorded as made by the Administrator who opened it.

Anyone can **search** the catalog: every word typed must be found in the item's name, barcode, unit or its values in your hierarchies (brand, size, container), so "cola 375" finds the 375ml cola and not the 2 litre. Results come by best match (names starting with the search first), by price either way, or by name, and can be limited to what is in stock. Each shows its unit, its price, how many are in stock across the business's locations or that it is out of stock (services show no stock). A customer who registered at the customer terminal and has been verified by staff enters their name and password at the top; from then on the search shows their own prices from their price list (see Price Lists), and the first time they sign in they become one of the business's customers, so staff can put them on a list.

**Your order** takes items and quantities (**Add** a row for each). **Pick up or delivery** chooses either a location to pick it up from or an address to deliver to and a way to ship it (**Ship by**). **Place the order** makes it a draft sales invoice from the online source (WEB- and the day), each line at the customer's price, marked with where it is picked up or delivered and how it ships.

**Tax.** Under **Tax and search engines (staff)** an Administrator chooses the shop's tax code (a tax rate of Tax Rates, or none) and whether its prices include it. Including tax, the prices shown are what the customer pays, with the price before tax beside them, and the tax is taken out of each line; not including it, the tax is added to each line. An item with its own tax code (see Taxes) is taxed by it instead, so GST-free goods carry none beside taxed ones; shipping is taxed by the shop's code. The order's invoice carries the shop's code and each line its own, so each line's tax goes on the tax return under its code when it is posted. For example, at 10% GST included, six cola at $2.00 and two chips at $4.00 with $10.00 standard post come to $30.00, $2.73 of it GST.

**Shipping methods.** Under **Shipping methods (staff)** an Administrator sets each way of delivering (standard post, courier): its price, as the shop's prices are (with or without tax), and the order value it becomes free over, if any; a blank price retires it. A delivered order must choose one; it adds a "Shipping:" line, nothing once the goods (with tax) reach its free-over value. With no methods set, delivery is free.

**Search engines.** The same staff section gives the shop a title (the business's name when blank), a description and keywords. The shop page carries them in its browser tab, as its description for search results and link previews (Open Graph), with its own address as the canonical one, and with structured data (schema.org JSON-LD) naming the store and its first 50 items as products with their price and whether they are in stock, so search engines can show them. Search engines that read pages without running them see only the page's frame. Staff see it among the draft sales invoices and pick and dispatch it on **Pick and Dispatch**, which posts it. **Show my orders** lists the customer's orders, each being prepared until it is dispatched, then sent.

## Paying employees --- wages, withholdings and on-costs

An employee is owed their pay, as a provider is owed an invoice. Their wage is a cost once, and it is either **direct** or **indirect**: the hours booked to a job (a time card) or clocked to a project are a direct cost of that job or project, owed to the employee when booked; when the employee is paid, only the rest of their gross goes to the wages account, as an indirect cost.

What is taken out of their pay and put on top of it is the business's own, set on **HR / Payroll → Pay Items** --- nothing about any country's tax is built in:

- A **withholding** is taken from what the employee is owed and owed instead to whoever collects it: income tax withheld for the tax office (the ATO, Inland Revenue), a levy, a union fee.
- A **pre-tax** item is salary sacrificed before tax (extra superannuation, a novated car lease): it is taken from the gross first, and the withholdings are worked out on what is left.
- An **on-cost** is paid by the business on top: superannuation or a pension contribution, payroll tax for the state revenue office. It is a cost in the same direct and indirect shares as the wage.

Each comes to a **rate** (a percentage of the gross) or follows a progressive **scale**: brackets of *From:Percent*, From in cents --- `0:0,1820000:16,4500000:30` taxes nothing to $18,200 a year, 16% of the next part to $45,000 and 30% above. A scale works on the pay over a year (the pay times the business's pay periods per year, its amount divided back) or on the year to date, so a payroll tax with an annual threshold comes out right over the year. Each is payable to a contact (the tax office as a provider, a super fund) or to an account, and applies to everyone or only to the employees in a value of one of the business's hierarchies. **Pay periods** says how many times a year the business pays: 12, 26, 52.

A business needn't start from nothing: **Start from a payroll prototype** brings a country's or a province's pay items, with their accounts and payees, as a starting point to change. There are prototypes for Australia (income tax with and without the tax-free threshold, the Medicare levy, the superannuation guarantee) and each state's and territory's payroll tax; for the United States (federal withholding by filing status, Social Security, Medicare, federal unemployment), California and Texas; and for Canada (federal tax, CPP, EI), Ontario, British Columbia and Alberta. A province brings its country's items too. Each prototype says where its figures come from and what it leaves out; tax rates change every year, so check them against the tax office's own tables. Where an item depends on the employee --- their filing status, whether they claim the tax-free threshold --- the prototype makes a hierarchy for it, and each employee is put in its value. **Save these pay items as a prototype** saves a business's own for any other business to start from.



A **Hierarchy** is an organisational reporting hierarchy the business defines for itself, separate from what a product is actually called. Hierarchies organise reporting in a completely flexible way: different views of your **locations** against your **item sales and cost of goods sold** (the Profit and Loss, Sales and Margin), and of your **locations** against your **item inventories** (Stock on Hand, Stock Movement). None is pre-seeded or special: a new business starts with no hierarchy at all, and the application knows no hierarchy by name. Each one is a hierarchy either of your **locations** (where something happened) or of your **items** (what was sold, bought or held), and you say which when you create it. **Business Setup** asks for a name the first time you organise your locations --- a region, a city, a line of business, however the business is structured --- and the screen's headings and labels follow the name you choose. Items are organised the same way, from the Items Catalog or **Create/Edit Hierarchy**. "Division" and "Category" are simply the names many businesses find natural for these two, and the examples in this manual use them. Any hierarchy, once created, can be renamed, removed, or joined by further, real ones of its own --- Storage temperature, glass size, a seasonal range, anything that's actually useful to see broken out on a report.

**The one rule that makes hierarchies genuinely useful: keep it out of the product's own name.** If a lager is sold both cold and at room temperature, and cold pours for more, the temptation is to create two separate products --- "Lager" and "Cold Lager." Don't. Keep one real product, "Lager," and add a real **Storage** hierarchy with values like "Cold" and "Ambient." The same goes for a wine bar pouring beer by the glass in two sizes --- one product, "Lager," with a real **Glass Size** hierarchy ("Small," "Large"), not two differently-named products that happen to be the same beer.

Why this matters, concretely: the moment temperature or size is baked into the product's own name, there is no longer any single report that can show "total Lager sold, broken down by temperature" or "total Lager sold, broken down by size" --- the sales are scattered across differently-named products with no shared thread connecting them. Keep the product name to the one, real thing being sold, and let a Hierarchy carry every fact that's genuinely a variant of it. Every one of these facts can carry its own, real, different price too --- a cold pour costs more than a warm one, a large glass costs more than a small one --- exactly as it should, without ever touching the product's own identity.

A hierarchy only needs to be set up where it's actually relevant --- Glass Size makes sense at a wine bar, not at a warehouse that never pours a single drink. Set up only the hierarchies a given location genuinely needs, and every report that groups by that hierarchy will only ever show it where it was actually recorded.

### A suggestion: organise your reports with one hierarchy of each kind

The Profit and Loss screen has an **Outer** and an **Inner hierarchy**; Sales and Margin and Stock on Hand have a row and a column. One side answers *where* the money was made --- Location, or any hierarchy of your locations --- and the other answers *what* made it --- Item, or any hierarchy of your items. Choosing one hierarchy of each kind gives the most useful report for the least setup:

- **Organise your locations by who is answerable for them.** If a manager runs the shops and another runs the wholesale side, a location hierarchy with the values Retail and Wholesale (call it Division, Line of Business, or whatever you say in the office) gives each manager a profit figure of their own. Year End Close keeps each value's net income separate, and the Trial Balance, Balance Sheet and Profit and Loss can each be filtered to one value. Values can nest: a Region hierarchy under which several Divisions sit, if the business is big enough to need it.
- **Organise your items by how you buy and price them.** Wine, Beer and Spirits (call it Category, Range, Department) usually follow the suppliers and the margins, so the Inner hierarchy shows which kind of goods each division really earns on. Again, values can nest: Red and White under Wine.
- **Put the location hierarchy outside and the item hierarchy inside.** Each division's row opens onto its sales and cost of goods sold by category; swap them to see each category's row open onto the divisions that sell it. The same two hierarchies show Stock on Hand: what each division holds, by category, and what it is worth.
- **Add a further hierarchy only for a question you actually ask.** Bottle Size or Storage are worth having when you price by them; a hierarchy that only repeats your Chart of Accounts, or one that every item has the same value of, adds a choice and no insight.

When Lars and Mette open their wine bar, for instance, a new value Wine Bar in their location hierarchy, alongside Retail, is all it takes for the bar's own profit to appear next to the shop's, with each broken down by the same item hierarchy.

### Values within values, and each location in one place

A value of a hierarchy can hold other values, locations, or both, to any depth. A Division hierarchy might have the value **South Australia** holding the value **Adelaide Metro** and the location **Mount Barker** side by side, with **Adelaide Metro** holding the city shops. A location is always in exactly one place in a hierarchy: moving it takes it out of where it was. A value can be moved too, with everything it holds, but never into itself or into a value it holds.

**Business Setup** shows the location hierarchy as this tree. Select a value and press **Insert** to add a location within it, or use **+ Value within** to add a value within it; **Move…** puts the selected location or value somewhere else in the tree. The Profit and Loss adds each value up from everything it holds, so South Australia's profit includes Adelaide Metro's.

### Starting from a hierarchy prototype

A hierarchy's tree of values can be saved as a **prototype**, for this or any other business to start from, the way a new business starts from a Chart of Accounts prototype. Under **Setup → Hierarchies**, select the hierarchy and choose **Save as prototype**, giving the prototype a name (say "Australian Retail Divisions"). Only the values are saved, nested as they are; the business's own locations and items stay with it.

Another business then chooses that prototype when it adds a hierarchy --- in **Setup → Hierarchies**, in Business Setup, or in Business Structure, where **+ New Hierarchy** offers the prototypes of the right kind --- and gets the same tree of values, ready for its own locations or items.

**Setting this up**: under **Setup → Hierarchies & Products**, add a real hierarchy (e.g. "Storage") and its real values (e.g. "Cold," "Ambient"), then define a real Product shape --- the ordered list of dimensions (Location, Item, Storage, and so on) a specific combination will follow.

Each hierarchy a product shape names also nests the Sales Revenue, Cost of Goods Sold, Inventory and Write-offs accounts (see the Chart of Accounts above). A real, honest note on where this stands today: the setup screen above is real and working --- a business can define its own Hierarchies and Product shapes through it right now. Recording a real sale *against* one of these combinations works too, but only through **a real, registered barcode** --- when a real product barcode is registered against a specific combination (a cold beer's own, distinct barcode, different from a warm one's), scanning it at the register automatically finds the correct, exact combination and its own, real price, with nothing to pick manually. There is not yet a screen for choosing a combination by hand, or for tagging stock received without scanning --- that's real, planned, future work.

\clearpage
