# Chapter 3b --- The Tutorial, in the Terminal

The previous chapter walked through building Tutorial Wine Retail Business through the web app, screenshot by screenshot. The same app also runs in a terminal: the terminal (text) user interface, in `tui/`, is the web app's own pages --- the same code --- drawn in characters instead of pixels. Every page has the same words in the same places as in the browser: the brand box and the clock at the top, the menu's sections across the top bar and their links down the side, each page's boxes, with a field's label set into the top edge of its box, and its tables and reports laid out as the web page lays them out. This chapter is its companion --- not a second walk through the whole story, but a look at the same business in the terminal.

Every transcript below is real text, captured from the running terminal program --- never hand-typed --- against the same **Tutorial Wine Retail Business** the web chapter builds (created fresh by the same `shared-fixtures/tutorial-steps.csv` fixture, run through the backend directly rather than screen by screen, so the figures are those the web chapter shows by the end of its story). A terminal's own "screenshot" is its text, captured by `backend/scripts/capture-tui-transcripts.ts`, run by `make tutorial-section-user-manual-tui`, in a terminal 160 characters wide. Every box is drawn with the line-drawing characters (`─` `│` `╭` `╮` `╰` `╯`), as the terminal draws it.

## Moving around

The terminal is used as the browser is. **Tab** and **Shift+Tab** move from one field, button or link to the next; typing fills the field the cursor is in; **Enter** presses the button or follows the link that has the focus, or, in a field, submits its form; **Space** ticks a checkbox; **↑** and **↓** change a list's choice. The mouse works as in the browser: a click on a link, a button, a field or a list does what a click does there, and the wheel, **PageUp** and **PageDown** scroll a page longer than the terminal. When a page asks before it does something ("Delete this? It cannot be undone."), the question is shown over the page: **Enter** is OK, **Escape** is Cancel. **Ctrl+C** quits.

## Logging in

The same account, the same backend --- and the same login page, with its language list:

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

As on the web app's session page: the business, its ledger, and the language the screens are shown in. **Continue** opens the home page. This tutorial's business is working in **Actual 2027-28**, the ledger rollover created for its second year:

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
  │                                                │           │ Tutorial Wine Retail Business ▾ │            │                                                │
  │                                                │           ╰─────────────────────────────────╯            │                                                │
  │                                                │                                                          │                                                │
  │                                                │           ╭ Ledger ──────────╮  ╭ Language ─╮            │                                                │
  │                                                │           │ Actual 2027-28 ▾ │  │ English ▾ │            │                                                │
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

The menu's sections are across the top bar; the one chosen lists its links down the side, as in the browser:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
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

The same journal the web chapter's owner's capital, rent and year-end entries post through, reached fresh:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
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
 │                               │    Memo                  Account                                  Debit                 Credit                             │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │    optional              — ▾                                      0.00                  0.00                  ╭───╮        │
 │                               │                                                                                                               │ ✕ │        │
 │                               │                                                                                                               ╰───╯        │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │                                                                   0.00                  0.00                               │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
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

The same report as the web app's Balance Sheet, as of today, in Actual 2027-28:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Balance Sheet ─────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                                              ╭──────────────────────────────╮                                              │
 │                               │                                              │                              │                                              │
 │  GENERAL LEDGER               │                                              │   For Actual 2027-28 only.   │                                              │
 │     General Journal           │                                              │                              │                                              │
 │     Journal Entries           │                                              ╰──────────────────────────────╯                                              │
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
 │                               │   │                         Debit          Credit         │   │    Owner's Equity                     20 000.00       │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │   ─────────────────────────────────────────────────   │    │
 │                               │   │    Cash and Bank        19 744.00                     │   │    Current Year Earnings              24.00           │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │   ─────────────────────────────────────────────────   │    │
 │                               │   │    ▸ Inventory          280.00                        │   │   ─────────────────────────────────────────────────   │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │    Total Equity                       20 024.00       │    │
 │                               │   │   ─────────────────────────────────────────────────   │   │                                                       │    │
 │                               │   │    Total Assets         20 024.00                     │   ╰───────────────────────────────────────────────────────╯    │
 │                               │   │                                                       │                                                                │
 │                               │   ╰───────────────────────────────────────────────────────╯      Total Liabilities + Equity                20 024.00       │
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

