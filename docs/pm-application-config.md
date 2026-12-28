# Application Configuration as Entities

The front end is generated from configuration kept as entities: part
of the web frontend today, all of it by rule, and the terminal UI is the
same pages (see "One description, two front ends"). The configuration is one Lisp file in git,
`application/application.entities` (about 300 KB, 30 KB compressed): the
current state of the entities, with no history, one form per entity,
`(NAME :KIND (KEY . VALUE) … CHILD …)` ("The Lisp form", below). The words it refers to (labels, titles) are the existing
vocabulary and translation entities, by key.

## What it holds

| Under `Application/` | One per | Taken from |
|---|---|---|
| `Calls` | Backend call | The call's parameters in order, with their types (a step screen that makes the call has its fields in the same order: `shared-fixtures/steps.entities`, checked by a unit test). The frontend's client function for it (see "The frontend's calls" below) |
| `Behaviours` | A table of what screens do by name (kind `Behaviours`) | Its entries (kind `Behaviour`): `Code`, `Doc` (see "Behaviour by name") |
| `Records` | Record a client function reads or takes (kind `Record`), named as its TypeScript interface | Its fields in order (kind `Field`): `Name`, `Type` (a TypeScript type; `string` when none), `(Optional . yes)`, `Doc` |
| `Components` | Shared component in `frontend/src/lib/components` | The component's source (see below) |
| `Screens` | Page in `frontend/src/routes`, named by route | The page's source |
| `Languages`, `Menu` | The languages (`Direction`, the default on `Languages`) and the menu's sections and links (`Href`, `Label`, `Required Roles`) | Written here; the core loads them at installation |
| `Contact Types`, `Address Types`, `Phone Types`, `Contact Person Types` | The types the application offers a contact (with its `Header Account`), address, phone or contact person; each business adds its own and retires those it does not use (Contact Types, `/setup/contact-types`) | Written here; the core loads them at installation |
| `Business Types` | Business type (kind `Business Type`), which is its chart of accounts: its accounts below it (kind `Account`, `(Header . yes)` on a header) | Written here; the core loads it at installation (*Core Middleware*) |
| `Kinds` | Kind of thing | Written here. A record kind (`Location`, `Item`) also declares where a business keeps its records (`Under`, a branch) and their fields in order (kind `Field`): `Name` (the column a call reads it as), `Relation` (the relation that holds it) and, for a field that names another thing, `Within` (the branch that thing is found in). See "Record kinds" below |

A component or screen records its `Title`, the calls it makes
(`Calls <name>` → the call), its `Source` file, and in document order its
things:

| Kind | Is | Relations |
|---|---|---|
| `Use` | A component it uses | `Component` → the component, one `Prop <name>` per prop given |
| `Heading` | A legend or heading | `Text` |
| `Field` | An input, select or textarea | `Control`, `Bind` (what it is bound to), `Type`, `Placeholder`, `Label` (the nearest enclosing legend or label) |
| `Action` | A button | `Label`, `Handler` |
| `Column` | A table column | `Label` |

Calls and parameters, components and screens, records and their fields
are ordered, through the
`Ordered` relation on their kinds.

The file is the source. After editing it by hand, `make
format-application-config` (`backend/scripts/entities-format.ts`)
rewrites it in canonical form.

## Record kinds

A kind that declares its fields is a record kind. The core's functions
read and write its records from that declaration, so a field is named
once:

- `records-of`: the business's records of a kind, not retired (the
  things of that kind under its `Under` branch).
- `record-header` and `record-row`: `name`, then each field's
  `Name`; and a record's name, then each field: the name of the thing it
  names, or its value (`""` when it has none).
