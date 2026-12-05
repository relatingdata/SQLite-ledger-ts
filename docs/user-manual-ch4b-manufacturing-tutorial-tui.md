# Chapter 4b --- The Manufacturing Tutorial, in the Terminal

Chapter 3b showed the terminal (text) user interface --- the web app's own pages, drawn in a terminal --- against the wine retailer. This chapter shows the same pages for the **Tutorial Window & Door Manufacturing** business instead --- the same terminal client and backend, a different kind of business behind it: three locations that are a factory floor and two stores, eight workshops as departments, and items built from bills of materials. The pages are used as Chapter 3b describes, as in the browser.

Every transcript below is real text, captured from the running terminal program --- never hand-typed --- against the same **Tutorial Window & Door Manufacturing** business this manual's Chapter 4 builds (created fresh by the same `shared-fixtures/manufacturing-tutorial-steps.csv` fixture, run through the backend directly, so the figures are those the web chapter shows by the end of its story), by `backend/scripts/capture-manufacturing-tui-transcripts.ts`, run by `make tutorial-section-user-manual-manufacturing-tui`.

## Logging in

\begingroup\fontsize{4.8}{5.6}\selectfont

```
  ╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
  │                                                                                                                                                            │
  │   Better Brighter Multi-Ledger                                                                                                                             │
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
  ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

\endgroup

## Choosing a business, ledger and language

**Tutorial Window & Door Manufacturing** in its **Actual** ledger:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
  ╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
  │                                                                                                                                                            │
  │   Better Brighter Multi-Ledger                                                                                                                             │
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
  │                                                │           │ Tutorial Window & Door Manufact │            │                                                │
  │                                                │           ╰─────────────────────────────────╯            │                                                │
  │                                                │                                                          │                                                │
  │                                                │           ╭ Ledger ──────────╮  ╭ Language ─╮            │                                                │
  │                                                │           │ Actual ▾         │  │ English ▾ │            │                                                │
  │                                                │           ╰──────────────────╯  ╰───────────╯            │                                                │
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
  ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

\endgroup

## The home page

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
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
 │                               ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ╰──────────────────────────────
```

\endgroup

## General Journal

The journal every one of this tutorial's entries posts through --- the owner's capital, the raw-material purchases, the bill-of-materials reclassifications, the week's wages and overhead against the eight departments, and the sales. Reached fresh:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ General Journal ───────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                           ╭───────────────────────────────────────────────────────────────────╮                            │
 │                               │                           │                                                                   │                            │
 │  GENERAL LEDGER               │                           │      A direct, multi-line entry into the ledger — debits and      │                            │
 ││    General Journal           │                           │    credits across any accounts, balanced to zero. Fill in the     │                            │
 │     Journal Entries           │                           │   header fields, add lines until the entry balances, then Save.   │                            │
 │     ⚠Reconciliation           │                           │                                                                   │                            │
 │     ⚠FX Adjustment            │                           ╰───────────────────────────────────────────────────────────────────╯                            │
 │     Trial Balance             │   ╭ Date ────────────────╮  ╭ Reference ───────────╮  ╭ Description ──────────────────────────────────╮  ╭ Recurrence ─╮   │
 │     Balance Sheet             │   │ 2026-12-05           │  │ e.g. GJ-1001         │  │ optional                                      │  │ Once ▾      │   │
 │     Profit and Loss           │   ╰──────────────────────╯  ╰──────────────────────╯  ╰───────────────────────────────────────────────╯  ╰─────────────╯   │
 │     New Stock on Hand         │                                                                                                                            │
 │     Compare Ledgers           │                                                                                                                            │
 │     Accounting Periods        │   Period: Period open                                                                                                      │
 │     Year End Close            │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │   Balance: Add at least two lines to begin.                                                                                │
 │                               │                                                                                                                            │
 │                               │    Memo                  Account                                         Debit                 Credit                      │
 │                               │   ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────│
 │                               │    optional              — ▾                                             0.00                  0.00                  ╭───╮ │
 │                               │                                                                                                                      │ ✕ │ │
 │                               │                                                                                                                      ╰───╯ │
 │                               │   ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────│
 │                               │                                                                          0.00                  0.00                        │
 │                               │   ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────│
 │                               │   Press Insert to add a line; Delete on an empty field or the account picker to remove one.                                │
 │                               │   ╭────────────────╮ ╭──────────╮ ╭────────────╮                                                                           │
 │                               │   │   + Add line   │ │   Save   │ │   Cancel   │                                                                           │
 │                               │   ╰────────────────╯ ╰──────────╯ ╰────────────╯                                                                           │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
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

## Balance Sheet

