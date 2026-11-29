# Chapter 5b --- The Project Builder, in the Terminal

Chapter 5 told the story of a third kind of business, **Tutorial Dwelling Construction**: a builder that sells a whole project, built from labour and hired equipment as well as materials, each project costed against a Profit Center of its own. This chapter shows that same business in the terminal (text) user interface, `tui/`, whose screens are made from the same descriptions as the web app's (Chapter 3b explains how the terminal is moved around: ↓ and Enter to the next field, ↑ to the previous, I to add, Delete to remove, Escape back to the Menu).

Every transcript below is real text, captured from the running terminal program --- never hand-typed --- against the business the Chapter 5 tutorial builds (created fresh by `shared-fixtures/project-builder-tutorial-steps.csv`, run through the backend directly), by `backend/scripts/capture-project-builder-tui-transcripts.ts`, run by `make tutorial-section-user-manual-project-builder-tui`. Each screen is shown as it first opens; nothing is posted, so the figures are those the tutorial leaves.

By the end of the tutorial the business has:

- one storage location, **Site Store**, holding the materials bought in for the jobs (concrete footings and a timber frame kit);
- three employees, **Jordan Smith** (site management), **Casey Brown** (licensed electrician) and **Morgan Lee** (framing and general labour), each with their own hourly wage;
- two accepted projects, **123 Oak St** for Oak St Family Trust and **456 River Road** for Riverside Developments, quoted from the same Medium Dwelling prototype at 36 300.00 each and starting in January 2027;
- the labour and plant each project has cost so far, posted to that project's own Profit Center: 32 000.00 for 123 Oak St, 37 000.00 for 456 River Road.

## Logging in, and choosing a Profit Center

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

This business has Profit Centers --- one per accepted project --- so the session page asks for one as well as the business, ledger and language. **(none)** works across the whole business, as every screen below does:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Choose a business, ledger, and language                                                          │
│ Pick which business you're working in, which ledger — “Actual” is the real books; anything else  │
│ is a separate, isolated scenario — and which language the interface displays in.                 │
│                                                                                                  │
│ Business                    ❯ Tutorial Dwelling Construction                                     │
│ Ledger                      Actual                                                               │
│ Profit Center               (none)                                                               │
│ Language                    English                                                              │
│   Continue                                                                                       │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## The Menu

The same live menu as the web app's sidebar, its sections listed; Enter on one lists its links:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Menu — Tutorial Dwelling Construction                                                            │
│ Every screen of this business, by section.                                                       │
│ Tutorial Dwelling Construction — Actual                                                          │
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

## Business Structure

Site Store, and the three employees, not yet in any department --- this builder keeps its structure simple:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Business Structure                                                                               │
│ Add locations, divisions, item categories and other hierarchies to your current business, and    │
│ move things between them — the same screens as Locations, Hierarchies & Products and Inventory   │
│ Catalog, in one graphical view.                                                                  │
│ Tutorial Dwelling Construction — Actual                                                          │
│ Org Chart                                                                                        │
│ Where this business physically operates, and who works there — locations and their groups,       │
│ departments, and employees, all in one chart. Add as many as you like, or skip this entirely and │
│ come back to it later from the Locations and Employees screens.                                  │
│ New Hierarchy                                                 Name of the hierarchy              │
│ Start from                  Empty                                                                │
│   + New Hierarchy                                                                                │
│   Unassigned                                                                                     │
│     Site Store  (Location)                                                                       │
│   Unassigned (no department)                                                                     │
│     Casey Brown  (Employee)                                                                      │
│     Jordan Smith  (Employee)                                                                     │
│     Morgan Lee  (Employee)                                                                       │
│ New Location                                                                                     │
│ Location name                                                                                    │
│ City                                                                                             │
│ Location type               Retail                                                               │
│ Bottle capacity (optional)                                                                       │
│ Carton capacity (optional)                                                                       │
│   Create Location                                                                                │
│ New Department                                                                                   │
│ New Department                                                Department name, e.g. Sales        │
│   Create                                                                                         │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## The crew