- `record-make` and `record-set`: the business's record of a name, made
  when there is none; and its fields set from values in field order (a
  blank value clears a value, and leaves a named thing as it is; a named
  thing is the business's own, made now if it was only the
  application's).

`Location` (`listLocations`, `getLocationByName`, `saveLocation`,
`createAndConfigureLocation`) and `Item` (`listItems`) are record kinds;
a call adds what is not a field (whether a location is the business's
billing location; an item's sources and the page's total). The other
kinds keep their own functions until they move.

## The frontend's calls

The frontend's API module, `frontend/src/lib/api.ts`, is made from the
Calls (*Frontend Reference*, "`frontend/src/lib/api.ts`"). A Call with a
`Client` gets a client function of that name, which sends the call by
the Call's own name:

| Relation | Is |
|---|---|
| `Client` | The client function's name |
| `Doc` | Its comment, as written above it |
| `Takes` | Its parameters, as TypeScript (none when absent) |
| `Sends` | The values it sends, in order, as TypeScript expressions; by default the names in `Takes` |
| `Values` | Instead of `Sends`, one expression that gives the whole list |
| `Lines` | The request's further lines (a cart's, a journal's), as an expression |
| `As` | `table` when the reply is a table; otherwise it is one row |
| `Column` | The reply read as one column of each row (a table), or one position of the row |
| `Gives` | The reply read as the Record of that name: each field from the column of its name (a table) or from its position (a row), read as its type (`Number(…)` for `number`, `=== 'true'` for `boolean`, `\|\| null` for `string \| null`, empty as `null` for `number \| null`, a cast for any other) |
| `Field` things | Without `Gives`, the fields the reply is read as, in order, read in the same way; with `Gives`, a field of that `Name` read by its `Parse` expression instead |
| `Reads` | Instead of all of these, the function that reads the reply, as TypeScript |
| `Changes` | `nothing` for a call that only reads though not named `get…` or `list…`: the server refuses it if it writes. `discarded` for a preview, run as one transaction that is always taken back (*Core Middleware*, "A read changes nothing") |
| `Code` | Instead of everything above, the whole client function, as TypeScript |

With none of `Column`, `Gives`, `Field`, `Reads`, the reply is not read.

## The generator (`generator/`, LFE)

Screens that have a `Template` relation are generated, and so are the
frontend's API module and the screens' behaviour: their pages,
`frontend/src/lib/api.ts` and `frontend/src/lib/screen-runtime.ts` are
build output, ignored by git, written by `make generate`.

- `generator/fetch_deps.sh` fetches LFE, pinned at v2.1.5 (it runs on the
  OTP 25 installed here), into `generator/deps/`.
- `app-entities` reads the Lisp form into a store and answers: a node at a
  path, its things in order, its kind, a relation's value or target.
- `app-view` resolves variants (below); `app-css` writes the styles
  (below).
- `app-svelte` holds the templates. Each is an ordinary function run while
  generating: it takes a screen's configuration and returns its page. They
  share smaller functions (a field, a column's header and cell, a money
  input), and the templates contain no characters outside ASCII (HTML
  entities and `\u` escapes instead).
- `app-api` writes the API module from the Records and Calls ("The
  frontend's calls" above).
- `app-behaviour` writes the screens' behaviour from the Behaviours
  ("Behaviour by name" below).
- `app-generate` is the command line: `generate <application.entities>
  <frontend-dir>` writes `<frontend-dir>/src/routes<route>/+page.svelte`
  for each such screen, `<frontend-dir>/src/lib/api.ts` and
  `<frontend-dir>/src/lib/screen-runtime.ts`, each only when its text
  changed. The terminal UI
  renders these same pages (see "One description, two front ends"
  below).

`make generate` reruns only when the entities, the generator, the API
runtime (`frontend/src/lib/api-runtime.ts`) or the screens' library
(`frontend/src/lib/screen-library.ts`) changed
(stamp: `application/.generated`); `dev`, `dev-verbose`, `web-frontend`,
`test`, `ensure-servers` and `check-frontend` depend on it.

### Templates

80 of the 81 routes are generated. Each screen names its template, or
takes its base screen's (Variants, below):

| Template | Screens | Reads |
|---|---|---|
| `transaction` | Cash Purchase, Cash Sale, AP Purchase, AR Sale, Purchase Order, Sales Order, Stock Receipt, Stock Dispatch, Stock Transfer, Quotations, RFQ | `Title`, `Intro`, `Action`, `Totals`, `Total Label`, `Party` / `Party Label`, `Submit Label`, `Fail Text`; its `Field` and `Column` things |
| `report` | Journal Entry, Trial Balance, Balance Sheet, Below Reorder, Inventory and Storage, Aged Receivables/Payables, Reminders, Customer Statement, Sales Report, Cash Flow Forecast, Business Configuration Report, Stock-Out Risk, Journal Entries, Compare Ledgers | `Title`, `Intro` (`{NAME}` in it is the business or ledger, by `Intro Name`; optional), `Report`, `Clear Label`, `Empty Text` with an `Empty Link` to `Empty Href`; parameter `Field`s (`(Control . ledger)` chooses the ledger); one `Entry` per column |
| `drill` | Profit and Loss, Stock Movement Report, Inventory Listing | `Title`, `Intro`, `Report`, `Title Line`, `Empty Text`, `Clear Label`; parameter `Field`s in a row of controls |
| `forms` | Account Settings, Accounting Periods, Vocabulary, Projects, HR / Payroll, Write-offs & Expiration, Stock Take, Restock, Contacts, Invoices, Home, Log in, Session, Configuration, Customer Registration, Chart of Accounts, General Journal, New Business, AP Payment, AR Receipt, Business Structure | `Title`, `Intro`, `Status`, `State`, `State Class`, `Tabs`, parameter `Field`s; one `Section` per form (`When State`, `Tab`, `Outcome`, `Outline`, `Table`, `Card`, `Columns`) (`Title`, `Action`, `Submit Label`, `Initial`, `Preview`; or `Each`, `Empty Text`: a form per record), its `Field`s under it |
| `list` | Bank Accounts, Hierarchies, Translations, Users, Structured Editor | `Title`, `Intro`, `Records`, `Key`, `Insert`, `Delete`, `List Title`, `Hint`, `Empty Text`, `Lists Title`, `Lists Class`, `Modes`, `Needs Role`; `Entry` columns, `Field`s of the insert form; `Section`s with `Records` (more lists, `Of` another), `Table`, `Button`, `Cards`, `Lines`, `Each`, `Search`, `Pickers`, `Grid`, `Form Of`, or an always-open `Card` form |
| `tree` | Entity Tree | `Title`, `Intro` (`Intro Html`: markup), `Tree` (the runtime's `trees`: nodes by dot-separated path, each a name and tags) |
| `review` | Year End Close | `Title`, `Intro`, `Intro Note`; parameter `Field`s; one `Section` per entry proposed (`Title`, `Intro`, `Hint`, `Propose`, `Propose Label`, `Proposal Title`, `Accept`, `Accept Label`), its own `Field`s under it |
| `pivot` | Stock on Hand (`/reports/new-stock-on-hand`), Sales and Margin (`/reports/sales-margin`) | `Title`, `Intro`, `Row Axis`, `Column Axis`, `Axis Chooser` (`drag` or `select`), `Highlight`, `Highlight Across`, `Empty Text`, `Clear Label`; date `Field`s `fromDate`/`toDate`; one `Entry` per measure |
| `tiles` | AR / AP, Stock, Reports (section index pages) | `Title`, `Intro`; one `Tile` (`Href`, `Title`, `Description`) per link |
| `not-implemented` | a screen not built yet (none now) | `Title`, `Description` |

In `transaction`, fields before the first column go above the line grid
and the rest below it. A `Field` has a `Name`, `Label` and `Control`:
`text` (`Placeholder`), `date`, `number`, `quantity`, `amount`, `percent`,
`textarea`, `pick` (a select of fixed `Options`), `toggle`, `checkbox` (`yes` when ticked), `choose` (choices from the named `Choices` source, an `Empty`
option, `(Default . first)`, a `Filter`, `Show All Label`) or `one-of`
(`Options` as `value=Label value=Label`). `Reset` clears it after a
successful submit; `Unless` names a checkbox that hides it when ticked; `Reacts` names a reaction run whenever it changes. A
`Column` is `text`, `number`, `money` or `storage-badge`.

A screen with `Records` also lists records below its form (Quotations and
RFQ: `(Records . quotations)`), refreshed after each submit. Each `Entry`
thing is a column (`Name`, `Label`, `Control` `text` or `status`), and each
`Command` thing a button on every record whose status its `When` names
(`Command`, `Label`, `Style`); `Empty Text` shows when there are none. A
screen's `Side` (`AR` or `AP`) is passed to its actions and records.

In `report`, the named report (in the runtime's `reports`) returns
columns of groups; each group is a table of rows, already formatted, with
a footer, and the report a status line and a note. Rows can form a tree:
a parent row opens and closes the rows under it. An `Entry`'s `Control` is
`tree` (indented, with the open/close mark and any badge), `text`, `mono`
or `amount` (right aligned, red when contra). The report reloads whenever
a parameter changes. A footer row has the class `totals-row`, and its cells `amount-<entry>`;
the status line has the class `status`. Entries with a `Table` form another table, shown for
groups whose `table` names it (Aged: summary or detail). A group can
relabel headings (`labels`), and the report can give a title and intro of
its own for its parameters (Aged Payables). `Command` things are buttons
on each row, as in listed records; a `toggle` field is a row of buttons
(`Options`), and a field's `Query` takes its first value from the page
address (`/reports/aged?type=AP`). A parameter that `Reacts` runs its
reaction when it changes (Compare Ledgers keeps Ledger B other than
Ledger A). An `Entry` with `(Control . link)` links each cell to its `Href`,
where `{name}` stands for the row's cell of that name (Journal Entries:
`/journal/{id}/{date}`). A `Print Label` adds a print button; a group's
`meta` lines show above its table (who and when, on a statement). A table whose entries all have an empty
`Label` has no heading row. In
`Options`, an underscore in a label stands for a space.

In `drill`, the parameters sit in a row of controls (`.controls`; none,
none shown); a `choose` field can `React`, be `Filter`ed and show its
choices under headings (`(Grouped . yes)`). A `Title Line` puts a title block
naming the business above the report. The named report returns sections:
each a heading line with its name and figures (and a detail and tags)
that opens to its table and the sections under it, drawn by
`frontend/src/lib/DrillSection.svelte`, a building block that knows no
one report. A section's table has its own columns (none given: an
account as a tree, its debit and its credit); an `input` column is a
number field whose change saves the row through the section's `save`.
The report can end with a total line (`grandTotal`, class `grand-total`)
or give a message in place of its sections.

In `report`, a field with `Route` takes its value from that parameter
of the page's route (`/journal/[id]/[date]`), and `(Control . hidden)`
fields are not shown. A report can give `actions`: buttons above it
running `formActions` with the screen's values, after asking its
`confirm`; an action returning `go` goes to that page.

A `transaction` screen with `Download` offers, once saved, a button
(`Download Label`) that fetches a file from the runtime's `downloads`
(given the values saved) and saves it in the browser.

In `forms`, each `Section` is a form drawn by
`frontend/src/lib/components/Form.svelte` under its `Title`: its fields
(`Control` `text`, `number`, `select` with options from its `Choices`
source, `password` or `date`; `Min`, `Max`, `Hint`, `Autocomplete`), saved
by its `Action` (`formActions`), started from its `Initial`
(`formInitials`), with a line from its `Preview` (`previews`) under it. A screen's `Status`
names a line (`statuses`: `periodStatus`) shown above its forms and
reloaded after each is saved; a `Section` with no fields is its button
(Reopen period). A `Section` with `Each` is a card per record that the
runtime's `formRecords` returns (`key`, `title`, `note`, `values`, and
the `options` of each select), its fields a form of that record; saving
passes the record's `key` with the values, and the records are reloaded
after each save. With no records it shows its `Empty Text`.
A screen's own `Field`s are its parameters, choices in a row above
the forms (`Choices`, `Empty`), passed to every form's action. Its
`State` names a state (`states`) worked out from the parameters and
reloaded as they change and after each save: a name, and lines shown
above the forms; a `Section` with `When State` is shown only in that
state (or, several separated by spaces, in any of them); a field with
`When State` is in its form only then. The state may also give a note,
and its lines carry the screen's `State Class`. A select field's `Empty`
is its first choice, nothing chosen yet; a field's `Default` its first
value (`today` for a date parameter); `Options` (`value=Label`) gives a
select's or radio's choices; `Placeholder` and `Reset` (cleared after
each save) apply to inputs. An action returning a `message` shows it
under the forms. A `Section` with `Outcome` saves through `formOutcomes`
and shows what was done (a title and lines) under it, in its `Result
Class`; it is cleared when a parameter changes. A `Section` with
`Outline` shows `outlines`: headings, each with a list, or further
headings with lists. The screen's `Tabs` (`value=Label ...`) are a tab
bar: a parameter or `Section` with `Tab` is shown only in that tab, each
tab's in a card (`form-card`). A `Section` with `Card` is in a card of
that class. A `Section` with `Table` shows a table of figures (`tables`,
given its own fields' values: number or date inputs above it, reloading
it as they change) under its `Title`, or the table's empty text.

A parameter with `(Control . hidden)` is not shown; an action returning
values that name a parameter sets it (a stock take's id), and the state
and records follow. An `Each` with `Columns` (`name=Label ...`) shows
its records (given the parameters) as a table under its `Title` and
`Intro`: each record's cells under the columns, an input per field, and
its `Action`'s button (`Submit Label`) on each row; a read-only record
shows its values, and a record's `mark` is its row's class. Every
action also receives each such table's rows (key and values) as JSON
under the section's `Name`.

A screen's `Load` (`paramLoads`) gives its parameters' first values; a
parameter with `Reacts` runs that reaction (`reactions`) as it changes,
the patch setting parameters and the text direction; one with `Choices
From` another parameter takes its choices from that one's value; one
with `When Choices` is shown only while it has choices, and `Needs Role`
limits it to those roles. A `Section` with `Needs Role` (or `Unless
Role`) is shown only to users with (or without) one of those roles; one
with `Text` is a paragraph; `Saving Label` is its button while saving;
with `Once`, its form gives way to its outcome. An action returning `go`
goes to that page. The screen's `Frame` (a class, with its `Frame
Title`) frames the page instead of the usual page title, its
`Fieldset Class` is the form's class, `Needs Session` goes to that page
when there is no session, `Business Query` (forms) names the address's
query parameter that gives the business when no one is signed in (the
online shop), `Head` (forms) names a `heads` behaviour whose title,
description, keywords, canonical address and JSON-LD the page's head
carries (with Open Graph tags), `Greet` adds the user's name to the title,
`Keep Together` keeps a phrase of the intro on one line, and `Enter
Submits` names the section that Enter anywhere saves.

A `Section` with `Lines` is a table of editable rows of its `Field`s
(class `Table Class`, `lines-table` by default), first loaded from
`lineLoads` and loaded again whenever a parameter named in its `Lines
From` changes; each row can be removed, `Add Label` adds one, and its
`Action` saves with its `Submit Label`. The state, the `Each` records
and every action also receive each `Lines` section's rows as JSON under
its `Name`. `Button Class` is a section's button class (on each row of
an `Each` table), and `Enabled State` disables its button in any other
state.

A parameter with `Query` follows that query parameter of the page's
address. A `Section` with `When Param` is shown only while that
parameter has one of the values in its `In` (separated by spaces, `-`
for none), or any value when it has no `In`; the screen's `Title Param`
picks its title from its `Titles` (`value=Label ...`) by that
parameter. A `Section` with `Pick` lists a source's choices as buttons
(class `entry`; the sections side by side in `.lists`), clicking one
setting its `Sets` parameter. A `Section` with `Heading Param` is headed
by that parameter; one with `Uses` embeds those shared components, each
given its `Entity Param` as `entityName`; one with `Load` takes its
form's values from `sectionLoads` whenever the parameters change.
Tables are given the parameters too.

A parameter with `(Control . toggle)` is a button per `Option`, the one it
holds (or, empty, the first) active; `Class` is a parameter's fieldset
class, and a select parameter can have `Options` instead of `Choices`.
A `Pick` section with `Paged` (naming a parameter holding the page)
takes its entries from `pickLists` (a page, given the parameters with
`limit` and `offset`, and how many in all; an entry can have a `note`)
with Prev, "a–b of n" and Next. A form field with `When Param` and `In`
is in its form only for those values. `No Submit` drops a form's
button (its values saved by another section: a `Lines` section's action
receives every form's values). An action returning `downloadName`,
`downloadType` and `downloadBase64` saves that file. A select's
choices show their labels. A `Table` can give a `title`, `caption`
lines and a `footer`. Fields of the same `Name` in one form share one
value. A form field may be a `checkbox` (`yes` when ticked, its `Hint`
beside it) or a `file` (its text the value). Its `Tile`s
(`Href`, `Title`, `Description`, `Roles`) are links under the forms.

A `Section` with `Tree` shows that tree (`trees`, given the context) in
a card (`tree-card`), clicking a node setting its `Sets` parameter to
the node's id. A `Lines` section with `Line Edits` has its rows
changed by the runtime's `lineEdits` as they are edited (a field
changed, Insert adding a row, Delete in an empty field or an empty
choice removing one, as do its Add and remove buttons), the state
following each change; a field with `Choices` is a choice of that
source, `(Control . amount)` a figure, and its `Class` is added to its
input's. `Line Totals` adds a footer of `lineTotals`, `Hint` a line
under the table, `Enabled State` enables its button only in those
states, `Reset` loads its rows again once saved, `No Add` drops its Add
button, and `Cancel Label` is a button that clears the parameters and
the rows. A parameter can have a `Placeholder`, with `When Param` and
`In` is shown only for those values, and with `(Default . first)` takes
its first choice; one with `Scan` (and `Scan Into`, a `Lines` section)
adds to those rows on Enter what the runtime's `lineScans` makes of
its text, then clears it. An `Each` table's `Other Action` is a second
button per row, its `Other Label`; an `Each` table with no `Action` and
no fields is a read-only list. A `Pick` section's `Class` is added to its
list's, its `Hint` is under it, its `Insert` names a parameter the
Insert key sets to `yes`, and its `Delete` an action the Delete key runs
on the one picked. A section's `Into` names forms its action's returned
values go into, instead of its own. A form field with `Choices From`
another field of its form takes its choices from that field's value;
the forms' choices load again after each save, and the parameters'
(a select's or a toggle's) with each refresh of the screen. A parameter
with `Choices From` another parameter takes its choices from that
parameter's value, loaded again when it changes and after each save
(`choicesVersion`), so a till just added is offered at once. A form field with `Sets`
sets that parameter to its value as it changes. A toggle parameter with `Choices` has a
button per choice, of its `Button Class`.

A `Section` with `Menu` lists the runtime's `menus`: the live menu
(`getMenuTree`), each section's links those the user's roles may open,
as the sidebar shows them; the web draws each section as a heading over
its links. The Menu screen, `/menu`, is one: every screen of the
business on one page, by section, and a tile to the session page.

A `Section` with `Org Chart` draws the runtime's `orgCharts` (given
the parameters) with `OrgChartNode`: boxes of the values of a hierarchy
(labelled with its `Group Param`'s value), locations and
employees, each in its containing box, and a dashed line from an
employee to their manager. Clicking a box sets its `Sets` parameter to
the box's label and the parameter named after it with `Kind` to the
box's kind (`division`, `location`, `employee`); Delete
on the chart runs its `Delete Action` on the one picked; its `Hint` is
under it. What is done with the box picked is the screen's other
sections (shown by `When Param` on the kind).

A `Section` with `Group Tree` shows the runtime's `groupTrees` (given
the parameters): groups (the values of a hierarchy) nested as they
are, the members in each, and the members in no group under its
`Loose Title`, in a toolbar under its `Group Param`'s value (or its
`Title`). Clicking one sets its `Sets` parameter, and the parameters
named after it with `Kind` (`member` or `group`) and `Group` (a
member's group). Insert adds a member in the group picked, a loose
member beside a loose one picked, or else a top group while the `Group
Param` has a value; "+ <`Sub Label`>" nests a group in the one picked
and "+ <`Loose Label`>" adds a loose member: each is typed in place
(`Member Placeholder`, `Group Placeholder`) and saved on Enter by its
`Member Action` (given `name` and `group`) or `Group Action` (`name`,
`parent`); Escape drops it. Delete runs its `Delete Action` on the one
picked. Its `Hint` is under it. A member can have members of its own
(sub-members, under it), Insert adding one under the member picked
with a `Sub Action` (`name`, `member`; `Sub Member Placeholder`); a
nested group's placeholder is its `Sub Placeholder`. A member's add has
a second input with `Member Extra Placeholder` (its value is `extra`).
A placeholder's `{name}` is that parameter's value. The runtime can give
the tree its `legend`, its loose members' title, and `top` sub-members
under a `topTitle`; `Loose First` puts the loose members before the
groups, and its groups and members are of its `Group Class` and `Member
Class`. A form field can be `(Control . weekly)` (the shared
`WeeklyHoursGrid`, its lines as JSON, its `Options` naming its `from`
and `to` columns) or `(Control . hidden)`, and an `Id` is its control's id.
A `Pick` section's `Button Class` is its buttons' class and its `Add
Label` a button setting its parameter to `+`; a section with `Not In`
is shown while its `When Param` has a value but none of those. A
`Heading Param` heading can have a `Heading Tag` and a `Heading
Prefix`. An `Outcome` section's outcome can `set` parameters, and with `Kept` it
stays when they change; outcomes also receive the `Each` tables' rows.
An `Each` table's field can be a `checkbox` (`yes` when ticked). A
`Section` with `Confirm` asks that question before its
action runs. The screen's `Delete Submits` names the section that the Delete key, pressed
anywhere in the form but in a field, runs, only in the states of its
`Delete When State`; the form takes the focus when clicked so that the
key reaches it.

In `list`, records are selectable lists
(`$lib/components/SelectableListEditor`), a line per record with its
`Entry` columns (`(Control . amount)`: a figure, right-aligned;
`(Control . hint)`: a note), each record identified by its `Key`. The
screen's own `Records` (`records`) is a list on its own, under its `List
Title`. A `Section` with `Records` is one of the lists drawn side by
side, under the screen's `Lists Title`, with its `Lists Class` on them;
one with `Of` naming another lists the records of the row selected
there (`records` is given that row), titled with the selected row's
`Show`. Insert opens a form of the list's `Field`s (`Choices`: a source;
`Step` for a number; `Options` as `value=Label`) saved by its `Insert`
(`formActions`; a detail list's parent key as `parent`): a `Form`, or
with `Inline` plain controls that save on Enter and close on Escape.
Delete runs its `Delete` (`commands`) on the selected record, after
asking when it has `Confirm`.

A grid's `Card` is its card's class (`grid-card` by default) and its
`Toggle` is optional. A `Section` with `Edit Of` naming a grid is a
form of the row selected there, under its `Title`: its values from the
runtime's `rowLoads` (`Load`, given the row's key) each time the
selection changes, a `note` among them shown under it, the shared
components it `Uses` (each given its `Entity Field`'s value as
`entityName`), saved by its `Action` with the key, its `Hint` under
it. The screen's `(Layout . side)` puts its grids on the left and its other
forms beside them.

A `Section` with `Table` is a table of figures under its `Title`, from
the runtime's `tables` (columns, and rows of cells with any cell's
class), shown when it has rows. A `Section` with `Button` opens a small
form of its `Field`s (class: its `Class`) with its `Submit Label` and
`Cancel Label` buttons; Enter saves and Escape closes. Its `Action`
(`formActions`, given the key selected in its `When Selected` list as
`selected`) may return a `message`, shown under it, or a key to
`select` in its `Selects` list. It is offered while its `When Choices`
field has choices, or while its `When Selected` list has a selection
whose `Selected Has` is set. A `Section` with `Cards` shows groups of
items (`cards`) under its `Title` and `Hint`, or its `Empty Text`; one
with `Lines` is growable rows of its `Field`s (`Add Label` adds one),
saved together by its `Action` (`lineActions`) with its `Submit Label`.
A choice field with `(Default . first)` starts on its first choice (of
those its `Filter` leaves), any other `Default` on that value; a field
with a `Label` is in a fieldset under it.

A list `Section` with `Search` has a search box (that placeholder)
filtering it by its `Search On` field, with how many it finds, showing
at most its `Limit`; a `Section` with `Search` alone is that box
counting its `Counts` list. A `Section` with `Each` is a form per
record (`formRecords`), each saved on its own by its `Action` with the
record's `key` (and the selected key of its `Of` list as `parent`): with
`Of`, the selected row's records under its `Show`, or the `Empty Text`
until one is selected; otherwise records from the pickers' values and
the search, reloaded as they change, a line each with `Rows`. A
`Section` with an `Action` and a `Card` but no `Button` is a form always
open under its `Title`. `Card` puts a section in a card of that class
(`Card Title` above it). The screen's `Modes` (`value=Label ...`) are
buttons choosing what is shown: a `Section` with `Mode` is shown only
in that mode, and one with `Pickers` holds that mode's choices.

A `Section` with `Grid` is a table from the runtime's `grids`: text
columns, a checkbox per check column, and each row's buttons, under its
`Title` and `Intro`, with its own `Field`s as its parameters above it
(the grid is reloaded as they change). Ticking a box runs its `Toggle`
(`gridToggles`); a row's button runs a `rowActions` entry, first asking
for a value when the button says so (Reset password), and a text it
returns is shown as done. With `Insert`, the Insert key opens the
`Section` whose `Form Of` names the grid: a `Form` of its fields in a
card under its `Title`, saved by its `Action` (a multiselect's values
comma-separated). Its `Delete` (`rowActions`) runs on the selected row
when that row allows it. The keys work anywhere in the grid's card; its
`Hint` line is the toolbar to focus. A screen with `Needs Role` shows
only its `Needs Role Text` to a user without that role.
Everything is reloaded after each change.

In `review`, the screen's `Field`s are parameters in a card at the top
(`Control` `select`, `date`, `text` or `textarea`, several lines; `Label`, `Hint`, `Placeholder`,
`Default`). Each `Section` is a card with its own fields and a button
(`Propose Label`) that asks `proposals` for an entry (its `Propose`),
shown under its `Proposal Title` account by account (debit, credit),
with the proposal's figures and listings, to Reject or accept (`Accept
Label`): `accepts` (its `Accept`) posts it and returns what was done, a
title, lines, listings and a note. An error is shown in the section
(class `error`). Changing any value drops what was proposed or done; the
choices are reloaded after each proposal and acceptance. A `select`'s
choices come from its `Choices` source after its `Empty` choice; one
with no `Empty` always holds one of its choices. A field with `Reacts`
runs that reaction when changed; one with `When Empty` naming another
field is shown only while that one is empty (the new ledger's name,
while no existing ledger is chosen).

### The general report cube, and the `pivot` template

Every financial event is a journal posting to an account, and every
account resolves to an Item, a Location, a Category and the business's own
hierarchies. So a report on sales, cost of goods sold or stock is a set of
measures broken down by two axes, and the backend answers all of them with
one call, `getCube`.
A measure is configuration, sent as text (`name=source`, up to twelve, in
`measure1`..`measure12`) and read by `measure-of`:

| Source | Totals |
|---|---|
| `postings:-Sales Revenue` | journal postings to every account under the named roots, sign flipped (`+` keeps it); several roots with `\|`. A root starting `#` is passed over: each item's own cost of goods sold account sits under Cost of Goods Sold, so that root reaches it |
| `onHand` | stock on hand now, per item and location |
| `stockValue` | what that stock cost, as the books hold it (its first-in, first-out layers) |
| `onHandAt:cost`, `onHandAt:retail` | on-hand quantity at the preferred source's unit cost, or the retail price |

Postings fall in the period `fromDate`..`toDate` (with only `toDate`, a
balance as at that date); stock is as it is now. A measure with a
`Formula` instead is arithmetic on the others (`sales - cogs`,
`margin / sales * 100`), worked out from summed totals, so a percentage is
right in a total too; dividing by nothing shows a dash.

The `pivot` template puts this on screen through two traits, written once
as components:

- **Axes** (`AxisChooser.svelte`): drag fields from the tray into Rows and
  Columns (or click them; `("Axis Chooser" . select)` gives two lists instead);
  an empty zone is Consolidated; &#x21C4; swaps rows and columns; either axis
  narrows to one value. Fields of the same side never cross (Item with
  Category or an item hierarchy such as Size; Location with a location
  hierarchy such as Division): the one dropped bounces back. Which side a
  hierarchy is on comes from `getAxisValues`'s `group` column; a hierarchy
  with no values in the ledger is not offered.
- **Pivot** (`PivotGrid.svelte`): each cell shows the measures, with row,
  column and grand totals and the `(Summary . yes)` measures' totals above.
  The `Highlight` measure shades each row (or column) from its worst, red,
  to its best, green: an item's under-performing and excellent locations,
  or the reverse after a swap. Clicking a measure's heading shades by it.

A pivot's own `Field`s (a period's dates, the `Currency`) are its
parameters above the grid; a field with `Choices` (`(Control . choose)`) has
them loaded when the page opens, `(Default . first)` starting on the first.

The core's frontend API test (`backend/test/core-api.test.ts`) asks it
for sales by item, and the standalone test
`profit-and-loss-by-division-and-category` drives the pivot screens.

Stock measures count only the business's own locations. Cost of goods
sold is posted per item and location when a POS sale is made, at what the
units cost first in, first out (below), so margin shows per location.

`getCube` tells sales from cost of goods sold by where the account sits
(under Sales Revenue or Cost of Goods Sold), not by its name.

### First in, first out

`stockValue` and the cost of goods sold in these cubes are first in,
first out: the core reads an item's stock at a location back from the
journal as the layers it arrived in (`stock-layers`),
oldest first, each at its cost, a transferred-in batch arriving as the
layers it left with; stock leaving takes the oldest layers first.

### The Paged trait

A list longer than the user's page size (their `Page Size`, 20 by
default) shows one page at a time with the page buttons every paged list
shares (`frontend/src/lib/PageButtons.svelte`: first, previous, "Page n of
m", next, last). It applies to every report group and every listed-records
table; a screen that should show everything at once says `(Paged . no)`
(Trial Balance, Balance Sheet). Generated screens page rows they have
already loaded (`pageRows`, `pageCount` and `movePage` in
`frontend/src/lib/pagination.ts`); a report that pages on the server says
`(Paged . server)` (Journal Entries): it is asked for one page (`limit`,
`offset`) and returns its `total`.

### Variants

A screen that differs from another only in a few places says so:
`Variant Of` → the other screen, then only what differs. Its own values
override the base screen's (an empty value removes one); its things are
merged with the base's by `Name`: the same `Name` overrides that thing's
values, `(Remove . yes)` removes it, and a new `Name` is added at the end, or
straight after the thing named by its `After`. `app-view` resolves this,
and the templates see only the resolved screen. Cash Purchase and Cash
Sale are variants of AP Purchase and AR Sale: `(Party . Cash)`, the line tax
column, the payment method, and no reference, party or tax rate fields.
Sales Order is a variant of Purchase Order (a customer instead of the
provider, placed `(After . reference)`). RFQ is a variant of Quotations: `(Side . AP)`, providers instead of
customers, its own title, intro and labels.

### Printing one screen

`make print-screen SCREENS="/arap/cash-purchase /arap/ap-purchase"`
(`backend/scripts/print-screen.ts`) prints each screen's form as it is
written in the file, variants unresolved: `("/arap/cash-purchase"
:Screen (Party . Cash) … ("Variant Of" > /Root/Application/Screens/"/arap/ap-purchase")
… (- :Field …))`.

### Behaviour by name (`Behaviours`, made into `frontend/src/lib/screen-runtime.ts`)

What a screen does is named in its configuration and written once, under
`Application/Behaviours`: one `Behaviours` thing per table below, its
`Type` the TypeScript type of each entry, and under it one `Behaviour`
per entry, its `Code` the entry's TypeScript function (with its `Doc`).
`make generate` (`generator/src/app-behaviour.lfe`) writes them as the
exported tables of `frontend/src/lib/screen-runtime.ts`, build output
ignored by git. What the entries share (the types, the helpers they call,
the shapes they return) is `frontend/src/lib/screen-library.ts`, which
the module re-exports; the generator imports each name the entries use
from the library, or from where the library imports it. The tables:

- `sources`: a choose field's choices, given the business and ledger
  (`locations`, `items`, `providers`, `customers`, `postableAccounts`,
  `axes`, `ledgers`, `stockGroupings`, `numberFormats`, `dateFormats`,
  `reportingPeriods`, `equityAccounts`, `bankAccountCandidates`,
  `bankScopes`, `hierarchyPrototypes`, `languages`, `roles`, `businesses`,
  `employees`, `expenseAccounts`, `expenseHeads`, `assetHeads`, `ledgersOf`,
  `profitCentersOf`, `restockDestinations`, `posLocations`,
  `locationUses`, `locationRuleNames`, `valuesOfHierarchy`, `manufacturers`,
  `postedInvoices`);
  a choice can name its `group`;
- `filters`: narrowing one field's choices by the others (`againstInner`, `againstOuter`, `otherThanLedgerA`, `otherThanReference`);
- `reactions`: run when a field changes, returning a patch of values,
  narrowed choices and an information line (`onHand`,
  `fromLocationChanged`, `itemSources`, `providerPrice`, `orderStatus`,
  `outerAxisChanged`, `innerAxisChanged`, `ledgerAChanged`, `periodChosen`,
  `displayLanguage`, `businessChosen`, `warehouseChosen`, `outletChosen`,
  `invoiceTypeChosen`, `invoiceSourceChosen`);
- `totals`: `lineTax`, `taxRate`, `valueTaxRate`, `quantityTimesPrice`, `salePriceTaxRate`;
- `actions`: the backend calls a submit makes (`purchase` and `sale`, on
  account or, when the party is `Cash`, paid at once; `transfer`,
  `purchaseOrder`, `salesOrder`, `orderReceipt`, `orderDispatch`, `quotation`),
  and `downloads` what a saved one offers (`dispatchInvoice`);
- `reports`: `trialBalance`, `balanceSheet`, `belowReorder`, `storageSpace`, `aged`, `reminders`, `statement`, `sales`, `cashFlow`, `businessConfiguration`, `stockOutRisk`, `journalEntries`, `journalEntry`, `compareLedgers`, `grossProfit`, `cashFlowStatement`, and for `drill` `profitAndLossByAxis`, `stockMovement`, `inventoryListing` (a row can carry a class, `mark`, and cells classes, `marks`);
- `formInitials`, `formActions`, `previews`: a `forms` screen's forms
  (`pageSize`, `formats`, `closeThrough`; `savePageSize`, `saveFormats`,
  `changePassword`, `closePeriod`, `reopenPeriod`, `saveVocabulary`,
  `registerBankAccount`, `createHierarchy`, `createHierarchyValue`,
  `saveHierarchyPrototype`, `createHierarchyFromPrototype`,
  `addVocabularyWord`, `addLanguage`, `setTranslation`, `createUser`,
  `clockIn`, `clockOut`, `writeOff`, `receiveLot`, `startStockTake`,
  `recordCount`, `finishStockTake`, `leaveStockTake`, `logIn`, `chooseSession`,
  `openNewBusiness`, `saveDefaultLanguage`, `generatePickingList`, `tickPicked`,
  `dispatchRestock`, `reverseJournal`, `saveContact`, `showAllContacts`, `openNewInvoice`, `openCreditNote`,
  `openImport`, `closeInvoiceForm`, `createInvoice`, `postInvoice`,
  `allocatePayment`, `exportEInvoice`;
  `formats`),
  `formRecords` (`vocabularyConcepts`, `wordTranslations`,
  `wordsToTranslate`, `stockTakeLines`, `stockTakeVariances`,
  `restockPicking`), `lineLoads` (`restockSuggestions`, `blankInvoiceLine`), `trees`
  (`entityTree`), and
  `statuses` (`periodStatus`), `states` (`projectClock`, `employeePay`, `stockTake`,
  `businessesExist`, `restock`, `contactKind`, `invoiceState`), `pickLists` (`invoices`), `sectionLoads`
  (`contactDetails`), `paramLoads` (`loginLanguage`, `sessionChoice`,
  `defaultLanguage`),
  `formOutcomes` (`payWages`, `registerCustomer`, `importEInvoice`) and `outlines` (`orgChart`);
- `proposals`, `accepts`: a `review` screen's entries proposed and
  posted (`closeBooks`, `rollover`);
- `grids`, `gridToggles`, `rowActions`: a list screen's grids (`users`,
  `businessRoles`), their ticks (`userRole`, `businessRole`) and their
  rows' buttons (`reactivateUser`, `deactivateUser`, `resetPassword`);
