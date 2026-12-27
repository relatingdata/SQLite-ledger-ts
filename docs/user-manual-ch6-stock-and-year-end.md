# Chapter 6 --- Stock, Its Cost, and the Year-End Stock Take

This chapter describes how the application works out what your stock cost
you, and how the stock take at the end of the financial year corrects the
books, how the room your stock takes up is kept, and where to see all of
it. "Which middleware runs", at the end, says which rules apply where; the
tutorials in Chapters 3 to 5 run on both.

## Start small: one item, one place

The smallest business this application serves is a sole trader who buys
ice and sells it for cash. He needs one item, `Ice`, and nothing else: no
locations, no categories, no customers. Buying 50 bags at $1.00 and selling
40 at $2.00 gives him one Sales account, one Cost of Goods Sold account and
one Inventory account, each simply called `Ice`, and a profit of $40.00.

Even so, he should set up two locations — **Home** and **Stall**, say —
as soon as he keeps stock in both. The application then keeps a separate
count and a separate value for each place, so he can see what is left at
the stall at the end of the day and what is still in the freezer at home,
and a stock take can be checked place by place. Nothing else changes: the
same purchase and sale screens simply ask which location.

## What stock costs: first in, first out

The prices you pay change: the same bag of ice costs $1.00 in March and
$1.30 in April. When you sell a bag, the application has to decide which
price it cost you, because that is the sale's cost of goods sold and it
decides your profit. It uses **first in, first out** (FIFO): stock is
assumed to leave in the order it arrived, so the oldest stock goes first,
at the price it was bought at.

### Layers

Every delivery that arrives with a price (a cash purchase, a purchase on
credit, a delivery against a purchase order) is kept as a **layer**: so
many units at so much each, at that location. A location's stock of an
item is its layers, oldest first. Stock leaving (a sale, a transfer, a
write-off) is taken from the oldest layer until it is used up, then from
the next.

> **Example: one location, three events.**
>
> | Event | Layers afterwards (oldest first) | Cost of what left |
> |---|---|---|
> | Buy 10 bags at $1.00 | 10 at $1.00 | |
> | Buy 10 bags at $1.30 | 10 at $1.00; 10 at $1.30 | |
> | Sell 12 bags | 8 at $1.30 | 10 × $1.00 + 2 × $1.30 = **$12.60** |
>
> The sale's cost of goods sold is $12.60, not 12 × the latest price
> ($15.60) and not 12 × the average price ($13.80). The 8 bags left are
> worth $10.40, and that is exactly the balance of the location's
> Inventory account.

### Transfers carry their layers

Each location has its own layers. A transfer takes stock from the oldest
layers where it leaves, and it arrives as those **same layers**, at the
same prices, not as one batch at a blended price. So the oldest stock is
still the first to go at its new home too.

> **Example: the stall restocks from home.** Home holds 8 bags at $1.30
> and then buys 5 more at $1.60. It sends 9 to the Stall: the 8 at $1.30
> and 1 at $1.60, $12.00 in all. Home keeps 4 at $1.60 ($6.40). The Stall
> now holds two layers, 8 at $1.30 and 1 at $1.60, so when it sells 8 the
> cost is 8 × $1.30 = $10.40, and its last bag is still worth $1.60.

The value moves with the stock: the transfer posts $12.00 out of Home's
Inventory account and into the Stall's, so each location's books show
what its own shelves hold. A transfer is never income: no sale, no
profit, just stock and its cost changing places.

### Part of a layer

When only part of a layer leaves, it takes its share of that layer's
cost, rounded to the cent; the units left behind carry the rest, so the
last unit out takes any rounding and the layer comes to exactly what was
paid for it.

> 3 bags cost $1.00 together. Selling 2 costs $0.67; the last bag then
> costs $0.33, and $0.67 + $0.33 = $1.00.

### Write-offs and stock found

- **Pick and Dispatch** (Accounts Receivable) sends a draft sales invoice from a location: it lists each stock line with where the item is kept; tick each once it is in hand, then **Dispatch and post the invoice**, which sells the stock from the location and posts the invoice. It will not dispatch while a line is unticked.
- **Lots.** On **Write-offs & Expiration**, stock can be received as a lot (a batch number in a hierarchy you make, with its received and expiry dates), and **Use stock from its lots** takes a quantity from the lot that expires first, then the next, and says what came from which lot. The Expiring Stock list shows what each lot still holds.
- **Write-offs** (broken, lost or expired stock) are costed the same way,
  oldest first.