**Employee Directory** lists the employees, customers and providers (Statewide Building Supplies is the builder's supplier). Choosing an employee shows their contact details and their pay: Jordan Smith, the site manager, is paid 60.00 an hour, the rate their clocked hours on a project are costed at (Casey Brown, the licensed electrician, 90.00; Morgan Lee, framing and general labour, 50.00). Their addresses, phones and contact people are below, I adding one:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Contacts                                                                                         │
│ Tutorial Dwelling Construction — Actual                                                          │
│ Current balance: 0.00 — no credit limit set.                                                     │
│ Employees, customers, providers, and manufacturers — all stored the same way, as entities with   │
│ contact details. Customers and providers are created automatically the first time they're used   │
│ on an AR Sale or AP Purchase; employees and manufacturers don't have that yet, so for now they   │
│ need to exist first via the Structured Editor before contact details can be added here. The same │
│ real person can appear in more than one list — an employee who's also a customer is two separate │
│ entities, one per role, not a special case this screen tries to unify.                           │
│ Employees                                                                                        │
│   Casey Brown                                                                                    │
│ ❯ Jordan Smith                                                                                   │
│   Morgan Lee                                                                                     │
│ Customers                                                                                        │
│ None yet.                                                                                        │
│ Providers                                                                                        │
│   Cash                                                                                           │
│   Statewide Building Supplies                                                                    │
│ Manufacturers                                                                                    │
│ None yet.                                                                                        │
│ Jordan Smith                                                                                     │
│ Email                                                         optional                           │
│ Payment terms (days)                                          e.g. 30 — leave blank if not yet s │
│ Credit limit                                                  e.g. 5000.00 — leave blank for no  │
│ Wage per hour               60.00                             e.g. 28.50 — an hourly employee    │
│ Salary per year                                               e.g. 88000.00 — a salaried employe │
│ Language (for printed       (use the business default)                                           │
│ documents)                                                                                       │
│   Save                                                                                           │
│ Addresses                                                                                        │
│   No addresses yet — press I to add one.                                                         │
│ Phone numbers                                                                                    │
│   No phone numbers yet — press I to add one.                                                     │
│ Contacts                                                                                         │
│   No contacts yet — press I to add one.                                                          │
│                                                                                                  │
│ History                                                                                          │
│ No activity yet.                                                                                 │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## Clocking in to a project

**Projects** (under Projects & Jobs) is where an employee clocks in to a project and out again: choose the employee and the project (each project's own expense account), then **Clock in**; once an employee is clocked in, the screen offers **Clock out**, which posts the hours worked, at the employee's own rate, to that project. (The tutorial clocks its plant --- the excavator, the tower crane, the scaffolding --- in and out the same way, at each one's own hourly rate, through the backend: this screen clocks employees only.)

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Projects                                                                                         │
│ Clocking in is placing a real, standing order for an employee's own product — their time, at     │
│ their own real price per hour. Clocking out completes its real delivery, rendering the hours     │
│ worked genuinely due for payment.                                                                │
│ Tutorial Dwelling Construction — Actual                                                          │
│ Employee                    ❯ Select employee...                                                 │
│                               Casey Brown                                                        │
│                               Jordan Smith                                                       │
│                               Morgan Lee                                                         │
│                                                                                                  │
│ Enter next / choose · ↑ previous · I add · Delete remove · Escape back                           │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## The materials

**Inventory Listing**: what Site Store holds. Min, max and reorder levels are listed after the stock; Enter edits the one highlighted:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Inventory Listing                                                                                │
│ Every item at every location that carries real stock — what you have, and where. Min, max, and   │
│ reorder levels are editable directly here — change a value and it saves as soon as you leave the │
│ field.                                                                                           │
│ Tutorial Dwelling Construction                                                                   │
│ No group                                             2                                           │
│   Site Store  Adelaide                               2                                           │
│     Item               On hand  Min  Max  Reorder level                                          │
│     Concrete Footings        1                                                                   │
│     Timber Frame Kit         1                                                                   │
│                                                                                                  │
│ ❯ Site Store / Concrete Footings — Min:                                                          │
│   Site Store / Concrete Footings — Max:                                                          │
│   Site Store / Concrete Footings — Reorder level:                                                │
│   Site Store / Timber Frame Kit — Min:                                                           │
│   Site Store / Timber Frame Kit — Max:                                                           │
│   Site Store / Timber Frame Kit — Reorder level:                                                 │
│                                                                                                  │
│                                                                                                  │
│ Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu         │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## The books

**Trial Balance** as of today: the owner's capital, the materials bought, and each project's labour and plant, in balance. The two projects' quoted prices are not here yet: each is recorded on its project's start date, in January 2027:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Trial Balance                                                                                    │
│ Every account with a posted balance, split into its debit or credit column. Any ledger in        │
│ Tutorial Dwelling Construction should balance — Actual, or any proposed budget.                  │
│ Ledger              ❯ Actual                                                                     │
│                       Budget 2026-27                                                             │
│ As of date                                  blank keeps 2026-11-29                               │
│ Home currency                                                                                    │
│ Account Number  Account                              Debit     Credit                            │
│                 123 Oak St — Labour & Plant      32 000.00                                       │
│                 456 River Road — Labour & Plant  37 000.00                                       │
│                 Cash and Bank                               35 000.00                            │
│                 Concrete Footings                 4 000.00                                       │
│                 Owner's Equity                              50 000.00                            │
│                 Timber Frame Kit                 12 000.00                                       │
│                 Subtotal                         85 000.00  85 000.00                            │
│                                                                                                  │
│                                                                                                  │
│                                                                                                  │
│ ✓ Balanced                                                                                       │
│ Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu         │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

**Balance Sheet** as of today --- the builder has spent more than the owner put in, so Cash and Bank is overdrawn, and this year's earnings so far are the projects' costs:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Balance Sheet                                                                                    │
│ For Actual only.                                                                                 │
│ As of date          2027-06-30              blank keeps 2026-11-29                               │
│ Assets                                                                                           │
│                          Debit       Credit                                                      │
│ Cash and Bank                   (35 000.00)                                                      │
│ Inventory            16 000.00                                                                   │
│   Concrete Footings   4 000.00                                                                   │
│   Timber Frame Kit   12 000.00                                                                   │
│ Accounts Receivable  72 600.00                                                                   │
│ Total Assets         53 600.00                                                                   │
│                                                                                                  │
│ Liabilities                                                                                      │
│                    Debit  Credit                                                                 │
│ None                                                                                             │
│ Total Liabilities                                                                                │
│                                                                                                  │
│ Equity                                                                                           │
│                        Debit     Credit                                                          │
│ Owner's Equity                50 000.00                                                          │
│ Current Year Earnings          3 600.00                                                          │
│ Total Equity                  53 600.00                                                          │
│                                                                                                  │
│ Total Liabilities + Equity  53 600.00                                                            │
│                                                                                                  │
│                                                                                                  │
│                                                                                                  │
│ ✓ Assets = Liabilities + Equity                                                                  │
│ Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu         │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

The same Balance Sheet as of **2027-06-30**, typed into its as-of date: by then both projects have started, and what the two clients owe, 72 600.00, is under Accounts Receivable:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Balance Sheet                                                                                    │
│ For Actual only.                                                                                 │
│ As of date                                  blank keeps 2026-11-29                               │
│ Assets                                                                                           │
│                          Debit       Credit                                                      │
│ Cash and Bank                   (35 000.00)                                                      │
│ Inventory            16 000.00                                                                   │
│   Concrete Footings   4 000.00                                                                   │
│   Timber Frame Kit   12 000.00                                                                   │
│ Total Assets                    (19 000.00)                                                      │
│                                                                                                  │
│ Liabilities                                                                                      │
│                    Debit  Credit                                                                 │
│ None                                                                                             │
│ Total Liabilities                                                                                │
│                                                                                                  │
│ Equity                                                                                           │
│                              Debit     Credit                                                    │
│ Owner's Equity                      50 000.00                                                    │
│ Current Year Earnings  (69 000.00)                                                               │
│ Total Equity           (19 000.00)                                                               │
│                                                                                                  │
│ Total Liabilities + Equity  (19 000.00)                                                          │
│                                                                                                  │
│                                                                                                  │
│                                                                                                  │
│ ✓ Assets = Liabilities + Equity                                                                  │
│ Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu         │
╰──────────────────────────────────────────────────────────────────────────────────────────────────╯
```

## Quoted price versus cost

**Profit and Loss**, over all time: the whole business first, then each project's own Profit Center, then the sales. The two quotes together come to 72 600.00; the projects have cost 69 000.00 so far --- 123 Oak St 32 000.00, 456 River Road, the one whose crew and excavator were pushed back by the double-booking, 37 000.00:

```
sql-ledger-ts — text user interface
╭──────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Profit and Loss                                                                                  │
│ A P&L statement, in the same vertical, drillable layout as the original — but broken down by two │
│ independent, nested hierarchies at once. Pick what each level breaks down by, or narrow either   │
│ one down to a single value directly.                                                             │
│ Outer hierarchy     ❯ Consolidated                                                               │
│                       Location                                                                   │
│ Inner hierarchy     Item                                                                         │
│ From                                        blank: all time                                      │
│ To                                          blank: all time                                      │
│ Tutorial Dwelling Construction                                                                   │
│ (No location)                                 3 600.00                                           │
│                                             Debit     Credit                                     │
│   Income from Retail Sales of Goods                                                              │
│                                                                                                  │
│   Sales Revenue                                    72 600.00                                     │
│                                                                                                  │
│   Total                                            72 600.00                                     │
│                                                                                                  │
│   Less Costs of Goods Sold                                                                       │
│                                                                                                  │
│   None                                                                                           │
│                                                                                                  │
│   Total                                      0.00                                                │
│                                                                                                  │
│   Less Other Direct Operating Expenses                                                           │
│                                                                                                  │
│   123 Oak St — Profit Center            32 000.00                                                │
│     123 Oak St — Labour & Plant         32 000.00                                                │
│   456 River Road — Profit Center        37 000.00                                                │
│     456 River Road — Labour & Plant     37 000.00                                                │
│                                                                                                  │
│   Total                                 69 000.00                                                │
│                                                                                                  │
│   Total Profit/(Loss)                               3 600.00                                     │
│                                                                                                  │
│   123 Oak St                               (32 000.00)                                           │
│                                               Debit       Credit                                 │
│     Income from Retail Sales of Goods                                                            │
│                                                                                                  │
│     None                                                                                         │
│                                                                                                  │
│     Total                                                   0.00                                 │
│                                                                                                  │
│     Less Costs of Goods Sold                                                                     │
│                                                                                                  │
│     None                                                                                         │
│                                                                                                  │
│     Total                                      0.00                                              │
│                                                                                                  │
│     Less Other Direct Operating Expenses                                                         │
│                                                                                                  │
│     123 Oak St — Profit Center            32 000.00                                              │
│       123 Oak St — Labour & Plant         32 000.00                                              │
│                                                                                                  │
│     Total                                 32 000.00                                              │
│                                                                                                  │
│     Total Profit/(Loss)                              (32 000.00)                                 │
│                                                                                                  │
│   456 River Road                           (37 000.00)                                           │
│                                               Debit       Credit                                 │
│     Income from Retail Sales of Goods                                                            │
│                                                                                                  │
│     None                                                                                         │
│                                                                                                  │
│     Total                                                   0.00                                 │
│                                                                                                  │
│     Less Costs of Goods Sold                                                                     │
│                                                                                                  │
│     None                                                                                         │
│                                                                                                  │
│     Total                                      0.00                                              │
│                                                                                                  │
│     Less Other Direct Operating Expenses                                                         │
│                                                                                                  │
│     456 River Road — Profit Center        37 000.00                                              │
│       456 River Road — Labour & Plant     37 000.00                                              │
│                                                                                                  │
│     Total                                 37 000.00                                              │
│                                                                                                  │
│     Total Profit/(Loss)                              (37 000.00)                                 │
│                                                                                                  │
│   Sales Revenue                              72 600.00                                           │
│                                           Debit     Credit                                       │
│     Income from Retail Sales of Goods                                                            │
│                                                                                                  │
│     Sales Revenue                                72 600.00                                       │
│                                                                                                  │
│     Total                                        72 600.00                                       │
│                                                                                                  │
│     Less Costs of Goods Sold                                                                     │
│                                                                                                  │
│     None                                                                                         │
│                                                                                                  │
│     Total                                  0.00                                                  │
│                                                                                                  │
│     Less Other Direct Operating Expenses                                                         │
│                                                                                                  │
│     None                                                                                         │
│                                                                                                  │
│     Total                                  0.00                                                  │
│                                                                                                  │
│     Total Profit/(Loss)                          72 600.00                                       │
│                                                                                                  │
│ Total Profit/(Loss)  3 600.00                                                                    │
│                                                                                                  │
│                                                                                                  │
│                                                                                                  │
│                                                                                                  │
```

## What this chapter does not show

Chapter 5's Plant, Skills and Project Proposal Prototypes --- and instantiating and accepting a proposal from one --- are set up by the tutorial through the backend directly; no screen, on the web or in the terminal, edits them yet. The figures above are what that setup leaves.
