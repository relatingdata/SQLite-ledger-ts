# Chapter 3b --- The Tutorial, in the Terminal

The previous chapter walked through building Tutorial Wine Retail Business through the web app, screenshot by screenshot. This application also has a second client of the same backend: a terminal (text) user interface, in `tui/`. Its screens are made from the same descriptions as the web app's, so each asks for the same things in the same order, with the same words, against the same data. This chapter is its companion --- not a second walk through the whole story, but a look at the same business through the terminal.

**What the terminal does not have.** Close Books and Rollover To New Period, the pivot reports (Sales and Margin, New Stock on Hand), the lists of Setup (Users, Bank Accounts, Hierarchies & Products, Translations), the Entity Tree and Structured Editor, and Reminders have no terminal screen yet: those still need the web app. Contact addresses, phones and contact people are edited in the web app only. Everything else on the Menu opens its screen.

Every transcript below is real text, captured from the running terminal program --- never hand-typed --- against the same **Tutorial Wine Retail Business** the web chapter builds (created fresh by the same `shared-fixtures/tutorial-steps.csv` fixture, run through the backend directly rather than screen by screen, so the figures are those the web chapter shows by the end of its story). A terminal's own "screenshot" is its text, captured with `@microsoft/tui-test` by `backend/scripts/capture-tui-transcripts.ts`, run by `make tutorial-section-user-manual-tui`.

## Moving around

Each screen is a column of places to stop: a field to type in, a list to choose from, a button, a list of lines. **Enter** (or ↓) moves to the next and, on a list or a button, chooses or presses it; **↑** goes back one; **I** adds (a line, a value in a tree, a new location); **Delete** removes what is selected; **Escape** goes back to the Menu, and **Ctrl+C** quits. A field that already holds a value is cleared when reached, so what is typed replaces it; left blank, it keeps its value ("blank keeps …").

## Logging in

The same account, the same backend --- a different client of it.

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Log in                                                                                           │
│ Welcome to Better Brighter Multi-Ledger — please log in.                                         │
│                                                                                                  │
│ Language                    English                                                              │
│ Username                                                                                         │
│ Password                                                                                         │
│   Log in                                                                                         │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## Choosing a business, ledger and language

As on the web app's session page: the business, its ledger, and the language the screens are shown in. **Continue** opens the Menu. This tutorial's business is working in **Actual 2027-28**, the ledger rollover created for its second year:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Choose a business, ledger, and language                                                          │
│ Pick which business you're working in, which ledger — “Actual” is the real books; anything else  │
│ is a separate, isolated scenario — and which language the interface displays in.                 │
│                                                                                                  │
│ Business                    ❯ Tutorial Wine Retail Business                                      │
│ Ledger                      Actual 2027-28                                                       │
│ Language                    English                                                              │
│   Continue                                                                                       │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## The Menu

The same live menu the web app shows in its sidebar, the same sections and labels, made from the same description as the web app's Menu page. Enter on a section lists its links, Escape goes back to the sections; a link whose screen the terminal does not have says so under the menu. Below the sections, **Switch business, ledger or language** returns to the session page.

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Menu — Tutorial Wine Retail Business                                                             │
│ Every screen of this business, by section.                                                       │
│ Tutorial Wine Retail Business — Actual 2027-28                                                   │
│ ❯ General Ledger                                                                                 │
│   Accounts Receivable (Debtors / Sales)                                                          │
│   Accounts Payable (Creditors / Purchasing)                                                      │
│   Inventory                                                                                      │
│   Cash                                                                                           │
│   Vouchers                                                                                       │
│   HR                                                                                             │
│   Logistics                                                                                      │
│   Shipping                                                                                       │
│   Projects & Jobs                                                                                │
│   Configuration                                                                                  │
│   Switch business, ledger or language                                                            │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## General Journal

