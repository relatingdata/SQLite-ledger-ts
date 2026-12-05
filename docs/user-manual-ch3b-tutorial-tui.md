# Chapter 3b --- The Tutorial, in the Terminal

The previous chapter walked through building Tutorial Wine Retail Business through the web app, screenshot by screenshot. The same app also runs in a terminal: the terminal (text) user interface, in `tui/`, is the web app's own pages --- the same code --- drawn in characters instead of pixels. Every page has the same words in the same places as in the browser: the brand box and the clock at the top, the menu's sections across the top bar and their links down the side, each page's boxes, with a field's label set into the top edge of its box, and its tables and reports laid out as the web page lays them out. This chapter is its companion --- not a second walk through the whole story, but a look at the same business in the terminal.

Every picture below is drawn from real text, captured from the running terminal program --- never hand-typed --- each character in its cell and every border as the terminal draws it, in solid lines with rounded corners, against the same **Tutorial Wine Retail Business** the web chapter builds (created fresh by the same `shared-fixtures/tutorial-steps.csv` fixture, run through the backend directly rather than screen by screen, so the figures are those the web chapter shows by the end of its story). A terminal's own "screenshot" is its text, captured by `backend/scripts/capture-tui-transcripts.ts`, run by `make tutorial-section-user-manual-tui`, in a terminal 160 characters wide. Every box is drawn with the line-drawing characters (`─` `│` `╭` `╮` `╰` `╯`), as the terminal draws it.

## Moving around

The terminal is used as the browser is. **Tab** and **Shift+Tab** move from one field, button or link to the next; typing fills the field the cursor is in; **Enter** presses the button or follows the link that has the focus, or, in a field, submits its form; **Space** ticks a checkbox; **↑** and **↓** change a list's choice. The mouse works as in the browser: a click on a link, a button, a field or a list does what a click does there, and the wheel, **PageUp** and **PageDown** scroll a page longer than the terminal. When a page asks before it does something ("Delete this? It cannot be undone."), the question is shown over the page: **Enter** is OK, **Escape** is Cancel. **Ctrl+C** quits.

\clearpage

## Logging in

The same account, the same backend --- and the same login page, with its language list:

![Logging in](manual-images-tutorial-tui/01-login.png){height=70%}

\clearpage

## Choosing a business, ledger and language

As on the web app's session page: the business, its ledger, and the language the screens are shown in. **Continue** opens the home page. This tutorial's business is working in **Actual 2027-28**, the ledger rollover created for its second year:

![Choosing a business, ledger and language](manual-images-tutorial-tui/02-session.png){height=70%}

\clearpage

## The home page

The menu's sections are across the top bar; the one chosen lists its links down the side, as in the browser:

![The home page](manual-images-tutorial-tui/03-home.png){height=70%}

\clearpage

## General Journal

The same journal the web chapter's owner's capital, rent and year-end entries post through, reached fresh:

![General Journal](manual-images-tutorial-tui/05-general-journal.png){height=70%}

\clearpage

## Balance Sheet

The same report as the web app's Balance Sheet, as of today, in Actual 2027-28:

![Balance Sheet](manual-images-tutorial-tui/06-balance-sheet.png){height=70%}

\clearpage

## New Business

The same form as the web app's New Business page: the business type's questions and the accounts its Chart of Accounts prototype uses, then the name, financial year and its start date, partners, other currencies, the business type, the prototype and the reporting period, then **Create Business**. It is shown here only as it opens; this chapter creates no second business.

![New Business](manual-images-tutorial-tui/07-new-business.png){height=70%}

\clearpage

## Business Structure

The same three tabs as the web app --- **Org Chart**, **Item Hierarchies** and **Other Hierarchies**. The org chart's boxes are drawn as on the web page; the lines joining them are not, the terminal having no way to draw them. By the end of the web chapter, South Australia holds Adelaide Metro, with Head Office and Main Street Cellar in it, and Mount Barker Depot beside it; Jordan Lee is in Warehouse Ops and reports to Sam Carter:

![Business Structure](manual-images-tutorial-tui/08-business-structure.png){height=70%}

\clearpage

Item Hierarchies shows the values of the business's **Category** hierarchy, **Beer** and **Whiskey**:

![Business Structure](manual-images-tutorial-tui/08-business-structure-item-hierarchies.png){height=70%}

\clearpage

And Other Hierarchies lists every hierarchy, of items or of locations, with its values:

![Business Structure](manual-images-tutorial-tui/08-business-structure-other-hierarchies.png){height=70%}

\clearpage

## Purchasing

Each screen is shown as it first opens --- this chapter posts nothing, so the figures above and in the web chapter stay as they are.

**Purchase** (on account, from a provider):

![Purchasing — Purchase](manual-images-tutorial-tui/11-purchase.png){height=70%}

\clearpage

**Cash Purchase** (from the 'Cash' provider, posted and paid off in full the same instant):

![Purchasing — Cash Purchase](manual-images-tutorial-tui/12-cash-purchase.png){height=70%}

\clearpage

**Purchase Order** (a commitment to buy --- no ledger effect until a Stock Receipt fulfills it):

![Purchasing — Purchase Order](manual-images-tutorial-tui/13-purchase-order.png){height=70%}

\clearpage

**Payment** (to a provider --- debits their Accounts Payable balance, credits Cash and Bank). Once a provider is chosen, their posted invoices with something outstanding are listed under the payment, each with an amount to allocate to it:

![Purchasing — Payment](manual-images-tutorial-tui/14-payment.png){height=70%}

\clearpage

## Sales

**AR Sale** (the menu's **Sale** link --- a sale to a customer on credit):

![Sales — AR Sale](manual-images-tutorial-tui/15-ar-sale.png){height=70%}

\clearpage

**Cash Sale** (to the 'Cash' customer, posted and paid off in full the same instant):

![Sales — Cash Sale](manual-images-tutorial-tui/16-cash-sale.png){height=70%}

\clearpage

**Customers** --- the business's account-based customers. Choosing one shows their details, and their addresses, phones and contact people, as in the browser:

![Sales — Customers](manual-images-tutorial-tui/17-customers.png){height=70%}

\clearpage

## POS Terminal

The everyday retail register, at one of the business's retail locations:

![POS Terminal](manual-images-tutorial-tui/18-pos-terminal.png){height=70%}

\clearpage

## Locations

The business's locations, as the web app's Locations screen lists them:

![Locations](manual-images-tutorial-tui/19-locations.png){height=70%}

\clearpage

## Quotations

A quotation is a Sales Order staged but not yet posted. Each is listed with what can be done to it now --- **Mark sent**, **Accept → Order**, **Reject**, by its status:

![Quotations](manual-images-tutorial-tui/20-quotation.png){height=70%}

\clearpage

## Sales and Margin

The pivot of sales by any two of the business's axes, chosen above it:

![Sales and Margin](manual-images-tutorial-tui/21-sales-and-margin.png){height=70%}

\clearpage

## Year End Close

Closing the books and rolling over to the next financial year, on one page. Shown here only as it opens: this chapter posts nothing:

![Year End Close](manual-images-tutorial-tui/22-year-end-close.png){height=70%}

\clearpage

## Users

The users, and the roles each holds in a business:

![Users](manual-images-tutorial-tui/23-users.png){height=70%}