As of today, after every purchase, every bulk length cut, both rounds of assembly, a week's wages and overhead, and every sale. Cash and Bank is negative: this business has paid for everything in cash this early in its story, with no loan. The inventory is mostly the cut timber and aluminium the cutting shops made beyond what the orders used:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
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
 │                               │   ╭ Assets ───────────────────────────────────────────────╮   │                               Debit   Credit          │    │
 │                               │   │                                                       │   │   ─────────────────────────────────────────────────   │    │
 │                               │   │                       Debit         Credit            │   │    Owner's Equity                     20 000.00       │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │   ─────────────────────────────────────────────────   │    │
 │                               │   │    Cash and Bank                    (9 327.00)        │   │    Current Year Earnings              9 488.00        │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │   ─────────────────────────────────────────────────   │    │
 │                               │   │    ▸ Inventory        38 815.00                       │   │   ─────────────────────────────────────────────────   │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │    Total Equity                       29 488.00       │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │                                                       │    │
 │                               │   │    Total Assets       29 488.00                       │   ╰───────────────────────────────────────────────────────╯    │
 │                               │   │                                                       │                                                                │
 │                               │   ╰───────────────────────────────────────────────────────╯      Total Liabilities + Equity                29 488.00       │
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
 │                               ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ╰──────────────────────────────
```

\endgroup

## New Business

Shown only as it opens; this chapter creates no second business:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ New Business ──────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                           ╭────────────────────────────────────────────────────────────────────╮                           │
 │                               │                           │                                                                    │                           │
 │  CONFIGURATION                │                           │   Creates a brand-new business and its first real ledger, ready    │                           │
 │     Entity Tree               │                           │    to actually transact in immediately. Only the five top-level    │                           │
 │     Structured Editor         │                           │   report categories (Asset/Liability/Equity/Income/Expense) are    │                           │
 │     ⚠Chart of Accounts        │                           │   genuinely shared across every business here — the real, named    │                           │
 ││    New Business              │                           │      accounts underneath are country-specific prototypes that      │                           │
 │     Business Setup            │                           │   already exist. Choose which existing prototype's real accounts   │                           │
 │     Business Structure        │                           │    most closely match this business's own country/jurisdiction     │                           │
 │     Business Configuration    │                           │    below, so you know exactly which real accounts to post to —     │                           │
 │     Report                    │                           │      this doesn't create anything new, it just shows you what      │                           │
 │     Users                     │                           │    already exists to reuse. If none of these match, the Entity     │                           │
 │     Warehouses                │                           │    Tree Editor can build a genuinely new set for a country not     │                           │
 │     ⚠Bank Accounts            │                           │                       yet represented here.                        │                           │
 │     ⚠Taxes                    │                           │                                                                    │                           │
 │     ⚠Currencies               │                           ╰────────────────────────────────────────────────────────────────────╯                           │
 │     ⚠Exchange Rates           │                                                                                                                            │
 │────────────────────────────── │                                                                                                                            │
 │     HIERARCHIES               │                           ╭────────────────────────────────────────────────────────────────────╮                           │
 │     Hierarchies & Products    │                           │                                                                    │                           │
 │     Vocabulary                │                           │     This only changes the Balance Sheet's own equity section —     │                           │
 │     Translations              │                           │     Sole Trader needs nothing extra (the real, shared Owner's      │                           │
 │                               │                           │   Equity account already exists); the others get their own real,   │                           │
 │                               │                           │                    additional equity accounts.                     │                           │
 │                               │                           │                                                                    │                           │
 │                               │                           ╰────────────────────────────────────────────────────────────────────╯                           │
 │                               │    Question                                          Answer                                                                │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │    Owner name                                                                                                              │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │   Real accounts this prototype actually uses:                                                                              │
 │                               │    Account                                                                                                                 │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │    0                                                                                                                       │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │    Accounts Receivable                                                                                                     │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │    Bank Account (DKK)                                                                                                      │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │    Bank Account (EUR)                                                                                                      │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │    Cash and Bank                                                                                                           │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │    Fixed Assets                                                                                                            │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │    Gas                                                                                                                     │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │    Internet                                                                                                                │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │    Inventory                                                                                                               │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 ╰────────────────────────────── │    Lighting & General                                                                                                      │
```

\endgroup

## Business Structure