- **Stock found** at a count during the year, that the books did not
  hold, is valued at the price of the most recent delivery.

### Stock with no cost recorded

Stock can arrive with no price on it: a delivery recorded as a quantity
only, or stock whose cost was entered separately as a general journal
entry against the item's Inventory account. Such a layer holds the units
but no value.

Such stock leaves at no cost: a sale of it has no cost of goods sold,
and a transfer of it moves no value.

So record the price with the delivery (a purchase, or a receipt against a
purchase order) whenever you can: the layers are then right from the
start, at every location.

### Where you see it

- **Cost of goods sold** on the Profit and Loss, and *Margin* in *Sales
  and Margin*, are the first-in, first-out cost of the units sold, at the
  location they left, so the margin is right per location.
- **What it cost** in *General Ledger → New Stock on Hand* is the value of
  the layers each location still holds.
- **The Inventory account** of an item at a location always equals the
  value of its layers there. Nothing extra is stored: the layers are read
  back from the journal itself, so they cannot drift from the books.

### At the year end

The year-end stock take replaces the layers with one average cost, as
described in "The year-end stock take" below. From then on, stock
received later forms new layers on top of that one.

> **Why first in, first out?** It matches how most businesses sell (the
> oldest stock first, before it dates or spoils), it leaves the stock you
> still hold valued at your most recent prices, and every cost can be
> traced back to the delivery it came from. FIFO is one of the usual ways
> of working out the cost of trading stock; check with your accountant
> how your business must value its stock for tax.

### Landed costs: freight, duty and insurance

What it cost to bring goods in is part of what they cost. **Landed
Costs** (under Purchases) takes the purchase invoice the goods came on,
who billed the freight, duty or insurance, the amount (net of any tax
claimed back) and its tax code. The bill is posted on account from that
provider, so it is paid like any other bill, and the amount is spread
over the invoice's goods by their value or by their quantity. What is
still on hand takes its share into stock, so it is in the cost when it
is sold; what has already been sold takes its share straight into cost
of goods sold. Both are the goods' own location and item accounts, so
the Gross Profit report shows margins after freight. For example, 10 rum
bought at $30.00 and 10 gin at $10.00 on one invoice, 5 rum sold, then
$80.00 of freight by value: the rum's share is $60.00, $30.00 into
stock and $30.00 into cost of goods sold; the gin's $20.00 all into
stock.

## Storage space: how much room is left

Each location's physical storage space is kept too, as a count of its own,
never as money: it never appears on the Trial Balance or any financial
report.

- The spaces are yours: any combination of values of hierarchies you
  define (High or Low shelving, Inside or Outside, Cold or Ambient, a
  Keg or a Carton --- as many factors as you like). A location has room
  in a space once you set its capacity there with the **Storage
  Capacity** form; until then the Chart of Accounts shows it as
  virtual, under Storage.
- Setting a capacity records it as **Installed**, all of it
  **Remaining**; changing it records the difference.
- Stock received at a location takes up each space there whose values
  it has --- given when it is received, or its item's own --- moving
  room from Remaining to **Occupied**; stock sold, transferred out or
  written off moves it back. Opening containers frees the container's
  space and takes up the space of what was inside.
- Installed always equals Occupied plus Remaining; the report's
  *Balanced?* column checks it.
- Nothing stops a delivery that would overfill a space: Remaining then
  goes below zero, which is how you see it, and the stock listing marks
  the location *Over capacity*.

> **Example.** Riverside has 1,000 of Low Inside shelving. After
> receiving 360 bottles kept Low Inside and selling 115, it shows
> Installed 1,000, Occupied 245, Remaining 755.

**Where to see it:** *Inventory → Inventory and Storage* (also a tile on
the Reports page) shows each location's Installed, Occupied and Remaining
space. *General Ledger → New Stock on Hand* shows the stock itself:
quantity, what it cost, and its value at retail.

## Seeing stock and margins by item and location

