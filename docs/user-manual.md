```{=latex}
\begin{titlepage}
\centering
\vspace*{2cm}
{\Huge\bfseries Better~Brighter~Multi-Ledger\par}
\vspace{0.5cm}
{\Large User Reference and Configuration Manual\par}
\vspace{0.3cm}
{\large Version 0.0.0\par}
\vspace{2cm}
{\normalsize
Chapter 0 --- How It Started\par
Chapter 1 --- Introduction\par
Chapter 2 --- Configuration\par
}
\vspace{3cm}
{\small\itshape
This is the English edition of this manual. Also planned, not yet\\
available: German, French, Danish, and Italian editions --- the same,\\
real application every one of them documents already, genuinely\\
supports all five languages live, today.\\
\par}
\vspace{1cm}
{\footnotesize\itshape
Every screenshot in this manual was captured directly from the running\\
application --- the real Wine Retail Business example business, with\\
real, live simulation data --- not invented or mocked up.\par}
\end{titlepage}

\pagenumbering{roman}
\setcounter{page}{1}
\tableofcontents
\clearpage
\listoffigures
\clearpage
\pagenumbering{arabic}
\setcounter{page}{1}
```

# Chapter 0 --- How It Started

Wine Retail Business didn't start as a company at all. It started as one shop.

Eight years ago, a couple — we'll call them Lars and Mette, though their real names don't matter — left Denmark and England behind and moved to Switzerland, to Brig, a small town in the canton of Valais where the Rhône valley narrows toward the Simplon Pass. It's a genuinely, officially bilingual town, French and German both, and a short train ride from the Italian-speaking valleys on the far side of the pass — the kind of place where a shop's own till receipt might reasonably need to speak three languages before lunch. Lars had spent a decade working for a wine importer back in Denmark and knew the trade; Mette, English, had a background in retail management and ran the shop floor. Between them they knew wine and they knew customers. What neither of them had much appetite for was the paperwork — and Valais, it turned out, had no shortage of that either: Swiss bookkeeping conventions to learn, a real, genuine multilingual environment to trade in from day one, and a supplier list that, almost immediately, spanned three of the country's four national languages.

For the first couple of years, that was fine. One shop, a modest supplier list, an accountant who visited quarterly, and a shoebox — figuratively, then literally, an actual folder — of delivery notes, invoices, and bank statements that Mette reconciled by hand on Sunday evenings, some in French, some in German, one memorable batch entirely in Italian from a small producer near Locarno. It was tedious, but it was manageable.

It stopped being manageable somewhere around year three. The shop was doing well — well enough that Lars started buying from more suppliers, in bigger and more varied orders, to keep up with what customers were asking for. More suppliers meant more delivery notes to check against what actually arrived. More delivery notes meant more invoices to check against the delivery notes. More invoices meant more statements to check against the invoices, every one of them a chance for a supplier's admin error, a shop's own recording error, or a genuine short delivery to slip through unnoticed if nobody checked. Most of this correspondence was already electronic by then — PDF invoices, emailed statements — which helped less than you'd think, since electronic paperwork still has to be read, checked, and reconciled by an actual person, and there was simply more of it than one person's Sunday evenings could absorb, in any of the three languages it might arrive in.

Mette got sick of it. Not sick of the business — the business was working — sick specifically of being the one who had to catch every mismatch between what a supplier said they'd delivered, what a supplier said they'd invoiced, and what a supplier said the shop owed, using nothing more than a folder and a calculator, and increasingly, a mental translation exercise on top of it. She said so, more than once, and it became the thing that finally pushed the two of them to take bookkeeping seriously as its own real job, not something squeezed in around closing time.

That's the moment this kind of software earns its place in the story — not as a nice-to-have, but as the direct answer to a real person's real complaint. A **Purchase Order** recorded what was actually ordered. A **Stock Receipt** recorded what actually arrived, matched line by line against that order. An **AP Purchase**, or more often the invoice itself, recorded what the supplier said was owed — and if a delivery, a receipt, and an invoice ever disagreed with each other, that disagreement was visible immediately, in the system, instead of discovered three weeks later staring at a folder — in whichever of the three languages that folder happened to be written in.

The business kept growing. A second shop opened in nearby Visp two years later, run day-to-day by their first real employee, with Mette overseeing both from what had become, by then, a genuine back office. Two years after that, they expanded again — this time south, through the Simplon, to a shop in the Italian-speaking valley on the other side, far enough away that "popping in to check the till" stopped being realistic and a real, computerised system stopped being optional. Somewhere around this point, on their accountant's advice, they incorporated: what had been a sole trader's shop became a real, limited company, with its own real Chart of Accounts, its own real fiscal year, and its own real obligations to file accounts properly — in a canton where "properly" genuinely means being ready to produce them in more than one official language — rather than reconstruct them from memory and a folder each year.

That company is Wine Retail Business as it exists in this application today — three real retail outlets and a warehouse, spanning a German-speaking outlet, a French-speaking one, and an Italian-speaking one within a single canton's own real, genuine linguistic reach; real vendors (some local, some importing from France, Germany, and Italy); real customers; and real books that close cleanly at year end, regardless of which of Valais's own languages a given day's paperwork arrived in.

Lars and Mette still have expansion plans. A wine bar — pouring glasses, not just selling bottles, with a cocktail list besides — is the nearest one, tucked away for "next year, maybe." Further out, and admittedly more of a dream than a plan right now, is the idea of growing their own grapes on the steep, terraced slopes above the valley and eventually producing a wine of their own, rather than only importing and reselling other people's; Lars has mentioned, more than once and usually after a glass of something good, that a small microbrewery wouldn't be a bad idea either. None of that exists yet. But everything this application is built to do — real entities that can be reparented and regrouped as a business's real shape changes, real product categories that can grow a manufacturing arm without redesigning the database, real divisions that can separate a wine bar's or a winery's own profit-and-loss from the retail business it grew out of, and a real, genuine ability to let three, real, different languages coexist honestly rather than forcing one, single, "official" version of every word — is there specifically so that when Lars and Mette are ready, the software won't be the thing standing in their way.

## This application's approach to a true multilingual application

There's a real, honest wrinkle in the story above worth pausing on, because it shapes how this whole application is built underneath, not just how its menus look. Valais itself made this impossible to ignore from day one — a canton where French and German are both, genuinely, officially the law of the land, with Italian a short train ride away, is not a place where "just pick one language" was ever a real option.

When Mette first sat down with a supplier's invoice and this software's own vocabulary, she found herself asking a question that seemed, at first, almost too simple to matter: is the business she buys wine from a "vendor," or a "supplier"? Her accountant used one word. The software's own English labels, at the time, used the other. Neither was wrong — they meant the exact, same real thing — but the mismatch nagged at her every time she opened the Purchasing screen.

It would be easy to treat that as a translation problem — the same kind of problem as English "Customers" needing a German word and a French word. But it isn't, quite. "Vendor" and "Supplier" are both already English. The real difference between them isn't language at all; it's *which real business, in which real context, is looking at the word*. A wine importer selling cases to Wine Retail Business might, in one document, be called a vendor; in another, a supplier; in a third — if Wine Retail Business were ever the one selling wholesale to a restaurant, rather than buying — the exact, same kind of relationship, looked at from the other side, might reasonably be called a customer's own account instead. Manufacturing, wholesale, and retail businesses, it turns out, don't all draw these lines in the exact, same place, and a business-to-business relationship carries a genuinely different shape of meaning than a business-to-consumer one, even when the underlying software concept — "an entity we transact with" — is the same.

So this software's own real answer, worked out carefully rather than assumed, is this: a *word* — "Vendor," "Supplier," "Kunden" — is never, itself, the real, underlying thing. It's one, real, named path to a *concept* — a genuine, structural piece of the business (Accounts Payable, say) that the word is only ever pointing at. The same, real concept can have more than one, real, valid English name, the same way it can have a German name and a French name; which one a given business, or even a given user, sees is a genuine, real choice, not a fixed, single truth baked into the software.

This is still, honestly, a real work in progress. Getting this exactly right — capturing not just "Vendor means Supplier" but *when* it does, and when a business-to-business context actually calls for a genuinely different concept rather than just a different word for the same one — is real, careful, ongoing work, not a box that's been ticked. But the underlying architecture is already built to make that work possible: nothing in this application ever *requires* a single, fixed English word to mean one, single, forever thing.

## Overview: what the real glossary review actually found

Reviewing "Vendor/Supplier" carefully, as promised above, meant reviewing the whole glossary carefully alongside it — every language's own, not just English's — rather than fixing one, isolated case and assuming the rest were fine.

The real, direct finding: this app's own English glossary already, honestly documents six real pairs where two different English words mean the exact, same real thing:

| English term | Also called | The real, underlying concept |
|---|---|---|
| Accounts Payable | Creditors | What this business owes |
| Accounts Receivable | Debtors | What's owed to this business |
| Income Statement | Profit and Loss | The report of income against expense |
| POS Terminal | Cash Register | Where a real, in-person sale is rung up |
| Product | Part | A real, sellable or purchasable item |
| Supplier | Vendor | An entity this business buys from |

: The ambiguity of English words

Worth a real, direct aside here too: "Part" and "Product" aren't the only, real, nearby words a business might reach for. A manufacturer talks about a **raw product** (bought in, not yet changed) becoming a **finished product** (through **assembly**, or some other real, direct transformation) before it's ever sold; a retailer more often just says **sales product**, or plainer still, **sales merchandise** — stock bought specifically to be sold on, not transformed at all. None of these are separate, real concepts in this application's own, underlying structure — a real product category, and a real Chart of Accounts prototype, already accommodate every one of these real, different business shapes without needing a separate word baked in for each — but a glossary that only ever said "Part = Product" would leave a genuinely manufacturing-minded reader wondering where their own, familiar vocabulary fits.

Checking German, French, Danish, and Italian directly, one at a time, against this same list: none of the other four languages carry this same, real problem. Each already has one, single, standard word for each of these concepts — German's own "Lieferant," French's own "Fournisseur," Danish's own "Leverandør," Italian's own "Fornitore," with no real, competing second term the way English genuinely has "Vendor" *and* "Supplier." The real synonym problem, it turns out, is specifically an English one — a useful, honest thing to know, since it means the real work ahead is narrower than "review every language equally," and can focus where the real ambiguity actually lives.

"Income Statement" versus "Profit and Loss" is no longer just a glossary entry, either — it's a real, working example already, today: a business can genuinely choose to see "Income Statement" everywhere the software would otherwise say "Profit and Loss," in its own real menu and on the report itself, from one, single, real setting. "Vendor" versus "Supplier" doesn't have that same, real, live choice built yet — the glossary documents the concept is shared, but the application doesn't yet let a business actually pick which real word it prefers, the way it now can for the P&L. That gap is the real, next, concrete piece of work.

*(Continued in later sections: how the first vendor, the first product, and the first sale actually get entered — see `docs/glossary.md` for any term used here you don't recognize.)*

\clearpage

# Chapter 1 --- Introduction

## Purpose

This User Manual, together with the Programmer's Manual, documents this application in two complementary halves. The Programmer's Manual, with every real finding referenced directly to its function in the code, serves as the one true source of information as far as implementation and unit testing is concerned. This User Manual serves as the design of the system in regards to the user interface and functionality, displayed by end-to-end (e2e) testing and the Tutorial — following data from the setting up of a demonstration business through to the end of a financial year. Together, these two manuals should be clear enough to serve as the prompts to an LLM similar to Claude, able to recreate the functional application.

## What this application is

Better Brighter Multi-Ledger is a double-entry accounting and retail operations application, built around one, simple, central idea: everything in it --- every account, every business, every division, every location, every product, every employee, even every menu label --- is genuinely the same kind of thing underneath: an *entity*, sitting in one, single, shared tree. There is no separate "customers table" or "products table" living apart from everything else --- a customer, a product, and a bank account are all real rows in the same, one, underlying structure, each simply positioned differently within it.

This manual walks through the application as it actually exists today, using the bundled example business --- Wine Retail Business, a small, multi-location wine and spirits retailer --- to show every real screen with real, live data on it.

## Logging in

Every real session starts with a real, direct login --- a real username and password, checked against the application's own, real, established login screen.

![The Login screen, showing the same, real, established panel-frame title every other screen in the application uses.](manual-images/m_login.png)

## Businesses, ledgers, and language

After logging in, before you reach any real screen, you choose three things: which real **business** you're working in (a company or entity you're keeping books for), which real **ledger** within it --- "Actual" is always the real books; anything else, such as a Budget ledger, is a completely separate, isolated scenario that never affects the real one --- and which **language** the interface displays its labels in.

![The business/ledger/language choice screen, immediately after logging in.](manual-images/m_choose_business.png)

A new installation has no business yet. The same screen then says so, and offers the administrator **New Business**; once it is created, the screen offers it to choose.

## The main screen, once you're in

Once a business, ledger, and language are chosen, you land on the main screen. The top bar shows every real, major section of the application --- General Ledger, Accounts Receivable, Accounts Payable, Cash, and more --- with a real, contextual sidebar on the left showing every screen within whichever section is currently selected.

![The main screen, General Ledger section selected, showing its full, real sidebar.](manual-images/m_home.png)

## How the menu is organized

The top-level sections are organized around real, everyday workflows rather than abstract categories: **Accounts Receivable (Debtors / Sales)** holds everything related to selling and being paid; **Accounts Payable (Creditors / Purchasing)** holds everything related to buying and paying; **Cash** holds the immediate-payment Cash Purchase/Cash Sale screens and the POS register; **General Ledger** holds the core accounting reports and the year-end close; and **Configuration** --- covered in full in Chapter 2 --- holds everything an administrator uses to set the business up in the first place.

A screen marked with a caution sign (⚠️) and shown in italics on a yellow background in the sidebar (such as Reconciliation or FX Adjustment) is not implemented (yet): a real, acknowledged gap --- a planned screen that doesn't exist yet --- shown honestly rather than hidden, so it's clear what's genuinely available today versus what's still ahead.

## How a purchase or sale moves stock and money together

Whichever screen you use --- a Purchase/Sales Order fulfilled later, a plain on-account Purchase or Sale, or the immediate Cash Purchase/Cash Sale screens --- the pattern underneath is always the same: receiving or dispatching the real, physical stock and recording the real money owed happen together, in one step, never as two separate actions that could leave one done and not the other.

![The complete shape of buying and selling in this application, from a Purchase/Sales Order through to the General Journal, including the Cash shortcut.](diagrams/cash-and-order-workflow.svg)