The same form as the web app's New Business page: the business type's questions and the accounts its Chart of Accounts prototype uses, then the name, financial year and its start date, partners, other currencies, the business type, the prototype and the reporting period, then **Create Business**. It is shown here only as it opens; this chapter creates no second business.

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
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

The same three tabs as the web app --- **Org Chart**, **Item Hierarchies** and **Other Hierarchies**. The org chart's boxes are drawn as on the web page; the lines joining them are not, the terminal having no way to draw them. By the end of the web chapter, South Australia holds Adelaide Metro, with Head Office and Main Street Cellar in it, and Mount Barker Depot beside it; Jordan Lee is in Warehouse Ops and reports to Sam Carter:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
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
 │                               │          │   │                                      ╭──────────────────────╮                         ╭──   │   │           │
 │                               │          │   │                                      │ DIVISION             │                         │ U   │   │           │
 │                               │          │   │                                      │ South Australia      │                         │ U   │   │           │
 │                               │          │   │                                      ╰──────────────────────╯                         ╰──   │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │                 ╭──────────────────────╮                  ╭──────────────────────╮          │   │           │
 │                               │          │   │                 │ DIVISION             │                  │ LOCATION             │          │   │           │
 │                               │          │   │                 │ Adelaide Metro       │                  │ Mount Barker Depot   │          │   │           │
 ╰────────────────────────────── │          │   │                 ╰──────────────────────╯                  ╰──────────────────────╯          │   │           │
```

\endgroup

Item Hierarchies shows the values of the business's **Category** hierarchy, **Beer** and **Whiskey**:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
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
 │     ⚠Taxes                    │          │                         ╭──────────╮ ╭──────╮ ╭───────────╮ ╭─────────╮ ╭───────────╮               │           │
 │     ⚠Currencies               │          │              Hierarchy: │ Category │ │ Size │ │ Packaging │ │ Storage │ │ Container │               │           │
 │     ⚠Exchange Rates           │          │                         ╰──────────╯ ╰──────╯ ╰───────────╯ ╰─────────╯ ╰───────────╯               │           │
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
 │                               │          │   │    Beer                                                                                     │   │           │
 │                               │          │   │    Whiskey                                                                                  │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │   Select a group, then press Delete to remove it.                                           │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   │                                                                                             │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │                                                                                                     │           │
 │                               │          │   New top-level value                                                                               │           │
 │                               │          │   ╭ New value ──────────────────────────────────────────────────────────────────────────────────╮   │           │
 │                               │          │   │ New value                                                                                   │   │           │
 │                               │          │   ╰─────────────────────────────────────────────────────────────────────────────────────────────╯   │           │
 │                               │          │                                                                                                     │           │
 ╰────────────────────────────── │          │   ╭─────────────────────────────────────────────────────────────────────────────────────────────╮   │           │
```

\endgroup

And Other Hierarchies lists every hierarchy, of items or of locations, with its values:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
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
 │                               │          │   │      Beer                                                                                   │   │           │
 │                               │          │   │      Whiskey                                                                                │   │           │
 │                               │          │   │    Container (Items)                                                                        │   │           │
 │                               │          │   │      Bottle                                                                                 │   │           │
 │                               │          │   │      Carton                                                                                 │   │           │
 │                               │          │   │    Division (Locations)                                                                     │   │           │
 │                               │          │   │      Adelaide Metro                                                                         │   │           │
 │                               │          │   │      South Australia                                                                        │   │           │
 │                               │          │   │    Packaging (Items)                                                                        │   │           │
 │                               │          │   │      Glass Bottle                                                                           │   │           │
 │                               │          │   │    Size (Items)                                                                             │   │           │
 │                               │          │   │      330ml                                                                                  │   │           │
 │                               │          │   │      700ml                                                                                  │   │           │
 │                               │          │   │    Storage (Items)                                                                          │   │           │
 │                               │          │   │      Secure                                                                                 │   │           │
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
 ╰────────────────────────────── │          │                                                                                                     │           │