*New Stock on Hand* (General Ledger menu) and *Sales and Margin*
(Accounts Receivable menu) break
their figures down by any two of Item, Category, Location and your own
hierarchies (such as Division). Drag a field into **Rows** or **Columns**,
or click it; drag it back, or click it, to remove it. An empty zone means
"all together". The ⇄ button swaps rows and columns, and the list under
each zone narrows it to one value.

Each row is shaded from red (its weakest cell) to green (its strongest),
so an item's under-performing and excellent locations stand out; swap the
axes to see each location's best and worst items. Click a column heading
(Sales, Margin %, Qty, ...) to shade by that figure instead. Two fields of
the same kind, such as Item and Category, cannot be crossed: the one you
drop bounces back.

Cost of goods sold in *Sales and Margin* is the first-in, first-out cost
of the units sold at that location, so margin is shown per location.

## Fixed assets and depreciation

Depreciated Assets (under General Ledger) keeps what the business owns
for longer than a year: vans, computers, furniture, buildings. Each asset
belongs to an **asset class**, which says how it depreciates in the
books and, separately, for tax. **Start from a prototype** on the Asset
Classes tab makes a country's classes the business's own: Australia's
effective lives (diminishing value for tax), the United Kingdom's
capital allowances (the main pool at 18%, the special rate pool at 6%,
full expensing), or the United States' MACRS tables (buildings by the
mid-month convention). A business can add its own classes, by straight
line over a life, diminishing value at a rate, or a table of each year's
percentage of the cost. Each ledger keeps its own register of assets.

A class whose tax method is **Pool** puts its assets in a named **tax
pool**, as the United Kingdom's main and special rate pools are: the
**Tax pool** section of the Tax Depreciation tab shows each year's
opening balance, the assets added at cost, those sold taken off at what
they sold for, the writing down allowance and the closing balance. A
pool no bigger than its small pool amount is written off whole, and one
taken below nothing by a sale gives a balancing charge.

**Purchase of Asset** buys it from a provider: a purchase invoice on
account, paid later like any other, at its cost, with the day it went
into service and its residual value. Given a tax code, the GST or VAT on
it is claimed back and appears on the return (for Australia, in G10).

Buying an asset also schedules its depreciation as a **recurring
journal**, DEP- and the asset's name, listed under Recurring
Transactions: a charge at each financial year end, the first year by the
days the asset was held, until it is written down to its residual value.
Each year's charge posts when it falls due: Depreciation is charged and
the class's accumulated depreciation grows. The **Depreciate** tab shows
an asset's schedule, each year posted, to come, or ended.

The **Sale of Asset** tab lists the assets held, with what each cost,
its depreciation so far and its book value. Selling one to a customer
raises a sales invoice for the proceeds, taxed by its code; with no
customer it is scrapped. Either way it is depreciated for the part of
the year to the day it goes, its recurring journal ends that day, its
cost and depreciation come off the books, and the gain or loss against
what it sold for is shown. Nothing posted is ever removed: if the day is
before a charge already posted, that charge is reversed.

The **Tax Depreciation** tab shows an asset's depreciation for tax, year
by year, by its class's tax method. It is a schedule for the tax return,
and is not posted. Once an asset is sold or scrapped, its schedule stops
at the day, and shows what it sold for and the **balancing adjustment**:
what it sold for less what was left of it for tax, income on the return
when it sold for more, a deduction when for less.

Chapter 6b follows a bakery's van, shop fit-out and laptop through five
years, from purchase to sale, with every figure explained.

## Bad and doubtful debts

Bad Debts (under Accounts Receivable) deals with what customers may never
pay. Its **Rules** are the business's own: once a debt is so many days
overdue, what share of it, net of GST or VAT, to provide for (say a tenth
at 30 days, half at 90). A customer can be given its own share, whatever
the age of its debts.

**Show doubtful debts** lists each sales invoice outstanding on a day
with the share to provide for; **Provide** raises or lowers the
Provision for Doubtful Debts to the total, charging the difference to
Doubtful Debts.

**Write off a debt** takes what is still owed on a sales invoice off the
customer: the GST or VAT on it is claimed back on the tax return, the
rest comes from the provision as far as it goes and then is charged to
Bad Debts, and the invoice is settled. Money received later for a debt
written off is **recovered**: Bad Debts Recovered, with its share of the
tax owed again.

## Loans and interest

