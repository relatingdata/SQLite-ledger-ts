# Chapter 7 --- The Terminal

Everything this manual shows in the browser can also be done in a terminal, with no browser at all: over an SSH connection to a server, on a machine with no desktop, or simply in the terminal window a bookkeeper already has open. This chapter says what the terminal version is, how to start it, and how it is used. Chapters 3b, 4b and 5b, which follow, show the three tutorial businesses in it.

## The same application, in characters

The terminal version is not a second application with screens of its own. It is the web application's own pages --- the same program, the same menus, forms, reports and checks --- drawn in a terminal's character cells instead of a browser's pixels. Whatever a page does in the browser, it does in the terminal, because it is the same page:

- every page has the same words in the same places as in the browser, at a terminal 160 characters wide (a browser window 1,120 pixels wide);
- each box is drawn with lines and corners, a field's label set into the top edge of its box and a group's title into its border, as the browser draws them;
- the menu's sections run across the top bar, and the chosen section's links run down the side;
- a box is as wide as it is in the browser: the login and the session page are small boxes in the middle of the window, and a field fills the width of its form.

The transcripts in these chapters are real text, captured from the running program, every box drawn with the line-drawing characters (`─` `│` `╭` `╮` `╰` `╯`) as the terminal draws it. This is the login page, a small box in the middle of the window, as in the browser:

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

## The home page

After logging in and choosing a business, its ledger and the language (the session page, as in the browser), the home page shows the menu: its sections across the top bar, the chosen section's links down the side.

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

## A form

A form looks as it does in the browser. This is the Cash Sale, from Chapter 3b: the date and the location to dispatch from in their boxes, the lines of the sale as a table, the payment method, and the button that completes the sale.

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
