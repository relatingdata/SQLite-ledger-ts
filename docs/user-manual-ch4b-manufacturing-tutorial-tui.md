# Chapter 4b --- The Manufacturing Tutorial, in the Terminal

Chapter 3b showed the terminal (text) user interface against the wine retailer. This chapter shows the same screens for the **Tutorial Window & Door Manufacturing** business instead --- the same terminal client and backend, a different kind of business behind it: three locations that are a factory floor and two stores, eight workshops as departments, and items built from bills of materials.

The terminal has the same screens Chapter 3b describes, made from the same descriptions as the web app's, and moved around in the same way; every screen on the Menu opens. None of them is specific to a kind of business: each shows this manufacturer's own data.

Every transcript below is real text, captured from the running terminal program --- never hand-typed --- against the same **Tutorial Window & Door Manufacturing** business this manual's Chapter 4 builds (created fresh by the same `shared-fixtures/manufacturing-tutorial-steps.csv` fixture, run through the backend directly, so the figures are those the web chapter shows by the end of its story), by `backend/scripts/capture-manufacturing-tui-transcripts.ts`, run by `make tutorial-section-user-manual-manufacturing-tui`.

## Logging in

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

**Tutorial Window & Door Manufacturing** in its **Actual** ledger:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Choose a business, ledger, and language                                                          │
│ Pick which business you're working in, which ledger — “Actual” is the real books; anything else  │
│ is a separate, isolated scenario — and which language the interface displays in.                 │
│                                                                                                  │
│ Business                    ❯ Tutorial Window & Door Manufacturing                               │
│ Ledger                      Actual                                                               │
│ Language                    English                                                              │
│   Continue                                                                                       │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## The Menu

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Menu — Tutorial Window & Door Manufacturing                                                      │
│ Every screen of this business, by section.                                                       │
│ Tutorial Window & Door Manufacturing — Actual                                                    │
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

The journal every one of this tutorial's entries posts through --- the owner's capital, the raw-material purchases, the bill-of-materials reclassifications, the week's wages and overhead against the eight departments, and the sales. Reached fresh:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ General Journal                                                                                  │
│ A direct, multi-line entry into the ledger — debits and credits across any accounts, balanced to │
│ zero. Fill in the header fields, add lines until the entry balances, then Save.                  │
│ Tutorial Window & Door Manufacturing — Actual                                                    │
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

As of today, after every purchase, every bulk length cut, both rounds of assembly, a week's wages and overhead, and every sale. Cash and Bank is negative: this business has paid for everything in cash this early in its story, with no loan. The inventory is mostly the cut timber and aluminium the cutting shops made beyond what the orders used:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Balance Sheet                                                                                    │
│ For Actual only.                                                                                 │
│ As of date                                  blank keeps 2026-11-29                               │
│ Assets                                                                                           │
│                                Debit      Credit                                                 │
│ Cash and Bank                         (9 327.00)                                                 │
│ Inventory                  38 815.00                                                             │
│   Aluminum Extrusion        7 532.00                                                             │
│   Aluminum Sill                80.00                                                             │
│   Door Hardware Kit           135.00                                                             │
│   Door Slab - External        150.00                                                             │
│   Door Slab - Internal        140.00                                                             │
│   Glass Pane                  100.00                                                             │
│   Hardware Kit                 60.00                                                             │
│   Hinge Set                   120.00                                                             │
│   Internal Door Latch Kit      70.00                                                             │
│   Packaging Kit                40.00                                                             │
│   Sliding Door Track Kit      240.00                                                             │
│   Timber Rail              12 050.00                                                             │
│   Timber Stile             18 048.00                                                             │
│   Weatherseal Kit              50.00                                                             │
│ Total Assets               29 488.00                                                             │
│                                                                                                  │
│ Liabilities                                                                                      │
│                    Debit  Credit                                                                 │
│ None                                                                                             │
│ Total Liabilities                                                                                │
│                                                                                                  │
│ Equity                                                                                           │
│                        Debit     Credit                                                          │
│ Owner's Equity                20 000.00                                                          │
│ Current Year Earnings          9 488.00                                                          │
│ Total Equity                  29 488.00                                                          │
│                                                                                                  │
│ Total Liabilities + Equity  29 488.00                                                            │
│                                                                                                  │
│                                                                                                  │
│                                                                                                  │
│ ✓ Assets = Liabilities + Equity                                                                  │
│ Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu         │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## New Business

Shown only as it opens; this chapter creates no second business:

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
│ Tutorial Window & Door Manufacturing — Actual                                                    │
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