Loans (under General Ledger) keeps what the business has borrowed.
**Borrow** records a loan from a lender (a provider): the amount, the
interest rate a year, the day it is drawn, its term in months, whether
it is repaid monthly, quarterly or yearly, and how: **principal and
interest** (equal instalments), **interest only** (the principal at the
end), or **equal principal**. A loan fee is taken from the money drawn
and charged over the instalments. The instalments are paid from Cash and
Bank, another account, or owed to the lender.

Each loan is repaid by its own **recurring journal**, LOAN- and the
loan's name, listed under Recurring Transactions: each instalment posts
when it falls due, its interest worked out on what is owed then. The
**Schedule** tab shows the instalments posted and those to come.

**Extra repayment or payout** repays some of a loan early, making later
instalments smaller or fewer; repaying all that is owed pays it out,
with the interest to the day since the last instalment. Nothing posted
is removed: an instalment after the payout day is reversed. At a
financial year end, **Accrue interest** charges each loan's interest
since its last instalment to the year it belongs to, reversing it the
next day so the next instalment is charged in full.

## Income tax

Income Tax (under General Ledger) is the business's own income tax,
which depends on what the business is. On the **Settings** tab, **Start
from a prototype** makes a country's treatment the business's own:

- A **company** pays tax on its taxable income: Australia 30%, or 25% for
  a base rate entity; the United Kingdom 19% up to £50,000, 25% over
  £250,000, with marginal relief between; the United States 21%.
- A **partnership** pays none itself: its profit is shared among the
  partners' current accounts, equally unless **A partner's share** sets
  each one's share.
- A **sole trader's** profit is the owner's, carried to Owner's Capital.

The prototype's income year is also the business's financial year when
it has none of its own.

The **Year** tab shows a year's income tax. For a company, it starts
from the profit before tax. It adds back the depreciation in the books
and takes off the depreciation for tax, by the difference between what
the fixed assets are carried at in the books and for tax. It sets
against it any losses of earlier years not yet used, and works out the
tax by the scale. It also shows the deferred tax liability: the same
difference at the company's rate. For a partnership or a sole trader it
shows each one's share of the profit.

**Provide for the year** posts it, before the year's books are closed:

- a company's tax to Income Tax Payable, and the change in its deferred
  tax to Deferred Tax Liability;
- partners' or an owner's profit from Retained Earnings to their
  accounts.

Providing again for the same year reverses the earlier provision first.

## Quality: inspections and held stock

Quality (in the menu) keeps the checks the business makes on its stock,
as ISO 9001 and food safety (HACCP, ISO 22000) ask: what was checked,
when, by whom, what was found and what was done about it, never removed.

**Checklists** are the business's own. A checklist has a stage
(receiving, for goods from a supplier; in-process, for a step of making;
final, before goods leave; monitoring, for regular checks such as a cool
room) and may be for one item, supplier or location. Add its checks one
by one: a **pass or fail**, a **measure** with a lower and upper limit
(either may be blank) and a unit, or a **note**.

**Inspections**: first, once, choose the **quarantine location**, a
location kept apart for stock on hold. Then **Start an inspection** of
an item at a location (and its lot, if it is kept in lots) against a
checklist, answer each check by its number (pass or fail; a number for a
measure; anything for a note), and **Finish** it. It passes when every
answer does. If any fails, the stock inspected is moved to the
quarantine location and a nonconformance report (NCR-1, NCR-2, ...)
opened, naming what failed. **An inspection's answers** shows each check
with its limits and answer.

**Nonconformances**: stock can also be held by hand, as on a customer's
complaint (say why). Held stock is not on hand where it came from, so it
cannot be sold, picked or used; a held lot is passed over. Record what
becomes of it, all at once or part by part:

- **Released**: used as it is (a concession) or passed when inspected
  again; it goes back where it came from.
- **Reworked**: made good and put back.
- **Scrapped**: written off at what it cost, the cost of poor quality,
  in Write-offs.
- **Returned to supplier**: the supplier then owes back what it cost and
  the GST claimed on it.

A report closes when nothing is left held.

### Instruments, reagents and batches