- `tables`, `cards`, `lineActions`: a screen's tables of figures
  (`cashPosition`, `expiringStock`, `counterpartyHistory`, `invoiceLines`), groups of items (`productShapes`), and growable rows
  saved together (`defineProductShape`);
- `records`: what a screen lists (`quotations`, `bankAccounts`,
  `hierarchies`, `hierarchyValues`, `vocabularyWords`, `languages`), and `commands`: what its
  record buttons do (`markSent`, `accept`, `reject`, `sendReminder`, `resetReminder`,
  `unregisterBankAccount`, `deleteHierarchy`, `deleteHierarchyValue`,
  `deleteVocabularyWord`, `removeLanguage`). A validation
  failure throws `Invalid`, whose message is shown.

### Styling

Styling is configuration too: one `Rule` entity per CSS rule under
`Application/Styles`, its `Selector` and one relation per property. The
generator writes them to `frontend/src/lib/generated.css`, every selector
scoped under `.generated` (the class every generated page carries), so no
hand-written page is affected; a selector starting `&` is the page's own
element (`&.app-frame` is `.generated.app-frame`, the framed login and
session pages, whose form is a small box in the middle). Templates emit
class names only.

Widths come from the first rules, not from each screen: a button (`.btn`)
is as wide as its label, never stretched across its form or column; a
form's field (`.generic-form > fieldset`, and the fields of `.fields-row`,
`.review-card` and `.grid-card`) is at most 26rem wide, its hint wrapping
inside it; a row's growing field (`fieldset.grow`, a description) at most
30rem. A field holding a textarea (a pasted statement) keeps the width.
A section's box (`fieldset.section-box`) has its title in the legend on
its edge, and an action button (`.btn.action`, a form's own) is centred.

### Checking the generated screens

The step runner's browser path drives the generated pages the
tutorials and standalone tests use (Cash Purchase, Cash Sale, Purchase
Order, Stock Transfer, the reports); `every-page-opens` opens every
page, and `svelte-check` (`make check-frontend`) checks them all.

## One description, two front ends

Every screen is described once, in `application/application.entities`,
and its web page is generated from that description by `app-svelte`.
The terminal UI (`tui/`) has no screens of its own: it is the same
generated pages, and the same layout, compiled for svelterm and drawn
in a terminal (`docs/tui-design.md`). A field added to a screen's
description is on the web page and in the TUI, because they are one
page; nothing in either front end repeats what the description says,
and the behaviour (choice sources, filters, reactions, totals, actions,
reports) is the one `frontend/src/lib/screen-runtime.ts` both run.

### Hand-written screens: debt

Screens written by hand predate this rule. Each is to be described in
the entities and its hand-written page deleted; until then it is listed
here, and `make check-screens-described`
(`scripts/check-screens-described.ts`, part of `make check-manual`) fails
on a hand-written screen not listed here, on a listed screen that no
longer exists (so the list only shrinks), on a route that is both
generated and hand-written, and on a menu link (a `Menu Link` of the
application's `Menu`) marked `Not Implemented` whose screen is built, or not marked whose
screen's template is `not-implemented`.

Hand-written web pages (`frontend/src/routes`, by route): none.

<!-- hand-written-web -->
<!-- /hand-written-web -->

The terminal UI has no screens to write by hand: it draws the web's.

## The Lisp form (`backend/entities/entities-text.ts`)

`dumpEntitiesText(store)` writes a store's entities as Lisp (with an
entity, only that one and what is under it), and
`loadEntitiesText(store, text)` reads them into an empty store. Writing
what was read gives back the same text. The generator reads the same form
(`app-entities`).

```lisp
(Root
  (Active)
  (Application
    ("Business Types"
      ("Sole Trader" :"Business Type"
        (Asset :Account
          ("Cash and Bank" :Account)
          (Inventory :Account (Header > /Root/Active)))))
    (Screens
      ("/stock/po" :Screen
        (Action . purchaseOrder)
        (Template . transaction)
        (Title . "Purchase Order")
        (- :Field (Control . date) (Label . Date) (Name . transdate))))))
```

- The file is one form, `(Root …)`; each entity is a list,
  `(NAME :KIND (> PATH) (KEY . VALUE) (KEY > PATH) CHILD …)`, with
  everything after the name optional.
- `NAME` is the entity's name, or `-` for an ordered child (the loader
  gives it the next order key, `a0`, `a1`, …).