**Org Chart** --- the three locations in two divisions (**Production**, with the Factory; **Warehousing**, with the Raw Materials Store and the Finished Goods Store), and the eight departments, one per workshop, each with its employees and whom they report to.:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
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
 │     ⚠Taxes                    │          │                                                  ╭──────────╮                                       │           │
 │     ⚠Currencies               │          │                                       Hierarchy: │ Division │                                       │           │
 │     ⚠Exchange Rates           │          │                                                  ╰──────────╯                                       │           │
 │────────────────────────────── │          │                                                                                                     │           │
 │     HIERARCHIES               │          │                                                                                                     │           │
 │     Hierarchies & Products    │          │   ╭────────────────────────────────────────────────────────────────────╮                            │           │
 │     Vocabulary                │          │   │                                                                    │                            │           │
 │     Translations              │          │   │   Where this business physically operates, and who works there —   │                            │           │
 │                               │          │   │   locations and their groups, departments, and employees, all in   │                            │           │
 │                               │          │   │   one chart. Add as many as you like, or skip this entirely and    │                            │           │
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
 │                               │          │   │   ╭──────────────────────╮    ╭──────────────────────╮                  ╭────────────────   │   │           │
 │                               │          │   │   │ DEPARTMENT           │    │ DEPARTMENT           │                  │ DEPARTMENT        │   │           │
 │                               │          │   │   │ Aluminum Assembly    │    │ Aluminum Cutting     │                  │ Door Framing &    │   │           │
 │                               │          │   │   ╰──────────────────────╯    ╰──────────────────────╯                  ╰────────────────   │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │   ╭──────────────────────╮    ╭──────────────────────╮    ╭──────────────────────╮    ╭──   │   │           │
 │                               │          │   │   │ EMPLOYEE             │    │ EMPLOYEE             │    │ EMPLOYEE             │    │ E   │   │           │
 │                               │          │   │   │ Noah Bartlett        │    │ Mia Carrington       │    │ Grace Oyelaran       │    │ I   │   │           │
 ╰────────────────────────────── │          │   │   ╰──────────────────────╯    ╰──────────────────────╯    ╰──────────────────────╯    ╰──   │   │           │
```

\endgroup

**Item Hierarchies** --- the five values of the **Category** hierarchy every item is tagged with:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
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
 │     ⚠Taxes                    │          │                                            ╭──────────╮ ╭─────────╮                                 │           │
 │     ⚠Currencies               │          │                                 Hierarchy: │ Category │ │ Process │                                 │           │
 │     ⚠Exchange Rates           │          │                                            ╰──────────╯ ╰─────────╯                                 │           │
 │────────────────────────────── │          │                                                                                                     │           │
 │     HIERARCHIES               │          │                                                                                                     │           │
 │     Hierarchies & Products    │          │   ╭────────────────────────────────────────────────────────────────────╮                            │           │
 │     Vocabulary                │          │   │                                                                    │                            │           │
 │     Translations              │          │   │   An optional reporting hierarchy of what this business sells or   │                            │           │
 │                               │          │   │    stocks, under a name of its own. Plenty of businesses never     │                            │           │
 │                               │          │   │            need one — items can always stay unassigned.            │                            │           │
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
 │                               │          │   ╭ Category ───────────────────────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │    Bulk Lengths                                                                             │   │           │
 │                               │          │   │    Complete Units                                                                           │   │           │
 │                               │          │   │    Frame Assemblies                                                                         │   │           │
 │                               │          │   │    Hardware & Fittings                                                                      │   │           │
 │                               │          │   │    Raw Materials                                                                            │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │   Select a group, then press Delete to remove it.                                           │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │                                                                                                     │           │
 │                               │          │   New top-level value                                                                               │           │
 │                               │          │   ╭ New value ──────────────────────────────────────────────────────────────────────────────────╮   │           │
 ╰────────────────────────────── │          │   │ New value                                                                                   │   │           │
```

\endgroup

