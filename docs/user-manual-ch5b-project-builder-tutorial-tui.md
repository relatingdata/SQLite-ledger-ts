# Chapter 5b --- The Project Builder, in the Terminal

Chapter 5 told the story of a third kind of business, **Tutorial Dwelling Construction**: a builder that sells a whole project, built from labour and hired equipment as well as materials, each project costed against a Profit Center of its own. This chapter shows that same business in the terminal (text) user interface, `tui/`, which is the web app's own pages drawn in a terminal, used as in the browser (Chapter 3b).

Every transcript below is real text, captured from the running terminal program --- never hand-typed --- against the business the Chapter 5 tutorial builds (created fresh by `shared-fixtures/project-builder-tutorial-steps.csv`, run through the backend directly), by `backend/scripts/capture-project-builder-tui-transcripts.ts`, run by `make tutorial-section-user-manual-project-builder-tui`. Each screen is shown as it first opens; nothing is posted, so the figures are those the tutorial leaves.

By the end of the tutorial the business has:

- one storage location, **Site Store**, holding the materials bought in for the jobs (concrete footings and a timber frame kit);
- three employees, **Jordan Smith** (site management), **Casey Brown** (licensed electrician) and **Morgan Lee** (framing and general labour), each with their own hourly wage;
- two accepted projects, **123 Oak St** for Oak St Family Trust and **456 River Road** for Riverside Developments, quoted from the same Medium Dwelling prototype at 36 300.00 each and starting in January 2027;
- the labour and plant each project has cost so far, posted to that project's own Profit Center: 32 000.00 for 123 Oak St, 37 000.00 for 456 River Road.

## Logging in, and choosing a Profit Center

\begingroup\fontsize{4.8}{5.6}\selectfont

