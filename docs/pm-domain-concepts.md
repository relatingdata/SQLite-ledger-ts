# Domain Concepts: Services, Projects, Staff Scheduling, Gantt Charts

Where the app models four things people expect an ERP to have, and
what it does not have.

## No hierarchy name is in the code

A business names its own hierarchies; "Division" and "Category" are only
suggestions in the User Manual and words in the Vocabulary. A business
can have none, or several of each kind (Region and Store Format for its
locations, Category and Bottle Size for its items). Each hierarchy under
`{business} › Hierarchy` records what it is of (`Hierarchy Of`, its
`Items`, `Locations`, `Contacts` or `Anything`): one of the first three takes
only things of that branch (or their addresses), one of `Anything` any
thing at all, a City grouping locations, contacts and addresses alike
(`hierarchy-kinds`, `group-thing`). No hierarchy nests the product accounts but those a product shape names
(`product-dimensions`: Location, Item, then the shapes'); the others group
them in reports. `make check-hierarchy-names`
(`scripts/check-hierarchy-names.ts`) collects every hierarchy name the
fixtures create and fails if one appears as a string literal in
`frontend/src`, `tui/src`, the step runner and its
frontend API client, or the code of `application/application.entities`.
Comments and a word shown through a translation lookup are not code that
names a hierarchy; nor is a literal naming an entity of the application's
own that a tutorial's hierarchy happens to share a name with (the gate's
`APPLICATION_NAMES`: `Storage`, the Chart of Accounts branch of each
location's storage accounts; `City`, the city line of a postal address). The application makes no hierarchy of its
own and classifies nothing: every hierarchy --- of locations (a City, a
State, Urban or Rural, Retail or Warehouse), of items, of storage, of
contacts (a team, a workshop) --- is one the business defines, and any of
them is optional.

## Classifications and rules are data

What the application once built in --- a location's City and its
Location Type (Retail or Warehouse), and the rules it built on them ---
is the business's own data. A location, a contact, an item or an
address is put in a value of any hierarchy (`set-group`, `tagAddress`);
`classes-of` lists the values a thing is in, and the hierarchy tree
(`hierarchy-tree`) lists every location, item, contact and address
("Holder: Type") in each value. An address line (city, region,
postal_code, country) bound to a hierarchy (`bindAddressLine`,
`address-bindings`) must be one of its values, and saving the address
puts it there (`bind-address-lines`).

A **location rule** (`add-location-rule`, under `{business} › Location
Rules`) is for one use --- Point of Sale, Restock or Transfer
(`location-uses`) --- and is stated in one hierarchy: the value the
location sold at or moved from is in (From), the value the one moved to
is in (To), and whether both are in the same value (Same); a value
within another counts as in it (`within-value?`). With no rule for a
use there is no limit; otherwise, for each hierarchy its rules name, one
of them must match (`move-allowed?`). `dispatchRestockRun`, the transfer
calls and the till's sales refuse what the rules do not allow
(`require-move-allowed`); `allowedLocations` (`allowed-locations`) gives
the screens their choices.

The tests build these classifications themselves (`shared-fixtures/common/classify-location.csv`:
City and Location Type, both of `Anything` so that, like the built-in
ones, they nest no product account), and
`classification-as-data-matches-built-in` checks, output for output,
that the data gives what the built-in code gave.

Tested by:

- "a classification is data: a hierarchy groups locations, contacts and addresses, and rules stated in hierarchies limit where locations sell, restock and transfer" (`backend/test/core-api.test.ts`)
- "classification-as-data-matches-built-in" (`shared-fixtures/tests/classification-as-data-matches-built-in.csv`)

## Sale and purchase of services (non-inventory items)

A service is an item that is not stored (Storable = no; Goods & Services
marks it "Service"). It is received and dispatched like any other item.
- **Where**: the Stock Receipt (`/stock/stock-receipt`) and Stock Dispatch
  (`/stock/stock-dispatch`) pages take the item and a location;
  `receiveOrder` and `dispatchOrder` (*Core Middleware*) send it to
  `ops.purchase` or `ops.sell`.
- **What changes**: the money and tax legs post as usual. A service has
  no quantity on hand: a purchase of one goes to its cost of goods sold,
  and a sale of one has no cost to take out of stock.
- **In reports**: a service is in no inventory report
  (`getInventoryListing`, `getStockMovementReport`, below-reorder) and
  in every financial one (Trial Balance, P&L, Balance Sheet, Sales
  Report).

Test (*Testing: Unit*, "Running the tests"):

## Projects

A project in the core (*Project Builder*) is a thing under the
business's `Projects` branch, made when a proposal is accepted
(`accept-proposal`): its `Client`, `Requested Start`, `Target
Completion Date`, `Proposal`, an Invoicing `Milestone`, its own `Profit
Center` and its own expense account, `<project> — Labour & Plant`
(`Project Expense Account`), and a copy of the proposal's lines.

### Clocking on to a project's expense account

`clockInToProject`, `clockOutOfProject` and `getOpenProjectClock`
(`clock-on`, `clock-off`)
take a project as the name of its expense account. Clocking on is an
order for an hour of the `Labour` service item at the employee's `Wage
Per Hour`, related from the employee as its `Open Clock`; clocking off
is a purchase on credit delivering that order, the hours worked charged
to the expense account and owed to the employee. Plant clocks on and off
the same way (`clock-on`, `clock-off`). Any expense account can
be clocked on to: the call does not check that it belongs to a project.

What the project has cost is that account's balance; `project-margin`
sets it against the quoted total, and `schedule-risk` gives the
project's `Schedule Risk`.

## Staff allocation / scheduling beyond project clock-in

`setEmployeeSchedule` and `getEmployeeSchedule` record when an employee works at a
location, under the employee's `Schedules`. They share nothing with
project clocking: an employee's clock-ins and location schedule are
separate facts.

## Gantt charts, task dependencies, multi-project overviews

There is no Gantt chart, no task or dependency between tasks, and no
screen showing more than one project or employee at a time. Scheduling a
new project's Labour and Plant lines does look across projects: a
resource booked on another project pushes the new booking later
(*Project Builder*, "Scheduling"). That has no screen of its own.

`docs/construction-project-management-plan.md` is a design, not
implemented: sites, tasks and budgets as child entities, a dependency
as one link entity per edge, the critical path computed in TypeScript.