**Other Hierarchies** --- every hierarchy, among them **Process**, the production stage of each item:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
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
 │     ⚠Taxes                    │          │   ╭────────────────────────────────────────────────────────────────────╮                            │           │
 │     ⚠Currencies               │          │   │                                                                    │                            │           │
 │     ⚠Exchange Rates           │          │   │   Every reporting hierarchy of your business, of its items or of   │                            │           │
 │────────────────────────────── │          │   │           its locations — region, bottle size, storage.            │                            │           │
 │     HIERARCHIES               │          │   │                                                                    │                            │           │
 │     Hierarchies & Products    │          │   ╰────────────────────────────────────────────────────────────────────╯                            │           │
 │     Vocabulary                │          │   ╭ Hierarchies ────────────────────────────────────────────────────────────────────────────────╮   │           │
 │     Translations              │          │   │    Category (Items)                                                                         │   │           │
 │                               │          │   │      Bulk Lengths                                                                           │   │           │
 │                               │          │   │      Complete Units                                                                         │   │           │
 │                               │          │   │      Frame Assemblies                                                                       │   │           │
 │                               │          │   │      Hardware & Fittings                                                                    │   │           │
 │                               │          │   │      Raw Materials                                                                          │   │           │
 │                               │          │   │    Division (Locations)                                                                     │   │           │
 │                               │          │   │      Production                                                                             │   │           │
 │                               │          │   │      Warehousing                                                                            │   │           │
 │                               │          │   │    Process (Items)                                                                          │   │           │
 │                               │          │   │      Cutting                                                                                │   │           │
 │                               │          │   │      Framing & Lock Fitting                                                                 │   │           │
 │                               │          │   │      Glazing                                                                                │   │           │
 │                               │          │   │      Packaging                                                                              │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │   Select a hierarchy or value, then press Delete to remove it.                              │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │                                                                                                     │           │
 │                               │          │   New Hierarchy                                                                                     │           │
 │                               │          │   ╭ New Hierarchy ──────────────────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │ Hierarchy name, e.g. Storage                                                                │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │                                                                                                     │           │
 │                               │          │   ╭ Type ───────────────────────────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │ Of items ▾                                                                                  │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │                                                                                                     │           │
 │                               │          │   ╭─────────────────────────────────────────────────────────────────────────────────────────────╮   │           │
 ╰────────────────────────────── │          │   │                                           Create                                            │   │           │