```
  ╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
  │                                                                                                                                                            │
  │   Better Brighter Multi-Ledger                                                                                                                             │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                       ╭ Log in ────────────────────────────────────╮                                                       │
  │                                                       │                                            │                                                       │
  │                                                       │    ╭──────────────────────────────────╮    │                                                       │
  │                                                       │    │                                  │    │                                                       │
  │                                                       │    │   Welcome to                     │    │                                                       │
  │                                                       │    │   Better Brighter Multi‑Ledger   │    │                                                       │
  │                                                       │    │   — please log in.               │    │                                                       │
  │                                                       │    │                                  │    │                                                       │
  │                                                       │    │                                  │    │                                                       │
  │                                                       │    ╰──────────────────────────────────╯    │                                                       │
  │                                                       │                                            │                                                       │
  │                                                       │               ╭ Language ─╮                │                                                       │
  │                                                       │               │ English ▾ │                │                                                       │
  │                                                       │               ╰───────────╯                │                                                       │
  │                                                       │                                            │                                                       │
  │                                                       │                                            │                                                       │
  │                                                       │    ╭ Username ────────────────────────╮    │                                                       │
  │                                                       │    │                                  │    │                                                       │
  │                                                       │    ╰──────────────────────────────────╯    │                                                       │
  │                                                       │                                            │                                                       │
  │                                                       │    ╭ Password ────────────────────────╮    │                                                       │
  │                                                       │    │                                  │    │                                                       │
  │                                                       │    ╰──────────────────────────────────╯    │                                                       │
  │                                                       │                                            │                                                       │
  │                                                       │    ╭──────────────────────────────────╮    │                                                       │
  │                                                       │    │              Log in              │    │                                                       │
  │                                                       │    ╰──────────────────────────────────╯    │                                                       │
  │                                                       │                                            │                                                       │
  │                                                       ╰────────────────────────────────────────────╯                                                       │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

\endgroup

This business has Profit Centers --- one per accepted project --- so the session page asks for one as well as the business, ledger and language. **(none)** works across the whole business, as every screen below does:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
  ╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
  │                                                                                                                                                            │
  │   Better Brighter Multi-Ledger                                                                                                                             │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                ╭ Choose a business, ledger, and language ─────────────────╮                                                │
  │                                                │                                                          │                                                │
  │                                                │   ╭──────────────────────────────────────────────────╮   │                                                │
  │                                                │   │                                                  │   │                                                │
  │                                                │   │   Pick which business you're working in, which   │   │                                                │
  │                                                │   │   ledger — “Actual” is the real books;           │   │                                                │
  │                                                │   │   anything else is a separate, isolated          │   │                                                │
  │                                                │   │   scenario — and which language the interface    │   │                                                │
  │                                                │   │   displays in.                                   │   │                                                │
  │                                                │   │                                                  │   │                                                │
  │                                                │   │                                                  │   │                                                │
  │                                                │   ╰──────────────────────────────────────────────────╯   │                                                │
  │                                                │                                                          │                                                │
  │                                                │           ╭ Business ───────────────────────╮            │                                                │
  │                                                │           │ Tutorial Dwelling Construction  │            │                                                │
  │                                                │           ╰─────────────────────────────────╯            │                                                │
  │                                                │                                                          │                                                │
  │                                                │                   ╭ Ledger ──────────╮                   │                                                │
  │                                                │                   │ Actual ▾         │                   │                                                │
  │                                                │                   ╰──────────────────╯                   │                                                │
  │                                                │                                                          │                                                │
  │                                                │    ╭ Profit Center ──────────────────╮  ╭ Language ─╮    │                                                │
  │                                                │    │ (none) ▾                        │  │ English ▾ │    │                                                │
  │                                                │    ╰─────────────────────────────────╯  ╰───────────╯    │                                                │
  │                                                │                                                          │                                                │
  │                                                │                                                          │                                                │
  │                                                │   ╭──────────────────────────────────────────────────╮   │                                                │
  │                                                │   │                     Continue                     │   │                                                │
  │                                                │   ╰──────────────────────────────────────────────────╯   │                                                │
  │                                                │                                                          │                                                │
  │                                                ╰──────────────────────────────────────────────────────────╯                                                │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  │                                                                                                                                                            │
  ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

\endgroup

## The home page

The same menu as the web app's, its sections across the top bar:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Dwelling Construction -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Welcome, admin ────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                                   ╭───────────────────────────────────────────────────╮                                    │
 │                               │                                   │                                                   │                                    │
 │  GENERAL LEDGER               │                                   │   Choose where to go from the menu on the left.   │                                    │
 │     General Journal           │                                   │                                                   │                                    │
 │     Journal Entries           │                                   ╰───────────────────────────────────────────────────╯                                    │
 │     ⚠Reconciliation           │                                                                                                                            │
 │     ⚠FX Adjustment            │                                                                                                                            │
 │     Trial Balance             │                                                                                                                            │
 │     Balance Sheet             │                                                                                                                            │
 │     Profit and Loss           │                                                                                                                            │
 │     New Stock on Hand         │                                                                                                                            │
 │     Compare Ledgers           │                                                                                                                            │
 │     Accounting Periods        │                                                                                                                            │
 │     Year End Close            │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ╰──────────────────────────────
```

\endgroup

## Business Structure

