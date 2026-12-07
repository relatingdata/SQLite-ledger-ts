# The Reports API — `backend/src/db-reports.ts` and `backend/src/db-matrix-reports.ts` (the original middleware, retired)

## The core rule: balances for financial statements always come from `getLedgerBalances`, never from `account.balance_minor`

`account.balance_minor` (maintained by `commitStagedEntry`) is a single running total across every ledger a business has — it does not distinguish "Actual" from a budget scenario. Posting 100 to Actual and 500 to a Budget ledger for the same account adds both into that one column. Every financial statement in this file instead computes balances fresh from `journal_occurrences`, filtered to one specific ledger (`getLedgerBalances`), and that is the only place this filtering logic lives.

`getLedgerBalances` reads from `journal_occurrences`, not `journal_line` directly, so a recurring journal's virtual occurrences (a budget's monthly rent, stepped through a year) count toward a ledger's balances exactly like an ordinary one-off posting. Its accounts are `allAccountIds()`: every account with a posting whose reference is not a quantity or placement posting (`-QTY`, `LEVEL-`, `-PLACE-VALUE`, `-PLACE-ONORDER`, `-FULFILL-…`, and a lot's own quantity and cost, `-LOT-QTY…` and `-LOT-VALUE…`), less the accounts in a unit currency (`SPACE-`, `UNITS-`, an item's unit of measure). It does not walk the Chart of Accounts: an account under any root (a hierarchy value used as a counterparty, say) is counted, so the Trial Balance always balances. `realAccountIds()`, the Chart of Accounts walk, only marks which nodes of `getEntityTree` are postable accounts. `fromDate`/`toDate` are both optional; point-in-time reports (Trial Balance, Balance Sheet) only ever pass `toDate` ("as of"), while Profit and Loss needs both, since income/expense should accumulate only within the period, not from inception.

Tests (*Testing: Unit*, "Running the tests"):
- "Actual and a budget ledger are genuinely isolated in every financial statement — this is the whole point of having separate ledgers, and it was actually broken once" (`backend/test/db.test.ts`)

## `getBusinessReports` / `getChartOfAccounts`

Both walk the business's own Chart of Accounts (`resolveBusinessReportsCoaRootId`), and refuse a business without one.

`getBusinessReports` finds a category's report in two hops: the business's category relates to its global counterpart, whose `relation_id` is the report.

`getChartOfAccounts` additionally merges in accounts that live structurally outside the Chart of Accounts but have set a CoA leaf as their "Header Account" hierarchy parent — generically, for any entity, not hardcoded to `Customers`/`Vendors` — so a vivified customer/vendor account with a real balance still shows up under the right heading. Structural plumbing entities (`% — Hierarchy: %`, `% — Contact Type: %`) are excluded from that merged subtree.

Tests (*Testing: Unit*, "Running the tests"):
- "business_reports groups categories under their fixed report via relation_id" (`backend/test/db.test.ts`)
- "chart_of_accounts shows the real hierarchy including sub-accounts" (`backend/test/db.test.ts`)
- "reassigning a category to a different report via relation changes business_reports immediately" (`backend/test/db.test.ts`)

## Currency- and Profit-Center-tagged sibling accounts

`ensureCurrencyAccount(baseAccountId, currency, userId)` creates (or reuses) a currency-specific sibling of a base account — e.g. "Sales Revenue (USD)" next to "Sales Revenue" — per `docs/multicurrency-design.md`: a foreign-currency sale never converts at posting time, so its Revenue, Tax and Cash legs stay denominated in the sale's currency, each posted to its own currency-tagged sibling, balancing entirely within that currency group; its cost leg (COGS, Inventory) stays in the currency the stock was bought in, its own entry balancing in that currency (stock is valued in the currency it was bought in, *Reports by currency*). It takes the base account's **id**, not its name — scoped-uniqueness deliberately allows the same name at two different parent levels (e.g. a COGS leaf and an Inventory leaf for the same product/location), so a name-only lookup is ambiguous and could create one shared sibling for what should be two separate ones. It also resolves the sibling's own id explicitly before calling `setAccountCurrency`, rather than passing the name alone, because two different businesses routinely have same-named siblings (e.g. both have "Cash at Bank (USD)") and a bare name lookup could tag the wrong business's account.

`ensureProfitCenterRetainedEarningsAccount(baseAccountId, profitCenterName, userId)` is the equivalent for Profit Centers (`docs/profit-centers-design.md`): a postable sibling under the business's one shared Retained Earnings account, named `"{base} (Profit Center: {name})"`, created the moment that Profit Center first closes with a non-zero result. The parenthesized form means it never collides with, and nests cleanly under, a currency-tagged sibling built on top of it by `ensureCurrencyAccount`.

## `resolveCashAtBankAccount`

Looks in the business's own `Asset` category (`resolveBusinessCoaAccountId`). Three cases:

- Home currency (or none given): the business's `Cash and Bank` when its chart has one (its copy of the English CoA leaf), so a `Cash at Bank` made earlier for a foreign currency never takes its place; else `Cash at Bank`, created if missing.
- Another currency: a `(XXX)` child of `Cash at Bank` (created if missing), never of `Cash and Bank`.
- Existing currency leaves under that base are distinguished from a ledger-scoped rollover child (`resolveRolloverLines` creates a node named after the ledger itself, e.g. "Actual 2027-28", with `relation_id` pointing at that ledger) by matching only names ending in `(XXX)` — a plain single-currency "Cash at Bank" leaf that has been through a rollover otherwise gets a non-currency child and would wrongly look multi-currency.

So the cash leg of a foreign-currency sale (`completePosSale`) is in that currency, like its other legs, and the entry balances in each currency.

## Reports by currency

Amounts in different currencies are never added together
(`docs/multicurrency-design.md`, "A currency is bought and sold like any
other item"). Every account has a currency: its own `account.currency`,
or, when that is none (or the business's own home currency code), the
business's home currency (`getBusinessHomeCurrency`). `reportCurrencyOf`
gives an account's currency so (the home currency's code, or `''` when
the business has none set), and `inReportCurrency` says whether an
account's amounts are in a given currency.

So each money report is for one currency, `currency`, the business's home
currency when not given: `getBalanceSheet`, `getProfitAndLoss`,
`getProfitAndLossByAxis` (the profit-center P&L: a border business's
profit centers in USD, then in CAD) and `getCube` (the pivots: its
`postings` and `stockValue` measures). Each takes only the accounts in
that currency, and the Balance Sheet's Current Year Earnings is that
currency's net income, so each currency's sheet balances on its own. The
Trial Balance shows every currency at once, each in its own group with its
own subtotals (`by_currency`).

`getReportCurrencies(business, ledger)` lists the currencies a ledger
has amounts in: the home currency first, then the others in order, the
choices of each report screen's Currency field (`Choices=currencies`).

Tests (*Testing: Unit*, "Running the tests"):
- "Reports by currency: the Balance Sheet, the P&L, the profit-center P&L and the pivot each show one currency, every currency balancing on its own" (`backend/test/db.test.ts`)

## Trial Balance

`getTrialBalance` qualifies a display name (via `getQualifiedDisplayName`/`getCombinationDisplayName`) only for accounts that are both genuinely duplicated by bare name **and** actually have a non-zero balance in this specific business/ledger — checking `balances.get(id)` for a non-zero value, not just map-key presence, since `getLedgerBalances`'s map carries an entry (possibly zero) for every reportable account system-wide.

`has_quantity_postings` marks an account that has ever received a direct quantity-tracking posting (a journal reference ending `-QTY` — unit counts, not money), checked structurally against `journal_line`/`journal.reference`, not against `account.currency` being non-null — a genuine foreign-currency account is just as non-null as a quantity account, so a currency-based check would mislabel it.

`by_currency` gives independent per-currency debit/credit subtotals, each checked for balance on its own — because this schema's rule is that a single journal entry may span multiple currencies, but every distinct currency present must independently balance to zero, so a caller checking for a genuine imbalance should prefer this breakdown over the single combined total.

Tests (*Testing: Unit*, "Running the tests"):
- "trial balance shows every posted account split into debit/credit, and the two columns match" (`backend/test/db.test.ts`)
- "trial balance omits accounts with a zero balance" (`backend/test/db.test.ts`)
- "Trial Balance and Balance Sheet asOfDate correctly excludes postings after the cutoff, without needing a period to be closed at all" (`backend/test/db.test.ts`)
- "getTrialBalance: by_currency genuinely separates each real currency's own debit/credit totals - a combined, cross-currency sum can look balanced or unbalanced for entirely the wrong reason" (`backend/test/db.test.ts`)
- "getTrialBalance: has_quantity_postings correctly flags an account that has genuinely received a real, direct quantity-tracking ("-QTY") posting alongside its own, ordinary value postings" (`backend/test/db.test.ts`)
- "getTrialBalance: must always balance, even with real posted AR/AP — Customers/Vendors live outside the Chart of Accounts but their real monetary postings must still be included" (`backend/test/db.test.ts`)
- "getQualifiedDisplayName never doubles a real, already-qualified name - a real, confirmed bug found directly in the trial balance, where a combination-leaf account's own, real, already-descriptive name (e.g. "Amber Ale 330ml (Bottle) — Eastside Cellar Door") got its own, real parent's name prepended a second time, producing a real, visibly doubled name" (`backend/test/db.test.ts`)

## Balance Sheet

`getBalanceSheet` uses `getBusinessReports` only for structural grouping (which category an account falls under); the actual balance per line always comes from `getLedgerBalances`. `is_contra` marks a line whose balance landed in the column opposite its section's normal side (an Asset with a credit balance, say) — genuinely unusual, not an error, worth flagging rather than presenting as an ordinary signed number.

It is for one currency (*Reports by currency*): only that currency's accounts, Accounts Receivable and Payable included. It includes a "Current Year Earnings" equity line equal to net income from `getProfitAndLoss`, in the same currency, up to the as-of date, the same date every other line is as of (an entry dated after it, a project accepted for next year, say, is in neither). Without it, Assets = Liabilities + Equity would hold only right after a close: until then, income has increased Assets with no Equity entry.

Accounts Receivable and Accounts Payable are summed separately via `sumHierarchyDescendants`, because `Customers`/`Vendors` are Vocabulary words living structurally outside the Chart of Accounts, reached only through the "Header Account" hierarchy link — generic, not hardcoded by name, so any entity linked to a heading that way is included. The two differ: a customer reaches "Accounts Receivable" only via an indirect hierarchy child ("Customers"), while a vendor (`createProvider`) lives directly under "Accounts Payable" itself — so the header account's own id is also a valid starting point for the walk, not just its hierarchy children.

`assets_tree`/`liabilities_tree` group leaves by their real CoA category structure via `buildCategoryTree` (Current Assets/Non-Current Assets, etc.); AR/AP/Current Year Earnings appear as synthetic top-level nodes since they have no structural category to nest under. `equity_tree` is always flat — there is no genuine Current/Non-Current split for equity.

Tests (*Testing: Unit*, "Running the tests"):
- "balance sheet computes real totals and confirms Assets = Liabilities + Equity" (`backend/test/db.test.ts`)
- "Balance Sheet and P&L split each line into debit/credit columns per accounting convention, and flag a line whose balance sits opposite its normal side" (`backend/test/db.test.ts`)
- "getBalanceSheet: a real close must not leave Current Year Earnings still showing the closed period's net income" (`backend/test/db.test.ts`)
- "getBalanceSheet: Current Year Earnings is as of the as-of date, so an entry dated after it leaves the sheet balanced" (`backend/test/db.test.ts`)
- "getBalanceSheet includes real AR/AP posted directly to customer/vendor names — without this, any ledger with outstanding AR/AP silently fails to balance" (`backend/test/db.test.ts`)

## Profit and Loss

`getProfitAndLoss` is a thin wrapper: fetch the one balance map this ledger/date-range needs via `getLedgerBalances`, keep the accounts in its currency (*Reports by currency*), then hand it to `buildProfitAndLossFromBalances`, which holds the actual P&L-building logic. So `getProfitAndLossByHierarchy` runs the balance query once and builds every group's P&L from its slice of the result, rather than querying once per group.

`cogs_expenses` is split out of `expenses` via a direct `relation_id` check against the "COGS" entity — not derived from `getBusinessReports`, which only tags top-level categories, not individual accounts within one. `gross_profit_minor` is revenue minus COGS specifically, a distinct subtotal from `net_income_minor` that most tax/lending contexts expect.

`buildCategoryTree` walks `Hierarchy.buildTree` for every node under a root regardless of balance, then prunes any node that is both non-leaf and has no surviving (non-zero) children, restoring the established sparse-output behavior (no category rows with nothing posted under them).

Tests (*Testing: Unit*, "Running the tests"):
- "profit and loss computes real totals and net income" (`backend/test/db.test.ts`)
- "profit and loss excludes a Year End Close entry from its own totals, even when the close happened within the requested date range — a real, direct bug report: "the consolidated p&l shows zero"" (`backend/test/db.test.ts`)
- "profit and loss income_tree reflects the real GL account tree directly - Category never leaks into real account structure, however deep the Items catalog itself is nested" (`backend/test/db.test.ts`)
- "Profit and Loss fromDate/toDate is a genuine range, not just a single cutoff — excludes postings both before AND after the window" (`backend/test/db.test.ts`)
- "getProfitAndLoss: Gross Profit is a real subtotal (Revenue minus COGS specifically), Net Profit unchanged — via the real, bootstrap-tagged COGS account, not a test-only setup" (`backend/test/db.test.ts`)

## Grouped/hierarchy-based P&L (`getProfitAndLossByHierarchy`, `getProfitAndLossForHierarchyGroup`, `getProfitAndLossByHierarchyTree`)

`resolveAccountHierarchyGroup(accountName, hierarchyPath)` is the generic hierarchy-grouping mechanism behind every "Consolidated per X" report. `hierarchyPath` is an ordered chain of hierarchy-link hops — `['Location']` groups by an account's direct Location link, `['Location', 'Division']` walks account → Location → whatever a business has named "Division" — with no hierarchy name ever hardcoded. An empty path is a deliberate "no breakdown" request: every account resolves to one shared `null` group rather than its own bare name.

`getLedgerBalancesByHierarchyStructural` computes balances once, per account **and** per resolved group, in a single pass — this is the shared query both `getProfitAndLossByHierarchy` and `computeCloseLines` (the year-end close) use to avoid the same repeated-full-scan cost described above.

`getProfitAndLossForHierarchyGroup` rolls a single group's P&L up to include every nested descendant group beneath it (as many levels as the hierarchy actually has), using the flat `{name, parentName}` list from `getHierarchyGroups(business, hierarchy)`.

`getProfitAndLossByHierarchyTree` nests the flat per-group breakdown into a tree by each group's own parent. A top-level group with active children but no direct activity of its own still gets a synthesized, genuinely empty P&L node, so its children have somewhere to nest — without this, such a level would simply vanish and leave its children orphaned. The null-group "(No group)" entry is always its own separate root, never nested under anything.

Tests (*Testing: Unit*, "Running the tests"):
- "getProfitAndLossByHierarchy: "Consolidated per Division" — one real, full P&L per real group actually active in this ledger/date range, income/COGS/operating split intact per group, derived structurally from real, live sales at real locations" (`backend/test/db.test.ts`)
- "getProfitAndLossByHierarchyTree: "Consolidated per Division per Location" — real groups nested under their own real parent, a genuinely empty node synthesized for a real, top-level group with no direct activity of its own" (`backend/test/db.test.ts`)
- "getLedgerBalancesByHierarchyStructural: correctly derives division by walking location, per real, live sale, at multiple real outlets" (`backend/test/db.test.ts`)

## The business's currencies and bank accounts (`listBusinessCurrencies`, `addBusinessCurrency`, `addBankAccount`)

`backend/src/db-currency.ts`. A business's home (native) currency is its
own, recorded when it is created (`createBusiness`, its `homeCurrency`,
the business's `Home Currency` attribute), before and apart from any bank
account; `buildBankCurrencyStructure` sets it only for a business created
without one. A currency and a bank account are separate facts: a
business may trade a currency it holds in no account, and may open any
number of bank accounts, several in one currency.

- `listBusinessCurrencies(business)` (`BusinessCurrency`): the home
  currency first, then each foreign currency, by code: those recorded as
  traded (the business's `Secondary Currencies` attribute, which
  `createBusiness` also fills from its cash currencies), held in a bank
  or cash account, or named by an exchange rate. Each lists every bank
  and cash account holding it (Cash and Bank, Cash at Bank and the
  accounts under it; an account with no currency of its own holds the
  home currency), and its buy and sell rates against the home currency
  (`getCurrencyExchangeRate`), or null.
- `addBusinessCurrency(business, currency, userId)` records a foreign
  currency as traded: a three-letter code, not the home currency, not
  already traded. It opens no bank account.
- `addBankAccount(business, bankName, currency, routingDetail,
  accountNumber, userId)` opens a bank account: the bank nominated
  (`nominateBankAccount`, once per name) and its account under Cash at
  Bank, `Cash at Bank — <bank> (<currency>)`, in the currency (the home
  currency when none is given), refused when that account is already
  open. A foreign currency not yet traded is recorded as traded.

The Currencies screen (`/setup/currencies`, records `businessCurrencies`,
actions `addCurrency` and `addBankAccount`, the select's choices
`businessCurrencies`) shows the list, adds a currency and opens a bank
account. The core does the same (*Core Middleware*, "Foreign
currency"): `currency.addCurrency`, `currency.addBankAccount`,
`currency.bankAccountsIn`, served as `addBusinessCurrencySimple`,
`addBankAccountSimple` and `listBusinessCurrencies`.

Tests (*Testing: Unit*, "Running the tests"):
- "listBusinessCurrencies/addBusinessCurrency/addBankAccount: the home currency recorded with the business; a currency traded apart from any bank account; any number of bank accounts, several in one currency" (`backend/test/db.test.ts`)
- "currencies-setup" (`shared-fixtures/tests/currencies-setup.csv`)

## Customers and providers in a foreign currency (`setContactCurrency`)

`setContactCurrency(business, contact, currency, userId)`
(`db-currency.ts`) puts a customer's or provider's account in a currency
(its `account.currency`; the home currency, or none, clears it). It is
refused once the account has postings, which are in its old currency;
a foreign currency not yet traded is recorded as traded.
`contactCurrency(contact)` (`db-journal.ts`) reads it, null for the home
currency.

Everything with that contact is then in its currency, so each entry
balances in it on its own, and no gain or loss arises at settlement:
holding the currency is holding an item, and its gain or loss is
realized when the currency is sold (`sellCurrency`).

- `postInvoice` posts a foreign contact's invoice to its revenue or
  expense account's and its tax account's siblings in that currency
  (`ensureCurrencyAccount`: `Sales Revenue (USD)`, `Sales Tax Payable
  (USD)`).
- `stageARReceipt` and `stageAPPayment` receive into or pay from
  `bankAccountFor(business, currency, named)`: the bank account named
  (`bank_account`, refused when it holds another currency), otherwise
  Cash and Bank for the home currency or the first bank account in the
  foreign one (refused when there is none: open one first).

The Currencies screen sets a contact's currency (section "A customer's
or provider's currency", action `setContactCurrency`, choices
`tradingContacts`). The core does the same (*Core Middleware*,
"Foreign currency"). The AR Receipt screen's `customers` choices list
the customers under Customers, where `createCustomer` puts them, as
well as those under Accounts Receivable.

Tests (*Testing: Unit*, "Running the tests"):
- "setContactCurrency: a customer and a provider in a foreign currency are invoiced, receipted and paid in it, through a bank account in it, each currency balancing on its own" (`backend/test/db.test.ts`)
- "foreign-currency-customer" (`shared-fixtures/tests/foreign-currency-customer.csv`)

## Currency trading (`buyCurrency`, `sellCurrency`)

`backend/src/db-currency.ts`. A foreign currency is bought and sold like
any other item (`docs/multicurrency-design.md`, "A currency is bought and
sold like any other item"): each trade has a quantity, the amount of the
foreign currency in its minor units, and a total, what it cost or fetched
in the home currency's minor units.

- `buyCurrency(business, ledger, currency, quantityMinor, totalMinor,
  date, userId)`: in the home currency, the home bank account
  (`resolveCashAtBankAccount`) is credited the total and `FX Conversion
  Clearing (<home>)` debited it, the currency's cost, as an item's
  Inventory value holds its cost; in the foreign currency, `Cash at Bank
  (<currency>)` is debited the quantity and `FX Conversion Clearing
  (<currency>)` credited it. One entry, each currency balancing on its
  own, reference `FX-BUY-<currency>-<date>-<n>`. The quantity is received
  as a lot of the item `Currency — <currency>` (`currencyItemName`) at that cost (`receiveLot`
  with `costBasisMinor`).
- `sellCurrency(...)`, the same arguments, the total what it fetched:
  the quantity is taken from the currency's lots, first in, first out
  (`consumeFromLots`), their cost being what they cost; in the foreign
  currency the bank is credited the quantity and its clearing debited
  it; in the home currency the bank is debited the total, the home
  clearing credited the cost, and the difference is `FX Gain/Loss`,
  income in the home currency (a gain a credit, a loss a debit).
  Reference `FX-SELL-<currency>-<date>-<n>`. Selling more than the lots
  hold is refused: what is sold is what was bought (currency received
  from customers is the foreign currency's own, in its own books, and is
  stated in the home currency by the year-end translation).

Both return the reference; `sellCurrency` also the cost and the gain.
`FX Conversion Clearing (<currency>)` accounts are assets, created when
first needed, each in its own currency; `FX Gain/Loss` is created under
Income.

Tests (*Testing: Unit*, "Running the tests"):
- "buyCurrency/sellCurrency: a currency bought and sold like any item - quantity and total, lots first in first out, the realized gain in the home currency; the translation then states what is left at the closing rate" (`backend/test/db.test.ts`)

## Year-end translation (`translateToReportingCurrency`)

`previewTranslation(business, ledger, date)` works out what it would post, posting nothing: each currency's line, the home clearing balance to move, and the entry's lines (the Year-end page's proposal); `translateToReportingCurrency(business, ledger, date, userId)` posts it, and states the
whole financial position as at `date` (the last day of the financial year
being reported) in the business's home currency
(`docs/multicurrency-design.md`, "The year-end translation"). For each
other currency the ledger has amounts in (`getReportCurrencies`), that
currency's net assets as at `date` (its Balance Sheet's assets less its
liabilities, leaving out its `FX Conversion Clearing` account: the
currency it holds from trades is in its bank account, and what that cost
is in the home currency's clearing account, the two halves of one
position) are valued at the currency pair's rate into the home
currency: its sell rate (`getCurrencyExchangeRate(business, currency,
home, 'sell')`, what the business would get for it), or its buy rate
when it has no sell rate. Rates are kept to four decimal places (13600 is
1.3600), so the translated amount is `round(net × rate ÷ 10000)`. A
currency with no rate either way is refused (`ValidationError`), naming
it.

Each currency's translated amount is held in `Foreign Net Assets
(<currency>)`, an asset account in the home currency, the other side in
`Foreign Currency Translation Reserve`, equity in the home currency, both
created when first needed. The home currency's `FX Conversion Clearing`
balance (what the currency held cost) is moved into the reserve too,
since the currency it paid for is now in the translated net assets; the
reserve is then the unrealized gain or loss on holding the foreign
currencies, and on what was earned in them. The entry is in the home currency only, so it
balances, and the foreign currencies' own accounts are untouched. It is
subject to revision: the entry posted is the difference between each
currency's translated amount now and what its `Foreign Net Assets`
account already holds as at `date`, so translating the same date again
(revised rates, late entries) brings it to the new figure, and
translating a later year end moves it on from the year before. Each
posting is `TRANSLATE-<ledger>-<date>-<n>`, `n` counting the translations
of that date from 1; when nothing has changed nothing is posted. It
returns each currency's net assets, the rate used, the translated amount
and the amount posted, and the clearing balance moved.

Tests (*Testing: Unit*, "Running the tests"):
- "translateToReportingCurrency: each foreign currency's net assets valued into the home currency at its sell rate, against a translation reserve; translating again posts only the revision" (`backend/test/db.test.ts`)
- "buyCurrency/sellCurrency: a currency bought and sold like any item - quantity and total, lots first in first out, the realized gain in the home currency; the translation then states what is left at the closing rate" (`backend/test/db.test.ts`)

## Bank reconciliation (`db-reconciliation.ts`)

A reconciliation compares, for one bank account (in its own currency) up
to a statement date, the bank's statement with the ledger's postings to
that account.

The statement is read by `backend/src/bank-statement.ts`
(`parseStatement`, `classifyStatementLine`), which the core middleware
uses too (*Core Middleware*, "Bank reconciliation").

- `importStatement(business, account, csv, userId)` reads a statement
  exported as CSV: a header row naming its columns (any case, in any
  order): `Date` (`YYYY-MM-DD` or `DD/MM/YYYY`), a description
  (`Description`, `Narrative`, `Details` or `Memo`), the amount, either
  one signed `Amount` (money in positive) or `Debit` and `Credit`
  (money out and in), and optionally `Reference` (or `Cheque`, `Ref`).
  Amounts are decimals in the account's currency (`1,234.56`, `-12.50`
  or `(12.50)`). Each line is kept under the business's `Bank
  Statements` › the account (`statementLines`); a line already imported
  (same date, amount, description and reference) is not imported again.
  It returns how many were imported and how many skipped.
- `previewReconciliation(business, ledger, account, statementDate,
  statementBalanceMinor)` first matches (`autoMatch`): each unmatched
  statement line dated on or before the statement date is matched to an
  unmatched ledger line (a posting to the account, `journal_occurrences`,
  on or before the statement date) of the same amount within seven days
  of it, preferring one whose reference or description contains the
  statement line's reference, then the nearest in date, then the
  earliest. A match is kept on the statement line (`Matched`: the
  journal and its date). It then returns: the bank's own items, the
  statement lines matched to nothing (bank charges, interest, direct
  debits, receipts not yet entered), each with the account it would be
  posted to (`classifyStatementLine`: a description with fee, charge or
  commission → `Bank Charges`, an expense; interest → `Interest
  Received` (income) when money in, `Interest Paid` (expense) when out;
  anything else → `Bank Suspense`, a liability to reclassify later by a
  General Journal entry); the entry that would post them (the bank
  account against each account, summed per account); the ledger lines
  matched to nothing, money out (unpresented cheques and payments) and
  money in (deposits not yet credited), each with its age in days; the
  ledger balance and the statement balance as at the statement date;
  and the difference: the statement balance less (the ledger balance,
  less the unmatched ledger lines, plus the bank's own items not yet
  posted). It is nothing when everything is accounted for.
- `postBankItems(business, ledger, account, statementDate, userId)`
  posts that entry (`BANK-<statement date>-<n>`), creating the accounts
  when first needed, and matches the bank's own items to it.
- `closeReconciliation(business, ledger, account, statementDate,
  statementBalanceMinor, userId)` refuses while the bank's own items are
  not posted or the difference is not nothing; otherwise it records the
  reconciliation (`Reconciled <date>` under the account's statements,
  with its statement balance). Statement lines dated on or before a
  closed reconciliation are locked: matching never changes them again.
  The ledger lines left unmatched are carried forward: they are the
  next reconciliation's outstanding items until a later statement
  clears them.
- `getReconcilableAccounts(business)`: the registered bank accounts
  (`getBankAccounts`) and the postable accounts under the business's
  `Cash at Bank` or `Cash and Bank`, the Reconciliation screen's choices.

The Reconciliation screen (`/reconciliation`, template `review`) takes
the account, the statement date, its closing balance and the statement
pasted in (a `textarea`). **Import and match** imports the statement
and proposes the bank's own items (`proposals.reconcile`), listing what
is outstanding; accepting posts them (`postBankItems`). **Check the
balance** shows the figures (`proposals.reconcileClose`); accepting
closes it (`closeReconciliation`). The steps `Reconcile Bank Account`
and `Close Reconciliation` (check `reconciliation_closed`, with how many
unpresented items it expects) drive it on every path.

Tests (*Testing: Unit*, "Running the tests"):
- "Bank reconciliation: a statement matched to the ledger, the bank's own items posted, an unpresented cheque carried, the reconciliation closed when it agrees" (`backend/test/db.test.ts`)
- "bank-reconciliation" (`shared-fixtures/tests/bank-reconciliation.csv`)

## Year-end close (`closeBooks`, `previewCloseBooks`, `computeCloseLines`)

Zeroes every Income and Expense account and transfers the net difference to Retained Earnings as one single balanced journal entry — not a special rule, just an ordinary posting that happens to touch every P&L account at once. `computeCloseLines` is the one shared computation both `previewCloseBooks` and `closeBooks` use, so a preview can never drift from what actually posts.

A hierarchy group (e.g. "Division") is purely a reporting dimension here, never a structural split in what gets posted: every group's net income still rolls into the single, caller-chosen `retainedEarningsAccount`. `groupBreakdown` on the result reports what each group closed; it does not decide where anything posts.

What **does** structurally split the posted Retained Earnings lines is currency and Profit Center: closing a foreign-currency Income/Expense account against a plain home-currency Retained Earnings would break the per-currency balance check, so lines are grouped by (group, currency, Profit Center) before collapsing to one combined line per (currency, Profit Center) pair, each posted against its own currency-/Profit-Center-tagged Retained Earnings sibling (`ensureCurrencyAccount`, `ensureProfitCenterRetainedEarningsAccount`). A Profit Center is never read off the journal line the way currency and group are — it's determined structurally per account via `getAccountProfitCenter`, constant across every group/balance under that one account. `profitCenterBreakdown` merges across group and currency (unlike `groupBreakdown`, which keeps per-currency entries); a business with zero Profit Centers gets exactly one entry, `{ profitCenter: null, netIncomeMinor: <the whole net income> }`.

Tests (*Testing: Unit*, "Running the tests"):
- "closeBooks: year-end close zeroes every Income/Expense account into Retained Earnings as one reversible entry, with the correct sign for both profit and loss" (`backend/test/db.test.ts`)
- "closeBooks: division is only a real, pure sub-totaling/reporting dimension - every division's net income rolls into the exact same, single, chosen Retained Earnings account, never a separate, division-specific one" (`backend/test/db.test.ts`)
- "Profit Centers (Phase B, docs/profit-centers-design.md): closeBooks posts a Profit Center's own net income into its own, real, Profit-Center-tagged Retained Earnings sibling - never the plain, shared one - and profitCenterBreakdown reports it; a business with zero Profit Centers used gets exactly one, unchanged, null-profitCenter entry" (`backend/test/db.test.ts`)
- "previewCloseBooks: the real, proposed lines it returns exactly match what closeBooks itself actually posts, and nothing is staged or posted by the preview itself" (`backend/test/db.test.ts`)
- "closeBooks: division is only a pure reporting dimension — every division's net income rolls into one, single, combined Retained Earnings line, never a separate line per division" (`backend/test/db.test.ts`)
- "closeBooks: a real, foreign-currency Income account closes against its own, real, currency-tagged Retained Earnings sibling - never the plain, home-currency one, per docs/multicurrency-design.md. Also a real, confirmed regression fix: closing an already-fully-closed ledger a second time correctly rejects with "nothing to close", never a real, confusing PostingError instead" (`backend/test/db.test.ts`)

## Rollover (`resolveRolloverLines`, `rolloverToNewPeriod`)

Must be called after `closeBooks` has already closed the old ledger's Income/Expense accounts — this only ever touches Balance Sheet accounts (Asset/Liability/Equity), which start fresh, lazily, in the new ledger. Nothing here ever posts across ledgers; there is no "transfer" primitive between ledgers and must never be one.

Three phases, split the same way Close Books splits preview from posting:
1. **Structural** (read-write, no journal entry): create each carried-forward account's own node under the new ledger, named after the ledger, with `relation_id` pointing at that ledger entity — a genuine descendant of Chart of Accounts, so every existing report's tree walk finds it with no further changes anywhere.
2. **Read**: compute the proposed opening-balance lines from the old ledger's non-zero Balance Sheet lines (`getBalanceSheet`). Done logically first, since phase 1 needs to know which accounts actually carry a non-zero closing balance.
3. **Post** (`rolloverToNewPeriod` only): stage and post the opening-balance lines as one ordinary balanced journal entry entirely within the new ledger, then soft-switch the business's active ledger (`setActiveLedger`) — no forced logout, and the old ledger stays fully postable for later corrections (per `docs/active-ledger-design.md`).

`resolveRolloverLines` covers phases 1+2 and is the shared computation both the frontend-facing "resolve, don't post" endpoint and `rolloverToNewPeriod` itself call, so a frontend-driven rollover can never drift from a direct backend call. Each carried-forward account is resolved against this specific business's Chart of Accounts via `resolveBusinessCoaAccountId`, not a bare global name lookup, which could otherwise resolve to a different business's same-named account.

## Sales report

`getSalesReport` includes every posted AR sale line (ordinary invoices and POS sales alike); credit notes are excluded, since a return isn't a sale. Category rollup groups each line by the sold item's own, optional `Hierarchy: Category` tag (`getHierarchyParent(itemName, 'Category')`, falling back to `'Other'` when untagged) — a pure, computed lookup, never a real position in the catalog's entity tree, so an item can be re-tagged into a different category at any time with no catalog reshuffling.

Tests (*Testing: Unit*, "Running the tests"):
- "getSalesReport: detailed lines and a genuine category rollup (via the real, generic Hierarchy tag, not a hand-maintained list) that both sum to the same real total" (`backend/test/db.test.ts`)

## Comparison reports

`getTrialBalanceComparison` and `getProfitAndLossComparison` call `getLedgerBalances` (or `getProfitAndLoss`) once per ledger and merge the results. `ProfitAndLossComparisonLine.variance_minor` is `ledgerB − ledgerA` in the positive-total presentation, so `(Actual, Budget)` gives how much more the budget expects than happened.

Tests (*Testing: Unit*, "Running the tests"):
- "trial balance comparison shows Actual and Budget side by side for the same account" (`backend/test/db.test.ts`)
- "profit and loss comparison computes variance in the conventional direction (budget minus actual)" (`backend/test/db.test.ts`)
- "getProfitAndLossComparison correctly reconstructs each lines actual amount from debit_minor/credit_minor, not a stale removed field" (`backend/test/db.test.ts`)

---

# The axis reports — `backend/src/db-matrix-reports.ts`

`getCube`, `getStockOnHandMatrix`, `getProfitAndLossByAxis` and `getAxisValues` break figures down along two axes at once: one for what (`Item`, `Consolidated`, or a business's hierarchy such as `Category`) and one for where (`Location`, `Consolidated`, or a hierarchy such as `Division`). Only Item and Location are structural in the Chart of Accounts; every other hierarchy is a `Hierarchy:` tag lookup. `getCube` and its measures are in *Application Configuration*, "The general report cube".

## Axes are open-ended, not a closed enum

`MatrixAxis` names `Item`/`Location`/`Consolidated` for IDE autocomplete, but is typed as `'Item' | 'Location' | 'Consolidated' | (string & {})` — any other string, Category and Division included, is treated as a genuinely user-defined hierarchy name (e.g. "Category", "Division", "Bottle Size", or anything a business defines), resolved through `getHierarchyParent`/`getHierarchyChildren` the exact same generic way, with no axis name ever privileged in code. Category is one such tag — see "Hierarchies and multi-dimensional reporting" in `docs/pm-domain-reference.md`.

`resolveKey(axis, accountId, entityIndex)` (for P&L accounts) and `resolveItemKey(axis, itemName, locationName)` (for Stock on Hand items) are the two key-resolution functions. For an axis that isn't one of the two structural ones, resolution is tried first directly on the product/item itself (a hierarchy tag like "Category" or "Bottle Size" typically lives there), falling back to the product's resolved Location (a tag like "Division" more often lives there instead) — both via the same generic `getHierarchyParent` link every hierarchy uses.

`loadEntityIndex()` reads every entity's id, name and parent once, so `resolveKey` walks each account's chain in memory rather than with a query per account.

`stripLocationSuffix` cuts a name at its first `" — "` (the `"Item — Location"` form `ensureItemTierLocationLeaf` gives an item's per-location leaf), so a product's accounts at every location share one Item key.

`locationForAccount` reads an account's Location via a separate, explicitly-named child entity (`"{account} — Hierarchy: Location"`) whose own `relation_id` points at the target location — the same structural link `ensureItemTierLocationLeaf` sets via `setHierarchyParent`/`setEntityLink`, read directly rather than through `getLocationForAccount` in `db.ts`.

## `getStockOnHandMatrix`

No date filter: stock on hand is always as of now. Per-unit cost is approximated: the quantity comes from each item's per-location quantity account, which carries no cost. Cost is instead taken from the preferred (or first available) vendor's current `item_source.price_minor`, **divided by `package_quantity`** to get a correct per-unit figure — `price_minor` is confirmed to be the whole package's price (e.g. a carton of 24), not a per-unit price; skipping that division would overstate inventory value by a whole package's worth. The same per-unit cost is used for both "last" and "average" cost fields, since no separate historical-average figure exists to distinguish them. `lastCostMinor`/`averageCostMinor` are only precisely meaningful for a cell representing a single item; once multiple distinct items share a cell (e.g. under "Consolidated"), the figure is indicative only.

## `getProfitAndLossByAxis` and `getAxisValues`

`getProfitAndLossByAxis` is a full P&L statement (reusing `buildProfitAndLossFromBalances`/`buildCategoryTree` from `db-reports.ts`, so it gets the same drillable category tree the ordinary P&L report has) grouped by two independent axes nested "vertically" — an outer axis value containing a further-nested inner axis value — each optionally narrowed to one specific value. 

`plAccountIds` collects every account whose structural ancestor chain reaches an "Income" or "Expense" entity. It must collect **every** entity named "Income"/"Expense", not just one: these names are only genuinely global as report categories — every business gets its own separate "Income"/"Expense" entity (via `copyChartOfAccountsInto`), a distinct id from the global template and from every other business's own copy, all sharing the same plain name. Taking only the first would leave out every other business's P&L accounts.

`getAxisValues` returns every distinct value that exists for each axis type, including one further entry per hierarchy a business has actually set up (`getBusinessHierarchy`) — e.g. "Division" — never a hardcoded, privileged axis name. It makes one pass over every P&L account's resolved axis keys; no full P&L is computed.

Tests (*Testing: Unit*, "Running the tests"):
- "getProfitAndLossByAxis: real, direct reproducibility — every real division and every real location must exactly reproduce the original, division-filtered P&L (Sales AND COGS both), per direct, reported concern" (`backend/test/db.test.ts`)
- "getProfitAndLossByAxis: a genuinely user-defined "Bottle Size" hierarchy - not one of the four, recommended default axes - works identically, through the same, real, generic mechanism" (`backend/test/db.test.ts`)

## Pivot and drillable P&L

`getCube` is the spreadsheet-style pivot (measures by a row and a column
axis); `getProfitAndLossByAxis` is the drillable P&L statement grouped by
two nested axes. Both resolve axes with `resolveKey`. Both are for one
currency (*Reports by currency*): their postings are only the accounts in
it; `getCube`'s `stockValue` in the home currency is each item's
first-in, first-out cost layers at each location (`stockCostLayers`), and
in another currency the balance of the item's Inventory account at that
location in that currency (`<item> — <location> (<currency>)`, which a
sale at a till in that currency, or a purchase from a provider in it,
posts to). Quantities (`onHand`) are not money and are the same in every
currency; `onHandAt` prices them at the item's preferred source price in
that currency (`item_source.currency`), and at its retail price only in
the home currency, the one currency a retail price is recorded in.

