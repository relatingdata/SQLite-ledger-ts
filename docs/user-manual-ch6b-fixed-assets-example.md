# Chapter 6b --- Fixed Assets Over Five Years: A Worked Example

Chapter 6 says what the Depreciated Assets screen does. This chapter
follows one small business's fixed assets from the day each is bought to
the day one is sold, across five financial years, and explains each
figure the application shows along the way. All the figures were
produced by the application itself. The test "fixed-assets-example"
re-enters this example and checks them, so this chapter cannot drift
from what the application does.

The business is **Hills Bakery**, an Australian sole trader registered
for GST, whose financial year runs from 1 July to 30 June. It owns three
assets:

| Asset | Class | Bought from | In service | Cost (ex GST) |
|---|---|---|---|---|
| Delivery van | Motor vehicles (cars) | Southside Motors | 1 October 2022 | $44,000.00 |
| Shop fit-out | Office furniture | Shopfitters | 1 February 2023 | $12,000.00 |
| Office laptop | Computers (laptop) | Computer Shop | 15 August 2023 | $2,400.00 |

On 15 November 2026 it sells the van to Hills Catering for $26,000 plus
GST.

## Step 1: the asset classes

The bakery starts on the **Asset Classes** tab with **Start from a
prototype** and chooses *Australia: ATO effective lives*. This gives the
bakery its own copy of each class, which it can change later. Each class
has two methods: one for the books and one for tax.

- **Motor vehicles (cars)**: 8 years. In the books, straight line, an
  eighth of the cost each year. For tax, diminishing value at 200% over
  the effective life, which is 25% of what is left each year.
- **Office furniture**: 10 years. Straight line in the books (10% a
  year), diminishing value for tax (20% of what is left).
- **Computers (laptop)**: 2 years. Straight line in the books (50% a
  year), diminishing value for tax (100%, so the whole cost goes in the
  first year).

The prototype's tax year starts on 1 July. That is also the bakery's
financial year, so the books and the tax schedules count in the same
years.

## Step 2: buying the assets

Each asset is bought on **Purchase of Asset**, in the **Register** tab.
The bakery gives:

- the class;
- the cost ($44,000.00 for the van);
- the day it went into service;
- no residual value, so it is written down to nothing;
- the tax code *GST on capital purchases*;
- the provider and the provider's invoice number (SM-2210 for the van).

That makes a real purchase invoice on account. The provider is owed
$48,400.00. The van's cost goes to the Motor Vehicles account, and the
$4,400.00 of GST is claimed on the next activity statement as a capital
purchase (label G10). The invoice is paid later, like any other bill.

Buying the asset also creates its depreciation schedule as a **recurring
journal**, DEP-Delivery van. It is listed under Recurring Transactions:
yearly, first due on 30 June 2023, nine occurrences. Each 30 June it
posts that year's charge, debiting Depreciation and crediting
Accumulated Depreciation: Motor Vehicles. Nothing has to be remembered
at year end: each charge posts when it falls due, and one still to come
is not posted until its day.

## Step 3: the first, part year

None of the assets was held for a whole first year, so each first
year's charge is that year's full charge times the share of the year's
days the asset was held. The days are counted from the in-service day to
30 June, both days included. A year is counted by its own length: 365
days, or 366 when it includes 29 February.

| Asset | Days held / days in year | Full year | First year |
|---|---|---|---|
| Delivery van (2022--23) | 273 / 365 | $5,500.00 | $4,113.70 |
| Shop fit-out (2022--23) | 150 / 365 | $1,200.00 | $493.15 |
| Office laptop (2023--24) | 321 / 366 | $1,200.00 | $1,052.46 |

For the van, $44,000 ÷ 8 = $5,500 a year, and $5,500 × 273 ÷ 365 =
$4,113.70. The laptop's first year, 2023--24, has 366 days because it
includes 29 February 2024.

## Step 4: year by year in the books

The **Depreciate** tab shows each asset's schedule. Each year says
**Posted**, **To come**, or (after a sale) **Ended**. This is the van's
schedule as it stood on 30 June 2026:

| Year to | Opening | Depreciation | Closing | |
|---|---|---|---|---|
| 30 June 2023 | 44,000.00 | 4,113.70 | 39,886.30 | Posted |
| 30 June 2024 | 39,886.30 | 5,500.00 | 34,386.30 | Posted |
| 30 June 2025 | 34,386.30 | 5,500.00 | 28,886.30 | Posted |
| 30 June 2026 | 28,886.30 | 5,500.00 | 23,386.30 | Posted |
| 30 June 2027 | 23,386.30 | 5,500.00 | 17,886.30 | To come |
| ... | | | | |
| 30 June 2031 | 1,386.30 | 1,386.30 | 0.00 | To come |

The part of the year not used at the start comes back at the end. The
ninth and last charge, $1,386.30, is just what is left, so the van is
written down to exactly nothing.

The shop fit-out is charged $493.15 in 2022--23, then $1,200.00 every
year after. Its last charge will be $706.85, in the year to 30 June
2033.