**Org Chart** --- the three locations in two divisions (**Production**, with the Factory; **Warehousing**, with the Raw Materials Store and the Finished Goods Store), and the eight departments, one per workshop, each with its employees and whom they report to. The list is longer than the screen shows at once; ↓ through it shows the rest:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Business Structure                                                                               │
│ Add locations, divisions, item categories and other hierarchies to your current business, and    │
│ move things between them — the same screens as Locations, Hierarchies & Products and Inventory   │
│ Catalog, in one graphical view.                                                                  │
│ Tutorial Window & Door Manufacturing — Actual                                                    │
│ Org Chart                                                                                        │
│ Hierarchy                   Division                                                             │
│ Where this business physically operates, and who works there — locations and their groups,       │
│ departments, and employees, all in one chart. Add as many as you like, or skip this entirely and │
│ come back to it later from the Locations and Employees screens.                                  │
│ New Hierarchy                                                 Name of the hierarchy              │
│ Start from                  Empty                                                                │
│   + New Hierarchy                                                                                │
│   Production  (Division)                                                                         │
│     Factory  (Location)                                                                          │
│   Warehousing  (Division)                                                                        │
│     Finished Goods Store  (Location)                                                             │
│     Raw Materials Store  (Location)                                                              │
│   Unassigned                                                                                     │
│   Aluminum Assembly  (Department)                                                                │
│     Noah Bartlett  (Employee → Grace Oyelaran)                                                   │
│   Aluminum Cutting  (Department)                                                                 │
│     Mia Carrington  (Employee → Grace Oyelaran)                                                  │
│   Door Framing & Lock Fitting  (Department)                                                      │
│     Grace Oyelaran  (Employee)                                                                   │
│   … 13 more                                                                                      │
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

**Item Hierarchies** --- the five values of the **Category** hierarchy every item is tagged with:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Business Structure                                                                               │
│ Add locations, divisions, item categories and other hierarchies to your current business, and    │
│ move things between them — the same screens as Locations, Hierarchies & Products and Inventory   │
│ Catalog, in one graphical view.                                                                  │
│ Tutorial Window & Door Manufacturing — Actual                                                    │
│   Org Chart                                                                                      │
│ ❯ Item Hierarchies                                                                               │
│   Other Hierarchies                                                                              │
│ Hierarchy                   Category                                                             │
│ An optional reporting hierarchy of what this business sells or stocks, under a name of its own.  │
│ Plenty of businesses never need one — items can always stay unassigned.                          │
│ New Hierarchy                                                 Name of the hierarchy              │
│ Start from                  Empty                                                                │
│   + New Hierarchy                                                                                │
│   [Bulk Lengths]                                                                                 │
│   [Complete Units]                                                                               │
│   [Frame Assemblies]                                                                             │
│   [Hardware & Fittings]                                                                          │
│   [Raw Materials]                                                                                │
│ New top-level value                                                                              │
│ New value                                                     New value                          │
│   Create                                                                                         │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

**Other Hierarchies** --- every hierarchy, among them **Process**, the production stage of each item:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Business Structure                                                                               │
│ Add locations, divisions, item categories and other hierarchies to your current business, and    │
│ move things between them — the same screens as Locations, Hierarchies & Products and Inventory   │
│ Catalog, in one graphical view.                                                                  │
│ Tutorial Window & Door Manufacturing — Actual                                                    │
│   Org Chart                                                                                      │
│   Item Hierarchies                                                                               │
│ ❯ Other Hierarchies                                                                              │
│ Every reporting hierarchy of your business, of its items or of its locations — region, bottle    │
│ size, storage.                                                                                   │
│ Hierarchies                                                                                      │
│   [Category (Items)]                                                                             │
│     Bulk Lengths                                                                                 │
│     Complete Units                                                                               │
│     Frame Assemblies                                                                             │
│     Hardware & Fittings                                                                          │
│     Raw Materials                                                                                │
│   [Division (Locations)]                                                                         │
│     Production                                                                                   │
│     Warehousing                                                                                  │
│   [Process (Items)]                                                                              │
│     Cutting                                                                                      │
│     Framing & Lock Fitting                                                                       │
│   … 2 more                                                                                       │
│ New Hierarchy                                                                                    │
│ New Hierarchy                                                 Hierarchy name, e.g. Storage       │
│ Type                                                                                             │
│   Create                                                                                         │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## Purchasing

Each screen is shown as it first opens; this chapter posts nothing.