**Instruments** keeps the thermometers, scales, gauges and analysers
tests are made with, how many days a calibration holds, and each
calibration (passed or failed, its certificate, who made it). On
Inspections, record the **instrument used** and any **reagent used** (an
item kept in lots: test strips, a culture medium) by its lot and where
it is kept. An instrument out of calibration, or a reagent lot past its
expiry, is refused. If an instrument fails a calibration, **Tested since
its last good calibration** lists what it was used on, to be tested
again.

Checklists of each stage give a batch's checks **before** (receiving its
ingredients), **during** (in-process) and **after** (final, and
monitoring while stored). **A batch's record**, on Quality Review, lists
them all for one lot, in that order, with what each used.

### Catching false results

**Quality Review** is for whoever oversees the inspectors (give it only
to them, with user roles). A **control sample** is a sample whose
outcome is known, given to an inspector as ordinary stock: it looks like
any other inspection to them. A good sample failed is a *false
positive*; a bad one passed, a *false negative*.

**The review** compares, for each inspector, instrument, checklist and
supplier, how often inspections fail with how often all of them do, and
flags what looks wrong:

- a **failure rate high** or **low**, far from the rest (with five or
  more inspections): one inspector failing much more, or much less,
  than the others;
- a **control sample missed**;
- **answers changed to pass**: a failing answer later replaced by a
  passing one, twice or more (each answer counts how often it was
  given);
- **readings bunched near limits**: most measures just inside a limit,
  a sign of readings nudged to pass.

A flag is a reason to look, not proof: the same food may simply be
worse from one supplier.

## Cards and petty cash

Cards and Petty Cash (under General Ledger) keeps the business's credit
cards and petty cash floats, and the receipts paid with them.

- **New credit card** adds a card with its limit. What is spent on it is
  owed on the card (a liability) until **Pay a credit card** pays it from
  the bank: all it owes, or an amount.
- **New petty cash** adds a float (say $200 at the front desk) and fills
  it from the bank. **Top up petty cash** fills it back to its float from
  the bank, by what was spent; petty cash counts as cash in the statement
  of cash flows.
- **A receipt** records what was paid by card or from petty cash: who was
  paid, the expense account, the amount as the receipt reads with tax
  included, and its tax code. The tax is taken out of the amount, so a
  $110.00 receipt under 10% GST puts $100.00 to the expense and $10.00 of
  GST to be claimed. A card may not go past its limit, nor a float pay
  out more than it holds.

The list shows each card and float with its balance, its limit or float,
what is left to spend, and what a float needs to be full. Cards and
floats can be reconciled against their statements like bank accounts.

## Bank files

Bank Files (under General Ledger) pays suppliers and staff through the
bank's internet banking. Enter and post the payments as usual (a payment
batch, wages, reimbursed expense claims), then make the day's bank file
and upload it to the bank, which makes the payments. The file is in the
Australian banks' format, called ABA, Cemtex or Direct Entry.

First, once: **The business's bank** keeps the bank account's BSB and
account number, the bank's three-letter code (WBC, CBA, NAB, ANZ…) and
the user name and six-digit user ID the bank gave the business for
direct entry. **Where a payee is paid** keeps each supplier's or
employee's BSB and account number, and the account's name if it is not
theirs.

