# Chapter 8 — A Fourth Business: Trading Across a Border

The businesses in Chapters 3 to 5 each kept their books in one
currency. This chapter's business does not. "Tutorial Border Trading"
is a Canadian shop on the United States border: its books are kept in
Canadian dollars (CAD), its home or reporting currency, but half its
customers pay in US dollars (USD), and it holds US dollars of its own.

Three ideas carry the whole chapter:

- **Every account has a currency.** An account in USD holds US dollars
  and nothing else. Amounts in different currencies are never added
  together: the Trial Balance shows each currency in its own group, and
  every journal entry must balance in each currency on its own.
- **A foreign currency is bought and sold like any other item.** Buying
  US dollars is a purchase, with a quantity (how many US dollars) and a
  total (what they cost in Canadian dollars), exactly as buying a carton
  of syrup is. Its exchange rates are simply its buy and sell prices.
- **At the year end, the whole position is stated in the home
  currency.** Once the year's final reports are prepared, one entry
  values everything held in US dollars at that day's rate, so the
  Balance Sheet in Canadian dollars shows the business as a whole. The
  entry can be revised if the rates or the figures change.

Every picture in this chapter was taken by the tutorial's own test, run
through a real browser (`make test-e2e-border-tutorial-browser`); the
same steps also run through the API and the terminal.

## Setting up the business

The business is created as in Chapter 3, with two differences on the
New Business screen: its home currency is **CAD**, and it has one
further currency, **USD**. The second currency gets its own bank
account straight away, `Cash at Bank (USD)`, beside the Canadian one.
The owner puts CAD 10,000.00 into the business, and one item, Maple
Syrup 500ml, is bought in: 100 bottles at CAD 6.50 each, from the
Canadian bank account.

## Two tills, two currencies

The shop, "Border Store", has two tills side by side. On the POS
Terminal screen, **Add a foreign-currency terminal** adds a till with a
name and a currency: "CAD Till" with no currency (it takes the home
currency), and "USD Till" with USD. Adding a till in USD also records
that the store trades in US dollars.

![The POS Terminal with its two tills](manual-images-border-tutorial/pos_tills.png)

A sale is made at whichever till the customer pays at. The same syrup
sells for CAD 12.99 at the CAD till and USD 9.99 at the USD till:
ten bottles at one, eight at the other.

![A sale at the USD till](manual-images-border-tutorial/pos_usd_sale.png)

One till can do the work of both. Give it two currencies when adding
it, "CAD USD", and it has a cash drawer for each. The POS Terminal then
shows **Paid in** for that till: choose the currency the customer pays
in, and the sale is priced, taken and recorded in it, its cash going
into that drawer. The first currency is the drawer the till starts on.

![One till with a drawer for each currency](manual-images/pos_two_drawers.png)

The sale at the USD till is in US dollars from end to end: the US
dollars go into `Cash at Bank (USD)` and the revenue into the USD
version of the sales account. Its cost is a different matter. The
bottles were bought in Canadian dollars, so they leave the stock at
what they cost in Canadian dollars, and that cost is recorded in
Canadian dollars. Stock is always valued in the currency it was bought
in.

## Exchange rates

Exchange Rates (under Configuration) holds each currency's prices in
another, to four decimal places. Here the business buys US dollars at
1.3500 Canadian dollars each and sells them at 1.3600.

![Exchange Rates: USD's buy and sell rates in CAD](manual-images-border-tutorial/exchange_rates.png)

## Buying and selling US dollars

The same screen buys and sells a currency. The business buys USD
1,000.00 for CAD 1,372.00 (a quantity and a total, as for any item),
and some weeks later, when the rate suits, sells USD 400.00 for CAD
552.00.

![Exchange Rates after a sale of US dollars](manual-images-border-tutorial/currency_sold.png)

What was sold cost the business CAD 548.80: four tenths of the
CAD 1,372.00 paid for the thousand. The difference, CAD 3.20, is a
realized gain, and appears in the Profit and Loss in Canadian dollars
as `FX Gain/Loss`. As with any stock, the dollars bought first are the
first sold.

## Each currency balances on its own

The Trial Balance shows each currency in its own group, with its own
debit and credit totals, each balancing.

![The Trial Balance, one group per currency](manual-images-border-tutorial/trial_balance_by_currency.png)

The Balance Sheet, the Profit and Loss and Stock on Hand each have a
**Currency** choice. It starts on the home currency and lists every
currency the books hold amounts in. In Canadian dollars, the Balance
Sheet shows the Canadian accounts only:

![The Balance Sheet in CAD](manual-images-border-tutorial/balance_sheet_cad.png)

In US dollars, it shows the US accounts only, and balances on its own:

![The Balance Sheet in USD](manual-images-border-tutorial/balance_sheet_usd.png)

`FX Conversion Clearing (USD)` is the other half of the US dollars that
were bought: the dollars are in the bank, and what they cost is held in
`FX Conversion Clearing (CAD)` on the Canadian side, as an item's cost
is held in its inventory.

## The year end, in the home currency

When the year's final reports are prepared, the Year End Close screen's
**State the year in the home currency** section works out, as at the
last day of the year, what everything held in US dollars is worth in
Canadian dollars at that day's sell rate. **Preview the translation**
shows the entry, account by account, before anything is posted, with
the US dollar net assets and the rate used; **Accept and translate**
posts it, dated the last day of the year.

The entry is in Canadian dollars only. It records the US dollar
position as `Foreign Net Assets (USD)`, and the difference from what
those dollars cost, or were earned as, goes to the `Foreign Currency
Translation Reserve` in equity: the gain or loss on holding US dollars
that has not been realized by selling them. The US dollar accounts
themselves are not touched.

The rates are often revised before the reports are final. Here the sell
rate is revised to 1.3650 and the translation run again: only the
difference is posted, as a second entry of the same date.

![The translation, accepted](manual-images-border-tutorial/translated.png)

The Balance Sheet in Canadian dollars now states the whole business:

![The Balance Sheet in CAD after the translation](manual-images-border-tutorial/balance_sheet_translated.png)

Cash in the Canadian bank is CAD 8,659.90: the owner's CAD 10,000.00,
less CAD 650.00 for the syrup, plus CAD 129.90 from the CAD till, less
CAD 1,372.00 for the US dollars, plus CAD 552.00 for those sold. The
USD 679.92 held (USD 79.92 from the USD till, and USD 600.00 of the
dollars bought) is worth CAD 928.09 at 1.3650.

## What this chapter does not cover yet

Invoicing a customer, or paying a supplier, in US dollars on account
(rather than at the till), and a till with two cash drawers that takes
either currency for the same sale, are designed but not yet built.
