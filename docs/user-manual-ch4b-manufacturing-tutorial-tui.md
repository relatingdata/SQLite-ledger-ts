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