```

\endgroup

## Purchasing

Each screen is shown as it first opens; this chapter posts nothing.

**Purchase** (on account, from one of this business's providers):

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ AP Purchase ───────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                            ╭─────────────────────────────────────────────────────────────────╮                             │
 │                               │                            │                                                                 │                             │
 │  ACCOUNTS PAYABLE             │                            │   A purchase from a provider on credit — debits an expense or   │                             │
 │  (CREDITORS / PURCHASING)     │                            │     asset account, credits their Accounts Payable balance.      │                             │
 ││    Purchase                  │                            │                                                                 │                             │
 │     Cash Purchase             │                            ╰─────────────────────────────────────────────────────────────────╯                             │
 │     Payment                   │   Tutorial Window & Door Manufacturing — Actual                                                                            │
 │     Purchase Invoices         │                                                                                                                            │
 │     Purchase Order            │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │     RFQ (Request for          │   ╭ Date ────────────────╮  ╭ Reference ───────────╮  ╭ Provider ──────────────╮  ╭ Account (what this ────╮  ╭ Tax % ───────
 │     Quotation)                │   │ 2026-12-05           │  │ e.g. PO-1001         │  │ Select provider… ▾     │  │ purchase was for)      │  │ 0
 │     Stock Receipt             │   ╰──────────────────────╯  ╰──────────────────────╯  ╰────────────────────────╯  │ Select account… ▾      │  ╰──────────────
 │     ⚠Generate Purchase        │    Item                                   Quantity                     Unit price                   Storage                │
 │     Orders                    │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │     Locations                 │    e.g. Golden Lager 330ml                             1                         0.00                                      │
 │     Aged Payables             │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │   ╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │                               │   │                                                        Save                                                        │   │
 │                               │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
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

**Cash Purchase** --- its location is one of this manufacturer's three:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Cash Purchase ─────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                           ╭───────────────────────────────────────────────────────────────────╮                            │
 │                               │                           │                                                                   │                            │
 │  ACCOUNTS PAYABLE             │                           │   A purchase from the 'Cash' provider — posted exactly like any   │                            │
 │  (CREDITORS / PURCHASING)     │                           │   on-account purchase, then paid off in full the same instant,    │                            │
 │     Purchase                  │                           │   so the balance is real even if only for a moment. Choose any    │                            │
 ││    Cash Purchase             │                           │    real location to receive stock at, including a warehouse —     │                            │
 │     Payment                   │                           │          possibly the start of a real wholesale channel.          │                            │
 │     Purchase Invoices         │                           │                                                                   │                            │
 │     Purchase Order            │                           ╰───────────────────────────────────────────────────────────────────╯                            │
 │     RFQ (Request for          │   Tutorial Window & Door Manufacturing — Actual — Provider: Cash                                                           │
 │     Quotation)                │                                                                                                                            │
 │     Stock Receipt             │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │     ⚠Generate Purchase        │   ╭ Date ────────────────╮  ╭ Receive at location ───╮                                                                     │
 │     Orders                    │   │ 2026-12-05           │  │ Factory ▾              │                                                                     │
 │     Locations                 │   ╰──────────────────────╯  ╰────────────────────────╯                                                                     │
 │     Aged Payables             │    Item                            Quantity               Unit price             Tax                    Storage            │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │    e.g. Golden Lager 330ml                      1                   0.00                   0.00                            │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │                                                                                                                            │
 │                               │   ╭ Payment method ─╮                                                                                                      │
 │                               │   │    (•)  Cash    │                                                                                                      │
 │                               │   │                 │                                                                                                      │
 │                               │   │    ( )  EFT     │                                                                                                      │
 │                               │   ╰─────────────────╯                                                                                                      │
 │                               │                                                                                                                            │
 │                               │   ╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │                               │   │                                                 Complete purchase                                                  │   │
 │                               │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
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

**Purchase Order**:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Purchase Order ────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                           ╭───────────────────────────────────────────────────────────────────╮                            │
 │                               │                           │                                                                   │                            │
 │  ACCOUNTS PAYABLE             │                           │   Commits to buying from a provider — memo only, no real ledger   │                            │
 │  (CREDITORS / PURCHASING)     │                           │      effect until a Stock Receipt fulfills it (all or item).      │                            │
 │     Purchase                  │                           │                                                                   │                            │
 │     Cash Purchase             │                           ╰───────────────────────────────────────────────────────────────────╯                            │
 │     Payment                   │   Tutorial Window & Door Manufacturing — Actual                                                                            │
 │     Purchase Invoices         │                                                                                                                            │
 ││    Purchase Order            │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │     RFQ (Request for          │   ╭ Date ────────────────╮  ╭ Reference ───────────╮  ╭ Item ──────────────────╮  ╭ Provider ──────────────╮  ╭ Quantity ────
 │     Quotation)                │   │ 2026-12-05           │  │ e.g. PO-1001         │  │ Select item… ▾         │  │ Select provider… ▾     │  │ 0
 │     Stock Receipt             │   ╰──────────────────────╯  ╰──────────────────────╯  ╰────────────────────────╯  ╰────────────────────────╯  ╰──────────────
 │     ⚠Generate Purchase        │   ╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │     Orders                    │   │                                                        Save                                                        │   │
 │     Locations                 │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │     Aged Payables             │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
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

**Payment** (to a provider; once one is chosen, their invoices with something outstanding are listed to allocate the payment to):

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ AP Payment ────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                              ╭─────────────────────────────────────────────────────────────╮                               │
 │                               │                              │                                                             │                               │
 │  ACCOUNTS PAYABLE             │                              │   A payment to a provider — debits their Accounts Payable   │                               │
 │  (CREDITORS / PURCHASING)     │                              │               balance, credits Cash and Bank.               │                               │
 │     Purchase                  │                              │                                                             │                               │
 │     Cash Purchase             │                              ╰─────────────────────────────────────────────────────────────╯                               │
 ││    Payment                   │                                            ╭ Provider ───────────────────────╮                                             │
 │     Purchase Invoices         │                                            │ Select provider… ▾              │                                             │
 │     Purchase Order            │                                            ╰─────────────────────────────────╯                                             │
 │     RFQ (Request for          │                                                                                                                            │
 │     Quotation)                │   ╭ Date ──────────────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │     Stock Receipt             │   │ 2026-12-05                                                                                                         │   │
 │     ⚠Generate Purchase        │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │     Orders                    │                                                                                                                            │
 │     Locations                 │   ╭ Reference ─────────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │     Aged Payables             │   │ e.g. PMT-1001                                                                                                      │   │
 │                               │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │                               │                                                                                                                            │
 │                               │   ╭ Amount ────────────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │                               │   │ 0.00                                                                                                               │   │
 │                               │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │                               │                                                                                                                            │
 │                               │   ╭ Description ───────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │                               │   │ optional                                                                                                           │   │
 │                               │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │                               │                                                                                                                            │
 │                               │   ╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │                               │   │                                                        Save                                                        │   │
 │                               │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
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

## Sales

**AR Sale** (the menu's **Sale** link):

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ AR Sale ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                               ╭────────────────────────────────────────────────────────────╮                               │
 │                               │                               │                                                            │                               │
 │  ACCOUNTS RECEIVABLE          │                               │   A sale to a customer on credit — debits their Accounts   │                               │
 │  (DEBTORS / SALES)            │                               │         Receivable balance, credits Sales Revenue.         │                               │
 ││    Sale                      │                               │                                                            │                               │
 │     Cash Sale                 │                               ╰────────────────────────────────────────────────────────────╯                               │
 │     Receipt                   │   Tutorial Window & Door Manufacturing — Actual                                                                            │
 │     Sales Invoices            │                                                                                                                            │
 │     Sales Order               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │     Quotation                 │   ╭ Date ────────────────╮  ╭ Reference ───────────╮  ╭ Customer ──────────────╮  ╭ Tax % ───────────────╮  ╭ Location ──────
 │     Stock Dispatch            │   │ 2026-12-05           │  │ e.g. INV-1001        │  │ Select customer… ▾     │  │ 0                    │  │ Not yet known ▾
 │     ⚠Generate Sales           │   ╰──────────────────────╯  ╰──────────────────────╯  ╰────────────────────────╯  ╰──────────────────────╯  ╰────────────────
 │     Invoices                  │    Item                                   Quantity                     Unit price                   Storage                │
 │     Reminders                 │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │     Customers                 │    e.g. Golden Lager 330ml                             1                         0.00                                      │
 │     Sales Report              │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │     Sales and Margin          │   ╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │     Aged Receivables          │   │                                                        Save                                                        │   │
 │     Customer Statement        │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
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

**Cash Sale** --- the same three locations to dispatch from:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Cash Sale ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                           ╭────────────────────────────────────────────────────────────────────╮                           │
 │                               │                           │                                                                    │                           │
 │  ACCOUNTS RECEIVABLE          │                           │      A sale to the 'Cash' customer — posted exactly like any       │                           │
 │  (DEBTORS / SALES)            │                           │    on-account sale, then paid off in full the same instant, so     │                           │
 │     Sale                      │                           │   the balance is real even if only for a moment. Choose any real   │                           │
 ││    Cash Sale                 │                           │    location to dispatch from, including a warehouse — possibly     │                           │
 │     Receipt                   │                           │     the start of a real wholesale channel. The everyday retail     │                           │
 │     Sales Invoices            │                           │      register is the real POS Terminal; this is the same real      │                           │
 │     Sales Order               │                           │             mechanism for a larger, non-register sale.             │                           │
 │     Quotation                 │                           │                                                                    │                           │
 │     Stock Dispatch            │                           ╰────────────────────────────────────────────────────────────────────╯                           │
 │     ⚠Generate Sales           │   Tutorial Window & Door Manufacturing — Actual — Customer: Cash                                                           │
 │     Invoices                  │                                                                                                                            │
 │     Reminders                 │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │     Customers                 │   ╭ Date ────────────────╮  ╭ Dispatch from location ─╮                                                                    │
 │     Sales Report              │   │ 2026-12-05           │  │ Factory ▾               │                                                                    │
 │     Sales and Margin          │   ╰──────────────────────╯  ╰─────────────────────────╯                                                                    │
 │     Aged Receivables          │    Item                            Quantity               Unit price             Tax                    Storage            │
 │     Customer Statement        │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │    e.g. Golden Lager 330ml                      1                   0.00                   0.00                            │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │                                                                                                                            │
 │                               │   ╭ Payment method ─╮                                                                                                      │
 │                               │   │    (•)  Cash    │                                                                                                      │
 │                               │   │                 │                                                                                                      │
 │                               │   │    ( )  EFT     │                                                                                                      │
 │                               │   ╰─────────────────╯                                                                                                      │
 │                               │                                                                                                                            │
 │                               │   ╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │                               │   │                                                   Complete sale                                                    │   │
 │                               │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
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

**Customers**:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Customers ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                           ╭────────────────────────────────────────────────────────────────────╮                           │
 │                               │                           │                                                                    │                           │
 │  ACCOUNTS RECEIVABLE          │                           │     Real, account-based customers — created automatically the      │                           │
 │  (DEBTORS / SALES)            │                           │   first time one is used on an AR Sale. A walk-in POS sale never   │                           │
 │     Sale                      │                           │                       creates one of these.                        │                           │
 │     Cash Sale                 │                           │                                                                    │                           │
 │     Receipt                   │                           ╰────────────────────────────────────────────────────────────────────╯                           │
 │     Sales Invoices            │                              Show everything (employees, customers, providers, manufacturers)                              │
 │     Sales Order               │   ╭ Customers ────────────────╮                                                                                            │
 │     Quotation                 │   │                           │                                                                                            │
 │     Stock Dispatch            │   │                           │                                                                                            │
 │     ⚠Generate Sales           │   │  None yet.                │                                                                                            │
 │     Invoices                  │   │                           │                                                                                            │
 │     Reminders                 │   │                           │                                                                                            │
 ││    Customers                 │   ╰───────────────────────────╯                                                                                            │
 │     Sales Report              │                                                                                                                            │
 │     Sales and Margin          │                                                                                                                            │
 │     Aged Receivables          │                                                                                                                            │
 │     Customer Statement        │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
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

## POS Terminal

This manufacturer has no retail location --- its three locations are a factory floor and two stores --- so the register has no store to choose:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ POS Terminal ──────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │              ╭ Store ─╮  ╭───────────────╮ ╭────────────────╮  ╭ Payment method ─╮  ╭ Cash tendered ───────╮               │
 │                               │              │  ▾     │  │   Cash Sale   │ │   On account   │  │ Cash ▾          │  │ 0.00                 │               │
 │  CASH                         │              ╰────────╯  ╰───────────────╯ ╰────────────────╯  ╰─────────────────╯  ╰──────────────────────╯               │
 ││    POS Terminal (retail      │                                                                                                                            │
 ││    register)                 │                                               ╭ Scan or search a product ─╮                                                │
 │     Cash Flow Forecast        │                                               │ Scan barcode or type a na │                                                │
 │                               │                                               ╰───────────────────────────╯                                                │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │   Subtotal: 0.00                                                                                                           │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │   Tax: 0.00                                                                                                                │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │   Total: 0.00                                                                                                              │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │   Change due: 0.00                                                                                                         │
 │                               │                                                                                                                            │
 │                               │    Item                   Qty                Unit price                                     Tax                            │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │   ╭───────────────────╮                                                                                                    │
 │                               │   │   Complete sale   │                                                                                                    │
 │                               │   ╰───────────────────╯                                                                                                    │
 │                               │   Add a foreign-currency terminal                                                                                          │
 │                               │   ╭ Terminal name ─────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │                               │   │                                                                                                                    │   │
 │                               │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │                               │                                                                                                                            │
 │                               │   ╭ Currency ──────────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │                               │   │ e.g. USD                                                                                                           │   │
 │                               │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │                               │                                                                                                                            │
 │                               │   ╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │                               │   │                                                        Add                                                         │   │
 │                               │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │                               │                                                                                                                            │
 │                               │   Customer registrations awaiting verification                                                                             │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │   No customer registrations await verification.                                                                            │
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

## Sales and Margin

This manufacturer's sales, by the axes it has:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Sales and Margin ──────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                           ╭────────────────────────────────────────────────────────────────────╮                           │
 │                               │                           │                                                                    │                           │
 │  ACCOUNTS RECEIVABLE          │                           │   Sales against their cost of goods sold, broken down by any two   │                           │
 │  (DEBTORS / SALES)            │                           │         of Item, Category, Location and the business's own         │                           │
 │     Sale                      │                           │   hierarchies. Drag a field into Rows or Columns (⇄ swaps them);   │                           │
 │     Cash Sale                 │                           │   in each row the margin is shaded from the weakest (red) to the   │                           │
 │     Receipt                   │                           │    strongest (green) — click a heading, such as Sales, to shade    │                           │
 │     Sales Invoices            │                           │      by it instead — an item's under-performing and excellent      │                           │
 │     Sales Order               │                           │          locations, or a location's best and worst items.          │                           │
 │     Quotation                 │                           │                                                                    │                           │
 │     Stock Dispatch            │                           ╰────────────────────────────────────────────────────────────────────╯                           │
 │     ⚠Generate Sales           │                                     ╭ From ────────────────╮  ╭ To ──────────────────╮                                     │
 │     Invoices                  │                                     │                      │  │                      │                                     │
 │     Reminders                 │                                     ╰──────────────────────╯  ╰──────────────────────╯                                     │
 │     Customers                 │                                                                                                                            │
 │     Sales Report              │                     AVAILABLE FIELDS         ROWS                              COLUMNS                                     │
 ││    Sales and Margin          │                     ╭─────────────────────╮  ╭───────────────────────────╮     ╭─────────────────────╮                     │
 │     Aged Receivables          │                     ╰─────────────────────╯  │ ╭────────╮                │     │ ╭────────────╮      │                     │
 │     Customer Statement        │                                              │ │  Item  │                │  ⇄  │ │  Location  │      │                     │
 │                               │                                              │ ╰────────╯                │     │ ╰────────────╯      │                     │
 │                               │                                              ╰───────────────────────────╯     ╰─────────────────────╯                     │
 │                               │                                              Every Item ▾                                                                  │
 │                               │                                                                                                                            │
 │                               │                                          Total Sales   Total COGS   Total Margin                                           │
 │                               │                                           41 610.00    19 862.00     21 748.00                                             │
 │                               │                                                                                                                            │
 │                               │    Item \ Location                    (No location)                                    Total                               │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────           │
 │                               │                            Sales       COGS       Margin  Margin %      Sales       COGS       Margin  Margin %            │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────           │
 │                               │    Cost of Goods Sold       0.00  19 862.00  (19 862.00)         —       0.00  19 862.00  (19 862.00)         —            │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────           │
 │                               │    Sales Revenue       41 610.00       0.00    41 610.00    100.0%  41 610.00       0.00    41 610.00    100.0%            │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────           │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────           │
 │                               │    Total               41 610.00  19 862.00    21 748.00     52.3%  41 610.00  19 862.00    21 748.00     52.3%            │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────           │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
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

## Year End Close

As it opens, before anything is proposed:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:11:24 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Window & Door Manufacturing -  Ledger:  Actual
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Year End Close ────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                            ╭──────────────────────────────────────────────────────────────────╮                            │
 │                               │                            │                                                                  │                            │
 │  GENERAL LEDGER               │                            │   A real, one-time close: zeros every real income and expense    │                            │
 │     General Journal           │                            │   account, posting the real, net difference into a real equity   │                            │
 │     Journal Entries           │                            │             account as one, single, balanced entry.              │                            │
 │     ⚠Reconciliation           │                            │                                                                  │                            │
 │     ⚠FX Adjustment            │                            ╰──────────────────────────────────────────────────────────────────╯                            │
 │     Trial Balance             │                           ╭────────────────────────────────────────────────────────────────────╮                           │
 │     Balance Sheet             │                           │                                                                    │                           │
 │     Profit and Loss           │                           │      Real balance-sheet accounts — Cash, Inventory, Accounts       │                           │
 │     New Stock on Hand         │                           │   Receivable/Payable, and every other real asset/liability — are   │                           │
 │     Compare Ledgers           │                           │      never touched by this process at all. Their real, ending      │                           │
 │     Accounting Periods        │                           │    balance simply carries forward as-is, automatically becoming    │                           │
 ││    Year End Close            │                           │         the new period's own opening balance, since a real         │                           │
 │                               │                           │   balance-sheet account is a genuine, persistent running total,    │                           │
 │                               │                           │      not something that resets each period the way income and      │                           │
 │                               │                           │                            expense do.                             │                           │
 │                               │                           │                                                                    │                           │
 │                               │                           ╰────────────────────────────────────────────────────────────────────╯                           │
 │                               │          ╭─────────────────────────────────────────────────────────────────────────────────────────────────────╮           │
 │                               │          │                                                                                                     │           │
 │                               │          │   Tutorial Window & Door Manufacturing — Actual                                                     │           │
 │                               │          │   ───────────────────────────────────────────────────────────────────────────────────────────────   │           │
 │                               │          │                                                                                                     │           │
 │                               │          │   ╭ Reporting Period ───────────╮  ╭ As of date ────────────────╮  ╭ Retained earnings account ─╮   │           │
 │                               │          │   │ Pick a period… ▾            │  │ 2026-12-05                 │  │ Owner's Equity ▾           │   │           │
 │                               │          │   │ Computed from this          │  │                            │  │                            │   │           │
 │                               │          │   │ business's own              │  │                            │  │                            │   │           │
 │                               │          │   │ financial-year start date   │  │                            │  │                            │   │           │
 │                               │          │   │ and reporting frequency —   │  ╰────────────────────────────╯  ╰────────────────────────────╯   │           │
 │                               │          │   │ pick one to fill in the     │                                                                   │           │
 │                               │          │   │ as-of date (and, below, a   │                                                                   │           │
 │                               │          ╰───│ suggested new ledger name)  │───────────────────────────────────────────────────────────────────╯           │
 │                               │          ╭─────────────────────────────────────────────────────────────────────────────────────────────────────╮           │
 │                               │          │                                                                                                     │           │
 │                               │          │   Close the books                                                                                   │           │
 │                               │          │   Nothing posts yet — the next step shows the real, proposed general journal entry for you to       │           │
 │                               │          │   review, before anything is actually closed.                                                       │           │
 │                               │          │   ╭───────────────────────╮                                                                         │           │
 │                               │          │   │   Preview the close   │                                                                         │           │
 │                               │          │   ╰───────────────────────╯                                                                         │           │
 │                               │          │                                                                                                     │           │
 │                               │          │                                                                                                     │           │
 │                               │          ╰─────────────────────────────────────────────────────────────────────────────────────────────────────╯           │
 │                               │          ╭─────────────────────────────────────────────────────────────────────────────────────────────────────╮           │
 │                               │          │                                                                                                     │           │
 │                               │          │   Roll over to a new period                                                                         │           │
 │                               │          │   ╭────────────────────────────────────────────────────────────────────╮                            │           │
 │                               │          │   │                                                                    │                            │           │
 │                               │          │   │     Carries every real, non-zero Balance Sheet account — Cash,     │                            │           │
 │                               │          │   │    Inventory, Accounts Receivable/Payable, and every other real    │                            │           │
 ╰────────────────────────────── │          │   │     asset/liability/equity — forward into a new ledger as that     │                            │           │
```

\endgroup