```

\endgroup

## Purchasing

Each screen is shown as it first opens --- this chapter posts nothing, so the figures above and in the web chapter stay as they are.

**Purchase** (on account, from a provider):

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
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
 │     Payment                   │   Tutorial Wine Retail Business — Actual 2027-28                                                                           │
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

**Cash Purchase** (from the 'Cash' provider, posted and paid off in full the same instant):

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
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
 │     RFQ (Request for          │   Tutorial Wine Retail Business — Actual 2027-28 — Provider: Cash                                                          │
 │     Quotation)                │                                                                                                                            │
 │     Stock Receipt             │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │     ⚠Generate Purchase        │   ╭ Date ────────────────╮  ╭ Receive at location ─╮                                                                       │
 │     Orders                    │   │ 2026-12-05           │  │ Head Office ▾        │                                                                       │
 │     Locations                 │   ╰──────────────────────╯  ╰──────────────────────╯                                                                       │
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

**Purchase Order** (a commitment to buy --- no ledger effect until a Stock Receipt fulfills it):

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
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
 │     Payment                   │   Tutorial Wine Retail Business — Actual 2027-28                                                                           │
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

**Payment** (to a provider --- debits their Accounts Payable balance, credits Cash and Bank). Once a provider is chosen, their posted invoices with something outstanding are listed under the payment, each with an amount to allocate to it:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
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
 ││    Payment                   │                                                 ╭ Provider ─────────────╮                                                  │
 │     Purchase Invoices         │                                                 │ Select provider… ▾    │                                                  │
 │     Purchase Order            │                                                 ╰───────────────────────╯                                                  │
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

**AR Sale** (the menu's **Sale** link --- a sale to a customer on credit):

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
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
 │     Receipt                   │   Tutorial Wine Retail Business — Actual 2027-28                                                                           │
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

**Cash Sale** (to the 'Cash' customer, posted and paid off in full the same instant):

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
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
 │     ⚠Generate Sales           │   Tutorial Wine Retail Business — Actual 2027-28 — Customer: Cash                                                          │
 │     Invoices                  │                                                                                                                            │
 │     Reminders                 │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │     Customers                 │   ╭ Date ────────────────╮  ╭ Dispatch from location ─╮                                                                    │
 │     Sales Report              │   │ 2026-12-05           │  │ Head Office ▾           │                                                                    │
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

**Customers** --- the business's account-based customers. Choosing one shows their details, and their addresses, phones and contact people, as in the browser:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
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

The everyday retail register, at one of the business's retail locations:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ POS Terminal ──────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │               ╭ Store ──────────────────────────╮  ╭───────────────╮ ╭────────────────╮  ╭ Payment method ─╮               │
 │                               │               │ Main Street Cellar (Adelaide) ▾ │  │   Cash Sale   │ │   On account   │  │ Cash ▾          │               │
 │  CASH                         │               ╰─────────────────────────────────╯  ╰───────────────╯ ╰────────────────╯  ╰─────────────────╯               │
 ││    POS Terminal (retail      │                                                                                                                            │
 ││    register)                 │                                  ╭ Cash tendered ───────╮  ╭ Scan or search a product ─╮                                   │
 │     Cash Flow Forecast        │                                  │ 0.00                 │  │ Scan barcode or type a na │                                   │
 │                               │                                  ╰──────────────────────╯  ╰───────────────────────────╯                                   │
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

## Locations

The business's locations, as the web app's Locations screen lists them:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Locations ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                           ╭────────────────────────────────────────────────────────────────────╮                           │
 │                               │                           │                                                                    │                           │
 │  ACCOUNTS PAYABLE             │                           │   Retail outlets and warehouses — each has a real street address   │                           │
 │  (CREDITORS / PURCHASING)     │                           │    and phone number (the exact same mechanism already used for     │                           │
 │     Purchase                  │                           │    customers and providers), a city (locations in the same city    │                           │
 │     Cash Purchase             │                           │   can transfer stock between each other), and the real physical    │                           │
 │     Payment                   │                           │     capacity of the space. Retail outlets track both shelving      │                           │
 │     Purchase Invoices         │                           │   (bottles) and floor area (cartons), and, separately, real cold   │                           │
 │     Purchase Order            │                           │      storage (sparkling wine, some beer) — genuinely smaller,      │                           │
 │     RFQ (Request for          │                           │     distinct real estate, not a subdivision of the same shelf      │                           │
 │     Quotation)                │                           │     space, with its own real total. A warehouse deals in full      │                           │
 │     Stock Receipt             │                           │                           cartons only.                            │                           │
 │     ⚠Generate Purchase        │                           │                                                                    │                           │
 │     Orders                    │                           ╰────────────────────────────────────────────────────────────────────╯                           │
 ││    Locations                 │   ╭────────────────────────────────────────────────────────────────╮                                                       │
 │     Aged Payables             │   │                                                                │                                                       │
 │                               │   │   Head Office Adelaide · Warehouse                             │                                                       │
 │                               │   │   Main Street Cellar Adelaide · Retail                         │                                                       │
 │                               │   │   Mount Barker Depot Mount Barker · Warehouse                  │                                                       │
 │                               │   │  Insert adds a new location. Delete removes the selected one.  │                                                       │
 │                               │   │                                                                │                                                       │
 │                               │   │                                                                │                                                       │
 │                               │   ╰────────────────────────────────────────────────────────────────╯                                                       │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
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

## Quotations

A quotation is a Sales Order staged but not yet posted. Each is listed with what can be done to it now --- **Mark sent**, **Accept → Order**, **Reject**, by its status:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Quotations ────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │                           ╭────────────────────────────────────────────────────────────────────╮                           │
 │                               │                           │                                                                    │                           │
 │  ACCOUNTS RECEIVABLE          │                           │   A quote to a customer — a real Sales Order, staged but not yet   │                           │
 │  (DEBTORS / SALES)            │                           │   posted. Accepting it posts the exact same order a Sales Order    │                           │
 │     Sale                      │                           │                        screen would create.                        │                           │
 │     Cash Sale                 │                           │                                                                    │                           │
 │     Receipt                   │                           ╰────────────────────────────────────────────────────────────────────╯                           │
 │     Sales Invoices            │   Tutorial Wine Retail Business — Actual 2027-28                                                                           │
 │     Sales Order               │                                                                                                                            │
 ││    Quotation                 │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │     Stock Dispatch            │   ╭ Date ────────────────╮  ╭ Reference ───────────╮  ╭ Expires ─────────────╮  ╭ Customer ──────────────╮  ╭ Item ──────────
 │     ⚠Generate Sales           │   │ 2026-12-05           │  │ e.g. QUOTE-1001      │  │                      │  │ Select customer… ▾     │  │ Select item… ▾
 │     Invoices                  │   ╰──────────────────────╯  ╰──────────────────────╯  ╰──────────────────────╯  ╰────────────────────────╯  ╰────────────────
 │     Reminders                 │
 │     Customers                 │   ╭ Price per unit ──────╮  ╭ Dispatch location ─────╮  ╭ Description ───────────╮
 │     Sales Report              │   │ 0.00                 │  │ Not yet known ▾        │  │ optional               │
 │     Sales and Margin          │   ╰──────────────────────╯  ╰────────────────────────╯  ╰────────────────────────╯
 │     Aged Receivables          │   ╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │     Customer Statement        │   │                                                     Save draft                                                     │   │
 │                               │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │                               │                                                                                                                            │
 │                               │    Reference                   Customer                 Item           Status              Expires                         │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │    No quotations yet.                                                                                                      │
 │                               │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────   │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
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

## Sales and Margin

The pivot of sales by any two of the business's axes, chosen above it:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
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
 │     Sales Report              │     AVAILABLE FIELDS                                              ROWS                        COLUMNS                      │
 ││    Sales and Margin          │     ╭──────────────────────────────────────────────────────────╮  ╭─────────────────────╮     ╭─────────────────────╮      │
 │     Aged Receivables          │     │ ╭────────────╮ ╭────────╮ ╭─────────────╮ ╭────────────╮ │  │ ╭────────╮          │     │ ╭────────────╮      │      │
 │     Customer Statement        │     │ │  Category  │ │  Size  │ │  Packaging  │ │  Division  │ │  │ │  Item  │          │  ⇄  │ │  Location  │      │      │
 │                               │     │ ╰────────────╯ ╰────────╯ ╰─────────────╯ ╰────────────╯ │  │ ╰────────╯          │     │ ╰────────────╯      │      │
 │                               │     ╰──────────────────────────────────────────────────────────╯  ╰─────────────────────╯     ╰─────────────────────╯      │
 │                               │                                                                   Every Item ▾                Every Location ▾             │
 │                               │                                                                                                                            │
 │                               │                                          Total Sales   Total COGS   Total Margin                                           │
 │                               │                                             80.00        56.00         24.00                                               │
 │                               │                                                                                                                            │
 │                               │    Item \ Location        Main Street Cellar                    Total                                                      │
 │                               │   ─────────────────────────────────────────────────────────────────────────────────                                        │
 │                               │                     Sales   COGS  Margin  Margin %  Sales   COGS  Margin  Margin %                                         │
 │                               │   ─────────────────────────────────────────────────────────────────────────────────                                        │
 │                               │    Amber Ale 330ml  80.00  56.00   24.00     30.0%  80.00  56.00   24.00     30.0%                                         │
 │                               │   ─────────────────────────────────────────────────────────────────────────────────                                        │
 │                               │   ─────────────────────────────────────────────────────────────────────────────────                                        │
 │                               │    Total            80.00  56.00   24.00     30.0%  80.00  56.00   24.00     30.0%                                         │
 │                               │   ─────────────────────────────────────────────────────────────────────────────────                                        │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
 │                               │                                                                                                                            │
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

Closing the books and rolling over to the next financial year, on one page. Shown here only as it opens: this chapter posts nothing:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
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
 │                               │          │   Tutorial Wine Retail Business — Actual 2027-28                                                    │           │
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

## Users

The users, and the roles each holds in a business:

\begingroup\fontsize{4.8}{5.6}\selectfont

```
 ╭─────────────────────────────╮ ╭─ Saturday, December 5, 2026 at 7:10:53 PM GMT+10 (en-US) -  User:  admin (English)Recording: off -Change password - Log out──
 │                             │ │   -  Business:  Tutorial Wine Retail Business -  Ledger:  Actual 2027-28
 │           Better            │ │
 │          Brighter           │ │     General Ledger    Accounts Receivable (Debtors / Sales)    Accounts Payable (Creditors / Purchasing)    Inventory
 │        Multi-Ledger         │ │
 │                             │ │
 │                             │ │     Cash    Vouchers    HR    Logistics    Shipping    Projects & Jobs    Configuration
 ╰─────────────────────────────╯ ╭ Users ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ╭────────────────────────────── │   ╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │                               │   │                                                                                                                    │   │
 │  CONFIGURATION                │   │     Username      Active    Administrator    Bookkeeper    Read-Only    Developer    Business Admin    Accountant
 │     Entity Tree               │   │   ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 │     Structured Editor         │   │     admin         Active    [x]              [ ]           [ ]          [ ]          [ ]               [ ]           Rese
 │     ⚠Chart of Accounts        │   │   ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 │     New Business              │   │     multirole1    Active    [x]              [x]           [ ]          [ ]          [ ]               [ ]           Rese
 │     Business Setup            │   │   ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 │     Business Structure        │   │   Insert adds a new user. Delete deactivates the selected, active user.                                            │   │
 │     Business Configuration    │   │                                                                                                                    │   │
 │     Report                    │   │                                                                                                                    │   │
 ││    Users                     │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │
 │     Warehouses                │   ╭────────────────────────────────────────────────────────────────────────────────────────────────────────────────────╮   │
 │     ⚠Bank Accounts            │   │                                                                                                                    │   │
 │     ⚠Taxes                    │   │   Roles per business                                                                                               │   │
 │     ⚠Currencies               │   │   Which roles a user holds in one specific business — a separate fact from the global role above, additive and     │   │
 │     ⚠Exchange Rates           │   │   independent of it.                                                                                               │   │
 │────────────────────────────── │   │   ╭ Business ──────────────────────────────────────────────────────────────────────────────────────────────────╮   │   │
 │     HIERARCHIES               │   │   │ Tutorial Wine Retail Business ▾                                                                            │   │   │
 │     Hierarchies & Products    │   │   ╰────────────────────────────────────────────────────────────────────────────────────────────────────────────╯   │   │
 │     Vocabulary                │   │     Username      Administrator     Bookkeeper    Read-Only    Developer    Business Admin     Accountant          │   │
 │     Translations              │   │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────   │   │
 │                               │   │     admin         [ ]               [ ]           [ ]          [ ]          [ ]                [ ]                 │   │
 │                               │   │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────   │   │
 │                               │   │     multirole1    [ ]               [ ]           [ ]          [ ]          [ ]                [ ]                 │   │
 │                               │   │   ──────────────────────────────────────────────────────────────────────────────────────────────────────────────   │   │
 │                               │   │                                                                                                                    │   │
 │                               │   │                                                                                                                    │   │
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

