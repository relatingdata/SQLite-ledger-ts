# The Core Middleware

`backend/src/core/` is the simplified middleware: the layer that turns a
form into rows in two stores, using four calls. It serves the three
tutorial fixtures through the API path and is the design the rest of the
backend is being moved onto. The original `db.ts` family is still what the
running server and the web frontend use.

## The design in one page

**Two stores, and nothing else** (`store.ts`, `CORE_SCHEMA`, class `Store`):

- `entities` holds every thing and every relation of a thing: an id, a
  name, a parent, an optional relation to another entity, who wrote the
  row and when. It is append-only; a change is a newer row for the same id.
- The journal holds every amount. The header (`journal`) has the entry and
  its date. Each line (`journal_line`) has the entry, the account and the
  amount. Business, ledger, reference, description, user, reversal and
  recurrence are not columns: they are entities, or relations of entities.

The current row of every entity is also kept in memory so that walking the
tree costs no queries. SQLite remains the only record; the index is rebuilt
on open and after any failed transaction.

**Three globals.** `Core.open(user, business, ledger)` returns an
`Instance`. The user, the business and the ledger are fixed for its life
and are never passed to a call. Every row written is stamped with the user;
every name is looked up inside the business; every account and entry lives
inside the ledger.

**One rule for relations.** Everything recorded about a thing is a
relation: a child of the thing, named after the relation, whose relation
column holds its target. The `Target` is a value (a child of the relation
whose name is the value), another entity, or the entity `Active` for yes.

**Four calls** on an `Instance`: `create(name, parent)`,
`relate(thing, relation, target)`, `copy(prototype, under)` and
`post(reference, lines, options)`. `post` refuses an entry in the Global
Business, on or before the ledger's `Locked Through` date, naming an
account outside the instance's ledger, whose lines do not add up to zero
within each unit, or whose reference the ledger already has. Refusals are
`Refused`; a missing name is `NotFound`.

**Global first, local on first use.** `Application` sits beside
`Businesses` and holds the prototypes and defaults: vocabulary, menus,
roles, contact types, location types, hierarchies and the chart of
accounts. A lookup (`Instance.lookup`, `label`) tries the business first
and then Application, and creates nothing. The first write makes a local
instance related `Instance Of` to the global one (`Instance.localise`,
`chartAccount`). Renaming is renaming the local instance, so a business can
show "Income Statement" for "Profit and Loss Statement".

**Business types are the charts of accounts, and are application data.**
The business types (Sole Trader, Partnership, Pty Ltd Company,
Incorporated Company) are in `application/application.entities` under
`Business Types`, each holding its own chart of accounts, never in the
code: installation (`Core.install`) reads them from there
(`applicationData`) into `Application`. A business's chart is its business
type (`chartRoot`), `DEFAULT_BUSINESS_TYPE` (Sole Trader) when created
without one. They differ in equity: a sole trader's Owner's Capital and
Owner's Drawings, a partnership's Partners' Capital, Current Accounts and
Drawings, a company's Share Capital, Reserves and Dividends; each has
Retained Earnings, which the year-end close posts to, and the four headers
the operations post under (`Header`), marked `Header=yes`.

Tests (*Testing: Unit*, "Running the tests"):
- "business types: each is its own chart of accounts, from the application data, differing in equity; a business with no type is a sole trader" (`backend/test/core.test.ts`)

**The Global Business** (`GLOBAL_BUSINESS`) exists from installation with
its own `admin` user and Administrator role. It is the only place a
business can be created from, it has no ledger, and it never trades.
Users and roles belong to a business; there is none above the businesses.

**Mandatory headers and the minimal Cartesian product.** Four header
accounts (`HEADERS`) are mandatory in every business: Sales Revenue, Cost
of Goods Sold, Inventory and Write-offs. The posting accounts under each
are the Cartesian product Location × Item (`Product`,
`Instance.productAccount`). A dimension the business does not use drops
out: with neither, the null product is one simple posting account,
`General`; with items only there is one account per item; with both, one
per item at each location. An account of the product is created by the
first posting that needs it. Quantities live beside the money under
`Quantities` (`Instance.quantityAccount`), in the item's own unit, and
commitments under `Memorandum` (`Instance.memoAccount`); neither appears on
a statement. `ACCOUNT_TYPES` names the five statement types.

## Files