Site Store, and the three employees, not yet in any department --- this builder keeps its structure simple:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Dwelling Construction -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Business Structure ────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                           ╭───────────────────────────────────────────────────────────────────╮                            │
 │                               │                           │                                                                   │                            │
 │  CONFIGURATION                │                           │        Add locations, divisions, item categories and other        │                            │
 │     Entity Tree               │                           │   hierarchies to your current business, and move things between   │                            │
 │     Structured Editor         │                           │   them — the same screens as Locations, Hierarchies & Products    │                            │
 │     ⚠Chart of Accounts        │                           │           and Inventory Catalog, in one graphical view.           │                            │
 │     New Business              │                           │                                                                   │                            │
 │     Business Setup            │                           ╰───────────────────────────────────────────────────────────────────╯                            │
 ││    Business Structure        │                                    Org Chart     Item Hierarchies     Other Hierarchies                                    │
 │     Business Configuration    │                                  ───────────── ──────────────────── ─────────────────────                                  │
 │     Report                    │                                                                                                                            │
 │     Users                     │                                  ────────────────────────────────────────────────────────                                  │
 │     Warehouses                │          ╭─────────────────────────────────────────────────────────────────────────────────────────────────────╮           │
 │     ⚠Bank Accounts            │          │                                                                                                     │           │
 │     ⚠Taxes                    │          │                                             Hierarchy:                                              │           │
 │     ⚠Currencies               │          │                                                                                                     │           │
 │     ⚠Exchange Rates           │          │                                                                                                     │           │
 │────────────────────────────── │          │   ╭────────────────────────────────────────────────────────────────────╮                            │           │
 │     HIERARCHIES               │          │   │                                                                    │                            │           │
 │     Hierarchies & Products    │          │   │   Where this business physically operates, and who works there —   │                            │           │
 │     Vocabulary                │          │   │   locations and their groups, departments, and employees, all in   │                            │           │
 │     Translations              │          │   │   one chart. Add as many as you like, or skip this entirely and    │                            │           │
 │                               │          │   │       come back to it later from the Locations and Employees       │                            │           │
 │                               │          │   │                              screens.                              │                            │           │
 │                               │          │   │                                                                    │                            │           │
 │                               │          │   ╰────────────────────────────────────────────────────────────────────╯                            │           │
 │                               │          │   ╭ New Hierarchy ──────────────────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │ Name of the hierarchy                                                                       │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │                                                                                                     │           │
 │                               │          │   ╭ Start from ─────────────────────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │ Empty ▾                                                                                     │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │                                                                                                     │           │
 │                               │          │   ╭─────────────────────────────────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │                                       + New Hierarchy                                       │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │   ╭─────────────────────────────────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │   ╭──────────────────────╮                                ╭──────────────────────╮          │   │           │
 │                               │          │   │   │ UNASSIGNED           │                                │ UNASSIGNED           │          │   │           │
 │                               │          │   │   │ Unassigned           │                                │ Unassigned (no department)      │   │           │
 │                               │          │   │   ╰──────────────────────╯                                ╰──────────────────────╯          │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │   ╭──────────────────────╮    ╭──────────────────────╮    ╭──────────────────────╮    ╭──   │   │           │
 │                               │          │   │   │ LOCATION             │    │ EMPLOYEE             │    │ EMPLOYEE             │    │ E   │   │           │
 │                               │          │   │   │ Site Store           │    │ Casey Brown          │    │ Jordan Smith         │    │ M   │   │           │
 │                               │          │   │   ╰──────────────────────╯    ╰──────────────────────╯    ╰──────────────────────╯    ╰──   │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │   Select a box, then press Delete to remove it. Locations, their groups and Departments delete      │           │
 │                               │          │   here; Employees are only (re)assigned here — see the Employees screen to add or remove one.       │           │
 │                               │          │                                                                                                     │           │
 │                               │          │   New Location                                                                                      │           │
 │                               │          │   ╭ Location name ──────────────────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │                                                                                                     │           │
 │                               │          │   ╭ City ───────────────────────────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │                                                                                                     │           │
 │                               │          │   ╭ Location type ──────────────────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │ Retail ▾                                                                                    │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │                                                                                                     │           │
 │                               │          │   ╭ Bottle capacity (optional) ─────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │                                                                                                     │           │
 │                               │          │   ╭ Carton capacity (optional) ─────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │                                                                                                     │           │
 │                               │          │   ╭─────────────────────────────────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │                                       Create Location                                       │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │   New Department                                                                                    │           │
 │                               │          │   ╭ New Department ─────────────────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │ Department name, e.g. Sales                                                                 │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │                                                                                                     │           │
 │                               │          │   ╭─────────────────────────────────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │                                           Create                                            │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │                                                                                                     │           │
 │                               │          │                                                                                                     │           │
 │                               │          ╰─────────────────────────────────────────────────────────────────────────────────────────────────────╯           │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ╰──────────────────────────────