**Purchase** (on account, from one of this business's providers):

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ AP Purchase                                                                                      │
│ A purchase from a provider on credit — debits an expense or asset account, credits their         │
│ Accounts Payable balance.                                                                        │
│ Tutorial Window & Door Manufacturing — Actual                                                    │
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

**Cash Purchase** --- its location is one of this manufacturer's three:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Cash Purchase                                                                                    │
│ A purchase from the 'Cash' provider — posted exactly like any on-account purchase, then paid off │
│ in full the same instant, so the balance is real even if only for a moment. Choose any real      │
│ location to receive stock at, including a warehouse — possibly the start of a real wholesale     │
│ channel.                                                                                         │
│ Tutorial Window & Door Manufacturing — Actual — Provider: Cash                                   │
│ Date                                                                                             │
│ Receive at location       Factory                                                                │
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

**Purchase Order**:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Purchase Order                                                                                   │
│ Commits to buying from a provider — memo only, no real ledger effect until a Stock Receipt       │
│ fulfills it (all or item).                                                                       │
│ Tutorial Window & Door Manufacturing — Actual                                                    │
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

**Payment** (to a provider; once one is chosen, their invoices with something outstanding are listed to allocate the payment to):

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ AP Payment                                                                                       │
│ A payment to a provider — debits their Accounts Payable balance, credits Cash and Bank.          │
│ Tutorial Window & Door Manufacturing — Actual                                                    │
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

**AR Sale** (the menu's **Sale** link):

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ AR Sale                                                                                          │
│ A sale to a customer on credit — debits their Accounts Receivable balance, credits Sales         │
│ Revenue.                                                                                         │
│ Tutorial Window & Door Manufacturing — Actual                                                    │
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

**Cash Sale** --- the same three locations to dispatch from:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Cash Sale                                                                                        │
│ A sale to the 'Cash' customer — posted exactly like any on-account sale, then paid off in full   │
│ the same instant, so the balance is real even if only for a moment. Choose any real location to  │
│ dispatch from, including a warehouse — possibly the start of a real wholesale channel. The       │
│ everyday retail register is the real POS Terminal; this is the same real mechanism for a larger, │
│ non-register sale.                                                                               │
│ Tutorial Window & Door Manufacturing — Actual — Customer: Cash                                   │
│ Date                                                                                             │
│ Dispatch from location    Factory                                                                │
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

**Customers**:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Customers                                                                                        │
│ Tutorial Window & Door Manufacturing — Actual                                                    │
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

This manufacturer has no retail location --- its three locations are a factory floor and two stores --- so the register has no store to choose:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ POS Terminal                                                                                     │
│ Tutorial Window & Door Manufacturing — Actual                                                    │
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

## Sales and Margin

This manufacturer's sales, by the axes it has:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Sales and Margin                                                                                 │
│ Sales against their cost of goods sold, broken down by any two of Item, Category, Location and   │
│ the business's own hierarchies. Drag a field into Rows or Columns (⇄ swaps them); in each row    │
│ the margin is shaded from the weakest (red) to the strongest (green) — click a heading, such as  │
│ Sales, to shade by it instead — an item's under-performing and excellent locations, or a         │
│ location's best and worst items.                                                                 │
│ From                                        blank: all time                                      │
│ To                                          blank: all time                                      │
│ Rows                ❯ Item                                                                       │
│ Columns             Location                                                                     │
│ Total   Sales 41 610.00   COGS 19 862.00   Margin 21 748.00                                      │
│                                                                                                  │
│ Cost of Goods Sold                                                                               │
│                            Sales 0.00   COGS 19 862.00   Margin (19 862.00)   Margin % —         │
│ Sales Revenue                                                                                    │
│                            Sales 41 610.00   COGS 0.00   Margin 41 610.00   Margin % 100.0%      │
│                                                                                                  │
│ Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu         │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## Year End Close

As it opens, before anything is proposed:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Year End Close                                                                                   │
│ A real, one-time close: zeros every real income and expense account, posting the real, net       │
│ difference into a real equity account as one, single, balanced entry.                            │
│ Real balance-sheet accounts — Cash, Inventory, Accounts Receivable/Payable, and every other real │
│ asset/liability — are never touched by this process at all. Their real, ending balance simply    │
│ carries forward as-is, automatically becoming the new period's own opening balance, since a real │
│ balance-sheet account is a genuine, persistent running total, not something that resets each     │
│ period the way income and expense do.                                                            │
│ Tutorial Window & Door Manufacturing — Actual                                                    │
│ Reporting Period            ❯ Pick a period…                                                     │
│ As of date                                          blank keeps 2026-11-29                       │
│ Retained earnings account   Owner's Equity                                                       │
│ Close the books                                                                                  │
│ Nothing posts yet — the next step shows the real, proposed general journal entry for you to      │
│ review, before anything is actually closed.                                                      │
│   Preview the close                                                                              │
│ Roll over to a new period                                                                        │
│ Carries every real, non-zero Balance Sheet account — Cash, Inventory, Accounts                   │
│ Receivable/Payable, and every other real asset/liability/equity — forward into a new ledger as   │
│ that ledger's own opening balance, as of the date above. Run this after closing the books above, │
│ since a real rollover should only ever carry forward real Balance Sheet accounts once            │
│ Income/Expense have already been closed into Retained Earnings.                                  │
│ New ledger                  + New ledger…                                                        │
│ New ledger name                                     New ledger name                              │
│   Resolve opening balances                                                                       │
│ Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu         │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