| File | What it holds |
|---|---|
| `store.ts` | `CORE_SCHEMA`, `Store`, `Node`, `Line`, `DateRange`: the two stores and the in-memory index. |
| `core.ts` | `Core` (installation, entity helpers, `open`), `Instance` (the globals, the four calls, lookups, accounts), `Refused`, `NotFound`, `Target`, `Product`, `PostOptions`, `today`. |
| `ops.ts` | What the business does, written only in terms of the four calls. |
| `reports.ts` | `trialBalance`, `profitAndLoss`, `balanceSheet` (each for one currency, `unitFor`, from `moneyBalances`: the balances of the statement accounts in a currency over a range, as `MoneyBalance`s), `profitAndLossByAxis`, `inventoryListing` and their result types `TrialBalance`, `ProfitAndLoss`, `BalanceSheet`, `AxisNode`, `InventoryGroup`. |
| `reconcile.ts` | Bank reconciliation: `importStatement`, `statementLines`, `autoMatch`, `previewReconciliation`, `postBankItems`, `closeReconciliation`, `reconcilableAccounts`, and the types `CoreStatementLine`, `CoreLedgerLine`, `CoreReconciliation`. |
| `reorder.ts` | Reorder levels: `setItemLocationLevels`, `itemLevels`, `proposePurchaseOrders`, `generatePurchaseOrders`, and the types `CoreLevels`, `CoreProposedOrder`. |
| `invoices.ts` | Invoices: `createInvoice` (`NewInvoice`), `invoice`, `invoices`, `postInvoice`, `discardDraftInvoice`, `proposeSalesInvoices` (`CoreUninvoicedDispatch`), `orderDeliveries`, `generateSalesInvoices`, and the types `CoreInvoice`, `CoreInvoiceLine`, `InvoiceType`, `InvoiceStatus`. |
| `shipping.ts` | Shipping: `shipments`, `ship`, `markDelivered`, and the type `CoreShipment`. |
| `tax.ts` | Tax rates: `setTaxRate`, `taxRates`, `taxRate`, `removeTaxRate`, `taxOn`, and the type `CoreTaxRate`. |
| `currency.ts` | Foreign currency: `homeCurrency`, `currencies`, `inCurrency`, `cashIn`, tills (`createPosTerminal`, `terminalCurrency`), rates (`setExchangeRate`, `exchangeRate`), trades (`buyCurrency`, `sellCurrency`) and the year-end translation (`previewTranslation`, `translate`, `TranslationLine`). |
| `api.ts` | The frontend API: `CORE_CALLS` (every function a form or report calls, with its positional `params`), `callCore` (one request of the protocol in, a `CoreReply` out; a call made from a tracked screen while its user records is written down by `recordRequest`) and `callCoreAsync` (the same, waiting for a call that answers later, such as a PDF being made; `callCore` refuses such a call). |
| `context.ts` | What every call is served with: `openCore`, `resetCore`, `CORE_DB_PATH`, the token `sessions`, `instance` and `inst` (the instance a call runs in), `staged` (journal lines typed one at a time), and the types `Args`, `Scalar`, `Result`, `Session`, `CoreCall`, `Unauthorised`. |
| `calls-session.ts` | `SESSION_CALLS`: signing in (`login` replies the token and the user's id, name, roles, page size, number and date formats), `logout`, `whoAmI`, `getMe`, the user's own settings (`changeOwnPassword`, `setOwnPageSize`, `setOwnNumberFormat`, `setOwnDateFormat`), the session (`selectBusiness`, `setSessionBusiness`, `switchSession`, `setSessionProfitCenter`, `getBusinesses`, `getLedgers`, `getActiveLedger`), `getBusinessTypes`, languages and translations (`getLanguages`, `getLanguageDirection`, `setLanguageDirection`, `getDefaultLanguage`, `setDefaultLanguage`, `getLocalizedText`), recording (`getRecordingStatus`, `startRecording`, `stopRecording`) and `getMenuTree`; `encodeList` writes a list in one field. `USER_CALLS`: a user signs in as a user of the Global Business and works in a business as one of its users, holding that business's roles. `getUsers` lists the business's users with their roles and whether they may sign in, `getRoles` the application's roles; `createUser` makes a user who can sign in and makes them a user of the session's business with the roles given; `setUserRolesApi`, `setUserActiveApi` (an inactive user cannot sign in, and their sessions end) and `changeUserPassword` take the id the list gave; `getUserRoleMatrix`, `setUserRoleInBusiness` (making the user one of the business's users if need be) and `unsetUserRoleInBusiness` work on the business named. Passwords have at least 8 characters. `VOCABULARY_CALLS`: the vocabulary a business sees is the application's words and its own; `getVocabularyWords` gives each word's text in every language it has one in, `setTranslation` sets a word's text in a language (a text not yet a word becomes one; changes made in the Global Business go to the application's vocabulary, otherwise to the business's own instance of the word), and `deleteVocabularyWord` retires a word no language translates. `getConceptsWithAlternates` lists the application's words that carry `Alternates`; `setVocabularyPreference` and `deleteVocabularyPreference` set or clear the business's `Preferred Alternate` for one, and the business is then shown that alternate's text. |
| `accounts.ts` | `accounts` (and `CoreAccount`): the business's accounts as one list, its chart's and those it opened below them, each with its type, parent, whether it is a header or can be posted to, its unit and balance. `openAccount` opens an account under another (a chart account made the business's own); `renameAccount` renames one (not one of the five types; a chart account becomes the business's own under its new name); `closeAccount` closes one the business opened that has no postings and nothing under it. An account's name is the business's only. |
| `einvoice.ts` | Invoices as documents: `exportUbl` (a posted invoice as a UBL 2.1, Peppol BIS Billing 3.0 document, in the home currency), `parseUbl` (`UblInvoice`), `importUbl` (a provider's e-invoice as a draft purchase invoice; with a purchase order's reference, its provider and total checked against the order, a cent a line allowed, each difference a `Discrepancy`), `billedLines` (`BilledLine`: what a reference billed, an invoice's lines or a sale's item, quantity, revenue and tax) and `invoicePdf` (those lines as a PDF with the customer's address, in the customer's `Preferred Language`, else the application's default). |
| `recurring.ts` | Recurring journal entries: an entry that repeats weekly, monthly or yearly from a start date, a set number of times or until it is ended, kept as a template in the ledger (`Recurring Journals`, kind `Recurring Journal`, with its `Start Date`, `Recurrence`, `Occurrences` and `Description`; its lines kind `Recurring Line`, named by account, with `Amount` and `Memo`). `createRecurring` refuses lines that do not balance; `postDue` posts each occurrence whose date has come and is not yet posted (the first under the entry's reference, the rest as `<reference>-<date>`, each related to the template by `Recurring Journal`), and is run when the entry is made, when the journal or the recurring entries are listed; `occurrenceDate` (a monthly entry on the 31st falls on the last day of a shorter month), `occurrencesBetween`, `nextOccurrence`, `recurringJournals`, `templateOf`, and the types `CoreRecurringJournal`, `RecurringLine`, `Recurrence`. |
| `staging.ts` | Staged entries, kept in the ledger (`Staged`, kinds `Staged Entry` and `Staged Line`) until posted or discarded: `stageLine`, `stagedEntries`, `postStaged`, `discardStaged`, and the types `CoreStagedEntry`, `CoreStagedLine`. A journal typed a line at a time and the batches awaiting approval both use them. |
| `calls-ledger.ts` | `LEDGER_CALLS`: `getAccounts`, `openAccount`, `renameAccount`, `closeAccount` (the Chart of Accounts screen), the journal typed by hand (`stageLine`, `postJournalEntry`), the batches (`listStagedEntries`, `listStagedPayments` — those paying a provider — and `discardStagedEntry`), recurring entries (`listRecurringJournals` with each one's next occurrence, `createRecurringJournal` from its line items), posted entries (`listJournalEntries`, each an occurrence of a recurring entry showing its recurrence; `getJournalEntry`, `reverseJournalEntry`) and the period lock (`getPeriodStatus`, `closePeriod`, `reopenPeriod`). |
| `calls-reports.ts` | `REPORT_CALLS`: the Trial Balance (`getTrialBalance`: its rows in every currency, the home currency's totals, each currency's totals), `getProfitAndLoss` and `getBalanceSheet` (each statement's lines and its accounts as a tree, totals rolled up; cost of goods sold apart in the Profit and Loss), and the year end: `getReportingPeriods` (from the business's financial-year start and reporting frequency), `previewCloseBooks`, `closeBooks` (a closing entry, which the Profit and Loss leaves out), `createLedger`, `resolveRolloverLines` (the rollover worked out and not kept, `ops.previewRollover`) and `rolloverToNewPeriod`. `COMPARISON_CALLS`: two ledgers of a business side by side, `getTrialBalanceComparison` (each account's debit and credit in each) and `getProfitAndLossComparison` (income and expenses in each, closing entries left out; the variance is the second ledger less the first); and `getStockOutRiskReport`, each item and location whose daily use over the window would run it out before its quickest source's `Lead Time Days`. |
| `calls-structure.ts` | `STRUCTURE_CALLS`: locations (`listLocations`, `createLocation`, `saveLocation`, `deleteLocation` — refused for a location with stock or postings — and `getLocationOpenHours`, `setLocationOpenHours` from line items), location types (`getLocationTypes`: the application's and the business's own; `createLocationType`) and `getHierarchy` (each hierarchy's values and what it is of). Its `ITEM_CALLS`: items (`listItems`, `createItem`, `deleteItem` — refused with stock or postings — `getItem`, `setItem`), hierarchies and their values (`createHierarchy`, `deleteHierarchy`, `createHierarchyValue`, `deleteHierarchyValue`), tags (`setHierarchyTag`, `getHierarchyTag`, `deleteHierarchyTag`, `getHierarchyAssignments`), item sources (`listItemSources`, `addOrUpdateItemSource`, `deleteItemSource`: one relation `Source: <provider>` on the item each, the preferred one its `Preferred Source`) `getHierarchyTree` and `getProfitCenters` (the core keeps none). Its `STOCK_CALLS`: `getInventoryListingByLocation` (each location's stock, group, total and fullness, with each item's levels), `setItemLocationLevels` (min, max, reorder) and `completeCashPurchase` (each line received at its cost, paid on the spot). Its `MOVEMENT_CALLS`: `receiveItems` (a quantity only), `transferItems`, `writeOffItems` (at the stock's first-in, first-out cost), `getItemLocation`, `getBelowReorderStock`, `lookupByUpc`, and stock takes (`createStockTake` — kind `Stock Take`, a `Count Line` per item held, with what the books expect — `getStockTake`, `recordStockTakeCount`, `completeStockTake` through `ops.stockTake`). `STORAGE_CALLS`: `receiveIntoStorageStock` (stock received at a location, into a value of a storage hierarchy when one is given, a quantity only), `openStorageContainer` (`ops.openContainer`), `convertStorageSpace` (`ops.convertSpace`: free space in one storage tier, Bottle or Carton, turned into space in the other at the sell rate from `SPACE-<FROM>` to `SPACE-<TO>`, the location's capacities changing by as much), `getStorageSpaceReport` (`ops.storageSpace`: each location's installed, occupied and remaining space in each tier it has), `receiveLot` (stock received as a value of the items' `Lot` hierarchy, with its `Received Date` and `Expiration Date`), `getExpiringStock` (each lot held that expires within so many days), and the business's product shapes (`getProductShapes`, `defineProductShape`: kind `Product Shape` under `Product Shapes`, its `Dimensions` each a hierarchy). `SETUP_CALLS`: `getLocationByName`, `saveHierarchyPrototype` and `createHierarchyFromPrototype` (`ops`), `getHierarchyLinksPointingAt` (the things whose hierarchy relation points at a value), `saveBusinessTypeAnswers` (each an `Answer: <question>` of the business) and `getBusinessConfigurationReport` (everything the business's setup captured: its addresses and phones, partners, nominated bank accounts, currencies, hierarchies and their values, locations, items, answers and business type). |
| `calls-contacts.ts` | `CONTACT_CALLS`: creating customers, providers, manufacturers and employees, `listContacts` (of a type), a contact's details (`getContact`, `setContact`, each a relation of the contact) and its typed addresses, phones and contact people (`getTypedAddresses`, `setTypedAddress`, `deleteTypedAddress`, `getTypedPhones`, `setTypedPhone`, `deleteTypedPhone`, `getTypedContactPersons`, `setTypedContactPerson`, `deleteTypedContactPerson`), one record per type, the types from the application data (`listContactTypes`, `createContact` of any of them, `listAddressTypes`, `listPhoneTypes`, `listContactPersonTypes`); departments (`listDepartments`, `createDepartment`, `deleteDepartment`), an employee's department and manager (`setEmployeeDepartment`, `deleteEmployeeDepartment`, `setEmployeeManager`, `deleteEmployeeManager`), the organisation charts (`getOrgChartStructure` by department, `getOrganizationChart` by where people work) and `payEmployeeWages` (`ops.payWages`; paid now unless on account). A location holds typed addresses, phones and contact people just as a contact does. `CUSTOMER_TERMINAL_CALLS`: a customer registers at the self-service terminal with no one signed in (`registerCustomer`): a contact of the Global Business of type Customer, with its details, `Card Label`, `Password Hash` and `Verification Status` pending, made by the installation's own user (`INSTALL_USER`); staff list those awaiting verification (`listPendingCustomers`) and approve or reject each (`verifyCustomer`). `SCHEDULE_CALLS`: an employee's weekly schedule at each location they work at (`getEmployeeSchedule`, `setEmployeeSchedule`, whose lines replace the schedule held there), kept under the employee's `Schedules`, a node per location holding a node per day with its `Starts` and `Ends`. |
| `calls-entities.ts` | `ENTITY_CALLS`, for the Entity Editor and the entity tree: `getEntityTree` (the store's things and folders, a business's or all, with an account's balance and unit; relations are shown on their thing, not as entities), `createEntity`, `supersedeEntity` (rename and relation; an entity is not moved to another parent), `renameEntity` and `revokeEntity` (retires it; refused with postings or things under it). |
| `calls-matrix.ts` | `MATRIX_CALLS`, the reports that break the business down along two axes at once (`frontend/src/lib/matrix-api.ts`); an axis is Item, Location, Consolidated or one of the business's hierarchies. `getAxisValues` gives each axis's values and the side it groups (item or location); `getProfitAndLossByAxis` a full Profit and Loss (`encodeProfitAndLoss`, from `calls-reports.ts`, which the Profit and Loss itself uses) for each value of an outer axis and, within it, of an inner one, either narrowed to one value, closing entries left out (an account falls along an axis by `reports.axisValue`, `reports.UNASSIGNED` when it has no value there); `getCube` a total per measure for each row value and column value, the measures given one a field (`postings:±<account>|<account>`, the balances of the accounts under those named, signed; `onHand`; `stockValue`, the value held; `onHandAt:cost` or `onHandAt:retail`). |
| `calls-banking.ts` | `BANK_CALLS`: an account of the chart is registered as a bank account with a `Bank Scope` (the business or a group of it) and an optional `Overdraft Limit` (`getBankAccounts`, `registerBankAccount`, `unregisterBankAccount`); the bank accounts a business banks with (`nominateBankAccount`) and its Cash at Bank accounts for each bank account and currency (`buildBankCurrencyStructure`, `addBankAccount`, which keeps the routing detail and account number); currencies (`addBusinessCurrency`, `setContactCurrency`, `setCurrencyExchangeRate`, `buyCurrency`, `sellCurrency`, `previewTranslation`, `translateToReportingCurrency`, and a location's further `Currencies`: `getLocationCurrencies`, `nominateLocationCurrency`); the cash position (`getCashPosition`: the registered accounts' balances and overdraft limits by currency, and the headroom) and `getCashFlowForecast` (home-currency cash from the registered accounts, what customers owe coming in and what is owed to providers going out on their due dates, and each recurring entry's future occurrences for what they move in those accounts, the lowest balance and the first date it falls below the overdraft limit); and bank reconciliation (`previewReconciliation`, `postBankItems`, `closeReconciliation`). |
| `calls-invoices.ts` | `INVOICE_CALLS`: invoices as the invoice screens read them (`listInvoices`, `getInvoiceById`, each followed by its tax code), written and posted (`createInvoice` from its line items, `postInvoiceById`), the drafts awaiting approval (`listDraftInvoices`, `discardDraftInvoice`), `generateSalesInvoices`, `generatePurchaseOrders`, tax rates (`listTaxRates`, `setTaxRate`, `removeTaxRate`), `getInvoiceOutstanding` (what is left after allocations), `allocatePaymentToInvoice` (kept on the invoice, `Allocations`), and receipts and payments staged and posted against the cash in the contact's currency (`stageARReceipt`, `postARReceipt`, `stageAPPayment`, `postAPPayment`). `RECEIVABLE_CALLS`: an invoice falls due (`dueDate`) its counterparty's `Payment Terms Days` (30 if none) after its date; `getAgedInvoices` lists each posted invoice with something outstanding on a date, its days overdue bucketed by those terms (1–30, 31–60, 61–90, over 90 for 30 days), `getAgedSummary` sums them by counterparty; `getCustomerStatement` gives a customer's invoices to a date with what each has been paid (allocations dated by then) and what is owed (`outstandingOn`); `getCounterpartyHistory` every line of a counterparty's posted invoices; `getCreditStatus` a contact's balance against its `Credit Limit`; `getReminderCandidates`, `sendReminder` (the `Reminder Level` goes up, to at most 3) and `resetReminder`; and `getSalesReport`, each posted sales line in a period and the lines summed by a hierarchy of their items. `EINVOICE_CALLS`: `postOnAccountInvoice` (an invoice and its stock movement together: each item line a purchase into, or a sale from, the location on account with the counterparty; any other line to the revenue or expense account and the tax account; the invoice then posted), `exportInvoiceAsEInvoice`, `importEInvoice` and `exportInvoicePdf` (base64), which answers later and so is served by `callCoreAsync`. `getInvoiceById` replies `1` and the invoice. |
| `calls-operations.ts` | `OPERATION_CALLS`: jobs (`createJob`, `issueToJob`, `bookTimeToJob`, `closeJob`, `getJobCards`) and shipping (`listUnshippedDispatches`, `recordShipment`, `markDelivered`); `POS_CALLS`: tills (`getPosTerminals`, `getTerminalDrawers`, `createPosTerminal`) and `completePosSale` (each line sold at its price, else the item's retail price, in the drawer's currency; the change due); `ORDER_CALLS`: `placePurchaseOrder`, `placeSalesOrder`, `getOrderStatus` (the quantity and value not yet delivered), `receiveOrder` (received against a purchase order into a location) and `dispatchOrder` (delivered against a sales order from a location, its cost first in, first out); `RESTOCK_CALLS`: a restock run's picking list (`getRestockPickingList`, `confirmRestockPickedLine`, kept under `Restock Runs`) and `dispatchRestockRun` (its lines transferred), and `getStockMovementReport` (receipts, transfers and sales read from each entry's on-hand lines, with the item's and location's hierarchy values and a sale's revenue). `QUOTATION_CALLS`: a quotation (`createQuotation`) or request for quotation (`createRfq`) is a sales or purchase order placed in draft, the entry marked `Quotation` with its `Direction` (AR or AP), `Quotation Status`, `Unit Price`, `Quantity Quoted`, `Location`, `Description` and `Expiry Date`; `listQuotations`, `markQuotationSent`, `acceptQuotation` (a change of status only: the commitment was made when it was drafted) and `rejectQuotation` (its entry reversed, so the order has nothing left; once accepted it cannot be rejected); and an employee clocked on and off a project (`clockInToProject`, `clockOutOfProject`, `getOpenProjectClock`: the open clock's order, project expense account and when it began). `ASSEMBLY_CALLS`: an item's bill of materials is its recipe's Material lines (`listAssemblyItems`, `getBomComponents`, `setBomComponent`, `deleteBomComponent`), `previewAssembly` and `assembleFromBom`. |
| `calls-businesses.ts` | `BUSINESS_CALLS`: `Create Business` (a business of a business type, its Actual and Budget ledgers, and its own administrator `<business> Admin` with a password shown once) and `getBusinessTypeAccounts` (a business type's chart). |

Outside `core/`: `backend/src/routes/core-call.ts` (`coreCallRouter`) serves `callCoreAsync` over HTTP, and `backend/scripts/core-api-client.ts` (`CoreApiClient`, `ApiReply`, `CORE_API_VERIFY`, `runStepViaFrontendApi`) is the step runner's client of it.

## Foreign currency (`currency.ts`)

The same rules as the original middleware's (*Reports API*, "Reports by
currency", "Currency trading", "Year-end translation";
`docs/multicurrency-design.md`), in the core's own terms: an account in a
foreign currency is one whose `Unit` is the currency, so `post` already
requires each entry to add up to zero in it, as for any quantity, and a
report reads one unit: `''` (money) for the home currency, the
currency's code for another (`reports.unitFor`; `trialBalance`,
`profitAndLoss` and `balanceSheet` take a `currency`).

- `inCurrency(inst, account, currency)` is an account's sibling in a
  currency, `<name> (<currency>)`, with its item and location;
  `cashIn(inst, currency)` the bank account for it (`Cash and Bank` for
  the home currency, the account under `Cash at Bank` in the currency,
  `Cash at Bank (<currency>)` when there is none). `currencies(inst)`:
  the business's secondary currencies, those of its exchange rates and
  the units of its accounts under `Cash at Bank`.
- A till (`createPosTerminal`, kind `Terminal`, under the location's
  `Terminals`) may take a currency (its `Unit`). `sell` with a `Trade`'s
  `currency` puts the cash, revenue and tax in it; the cost of what is
  sold stays in the currency the stock was bought in.
- Currencies apart from bank accounts: `addCurrency` records a foreign
  currency as traded (the business's `Secondary Currencies`), refusing a
  code that is not three letters, the home currency, or one already
  traded; it opens no account. `addBankAccount` opens `Cash at Bank —
  <bank> (<currency>)` under Cash at Bank, in the currency (Unit) or the
  home currency, any number of them, several in one currency, recording
  a new foreign currency as traded. `bankAccountsIn` lists the accounts
  holding a currency (for the home currency, Cash and Bank first).
- A customer or provider in a foreign currency: `setContactCurrency`
  gives its account that Unit (refused once it has postings);
  `contactCurrency` reads it. `invoices.postInvoice` posts its invoices
  to the revenue or expense and tax accounts' siblings in it
  (`inCurrency`); `receiveFromCustomerSimple` receives into `cashIn` of
  its currency.

Tests (*Testing: Unit*, "Running the tests"):
- "currencies and bank accounts: a currency traded apart from any bank account; any number of bank accounts, several in one currency" (`backend/test/core.test.ts`)

- Rates (`setExchangeRate`, kind `Exchange Rate`, `<from> in <to>` under
  the business's `Exchange Rates`) hold `Buy Rate` and `Sell Rate` to four
  decimal places as integers.
- `buyCurrency` posts the home bank against `FX Conversion Clearing`
  (the cost) and the currency's bank against its clearing (the
  quantity), the entry marked `Currency Traded`, `Trade Side` `Bought`,
  `Trade Quantity` and `Trade Cost`. `sellCurrency` takes from what was
  bought first, replaying those marks (no more than is held), posting the
  difference from its cost to `FX Gain/Loss`.
- `previewTranslation` and `translate` (`TRANSLATE-<ledger>-<date>-<n>`)
  state each foreign currency's net assets, its clearing half left out,
  at its sell rate in `Foreign Net Assets (<currency>)`, the home
  clearing balance and the other side in `Foreign Currency Translation
  Reserve`, posting only what changed.

Over the frontend API: the border tutorial's steps
(`createPosTerminalSimple`, `setExchangeRateSimple`,
`posSaleAtTerminalSimple`, `buyCurrencySimple`, `sellCurrencySimple`,
`translateToReportingCurrencySimple`), `getBalanceSheet` with a
`currency`, and for its checks `getReportCurrencies`,
`getTrialBalanceByCurrency` and `getAccountBalance`.

Tests (*Testing: Unit*, "Running the tests"):
- "foreign currency: a USD till, USD bought and sold like an item, each currency on its own, the year end translated into the home currency" (`backend/test/core.test.ts`)

## Bank reconciliation (`reconcile.ts`)

The same rules as the original middleware's (*Reports API*, "Bank
reconciliation"), in the core's own terms. Both read the statement with
`backend/src/bank-statement.ts`: `parseStatement` (a header row, then a
line per transaction; `StatementRow`, `StatementError`),
`classifyStatementLine`, `BANK_ITEM_CATEGORY`, `statementKey`,
`daysBetween` and `MATCH_WINDOW_DAYS`.

- A statement's lines are things (kind `Statement Line`) under the
  business's `Bank Statements`, one folder per account, each with `Date`,
  `Amount`, `Description` and `Reference`; a line already imported is not
  imported again.
- `autoMatch` relates each unmatched line on or before the statement date
  (`Matched`) to an unmatched entry posting the same amount to the account
  within seven days, preferring one whose name or description the
  statement quotes.
- `previewReconciliation` works out the bank's own items (to Bank
  Charges, Interest Received or Paid, or Bank Suspense), the entries
  still unpresented or uncredited, with their age, and the difference.
- `postBankItems` posts the bank's own items as `BANK-<date>-<n>`,
  creating their accounts under their category when the chart has none,
  and matches them to it. `closeReconciliation` refuses while any are
  unposted or the difference is not zero, then records `Reconciled
  <date>` (kind `Reconciliation`) with its `Statement Balance`; lines on
  or before it are never matched again.
- `reconcilableAccounts`: Cash and Bank, and the accounts under Cash at
  Bank.

Over the frontend API: `reconcileBankAccountSimple`,
`closeReconciliationSimple`, `getReconcilableAccounts`,
`importStatement`, and `getReconciliation` (matched, the bank's items
unposted, unpresented, uncredited, the ledger balance, the statement
balance, the difference) for the `reconciliation_closed` check.

Tests (*Testing: Unit*, "Running the tests"):
- "bank reconciliation: the statement matched, the bank's own items posted, the cheque left unpresented, the reconciliation closed" (`backend/test/core.test.ts`)

## Reorder levels (`reorder.ts`)

An item's levels at a location are a relation of the item, `Levels:
<location>`, to the location, holding `Min`, `Max` and `Reorder`
(`setItemLocationLevels`, `itemLevels`). `proposePurchaseOrders` follows
the original middleware's rule (*Stock API*, "Reorder, lead times, and
stock-out risk"): for each item at or below its reorder level at a
location, enough to bring it to its maximum (twice the reorder level
when it has none), less what is on order for the item (`ops.onOrder`,
shared across locations), in whole packages of its source: its
`Preferred Source` relation, otherwise the first `Source:` recorded.
`generatePurchaseOrders` places each (`ops.placePurchaseOrder`, which
takes a date) as `PO-AUTO-<date>-<n>`.

Over the frontend API: `setItemLocationLevelsSimple`,
`proposePurchaseOrders`, `generatePurchaseOrdersSimple`, and
`addItemSourceSimple`, which marks the preferred source.

Tests (*Testing: Unit*, "Running the tests"):
- "reorder levels: stock at or below its reorder level ordered up to its maximum from its preferred source, in whole packages, once" (`backend/test/core.test.ts`)

## Invoices (`invoices.ts`)

An invoice is a thing (kind `Invoice`) under the business's `Invoices`,
named by its reference, with `Invoice Type` (AR or AP), `Counterparty`,
`Date`, `Source` (manual or pos) and `Status` (draft, posted or void),
and a line per thing billed (kind `Invoice Line`: `Description`,
`Amount`, `Tax`, and where given `Quantity`, `Unit Price` and the
`Item`). `postInvoice` posts a draft once, as the entry of the
same name related to it (`Invoice`): a sale debits the customer and
credits the revenue account and Sales Tax Payable; a purchase credits
the provider and debits the expense account and the tax account.
`discardDraftInvoice` voids a draft; a posted one is refused.

`ops.placeSalesOrder` places a sales order, posted only to counter
accounts; a sale with the order's reference (`Trade.order`) delivers it.
`proposeSalesInvoices` gathers, by customer, the deliveries against
sales orders that no invoice other than a void one carries;
`generateSalesInvoices` writes each as `INV-AUTO-<date>-<n>`, a line
per delivery (`Dispatch`), recorded as posted (`Posted By` the first
delivery) rather than posted again, as the original middleware does
(*Journal API*, `proposeSalesInvoices`).

Over the frontend API: `createSalesInvoiceSimple`,
`postSalesInvoiceSimple`, `createPurchaseInvoiceSimple`,
`approvePayableSimple`, `listInvoices`, `discardDraftInvoice`,
`dispatchSalesOrderSimple` (a sales order for the service item
`Services`, delivered in full), `proposeSalesInvoices` and
`generateSalesInvoicesSimple`.

Tests (*Testing: Unit*, "Running the tests"):
- "invoices: a draft posted once or discarded; deliveries against sales orders gathered into one invoice per customer, nothing posted twice" (`backend/test/core.test.ts`)

## Shipping (`shipping.ts`)

A shipment is a thing (kind `Shipment`) under the business's
`Shipments`, named by its delivery (`invoices.orderDeliveries`: a sale
related to an Order, debiting a customer, which `proposeSalesInvoices`
uses too), with its `Carrier`, `Tracking`, `Shipped`, `Freight` and
`Delivered`. `ship` posts freight as `SHIP-<dispatch>`, Freight Out
(opened under Expense) debited and Cash and Bank credited. Over the
frontend API: `shipDispatchSimple`, `markDeliveredSimple` and
`listShipments`.

Tests (*Testing: Unit*, "Running the tests"):
- "shipping" (`shared-fixtures/tests/shipping.csv`, on the core by `make test-steps-core`)

## Goods & Services (`catalog.ts`)

The catalog reads the business's items (kind `Item`) as what it sells:
goods, or a service (`Storable` no), with `Unit Of Measure`, `Barcode`,
`Retail Price` and its group: its value (`ops.groupOf`, set by
`ops.setGroup`) in an item hierarchy the business names and the caller
passes in. `catalog` lists them by group then name; `findByBarcode`
finds one; `saveCatalogItem` adds or changes one, a field left out left
as it is, a barcode one entry's only, a group refused without its
hierarchy or in a hierarchy of locations. Over the
frontend API: `saveCatalogItem` (the screens'), `saveCatalogItemSimple` (the steps'), `listCatalog` and
`findByBarcode`.

Tests (*Testing: Unit*, "Running the tests"):
- "catalog: goods and services with their group in an item hierarchy of the business, unit, barcode and price; a barcode is one entry only, and a blank field is left as it is" (`backend/test/core.test.ts`)
- "goods-services" (`shared-fixtures/tests/goods-services.csv`, on the core by `make test-steps-core`)

## Jobs (`jobs.ts`)

A job is a thing (kind `Job`) under the business's `Jobs`, with its
`Status` and `Customer`; its cards are things under it (kind `Job
Card`). `openJob` opens it with its account, `Work in Progress — <job>`
under Work in Progress (an Asset). `issueToJob` books a stores card
through `ops.issueStock`: the item leaves its location at its first-in,
first-out cost, which moves from its inventory account into the job's,
the quantity balanced by the item's `Issued` counter, in one entry.
`bookTime` books a time card at the employee's `Wage Per Hour`, Wages
Payable credited. `job` and `jobs` read them back; `closeJob` moves the
cost to Job Costs (`JOB-<job>-CLOSE`). Over the frontend API:
`openJobSimple`, `issueToJobSimple`, `bookTimeToJobSimple`,
`closeJobSimple` and `listJobs`.

Tests (*Testing: Unit*, "Running the tests"):
- "jobs: stores cards and time cards gather the cost of a job in its own account; closing moves it to Job Costs and takes no more cards" (`backend/test/core.test.ts`)
- "jobs" (`shared-fixtures/tests/jobs.csv`, on the core by `make test-steps-core`)

## Tax rates (`tax.ts`)

A tax rate is a thing (kind `Tax Rate`) under the business's `Tax
Rates`, with its `Rate` (hundredths of a percent) and `Jurisdiction`;
its account, `<name> Payable`, is opened under Liability when it is
added. `removeTaxRate` marks it `Removed`; adding it again restores it.
An invoice created with a `taxCode` is related to its rate (`Tax
Code`) and taxes each line given no tax at it; `invoices.postInvoice`
given no tax account posts the tax to the rate's account. Over the
frontend API: `addTaxRateSimple`, `createTaxedSalesInvoiceSimple`, and
`listInvoices` with each invoice's `tax_code`.

Tests (*Testing: Unit*, "Running the tests"):
- "tax-rates" (`shared-fixtures/tests/tax-rates.csv`, on the core by `make test-steps-core`)

## Operations (`ops.ts`)

Configuration records things and their relations:

- Businesses and users: `createBusiness` (`NewBusiness`), `createUser`,
  `userRoles`, `setUserRoles`.
- Banking: `nominateBankAccount`, `buildBankCurrencyStructure`.
- Things: `createLocation` (`NewLocation`), `createItem`, `isStorable`,
  `createContact`, `createEmployee`, `setEmployeeManager`, `createPlant`,
  `ensureSkill`, `tagSkill`, `setItemSource`, `itemSource`.
- Hierarchy: `setGroup`, `groupOf`, `createDepartment`, `deleteDepartment`,
  `setEmployeeDepartment`, `renameByName`.
- Recipes (bills of materials, prototypes, proposals, projects):
  `RecipeLine`, `setLine`, `getLines`, `removeLine` (a line retired),
  `recipeOwner`, `createPrototype`,
  `instantiateProposal`, `acceptProposal`, `scheduleRisk`, `projectMargin`.

Each transaction posts one entry: one event, however many lines, with money
and every quantity unit each adding up to zero on their own.

- Trading: `purchase` and `sell` take a `Trade`. Only the item, the
  quantity and the unit amount are required. With no counterparty the trade
  is for cash; with no location the business does not distinguish its
  places; tax and the order delivered are optional. `payment` settles a
  contact's account.
- Orders: `placePurchaseOrder` and `placeSalesOrder` post only to counter
  accounts, so an order changes nothing the business reports; `onOrder`
  reads what remains.
- Stock: `receiveStock`, `dispatchStock`, `transferStock`, `writeOff`,
  `stockTake`, `openContainer`, `convertSpace`, `storageSpace`, `previewAssembly` (each material an assembly
  would use and its cost, first in, first out; nothing posted), and `assemble` (from a recipe's Material
  lines; *Project Builder*, "Assembling from a bill of materials"). A service item (Storable = no) is refused
  by all of them.
- Cost of stock leaving (a sale's cost of goods sold, a transfer, a
  write-off, stock missing at a count) is first in, first out, per item and
  location, from layers read back from the journal (`stockLayers`,
  `costOf`): each entry that brings quantity into On Hand with value into
  Inventory is one layer, a transfer arrives as the source's layers (its
  `From Location` relation), and stock found at a count is valued at the
  newest layer's unit cost (`costOfFound`). The rules, and how they compare
  with the original middleware's, are in *Stock API*, "First-in, first-out
  cost".
- The year-end stock take (`stockTake` with `StockTakeOptions.yearEnd`) is
  the count the year's accounts rest on. It is recorded even when it agrees
  with the books (with the count as its `Counted` relation, and marked
  `Year End Count`), values any difference at the average cost held, and
  merges the item's layers at that location into one at their average
  cost.
- The year-end count is per item per location. `stockTakeSheet` lists
  each item at each location (`CountLine`: what the books hold and any
  count confirmed for the date) for a point-of-sale terminal or a phone
  app; `confirmCount` confirms one line, with the number counted or, left
  empty, the books' quantity; `completeYearEndStockTake` is the automatic
  option, confirming every line not yet confirmed at the books' quantity.
  Over the frontend API these are `getStockTakeSheet`, `confirmStockCount`
  and `completeYearEndStockTake`.
- The business trades on in the new ledger while the count is done. A
  year-end count confirmed after the old year was closed and rolled over
  corrects both ledgers: in the old one, the write-off (or write-on) dated
  at the year end, closed to Retained Earnings by a further closing entry
  if the year's books were already closed; in the new one, the same
  quantity and value in its opening stock, dated its opening date, against
  Retained Earnings and the quantity brought forward, so the new year's
  profit is untouched. `rollover` records the link: the old ledger's
  `Carried Forward To` relation and the new ledger's `Opened On`.
- People and plant: `clockInToProject`, `clockOutOfProject`, `clockPlantIn`,
  `clockPlantOut`, and `payWages` (returning a `Payslip`). The Medicare levy
  and superannuation rates are relations of the business, defaulting to the
  statutory figures.
- Corrections and period end: `reverseEntry`, `lockLedger`, `closeBooks`
  (its lines from `closingLines`), `createLedger`, `rollover`
  (`previewRollover` works it out and keeps nothing). Each ledger has its own accounts; `rollover`
  carries balances forward as the new ledger's opening entry, in which each
  item's stock at each location arrives as one layer at its average cost:
  the cost the year-end stock take established.

The legacy helper `ensureServiceItem` in `db.ts` has the same purpose as the
core's own lazily created `Labour` and `Plant Hire` service items.

## The frontend API

The core is reached through one endpoint and the same plain-text protocol
the frontends already speak to `/api/call`:

```
request   functionName,value1,value2,...     one CSV line, positional;
          further lines are line items        (a call's `lines`)
reply     ok,value1,value2,...               a single result
          ok\n<CSV table with header row>    a list
          error,message                      400 refused, 401 not signed in,
                                             404 not found, 500 anything else
```

`login,username,password` replies `ok,<token>,…`; every other call sends
`Authorization: Bearer <token>`. The token's session holds the user, the
business and the ledger: the three globals of the instance that serves each
call, so an operation never receives them. `selectBusiness` and
`switchSession` change them; `whoAmI` reports them; `logout` ends the
session. A form that still carries a business or ledger field uses it only
to choose which of the user's instances serves that one call; left empty,
the session's are used.

Each entry of `CORE_CALLS` lists its `params` in the order of its screen's
fields in `shared-fixtures/screens.csv` (checked by a unit test). Reads
(`exists`, `getTrialBalance`, `getProfitAndLoss`, `getBalanceSheet`,
`getProfitAndLossByAxis`, `getInventoryListing`, `getUserRoles`,
`getRecipeLines`, `getProject`, `getEntry`, `getItemSource`, `getGroup`,
`getTranslation`, `getStockTakeSheet`) are calls like any other. The
year-end count is confirmed with `confirmStockCount` (an empty count
confirms the books' quantity) and `completeYearEndStockTake` (the
automatic option).

The server always mounts it at `/api/core/call`; started with
`MIDDLEWARE=core` it also serves `/api/call`, otherwise `/api/call` stays
on the original middleware. `PORT` sets the server's port (default 3001).

## Running it

The step runner drives every core step through the frontend API, exactly
as a frontend would: session screens become `login`, `selectBusiness` and
`switchSession`; data screens call their `api_function` with the step's
values; every verify (`CORE_API_VERIFY`) is answered by API reads. By
default the calls go to `callCoreAsync` in-process; with `STEP_RUNNER_API_URL`
set they go over HTTP to a running server.

- `make test-e2e-tutorials` runs the Retail, Manufacturing, Project
  Builder and Border Trading fixtures on the core through the in-process
  API. This is the default for `test-e2e-tutorial`,
  `test-e2e-manufacturing-tutorial`, `test-e2e-project-builder-tutorial`
  and `test-e2e-border-tutorial`.
- `make test-e2e-tutorials-http` starts the backend with `MIDDLEWARE=core`
  on `CORE_HTTP_PORT` (default 3101), runs the same fixtures over HTTP, and
  stops the server.
- `MIDDLEWARE=legacy` runs the fixtures on the original middleware, which
  also needs the storage engine server started by `ensure-storage-engine`.
- `make test-storage-engine` runs the Gleam storage engine's own tests.

The core keeps its own database, `backend/data/core.sqlite`, removed by
`make reset-db`. A run with any failed step exits non-zero.

## The storage engine

The Gleam storage engine lives in the repository at `storage_engine/`
(build output, its databases and `deps/` are ignored by git). It is Gleam
compiled to Erlang and runs on the BEAM, as an HTTP service on port 8090
(`make ensure-storage-engine`). It writes SQLite through the `sqlite3`
command-line program (`sqlite_cli.gleam`, `sqlite_cli_ffi.erl`), and one
actor per database file serialises every call (`ledger.gleam`). Its Gleam
dependencies are cloned at pinned commits into `storage_engine/deps/` by
`storage_engine/fetch_deps.sh`, which `make storage-engine-deps` runs
before `test-storage-engine` and `ensure-storage-engine`.

It holds two schemas:

- **The original middleware's schema** (`priv/schema.sql`, embedded as
  `schema_sql.gleam`). This has the same tables and the same guard
  triggers as `backend/schema/00-core.sql`, on the same file,
  `backend/data/entities.sqlite`. It serves the entity driver
  (`/entities...`) and has its own posting calls (`POST /journal`,
  `POST /journal/<id>/reverse`, `GET /accounts/<id>/balance`).
- **The core's two-store schema and four calls**
  (`storage_engine/src/core_schema.gleam`, `storage_engine/src/core.gleam`).

### Its rules, and where each is enforced

| Rule | Enforced by | So it holds for |
|---|---|---|
| `entities` is append-only: no UPDATE or DELETE; a rename or move is a new row for the same `entity_id`, and the old row stays | SQLite triggers `entities_no_update`, `entities_no_delete` | every writer of the file |
| A live name is unique under its parent | trigger `entities_name_unique` | every writer |
| `journal` and `journal_line` are append-only; a mistake is corrected by reversing the entry | triggers `journal_no_update`, `journal_no_delete`, `journal_line_no_update`, `journal_line_no_delete` | every writer |
| The one permitted change to a posted entry: `journal.reversal_of`, set once | trigger `journal_reversal_of_write_once` | every writer |
| A reference is posted once | `journal.reference UNIQUE` | every writer |
| An entry has lines, and each currency in it adds up to zero (one currency never absorbs another's difference) | code, before any SQL is run: the engine's `accounting.validate_balanced` (and, in the core, per unit in `core.post`); the backend's `db-journal.ts` | posts through that code. SQLite cannot check a whole entry inside a trigger, so a raw INSERT bypassing both would not be refused |
| An entry is written whole or not at all | one transaction per post (`storage.post_journal_entry`, `core.post`) | posts through that code |
| The core: no posting in the Global Business, on or before `Locked Through`, or to an account outside the ledger | `core.post` | the core's posts |

`account.balance_minor` is a running total kept beside the journal (it is
updated on every post), not part of the append-only record; the journal
lines are the record it is checked against.

The engine's tests, by file: `accounting_test` (the per-currency balance
rule), `ledger_test` (posting, reversal and renaming through the actor),
`core_test` (the four calls and the core's refusals), `constraints_test`
(raw UPDATE and DELETE refused by the triggers in both schemas, a
reference posted once, `reversal_of` set once, an entry unbalanced in one
currency writes nothing) and `entities_test` (names unique under their
parent). `storage_engine_test` is the runner (`main`).

Tests (*Testing: Unit*, "Running the tests"):
- "a_balanced_pair_is_ok_test" (`storage_engine/test/accounting_test.gleam`)
- "an_unbalanced_pair_is_rejected_with_the_real_shortfall_test" (`storage_engine/test/accounting_test.gleam`)
- "no_lines_at_all_is_rejected_test" (`storage_engine/test/accounting_test.gleam`)
- "each_currency_must_independently_balance_test" (`storage_engine/test/accounting_test.gleam`)
- "balance_deltas_sum_per_account_test" (`storage_engine/test/accounting_test.gleam`)
- "reversing_lines_negates_every_amount_and_keeps_the_same_accounts_test" (`storage_engine/test/accounting_test.gleam`)
- "reversing_an_already_balanced_entry_is_itself_always_balanced_test" (`storage_engine/test/accounting_test.gleam`)
- "an_entity_row_can_never_be_updated_or_deleted_test" (`storage_engine/test/constraints_test.gleam`)
- "a_rename_is_a_new_version_and_the_old_one_stays_test" (`storage_engine/test/constraints_test.gleam`)
- "a_posted_entry_can_never_be_edited_or_deleted_test" (`storage_engine/test/constraints_test.gleam`)
- "a_reference_is_posted_once_test" (`storage_engine/test/constraints_test.gleam`)
- "a_reversal_is_stamped_once_and_only_on_reversal_of_test" (`storage_engine/test/constraints_test.gleam`)
- "an_unbalanced_entry_in_any_currency_writes_nothing_test" (`storage_engine/test/constraints_test.gleam`)
- "the_core_stores_refuse_every_update_and_delete_test" (`storage_engine/test/constraints_test.gleam`)
- "the_ice_trader_needs_only_a_business_and_two_postings_test" (`storage_engine/test/core_test.gleam`)
- "the_global_business_never_trades_test" (`storage_engine/test/core_test.gleam`)
- "only_the_global_business_creates_businesses_test" (`storage_engine/test/core_test.gleam`)
- "a_user_of_one_business_cannot_open_another_test" (`storage_engine/test/core_test.gleam`)
- "an_entry_that_does_not_balance_writes_nothing_test" (`storage_engine/test/core_test.gleam`)
- "a_reference_is_unique_within_a_ledger_not_across_businesses_test" (`storage_engine/test/core_test.gleam`)
- "a_locked_ledger_refuses_dates_on_or_before_the_lock_test" (`storage_engine/test/core_test.gleam`)
- "a_relation_holds_a_value_another_entity_or_yes_test" (`storage_engine/test/core_test.gleam`)
- "a_business_renames_its_own_instance_and_nobody_elses_test" (`storage_engine/test/core_test.gleam`)
- "a_renamed_account_is_still_the_same_account_test" (`storage_engine/test/core_test.gleam`)
- "money_and_quantities_balance_separately_in_one_entry_test" (`storage_engine/test/core_test.gleam`)
- "an_entry_carries_its_own_relations_test" (`storage_engine/test/core_test.gleam`)
- "copy_makes_an_independent_instance_of_a_prototype_test" (`storage_engine/test/core_test.gleam`)
- "create_with_free_name_is_ok_test" (`storage_engine/test/entities_test.gleam`)
- "create_with_taken_name_under_same_parent_is_rejected_test" (`storage_engine/test/entities_test.gleam`)
- "same_name_is_fine_under_a_different_parent_test" (`storage_engine/test/entities_test.gleam`)
- "two_translations_may_share_a_word_under_a_language_test" (`storage_engine/test/entities_test.gleam`)
- "renaming_an_entity_to_its_own_current_name_never_collides_with_itself_test" (`storage_engine/test/entities_test.gleam`)
- "renaming_onto_a_different_entitys_live_name_is_rejected_test" (`storage_engine/test/entities_test.gleam`)
- "create_and_list_entities_test" (`storage_engine/test/ledger_test.gleam`)
- "creating_a_duplicate_name_under_the_same_parent_is_rejected_test" (`storage_engine/test/ledger_test.gleam`)
- "renaming_carries_the_same_entity_id_forward_test" (`storage_engine/test/ledger_test.gleam`)
- "posting_a_balanced_entry_vivifies_accounts_and_updates_balances_test" (`storage_engine/test/ledger_test.gleam`)
- "posting_an_unbalanced_entry_writes_nothing_test" (`storage_engine/test/ledger_test.gleam`)
- "reversing_a_posted_entry_undoes_its_balances_and_is_write_once_test" (`storage_engine/test/ledger_test.gleam`)

### The backend on the engine (`ENTITY_DRIVER=gleam`)

Under `ENTITY_DRIVER=gleam`, only the backend's **entity** reads and
writes go to the engine. Its **accounting** (journal headers, lines and
account balances) is still written by the backend's own better-sqlite3
connection to the same file. That accounting is held by the triggers
above and by `db-journal.ts`'s balance check, not by the engine's posting
calls, which the backend does not use.

The default is `sql` (`backend/src/entity-driver-select.ts`) because the
two clients deadlock. Several backend functions write accounting rows
inside one better-sqlite3 transaction and then write an entity through
the engine. With the database in WAL mode, there is one writer at a
time: the transaction holds the write lock while the engine waits for
it, until SQLite's busy timeout gives up with "database is locked".

Measured on 21 November 2026 (`ENTITY_DRIVER=gleam make
test-e2e-tutorial MIDDLEWARE=legacy`):
- 18 of the Retail tutorial's 75 steps fail.
- 7 of them fail on the lock: Create Business, Create Location, Cash
  Purchase (twice), Add Location and Delete Department through the
  structure popup, and Receive Into Storage.
- The other 11 follow from those: stock that was never received, so P&L
  checks that cannot pass.
- The commit before that day's work (`6cde7b4`) fails the same 18 steps.

The way out is to restructure each such function so its entity writes
happen before its transaction opens, or to route the backend's posting
through the engine as well. Neither is done yet.

The languages, the menu and the types of contacts (with each type's
header account), locations, addresses, phones and contact people are
application data (`application/application.entities`), loaded at
installation with the business types (`APPLICATION_BRANCHES`); the
translations are the vocabulary's `Translation: <language>` relations.

## What is not yet served by the core

- The screens are being moved onto the core: the calls in
  `calls-session.ts`, `calls-businesses.ts`, `calls-ledger.ts`,
  `calls-reports.ts`, `calls-structure.ts`, `calls-contacts.ts`,
  `calls-entities.ts`, `calls-invoices.ts`, `calls-banking.ts` and
  `calls-operations.ts` serve them, and every page opens on the core; the rest of the
  screens' calls are still the original middleware's, so the server serves
  `/api/call` from the original unless started with `MIDDLEWARE=core`
  (`make test-steps-browser-core` runs the browser tests that way).
- The core runs on an in-process SQLite store, not through the Gleam
  storage engine.
- Menu access by role, recurring entries, and translations beyond a single
  relation per language.

Every standalone test (`make test-steps-core`, part of `make test`)
runs on the core as well as on the original middleware. Besides the
calls above, the core serves for them `approveStagedEntrySimple`,
`stagePaymentSimple`, `setEmployeeSalarySimple` and
`setItemStorageOriginSimple`; `setTranslationSimple` makes a text not
yet in the Vocabulary a word of the business when it is first
translated; and `Check Entity Exists` finds a ledger by name.

## Tests

Tests (*Testing: Unit*, "Running the tests"):
- "the ice trader: a business, one item, and two entries" (`backend/test/core.test.ts`)
- "the null product is one simple posting account under a header" (`backend/test/core.test.ts`)
- "using locations adds the second dimension, and nothing else changes" (`backend/test/core.test.ts`)
- "the Global Business creates businesses and never trades" (`backend/test/core.test.ts`)
- "users and roles belong to a business" (`backend/test/core.test.ts`)
- "lookup is local first; renaming is renaming the local instance" (`backend/test/core.test.ts`)
- "a relation holds a value, another entity, or yes; setting one touches no other" (`backend/test/core.test.ts`)
- "an entry must add up to zero within each unit, and a refused entry leaves nothing behind" (`backend/test/core.test.ts`)
- "the journal holds only the entry and its date, the account and the amount" (`backend/test/core.test.ts`)
- "an entry cannot name an account of another business or ledger" (`backend/test/core.test.ts`)
- "a locked ledger refuses dates on or before the lock" (`backend/test/core.test.ts`)
- "a service item is ordered and sold, never stocked" (`backend/test/core.test.ts`)
- "buying and selling on credit, tax, and payment" (`backend/test/core.test.ts`)
- "an order is a commitment; a delivery related to it releases it" (`backend/test/core.test.ts`)
- "write-off, stock-take and reversal" (`backend/test/core.test.ts`)
- "stock leaves first in, first out, at the cost each receipt was bought at" (`backend/test/core.test.ts`)
- "the year-end stock take averages the cost of what is held, and the new ledger starts from it" (`backend/test/core.test.ts`)
- "the year-end count is per item per location, confirmed by hand or automatically" (`backend/test/core.test.ts`)
- "a count confirmed after the new year opened corrects both ledgers" (`backend/test/core.test.ts`)
- "wages: hourly or salaried, with the two rates as relations of the business" (`backend/test/core.test.ts`)
- "closing the books, then a new ledger with its own accounts" (`backend/test/core.test.ts`)
- "copy makes an independent instance of a prototype" (`backend/test/core.test.ts`)
- "reopening the store rebuilds the same state from the two tables" (`backend/test/core.test.ts`)
- "the frontend API refuses a call without a session, an unknown function, and a wrong password" (`backend/test/core-api.test.ts`)
- "the session holds the user, the business and the ledger; a form never has to send them" (`backend/test/core-api.test.ts`)
- "every function's values are in the order of its screen's fields in screens.csv" (`backend/test/core-api.test.ts`)