```

\endgroup

## The crew

**Employee Directory** lists the employees, customers and providers (Statewide Building Supplies is the builder's supplier). Choosing one (shown here before any is chosen) shows their contact details and their pay: Jordan Smith, the site manager, is paid 60.00 an hour, the rate their clocked hours on a project are costed at (Casey Brown, the licensed electrician, 90.00; Morgan Lee, framing and general labour, 50.00). Their addresses, phones and contact people are below them:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Dwelling Construction -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Contacts ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                           ╭───────────────────────────────────────────────────────────────────╮                            │
 │                               │                           │                                                                   │                            │
 │  INVENTORY                    │                           │     Employees, customers, providers, and manufacturers — all      │                            │
 │     Providers                 │                           │      stored the same way, as entities with contact details.       │                            │
 ││    Manufacturers             │                           │    Customers and providers are created automatically the first    │                            │
 │     Inventory Catalog         │                           │   time they're used on an AR Sale or AP Purchase; employees and   │                            │
 │     Inventory Listing         │                           │    manufacturers don't have that yet, so for now they need to     │                            │
 │     Inventory and Storage     │                           │   exist first via the Structured Editor before contact details    │                            │
 │     Stock Take                │                           │    can be added here. The same real person can appear in more     │                            │
 │     Write-offs & Expiration   │                           │     than one list — an employee who's also a customer is two      │                            │
 │                               │                           │     separate entities, one per role, not a special case this      │                            │
 │                               │                           │                      screen tries to unify.                       │                            │
 │                               │                           │                                                                   │                            │
 │                               │                           ╰───────────────────────────────────────────────────────────────────╯                            │
 │                               │   ╭ Employees ────────────────╮  ╭ Customers ────────────────╮  ╭ Providers ──────────────────────╮                        │
 │                               │   │                           │  │                           │  │                                 │                        │
 │                               │   │   Casey Brown             │  │                           │  │   Cash                          │                        │
 │                               │   │   Jordan Smith            │  │  None yet.                │  │   Statewide Building Supplies   │                        │
 │                               │   │   Morgan Lee              │  │                           │  │                                 │                        │
 │                               │   │                           │  │                           │  ╰─────────────────────────────────╯                        │
 │                               │   ╰───────────────────────────╯  ╰───────────────────────────╯                                                             │
 │                               │                                                                                                                            │
 │                               │   ╭ Manufacturers ────────────╮                                                                                            │
 │                               │   │                           │                                                                                            │
 │                               │   │                           │                                                                                            │
 │                               │   │  None yet.                │                                                                                            │
 │                               │   │                           │                                                                                            │
 │                               │   │                           │                                                                                            │
 │                               │   ╰───────────────────────────╯                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ╰──────────────────────────────
```

\endgroup

## Clocking in to a project