- `:KIND` is its `Kind` relation, to `/Root/Application/Kinds/KIND`.
- `(> PATH)` is what the entity itself points at.
- `(KEY . VALUE)` is a relation to a value of its own (a child named
  `VALUE` that the relation points at).
- `(KEY > PATH)` is a relation to another entity, by absolute path
  (`/Root/Application/Calls/save`).
- Any other list is a child entity, written the same way, each on its own
  line, two spaces further in.
- An entity's relations stay on its own line while it is at most 100
  characters wide; otherwise each goes on its own line under it.
- An entity's things are ordered, and written as `-`, when it or its kind
  has `(Ordered > /Root/Active)`.
- Names, keys, values and path segments are bare symbols when they start
  with a letter or `_` and are made only of letters, digits and
  `_ . + $ @ -`, and are otherwise JSON strings, with every character
  outside printable ASCII escaped (`\u00d7`); so LFE's own reader reads
  the file too.
- A string that holds line breaks (a `Code` or `Doc` of TypeScript) is
  written over lines: each later line is indented to the column just
  after its opening quote, and that indentation is not part of the
  string (an empty line is written empty).
- A value may be code: `(KEY . (lambda ARGS BODY …))`, an LFE lambda, or
  `(KEY . (posting FIELDS CLAUSE …))`, a posting rule, kept as its text exactly as written (a string, a comment or a `#\(`
  inside it does not end it), its later lines written under its first.
  The calls, functions and posting rules of the backend are such values
  (*The Core Middleware*, "The backend").
- A `;` starts a comment that runs to the end of its line; the writer
  writes none, so `make format-application-config` drops them.
- Only the current version of each entity is written; hidden entities
  (`(Hidden > /Root/Active)`) are left out.

## Unit tests (`backend/test/application-config.test.ts`)

- "the Lisp form of the entities loads and writes back unchanged"
- "values, references, kinds, ordered children and escapes survive the Lisp form"
- "every call the step runner makes is configured with its parameters in screen order"
