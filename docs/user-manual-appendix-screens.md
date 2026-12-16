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

![The Stock Transfer screen — moving real, physical stock between two locations in the same city.](manual-images/stock_transfer.png)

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