The laptop shows a whole life. It is charged $1,052.46 in 2023--24 and
$1,200.00 in 2024--25. In 2025--26 only the $147.54 that is left is
charged. Its recurring journal has no next date after that, and on the
**Sale of Asset** tab it is still held, at a book value of $0.00. The
business can keep using an asset that is fully written down. Nothing
more is charged for it.

On 30 June 2026 the **Sale of Asset** tab shows the assets held:

| Asset | Cost | Depreciation so far | Book value |
|---|---|---|---|
| Delivery van | 44,000.00 | 20,613.70 | 23,386.30 |
| Office laptop | 2,400.00 | 2,400.00 | 0.00 |
| Shop fit-out | 12,000.00 | 4,093.15 | 7,906.85 |

The accounts agree with this table. Motor Vehicles is $44,000.00, less
Accumulated Depreciation: Motor Vehicles $20,613.70. Furniture and
Fittings is $12,000.00, less $4,093.15. Computer Equipment is $2,400.00,
less $2,400.00. Across the four years, Depreciation has been charged
$27,106.85.

## Step 5: depreciation for tax

The **Tax Depreciation** tab shows each asset's decline in value for the
tax return, by the class's tax method. It is a schedule for the return
only. Nothing in it is posted, so it never changes the books. For the
van at 25% diminishing value:

| Year to | Opening | Decline in value | Closing |
|---|---|---|---|
| 30 June 2023 | 44,000.00 | 8,227.40 | 35,772.60 |
| 30 June 2024 | 35,772.60 | 8,943.15 | 26,829.45 |
| 30 June 2025 | 26,829.45 | 6,707.36 | 20,122.09 |
| 30 June 2026 | 20,122.09 | 5,030.52 | 15,091.57 |

The first year is part of a year, like the books: $44,000 × 25% × 273 ÷
365 = $8,227.40. After that each year is 25% of the opening value.
Diminishing value claims more than straight line early on, and less
later. After four years the van's tax value, $15,091.57, is $8,294.73
below its book value of $23,386.30.

The laptop's tax method is 100% diminishing value. Its first year claims
$2,104.92 (321 of 366 days), and the second year claims the $295.08 that
is left.

## Step 6: selling the van

On 15 November 2026 the bakery sells the van on the **Sale of Asset**
tab. It gives the day, the proceeds of $26,000.00, the customer Hills
Catering and the tax code GST. The application then does four things.

1. **The part year to the day of sale is charged.** From 1 July to 15
   November is 138 days, so $5,500 × 138 ÷ 365 = $2,079.45. That makes
   Depreciation for 2026--27 so far $2,079.45. The van's accumulated
   depreciation is now $22,693.15 and its book value $21,306.85.
2. **A sales invoice is raised** to Hills Catering for $26,000.00 plus
   $2,600.00 GST. The GST goes on the activity statement like any other
   sale.
3. **The van comes off the books.** The invoice credits the $26,000.00
   proceeds to Motor Vehicles. A disposal entry, DISPOSAL-Delivery van,
   credits Motor Vehicles the rest of the cost, $18,000.00, and debits
   Accumulated Depreciation: Motor Vehicles its $22,693.15. Both
   accounts are back to nothing.
4. **The gain is recognised** in the same disposal entry. The van sold for $26,000.00 against a
   book value of $21,306.85. That is a gain of $4,693.15, credited to
   Gain on Disposal of Assets. A sale for less than book value would be
   debited to Loss on Disposal of Assets instead.

The recurring journal DEP-Delivery van ends on the day of the sale. Its
remaining years, 2026--27 to 2030--31, show as **Ended** and are never
posted. The van stays in the register as **Disposed**, with its history.
Nothing is removed.

Suppose the sale had been entered for a day before a charge already
posted, for example a sale dated 1 June 2026 entered in August. The 30
June 2026 charge would be **reversed**, not deleted, and the part year
to 1 June charged instead.

## Step 7: the sale for tax

When a depreciating asset is sold, Australian tax law needs a
**balancing adjustment**: the difference between what the asset sold
for and what was left of it for tax on the day of sale. After the sale,
the van's Tax Depreciation schedule stops at the day of sale and shows
it:

| Year to | Opening | Decline in value | Closing |
|---|---|---|---|
| 30 June 2027 | 15,091.57 | 1,426.46 | 13,665.11 |

The decline in value for 2026--27 is the year's $3,772.89 (25% of
$15,091.57) times 138 of the year's 365 days: $1,426.46. What was left of
the van for tax on the day of sale was $13,665.11. It sold for
$26,000.00, so the schedule shows a balancing adjustment of $12,334.89,
which is income on the 2026--27 tax return. Had the van sold for less
than $13,665.11, the difference would have been a deduction. No later
years are shown.

For a class taxed in a **pool**, such as the United Kingdom's main pool,
the sale comes off the pool instead (the Tax pool section), as Chapter 6
describes.