**Projects** (under Projects & Jobs) is where an employee clocks in to a project and out again: choose the employee and the project (each project's own expense account), then **Clock in**; once an employee is clocked in, the screen offers **Clock out**, which posts the hours worked, at the employee's own rate, to that project. (The tutorial clocks its plant --- the excavator, the tower crane, the scaffolding --- in and out the same way, at each one's own hourly rate, through the backend: this screen clocks employees only.)

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Dwelling Construction -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Projects ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                           ╭───────────────────────────────────────────────────────────────────╮                            │
 │                               │                           │                                                                   │                            │
 │  PROJECTS & JOBS              │                           │       Clocking in is placing a real, standing order for an        │                            │
 ││    ⚠Projects                 │                           │   employee's own product — their time, at their own real price    │                            │
 │     ⚠Jobs                     │                           │   per hour. Clocking out completes its real delivery, rendering   │                            │
 │                               │                           │            the hours worked genuinely due for payment.            │                            │
 │                               │                           │                                                                   │                            │
 │                               │                           ╰───────────────────────────────────────────────────────────────────╯                            │
 │                               │                                                  ╭ Employee ────────────╮                                                  │
 │                               │                                                  │ Select employee... ▾ │                                                  │
 │                               │                                                  ╰──────────────────────╯                                                  │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ╰──────────────────────────────
```

\endgroup

## The materials

**Inventory Listing**: what Site Store holds. with its min, max and reorder levels:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Dwelling Construction -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Inventory Listing ─────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                           ╭────────────────────────────────────────────────────────────────────╮                           │
 │                               │                           │                                                                    │                           │
 │  INVENTORY                    │                           │    Every item at every location that carries real stock — what     │                           │
 │     Providers                 │                           │   you have, and where. Min, max, and reorder levels are editable   │                           │
 │     Manufacturers             │                           │     directly here — change a value and it saves as soon as you     │                           │
 │     Inventory Catalog         │                           │                          leave the field.                          │                           │
 ││    Inventory Listing         │                           │                                                                    │                           │
 │     Inventory and Storage     │                           ╰────────────────────────────────────────────────────────────────────╯                           │
 │     Stock Take                │          ╭─────────────────────────────────────────────────────────────────────────────────────────────────────╮           │
 │     Write-offs & Expiration   │          │                                                                                                     │           │
 │                               │          │    ▸  No group                                                                                 2    │           │
 │                               │          │    ─────────────────────────────────────────────────────────────────────────────────────────────    │           │
 │                               │          │                                                                                                     │           │
 │                               │          ╰─────────────────────────────────────────────────────────────────────────────────────────────────────╯           │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ╰──────────────────────────────
```

\endgroup

## The books

**Trial Balance** as of today: the owner's capital, the materials bought, and each project's labour and plant, in balance. The two projects' quoted prices are not here yet: each is recorded on its project's start date, in January 2027:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Dwelling Construction -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Trial Balance ─────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                            ╭──────────────────────────────────────────────────────────────────╮                            │
 │                               │                            │                                                                  │                            │
 │  GENERAL LEDGER               │                            │   Every account with a posted balance, split into its debit or   │                            │
 │     General Journal           │                            │   credit column. Any ledger in Tutorial Dwelling Construction    │                            │
 │     Journal Entries           │                            │         should balance — Actual, or any proposed budget.         │                            │
 │     ⚠Reconciliation           │                            │                                                                  │                            │
 │     ⚠FX Adjustment            │                            ╰──────────────────────────────────────────────────────────────────╯                            │
 ││    Trial Balance             │                           ╭ Ledger ──────────╮  ╭ As of date ──────────╮                                                   │
 │     Balance Sheet             │                           │ Actual ▾         │  │ 2026-12-05           │                                                   │
 │     Profit and Loss           │                           ╰──────────────────╯  ╰──────────────────────╯  Clear (show all time)                            │
 │     New Stock on Hand         │                                                                                                                            │
 │     Compare Ledgers           │   ╭ Home currency ─────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │     Accounting Periods        │   │                                                                                                                    │   │
 │     Year End Close            │   │    Account Number          Account                                            Debit            Credit              │   │
 │                               │   │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────   │   │
 │                               │   │                            123 Oak St — Labour & Plant                        32 000.00                            │   │
 │                               │   │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────   │   │
 │                               │   │                            456 River Road — Labour & Plant                    37 000.00                            │   │
 │                               │   │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────   │   │
 │                               │   │                            Cash and Bank                                                       35 000.00           │   │
 │                               │   │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────   │   │
 │                               │   │                            Concrete Footings                                  4 000.00                             │   │
 │                               │   │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────   │   │
 │                               │   │                            Owner's Equity                                                      50 000.00           │   │
 │                               │   │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────   │   │
 │                               │   │                            Timber Frame Kit                                   12 000.00                            │   │
 │                               │   │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────   │   │
 │                               │   │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────   │   │
 │                               │   │                            Subtotal                                           85 000.00        85 000.00           │   │
 │                               │   │                                                                                                                    │   │
 │                               │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │                               │                                                                                                                            │
 │                               │                                                         ✓ Balanced                                                         │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ╰──────────────────────────────
```

\endgroup

**Balance Sheet** as of today --- the builder has spent more than the owner put in, so Cash and Bank is overdrawn, and this year's earnings so far are the projects' costs:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Dwelling Construction -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Balance Sheet ─────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                                                  ╭──────────────────────╮                                                  │
 │                               │                                                  │                      │                                                  │
 │  GENERAL LEDGER               │                                                  │   For Actual only.   │                                                  │
 │     General Journal           │                                                  │                      │                                                  │
 │     Journal Entries           │                                                  ╰──────────────────────╯                                                  │
 │     ⚠Reconciliation           │                                      ╭ As of date ──────────╮                                                              │
 │     ⚠FX Adjustment            │                                      │ 2026-12-05           │                                                              │
 │     Trial Balance             │                                      ╰──────────────────────╯  Clear (show all time)                                       │
 ││    Balance Sheet             │                                                                                                                            │
 │     Profit and Loss           │                                                               ╭ Liabilities ──────────────────────────────────────────╮    │
 │     New Stock on Hand         │                                                               │                                                       │    │
 │     Compare Ledgers           │                                                               │                               Debit     Credit        │    │
 │     Accounting Periods        │                                                               │   ─────────────────────────────────────────────────   │    │
 │     Year End Close            │                                                               │    None                                               │    │
 │                               │                                                               │   ─────────────────────────────────────────────────   │    │
 │                               │                                                               │   ─────────────────────────────────────────────────   │    │
 │                               │                                                               │    Total Liabilities                                  │    │
 │                               │                                                               │                                                       │    │
 │                               │                                                               ╰───────────────────────────────────────────────────────╯    │
 │                               │                                                                                                                            │
 │                               │                                                               ╭ Equity ───────────────────────────────────────────────╮    │
 │                               │                                                               │                                                       │    │
 │                               │   ╭ Assets ───────────────────────────────────────────────╮   │                           Debit        Credit         │    │
 │                               │   │                                                       │   │   ─────────────────────────────────────────────────   │    │
 │                               │   │                      Debit        Credit              │   │    Owner's Equity                      50 000.00      │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │   ─────────────────────────────────────────────────   │    │
 │                               │   │    Cash and Bank                  (35 000.00)         │   │    Current Year Earnings  (69 000.00)                 │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │   ─────────────────────────────────────────────────   │    │
 │                               │   │    ▸ Inventory       16 000.00                        │   │   ─────────────────────────────────────────────────   │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │    Total Equity           (19 000.00)                 │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │                                                       │    │
 │                               │   │    Total Assets                   (19 000.00)         │   ╰───────────────────────────────────────────────────────╯    │
 │                               │   │                                                       │                                                                │
 │                               │   ╰───────────────────────────────────────────────────────╯      Total Liabilities + Equity              (19 000.00)       │
 │                               │                                                                                                                            │
 │                               │                                              ✓ Assets = Liabilities + Equity                                               │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ╰──────────────────────────────
```

\endgroup

The same Balance Sheet as of **2027-06-30**, typed into its as-of date: by then both projects have started, and what the two clients owe, 72 600.00, is under Accounts Receivable:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Dwelling Construction -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Balance Sheet ─────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                                                  ╭──────────────────────╮                                                  │
 │                               │                                                  │                      │                                                  │
 │  GENERAL LEDGER               │                                                  │   For Actual only.   │                                                  │
 │     General Journal           │                                                  │                      │                                                  │
 │     Journal Entries           │                                                  ╰──────────────────────╯                                                  │
 │     ⚠Reconciliation           │                                      ╭ As of date ──────────╮                                                              │
 │     ⚠FX Adjustment            │                                      │ 2027-06-30           │                                                              │
 │     Trial Balance             │                                      ╰──────────────────────╯  Clear (show all time)                                       │
 ││    Balance Sheet             │                                                                                                                            │
 │     Profit and Loss           │                                                               ╭ Liabilities ──────────────────────────────────────────╮    │
 │     New Stock on Hand         │                                                               │                                                       │    │
 │     Compare Ledgers           │                                                               │                               Debit     Credit        │    │
 │     Accounting Periods        │                                                               │   ─────────────────────────────────────────────────   │    │
 │     Year End Close            │                                                               │    None                                               │    │
 │                               │                                                               │   ─────────────────────────────────────────────────   │    │
 │                               │                                                               │   ─────────────────────────────────────────────────   │    │
 │                               │                                                               │    Total Liabilities                                  │    │
 │                               │                                                               │                                                       │    │
 │                               │                                                               ╰───────────────────────────────────────────────────────╯    │
 │                               │                                                                                                                            │
 │                               │   ╭ Assets ───────────────────────────────────────────────╮   ╭ Equity ───────────────────────────────────────────────╮    │
 │                               │   │                                                       │   │                                                       │    │
 │                               │   │                          Debit      Credit            │   │                               Debit   Credit          │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │   ─────────────────────────────────────────────────   │    │
 │                               │   │    Cash and Bank                    (35 000.00)       │   │    Owner's Equity                     50 000.00       │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │   ─────────────────────────────────────────────────   │    │
 │                               │   │    ▸ Inventory           16 000.00                    │   │    Current Year Earnings              3 600.00        │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │   ─────────────────────────────────────────────────   │    │
 │                               │   │    Accounts Receivable   72 600.00                    │   │   ─────────────────────────────────────────────────   │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │    Total Equity                       53 600.00       │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │                                                       │    │
 │                               │   │    Total Assets          53 600.00                    │   ╰───────────────────────────────────────────────────────╯    │
 │                               │   │                                                       │                                                                │
 │                               │   ╰───────────────────────────────────────────────────────╯      Total Liabilities + Equity                53 600.00       │
 │                               │                                                                                                                            │
 │                               │                                              ✓ Assets = Liabilities + Equity                                               │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ╰──────────────────────────────
```

\endgroup

## Quoted price versus cost

**Profit and Loss**, over all time: the whole business first, then each project's own Profit Center, then the sales. The two quotes together come to 72 600.00; the projects have cost 69 000.00 so far --- 123 Oak St 32 000.00, 456 River Road, the one whose crew and excavator were pushed back by the double-booking, 37 000.00:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Dwelling Construction -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Profit and Loss ───────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                           ╭────────────────────────────────────────────────────────────────────╮                           │
 │                               │                           │                                                                    │                           │
 │  GENERAL LEDGER               │                           │   A P&L statement, in the same vertical, drillable layout as the   │                           │
 │     General Journal           │                           │       original — but broken down by two independent, nested        │                           │
 │     Journal Entries           │                           │    hierarchies at once. Pick what each level breaks down by, or    │                           │
 │     ⚠Reconciliation           │                           │         narrow either one down to a single value directly.         │                           │
 │     ⚠FX Adjustment            │                           │                                                                    │                           │
 │     Trial Balance             │                           ╰────────────────────────────────────────────────────────────────────╯                           │
 │     Balance Sheet             │               ╭ Outer hierarchy ─╮  ╭ Inner hierarchy ─╮  ╭ From ────────────────╮  ╭ To ──────────────────╮               │
 ││    Profit and Loss           │               │ Location ▾       │  │ Item ▾           │  │                      │  │                      │               │
 │     New Stock on Hand         │               ╰──────────────────╯  ╰──────────────────╯  ╰──────────────────────╯  ╰──────────────────────╯               │
 │     Compare Ledgers           │                                                                                                                            │
 │     Accounting Periods        │          ╭─────────────────────────────────────────────────────────────────────────────────────────────────────╮           │
 │     Year End Close            │          │                                                                                                     │           │
 │                               │          │                                        Profit and Loss for:                                         │           │
 │                               │          │                                   Tutorial Dwelling Construction                                    │           │
 │                               │          │                                                                                                     │           │
 │                               │          │    ▸  (No location)                                                                     3 600.00    │           │
 │                               │          │    ─────────────────────────────────────────────────────────────────────────────────────────────    │           │
 │                               │          │    ─────────────────────────────────────────────────────────────────────────────────────────────    │           │
 │                               │          │                                                                                                     │           │
 │                               │          │    Total Profit/(Loss)                                                                  3 600.00    │           │
 │                               │          │                                                                                                     │           │
 │                               │          ╰─────────────────────────────────────────────────────────────────────────────────────────────────────╯           │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ╰──────────────────────────────
```

\endgroup

## What this chapter does not show

Chapter 5's Plant, Skills and Project Proposal Prototypes --- and instantiating and accepting a proposal from one --- are set up by the tutorial through the backend directly; no screen, on the web or in the terminal, edits them yet. The figures above are what that setup leaves.
