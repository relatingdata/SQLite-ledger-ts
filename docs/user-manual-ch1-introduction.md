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

## If you are used to separate ledgers

Many accounting packages keep a general ledger and, beside it, separate ledgers or modules for receivables, payables, cash receipts and cash payments, each posted to the general ledger in batches and reconciled to it at the end of the month. Here there is one ledger. Each screen posts to it at once, so there are no batches to post to the general ledger, and nothing that has to be reconciled to its control account.

| In separate ledgers | Here |
|---|---|
| The general ledger | The one ledger, which every screen posts to as you save. |
| The receivables ledger | Each customer is its own account under **Accounts Receivable** in the chart of accounts. The **Trial Balance** shows the control total with each customer beneath it; **Aged Receivables** and the **Customer Statement** show what each owes. |
| The payables ledger | The same, under **Accounts Payable**: each provider its own account beneath it, and **Aged Receivables** switched to AP for what is owed to each. |
| The cash receipts journal | **AR Receipt** for money from a customer; **Cash Sale** for a sale paid at once. |
| The cash payments journal | **AP Payment** for paying a provider, **Payment Batch** for paying several, and **Cash Purchase** for a purchase paid at once. |
| Posting a batch to the general ledger | Nothing to do. Where you want a second person to approve first, **Payments awaiting approval** holds payments, and the **General Ledger Batch** holds journal entries, until they are approved; each is posted as it is approved. |
| Reconciling a subledger to its control account | Nothing to do: the control account is made of the customers' (or providers') own accounts, so it cannot disagree with them. |
| The separate day books | Every entry is numbered in its book, and the number is its reference on **Journal Entries**: MAN for the general journal, SAL for sales, PUR for purchases, REC for cash receipts, PAY for cash payments, STK for stock, PRL for payroll and ADJ for adjustments, each in sequence with no gaps (`SAL-000 000 123`). The transaction's own reference (an invoice number, say) is kept as its description, and an entry can be found by either. |
| Month end and year end | **Close period** stops posting on or before a date (it can be reopened for a correction); **Year End Close** closes the year. The bank is still reconciled to its statement (**Match the statement**). |

## Navigating with the keyboard

The top bar and sidebar both, genuinely, respond to the keyboard, not just the mouse. With a real, top-bar section already focused, the Left/Right arrow keys move between sections, the same, real order they're shown in --- General Ledger, Accounts Receivable, and onward. With a real, sidebar link already focused, Up/Down does the same within that section's own, current list of links.

Pressing **Esc** while working in the main panel returns focus straight to the sidebar's own, currently-active link --- a quick way back to the menu without reaching for the mouse. If the panel has a real, genuine, unsaved edit pending, Esc asks first, rather than silently discarding it: confirm to discard and return to the menu, or cancel to keep working. This is still being extended, screen by screen, across the application; the Structured Editor (Configuration) is the first, real, working example of it today.

\clearpage