The same journal the web chapter's owner's capital, rent and year-end entries post through. **I** adds a line, asking for the reference (blank keeps the entry's), then the line's memo, account, debit and credit; Enter on the credit adds it. Leaving the screen and coming back keeps the lines. Once debits and credits match, **Save** posts the entry. Reached fresh:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ General Journal                                                                                  │
│ A direct, multi-line entry into the ledger — debits and credits across any accounts, balanced to │
│ zero. Fill in the header fields, add lines until the entry balances, then Save.                  │
│ Tutorial Wine Retail Business — Actual 2027-28                                                   │
│ Date                        2026-11-29                                                           │
│ Reference                                                     e.g. GJ-1001                       │
│ Description                                                   optional                           │
│ Recurrence                  Once                                                                 │
│ Period: Period open                                                                              │
│ Balance: Add at least two lines to begin.                                                        │
│   No lines yet — press I to add one.                                                             │
│ Debit: 0.00   Credit: 0.00                                                                       │
│ ❯ Save                                                                                           │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## Balance Sheet

The same report as the web app's Balance Sheet: its as-of date is a field (blank keeps today), the report below it. As of today, in Actual 2027-28:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Balance Sheet                                                                                    │
│ For Actual 2027-28 only.                                                                         │
│ As of date                                  blank keeps 2026-11-29                               │
│ Assets                                                                                           │
│                                               Debit  Credit                                      │
│ Cash and Bank                             19 744.00                                              │
│ Inventory                                    280.00                                              │
│   Amber Ale 330ml                            280.00                                              │
│     Amber Ale 330ml — Head Office            252.00                                              │
│     Amber Ale 330ml — Main Street Cellar      28.00                                              │
│ Total Assets                              20 024.00                                              │
│                                                                                                  │
│ Liabilities                                                                                      │
│                    Debit  Credit                                                                 │
│ None                                                                                             │
│ Total Liabilities                                                                                │
│                                                                                                  │
│ Equity                                                                                           │
│                        Debit     Credit                                                          │
│ Owner's Equity                20 000.00                                                          │
│ Current Year Earnings             24.00                                                          │
│ Total Equity                  20 024.00                                                          │
│                                                                                                  │
│ Total Liabilities + Equity  20 024.00                                                            │
│ ✓ Assets = Liabilities + Equity                                                                  │
│ Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu         │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## New Business

The same form as the web app's New Business page, in the same order: the business type's questions and the accounts its Chart of Accounts prototype uses, then the name, financial year and its start date, partners, other currencies, the business type, the prototype and the reporting period, then **Create Business**. It is shown here only as it opens; this chapter creates no second business.

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ New Business                                                                                     │
│ Creates a brand-new business and its first real ledger, ready to actually transact in            │
│ immediately. Only the five top-level report categories (Asset/Liability/Equity/Income/Expense)   │
│ are genuinely shared across every business here — the real, named accounts underneath are        │
│ country-specific prototypes that already exist. Choose which existing prototype's real accounts  │
│ most closely match this business's own country/jurisdiction below, so you know exactly which     │
│ real accounts to post to — this doesn't create anything new, it just shows you what already      │
│ exists to reuse. If none of these match, the Entity Tree Editor can build a genuinely new set    │
│ for a country not yet represented here.                                                          │
│ Tutorial Wine Retail Business — Actual 2027-28                                                   │
│ This only changes the Balance Sheet's own equity section — Sole Trader needs nothing extra (the  │
│ real, shared Owner's Equity account already exists); the others get their own real, additional   │
│ equity accounts.                                                                                 │
│ Owner name                                                     · Answer                          │
│ Real accounts this prototype actually uses:                                                      │
│   0                                                                                              │
│   Accounts Receivable                                                                            │
│   Bank Account (DKK)                                                                             │
│   Bank Account (EUR)                                                                             │
│   Cash and Bank                                                                                  │
│   … 23 more                                                                                      │
│ Business Name                                                 e.g. Corner Store Pty Ltd          │
│ Financial Year              2026-27                           e.g. 2026-27                       │
│ Financial Year Start Date   2026-07-01                                                           │
│ Partners                                                      e.g. Alice Nguyen, Bob Lee         │
│ Additional currencies                                         e.g. EUR                           │
│ accepted as cash                                                                                 │
│ Business type               Sole Trader                                                          │
│ Chart of Accounts prototype English / generic                                                    │
│ to reuse                                                                                         │
│ Reporting Period            Annual                                                               │
│   Create Business                                                                                │
│   General Journal                                                                                │
│   Compare Ledgers                                                                                │
│   Business Structure                                                                             │
│   Entity Tree                                                                                    │
│   Locations                                                                                      │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## Business Structure

The same three tabs as the web app --- **Org Chart**, **Item Hierarchies** and **Other Hierarchies** --- chosen from the list at the top of the screen. The web app draws the org chart as boxes and lines; the terminal lists the same boxes, each under the one it is in, with its kind, and an employee's manager after an arrow. By the end of the web chapter, South Australia holds Adelaide Metro, with Head Office and Main Street Cellar in it, and Mount Barker Depot beside it; Jordan Lee is in Warehouse Ops and reports to Sam Carter. Selecting a box with Enter shows its **Move…** (and, for an employee, **Reports to…**) under the chart:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Business Structure                                                                               │
│ Add locations, divisions, item categories and other hierarchies to your current business, and    │
│ move things between them — the same screens as Locations, Hierarchies & Products and Inventory   │
│ Catalog, in one graphical view.                                                                  │
│ Tutorial Wine Retail Business — Actual 2027-28                                                   │
│ Org Chart                                                                                        │
│ Hierarchy                   Division                                                             │
│ Where this business physically operates, and who works there — locations and their groups,       │
│ departments, and employees, all in one chart. Add as many as you like, or skip this entirely and │
│ come back to it later from the Locations and Employees screens.                                  │
│ New Hierarchy                                                 Name of the hierarchy              │
│ Start from                  Empty                                                                │
│   + New Hierarchy                                                                                │
│   South Australia  (Division)                                                                    │
│     Adelaide Metro  (Division)                                                                   │
│       Head Office  (Location)                                                                    │
│       Main Street Cellar  (Location)                                                             │
│     Mount Barker Depot  (Location)                                                               │
│   Unassigned                                                                                     │
│   Warehouse Ops  (Department)                                                                    │
│     Jordan Lee  (Employee → Sam Carter)                                                          │
│   Unassigned (no department)                                                                     │
│     Sam Carter  (Employee)                                                                       │
│ New Location                                                                                     │
│ Location name                                                                                    │
│ City                                                                                             │
│ Location type               Retail                                                               │
│ Bottle capacity (optional)                                                                       │
│ Carton capacity (optional)                                                                       │
│   Create Location                                                                                │
│ New value — Division                                                                             │
│ New value                                                     New value                          │
│   Create                                                                                         │
│ New Department                                                                                   │
│ New Department                                                Department name, e.g. Sales        │
│   Create                                                                                         │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

Item Hierarchies shows the values of the business's **Category** hierarchy, **Beer** and **Whiskey**:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Business Structure                                                                               │
│ Add locations, divisions, item categories and other hierarchies to your current business, and    │
│ move things between them — the same screens as Locations, Hierarchies & Products and Inventory   │
│ Catalog, in one graphical view.                                                                  │
│ Tutorial Wine Retail Business — Actual 2027-28                                                   │
│   Org Chart                                                                                      │
│ ❯ Item Hierarchies                                                                               │
│   Other Hierarchies                                                                              │
│ Hierarchy                   Category                                                             │
│ An optional reporting hierarchy of what this business sells or stocks, under a name of its own.  │
│ Plenty of businesses never need one — items can always stay unassigned.                          │
│ New Hierarchy                                                 Name of the hierarchy              │
│ Start from                  Empty                                                                │
│   + New Hierarchy                                                                                │
│   [Beer]                                                                                         │
│   [Whiskey]                                                                                      │
│ New top-level value                                                                              │
│ New value                                                     New value                          │
│   Create                                                                                         │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

And Other Hierarchies lists every hierarchy, of items or of locations, with its values:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Business Structure                                                                               │
│ Add locations, divisions, item categories and other hierarchies to your current business, and    │
│ move things between them — the same screens as Locations, Hierarchies & Products and Inventory   │
│ Catalog, in one graphical view.                                                                  │
│ Tutorial Wine Retail Business — Actual 2027-28                                                   │
│   Org Chart                                                                                      │
│   Item Hierarchies                                                                               │
│ ❯ Other Hierarchies                                                                              │
│ Every reporting hierarchy of your business, of its items or of its locations — region, bottle    │
│ size, storage.                                                                                   │
│ Hierarchies                                                                                      │
│   [Category (Items)]                                                                             │
│     Beer                                                                                         │
│     Whiskey                                                                                      │
│   [Container (Items)]                                                                            │
│     Bottle                                                                                       │
│     Carton                                                                                       │
│   [Division (Locations)]                                                                         │
│     Adelaide Metro                                                                               │
│     South Australia                                                                              │
│   [Packaging (Items)]                                                                            │
│     Glass Bottle                                                                                 │
│   [Size (Items)]                                                                                 │
│   … 4 more                                                                                       │
│ New Hierarchy                                                                                    │
│ New Hierarchy                                                 Hierarchy name, e.g. Storage       │
│ Type                                                                                             │
│   Create                                                                                         │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## Purchasing

Each screen is shown as it first opens --- this chapter posts nothing, so the figures above and in the web chapter stay as they are. Each asks for the same fields as the web app's screen of the same name, in the same order; the screen's action is the first of the choices at the bottom.

**Purchase** (on account, from a provider):

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ AP Purchase                                                                                      │
│ A purchase from a provider on credit — debits an expense or asset account, credits their         │
│ Accounts Payable balance.                                                                        │
│ Tutorial Wine Retail Business — Actual 2027-28                                                   │
│ Date                                                                                             │
│ Reference                                               e.g. PO-1001                             │
│ Provider                  Select provider…                                                       │
│ Account (what this        Select account…                                                        │
│ purchase was for)                                                                                │
│ Tax %                                                                                            │
│ Location                  Not yet known                                                          │
│ Description                                             optional                                 │
│                                                                                                  │
│                                                                                                  │
│ Item                                                    e.g. Golden Lager 330ml                  │
│ Quantity                                                blank keeps 1                            │
│ Unit price                                                                                       │
│                                                                                                  │
│   Save                                                                                           │
│   Add another line                                                                               │
│                                                                                                  │
│ Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu         │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

**Cash Purchase** (from the 'Cash' provider, posted and paid off in full the same instant):

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Cash Purchase                                                                                    │
│ A purchase from the 'Cash' provider — posted exactly like any on-account purchase, then paid off │
│ in full the same instant, so the balance is real even if only for a moment. Choose any real      │
│ location to receive stock at, including a warehouse — possibly the start of a real wholesale     │
│ channel.                                                                                         │
│ Tutorial Wine Retail Business — Actual 2027-28 — Provider: Cash                                  │
│ Date                                                                                             │
│ Receive at location       Head Office                                                            │
│                                                                                                  │
│                                                                                                  │
│ Item                                                    e.g. Golden Lager 330ml                  │
│ Quantity                                                blank keeps 1                            │
│ Unit price                                                                                       │
│ Tax                                                                                              │
│ Payment method            Cash                                                                   │
│                                                                                                  │
│   Complete purchase                                                                              │
│   Add another line                                                                               │
│                                                                                                  │
│ Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu         │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

**Purchase Order** (a commitment to buy --- no ledger effect until a Stock Receipt fulfills it):

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Purchase Order                                                                                   │
│ Commits to buying from a provider — memo only, no real ledger effect until a Stock Receipt       │
│ fulfills it (all or item).                                                                       │
│ Tutorial Wine Retail Business — Actual 2027-28                                                   │
│ Date                                                                                             │
│ Reference                                               e.g. PO-1001                             │
│ Item                      Select item…                                                           │
│ Provider                  Select provider…                                                       │
│ Quantity                                                                                         │
│ Price per unit                                                                                   │
│ Delivery location         Not yet known                                                          │
│ Description                                             optional                                 │
│                                                                                                  │
│                                                                                                  │
│   Save                                                                                           │
│                                                                                                  │
│ Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu         │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

**Payment** (to a provider --- debits their Accounts Payable balance, credits Cash and Bank). Once a provider is chosen, their posted invoices with something outstanding are listed under the payment, each with an amount to allocate to it:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ AP Payment                                                                                       │
│ A payment to a provider — debits their Accounts Payable balance, credits Cash and Bank.          │
│ Tutorial Wine Retail Business — Actual 2027-28                                                   │
│ Provider                    Select provider…                                                     │
│ Date                                                          blank keeps 2026-11-29             │
│ Reference                                                     e.g. PMT-1001                      │
│ Amount                                                        0.00                               │
│ Description                                                   optional                           │
│   Save                                                                                           │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## Sales

**AR Sale** (the menu's **Sale** link --- a sale to a customer on credit):

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ AR Sale                                                                                          │
│ A sale to a customer on credit — debits their Accounts Receivable balance, credits Sales         │
│ Revenue.                                                                                         │
│ Tutorial Wine Retail Business — Actual 2027-28                                                   │
│ Date                                                                                             │
│ Reference                                               e.g. INV-1001                            │
│ Customer                  Select customer…                                                       │
│ Tax %                                                                                            │
│ Location                  Not yet known                                                          │
│ Description                                             optional                                 │
│                                                                                                  │
│                                                                                                  │
│ Item                                                    e.g. Golden Lager 330ml                  │
│ Quantity                                                blank keeps 1                            │
│ Unit price                                                                                       │
│                                                                                                  │
│   Save                                                                                           │
│   Add another line                                                                               │
│                                                                                                  │
│ Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu         │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

**Cash Sale** (to the 'Cash' customer, posted and paid off in full the same instant):

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Cash Sale                                                                                        │
│ A sale to the 'Cash' customer — posted exactly like any on-account sale, then paid off in full   │
│ the same instant, so the balance is real even if only for a moment. Choose any real location to  │
│ dispatch from, including a warehouse — possibly the start of a real wholesale channel. The       │
│ everyday retail register is the real POS Terminal; this is the same real mechanism for a larger, │
│ non-register sale.                                                                               │
│ Tutorial Wine Retail Business — Actual 2027-28 — Customer: Cash                                  │
│ Date                                                                                             │
│ Dispatch from location    Head Office                                                            │
│                                                                                                  │
│                                                                                                  │
│ Item                                                    e.g. Golden Lager 330ml                  │
│ Quantity                                                blank keeps 1                            │
│ Unit price                                                                                       │
│ Tax                                                                                              │
│ Payment method            Cash                                                                   │
│                                                                                                  │
│   Complete sale                                                                                  │
│   Add another line                                                                               │
│                                                                                                  │
│ Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu         │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

**Customers** --- the business's account-based customers; **Show everything** lists employees, providers and manufacturers too. Choosing one shows their email, payment terms, credit limit, invoice language and history; their addresses, phones and contact people are edited in the web app:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Customers                                                                                        │
│ Tutorial Wine Retail Business — Actual 2027-28                                                   │
│ Real, account-based customers — created automatically the first time one is used on an AR Sale.  │
│ A walk-in POS sale never creates one of these.                                                   │
│ ❯ Show everything (employees, customers, providers, manufacturers)                               │
│ Customers                                                                                        │
│ None yet.                                                                                        │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## POS Terminal

The everyday retail register, at one of the business's retail locations --- here **Main Street Cellar**. **I** adds a line (or a product is scanned or searched for by name), and **Complete sale** sells the cart:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ POS Terminal                                                                                     │
│ Tutorial Wine Retail Business — Actual 2027-28                                                   │
│ Store                       Main Street Cellar (Adelaide)                                        │
│ Sale                        Cash Sale                                                            │
│ Payment method              Cash                                                                 │
│ Cash tendered                                                 0.00                               │
│ Scan or search a product                                      Scan barcode or type a name…       │
│ Subtotal: 0.00                                                                                   │
│ Tax: 0.00                                                                                        │
│ Total: 0.00                                                                                      │
│ Change due: 0.00                                                                                 │
│   No lines yet — press I to add one.                                                             │
│ ❯ Complete sale                                                                                  │
│ Add a foreign-currency terminal                                                                  │
│ Terminal name                                                                                    │
│ Currency                                                      e.g. USD                           │
│   Add                                                                                            │
│ Customer registrations awaiting verification                                                     │
│ Check the customer's actual card/ID against what's shown here before approving.                  │
│ No customer registrations await verification.                                                    │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## Locations

The business's locations, as the web app's Locations screen lists them. **I** opens the **New Location** form (name, city, type and time zone); choosing a location shows its type, time zone, city and capacities to edit, its currencies, and its containers:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Locations                                                                                        │
│ Retail outlets and warehouses — each has a real street address and phone number (the exact same  │
│ mechanism already used for customers and providers), a city (locations in the same city can      │
│ transfer stock between each other), and the real physical capacity of the space. Retail outlets  │
│ track both shelving (bottles) and floor area (cartons), and, separately, real cold storage       │
│ (sparkling wine, some beer) — genuinely smaller, distinct real estate, not a subdivision of the  │
│ same shelf space, with its own real total. A warehouse deals in full cartons only.               │
│ Tutorial Wine Retail Business — Actual 2027-28                                                   │
│ ❯ Head Office                                                                                    │
│   Main Street Cellar                                                                             │
│   Mount Barker Depot                                                                             │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## What's still web-only

Close Books and Rollover To New Period, which move this business from one financial year to the next, the pivot reports, Setup's lists, and a contact's addresses and phones have no terminal screen yet. Those steps remain what Chapter 3 shows them as: exercised end to end by the automated Tutorial test, through the web app.