**Make a bank file** asks which account paid, the day, a short
description (up to 12 characters, shown on the bank's records) and
whether to add a balancing debit (some banks ask for one; most don't).
It shows how many payments the file holds and their total, and a link
that downloads it. A file can be made again for the same day; it holds
the same payments. A payee without bank details is named, so their
details can be kept first.

## Documents

Documents (under General Ledger) keeps the paperwork behind the books
with them: the receipt for a card payment, a supplier's invoice, a
contract. **Keep a document** asks what it is kept with, the reference
of an entry, an invoice or an expense claim, and the file to keep, of
any kind up to 5 MB. **Documents kept** lists the documents of a
reference, each a link that downloads it as it was kept. A document is
never removed; a better scan is simply kept beside the first.

## Expense claims

Expense Claims (under General Ledger) is for what staff paid for the
business out of their own pocket. **A claim** records the employee, who
was paid, the expense account, the amount as the receipt reads with tax
included, its tax code and the receipt number. It posts nothing until
**Approve or decline** decides it: approved, the expense and its tax are
posted as for a card receipt and the business owes the employee (under
Expense Claims, a liability); declined, with a reason, it stays on the
list and posts nothing. **Reimburse an employee** pays them all they are
owed for approved claims from the bank, and those claims show as
reimbursed. For example, a $44.00 taxi under 10% GST approved puts
$40.00 to the expense and $4.00 of GST to be claimed, and reimbursing
pays the employee $44.00.

## Accruals

Accruals (under General Ledger) records amounts earned or incurred by
the end of a period but not yet invoiced: June's power, billed in July;
wages owing at the year end; work done but not yet billed. **Accrue**
records one: its name, the account, the amount before tax, the day it is
accrued to and, if not the day after, the day it reverses. An expense is
accrued to Accrued Expenses; an income account is accrued from Accrued
Income. On the day it reverses, the accrual is taken back by itself, so
when the invoice comes it is posted in full as usual and only the
difference falls in the new period. The list shows each accrual and
whether it has reversed, and in which ledger.

**Across the year end.** A reversal, a prepayment's later months, a
loan's instalments and an asset's depreciation are all schedules, and
each entry lands in the ledger of the period its day belongs to. When the
year is rolled over into a new ledger, anything already posted in the old
ledger for a day after the year end is reversed there and posted in the
new ledger instead, and the schedules carry on in the new ledger. An
accrual made in the old ledger after the rollover (an adjustment the
accountant asks for) also corrects the new ledger's opening balances: the
liability carried forward, the cost in Retained Earnings.

## Prepayments and insurance

Prepayments (under General Ledger) keeps costs paid ahead for some
months: business insurance, key person insurance on an owner or a key
employee, a subscription, rent paid in advance. **Pay ahead** buys one
from a provider on a purchase invoice to Prepayments, its GST or VAT
claimed by its tax code. Its own **recurring journal**, PREPAID- and its
name, charges it to its expense account a month at a time, the last
month taking any rounding. The list shows what is charged so far and
what is still prepaid. Months after the year end are charged in the new
year's ledger once it is opened (see Accruals).

## Fringe benefits

Fringe Benefits (under Human Resources) records benefits given
employees and their families: an executive's car or leased vehicle,
child care, school fees and education for dependants, an employee's
higher education, compulsory training. Nothing is built in: **FBT
prototype** makes a country's benefit categories, rate, gross-ups,
reporting threshold and FBT year the business's own (Australia's is
shipped). **Give a benefit** records one: who it is given to, its
category, the days it is given, its cost or a car's base value and
business use, what the employee pays, and how much the employee could
otherwise have deducted. The **FBT Return** tab works out each
benefit's taxable value for the year, grosses the values up by type,
works out the tax, and lists each employee's reportable benefits over
the threshold; **Lodge the return** charges the tax to FBT Payable,
once a year.

## The year-end stock take

At the end of each financial year the business counts what it actually
holds. The books are only as true as that count, so it matters.

The count is taken **item by item, location by location**. For each line
the application shows what the books say is there and lets you confirm the
real figure.

At the year-end stock take:

- **Every line is recorded**, even when the count agrees with the books.
- **A difference is valued at the average cost** of what was held at that
  location — not at the oldest price. Missing stock is written off; extra
  stock found is written on.
- **From the count onwards, the stock is held at one average cost.**
  For example, 5 bags left at $1.00 and 10 at $1.60 become 15 bags at $1.40.
  The new year starts from that figure.

### Three ways to confirm the count

1. **At the point of sale.** A terminal at each location lists that
   location's lines; staff enter the number counted for each item.
2. **On a phone.** Someone walking the shelves confirms each line in the
   same way. Leaving the number empty confirms what the books say.
3. **Automatically.** Every line not yet confirmed by hand is confirmed at
   the books' quantity in one go. This suits a sole trader whose stock
   barely changes, or the slow-moving lines of a larger business.

You can mix the three: count the busy lines at the terminal, a few on the
phone, and confirm the rest automatically. A line counted twice keeps the
later count.

> **Does a small business have to count at all?** In Australia, a small
> business may not need a formal stocktake if it estimates, in good faith
> and in a way it can explain to the ATO, that the value of its stock
> changed by $5,000 or less over the year (see the ATO's *simplified
> trading stock rules*). The automatic option records that estimate as the
> count. Check with your accountant before relying on it.

### Trading carries on while you count

Businesses rarely stop trading to count. The application lets you open
the new financial year straight away — the new ledger starts with the
quantities and values the books held — and keep selling in it while the
count is finished.

When a count confirmed later differs from the books, **both years are
corrected**:

- **The old year** gets the write-off (or write-on), dated at the year end,
  so its profit and its closing stock are right. If its books were already
  closed, the difference is closed into Retained Earnings as well, so the
  old year still balances.
- **The new year** gets the same correction to its *opening* stock —
  quantity and value — against Retained Earnings, not against this year's
  profit. Sales already made in the new year are not changed.

> **Example.** The books held 15 bags worth $21.00 (an average of $1.40)
> when the new year opened, and 3 have been sold since. The count, as at
> the year end, finds 13. The old year writes off 2 bags at $1.40: its
> profit falls by $2.80. The new year's opening stock falls by the same 2
> bags and $2.80, against Retained Earnings; its own profit is untouched,
> and it now holds 10 bags.

Count as at the year-end date. If the count is taken a few days later,
allow for what was sold or received in between before confirming it.

## Ordering what is running low

Generate Purchase Orders (under Accounts Payable) looks at every item at
every location and proposes a purchase order for each one at or below
its reorder level. It orders enough to bring the item up to its maximum
level, or twice its reorder level when no maximum is set. It buys in
whole packages from the item's preferred supplier, and it leaves out
whatever is already on order and not yet received.

**Propose the orders** lists them. Nothing is ordered until **Place the
orders** is pressed. Each order is then an ordinary purchase order, and
a Stock Receipt fulfils it. Because the placed quantities are now on
order, running the screen again does not order them twice.

In the example, the cellar holds 2 of an item whose reorder level is 5
and whose maximum is 12, so 10 are ordered:

![The purchase order placed](manual-images/generate_purchase_orders.png)

The **Stock-Out Risk** report (under Reports) looks further ahead. For
each item at each location, it takes how much was used over the last
few days and how long the item's quickest source takes to deliver. It
lists those that will run out before an order placed today could
arrive. A source's delivery time is its **Lead time (days)**, entered
with the source on the Items screen. An item with no lead time on any
source is not listed.

## Invoicing what was dispatched

A Stock Dispatch against a sales order posts the sale: the customer
owes the amount, and the sale and its tax are in the books. Generate
Sales Invoices (under Accounts Receivable) then gathers each customer's
dispatches that are not on an invoice yet into one invoice per
customer. **Propose the invoices** lists them; **Write the invoices**
writes them. The invoices are not posted again. Each one is
outstanding until a receipt is allocated to it, and it appears in Aged
Receivables and on the Customer Statement.

In the example, one customer's two dispatches (10 at 15.00 plus 15.00
tax, and 2 at 10.00) become one invoice for 185.00:

![The invoice written](manual-images/generate_sales_invoices.png)

## Receiving and making payments

On AR Receipt (money from a customer) or AP Payment (money to a
provider), choose the customer or provider and type the amount. The
screen proposes at once how it settles their invoices: first any credit
notes they have, then the amount, each on the oldest invoice first, in
full while it lasts and then in part. The proposed amounts are filled
in beside each invoice. Check them, change any you like, and **Save**:
the payment and its allocation are recorded together.

In the example, a customer owes 5.00 on one invoice and 20.00 on a
later one, and pays 30.00: both are paid in full, and 5.00 is left over.

![A receipt's proposed allocation](manual-images/ar_receipt_proposal.png)

If the amount is more than the invoices take, the last row shows what
is left over. Saving turns it into a credit note (`CN-` and the
payment's reference), and the message names it. The next payment from
that customer or to that provider uses the credit note first, before
any of the new amount.

**Paying in a foreign currency.** Every amount of a foreign currency the
business receives (from customers, or bought) is held, at what it was
worth in the home currency when it came in, and is used oldest first:
so currency a customer paid can be sold, or used to pay a provider.
When a payment to a provider in their currency needs more of it than is
held, AP Payment shows, under the proposal, the currency to buy: the
shortfall, the sell rate and its cost in the home currency. Saving
approves that price, and the shortfall is bought first, then paid. On
Payment Batch the same price is shown beside the staged payment, and
approving it buys first. With no rate set for the currency, the payment
is refused until one is.

![A payment needing currency bought first](manual-images/ap_payment_currency_to_buy.png)

The Customer Statement lists a customer's credit notes with their
invoices, as negative amounts with what is left of each, and the total
owed is what the invoices have outstanding less the credit left. It is
negative when the business owes the customer.

## Shipping what was dispatched

Shipping (its own menu) follows a Stock Dispatch on its way. **Ship a
dispatch** takes a dispatch not shipped yet, the carrier, the tracking
number, the date and any freight paid for it; the freight is booked as
an expense, Freight Out, paid from Cash and Bank. Each dispatch is
shipped once. When the carrier confirms delivery, **Delivered** on its
row in Shipments records it.

![Shipping: a dispatch shipped by StarTrack with its freight](manual-images/shipping.png)

## Jobs

A job is smaller work done for a customer, a repair or a refit, whose
cost is gathered as it is spent (Jobs, under Projects & Jobs). **Open a
job** gives it a name and, if you like, its customer. Then, as the work
goes on:

- a **Stores card** issues materials from a location to the job, at
  their average cost;
- a **Time card** books an employee's hours to it, at their hourly
  wage.

Both go into the job's own account, Work in Progress, and the job's
cards list each one with its cost. **Close job** moves the whole cost to
Job Costs, an expense; a closed job takes no more cards.

![Jobs: a kitchen refit with its stores card and time card](manual-images/jobs.png)

## Approving in batches

Some businesses want a second person to approve what is posted. Three
screens under Vouchers hold a batch for that person:

- **General Ledger Batch** lists journal entries staged and not yet
  posted. Choose an entry under **Lines of** to see its lines, and
  **Remove** one that does not belong before approving it.
- **Payable Batch** lists purchase invoices saved as drafts (Purchase
  Invoices, **Save draft**). Choose the expense account the bills go
  to; the tax account is Sales Tax Payable unless another is given.
- **Payment Batch** lists payments to providers staged for approval.
  The screen stages them too: choose the provider, give the date,
  reference and amount, and press **Stage**.

On each, **Approve** posts one and **Discard** throws it away, posting
nothing. A discarded purchase invoice stays on record as void.

![A payment staged, awaiting approval](manual-images/payment_batch.png)

## Reconciling the bank

Each month, the bank's statement is checked against the books
(Reconciliation, under General Ledger). Choose the bank account, give
the statement's date and closing balance, and paste the statement in as
the bank exports it: a CSV file with a header row (Date, Description,
Amount, or Debit and Credit, and a Reference).

**Import and match** pairs each statement line with a posting of the
same amount within a week of it, preferring one whose reference the
statement quotes. What is left over falls into three kinds:

- **The bank's own items** are on the statement but not in the books:
  fees, interest, a direct debit, a customer's transfer not yet
  entered. They are proposed for posting, each to its account (a fee
  to Bank Charges, interest to Interest Received or Paid, anything else
  to Bank Suspense, to be moved to its proper account later), and
  **Post the bank's own items** posts them.
- **Unpresented cheques and payments** are in the books but not yet on
  the statement: the bank has not paid them yet.
- **Deposits not yet credited** are in the books but not yet on the
  statement either.

Each outstanding item shows how many days old it is: one still
outstanding after a month or two deserves a phone call.

In the example, the owner's capital of 5,000.00 is matched, a fee of
12.50 and interest of 3.10 are posted, and a cheque for the rent,
1,200.00, has not been presented yet:

![The statement matched, the bank's own items posted](manual-images/reconciliation_matched.png)

**Check the balance** shows the statement balance against the ledger
balance and what is outstanding; when they agree, **Close the
reconciliation** records it. The cheque is carried forward to the next
statement, and the lines already reconciled are never matched again.

![The reconciliation closed](manual-images/reconciliation_closed.png)

## Which backend runs

The business rules that turn what you enter on a form into journal
entries and records are one set, used alike by the web and terminal
screens and by the step runner. They run in either of two backends. The
screens use the original one. The new one, written in Erlang and
reading its rules from the application's configuration file, makes
every call the step runner makes, so every standalone test and all four
tutorials pass on it, but not yet every call the screens make.

The year-end count is available through the calls `getStockTakeSheet`,
`confirmStockCount` and `completeYearEndStockTake`, ready for a
terminal or phone screen; those screens are still to be built.

\clearpage