A **Purchase Order** or **Sales Order** is a plan only --- placing one doesn't move any stock or money yet. It's the **Stock Receipt**/**Stock Dispatch** step, when the goods actually arrive or go out, that does both at once: the real stock quantity changes, and the business now owes --- or is owed --- real money. That open balance is settled later with an **AP Payment** (a remittance advice to a provider) or an **AR Receipt** (a receipt from a customer).

A plain, on-account **Purchase** or **Sale** --- made without a Purchase/Sales Order behind it --- works the same way: any real item on the line is received or dispatched from stock automatically, right alongside the invoice.

**Cash Purchase** and **Cash Sale** are the same thing again, just immediate: each posts a real invoice to the business's own "Cash" provider or "Cash" customer, moves the stock, and pays the invoice off in full, all in the same instant --- so even here, the amount owed is briefly real, it just never has a chance to sit open. Every one of these roads ends up in the same General Journal.

## Navigating with the keyboard

The top bar and sidebar both, genuinely, respond to the keyboard, not just the mouse. With a real, top-bar section already focused, the Left/Right arrow keys move between sections, the same, real order they're shown in --- General Ledger, Accounts Receivable, and onward. With a real, sidebar link already focused, Up/Down does the same within that section's own, current list of links.

Pressing **Esc** while working in the main panel returns focus straight to the sidebar's own, currently-active link --- a quick way back to the menu without reaching for the mouse. If the panel has a real, genuine, unsaved edit pending, Esc asks first, rather than silently discarding it: confirm to discard and return to the menu, or cancel to keep working. This is still being extended, screen by screen, across the application; the Structured Editor (Configuration) is the first, real, working example of it today.

\clearpage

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
# Chapter 3 --- Tutorial: Building a Real Wine Retail Business, Start to Finish

This chapter walks through one, single, real, worked exercise --- setting a brand-new wine retail business up entirely through this application's own real interface, from the very first login through its first real posted transactions, checking the real, live figures at each step along the way. Every numbered step below is exercised, end to end, by this project's own automated Tutorial test (`make test-e2e-tutorial-browser`, driven by `shared-fixtures/tutorial-steps.csv`) --- the same, real, data-driven test-runner described in the Programmer's Manual, never a separate, hand-maintained script. Every screenshot below is real and current, captured directly from a live, passing run of this exact tutorial. A step whose own screenshot is not shown is marked plainly: most run through the real UI the same as every other step, simply with no screenshot yet configured for them; exactly one (creating a new ledger at rollover) has no UI screen at all, by design --- the only place a new ledger is ever created is inline, as part of the Rollover screen's own flow, so that one step runs at the API layer directly.

This tutorial's own business trades in a home currency (AUD) but, at creation, also nominates a further currency (NZD) it is willing to accept --- a real, further note on multi-currency follows at the end of this chapter. It also, deliberately, starts from as little real structure as a business can have --- one location, one item, no divisions, no categories --- trades like that for real, for the last two months of its very first financial year, then genuinely closes its books and rolls over into a new one, before growing into a proper multi-location wine retailer, through the real **Business Structure** screen, rather than arriving already fully built.

## Logging in and choosing a business

Every session starts by logging in, then choosing which real business to work within --- the same account can genuinely work across more than one, real, separate business, each with its own, entirely independent books. A new installation has no business, so the tutorial starts by creating one: there is nothing to choose until it exists.

![The login screen.](manual-images-tutorial/login_landing.png)

## Creating the new business

**New Business**, under Configuration, is where this tutorial's own business, **Tutorial Wine Retail Business**, is created in one step: its name, the financial year (`2026-27`), its legal structure (`Sole Trader`), which Chart of Accounts prototype most closely matches its own real country or jurisdiction (`English / generic`, kept at the default throughout this tutorial, since switching it would rename every account used below), its own real home currency (`AUD`), and, optionally, any further currency it is also willing to accept cash in --- this tutorial's own business nominates `NZD` here, a real, further detail returned to at the end of this chapter.

Creating it produces both a real Actual ledger and a real Budget ledger for the financial year, immediately ready to post to, and moves directly into the same screen's own, real, post-creation banking wizard --- nominating the business's one real bank account (**Westpac Business Cheque**, BSB `032-001`, account `123456`), then building the real **Cash at Bank** structure for the one bank/currency combination this tutorial actually banks in (`AUD`).

![The business created, its banking wizard reached on the same screen.](manual-images-tutorial/new_business_created.png)

![The bank account nominated.](manual-images-tutorial/bank_account_nominated.png)

![The real Cash at Bank account structure, built for AUD.](manual-images-tutorial/bank_currency_structure_built.png)

## Switching into the new business

The session then moves into the new business --- every further step in this tutorial operates within it.

![The session switched into Tutorial Wine Retail Business.](manual-images-tutorial/session_switched.png)

## Posting the owner's initial cash deposit

Before any real trading, the owner's own real capital contribution --- $5,000.00 --- is posted directly through the **General Journal**, the same, real journal every other manual transaction in this application posts through. A real, live browser session stages each line of a balanced entry separately, then posts the whole, balanced entry in one, final, separate step --- never one, combined, artificial call: a debit to **Cash and Bank**, a credit to **Owner's Capital**, each staged in turn, then posted together under the reference `JE-OWNER-CAPITAL`. A real business needs cash on hand before it can buy anything, so this now genuinely comes first --- ahead of any location, any employee, any item.

![The first line staged — Cash and Bank debited $5,000.00.](manual-images-tutorial/journal_line_1_staged.png)

![The second line staged — Owner's Capital credited $5,000.00.](manual-images-tutorial/journal_line_2_staged.png)

![The balanced entry posted.](manual-images-tutorial/journal_entry_posted.png)

## Opening with one location and one item

A business starts with one location selling one item --- not a fully-built org chart. **Locations** creates **Main Street Cellar**, a retail outlet in Adelaide. It has no division at all yet --- the division field is simply left blank --- since this business genuinely has no further structure to put it in.

![The retail outlet, Main Street Cellar, created, no division yet.](manual-images-tutorial/retail_created.png)

The **Items Catalog** then creates the simplest possible item: a block of **Ice**, with genuinely no category at all --- not even a "General" catch-all. The system itself must be able to operate with zero hierarchy (no categories, divisions, or profit centers), and this is the real, live proof: the "+ Item (unassigned)" action adds Ice directly under the Items root, no category ever created or selected.

![Ice created, with no category at all.](manual-images-tutorial/item_ice_created.png)

The owner runs this single-item Ice stall for real, for the last two months of this first financial year, before building anything further. **Cash Purchase** brings in 1,000 bags of Ice at $1.00 each ($1,000.00 total), paid cash on the spot --- booked straight to Ice's own real Inventory account, an asset, since Ice has never been given a registered unit cost (that comes later, for Amber Ale and Highland Single Malt) and so earns no automatic Cost of Goods Sold leg here. **Cash Sale** then sells all 1,000 bags straight back out at $2.00 each ($2,000.00 total), recognized as pure Sales revenue --- the first real revenue this business has ever recorded, before it has grown into anything more than a single location and a single item.

![The Ice stock purchased for cash, 1,000 bags at $1.00 each.](manual-images-tutorial/cash_purchase_ice_done.png)

![The Ice sold for cash, 1,000 bags at $2.00 each.](manual-images-tutorial/cash_sale_ice_done.png)

There is one further real cost for these same two months, posted the same way the owner's own capital was: $100.00 of rent, through the **General Journal** --- a debit to **Rent**, a credit to **Cash and Bank**, staged in turn and posted together under the reference `JE-ICE-RENT`. This is the stall's first real expense that isn't simply the cost of what it sold.

![The rent expense staged and posted.](manual-images-tutorial/rent_expense_posted.png)

## Closing the books on the Ice business's own first year

Before growing any further, the owner stops and genuinely closes the books on these first two months of trading --- the real year/period rollover procedure, exercised here, right after the business's own first real stretch of trading, not held off until the very end of this chapter.

First, the real, live Trial Balance and Profit and Loss for the still-open `Actual` ledger are checked --- a real, structural confirmation (balanced), and a real, recorded net income figure, kept so that the same checks just after Close Books below can prove closing the books never changes the P&L already reported for this same, real period.

While the figures are already open, the **Profit and Loss** screen --- Reports → Profit and Loss --- shows the same, real Profit and Loss grouped two ways at once: an **Outer grouping** and an **Inner grouping**, each independently set to Item, Category, Location, or any further hierarchy the business has configured, or left **Consolidated** to fold that side into a single row. With nothing configured yet beyond the Ice stall itself --- no Category, no Division, nothing --- grouping by **Item** still resolves every real account to its own row: Ice's own, genuinely positive $2,000.00, and Rent's own real $(100.00), summing to exactly the $1,900.00 net income already recorded above. Item itself only becomes a real choice for Outer once Inner is set to something on the opposite side of the "Hierarchy redundancy guard" described in the Programmer's Manual --- here, simply switching Inner to **Consolidated** first.

![Grouped by Item against Consolidated --- Ice and Rent, each its own real row, summing to the Ice business's own recorded net income.](manual-images-tutorial/pl_by_item_single_row.png)

**Close Books** then closes `Actual`'s own Income and Expense accounts --- Sales and this one Rent expense --- into **Retained Earnings**, as of `2027-06-30`, the end of this business's first real financial year. Ice's own $1,000.00 purchase cost stays exactly where it was booked, in its Inventory account on the Balance Sheet, unexpensed --- Close Books never touches a real asset account.

![The Ice business's own books, closed as of 2027-06-30.](manual-images-tutorial/ice_phase_books_closed.png)

The owner's real review follows immediately --- all three of the business's own real reports, checked and captured fresh right after closing, not merely checked at the API layer: the Trial Balance, still genuinely balanced; the Profit and Loss for these same two months, its net income figure exactly unchanged from what was recorded just before closing --- a real $2,000.00 in Ice sales, less $100.00 of rent, for a real $1,900.00 net income, the whole of this business's own first year (Ice's $1,000.00 purchase cost sits unexpensed in Inventory, so it never reaches this report at all); and the Balance Sheet it underlies, its own real Assets and Liabilities-plus-Equity genuinely equal.

![The Trial Balance, still balanced, right after closing.](manual-images-tutorial/ice_trial_balance_after_close.png)

![The Profit and Loss for the Ice business's own first year, net income unchanged by closing.](manual-images-tutorial/ice_profit_and_loss_after_close.png)

![The Balance Sheet, genuinely balanced, right after closing.](manual-images-tutorial/ice_balance_sheet_after_close.png)

A new ledger, `Actual 2027-28`, is then created structurally, before any posting into it, and **Rollover To New Period** posts the real, final, balanced opening entry into it --- the new period never references or posts against the old one. The new ledger's own opening Trial Balance is checked balanced, and its own Profit and Loss checked genuinely zero: Income and Expense are never carried forward across a rollover, only the real, "used" Balance Sheet accounts are. This old ledger's own trial balance total is recorded one final time here too, so that the very last check in this chapter can prove nothing that follows ever touches it again.

![The rollover to Actual 2027-28 complete.](manual-images-tutorial/rollover_to_new_period_done.png)

## A further capital investment, to build out the full wine retailer

The session now switches back into Tutorial Wine Retail Business a second time --- the exact, same real screen as before, re-submitted. This is not a no-op: the real session now genuinely points at `Actual 2027-28`, the newly rolled-over ledger, which every ordinary trading screen from here on (Cash Purchase, Cash Sale, POS Sale, Transfer, Purchase Order) reads directly from the real, live session.

![The session switched a second time, now onto Actual 2027-28.](manual-images-tutorial/session_switched_to_new_ledger.png)

With a single Ice stall's first year closed out, the owner puts in a further, real $20,000.00 of capital --- the same, real General Journal mechanism as before, a debit to **Cash and Bank**, a credit to **Owner's Capital**, staged and posted together under the reference `JE-OWNER-CAPITAL-2` --- this time into `Actual 2027-28`, not `Actual`. This is the real money that funds everything below: a second location, a full wine catalog, and real stock on hand at more than one site.

![The further capital investment staged and posted, into Actual 2027-28.](manual-images-tutorial/second_capital_investment_posted.png)

## Growing the business, through Business Structure

Everything from here on is genuine growth, carried out through the **Business Structure** screen --- reachable from **Configuration → Business Structure** at any time, or from the **Business Structure** tile shown right after creating a business. It is a graphical, editable view over a business's locations and employees, and its hierarchies of its locations and of its items, in three tabs (**Org Chart**, **Item Hierarchies**, **Other Hierarchies**), built from the same backend calls as the dedicated Locations, Hierarchies & Products, Business Setup and Inventory Catalog pages --- never a separate, parallel mechanism of its own. See the Programmer's Manual for the full design.

![The Business Structure screen, opened over Tutorial Wine Retail Business.](manual-images-tutorial/structure_popup_location_added.png)

A second location first: **Head Office**, which this business uses as its warehouse, added with the **New Location** form on the Org Chart tab. It tracks no storage capacity until one is set on the Locations page.

The business has no hierarchy of its locations yet, so it names one: **Division**, typed into "+ New Hierarchy" on the Org Chart tab (any name would do; the screens follow whichever is chosen). Its first value comes next: **Adelaide Metro**, created with the **New value --- Division** form that now appears.

![A new division, Adelaide Metro, created on the Org Chart tab.](manual-images-tutorial/structure_popup_division_added.png)

Then the real growing-up moment: **Main Street Cellar**, which already existed with no division at all, is tagged into Adelaide Metro: its box in the chart is selected, and its **Move…** panel, under the chart, moves it --- this is a *repositioning*, not a structural move; the location's own real record never changes, only which division it now reports under. Head Office joins the same division the same way, right after.

![Main Street Cellar, repositioned into the Adelaide Metro division.](manual-images-tutorial/structure_popup_move_msc.png)

![Head Office joining the same division.](manual-images-tutorial/structure_popup_move_ho.png)

The Division hierarchy then grows a level. A new top-level value, **South Australia**, is added, and in **Business Setup** Adelaide Metro is moved within it with **Move…** --- taking its two locations with it. A new depot, **Mount Barker Depot**, goes directly in South Australia, beside Adelaide Metro: a value can hold values and locations side by side, and each location is in exactly one place in the hierarchy.

![Business Setup's Division tree: South Australia holding Adelaide Metro, with its two locations, and Mount Barker Depot beside it.](manual-images-tutorial/business_setup_nested_divisions.png)

Under **Setup → Hierarchies**, the Division hierarchy is saved with **Save as prototype** as **Australian Retail Divisions**. The prototype keeps South Australia and Adelaide Metro, nested as they are, but none of this business's locations, so any other business can start its own Division hierarchy from it.

One further growth step, on the **Item Hierarchies** tab: the business names its hierarchy of its items, **Category**, with "+ New Hierarchy", and creates its first value, **Whiskey**, with the **New top-level value** form --- so that Highland Single Malt's own creation, later in this chapter, can simply be placed in it.

![A Whiskey category, created on the Item Hierarchies tab, ready for Highland Single Malt to select directly.](manual-images-tutorial/structure_popup_category_added.png)

## Creating the first employee

**Business Setup** is where the business's own first, real employee, **Jordan Lee**, is created, based at Head Office --- ready to receive incoming stock and later staff the retail counter.

![The business's own first, real employee created.](manual-images-tutorial/employee_created.png)

The business's people are grouped the way its locations are: by a hierarchy it names itself. Here it is **Team**, a hierarchy of its contacts, with a first value, **Warehouse Ops**, added on the Business Structure screen's Org Chart tab; Jordan Lee's box is then moved into it. Nothing about teams, workshops or departments is built in.

![A Team value, Warehouse Ops, added on the Org Chart tab.](manual-images-tutorial/structure_popup_team_value_created.png)

![Jordan Lee moved into Warehouse Ops.](manual-images-tutorial/structure_popup_employee_team_assigned.png)

## Creating the next items

The **Items Catalog** creates two further items. Unlike Ice, both get a value of the Category hierarchy, which the catalog now shows --- but creating a new value is its own step: with nothing selected in the tree, Insert opens a plain "New value" form, used here to create **Beer**.

![A new Beer category, created on its own, before any item sits inside it.](manual-images-tutorial/category_beer_created.png)

**Amber Ale 330ml** is then added under it --- the category selected in the tree, then Insert again, this time adding an item within it. **Highland Single Malt 700ml** goes under **Whiskey** instead --- already sitting there in the tree, exactly as Business Structure left it earlier in this chapter, so no further category needs creating here. Neither screen sets a cost or selling price yet --- no cost/price field exists here; that is set separately below, once a real supplier exists for the item to be costed against.

![Amber Ale 330ml added under the new Beer category.](manual-images-tutorial/item_amber_ale_created.png)

![Highland Single Malt 700ml added under the already-existing Whiskey category.](manual-images-tutorial/item_highland_single_malt_created.png)

**A real, confirmed performance note**: at the time of this printing, creating an item on a business with a large, real chart-of-accounts/vocabulary tree could take tens of real seconds on this one screen, even though every real backend call involved returns in well under half a second --- a genuine client-side rendering defect, found and fixed during this same tutorial's own development (see the Programmer's Manual for the full, real root cause and fix).

## Tagging items by Size and Packaging --- and why their names already read correctly

"Amber Ale 330ml" and "Highland Single Malt 700ml" each carry two further, real facts in their own name --- a **Size** (`330ml`, `700ml`) and a **Packaging** (both, here, `Glass Bottle`) --- and both are registered as real, further Hierarchies, the exact, same generic mechanism this business's own Category and Division already use (see "Growing the business, through Business Structure" above, and the Programmer's Manual for the full, generic design). Tagging an item this way never changes the item's own real identity or its own real Sales/Cost of Goods Sold/Inventory accounts --- it is a further, independent, lateral fact, read back purely by reports.

**Why not reuse the existing "Container" hierarchy for Packaging?** This business already has a real, different hierarchy named "Container," used by Open Container below for converting a sealed carton into individual bottles (Carton ↔ Bottle). Reusing that same name for "glass bottle versus aluminium can" would have silently mixed two unrelated meanings into one hierarchy --- so this further concept is named **Packaging** instead, kept genuinely distinct.

Because Size and Packaging are now real, further Hierarchies --- not just a Category or a Division --- the Profit and Loss screen ("Reviewing the full wine retailer's own figures," below) already offers either one as a further, real Outer or Inner hierarchy choice, exactly the way it already offers Category and Division: no further setup is needed for a new hierarchy to become a selectable report axis.

**Suggested: make a product shape a Cartesian product.** What sets an item's price is usually several facts at once, each a short list of its own: a Size (375ml, 1.25L), a Container (Aluminium Can, Glass Bottle), a Temperature (Cold, Room). A product shape naming those three hierarchies makes every combination its own account under each location and item --- *Sales Revenue › Store › Coca Cola › 375ml › Aluminium Can › Cold* --- so cost of goods sold, stock and price can be compared for each, and each statement line reads *Coca Cola --- 375ml --- Aluminium Can --- Cold*. Keep the item itself (Coca Cola) as the thing you buy and sell, and let the shape carry the variations, rather than making an item per combination. A manufacturer does the same with Width × Height × Glazing for windows; a bar with Measure (Single, Double) × Mixer for a spirit.

**A real naming convention worth following, once a Sales Item's full identity is genuinely a combination of several such facts**: supply the values in English's own standard adjective order --- **Opinion, Size, Age, Shape, Colour, Origin, Material, Purpose** (the mnemonic **OSASCOMP**) --- so a combined name built by joining them (as, for example, the Cartesian-Product-Builder mechanism described in `docs/sales-item-cartesian-product.md` already does) reads the way a person would naturally say it. A small, red, Italian, leather bag, named by joining its own Size, Colour, Origin, and Material facts in that order, reads correctly for free; joining them in a different order would build a real, working, but unnaturally-ordered name instead. This is a documentation and naming convention only --- nothing in this application enforces an order, since the underlying mechanism simply joins whichever order it is given. See `docs/sales-item-cartesian-product.md` for the full design note, including a further, worked secondhand/thrift-shop example.

## Creating the first supplier

**Vendors** is where a real supplier is created the same, direct way a customer or employee is. This tutorial's own first supplier, **Highland Brewing Co**, is created under the **Accounts Payable** parent, with just its name --- enough to place a real order against straight away.

![The new supplier, Highland Brewing Co, created.](manual-images-tutorial/provider_created.png)

## Setting the item's real cost and pack size

Amber Ale's real cost and real pack size are registered against this specific supplier --- $84.00 per carton, 24 bottles per carton --- before a Purchase Order can be placed against it. No generic, supplier-independent cost mechanism exists: the same item can genuinely cost a different amount from a different supplier, and each is tracked separately.

![Amber Ale's real cost and pack size, registered against Highland Brewing Co.](manual-images-tutorial/item_cost_set.png)

## Placing the Purchase Order

**An important, real detail, easy to get wrong**: a real order placed with a supplier is always for a whole number of real cartons --- never a raw, arbitrary bottle count. This tutorial's own Purchase Order for Amber Ale 330ml, reference `PO-AMBER-1`, is placed as 4 real cartons at $84.00 per carton --- the same, real $3.50-per-bottle cost as registered above, just expressed the way an actual invoice from a real supplier would state it.

![The Purchase Order placed, 4 cartons at $84.00 each.](manual-images-tutorial/purchase_order_placed.png)

## Receiving and paying for the stock

Receiving the order at Head Office --- through **Cash Purchase**, since this tutorial's own business pays on the spot rather than carrying an outstanding supplier balance --- brings the real, physical stock onto the books at cost, converted back to its own real, individual bottle count (96 bottles, at $3.50 each) the moment it is actually receipted, since every other real screen (Stock Transfer, POS, the Trial Balance itself) tracks real, physical stock in real, individual units throughout, never in cartons. Cash Purchase always posts to the business's own "Cash" provider --- a real, genuine Purchase Invoice is created and the Accounts Payable balance briefly opens, the same as an ordinary on-account purchase, before being paid off in full the same instant, reducing the real cash/bank balance directly.

![The cash purchase received and paid — 96 bottles at $3.50 each.](manual-images-tutorial/cash_purchase_done.png)

## Where the locations may sell and move stock

Main Street Cellar is in the City of Adelaide and is a Retail outlet; Head Office is an Adelaide Warehouse; Mount Barker Depot a Warehouse in Mount Barker. City and Location Type are this business's own hierarchies --- the application has neither built in --- and so are the rules it states in them on **Location Rules**: stock transfers stay within a City, restocking goes from a Warehouse to a Retail outlet in its City, and only a Retail location has a till.

![Location Rules: the business's own rules, stated in its City and Location Type.](manual-images-tutorial/location_rules.png)

## Transferring stock from the warehouse to the retail outlet

A real stock transfer moves part of what Head Office received through to Main Street Cellar, ready to actually sell --- the same, real quantity leaving the warehouse's own stock and arriving at the outlet's own stock, never duplicated or lost in transit. This tutorial's own transfer moves 24 real bottles (one whole carton's worth) of the 96 just received, leaving 72 still at Head Office, under the reference `TRANSFER-AMBER-1`.

![The transfer completed — 24 bottles moved to Main Street Cellar.](manual-images-tutorial/transfer_done.png)

**A real, confirmed bug, found and fixed during this same tutorial's development**: the real `/stock/transfer` screen requires a non-blank Reference field even though the underlying transfer function does not itself need one (it auto-generates its own if called directly). The automated test now supplies one explicitly; see the Programmer's Manual for the full, real detail.

## Selling at the retail outlet

*Screenshot not shown --- this step is exercised end to end through the real UI by the automated Tutorial test, with no screenshot yet configured.*

A real POS sale, run twice, sells 2 bottles of Amber Ale 330ml at a time at $5.00 per bottle --- a real cost of $3.50 marked up to a real selling price of $5.00, so the live Profit & Loss shows a genuine profit once this retail markup is actually sold through. The second sale reuses the exact, same real register screen right after the first --- its own "Sale complete" receipt view, shown after any sale, is dismissed with "New sale" before the second sale's own fields are filled in.

## Creating a named customer and recording a cash sale

*Screenshot not shown --- this step is exercised end to end through the real UI by the automated Tutorial test, with no screenshot yet configured for either screen.*

Not every real sale goes through the POS register. A local restaurant, **Riverside Restaurant**, phones in an order for half a carton (12 bottles) of Amber Ale, to be paid cash on the spot when collected. Staff still creates the real, named customer account under the **Customers** parent, for the business's own records --- but since Cash Sale always posts to the business's own "Cash" customer, the sale itself is recorded there, the same real, immediate screen Cash Purchase's own counterpart: a genuine Sales Invoice to "Cash", Accounts Receivable briefly open, paid off in full the same instant. Invoicing a sale directly to Riverside Restaurant's own account --- for a business that extends it real, ongoing credit --- would instead use **AR Sale**, Chapter 1's on-account screen.

## Receiving sealed stock directly at retail, then opening a carton

*Screenshots not shown --- both steps are exercised end to end through the real UI by the automated Tutorial test, with no screenshot yet configured for either.*

Highland Single Malt 700ml is received sealed directly at Main Street Cellar --- 1 carton, 24 bottles --- stored under a **Secure** storage hierarchy. **Open Container** then converts that one sealed carton into 24 individual, sellable bottles on the shelf --- a real, ordinary internal stock movement between the item's own "Carton" and "Bottle" forms, mirrored against the location's own storage-space accounts, with no contra accounting involved.

## Reviewing the full wine retailer's own figures

With the wine retailer now fully built out and trading --- still entirely within `Actual 2027-28`, the ledger created by the rollover above --- its own real Trial Balance is checked balanced one final time, and its own Profit and Loss checked genuinely positive, covering everything from the second capital investment through every sale made above.

The same **Profit and Loss** screen now shows this fuller business. Left at its own default **Outer hierarchy**, **Location**, and switched to **Category** for the **Inner hierarchy**, Main Street Cellar's own real row appears --- carrying the Beer category's own real Sales and Cost of Goods Sold activity, Amber Ale 330ml tagged into it earlier in this chapter. Rows start collapsed; clicking one opens its own real Inner breakdown underneath. A genuine Category-outer/Item-inner crossing --- Beer's own row opening directly onto Amber Ale's --- is never offered by this screen at all: Category and Item are the same hierarchy (Item Categorization) at two levels of grain, the same way Location and Division are, and the screen's own "Hierarchy redundancy guard" refuses to cross either one against itself as a second, independent dimension, rather than silently showing something redundant. See the Programmer's Manual for the full design. That same Category→Item relationship is still real, and still proven --- just one level below this screen, by `getHierarchyParent`'s own generic lookup resolving Amber Ale directly under Beer, exactly the same mechanism a Division resolves a Location's own further hierarchies by.

![Grouped by Location against Category --- Main Street Cellar's own row, carrying Beer's real activity.](manual-images-tutorial/pl_by_category_detailed.png)

A further, real hierarchy --- **Division** --- exists once the Business Structure screen has created one, as this chapter's own `Adelaide Metro` was, earlier. Grouped by **Division** against **Consolidated** --- reached by setting Inner to Consolidated first, the one, always-selectable value on either side, which is what actually lets Division appear as a real Outer choice at all --- Adelaide Metro's own single, real row covers both of this business's own locations at once, and its own total matches this same section's Profit and Loss above exactly: no matter which real hierarchy a report slices this business by, summing every one of its own outer rows always comes back to the same, one, real, whole-business net income.

![Grouped by Division against Consolidated --- Adelaide Metro's own single row, covering the whole business.](manual-images-tutorial/pl_by_division_consolidated.png)

One last, real proof closes this chapter out: `Actual`'s own trial balance total, recorded right after the rollover, is checked once more here, at the very end --- exactly unchanged. None of this full wine-retail build-out, however much of it there genuinely is, ever once touches the Ice business's own, already-closed first year.

## Reviewing the real, live figures

At any point in this tutorial --- and especially after the final sale --- the same, real reports already described elsewhere in this manual show this business's own real, current position: the General Journal for every individual posting made along the way, the Chart of Accounts for the real Sales/COGS/Inventory accounts the new products brought into existence, the Trial Balance to confirm debits and credits still genuinely balance, the Balance Sheet and Profit & Loss Statement for the business's own real financial position, and the Stock on Hand report for exactly how much real, physical stock remains at Head Office versus Main Street Cellar after the transfer and sales above.

## A further currency, nominated at business creation

This tutorial's own business, **Tutorial Wine Retail Business**, nominated a further currency --- `NZD` --- as an additional currency it is willing to accept, directly during the **Create Business** step earlier in this chapter, alongside its own home currency (`AUD`). This tutorial does not go on to actually bank or trade in that further currency --- its one real bank account and real Cash at Bank structure, built immediately afterwards, are built for `AUD` only --- but the acceptance itself is real and already exercised by this exact tutorial, not merely designed.

*The fuller mechanism --- a real Location nominating a further currency alongside the business's own home currency, and a POS terminal actually transacting in it --- is design stated here, ahead of what today's automated Tutorial test exercises; see the Programmer's Manual, `multicurrency-design.md`, for what is actually built today.* Continuing this tutorial's own worked numbers as a worked example: a further, real outlet, `Riverside Cellars`, nominates `USD` alongside its own home `AUD`; a real POS terminal at that outlet, `Border Store USD Till`, is set to transact in `USD`. This tutorial's own `Amber Ale 330ml`, already stocked and sold in the home currency earlier in this chapter, gets a further, separate, independently-set `USD` selling price and `USD` cost for this one outlet --- a real, further fact, never derived or converted from its own home-currency price and cost.

A real sale through `Border Store USD Till` posts entirely within its own real `USD` group --- Sales Revenue, Sales Tax, Cost of Goods Sold, and Cash all as `USD`-tagged siblings of their own, ordinary, home-currency counterparts --- and the Trial Balance, checked immediately after, shows this outlet's own real `AUD` and `USD` activity as two, separate, genuinely unconverted currency groups, each independently balancing on its own. The Profit and Loss statement, reviewed next, offers a choice: this same `USD` activity shown in its own real, native column, an already-converted column, or folded into one, single, converted total --- see "Reporting across more than one currency" in Chapter 2 for the full, worked account names and amounts.

\clearpage

# Chapter 4 — A Second Business: Manufacturing

The Retail tutorial (Chapter 3) walked through a wine retailer: buy
bottles, sell bottles. This application is not limited to retail —
this chapter walks through a genuinely different kind of business, a
window and door manufacturer, to show the same application handling a
real, physical production process: raw materials in, assemblies out,
assemblies sold.

## Setting up the business

We create a brand-new business, "Tutorial Window & Door Manufacturing",
exactly the same way Chapter 3 created the wine retailer — the same
"Create Business" screen, the same banking wizard. Instead of one shop
floor, this business has two real storage locations: a "Raw Materials
Store" (everything bought from suppliers lands here) and a "Finished
Goods Store" (everything built and ready to sell lives here).

One real supplier, Statewide Timber & Glass Supplies, and one real
trade customer, BuildRight Constructions Pty Ltd, round out the setup.

## Items and the Bill of Materials

Six raw materials are created — Aluminum Extrusion, Glass Pane, and
Hardware Kit for windows; Timber Stile, Timber Rail, and Door Hardware
Kit for doors — alongside four assemblies: the Aluminum Window Frame,
and three door frames (Wooden Front, Wooden Rear, and Wooden Internal
Door Frame).

Each assembly's own **Bill of Materials** — the same "Bill of
Materials" card already on the Items page, used here for the first
time by this tutorial — records exactly which raw materials, and how
many of each, go into building one unit:

| Assembly | Components |
|---|---|
| Aluminum Window Frame | 4 × Aluminum Extrusion, 1 × Glass Pane, 1 × Hardware Kit |
| Wooden Front Door Frame | 2 × Timber Stile, 3 × Timber Rail, 1 × Door Hardware Kit |
| Wooden Rear Door Frame | 2 × Timber Stile, 3 × Timber Rail, 1 × Door Hardware Kit |
| Wooden Internal Door Frame | 2 × Timber Stile, 2 × Timber Rail |

Notice the Internal Door Frame's own Bill of Materials is deliberately
simpler than the Front/Rear ones — no external lockset (Door Hardware
Kit) is needed on a door that never faces the weather. This is a real,
visible example of how one Bill of Materials can vary, line by line,
between otherwise-similar products.

## Buying raw materials

Raw materials are bought from the supplier with real cash and received
into the Raw Materials Store, exactly the same two real steps (a
journal entry, then a stock receipt) any purchase in this application
uses — buy a little more of each raw material than this run's own
production actually needs, so there is a real, visible buffer of stock
left over afterward.

## Assembling

Assembly itself is modeled as two real, physical stock movements: the
exact raw materials a batch of assemblies needs come out of the Raw
Materials Store, and the finished assemblies go into the Finished
Goods Store. A journal entry records the real cost of what moved — the
assembly's own account is debited for its Bill of Materials' real,
computed cost, and each raw material's own account is credited for
the portion it contributed. Nothing is invented here: the Bill of
Materials you set up above is the one and only source for how much of
each raw material gets consumed, and for how much the finished
assembly is worth.

The tutorial makes these movements one by one, to show them. Assembly
BOM Transfer (under Logistics) makes them in one step: choose the
assembly, how many, where the components are and where the assemblies
go. **Show what it uses** lists each component and its cost, at the
average cost of what is held; **Assemble** moves them, and the
components' cost moves with them into the assemblies.

![Assembly BOM Transfer: two window frames assembled](manual-images/assembly_bom.png)

## Selling

Finished assemblies are sold to BuildRight Constructions for a real
sale price, and a real Cost of Goods Sold entry is posted using the
assembly's own cost — then the sold assemblies physically leave the
Finished Goods Store. Trial Balance, Balance Sheet, and Profit and
Loss all check out, exactly the way they did for the wine retailer in
Chapter 3 — a different business, the same real accounting underneath.

## Running it yourself

```
make test-e2e-manufacturing-tutorial          # fast — no browser
make test-e2e-manufacturing-tutorial-browser  # the same tutorial, through a real browser
```

And, for a heavier, repeated proof — the same purchase/assemble/sell
cycle run three times in a row against one fresh database, checked by
real, computed rules (nothing left negative, every raw material's own
leftover buffer stock adds up correctly, every assembly produced was
also sold, the business is profitable) rather than one fixed, hardcoded
number:

```
make test-e2e-manufacturing-full
```

# Chapter 5 — A Third Business: Project Builder

Chapters 3 and 4 showed two kinds of business that sell a finished
thing — bottles of wine, window and door frames. This chapter shows a
third kind: a dwelling-construction business that sells a whole
*project*, built up out of labour and hired equipment as well as
materials, scheduled against real dates a client cares about, and
costed against a dedicated budget for that one job. It also shows what
happens when two such projects compete for the same crew and the same
excavator at the same time — a real, everyday business problem, and
the whole reason this chapter exists.

## Setting up the business

We create "Tutorial Dwelling Construction" the same way Chapters 3 and
4 created their own businesses. One storage location, "Site Store",
holds the materials bought in for a job. Two clients — "Oak St Family
Trust" and "Riverside Developments" — will each commission a dwelling.

## Plant and Skills

Two new kinds of resource exist here that neither Retail nor
Manufacturing needed:

- **Plant** — real, named equipment the business owns or hires, each
  with its own hourly rate: a 20-tonne excavator, a tower crane, and a
  set of scaffolding.
- **Skills** — a tagged capability on a real person, each carrying its
  own hourly rate for that person: Site Management, Electrical —
  Licensed, Framing, and General Labour, tagged onto three real
  employees (Jordan Smith, Casey Brown, Morgan Lee) at their own
  individual wage rates.

Both are set up once and then reused across however many projects the
business takes on.

## The Prototype library

Rather than design every new dwelling's own labour, plant, and
material requirements from scratch, the business keeps a small library
of **Project Proposal Prototypes** — reusable templates for a Small,
Medium, and Large Dwelling, each recording a standard recipe of
material, labour, and plant lines (what's needed, how long it takes,
what it costs) refined from real projects the business has already
built. A new client quote starts from whichever prototype fits, not a
blank page.

## Two clients, the same template, overlapping dates

"123 Oak St" and "456 River Road" are both quoted from the exact same
Medium Dwelling prototype — same crew, same excavator, same tower
crane, same standard duration. Project A (123 Oak St) is instantiated
and accepted first, with no other work competing for those resources
yet, so it is scheduled exactly as requested and comfortably finishes
within its client's wanted date.

Project B (456 River Road) is instantiated from the same prototype
with dates that genuinely collide with Project A's already-booked
excavator and licensed electrician — and with a noticeably tighter
client-wanted completion date on top of that. Accepting Project B
never fails and never blocks: the scheduling engine simply looks at
what Project A has already booked, and pushes Project B's own
conflicting labour and plant lines into the next real, available
window after that conflict clears. That is the one, deliberate rule
behind all of this: a double-booking is always resolved into the
future, never refused.

The real consequence shows up on Project B, not Project A: with its
excavator and electrician time pushed out, Project B's completion date
now lands *after* what its own client wanted. The business sees this
as a real, computed **Schedule Risk** on the project and its Invoicing
Milestone — a plain warning, not a failure, and not something anyone
had to notice by eye. Project A, never touched by any conflict, carries
no such risk.

## Running the jobs

Both projects get an expense account of their own the moment they're
accepted — Labour & Plant, a clean, separate record of exactly what
each job costs, never mixed with the other. Materials are bought and received
into Site Store; an employee and a piece of plant each clock in and
out against their own project, posting real labour and plant cost
straight to that project's own account.

## Quoted price versus real cost

At the end of the job, each project's own cost report compares what it
was quoted against what it actually cost to deliver. Project A, which
ran to its original plan, comes in with a healthy, positive margin.
Project B — the one whose schedule was pushed out by the double-
booking — comes in over budget, with a **negative** margin. This is
the real, computed evidence behind the business case: an occasional
real resource clash like this one is now a measurable cost, not just a
feeling, and it's the kind of number that argues for hiring a second
crew or buying a second excavator rather than running every job through
one.

## Looking at it all on the Projects screen

The **Projects** screen is where this all comes together. Under the clock in and out forms it lists the live projects, each with its client, its target completion date, any schedule risk, what it was quoted, what it has cost so far and the margin. Choose a project under **Project to look at** to see its milestones and its lines as quoted and booked --- when the carpenter and the excavator are due on site. The screen also lists the prototype library (each with its number of lines and total) and the plant.

Two changes can be made there too. **Add a line to a proposal** adds a Material, Labour or Plant line to a proposal not yet accepted (or changes the price of a line it already has), and the proposal's total moves with it. **Take a skill off a contact** removes a skill from a contractor or employee; tagging the skill again puts it back.

## A lesson fed back into the library

Having seen the real cost of the Medium Dwelling prototype's own tower
crane line run longer (and pricier) than the template assumed, the
business owner makes one deliberate, explicit change: `Update Prototype
Line` revises the Medium Dwelling template's tower crane duration and
price for every *future* quote built from it. This is a human decision,
made once, on purpose — nothing in this application watches a
project's own profitability and silently rewrites a prototype on its
own. Projects already quoted and accepted keep exactly the lines they
were quoted with; only the next dwelling built from this template
starts from the corrected figures.

## Running it yourself

```
make test-e2e-project-builder-tutorial          # fast — no browser
make test-e2e-project-builder-tutorial-browser  # the same tutorial, through a real browser
```

And, for a heavier, repeated proof — the same overlapping-project-pair
cycle run three times in a row against one fresh database, each cycle
on its own, non-overlapping dates, checked by real, computed rules
(every project's own Labour & Plant totals reconcile to its own
postings only, a Schedule Risk is raised exactly where a real
double-booking was engineered and nowhere else, every accepted project
has its own real Invoicing Milestone, and the business as a whole stays
profitable) rather than one fixed, hardcoded number:

```
make test-e2e-project-builder-full
```
# Chapter 6 --- Stock, Its Cost, and the Year-End Stock Take

This chapter describes how the application works out what your stock cost
you, and how the stock take at the end of the financial year corrects the
books, how the room your stock takes up is kept, and where to see all of
it. "Which middleware runs", at the end, says which rules apply where; the
tutorials in Chapters 3 to 5 run on both.

## Start small: one item, one place

The smallest business this application serves is a sole trader who buys
ice and sells it for cash. He needs one item, `Ice`, and nothing else: no
locations, no categories, no customers. Buying 50 bags at $1.00 and selling
40 at $2.00 gives him one Sales account, one Cost of Goods Sold account and
one Inventory account, each simply called `Ice`, and a profit of $40.00.

Even so, he should set up two locations — **Home** and **Stall**, say —
as soon as he keeps stock in both. The application then keeps a separate
count and a separate value for each place, so he can see what is left at
the stall at the end of the day and what is still in the freezer at home,
and a stock take can be checked place by place. Nothing else changes: the
same purchase and sale screens simply ask which location.

## What stock costs: first in, first out

The prices you pay change: the same bag of ice costs $1.00 in March and
$1.30 in April. When you sell a bag, the application has to decide which
price it cost you, because that is the sale's cost of goods sold and it
decides your profit. It uses **first in, first out** (FIFO): stock is
assumed to leave in the order it arrived, so the oldest stock goes first,
at the price it was bought at.

### Layers

Every delivery that arrives with a price (a cash purchase, a purchase on
credit, a delivery against a purchase order) is kept as a **layer**: so
many units at so much each, at that location. A location's stock of an
item is its layers, oldest first. Stock leaving (a sale, a transfer, a
write-off) is taken from the oldest layer until it is used up, then from
the next.

> **Example: one location, three events.**
>
> | Event | Layers afterwards (oldest first) | Cost of what left |
> |---|---|---|
> | Buy 10 bags at $1.00 | 10 at $1.00 | |
> | Buy 10 bags at $1.30 | 10 at $1.00; 10 at $1.30 | |
> | Sell 12 bags | 8 at $1.30 | 10 × $1.00 + 2 × $1.30 = **$12.60** |
>
> The sale's cost of goods sold is $12.60, not 12 × the latest price
> ($15.60) and not 12 × the average price ($13.80). The 8 bags left are
> worth $10.40, and that is exactly the balance of the location's
> Inventory account.

### Transfers carry their layers

Each location has its own layers. A transfer takes stock from the oldest
layers where it leaves, and it arrives as those **same layers**, at the
same prices, not as one batch at a blended price. So the oldest stock is
still the first to go at its new home too.

> **Example: the stall restocks from home.** Home holds 8 bags at $1.30
> and then buys 5 more at $1.60. It sends 9 to the Stall: the 8 at $1.30
> and 1 at $1.60, $12.00 in all. Home keeps 4 at $1.60 ($6.40). The Stall
> now holds two layers, 8 at $1.30 and 1 at $1.60, so when it sells 8 the
> cost is 8 × $1.30 = $10.40, and its last bag is still worth $1.60.

The value moves with the stock: the transfer posts $12.00 out of Home's
Inventory account and into the Stall's, so each location's books show
what its own shelves hold. A transfer is never income: no sale, no
profit, just stock and its cost changing places.

### Part of a layer

When only part of a layer leaves, it takes its share of that layer's
cost, rounded to the cent; the units left behind carry the rest, so the
last unit out takes any rounding and the layer comes to exactly what was
paid for it.

> 3 bags cost $1.00 together. Selling 2 costs $0.67; the last bag then
> costs $0.33, and $0.67 + $0.33 = $1.00.

### Write-offs and stock found

- **Pick and Dispatch** (Accounts Receivable) sends a draft sales invoice from a location: it lists each stock line with where the item is kept; tick each once it is in hand, then **Dispatch and post the invoice**, which sells the stock from the location and posts the invoice. It will not dispatch while a line is unticked.
- **Lots.** On **Write-offs & Expiration**, stock can be received as a lot (a batch number in a hierarchy you make, with its received and expiry dates), and **Use stock from its lots** takes a quantity from the lot that expires first, then the next, and says what came from which lot. The Expiring Stock list shows what each lot still holds.
- **Write-offs** (broken, lost or expired stock) are costed the same way,
  oldest first.
- **Stock found** at a count during the year, that the books did not
  hold, is valued at the price of the most recent delivery.

### Stock with no cost recorded

Stock can arrive with no price on it: a delivery recorded as a quantity
only, or stock whose cost was entered separately as a general journal
entry against the item's Inventory account. Such a layer holds the units
but no value.

Such stock leaves at no cost: a sale of it has no cost of goods sold,
and a transfer of it moves no value.

So record the price with the delivery (a purchase, or a receipt against a
purchase order) whenever you can: the layers are then right from the
start, at every location.

### Where you see it

- **Cost of goods sold** on the Profit and Loss, and *Margin* in *Sales
  and Margin*, are the first-in, first-out cost of the units sold, at the
  location they left, so the margin is right per location.
- **What it cost** in *General Ledger → New Stock on Hand* is the value of
  the layers each location still holds.
- **The Inventory account** of an item at a location always equals the
  value of its layers there. Nothing extra is stored: the layers are read
  back from the journal itself, so they cannot drift from the books.

### At the year end

The year-end stock take replaces the layers with one average cost, as
described in "The year-end stock take" below. From then on, stock
received later forms new layers on top of that one.

> **Why first in, first out?** It matches how most businesses sell (the
> oldest stock first, before it dates or spoils), it leaves the stock you
> still hold valued at your most recent prices, and every cost can be
> traced back to the delivery it came from. FIFO is one of the usual ways
> of working out the cost of trading stock; check with your accountant
> how your business must value its stock for tax.

### Landed costs: freight, duty and insurance

What it cost to bring goods in is part of what they cost. **Landed
Costs** (under Purchases) takes the purchase invoice the goods came on,
who billed the freight, duty or insurance, the amount (net of any tax
claimed back) and its tax code. The bill is posted on account from that
provider, so it is paid like any other bill, and the amount is spread
over the invoice's goods by their value or by their quantity. What is
still on hand takes its share into stock, so it is in the cost when it
is sold; what has already been sold takes its share straight into cost
of goods sold. Both are the goods' own location and item accounts, so
the Gross Profit report shows margins after freight. For example, 10 rum
bought at $30.00 and 10 gin at $10.00 on one invoice, 5 rum sold, then
$80.00 of freight by value: the rum's share is $60.00, $30.00 into
stock and $30.00 into cost of goods sold; the gin's $20.00 all into
stock.

## Storage space: how much room is left

Each location's physical storage space is kept too, as a count of its own,
never as money: it never appears on the Trial Balance or any financial
report.

- The spaces are yours: any combination of values of hierarchies you
  define (High or Low shelving, Inside or Outside, Cold or Ambient, a
  Keg or a Carton --- as many factors as you like). A location has room
  in a space once you set its capacity there with the **Storage
  Capacity** form; until then the Chart of Accounts shows it as
  virtual, under Storage.
- Setting a capacity records it as **Installed**, all of it
  **Remaining**; changing it records the difference.
- Stock received at a location takes up each space there whose values
  it has --- given when it is received, or its item's own --- moving
  room from Remaining to **Occupied**; stock sold, transferred out or
  written off moves it back. Opening containers frees the container's
  space and takes up the space of what was inside.
- Installed always equals Occupied plus Remaining; the report's
  *Balanced?* column checks it.
- Nothing stops a delivery that would overfill a space: Remaining then
  goes below zero, which is how you see it, and the stock listing marks
  the location *Over capacity*.

> **Example.** Riverside has 1,000 of Low Inside shelving. After
> receiving 360 bottles kept Low Inside and selling 115, it shows
> Installed 1,000, Occupied 245, Remaining 755.

**Where to see it:** *Inventory → Inventory and Storage* (also a tile on
the Reports page) shows each location's Installed, Occupied and Remaining
space. *General Ledger → New Stock on Hand* shows the stock itself:
quantity, what it cost, and its value at retail.

## Seeing stock and margins by item and location

*New Stock on Hand* (General Ledger menu) and *Sales and Margin*
(Accounts Receivable menu) break
their figures down by any two of Item, Category, Location and your own
hierarchies (such as Division). Drag a field into **Rows** or **Columns**,
or click it; drag it back, or click it, to remove it. An empty zone means
"all together". The ⇄ button swaps rows and columns, and the list under
each zone narrows it to one value.

Each row is shaded from red (its weakest cell) to green (its strongest),
so an item's under-performing and excellent locations stand out; swap the
axes to see each location's best and worst items. Click a column heading
(Sales, Margin %, Qty, ...) to shade by that figure instead. Two fields of
the same kind, such as Item and Category, cannot be crossed: the one you
drop bounces back.

Cost of goods sold in *Sales and Margin* is the first-in, first-out cost
of the units sold at that location, so margin is shown per location.

## Fixed assets and depreciation

Depreciated Assets (under General Ledger) keeps what the business owns
for longer than a year: vans, computers, furniture, buildings. Each asset
belongs to an **asset class**, which says how it depreciates in the
books and, separately, for tax. **Start from a prototype** on the Asset
Classes tab makes a country's classes the business's own: Australia's
effective lives (diminishing value for tax), the United Kingdom's
capital allowances (the main pool at 18%, the special rate pool at 6%,
full expensing), or the United States' MACRS tables (buildings by the
mid-month convention). A business can add its own classes, by straight
line over a life, diminishing value at a rate, or a table of each year's
percentage of the cost. Each ledger keeps its own register of assets.

A class whose tax method is **Pool** puts its assets in a named **tax
pool**, as the United Kingdom's main and special rate pools are: the
**Tax pool** section of the Tax Depreciation tab shows each year's
opening balance, the assets added at cost, those sold taken off at what
they sold for, the writing down allowance and the closing balance. A
pool no bigger than its small pool amount is written off whole, and one
taken below nothing by a sale gives a balancing charge.

**Purchase of Asset** buys it from a provider: a purchase invoice on
account, paid later like any other, at its cost, with the day it went
into service and its residual value. Given a tax code, the GST or VAT on
it is claimed back and appears on the return (for Australia, in G10).

Buying an asset also schedules its depreciation as a **recurring
journal**, DEP- and the asset's name, listed under Recurring
Transactions: a charge at each financial year end, the first year by the
days the asset was held, until it is written down to its residual value.
Each year's charge posts when it falls due: Depreciation is charged and
the class's accumulated depreciation grows. The **Depreciate** tab shows
an asset's schedule, each year posted, to come, or ended.

The **Sale of Asset** tab lists the assets held, with what each cost,
its depreciation so far and its book value. Selling one to a customer
raises a sales invoice for the proceeds, taxed by its code; with no
customer it is scrapped. Either way it is depreciated for the part of
the year to the day it goes, its recurring journal ends that day, its
cost and depreciation come off the books, and the gain or loss against
what it sold for is shown. Nothing posted is ever removed: if the day is
before a charge already posted, that charge is reversed.

The **Tax Depreciation** tab shows an asset's depreciation for tax, year
by year, by its class's tax method. It is a schedule for the tax return,
and is not posted. Once an asset is sold or scrapped, its schedule stops
at the day, and shows what it sold for and the **balancing adjustment**:
what it sold for less what was left of it for tax, income on the return
when it sold for more, a deduction when for less.

Chapter 6b follows a bakery's van, shop fit-out and laptop through five
years, from purchase to sale, with every figure explained.

## Bad and doubtful debts

Bad Debts (under Accounts Receivable) deals with what customers may never
pay. Its **Rules** are the business's own: once a debt is so many days
overdue, what share of it, net of GST or VAT, to provide for (say a tenth
at 30 days, half at 90). A customer can be given its own share, whatever
the age of its debts.

**Show doubtful debts** lists each sales invoice outstanding on a day
with the share to provide for; **Provide** raises or lowers the
Provision for Doubtful Debts to the total, charging the difference to
Doubtful Debts.

**Write off a debt** takes what is still owed on a sales invoice off the
customer: the GST or VAT on it is claimed back on the tax return, the
rest comes from the provision as far as it goes and then is charged to
Bad Debts, and the invoice is settled. Money received later for a debt
written off is **recovered**: Bad Debts Recovered, with its share of the
tax owed again.

## Loans and interest

Loans (under General Ledger) keeps what the business has borrowed.
**Borrow** records a loan from a lender (a provider): the amount, the
interest rate a year, the day it is drawn, its term in months, whether
it is repaid monthly, quarterly or yearly, and how: **principal and
interest** (equal instalments), **interest only** (the principal at the
end), or **equal principal**. A loan fee is taken from the money drawn
and charged over the instalments. The instalments are paid from Cash and
Bank, another account, or owed to the lender.

Each loan is repaid by its own **recurring journal**, LOAN- and the
loan's name, listed under Recurring Transactions: each instalment posts
when it falls due, its interest worked out on what is owed then. The
**Schedule** tab shows the instalments posted and those to come.

**Extra repayment or payout** repays some of a loan early, making later
instalments smaller or fewer; repaying all that is owed pays it out,
with the interest to the day since the last instalment. Nothing posted
is removed: an instalment after the payout day is reversed. At a
financial year end, **Accrue interest** charges each loan's interest
since its last instalment to the year it belongs to, reversing it the
next day so the next instalment is charged in full.

## Income tax

Income Tax (under General Ledger) is the business's own income tax,
which depends on what the business is. On the **Settings** tab, **Start
from a prototype** makes a country's treatment the business's own:

- A **company** pays tax on its taxable income: Australia 30%, or 25% for
  a base rate entity; the United Kingdom 19% up to £50,000, 25% over
  £250,000, with marginal relief between; the United States 21%.
- A **partnership** pays none itself: its profit is shared among the
  partners' current accounts, equally unless **A partner's share** sets
  each one's share.
- A **sole trader's** profit is the owner's, carried to Owner's Capital.

The prototype's income year is also the business's financial year when
it has none of its own.

The **Year** tab shows a year's income tax. For a company, it starts
from the profit before tax. It adds back the depreciation in the books
and takes off the depreciation for tax, by the difference between what
the fixed assets are carried at in the books and for tax. It sets
against it any losses of earlier years not yet used, and works out the
tax by the scale. It also shows the deferred tax liability: the same
difference at the company's rate. For a partnership or a sole trader it
shows each one's share of the profit.

**Provide for the year** posts it, before the year's books are closed:

- a company's tax to Income Tax Payable, and the change in its deferred
  tax to Deferred Tax Liability;
- partners' or an owner's profit from Retained Earnings to their
  accounts.

Providing again for the same year reverses the earlier provision first.

## Quality: inspections and held stock

Quality (in the menu) keeps the checks the business makes on its stock,
as ISO 9001 and food safety (HACCP, ISO 22000) ask: what was checked,
when, by whom, what was found and what was done about it, never removed.

**Checklists** are the business's own. A checklist has a stage
(receiving, for goods from a supplier; in-process, for a step of making;
final, before goods leave; monitoring, for regular checks such as a cool
room) and may be for one item, supplier or location. Add its checks one
by one: a **pass or fail**, a **measure** with a lower and upper limit
(either may be blank) and a unit, or a **note**.

**Inspections**: first, once, choose the **quarantine location**, a
location kept apart for stock on hold. Then **Start an inspection** of
an item at a location (and its lot, if it is kept in lots) against a
checklist, answer each check by its number (pass or fail; a number for a
measure; anything for a note), and **Finish** it. It passes when every
answer does. If any fails, the stock inspected is moved to the
quarantine location and a nonconformance report (NCR-1, NCR-2, ...)
opened, naming what failed. **An inspection's answers** shows each check
with its limits and answer.

**Nonconformances**: stock can also be held by hand, as on a customer's
complaint (say why). Held stock is not on hand where it came from, so it
cannot be sold, picked or used; a held lot is passed over. Record what
becomes of it, all at once or part by part:

- **Released**: used as it is (a concession) or passed when inspected
  again; it goes back where it came from.
- **Reworked**: made good and put back.
- **Scrapped**: written off at what it cost, the cost of poor quality,
  in Write-offs.
- **Returned to supplier**: the supplier then owes back what it cost and
  the GST claimed on it.

A report closes when nothing is left held.

### Instruments, reagents and batches

**Instruments** keeps the thermometers, scales, gauges and analysers
tests are made with, how many days a calibration holds, and each
calibration (passed or failed, its certificate, who made it). On
Inspections, record the **instrument used** and any **reagent used** (an
item kept in lots: test strips, a culture medium) by its lot and where
it is kept. An instrument out of calibration, or a reagent lot past its
expiry, is refused. If an instrument fails a calibration, **Tested since
its last good calibration** lists what it was used on, to be tested
again.

Checklists of each stage give a batch's checks **before** (receiving its
ingredients), **during** (in-process) and **after** (final, and
monitoring while stored). **A batch's record**, on Quality Review, lists
them all for one lot, in that order, with what each used.

### Catching false results

**Quality Review** is for whoever oversees the inspectors (give it only
to them, with user roles). A **control sample** is a sample whose
outcome is known, given to an inspector as ordinary stock: it looks like
any other inspection to them. A good sample failed is a *false
positive*; a bad one passed, a *false negative*.

**The review** compares, for each inspector, instrument, checklist and
supplier, how often inspections fail with how often all of them do, and
flags what looks wrong:

- a **failure rate high** or **low**, far from the rest (with five or
  more inspections): one inspector failing much more, or much less,
  than the others;
- a **control sample missed**;
- **answers changed to pass**: a failing answer later replaced by a
  passing one, twice or more (each answer counts how often it was
  given);
- **readings bunched near limits**: most measures just inside a limit,
  a sign of readings nudged to pass.

A flag is a reason to look, not proof: the same food may simply be
worse from one supplier.

## Cards and petty cash

Cards and Petty Cash (under General Ledger) keeps the business's credit
cards and petty cash floats, and the receipts paid with them.

- **New credit card** adds a card with its limit. What is spent on it is
  owed on the card (a liability) until **Pay a credit card** pays it from
  the bank: all it owes, or an amount.
- **New petty cash** adds a float (say $200 at the front desk) and fills
  it from the bank. **Top up petty cash** fills it back to its float from
  the bank, by what was spent; petty cash counts as cash in the statement
  of cash flows.
- **A receipt** records what was paid by card or from petty cash: who was
  paid, the expense account, the amount as the receipt reads with tax
  included, and its tax code. The tax is taken out of the amount, so a
  $110.00 receipt under 10% GST puts $100.00 to the expense and $10.00 of
  GST to be claimed. A card may not go past its limit, nor a float pay
  out more than it holds.

The list shows each card and float with its balance, its limit or float,
what is left to spend, and what a float needs to be full. Cards and
floats can be reconciled against their statements like bank accounts.

## Bank files

Bank Files (under General Ledger) pays suppliers and staff through the
bank's internet banking. Enter and post the payments as usual (a payment
batch, wages, reimbursed expense claims), then make the day's bank file
and upload it to the bank, which makes the payments. The file is in the
Australian banks' format, called ABA, Cemtex or Direct Entry.

First, once: **The business's bank** keeps the bank account's BSB and
account number, the bank's three-letter code (WBC, CBA, NAB, ANZ…) and
the user name and six-digit user ID the bank gave the business for
direct entry. **Where a payee is paid** keeps each supplier's or
employee's BSB and account number, and the account's name if it is not
theirs.

**Make a bank file** asks which account paid, the day, a short
description (up to 12 characters, shown on the bank's records) and
whether to add a balancing debit (some banks ask for one; most don't).
It shows how many payments the file holds and their total, and a link
that downloads it. A file can be made again for the same day; it holds
the same payments. A payee without bank details is named, so their
details can be kept first.

## Documents

Documents (under General Ledger) keeps the paperwork behind the books
with them: the receipt for a card payment, a supplier's invoice, a
contract. **Keep a document** asks what it is kept with, the reference
of an entry, an invoice or an expense claim, and the file to keep, of
any kind up to 5 MB. **Documents kept** lists the documents of a
reference, each a link that downloads it as it was kept. A document is
never removed; a better scan is simply kept beside the first.

## Expense claims

Expense Claims (under General Ledger) is for what staff paid for the
business out of their own pocket. **A claim** records the employee, who
was paid, the expense account, the amount as the receipt reads with tax
included, its tax code and the receipt number. It posts nothing until
**Approve or decline** decides it: approved, the expense and its tax are
posted as for a card receipt and the business owes the employee (under
Expense Claims, a liability); declined, with a reason, it stays on the
list and posts nothing. **Reimburse an employee** pays them all they are
owed for approved claims from the bank, and those claims show as
reimbursed. For example, a $44.00 taxi under 10% GST approved puts
$40.00 to the expense and $4.00 of GST to be claimed, and reimbursing
pays the employee $44.00.

## Accruals

Accruals (under General Ledger) records amounts earned or incurred by
the end of a period but not yet invoiced: June's power, billed in July;
wages owing at the year end; work done but not yet billed. **Accrue**
records one: its name, the account, the amount before tax, the day it is
accrued to and, if not the day after, the day it reverses. An expense is
accrued to Accrued Expenses; an income account is accrued from Accrued
Income. On the day it reverses, the accrual is taken back by itself, so
when the invoice comes it is posted in full as usual and only the
difference falls in the new period. The list shows each accrual and
whether it has reversed, and in which ledger.

**Across the year end.** A reversal, a prepayment's later months, a
loan's instalments and an asset's depreciation are all schedules, and
each entry lands in the ledger of the period its day belongs to. When the
year is rolled over into a new ledger, anything already posted in the old
ledger for a day after the year end is reversed there and posted in the
new ledger instead, and the schedules carry on in the new ledger. An
accrual made in the old ledger after the rollover (an adjustment the
accountant asks for) also corrects the new ledger's opening balances: the
liability carried forward, the cost in Retained Earnings.

## Prepayments and insurance

Prepayments (under General Ledger) keeps costs paid ahead for some
months: business insurance, key person insurance on an owner or a key
employee, a subscription, rent paid in advance. **Pay ahead** buys one
from a provider on a purchase invoice to Prepayments, its GST or VAT
claimed by its tax code. Its own **recurring journal**, PREPAID- and its
name, charges it to its expense account a month at a time, the last
month taking any rounding. The list shows what is charged so far and
what is still prepaid. Months after the year end are charged in the new
year's ledger once it is opened (see Accruals).

## Fringe benefits

Fringe Benefits (under Human Resources) records benefits given
employees and their families: an executive's car or leased vehicle,
child care, school fees and education for dependants, an employee's
higher education, compulsory training. Nothing is built in: **FBT
prototype** makes a country's benefit categories, rate, gross-ups,
reporting threshold and FBT year the business's own (Australia's is
shipped). **Give a benefit** records one: who it is given to, its
category, the days it is given, its cost or a car's base value and
business use, what the employee pays, and how much the employee could
otherwise have deducted. The **FBT Return** tab works out each
benefit's taxable value for the year, grosses the values up by type,
works out the tax, and lists each employee's reportable benefits over
the threshold; **Lodge the return** charges the tax to FBT Payable,
once a year.

## The year-end stock take

At the end of each financial year the business counts what it actually
holds. The books are only as true as that count, so it matters.

The count is taken **item by item, location by location**. For each line
the application shows what the books say is there and lets you confirm the
real figure.

At the year-end stock take:

- **Every line is recorded**, even when the count agrees with the books.
- **A difference is valued at the average cost** of what was held at that
  location — not at the oldest price. Missing stock is written off; extra
  stock found is written on.
- **From the count onwards, the stock is held at one average cost.**
  For example, 5 bags left at $1.00 and 10 at $1.60 become 15 bags at $1.40.
  The new year starts from that figure.

### Three ways to confirm the count

1. **At the point of sale.** A terminal at each location lists that
   location's lines; staff enter the number counted for each item.
2. **On a phone.** Someone walking the shelves confirms each line in the
   same way. Leaving the number empty confirms what the books say.
3. **Automatically.** Every line not yet confirmed by hand is confirmed at
   the books' quantity in one go. This suits a sole trader whose stock
   barely changes, or the slow-moving lines of a larger business.

You can mix the three: count the busy lines at the terminal, a few on the
phone, and confirm the rest automatically. A line counted twice keeps the
later count.

> **Does a small business have to count at all?** In Australia, a small
> business may not need a formal stocktake if it estimates, in good faith
> and in a way it can explain to the ATO, that the value of its stock
> changed by $5,000 or less over the year (see the ATO's *simplified
> trading stock rules*). The automatic option records that estimate as the
> count. Check with your accountant before relying on it.

### Trading carries on while you count

Businesses rarely stop trading to count. The application lets you open
the new financial year straight away — the new ledger starts with the
quantities and values the books held — and keep selling in it while the
count is finished.

When a count confirmed later differs from the books, **both years are
corrected**:

- **The old year** gets the write-off (or write-on), dated at the year end,
  so its profit and its closing stock are right. If its books were already
  closed, the difference is closed into Retained Earnings as well, so the
  old year still balances.
- **The new year** gets the same correction to its *opening* stock —
  quantity and value — against Retained Earnings, not against this year's
  profit. Sales already made in the new year are not changed.

> **Example.** The books held 15 bags worth $21.00 (an average of $1.40)
> when the new year opened, and 3 have been sold since. The count, as at
> the year end, finds 13. The old year writes off 2 bags at $1.40: its
> profit falls by $2.80. The new year's opening stock falls by the same 2
> bags and $2.80, against Retained Earnings; its own profit is untouched,
> and it now holds 10 bags.

Count as at the year-end date. If the count is taken a few days later,
allow for what was sold or received in between before confirming it.

## Ordering what is running low

Generate Purchase Orders (under Accounts Payable) looks at every item at
every location and proposes a purchase order for each one at or below
its reorder level. It orders enough to bring the item up to its maximum
level, or twice its reorder level when no maximum is set. It buys in
whole packages from the item's preferred supplier, and it leaves out
whatever is already on order and not yet received.

**Propose the orders** lists them. Nothing is ordered until **Place the
orders** is pressed. Each order is then an ordinary purchase order, and
a Stock Receipt fulfils it. Because the placed quantities are now on
order, running the screen again does not order them twice.

In the example, the cellar holds 2 of an item whose reorder level is 5
and whose maximum is 12, so 10 are ordered:

![The purchase order placed](manual-images/generate_purchase_orders.png)

The **Stock-Out Risk** report (under Reports) looks further ahead. For
each item at each location, it takes how much was used over the last
few days and how long the item's quickest source takes to deliver. It
lists those that will run out before an order placed today could
arrive. A source's delivery time is its **Lead time (days)**, entered
with the source on the Items screen. An item with no lead time on any
source is not listed.

## Invoicing what was dispatched

A Stock Dispatch against a sales order posts the sale: the customer
owes the amount, and the sale and its tax are in the books. Generate
Sales Invoices (under Accounts Receivable) then gathers each customer's
dispatches that are not on an invoice yet into one invoice per
customer. **Propose the invoices** lists them; **Write the invoices**
writes them. The invoices are not posted again. Each one is
outstanding until a receipt is allocated to it, and it appears in Aged
Receivables and on the Customer Statement.

In the example, one customer's two dispatches (10 at 15.00 plus 15.00
tax, and 2 at 10.00) become one invoice for 185.00:

![The invoice written](manual-images/generate_sales_invoices.png)

## Receiving and making payments

On AR Receipt (money from a customer) or AP Payment (money to a
provider), choose the customer or provider and type the amount. The
screen proposes at once how it settles their invoices: first any credit
notes they have, then the amount, each on the oldest invoice first, in
full while it lasts and then in part. The proposed amounts are filled
in beside each invoice. Check them, change any you like, and **Save**:
the payment and its allocation are recorded together.

In the example, a customer owes 5.00 on one invoice and 20.00 on a
later one, and pays 30.00: both are paid in full, and 5.00 is left over.

![A receipt's proposed allocation](manual-images/ar_receipt_proposal.png)

If the amount is more than the invoices take, the last row shows what
is left over. Saving turns it into a credit note (`CN-` and the
payment's reference), and the message names it. The next payment from
that customer or to that provider uses the credit note first, before
any of the new amount.

**Paying in a foreign currency.** Every amount of a foreign currency the
business receives (from customers, or bought) is held, at what it was
worth in the home currency when it came in, and is used oldest first:
so currency a customer paid can be sold, or used to pay a provider.
When a payment to a provider in their currency needs more of it than is
held, AP Payment shows, under the proposal, the currency to buy: the
shortfall, the sell rate and its cost in the home currency. Saving
approves that price, and the shortfall is bought first, then paid. On
Payment Batch the same price is shown beside the staged payment, and
approving it buys first. With no rate set for the currency, the payment
is refused until one is.

![A payment needing currency bought first](manual-images/ap_payment_currency_to_buy.png)

The Customer Statement lists a customer's credit notes with their
invoices, as negative amounts with what is left of each, and the total
owed is what the invoices have outstanding less the credit left. It is
negative when the business owes the customer.

## Shipping what was dispatched

Shipping (its own menu) follows a Stock Dispatch on its way. **Ship a
dispatch** takes a dispatch not shipped yet, the carrier, the tracking
number, the date and any freight paid for it; the freight is booked as
an expense, Freight Out, paid from Cash and Bank. Each dispatch is
shipped once. When the carrier confirms delivery, **Delivered** on its
row in Shipments records it.

![Shipping: a dispatch shipped by StarTrack with its freight](manual-images/shipping.png)

## Jobs

A job is smaller work done for a customer, a repair or a refit, whose
cost is gathered as it is spent (Jobs, under Projects & Jobs). **Open a
job** gives it a name and, if you like, its customer. Then, as the work
goes on:

- a **Stores card** issues materials from a location to the job, at
  their average cost;
- a **Time card** books an employee's hours to it, at their hourly
  wage.

Both go into the job's own account, Work in Progress, and the job's
cards list each one with its cost. **Close job** moves the whole cost to
Job Costs, an expense; a closed job takes no more cards.

![Jobs: a kitchen refit with its stores card and time card](manual-images/jobs.png)

## Approving in batches

Some businesses want a second person to approve what is posted. Three
screens under Vouchers hold a batch for that person:

- **General Ledger Batch** lists journal entries staged and not yet
  posted. Choose an entry under **Lines of** to see its lines, and
  **Remove** one that does not belong before approving it.
- **Payable Batch** lists purchase invoices saved as drafts (Purchase
  Invoices, **Save draft**). Choose the expense account the bills go
  to; the tax account is Sales Tax Payable unless another is given.
- **Payment Batch** lists payments to providers staged for approval.
  The screen stages them too: choose the provider, give the date,
  reference and amount, and press **Stage**.

On each, **Approve** posts one and **Discard** throws it away, posting
nothing. A discarded purchase invoice stays on record as void.

![A payment staged, awaiting approval](manual-images/payment_batch.png)

## Reconciling the bank

Each month, the bank's statement is checked against the books
(Reconciliation, under General Ledger). Choose the bank account, give
the statement's date and closing balance, and paste the statement in as
the bank exports it: a CSV file with a header row (Date, Description,
Amount, or Debit and Credit, and a Reference).

**Import and match** pairs each statement line with a posting of the
same amount within a week of it, preferring one whose reference the
statement quotes. What is left over falls into three kinds:

- **The bank's own items** are on the statement but not in the books:
  fees, interest, a direct debit, a customer's transfer not yet
  entered. They are proposed for posting, each to its account (a fee
  to Bank Charges, interest to Interest Received or Paid, anything else
  to Bank Suspense, to be moved to its proper account later), and
  **Post the bank's own items** posts them.
- **Unpresented cheques and payments** are in the books but not yet on
  the statement: the bank has not paid them yet.
- **Deposits not yet credited** are in the books but not yet on the
  statement either.

Each outstanding item shows how many days old it is: one still
outstanding after a month or two deserves a phone call.

In the example, the owner's capital of 5,000.00 is matched, a fee of
12.50 and interest of 3.10 are posted, and a cheque for the rent,
1,200.00, has not been presented yet:

![The statement matched, the bank's own items posted](manual-images/reconciliation_matched.png)

**Check the balance** shows the statement balance against the ledger
balance and what is outstanding; when they agree, **Close the
reconciliation** records it. The cheque is carried forward to the next
statement, and the lines already reconciled are never matched again.

![The reconciliation closed](manual-images/reconciliation_closed.png)

## Which backend runs

The business rules that turn what you enter on a form into journal
entries and records are one set, used alike by the web and terminal
screens and by the step runner. They run in either of two backends. The
screens use the original one. The new one, written in Erlang and
reading its rules from the application's configuration file, makes
every call the step runner makes, so every standalone test and all four
tutorials pass on it, but not yet every call the screens make.

The year-end count is available through the calls `getStockTakeSheet`,
`confirmStockCount` and `completeYearEndStockTake`, ready for a
terminal or phone screen; those screens are still to be built.

\clearpage

# Chapter 6b --- Fixed Assets Over Five Years: A Worked Example

Chapter 6 says what the Depreciated Assets screen does. This chapter
follows one small business's fixed assets from the day each is bought to
the day one is sold, across five financial years, and explains each
figure the application shows along the way. All the figures were
produced by the application itself. The test "fixed-assets-example"
re-enters this example and checks them, so this chapter cannot drift
from what the application does.

The business is **Hills Bakery**, an Australian sole trader registered
for GST, whose financial year runs from 1 July to 30 June. It owns three
assets:

| Asset | Class | Bought from | In service | Cost (ex GST) |
|---|---|---|---|---|
| Delivery van | Motor vehicles (cars) | Southside Motors | 1 October 2022 | $44,000.00 |
| Shop fit-out | Office furniture | Shopfitters | 1 February 2023 | $12,000.00 |
| Office laptop | Computers (laptop) | Computer Shop | 15 August 2023 | $2,400.00 |

On 15 November 2026 it sells the van to Hills Catering for $26,000 plus
GST.

## Step 1: the asset classes

The bakery starts on the **Asset Classes** tab with **Start from a
prototype** and chooses *Australia: ATO effective lives*. This gives the
bakery its own copy of each class, which it can change later. Each class
has two methods: one for the books and one for tax.

- **Motor vehicles (cars)**: 8 years. In the books, straight line, an
  eighth of the cost each year. For tax, diminishing value at 200% over
  the effective life, which is 25% of what is left each year.
- **Office furniture**: 10 years. Straight line in the books (10% a
  year), diminishing value for tax (20% of what is left).
- **Computers (laptop)**: 2 years. Straight line in the books (50% a
  year), diminishing value for tax (100%, so the whole cost goes in the
  first year).

The prototype's tax year starts on 1 July. That is also the bakery's
financial year, so the books and the tax schedules count in the same
years.

## Step 2: buying the assets

Each asset is bought on **Purchase of Asset**, in the **Register** tab.
The bakery gives:

- the class;
- the cost ($44,000.00 for the van);
- the day it went into service;
- no residual value, so it is written down to nothing;
- the tax code *GST on capital purchases*;
- the provider and the provider's invoice number (SM-2210 for the van).

That makes a real purchase invoice on account. The provider is owed
$48,400.00. The van's cost goes to the Motor Vehicles account, and the
$4,400.00 of GST is claimed on the next activity statement as a capital
purchase (label G10). The invoice is paid later, like any other bill.

Buying the asset also creates its depreciation schedule as a **recurring
journal**, DEP-Delivery van. It is listed under Recurring Transactions:
yearly, first due on 30 June 2023, nine occurrences. Each 30 June it
posts that year's charge, debiting Depreciation and crediting
Accumulated Depreciation: Motor Vehicles. Nothing has to be remembered
at year end: each charge posts when it falls due, and one still to come
is not posted until its day.

## Step 3: the first, part year

None of the assets was held for a whole first year, so each first
year's charge is that year's full charge times the share of the year's
days the asset was held. The days are counted from the in-service day to
30 June, both days included. A year is counted by its own length: 365
days, or 366 when it includes 29 February.

| Asset | Days held / days in year | Full year | First year |
|---|---|---|---|
| Delivery van (2022--23) | 273 / 365 | $5,500.00 | $4,113.70 |
| Shop fit-out (2022--23) | 150 / 365 | $1,200.00 | $493.15 |
| Office laptop (2023--24) | 321 / 366 | $1,200.00 | $1,052.46 |

For the van, $44,000 ÷ 8 = $5,500 a year, and $5,500 × 273 ÷ 365 =
$4,113.70. The laptop's first year, 2023--24, has 366 days because it
includes 29 February 2024.

## Step 4: year by year in the books

The **Depreciate** tab shows each asset's schedule. Each year says
**Posted**, **To come**, or (after a sale) **Ended**. This is the van's
schedule as it stood on 30 June 2026:

| Year to | Opening | Depreciation | Closing | |
|---|---|---|---|---|
| 30 June 2023 | 44,000.00 | 4,113.70 | 39,886.30 | Posted |
| 30 June 2024 | 39,886.30 | 5,500.00 | 34,386.30 | Posted |
| 30 June 2025 | 34,386.30 | 5,500.00 | 28,886.30 | Posted |
| 30 June 2026 | 28,886.30 | 5,500.00 | 23,386.30 | Posted |
| 30 June 2027 | 23,386.30 | 5,500.00 | 17,886.30 | To come |
| ... | | | | |
| 30 June 2031 | 1,386.30 | 1,386.30 | 0.00 | To come |

The part of the year not used at the start comes back at the end. The
ninth and last charge, $1,386.30, is just what is left, so the van is
written down to exactly nothing.

The shop fit-out is charged $493.15 in 2022--23, then $1,200.00 every
year after. Its last charge will be $706.85, in the year to 30 June
2033.

The laptop shows a whole life. It is charged $1,052.46 in 2023--24 and
$1,200.00 in 2024--25. In 2025--26 only the $147.54 that is left is
charged. Its recurring journal has no next date after that, and on the
**Sale of Asset** tab it is still held, at a book value of $0.00. The
business can keep using an asset that is fully written down. Nothing
more is charged for it.

On 30 June 2026 the **Sale of Asset** tab shows the assets held:

| Asset | Cost | Depreciation so far | Book value |
|---|---|---|---|
| Delivery van | 44,000.00 | 20,613.70 | 23,386.30 |
| Office laptop | 2,400.00 | 2,400.00 | 0.00 |
| Shop fit-out | 12,000.00 | 4,093.15 | 7,906.85 |

The accounts agree with this table. Motor Vehicles is $44,000.00, less
Accumulated Depreciation: Motor Vehicles $20,613.70. Furniture and
Fittings is $12,000.00, less $4,093.15. Computer Equipment is $2,400.00,
less $2,400.00. Across the four years, Depreciation has been charged
$27,106.85.

## Step 5: depreciation for tax

The **Tax Depreciation** tab shows each asset's decline in value for the
tax return, by the class's tax method. It is a schedule for the return
only. Nothing in it is posted, so it never changes the books. For the
van at 25% diminishing value:

| Year to | Opening | Decline in value | Closing |
|---|---|---|---|
| 30 June 2023 | 44,000.00 | 8,227.40 | 35,772.60 |
| 30 June 2024 | 35,772.60 | 8,943.15 | 26,829.45 |
| 30 June 2025 | 26,829.45 | 6,707.36 | 20,122.09 |
| 30 June 2026 | 20,122.09 | 5,030.52 | 15,091.57 |

The first year is part of a year, like the books: $44,000 × 25% × 273 ÷
365 = $8,227.40. After that each year is 25% of the opening value.
Diminishing value claims more than straight line early on, and less
later. After four years the van's tax value, $15,091.57, is $8,294.73
below its book value of $23,386.30.

The laptop's tax method is 100% diminishing value. Its first year claims
$2,104.92 (321 of 366 days), and the second year claims the $295.08 that
is left.

## Step 6: selling the van

On 15 November 2026 the bakery sells the van on the **Sale of Asset**
tab. It gives the day, the proceeds of $26,000.00, the customer Hills
Catering and the tax code GST. The application then does four things.

1. **The part year to the day of sale is charged.** From 1 July to 15
   November is 138 days, so $5,500 × 138 ÷ 365 = $2,079.45. That makes
   Depreciation for 2026--27 so far $2,079.45. The van's accumulated
   depreciation is now $22,693.15 and its book value $21,306.85.
2. **A sales invoice is raised** to Hills Catering for $26,000.00 plus
   $2,600.00 GST. The GST goes on the activity statement like any other
   sale.
3. **The van comes off the books.** The invoice credits the $26,000.00
   proceeds to Motor Vehicles. A disposal entry, DISPOSAL-Delivery van,
   credits Motor Vehicles the rest of the cost, $18,000.00, and debits
   Accumulated Depreciation: Motor Vehicles its $22,693.15. Both
   accounts are back to nothing.
4. **The gain is recognised** in the same disposal entry. The van sold for $26,000.00 against a
   book value of $21,306.85. That is a gain of $4,693.15, credited to
   Gain on Disposal of Assets. A sale for less than book value would be
   debited to Loss on Disposal of Assets instead.

The recurring journal DEP-Delivery van ends on the day of the sale. Its
remaining years, 2026--27 to 2030--31, show as **Ended** and are never
posted. The van stays in the register as **Disposed**, with its history.
Nothing is removed.

Suppose the sale had been entered for a day before a charge already
posted, for example a sale dated 1 June 2026 entered in August. The 30
June 2026 charge would be **reversed**, not deleted, and the part year
to 1 June charged instead.

## Step 7: the sale for tax

When a depreciating asset is sold, Australian tax law needs a
**balancing adjustment**: the difference between what the asset sold
for and what was left of it for tax on the day of sale. After the sale,
the van's Tax Depreciation schedule stops at the day of sale and shows
it:

| Year to | Opening | Decline in value | Closing |
|---|---|---|---|
| 30 June 2027 | 15,091.57 | 1,426.46 | 13,665.11 |

The decline in value for 2026--27 is the year's $3,772.89 (25% of
$15,091.57) times 138 of the year's 365 days: $1,426.46. What was left of
the van for tax on the day of sale was $13,665.11. It sold for
$26,000.00, so the schedule shows a balancing adjustment of $12,334.89,
which is income on the 2026--27 tax return. Had the van sold for less
than $13,665.11, the difference would have been a deduction. No later
years are shown.

For a class taxed in a **pool**, such as the United Kingdom's main pool,
the sale comes off the pool instead (the Tax pool section), as Chapter 6
describes.
# Chapter 7 --- The Terminal

Everything this manual shows in the browser can also be done in a terminal, with no browser at all: over an SSH connection to a server, on a machine with no desktop, or simply in the terminal window a bookkeeper already has open. This chapter says what the terminal version is, how to start it, and how it is used. Chapters 3b, 4b and 5b, which follow, show the three tutorial businesses in it.

\clearpage

## The same application, in characters

The terminal version is not a second application with screens of its own. It is the web application's own pages --- the same program, the same menus, forms, reports and checks --- drawn in a terminal's character cells instead of a browser's pixels. Whatever a page does in the browser, it does in the terminal, because it is the same page:

- every page has the same words in the same places as in the browser, a terminal's 264 characters across being a browser window 1,848 pixels wide;
- each box is drawn with lines and corners, a field's label set into the top edge of its box and a group's title into its border, as the browser draws them;
- the menu's sections run across the top bar, and the chosen section's links run down the side;
- a box is as wide as it is in the browser: the login and the session page are small boxes in the middle of the window, and a field fills the width of its form.

The pictures in these chapters are drawn from real text, captured from the running program: each character in its cell, and every box in the line-drawing characters (`─` `│` `╭` `╮` `╰` `╯`) the terminal draws it with, drawn as solid lines with rounded corners. This is the login page, a small box in the middle of the window, as in the browser:

![The same application, in characters](manual-images-tutorial-tui/01-login.png){height=70%}

## The terminal's size

The terminal version is laid out to the size of the terminal it runs in, as a page in a browser is laid out to its window: each page fills the terminal's width, and a page longer than the terminal scrolls. If the terminal is resized while the program runs, the page is laid out again at once at the new size.

When it starts, it asks the terminal to be **264 columns by 72 lines**, and when it ends, asks it back to the size it was. A terminal window that can change size does; a terminal of a fixed size (a text console, say, of 132 by 66) stays as it is, and the pages are laid out to that size instead. To ask for another size, start it with `--size`, giving columns and lines:

```
make text-frontend SIZE=132x66
```

It never maximises the window or changes its size in any other way. Every picture in Chapters 3b, 4b and 5b shows a terminal of 264 by 72, the size the terminal version's tests run it at.

## Starting it

The terminal version talks to the same server as the browser does, so the server runs as usual (`make backend`, or `make dev` for the server and the web app together). Then, in the terminal to use it in:

```
make text-frontend
```

builds it and starts it in that terminal. It opens on the login page, as the browser does. **Ctrl+C** leaves it.

## Moving around

The terminal is used as the browser is:

- **Tab** and **Shift+Tab** move from one field, button or link to the next, in the order the page has them;
- typing goes into the field that has the cursor; **Enter** in a field submits its form, and on a button or link presses or follows it;
- **Space** ticks a checkbox;
- in a list, **↑** and **↓** choose the next and previous item, **Home** and **End** the first and last, and typing the start of an item's name chooses it, as in a browser's list;
- the mouse works as in the browser: a click on a link, button, field or list does what a click does there, and the wheel, **PageUp** and **PageDown** scroll a page longer than the terminal;
- a paste (the terminal's own paste) goes into the field as one piece, replacing any text selected in it (**Shift** with the arrows, **Home** or **End** selects).

When a page asks before it does something ("Delete this? It cannot be undone."), the question is shown in a box over the page, headed "localhost says", as a browser shows it: **Enter** is OK, **Escape** is Cancel.

\clearpage

## The home page

After logging in and choosing a business, its ledger and the language (the session page, as in the browser), the home page shows the menu: its sections across the top bar, the chosen section's links down the side.

![The home page](manual-images-tutorial-tui/03-home.png){height=70%}

\clearpage

## A form

A form looks as it does in the browser. This is the Cash Sale, from Chapter 3b: the date and the location to dispatch from in their boxes, the lines of the sale as a table, the payment method, and the button that completes the sale.

![A form](manual-images-tutorial-tui/16-cash-sale.png){height=70%}

## What it keeps

- **The login** lasts as long as the terminal version runs, as a browser tab's does; starting it again starts at the login page.
- **The language, and the business chosen,** are kept for the next time, in `~/.sql-ledger-ts-tui/local-storage.json`, as a browser keeps them.
- **What a page reports to its console**, and any error, goes to `~/.sql-ledger-ts-tui/console.log`, where a browser would show it in its developer tools.
- **A download** (an export, a report saved as a file) is saved in the folder the terminal version was started in, under the name the browser would give it.

## What the terminal cannot show

- Lines drawn as pictures (the org chart's connecting lines) and images are not drawn; the boxes they join are.
- A date field shows and takes its date as `YYYY-MM-DD`; there is no calendar to pick from.
- Hebrew and Arabic read left to right.
- Nothing is animated; each page is shown as it ends up.
- `Print` prints nothing: a terminal has no printer dialog.
# Chapter 3b --- The Tutorial, in the Terminal

The previous chapter walked through building Tutorial Wine Retail Business through the web app, screenshot by screenshot. The same app also runs in a terminal: the terminal (text) user interface, in `tui/`, is the web app's own pages --- the same code --- drawn in characters instead of pixels. Every page has the same words in the same places as in the browser: the brand box and the clock at the top, the menu's sections across the top bar and their links down the side, each page's boxes, with a field's label set into the top edge of its box, and its tables and reports laid out as the web page lays them out. This chapter is its companion --- not a second walk through the whole story, but a look at the same business in the terminal.

Every picture below is drawn from real text, captured from the running terminal program --- never hand-typed --- each character in its cell and every border as the terminal draws it, in solid lines with rounded corners, against the same **Tutorial Wine Retail Business** the web chapter builds (created fresh by the same `shared-fixtures/tutorial-steps.csv` fixture, run through the backend directly rather than screen by screen, so the figures are those the web chapter shows by the end of its story). A terminal's own "screenshot" is its text, captured by `backend/scripts/capture-tui-transcripts.ts`, run by `make tutorial-section-user-manual-tui`, in a terminal 160 characters wide. Every box is drawn with the line-drawing characters (`─` `│` `╭` `╮` `╰` `╯`), as the terminal draws it.

## Moving around

The terminal is used as the browser is. **Tab** and **Shift+Tab** move from one field, button or link to the next; typing fills the field the cursor is in; **Enter** presses the button or follows the link that has the focus, or, in a field, submits its form; **Space** ticks a checkbox; **↑** and **↓** change a list's choice. The mouse works as in the browser: a click on a link, a button, a field or a list does what a click does there, and the wheel, **PageUp** and **PageDown** scroll a page longer than the terminal. When a page asks before it does something ("Delete this? It cannot be undone."), the question is shown over the page: **Enter** is OK, **Escape** is Cancel. **Ctrl+C** quits.

\clearpage

## Logging in

The same account, the same backend --- and the same login page, with its language list:

![Logging in](manual-images-tutorial-tui/01-login.png){height=70%}

\clearpage

## Choosing a business, ledger and language

As on the web app's session page: the business, its ledger, and the language the screens are shown in. **Continue** opens the home page. This tutorial's business is working in **Actual 2027-28**, the ledger rollover created for its second year:

![Choosing a business, ledger and language](manual-images-tutorial-tui/02-session.png){height=70%}

\clearpage

## The home page

The menu's sections are across the top bar; the one chosen lists its links down the side, as in the browser:

![The home page](manual-images-tutorial-tui/03-home.png){height=70%}

\clearpage

## General Journal

The same journal the web chapter's owner's capital, rent and year-end entries post through, reached fresh:

![General Journal](manual-images-tutorial-tui/05-general-journal.png){height=70%}

\clearpage

## Balance Sheet

The same report as the web app's Balance Sheet, as of today, in Actual 2027-28:

![Balance Sheet](manual-images-tutorial-tui/06-balance-sheet.png){height=70%}

\clearpage

## New Business

The same form as the web app's New Business page: the business type's questions and the accounts its Chart of Accounts prototype uses, then the name, financial year and its start date, partners, other currencies, the business type, the prototype and the reporting period, then **Create Business**. It is shown here only as it opens; this chapter creates no second business.

![New Business](manual-images-tutorial-tui/07-new-business.png){height=70%}

\clearpage

## Business Structure

The same three tabs as the web app --- **Org Chart**, **Item Hierarchies** and **Other Hierarchies**. The org chart's boxes are drawn as on the web page; the lines joining them are not, the terminal having no way to draw them. By the end of the web chapter, South Australia holds Adelaide Metro, with Head Office and Main Street Cellar in it, and Mount Barker Depot beside it; Jordan Lee is in Warehouse Ops and reports to Sam Carter:

![Business Structure](manual-images-tutorial-tui/08-business-structure.png){height=70%}

\clearpage

Item Hierarchies shows the values of the business's **Category** hierarchy, **Beer** and **Whiskey**:

![Business Structure](manual-images-tutorial-tui/08-business-structure-item-hierarchies.png){height=70%}

\clearpage

And Other Hierarchies lists every hierarchy, of items or of locations, with its values:

![Business Structure](manual-images-tutorial-tui/08-business-structure-other-hierarchies.png){height=70%}

\clearpage

## Purchasing

Each screen is shown as it first opens --- this chapter posts nothing, so the figures above and in the web chapter stay as they are.

**Purchase** (on account, from a provider):

![Purchasing — Purchase](manual-images-tutorial-tui/11-purchase.png){height=70%}

\clearpage

**Cash Purchase** (from the 'Cash' provider, posted and paid off in full the same instant):

![Purchasing — Cash Purchase](manual-images-tutorial-tui/12-cash-purchase.png){height=70%}

\clearpage

**Purchase Order** (a commitment to buy --- no ledger effect until a Stock Receipt fulfills it):

![Purchasing — Purchase Order](manual-images-tutorial-tui/13-purchase-order.png){height=70%}

\clearpage

**Payment** (to a provider --- debits their Accounts Payable balance, credits Cash and Bank). Once a provider is chosen, their posted invoices with something outstanding are listed under the payment, each with an amount to allocate to it:

![Purchasing — Payment](manual-images-tutorial-tui/14-payment.png){height=70%}

\clearpage

## Sales

**AR Sale** (the menu's **Sale** link --- a sale to a customer on credit):

![Sales — AR Sale](manual-images-tutorial-tui/15-ar-sale.png){height=70%}

\clearpage

**Cash Sale** (to the 'Cash' customer, posted and paid off in full the same instant):

![Sales — Cash Sale](manual-images-tutorial-tui/16-cash-sale.png){height=70%}

\clearpage

**Customers** --- the business's account-based customers. Choosing one shows their details, and their addresses, phones and contact people, as in the browser:

![Sales — Customers](manual-images-tutorial-tui/17-customers.png){height=70%}

\clearpage

## POS Terminal

The everyday retail register, at one of the business's retail locations:

![POS Terminal](manual-images-tutorial-tui/18-pos-terminal.png){height=70%}

\clearpage

## Locations

The business's locations, as the web app's Locations screen lists them:

![Locations](manual-images-tutorial-tui/19-locations.png){height=70%}

\clearpage

## Quotations

A quotation is a Sales Order staged but not yet posted. Each is listed with what can be done to it now --- **Mark sent**, **Accept → Order**, **Reject**, by its status:

![Quotations](manual-images-tutorial-tui/20-quotation.png){height=70%}

\clearpage

## Sales and Margin

The pivot of sales by any two of the business's axes, chosen above it:

![Sales and Margin](manual-images-tutorial-tui/21-sales-and-margin.png){height=70%}

\clearpage

## Year End Close

Closing the books and rolling over to the next financial year, on one page. Shown here only as it opens: this chapter posts nothing:

![Year End Close](manual-images-tutorial-tui/22-year-end-close.png){height=70%}

\clearpage

## Users

The users, and the roles each holds in a business:

![Users](manual-images-tutorial-tui/23-users.png){height=70%}

# Chapter 4b --- The Manufacturing Tutorial, in the Terminal

Chapter 3b showed the terminal (text) user interface --- the web app's own pages, drawn in a terminal --- against the wine retailer. This chapter shows the same pages for the **Tutorial Window & Door Manufacturing** business instead --- the same terminal client and backend, a different kind of business behind it: three locations that are a factory floor and two stores, eight workshops as departments, and items built from bills of materials. The pages are used as Chapter 3b describes, as in the browser.

Every picture below is drawn from real text, captured from the running terminal program --- never hand-typed --- each character in its cell and every border as the terminal draws it, in solid lines with rounded corners, against the same **Tutorial Window & Door Manufacturing** business this manual's Chapter 4 builds (created fresh by the same `shared-fixtures/manufacturing-tutorial-steps.csv` fixture, run through the backend directly, so the figures are those the web chapter shows by the end of its story), by `backend/scripts/capture-manufacturing-tui-transcripts.ts`, run by `make tutorial-section-user-manual-manufacturing-tui`.

\clearpage

## Logging in

![Logging in](manual-images-manufacturing-tutorial-tui/01-login.png){height=70%}

\clearpage

## Choosing a business, ledger and language

**Tutorial Window & Door Manufacturing** in its **Actual** ledger:

![Choosing a business, ledger and language — Tutorial Window & Door Manufacturing](manual-images-manufacturing-tutorial-tui/02-session.png){height=70%}

\clearpage

## The home page

![The home page](manual-images-manufacturing-tutorial-tui/03-home.png){height=70%}

\clearpage

## General Journal

The journal every one of this tutorial's entries posts through --- the owner's capital, the raw-material purchases, the bill-of-materials reclassifications, the week's wages for the eight workshops and the factory rent, and the sales. Reached fresh:

![General Journal](manual-images-manufacturing-tutorial-tui/05-general-journal.png){height=70%}

\clearpage

## Balance Sheet

As of today, after every purchase, every bulk length cut, both rounds of assembly, a week's wages and overhead, and every sale. Cash and Bank is negative: this business has paid for everything in cash this early in its story, with no loan. The inventory is mostly the cut timber and aluminium the cutting shops made beyond what the orders used:

![Balance Sheet](manual-images-manufacturing-tutorial-tui/06-balance-sheet.png){height=70%}

\clearpage

## New Business

Shown only as it opens; this chapter creates no second business:

![New Business](manual-images-manufacturing-tutorial-tui/07-new-business.png){height=70%}

\clearpage

## Business Structure

**Org Chart** --- the three locations in two divisions (**Production**, with the Factory; **Warehousing**, with the Raw Materials Store and the Finished Goods Store), and its employees, each in the workshop they work in (the business's own Workshop hierarchy, chosen with its button) or at the Factory, with whom they report to.:

![Business Structure — Org Chart](manual-images-manufacturing-tutorial-tui/08-business-structure.png){height=70%}

\clearpage

**Item Hierarchies** --- the five values of the **Category** hierarchy every item is tagged with:

![Business Structure — Item Hierarchies](manual-images-manufacturing-tutorial-tui/08-business-structure-item-hierarchies.png){height=70%}

\clearpage

**Other Hierarchies** --- every hierarchy, among them **Process**, the production stage of each item:

![Business Structure — Other Hierarchies](manual-images-manufacturing-tutorial-tui/08-business-structure-other-hierarchies.png){height=70%}

\clearpage

## Purchasing

Each screen is shown as it first opens; this chapter posts nothing.

**Purchase** (on account, from one of this business's providers):

![Purchasing — Purchase](manual-images-manufacturing-tutorial-tui/11-purchase.png){height=70%}

\clearpage

**Cash Purchase** --- its location is one of this manufacturer's three:

![Purchasing — Cash Purchase](manual-images-manufacturing-tutorial-tui/12-cash-purchase.png){height=70%}

\clearpage

**Purchase Order**:

![Purchasing — Purchase Order](manual-images-manufacturing-tutorial-tui/13-purchase-order.png){height=70%}

\clearpage

**Payment** (to a provider; once one is chosen, their invoices with something outstanding are listed to allocate the payment to):

![Purchasing — Payment](manual-images-manufacturing-tutorial-tui/14-payment.png){height=70%}

\clearpage

## Sales

**AR Sale** (the menu's **Sale** link):

![Sales — AR Sale](manual-images-manufacturing-tutorial-tui/15-ar-sale.png){height=70%}

\clearpage

**Cash Sale** --- the same three locations to dispatch from:

![Sales — Cash Sale](manual-images-manufacturing-tutorial-tui/16-cash-sale.png){height=70%}

\clearpage

**Customers**:

![Sales — Customers](manual-images-manufacturing-tutorial-tui/17-customers.png){height=70%}

\clearpage

## POS Terminal

This manufacturer has no retail location --- its three locations are a factory floor and two stores --- so the register has no store to choose:

![POS Terminal](manual-images-manufacturing-tutorial-tui/18-pos-terminal.png){height=70%}

\clearpage

## Sales and Margin

This manufacturer's sales, by the axes it has:

![Sales and Margin](manual-images-manufacturing-tutorial-tui/21-sales-and-margin.png){height=70%}

\clearpage

## Year End Close

As it opens, before anything is proposed:

![Year End Close](manual-images-manufacturing-tutorial-tui/22-year-end-close.png){height=70%}

# Chapter 5b --- The Project Builder, in the Terminal

Chapter 5 told the story of a third kind of business, **Tutorial Dwelling Construction**: a builder that sells a whole project, built from labour and hired equipment as well as materials, each project costed against a Profit Center of its own. This chapter shows that same business in the terminal (text) user interface, `tui/`, which is the web app's own pages drawn in a terminal, used as in the browser (Chapter 3b).

Every picture below is drawn from real text, captured from the running terminal program --- never hand-typed --- each character in its cell and every border as the terminal draws it, in solid lines with rounded corners, against the business the Chapter 5 tutorial builds (created fresh by `shared-fixtures/project-builder-tutorial-steps.csv`, run through the backend directly), by `backend/scripts/capture-project-builder-tui-transcripts.ts`, run by `make tutorial-section-user-manual-project-builder-tui`. Each screen is shown as it first opens; nothing is posted, so the figures are those the tutorial leaves.

By the end of the tutorial the business has:

- one storage location, **Site Store**, holding the materials bought in for the jobs (concrete footings and a timber frame kit);
- three employees, **Jordan Smith** (site management), **Casey Brown** (licensed electrician) and **Morgan Lee** (framing and general labour), each with their own hourly wage;
- two accepted projects, **123 Oak St** for Oak St Family Trust and **456 River Road** for Riverside Developments, quoted from the same Medium Dwelling prototype at 36 300.00 each and starting in January 2027;
- the labour and plant each project has cost so far, posted to that project's own Labour & Plant account: 32 000.00 for 123 Oak St, 37 000.00 for 456 River Road.

\clearpage

## Logging in

![Logging in](manual-images-project-builder-tutorial-tui/01-login.png){height=70%}

\clearpage

The session page asks for the business, ledger and language; every screen below works across the whole business:

![Choosing the business and ledger](manual-images-project-builder-tutorial-tui/02-session.png){height=70%}

\clearpage

## The home page

The same menu as the web app's, its sections across the top bar:

![The home page](manual-images-project-builder-tutorial-tui/03-home.png){height=70%}

\clearpage

## Business Structure

Site Store, and the three employees, in no team yet --- this builder keeps its structure simple:

![Business Structure](manual-images-project-builder-tutorial-tui/08-business-structure.png){height=70%}

\clearpage

## The crew

**Employee Directory** lists the employees, customers and providers (Statewide Building Supplies is the builder's supplier). Choosing one (shown here before any is chosen) shows their contact details and their pay: Jordan Smith, the site manager, is paid 60.00 an hour, the rate their clocked hours on a project are costed at (Casey Brown, the licensed electrician, 90.00; Morgan Lee, framing and general labour, 50.00). Their addresses, phones and contact people are below them:

![The crew — Employee Directory](manual-images-project-builder-tutorial-tui/09-employees.png){height=70%}

\clearpage

## Clocking in to a project

**Projects** (under Projects & Jobs) is where an employee clocks in to a project and out again: choose the employee and the project (each project's own expense account), then **Clock in**; once an employee is clocked in, the screen offers **Clock out**, which posts the hours worked, at the employee's own rate, to that project. (The tutorial clocks its plant --- the excavator, the tower crane, the scaffolding --- in and out the same way, at each one's own hourly rate, through the backend: this screen clocks employees only.)

![Clocking in to a project — Projects](manual-images-project-builder-tutorial-tui/10-projects.png){height=70%}

\clearpage

## The materials

**Inventory Listing**: what Site Store holds. with its min, max and reorder levels:

![The materials — Inventory Listing](manual-images-project-builder-tutorial-tui/11-inventory-listing.png){height=70%}

\clearpage

## The books

**Trial Balance** as of today: the owner's capital, the materials bought, and each project's labour and plant, in balance. The two projects' quoted prices are not here yet: each is recorded on its project's start date, in January 2027:

![The books — Trial Balance](manual-images-project-builder-tutorial-tui/12-trial-balance.png){height=70%}

\clearpage

**Balance Sheet** as of today --- the builder has spent more than the owner put in, so Cash and Bank is overdrawn, and this year's earnings so far are the projects' costs:

![The books — Balance Sheet](manual-images-project-builder-tutorial-tui/13-balance-sheet.png){height=70%}

\clearpage

The same Balance Sheet as of **2027-06-30**, typed into its as-of date: by then both projects have started, and what the two clients owe, 72 600.00, is under Accounts Receivable:

![The books](manual-images-project-builder-tutorial-tui/13-balance-sheet-year-end.png){height=70%}

\clearpage

## Quoted price versus cost

**Profit and Loss**, over all time: the whole business first, then each project's own Labour & Plant, then the sales. The two quotes together come to 72 600.00; the projects have cost 69 000.00 so far --- 123 Oak St 32 000.00, 456 River Road, the one whose crew and excavator were pushed back by the double-booking, 37 000.00:

![Quoted price versus cost — Profit and Loss](manual-images-project-builder-tutorial-tui/14-profit-and-loss.png){height=70%}

## What this chapter does not show

Chapter 5's Plant, Skills and Project Proposal Prototypes --- and instantiating and accepting a proposal from one --- are set up by the tutorial through the backend directly; no screen, on the web or in the terminal, edits them yet. The figures above are what that setup leaves.
# Chapter 8 — A Fourth Business: Trading Across a Border

The businesses in Chapters 3 to 5 each kept their books in one
currency. This chapter's business does not. "Tutorial Border Trading"
is a Canadian shop on the United States border: its books are kept in
Canadian dollars (CAD), its home or reporting currency, but half its
customers pay in US dollars (USD), and it holds US dollars of its own.

Three ideas carry the whole chapter:

- **Every account has a currency.** An account in USD holds US dollars
  and nothing else. Amounts in different currencies are never added
  together: the Trial Balance shows each currency in its own group, and
  every journal entry must balance in each currency on its own.
- **A foreign currency is bought and sold like any other item.** Buying
  US dollars is a purchase, with a quantity (how many US dollars) and a
  total (what they cost in Canadian dollars), exactly as buying a carton
  of syrup is. Its exchange rates are simply its buy and sell prices.
- **At the year end, the whole position is stated in the home
  currency.** Once the year's final reports are prepared, one entry
  values everything held in US dollars at that day's rate, so the
  Balance Sheet in Canadian dollars shows the business as a whole. The
  entry can be revised if the rates or the figures change.

Every picture in this chapter was taken by the tutorial's own test, run
through a real browser (`make test-e2e-border-tutorial-browser`); the
same steps also run through the API and the terminal.

## Setting up the business

The business is created as in Chapter 3, with two differences on the
New Business screen: its home currency is **CAD**, and it has one
further currency, **USD**. The second currency gets its own bank
account straight away, `Cash at Bank (USD)`, beside the Canadian one.
The owner puts CAD 10,000.00 into the business, and one item, Maple
Syrup 500ml, is bought in: 100 bottles at CAD 6.50 each, from the
Canadian bank account.

## Two tills, two currencies

The shop, "Border Store", has two tills side by side. On the POS
Terminal screen, **Add a foreign-currency terminal** adds a till with a
name and a currency: "CAD Till" with no currency (it takes the home
currency), and "USD Till" with USD. Adding a till in USD also records
that the store trades in US dollars.

![The POS Terminal with its two tills](manual-images-border-tutorial/pos_tills.png)

A sale is made at whichever till the customer pays at. The same syrup
sells for CAD 12.99 at the CAD till and USD 9.99 at the USD till:
ten bottles at one, eight at the other.

![A sale at the USD till](manual-images-border-tutorial/pos_usd_sale.png)

One till can do the work of both. Give it two currencies when adding
it, "CAD USD", and it has a cash drawer for each. The POS Terminal then
shows **Paid in** for that till: choose the currency the customer pays
in, and the sale is priced, taken and recorded in it, its cash going
into that drawer. The first currency is the drawer the till starts on.

![One till with a drawer for each currency](manual-images/pos_two_drawers.png)

The sale at the USD till is in US dollars from end to end: the US
dollars go into `Cash at Bank (USD)` and the revenue into the USD
version of the sales account. Its cost is a different matter. The
bottles were bought in Canadian dollars, so they leave the stock at
what they cost in Canadian dollars, and that cost is recorded in
Canadian dollars. Stock is always valued in the currency it was bought
in.

## Exchange rates

Exchange Rates (under Configuration) holds each currency's prices in
another, to four decimal places. Here the business buys US dollars at
1.3500 Canadian dollars each and sells them at 1.3600.

![Exchange Rates: USD's buy and sell rates in CAD](manual-images-border-tutorial/exchange_rates.png)

## Buying and selling US dollars

The same screen buys and sells a currency. The business buys USD
1,000.00 for CAD 1,372.00 (a quantity and a total, as for any item),
and some weeks later, when the rate suits, sells USD 400.00 for CAD
552.00.

![Exchange Rates after a sale of US dollars](manual-images-border-tutorial/currency_sold.png)

What was sold cost the business CAD 548.80: four tenths of the
CAD 1,372.00 paid for the thousand. The difference, CAD 3.20, is a
realized gain, and appears in the Profit and Loss in Canadian dollars
as `FX Gain/Loss`. As with any stock, the dollars bought first are the
first sold.

## Each currency balances on its own

The Trial Balance shows each currency in its own group, with its own
debit and credit totals, each balancing.

![The Trial Balance, one group per currency](manual-images-border-tutorial/trial_balance_by_currency.png)

The Balance Sheet, the Profit and Loss and Stock on Hand each have a
**Currency** choice. It starts on the home currency and lists every
currency the books hold amounts in. In Canadian dollars, the Balance
Sheet shows the Canadian accounts only:

![The Balance Sheet in CAD](manual-images-border-tutorial/balance_sheet_cad.png)

In US dollars, it shows the US accounts only, and balances on its own:

![The Balance Sheet in USD](manual-images-border-tutorial/balance_sheet_usd.png)

`FX Conversion Clearing (USD)` is the other half of the US dollars that
were bought: the dollars are in the bank, and what they cost is held in
`FX Conversion Clearing (CAD)` on the Canadian side, as an item's cost
is held in its inventory.

## The year end, in the home currency

When the year's final reports are prepared, the Year End Close screen's
**State the year in the home currency** section works out, as at the
last day of the year, what everything held in US dollars is worth in
Canadian dollars at that day's sell rate. **Preview the translation**
shows the entry, account by account, before anything is posted, with
the US dollar net assets and the rate used; **Accept and translate**
posts it, dated the last day of the year.

The entry is in Canadian dollars only. It records the US dollar
position as `Foreign Net Assets (USD)`, and the difference from what
those dollars cost, or were earned as, goes to the `Foreign Currency
Translation Reserve` in equity: the gain or loss on holding US dollars
that has not been realized by selling them. The US dollar accounts
themselves are not touched.

The rates are often revised before the reports are final. Here the sell
rate is revised to 1.3650 and the translation run again: only the
difference is posted, as a second entry of the same date.

![The translation, accepted](manual-images-border-tutorial/translated.png)

The Balance Sheet in Canadian dollars now states the whole business:

![The Balance Sheet in CAD after the translation](manual-images-border-tutorial/balance_sheet_translated.png)

Cash in the Canadian bank is CAD 8,659.90: the owner's CAD 10,000.00,
less CAD 650.00 for the syrup, plus CAD 129.90 from the CAD till, less
CAD 1,372.00 for the US dollars, plus CAD 552.00 for those sold. The
USD 679.92 held (USD 79.92 from the USD till, and USD 600.00 of the
dollars bought) is worth CAD 928.09 at 1.3650.

## What this chapter does not cover yet

Invoicing a customer, or paying a supplier, in US dollars on account
(rather than at the till), and a till with two cash drawers that takes
either currency for the same sale, are designed but not yet built.
# Appendix --- Every Screen in the Application

A real, complete reference of every real screen this application has a route for, grouped by the same, real top-level section the menu itself uses --- whether that screen is genuinely working today, or still a real, honestly-labeled gap. A screen marked "Not yet implemented" shows a real, direct placeholder in the running application (with its own description of what it would do), rather than being hidden from the menu entirely --- so the full, real shape of the application is always visible, not just the parts already built.

**On "screens v roles" and "roles v users," directly**: "roles v users" already exists, fully built, as a genuine Cartesian Product --- a real, per-business User x Role matrix (`docs/user-business-role-matrix-design.md`), edited through a real checkbox grid on the Users screen (Configuration section, below). "Screens v roles" does not exist anywhere in this project today --- no table here, no column in `screens.csv`, no code --- and is not a small, honest thing to fabricate: a real screen often calls several, independently role-gated backend routes, and most report screens call none at all, so there is no one real role that a whole screen can honestly be said to require. What *is* real, and already fully enforced today, is `docs/role-routes-matrix.md` --- a Role x Route matrix, read directly from every real `requireRole(...)`/`requireGlobalRole(...)` call (`make role-routes-matrix`).

## POS Terminal

| Screen | Status |
|---|---|
| POS Terminal (retail register) | Implemented |
| Customer self-registration terminal | Implemented |

![The POS Terminal — barcode-scan retail sale, with a live running cart.](manual-images/pos_terminal.png)

## General Ledger

| Screen | Status |
|---|---|
| Journal Entries | Implemented |
| General Journal | Implemented |
| Reconciliation | Implemented |
| FX Adjustment | Implemented |
| Trial Balance | Implemented |
| Balance Sheet | Implemented |
| Profit and Loss | Implemented |
| Compare Ledgers | Implemented |
| Accounting Periods | Implemented |
| Year End Close | Implemented |

![The General Journal — free-form, multi-line manual posting.](manual-images/general_journal.png)

## Accounts Receivable (Debtors / Sales)

| Screen | Status |
|---|---|
| AR Sale | Implemented |
| AR Receipt | Implemented |
| Sales Invoices | Implemented |
| Sales Order | Implemented |
| Quotations | Implemented |
| Stock Dispatch | Implemented |
| Generate Sales Invoices | Implemented |
| Reminders | Implemented |
| Customers | Implemented |
| Sales Report | Implemented |
| Aged Receivables | Implemented |
| Customer Statement | Implemented |

![The AR Sale screen — a sale to a customer on credit.](manual-images/ar_sale.png)

![The AR Receipt screen — a customer paying down their outstanding balance.](manual-images/ar_receipt.png)

![The Sales Order screen — a real, standing commitment to a customer, to be fulfilled later.](manual-images/sales_order.png)

![The Stock Dispatch screen — fulfilling a real Sales Order (in full or in part).](manual-images/stock_dispatch.png)

## Accounts Payable (Creditors / Purchasing)

| Screen | Status |
|---|---|
| AP Purchase | Implemented |
| AP Payment | Implemented |
| Purchase Invoices | Implemented |
| Purchase Order | Implemented |
| RFQ (Request for Quotation) | Implemented |
| Stock Receipt | Implemented |
| Generate Purchase Orders | Implemented |
| Vendors | Implemented |
| Manufacturers | Implemented |
| Parts Catalog | Implemented |
| Stock Listing | Implemented |
| Locations | Implemented |
| Stock Take | Implemented |
| Write-offs & Expiration | Implemented |
| Aged Payables | Implemented |

![The AP Purchase screen — a purchase from a vendor on credit.](manual-images/ap_purchase.png)

![The AP Payment screen — paying down a vendor's outstanding balance.](manual-images/ap_payment.png)

![The Purchase Order screen — placing a real, standing order with a vendor.](manual-images/purchase_order.png)

![The Stock Receipt screen — fulfilling a real Purchase Order (in full or in part).](manual-images/stock_receipt.png)

![The Stock Take screen — reconciling counted, physical inventory against the system's own recorded quantity.](manual-images/stock_take.png)

![The Write-offs screen — recording real breakage, spoilage, or expired stock, and receiving new, real, dated lots.](manual-images/write_offs.png)

## Cash

| Screen | Status |
|---|---|
| Cash Sale | Implemented |
| Cash Purchase | Implemented |

![The Cash Sale screen — an immediate, no-account retail sale.](manual-images/cash_sale.png)

![The Cash Purchase screen — an immediate, no-account purchase.](manual-images/cash_purchase.png)

## Vouchers

| Screen | Status |
|---|---|
| Payment Batch | Implemented |
| Payable Batch | Implemented |
| General Ledger Batch | Implemented |

## HR

| Screen | Status |
|---|---|
| Employees (via Business Setup) | Implemented |
| Payroll (wage payment) | Implemented |

![The HR screen — paying a real employee's wages, hourly or salaried.](manual-images/hr_wages.png)

## Logistics

| Screen | Status |
|---|---|
| Stock Transfer | Implemented |
| Restock | Implemented |
| Below Reorder Point | Implemented |
| Stock Movement | Implemented |
| Assembly BOM Transfer | Implemented |

![The Stock Transfer screen — moving stock between any two locations.](manual-images/stock_transfer.png)

## Shipping

| Screen | Status |
|---|---|
| Shipping | Implemented |

## Projects & Jobs

| Screen | Status |
|---|---|
| Projects (clock-in/clock-out) | Implemented |
| Jobs | Implemented |

![The Projects screen — an employee clocking in and out against a real project.](manual-images/projects.png)

## Recurring Transactions

| Screen | Status |
|---|---|
| Recurring Transactions | Implemented |

## Configuration

| Screen | Status |
|---|---|
| Entity Tree | Implemented |
| Structured Editor | Implemented |
| Chart of Accounts (dedicated screen) | Implemented |
| New Business | Implemented |
| Business Setup | Implemented |
| Users | Implemented |
| Warehouses (via Locations) | Implemented |
| Bank Accounts | Implemented |
| Taxes | Implemented |
| Currencies | Implemented |
| Exchange Rates | Implemented |
| Goods & Services (dedicated catalog) | Implemented |
| Vocabulary | Implemented |
| Translations | Implemented |

## Reports (cross-cutting)

| Screen | Status |
|---|---|
| Cash Flow Forecast | Implemented |
| New P&L / New New P&L (in-progress redesigns) | Implemented |
| New Stock on Hand | Implemented |

## Account / Session

| Screen | Status |
|---|---|
| Log in | Implemented |
| Choose business, ledger, language | Implemented |
| Change password | Implemented |
| Recording: off / on (administrators) | Implemented |

An administrator can record what they do: **Recording: off**, beside
**Change password**, starts it, and **Recording: on** stops it. Every
change made while it is on --- a business created, a sale, a payment
--- is written to a file, with the screen it was made on, so that it
can be shown to whoever is looking into a problem and done again on a
copy of the data. Reports and lists you only look at are not written
down. The file holds what you typed, passwords included, so keep it as
privately as the data itself.

\clearpage
# Appendix: The Step Runner

The Step Runner is the application's own tool for setting up test data and
walking through a scripted sequence of actions — creating a business, adding
locations, receiving stock, and so on — one step at a time or all at once.

## What it's for

If you want to load a known set of sample data into the application, or walk
through a sequence of steps to try something out or prepare for a
demonstration, the Step Runner reads a plain, readable file of steps and
carries them out for you, either instantly through the application's own
backend or, if you'd like to watch, by driving the actual screens the way a
person would.

## Running it

From a terminal, in the project's own `backend` folder:

```
npx tsx scripts/step-runner.ts <data-file.csv>
```

By default, it shows you the next step and asks whether to go ahead. Answer
`y` (or press Enter) to run it, or `n` to stop. To check a file without
running anything, use `--lint` (reports any problems) or `--pretty` (prints
every step in a readable form).

## Section 8: File Formats

**8.1 The data file.** A plain text file, one line per step, with no column
titles. The first item on each line is the name of the screen or action (for
example, `Login` or `Create Business`), and every item after that is one
piece of information for that screen, in the same order every time — the
same order you'd write down when filling in a paper form for that screen. If
any piece of information itself contains a comma, put quotation marks around
it. For example:

```
"Login","admin","changeme123","English"
"Create Business","Wine Tutorial Business","2026-27","Sole Trader"
```

**8.2 Notes on a line** (optional). A line can end with notes, each
starting with `@`, after its pieces of information: `@api` runs that step
the fast way even when you are watching the screens, `@picture:name` takes
a picture of the screen after it, `@check:name` makes a different check
afterwards than the screen normally does, and `@skip` leaves the step out.
So a whole run can be scripted in the one file: the first few steps run
instantly through the backend, the next one drives the screen and takes a
picture of it, then back to instant again, all without anyone watching.

**8.3 The step screens** (`steps.entities`). This is a separate file,
written in the same form as the application's own configuration, that tells
the Step Runner what each screen's pieces of information mean, how to find
them on the actual screen, and what to check after the step has run. You
won't normally need to edit it yourself — it's set up once per screen, by
whoever builds a new fixture, and every data file that uses that screen
simply refers to it by name.

## Where the steps go

The middleware is the set of business rules that turns what a form
carries into journal entries and records. Each step is sent through the
same frontend API a web, terminal, point-of-sale or phone screen uses: it
signs in, chooses the business and ledger, then sends each screen's
values in the order of its fields. Every check it makes afterwards is a
read through that same API. By default the Step Runner starts a backend
of its own for the run; to send the steps to a running backend instead,
set `STEP_RUNNER_API_URL` to its address (for example
`http://localhost:3101`).

From the project's root folder:

```
make test-e2e-tutorials                      # every tutorial, through the API
```

A run with any failed step reports how many failed and ends with an
error, so it cannot be mistaken for a pass.

## What's here today

Checking a file (`--lint`), showing it (`--pretty`), and running it
step by step or all at once through the API, the browser (`--path ui`) or
the terminal screens (`--path text`) all work today. The Retail,
Manufacturing and Project Builder tutorials (743 steps in all) pass on both
middlewares. The browser and terminal paths still run on the original
middleware.

\clearpage

# Glossary

*Also available in [German](glossary.de.md) · [French](glossary.fr.md) · [Danish](glossary.da.md) · [Italian](glossary.it.md).*

Real terms this app actually uses — where two words mean exactly the same real thing in this app, that's stated directly, not left for you to guess.

This is a living document, built alongside a real consistency audit of the app's own screens — terms get added here as they're actually encountered, not invented in advance.

---

### Account

A real, ordinary **entity** (see below) that can hold a **balance** — a running total in minor units (cents). Not a separate kind of thing in the database; any entity can become an account the moment something is posted to it. See `docs/entity-model.md`.

### Petty cash

A small float of cash kept for small purchases, held at a fixed amount: each receipt is paid out of it, and it is topped up from the bank by what was spent.

### Accrual

An amount earned or incurred by the end of a period but not yet invoiced, recorded on that day (an expense to **Accrued Expenses**, or **Accrued Income** to an income) so the period bears it, and reversed by itself on a later day so the invoice can be posted in full when it comes. A reversal after the year end lands in the new year's ledger.

### Accounts Payable (AP) = Creditors

The real heading/subtotal account under which every real **vendor** lives, and the side of the books that tracks what this business owes. "Accounts Payable" and "Creditors" are the exact same real thing — this app's own menu labels both, side by side, since different people and different accounting traditions use one term or the other.

### Accounts Receivable (AR) = Debtors

The mirror of Accounts Payable — the real heading under which every real **customer** lives, tracking what customers owe this business. "Accounts Receivable" and "Debtors" are the same real thing.

### Landed cost

Freight, duty, insurance and the like paid to bring goods in, added to what the goods cost: into stock for what is still on hand, into cost of goods sold for what has been sold.

### Assets

Everything a business genuinely owns or is owed — cash, stock on hand, and real, outstanding Accounts Receivable balances are all real assets. One of the five universal top-level Chart of Accounts categories (see below).

### Audit Trail

The real, unbroken record of who changed what and when — the concrete reason this app's own entities are append-only (`entities.deleted_at`, never an in-place edit) and journal entries are only ever reversed, never deleted or rewritten. Not a stylistic choice: "verifiability" — a clear, traceable path back to the origin of every real figure — is one of the standard, real qualitative characteristics a set of financial statements is expected to have. A closed period, a reversed entry, and a renamed-but-never-deleted entity are all this app's own, concrete answers to that same, real requirement.

### Balance Sheet

A real report: everything the business owns (**Assets**) must equal everything it owes plus what the owners have put in or earned (**Liabilities** + **Equity**), as of one specific date. If it doesn't balance, something is genuinely wrong.

### Bank file

A file of the payments a bank account made on a day, each to its payee's BSB and account, in the Australian banks' format (ABA, also called Cemtex or Direct Entry), made under Bank Files and uploaded to the bank so it makes them.

### Business

A real, top-level entity representing one company or organization — has its own real Chart of Accounts leaves (see **CoA prototype**), its own **ledgers**, and its own **locations**.

### Calibration

A check of an instrument against a standard, passed or failed; a pass holds for the instrument's interval, after which the instrument cannot be used in an inspection until calibrated again.

### Category (product category)

Any real entity under "Parts" that has at least one real child (whether that child is another, deeper category or an actual product) — e.g. "Beer" is a category, "Ale" is a sub-category under it. Genuinely user-configurable: create, rename, or nest categories through the Parts page or Structured Editor, with zero code changes, and the real Sales/COGS accounts on the GL side automatically mirror whatever shape the category tree actually has.

### Chart of Accounts (CoA)

The real tree of every account a business can post to — Asset, Liability, Equity, Income, and Expense are the five, genuinely universal top-level categories every real business (in any country) groups its accounts into.

### Checklist

The checks the business makes, written by the business: of a stage (receiving, in-process, final, monitoring), each check a pass or fail, a measure within limits, or a note (Quality, Checklists).

### CoA prototype

A real, country-specific set of leaf accounts under the Chart of Accounts — confirmed directly, not assumed, that these are genuinely different entities, not just different display names: "Cash and Bank" (English/generic), "Bankkontokorrent" (German), "Banca c/c" (Italian), "Kasse" (Swiss) are all real, distinct accounts. A new business picks which real prototype to reuse rather than inventing a new one.

### Closed period

A real date range a business has locked — no new postings or edits are allowed on or before the closed-through date. See **Year End Close**.

### COGS (Cost of Goods Sold)

The real expense account tracking what a product actually cost the business, recognized at the moment it's sold — not when it was bought. Tagged via **relation** so **Gross Profit** calculations pick it up correctly. See also **Cost of Goods** below, the broader term this app's own COGS accounts are one real example of.

### Contact

The real address, phone, email, and payment-terms details attached to any entity — a customer, vendor, employee, manufacturer, or location can all have contact details, using the exact same mechanism. A real, named person can be attached too, under a real, direct, genuinely user-definable role — Credit Manager, Sales Clerk, Emergency Contact, or a brand-new one typed on the spot.

### Control sample

A sample whose outcome is known, given to an inspector as ordinary stock to check the inspector and the method: a good one failed is a false positive, a bad one passed a false negative.

### Cost of Goods

The real, direct cost of whatever a business actually sold — material and, where relevant, labor, spent to produce or acquire the specific thing that moved. Distinct from **Operating Expenses**, which keep the business running generally rather than being tied to one specific sale. This app's own COGS accounts are the concrete, per-product implementation of this general concept.

### Customer = a real Accounts Receivable account

A customer isn't a separate kind of record — it's a real entity that happens to live under Accounts Receivable. The same entity could, in principle, also be a vendor or an employee if it were also parented elsewhere (though today each role is a separate, real entity).

### Division

A value of a hierarchy of locations the business makes (it may call it a Division, a Region or anything else), which can be nested (e.g. "Retail" → "Retail North"). It groups: every report can break the figures down by it (the chart of accounts itself is a location and an item). A line of the business with a profit of its own (soft drinks, liquor) is a **Profit centre**.

### Document

A file kept with the books for good: a receipt, a supplier's invoice or a contract, kept with the entry, invoice or expense claim its reference names (Documents, under General Ledger), and downloadable as it was kept.

### Double-entry accounting

The real, foundational rule every posting in this app already enforces, not an optional convention: every real transaction is an exchange, and both sides of that exchange must carry the same real value — a debit somewhere is only ever valid alongside an equal, real credit somewhere else. `postJournalEntry` rejects anything that doesn't balance, per currency, before it can ever reach the books. See **Trial Balance**, the report that exists specifically to prove this held true across every real account at once.

### Entity

The one, real, universal building block this entire app is made of — every business, ledger, account, customer, vendor, product, location, and division is the same underlying kind of record (a name, a real parent for hierarchy, an optional lateral **relation**), just used in a different part of the tree. See `docs/entity-model.md` for the full reasoning.

### Entity Tree Editor / Structured Editor

The one, generic screen that can create, rename, reparent, or change the relation of any entity directly — the "escape hatch" that works even where a dedicated screen doesn't exist yet. Several dedicated screens (product categories, divisions) now avoid needing this for their own, common case.

### Equity

What would genuinely be left for the owners if every real asset were converted to cash and every real liability paid off — the business's own real net worth. One of the five universal top-level Chart of Accounts categories.

### Expense

Real money spent to operate the business generally. See **Cost of Goods** and **Operating Expenses** for the two real kinds this app distinguishes. One of the five universal top-level Chart of Accounts categories.

### FIFO (First In, First Out)

How the cost of stock leaving is worked out during the year: it is taken from the oldest delivery still held at that location, at the price that delivery was bought at. See **Stock Layer** and Chapter 6.

### Financial year

The one-year period a business's Budget ledger is prepared for (e.g. "2026-27") — free text, not computed from today's date, since a real fiscal year start genuinely varies by country.

### Gross Profit

Real Sales Revenue minus real COGS, for a given period — what a business made on what it sold, before other operating expenses.

### Income Statement = Profit and Loss

The exact same real report, two different names for it — "Income Statement" is the more common term in some countries and accounting traditions; this app's own menu calls it "Profit and Loss." Summarizes real income earned and real expense incurred over a period, resulting in real net income (or net loss).

### Inspection

Stock checked against a checklist, each check answered, by an inspector on a day; a failed inspection puts the stock on hold under a nonconformance report.

### Journal

The real, first point of entry for a **posting** — a transaction is entered into the General Journal before it's ever reflected in any account's own real balance. This app's own General Journal screen (see the "General Ledger" menu section) is a direct, literal implementation of this real accounting concept, not a looser or metaphorical use of the word.

### Ledger

A real, named set of transactions under one business — "Actual" for the real, ongoing books; a Budget ledger is a real, separate ledger holding a plan to compare Actual against, using the exact same mechanism (post transactions, run the same reports) as real bookkeeping. Worth noting directly: this is a different, real use of the word "ledger" than the traditional accounting distinction between a chronological Journal and an account-ordered Ledger — this app's own "Ledger" is closer to what some systems call a book or a scenario (Actual vs. a proposed Budget), not a second, derived view of the same Journal. Both real uses of the word are legitimate; this app's own usage is simply worth being explicit about, since the same word means something genuinely different depending on which accounting tradition you learned it in.

### Liabilities

Real debts the business genuinely owes — a bank loan, an unpaid bill, a real, outstanding Accounts Payable balance. One of the five universal top-level Chart of Accounts categories.

### Location

A real, physical place stock lives — a warehouse or a retail outlet. Scoped per business (each business has its own real "{business} Locations" parent). Tracks real bottle/carton capacity, split into shelf and refrigerated storage where relevant.

### Manufacturer

A real entity representing who actually makes a product — distinct from **vendor** (who a business buys from), since the two aren't always the same company.

### Nonconformance

Stock that does not conform, held at the quarantine location under a numbered report (NCR-1, ...) until it is released, reworked, scrapped or returned to its supplier.

### Operating Expenses

Real expenses that keep the business running generally — rent, wages, utilities — rather than being tied to any one, specific sale the way **Cost of Goods** is. The P&L's own "Less Other Direct Operating Expenses" section is this real category, made concrete.

### Profit centre

A line of the business with a profit of its own at every location (soft drinks; beer, wine and spirits; parts; labour), added on Business Structure. It stands for a category of items, and an item can be named to one of its own. An item's stock, sales and cost of goods sold are kept under its profit centre in the chart of accounts, and the year end closes each profit centre's net to its own retained earnings, *Retained Earnings (<profit centre>)*. The business keeps one balance sheet.

### POS Terminal = Cash Register

The same real thing, two different names for it — the real, staff-facing screen for ringing up an in-person sale (scan or search a product, take cash or card, print a receipt). "Cash register" is the older, still very common term for this exact same function, especially in everyday speech; this app calls the screen "POS Terminal" but the two terms are interchangeable.

### Part = Product

Interchangeable in this app — a real, sellable/purchasable item, living under a real **category**.

### Part Source

The real link between a product and a vendor/manufacturer who supplies it — carries the vendor-specific SKU, price, and package size, since these genuinely vary by who you buy from.

### Quarantine location

The location the business keeps stock on hold at, apart from stock that can be sold, picked or used.

### Reference

The real, human-chosen identifier for one journal entry (e.g. "GJ-1001", "PO-4021") — required on every real posting.

### Relation

The one, real, optional lateral pointer every entity can have, separate from its real parent — used for things like tagging an account as belonging to a report category, or a COGS marker. Different from **parent**, which is the real hierarchy position.

### Retained Earnings

The real equity account that accumulates a business's net income (or loss) over time, across every period it has ever closed.

### Revenue

Real income earned from actually doing business — selling items or services. One of the five universal top-level Chart of Accounts categories (labeled "Income" in this app's own Chart of Accounts, the same real thing).

### Stock Layer

One delivery of an item at a location that has not all been sold yet: so many units, at the price they were bought at. Sales, transfers and write-offs take from the oldest layer first. The year-end stock take merges an item's layers into one at their average cost.

### Trial Balance

A real report listing every account's own real balance, split into its debit or credit side — the most basic real check that the books are internally consistent (total debits must equal total credits).

### Unrealised FX gain or loss

The change, not yet realised by spending or selling it, in what foreign money, debtors or creditors are worth in the home currency between two restatements, such as two month ends: in the profit and loss when the business's translation differences go to profit.

### Vendor = Supplier = a real Accounts Payable account

The exact same real thing, three different words for it. A vendor is created by creating an entity under "Accounts Payable" — there's no separate "supplier" record type.

### Year End Close

A real posting that zeroes every real Income and Expense account and transfers the net difference into Retained Earnings — the standard, real way a business "closes the books" for a period. Correctly handles multiple real divisions, rolling each one's own net income into its own real Retained Earnings line.

### Year-End Stock Take

The count, item by item and location by location, that the year's accounts rest on. Each line is confirmed at a point-of-sale terminal, on a phone, or automatically at the books' quantity. Differences are written off or on at the average cost held, and a count confirmed after the new year has opened corrects both the old and the new ledger. See Chapter 6.

\clearpage
# Contributors

This application, and this manual, are the real, direct product of a genuine, ongoing collaboration between a human reviewer and Claude, an AI assistant made by Anthropic --- every real design decision, every real correction, and every real piece of this project's own, honest documentation of its own mistakes reflects that direct, back-and-forth process, not a single, one-shot generation.

A real, formal list of every real, individual contributor is intentionally left blank here for now --- add your own name, and anyone else's, directly to this section in a future, real edit.

\clearpage

# Suggestions

Found something in this manual, or in the real, live application it describes, that's wrong, missing, or could be clearer? A real, direct way to say so belongs here.

For now: use this application's own, existing feedback channel (ask your administrator, or the team maintaining this project, where that is for you) --- a real, dedicated, in-application suggestions form is a planned, not yet built, piece of this application (see `docs/TODO.md`).

\clearpage

# Notes

```{=latex}
\notespage
\notespage
```
