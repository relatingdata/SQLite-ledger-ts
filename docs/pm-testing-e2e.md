# Testing: The Test-Runner, the Tutorial Fixture, and Full-Volume Simulation

This chapter covers everything above the unit-test level: the step
runner, the tutorials built on it, the simulations, and the standalone
tests.

## The Step Runner

The step runner (`backend/scripts/step-runner.ts`) is the one tool for
both end-to-end testing and loading data: no other Playwright script or
seeding script exists.

### The underlying idea

An ordered sequence of steps, held in one plain, human-readable CSV
file, extending the established `shared-fixtures/*.csv` convention.
Each step can run three ways: a direct backend function call
(`--path api`, fast, no browser), a driven Playwright browser action
(`--path ui`, proving the web UI works, producing screenshots), or a
driven terminal action (`--path text`, the same pages in the terminal
UI in `tui/`, through `@microsoft/tui-test`; see "`--path text` —
driving the terminal UI"). The step is the same on every path.

**The core separation (Page Object Model + data-driven tests)**: how
to drive a screen is defined once, per screen, in a registry — never
repeated inline in the data that merely uses that screen. The data
file itself contains zero commands, zero selectors, zero field names.

### The data file — pure, positional data

One row per step. The screen/action name first, then its values in
plain, positional order:

```csv
"Login","admin","changeme123","English"
"Create Business","Wine Tutorial Business","2026-27","Sole Trader"
"Create Location","Main Street Cellar","Adelaide","Retail"
```

No header row, no selector, no JSON, ever — the step screens (below)
say what position 1, 2, 3... mean for a given screen name. A line
starting with `#` is a free-text comment attached to the next data
row, shown before that step runs, in `--pretty` or any actual run.

A row may end with notes, cells that start with `@`, after its values:

- **`@api`**: the row runs through the API whatever `--path` says
  (setup a screen has no form for, or that a test does not mean to
  drive).
- **`@ui-only`**: the row runs only on the `ui` and `text` paths, the
  pages (a check the API path has already made another way).
- **`@check:name`**: after the row, the check of that name instead of
  its screen's own; `@check:none` for no check.
- **`@picture:path`**: a picture of the page after the row. A path
  with a `/` in it is relative to `docs/` (`manual-images/m_login`, a
  picture for the manuals); a bare name goes to `--screenshot-dir`.
- **`@skip`**: the row is not run, on any path.

Only those forms are notes; a value that merely starts with `@` stays a
value.

```csv
"Create Customer","${business}","Mrs Smith","@api"
"Book Time To Job","${business}","Kitchen Refit","TC-1","Pat Plumber","7.5","@picture:manual-images/jobs"
"Check Trial Balance Balanced","${business}","@check:trial_balance_balanced_each_currency"
```

Three directives are not steps; they shape the steps around them:

- **`"Include","common/x.csv"`** puts every step of that file here, the path relative to the including file.
  A file that includes itself, directly or through another, is an
  error.
- **`"Set","name","value"`** sets a variable for every row after it,
  included files too.
- **`"Default","name","value"`** sets it only when it is not set yet,
  so a shared file names its own defaults and the including file
  overrides them.

`${name}` in any value, and in any note, is the variable's
value; a variable never set is an error naming the file and line.
`${today}` is always set: the date of the run (`YYYY-MM-DD`, UTC), so a
fixture can name the day its postings are made (a bank statement's
lines, say). Steps are numbered 1 to n in
the order they run, includes expanded.

```csv
"Set","business","Supplier Co"
"Include","../common/business.csv"
"Create Sales Invoice","${business}","${customer}","INV-100","12500","manual"
```

### The step screens — `shared-fixtures/steps.entities`

What a step's screen name means is declared once, in Lisp, in the same
form as the application's entities (*Application Configuration*):
`shared-fixtures/steps.entities`, one `Step` under `Application/Steps`
per screen name, with its fields (kind `Field`) in order. A data file
beside its own `steps.entities` uses that one. `make
format-application-config` rewrites it in canonical form too.

```lisp
("Create Business" :Step (Path . "/setup/new-business") (Call . createBusiness)
                         (Submits . "button:has-text('Create Business')") (Check . business_exists)
  (a0 :Field (Name . businessName) (Field . businessName))
  (a1 :Field (Name . financialYearLabel) (Field . financialYear))
  (a2 :Field (Name . businessType)
             (Selector . "fieldset:has(> legend:text-is('Business type')) select") (Type . select))
  ...)
```

- The **name** matches a data file's first column.
- **`Path`**: where this screen lives (none if a prior step already
  navigated there).
- **`Opens`**: an optional click needed before fields become visible.
  `{{field}}` in it is that field's value, so one screen serves every
  name (`Set Bom Component` opens the assembly it names).
- **`Call`**: the backend call this screen's submit corresponds to
  (none for a screen only the pages have).
- **`Submits`**: the button that finalizes the screen. After it, in the
  browser and in the terminal, a screen showing an error (any `.error`
  with text) fails the step with what it said, so a screen that refused
  never passes as if it had done the work.
- **`Check`**: the check every step of this screen makes after it runs
  (`CORE_API_VERIFY`, through the API), unless its row names another
  (`@check:`). Every check a step makes is its screen's own unless the
  row says otherwise; there is no list of checks apart from the steps.
- **Fields**, in the data row's order: `Name` (what the call's argument
  is called), where it goes on the page and `Type` (`text` when none:
  `select`, `check` and the others below). Where it goes is the field of
  the generated screen at `Path` it fills (`Field`, that field's `Name`
  in the screen's entities), whose selector is the one the generator
  draws for it (an input, or a textarea, by its placeholder; else the
  select or input of the fieldset its label heads:
  `screenFieldSelector`); or, for a page that is not generated or a
  place no field names, a Playwright selector of its own (`Selector`);
  or neither, for a value the page already knows.
- **`Mode`**:
  - none (`data`): a form the browser fills and submits, or the
    `Call` the API path makes.
  - `session`: Login, Select Business, Switch Session; browser only,
    nothing to create through the API.
  - `api`: setup no screen has a form for (a translation, a location's
    capacity, an item's known supplier) or a check of stored data. It
    makes its `Call` on every path, the browser's too.
  - `ui`: a gesture or check made on the page ("Browser-only steps",
    below). It runs on the `ui` and `text` paths (the same pages) and
    is skipped, and said to be, on the `api` path.

  The lint check's warning about a screen that submits but makes no
  call only applies to `data` screens, and it flags a `ui` screen with no browser action.

### The CLI

```
step-runner <data.csv> [--screens steps.entities] [options]

  --lint                      check the data file's integrity, run nothing
  --pretty                    print every step, formatted, run nothing
  --path api|ui|text          which path executes each step (default: api)
  --steps N                   how many steps to show/run at once (default: 1)
  --only N                    run/show only the Nth step (1-indexed)
  --skip N                    skip the first N steps, then proceed
  --until N                   run/show no step after the Nth
  --non-interactive           run without prompts
  --delay MS                  pause between UI-path steps (default: 5000)
  --ui                        open Playwright's own Inspector (--path ui only)
  --fallback-to-api           when a --path ui step fails, retry it via the API call
                               in the same database; the fallback's own outcome is
                               reported as a distinct line, never folded into the UI result
  --screenshot-dir DIR        where screenshots are saved (default: '../docs/manual-images-tutorial',
                               relative to the Makefile's `cd backend &&` cwd — i.e. the repo-root
                               docs/manual-images-tutorial/ that the User Manual itself references)
  --verify NAME               (single-step mode) the check to run after this step
  --screenshot NAME           (single-step mode) the screenshot name for this step
  --verify-via-recording      (ui, text) record from the Login step on, then replay the
                               recording on a new database and compare every business's
                               accounts; a difference fails the run (run-step-tests.ts
                               ui and text always pass it)
  --timing-file FILE          write one CSV row per step (index, screen, path, ms, ok, error)
                               so a slow step can be found from a file, not by eye in scrolling
                               console output
  --list-screenshots          print "data file<TAB>picture" for every picture the .csv
                               arguments' rows take (@picture), run nothing
```

When a step fails on the `ui` path, the runner saves what the browser
showed: `<n>.png` and `<n>.txt` (the address and the page's text) in
`/tmp/step-runner-failures/<file>/`, `<file>` being the data file the
step came from and `<n>` its number (`STEP_RUNNER_FAILURE_DIR` moves
it). A dialog the page opens (a confirm before a delete) is accepted.


### The step runner's own functions

`backend/scripts/step-runner.ts` exports the pieces its tests check:

- `parseCsvLine(line)` splits one CSV line: plain fields, quoted fields
  holding commas, and doubled quotes inside a quoted field.
- `loadScreens(file)` (`step-screens.ts`) reads `steps.entities` into
  one entry per screen, its fields in order, its check.
- `loadSteps(dataPath)` reads a positional data file (no header row),
  each row's notes apart from its values, and expands its directives
  (`Include`, `Set`, `Default`, `${name}`).
- `withChecks(steps, screens)` gives each step its screen's check
  unless its row names another, or none.
- `lintSteps(steps, screens)` lists every problem it finds: a screen
  name with no registry entry, a value count that differs from the
  registry, a `Call` that is no call the backend serves, a verify that is no check of `CORE_API_VERIFY`, and a
  data-submitting screen with no `Call` at all (it would do
  nothing). A correct fixture has none.
- `runStepViaFrontendApi(step, screens, api)` (`core-api-client.ts`)
  runs one step through the core's frontend API and reports failure when
  its verify does not hold.

Tests (*Testing: Unit*, "Running the tests"):
- "parseCsvLine: plain fields" (`backend/scripts/step-runner.test.ts`)
- "parseCsvLine: quoted fields with embedded commas" (`backend/scripts/step-runner.test.ts`)
- "parseCsvLine: doubled quotes inside a quoted field" (`backend/scripts/step-runner.test.ts`)
- "loadScreens: reads each step screen with its fields in order and its check" (`backend/scripts/step-runner.test.ts`)
- "screenFieldSelector: a step field that names its screen's field takes the selector the generator draws" (`backend/scripts/step-runner.test.ts`)
- "loadSteps: reads a purely positional data file with no header row" (`backend/scripts/step-runner.test.ts`)
- "loadSteps: a row's trailing @ cells are its notes, not values" (`backend/scripts/step-runner.test.ts`)
- "withChecks: a step makes its screen's check unless its row names another, or none" (`backend/scripts/step-runner.test.ts`)
- "loadSteps: Include, Set and Default expand in order, ${name} in values and notes" (`backend/scripts/step-runner.test.ts`)
- "loadSteps: an unset ${name} and a file that includes itself are errors" (`backend/scripts/step-runner.test.ts`)
- "lintSteps: flags a screen_name with no real registry entry" (`backend/scripts/step-runner.test.ts`)
- "lintSteps: flags a real value-count mismatch against the registry" (`backend/scripts/step-runner.test.ts`)
- "lintSteps: flags an api_function that is no call of the core" (`backend/scripts/step-runner.test.ts`)
- "lintSteps: a genuinely correct fixture reports zero real problems" (`backend/scripts/step-runner.test.ts`)
- "lintSteps: flags a real, data-submitting screen with no real api_function as a real, silent no-op waiting to happen" (`backend/scripts/step-runner.test.ts`)
- "runStepViaFrontendApi: a createBusiness step, run through the core, creates the business" (`backend/scripts/step-runner.test.ts`)
- "runStepViaFrontendApi: a deliberately wrong verify reports failure, not a false pass" (`backend/scripts/step-runner.test.ts`)

### Field types and action sequences

A field's `Type` (in `steps.entities`) tells `runStepViaUi` *how* to apply a
value to its `Selector`, the same generic "tell the runner how
to apply this value" contract for every type below — never a
per-screen special case:

| `field_type` | Meaning |
|---|---|
| `text` (default) | `fill(value)` |
| `select` | `selectOption({ label: value })` — matches the visible option text |
| `select_value` | `selectOption({ value })` — matches the option's `value` attribute, for screens whose visible label is more decorated than the data file's plain name (e.g. "Main Street Cellar (Springfield)") |
| `check` | checks or unchecks a checkbox, from `value === 'true'` |
| `radio` | checks the radio button among `field_selector`'s whose `value` attribute is the value (e.g. `goods`) |
| `check_by_text` | for a generic multiselect-by-checkbox widget with no stable per-option selector: checks each comma-separated name within the container by its own visible `<label>` text |
| `money` | converts a minor-units value (matching the API exactly, e.g. `350`) to the UI's whole-currency decimal display (`"3.50"`) before filling |
| `rate` | an exchange rate kept to four decimal places as an integer (matching the API, e.g. `13600`), filled as the UI's decimal (`"1.3600"`) |
| `signed_money` | for a debit/credit grid: `field_selector` carries both locators as `"<debit>|<credit>"`; a positive value fills the debit input, negative fills credit, zero is skipped |
| `search_and_select` | fills a search input, then clicks the one visible list item whose text is an exact (anchored-regex) match — not Playwright's own substring `hasText`, which was found to silently select the wrong row (e.g. "Account" matching "Bank Account") |
| `text_enter` | fills the field, then presses Enter — for a field that only commits on Enter, not on a separate submit click |

Before the form is submitted, each field filled as `text`, `money` or
`rate` is read back (`inputValue`) and filled again if it no longer
holds its value, up to three times: a form drawn again after it was
typed into (a panel opened anew when the page caught up, as the entity
editor's new-entity panel can be in the terminal) has lost what was
typed, which a person would see and type again. Without it, a second
Create Customer in a row in the terminal submitted an empty name and
made nothing.

`field_selector` and `submit_selector` can reference a sibling
field's own value by name, `{{<field name>}}` (`{{language}}`, say), resolved from the
step's own already-built args before being handed to Playwright — for
a screen whose selector genuinely depends on another field's value
(e.g. `/setup/translations`: which per-language Save button to use
depends on that row's own `language` value).

`open_selector` and `submit_selector` are each a `;;`-separated
sequence of actions, run in order: a plain Playwright selector
(clicked), `key:Name` (a key press), `select:<selector>::<value>`
(choosing a fixed `<option>` that is itself a precondition for the
rest of the form to render, e.g. Open Container's own Hierarchy
dropdown must already read "Container" before its Container-value/
Unit-value selects exist at all), or `maybe-click:<selector>` (clicks
only if the element is visible within a short, real wait, otherwise a
true no-op, never failing the step) — for a screen reused across
several, real, same-page steps in a row, where an earlier run's own
live UI state would otherwise block a later run's own fields (e.g.
POS Sale, run twice per `tutorial-steps.csv`: `/pos`'s own post-sale
"Sale complete" receipt view replaces the register form, including its
location `<select>`, until "New sale" is clicked).

### The api path: the frontend API

Every step goes through the core's frontend API, the same plain-text
protocol a frontend speaks (*The Core Middleware*, "The frontend API"):
`runStepViaFrontendApi` (`backend/scripts/core-api-client.ts`) turns
the Login, Select Business and Switch Session screens into `login`,
`selectBusiness` and `switchSession`, and every other screen into a call
of its `Call` with the step's values in its fields' order. Every verify is answered by API reads (`CORE_API_VERIFY`), never
by reading the database directly. `CoreApiClient` sends the calls over
HTTP to `<STEP_RUNNER_API_URL>/api/call`: the running server on the
browser and terminal paths, else an Erlang backend the step runner
starts for itself (`startErlang`). So `--path api` tests the real
request shape, without a browser.

The HTTP layer the pages use is the Erlang backend's
(`server/server.erl`, `server:main`): `POST /api/call` with a
plain-text body, its only mount. Each
call checks its own session; the mount itself blocks nothing (signing in
and customer self-registration need no session).

### The api and ui paths assert at different moments

- **`--path api`**: every row is a call that stands alone. A
  `Stage Journal Line` row stages its line in the ledger when it
  returns, so a check between rows can read it.
- **`--path ui`**: the General Journal page (`/post`) keeps the lines
  in the page until Save; the server gets no call for an unbalanced
  entry. On Save the page calls `stageLine` once a line and then
  `postJournalEntry`. So a `Stage Journal Line` row on this path only
  fills the builder row and inserts it (no `submit_selector`), and
  nothing is checked before the `Post Journal Entry` row, which clicks
  Save.
- Both end with the same posted entry: present, balanced, its lines on
  the right accounts for the right amounts.

### Recording and replaying

A user's calls can be recorded as `"Call"` and `"Line"` rows, a data
file of the step runner, and replayed on any path; every page test is
recorded and its recording replayed on a new database
(`--verify-via-recording`). Both are in *Debugging*, "Recording and
replaying".

### `runStepViaUi` fails loudly when a screen has no UI wiring

A screen with none of `Path`, `Opens`, `Submits` or a field's
`Selector` (only `Call` set) makes `runStepViaUi`
return `ok: false`, rather than doing nothing and reporting success, so
`--fallback-to-api` and plain runs see it.

### `--path text` — driving the terminal UI

The terminal UI (`tui/`) is the web front end's own pages rendered in a
terminal (`docs/tui-design.md`), so `--path text` runs a step exactly as
`--path ui` does: `runStepViaText` (`backend/scripts/step-runner.ts`)
calls `runStepViaUi` with a terminal page in place of Playwright's
page. The same step screens, selectors and action sequences
drive it, browser-only steps (`Mode` `ui`) included, and there is
no code for any screen.

The terminal page (`backend/scripts/terminal-page.ts`) is the part of
Playwright's `Page` and `Locator` that `runStepViaUi` and `UI_ACTIONS`
use. `ensureTextTerminal` starts one for the whole run, as `--path ui`
keeps one browser page: the built TUI (`tui/dist/app.mjs`) in a
terminal of its own, through `@microsoft/tui-test`, with svelterm's
debug protocol on (`SVELTERM_DEBUG_PORT`). That terminal is 264 columns
by 72 lines (`TERMINAL_SIZE` in `terminal-page.ts`), the size the
program asks its terminal to be by default (`--size`), and the size the
terminal chapters' pictures are captured at. The program runs with 4 GB
of heap (`--max-old-space-size=4096`, as `npm start` in `tui/` runs it):
the entity editor's table of every entity takes about 1.5 GB in the
terminal, and a long run on Node's default 2 GB slows to a stop there.

- A locator is resolved by the debug protocol (`DOM.locate`), which
  takes Playwright's selectors: CSS with `:has()`, `:has-text()`,
  `:text-is()` and `:visible`, `text=`, `role=`, `nth=`, and steps
  joined by `>>`; `first`, `last`, `nth`, `filter({ hasText })` and a
  locator inside another narrow it as in Playwright. An action waits up
  to ten seconds for its element, as Playwright does.
- `click` is a mouse click in the middle of the element (of the part
  of it on the screen), scrolled into view first (every box that
  scrolls, the page and a chart's canvas alike, as far as it needs to
  be: an element on the screen but outside the part of its canvas shown
  is scrolled to too), and found again and clicked again when the page
  drew it anew in between (up to three times, as Playwright retries); a container
  (a toolbar, a box) whose middle is drawn on one of its own controls
  is clicked on the nearest cell of its own instead, the space a
  browser's middle usually lands on; `fill` focuses the field, selects its text
  (Home, Shift+End) and pastes the value over it (the terminal's
  bracketed paste), so the page sees the whole value in one input
  event as Playwright's fill gives it, and waits until the field has
  it; `selectOption`
  presses Home on the focused select and types the option's text up to
  any character a keyboard does not type (an em dash), in one write as
  a person types quickly (which chooses the option of exactly that text,
  else the first it starts), then, if another was chosen, presses ↑ or ↓
  a key at a time, each waited for, until the first option that matches
  is chosen, the one Playwright chooses (from the other end of the list
  when two options of one value send it round again); `check`/`uncheck` press Space; `press` and
  `keyboard.press` send the key. After each, a dialog the page opened
  (`confirm`, `alert`) is answered OK, as the ui path accepts every
  dialog, and the runner waits until the screen stops changing.
- `count`, `allTextContents`, `inputValue`, `isEnabled`, `isVisible` and
  `evaluate` (whether an element has the focus; the login's token in
  `sessionStorage`) read the page through the protocol, as Playwright
  reads the DOM.
- `goto` goes to the route as the address bar does, and `url()` is the
  route shown.
- `Download` waits for the file the TUI saves in `tui/` when the link is
  clicked. `Upload` fails: a terminal has no file picker.
- A screenshot is the terminal's text, written only when
  `STEP_RUNNER_TEXT_SCREENS` names a folder; a failed step's terminal
  text is in `/tmp/step-runner-failures/text/<step>.txt`.

`run-step-tests.ts text` runs a test or tutorial on this path as `ui`
runs it in the browser (*The tutorials in the browser and the
terminal*, below), first removing the TUI's kept `localStorage`.

### The tutorials in the browser and the terminal

Each tutorial runs on every path, through `run-step-tests.ts`, which
restarts the servers on a fresh database first (`make reset-db
ensure-servers`) and makes every check through the running server's
frontend API (`STEP_RUNNER_API_URL`), so what is checked is what the
screens did:

```
make test-e2e-tutorials              # the four on the API path, on an Erlang backend of the step runner's own
make test-e2e-tutorials-browser      # the four in the browser (run-step-tests.ts ui tutorials)
make test-e2e-tutorials-text         # the four in the terminal UI (run-step-tests.ts text tutorials)
make test-e2e-tutorial-browser       # one of them: also manufacturing-, project-builder-, border-tutorial
make test-e2e-tutorial-text          # the same, in the terminal UI (also test-e2e-manufacturing-tutorial-text,
                                     # test-e2e-project-builder-tutorial-text, test-e2e-border-tutorial-text)
make test-steps-erlang               # every test and the four on the Erlang backend (make test, CI)
```

A step that fails in the browser or the terminal fails the tutorial: it
is not made again through the frontend API instead. The browser and
terminal targets build what they need (`generate`; the TUI and its
renderer for `text`). They are in no gate and not in CI, which runs
`make test`.

### Structural verification, not golden figures — the ledger-isolation checks

The tutorial's checks (`CORE_API_VERIFY`) against the reports before and
after a year end assert structural truths rather than hand-computed
figures that go stale when an earlier step's numbers change: a trial
balance always balances; closing the books never changes the Profit and
Loss already reported for the period (the closing entry is left out of
that read); a new ledger's Profit and Loss is zero until something is
posted into it; and the old ledger's trial balance total stays the same
after a sale posts into the new one. The "before" figure is held in
memory within one run for the "after" step to compare against.

### Steps that do what a page does

A few screens' calls do in one call what the page does in several, so
the api path exercises the same rules: `Create Business` takes the
business type by name, as the New Business page's choice does;
`createAndConfigureLocation` takes the location's capacities when it is
made; `createItemInGroup` makes the item and tags it with a value of the
hierarchy the step names. No step names a hierarchy itself: each fixture
creates the hierarchies it uses and passes the hierarchy's name to every
step that uses it (*Domain Concepts*, "No hierarchy name is in the
code").

### Current limits

- Every screen the tutorials and standalone tests drive in the browser
  has UI wiring; a screen without it fails (above) unless
  `--fallback-to-api` is given.
- A row that switches the path mid-run (`@api`) does not carry the
  login across: the `api` path and the browser do not share a session,
  so a run that starts `api` and switches to `ui` finds the browser
  logged out.
- No screen sets an item's retail price (`retail_price_minor`), so a
  POS sale of an item defaults to 0.00 unless a price is typed into the
  cart line, in every currency.

### Selectors: click a header, not a toolbar that holds rows

A bare CSS selector in an action sequence (no `key:`, `select:` or
`maybe-click:` prefix) is `page.locator(action).click()`
(`runActionSequence`), a click at the centre of the element. The
Insert/Enter/Escape/Delete toolbar (`.card.list` in
`routes/editor/+page.svelte`, `role="toolbar"` in
`SelectableListEditor.svelte`) contains its rows, so once the list is
long the centre is a row: the click selects that row, and on `/editor`
the Edit panel's selects then come before the New form's, so
`select >> nth=0` fills the wrong one. So an `open_selector` that only
needs focus clicks a non-interactive child, such as
`.card.list th:first-child;;key:Insert` (`Create Provider`,
`Create Customer`): the header focuses the toolbar and is never a row.

The Business Structure steps (named "… Via Structure Popup" after the
popup the screen replaced) click a box of the org chart (`.box`) and
then the Move or Save button of its panel (`.card.side-panel`).

## Tutorial / minimal — `tutorial-steps.csv`

The Tutorial fixture (`shared-fixtures/tutorial-steps.csv`) builds one business from nothing, "Tutorial
Wine Retail Business", in the order of the User Manual's Chapter 3
(`docs/user-manual-ch3-tutorial.md`). It includes `common/business.csv`
and `common/bank-account.csv` and then runs in two ledgers:

1. **`Actual`**: a one-item Ice stall at one location, with no
   category and no division (`Create Item No Category`), so the system
   is shown working with no hierarchy at all. It records the owner's
   capital, trades, pays rent, closes its books (`Close Books`) and
   shows the Trial Balance, Profit and Loss and Balance Sheet after the
   close (`ice_trial_balance_after_close`,
   `ice_profit_and_loss_after_close`, `ice_balance_sheet_after_close`).
2. **`Actual 2027-28`**, after `Create Ledger` and `Rollover To New
   Period`: the business grows into a wine retailer through the
   Business Structure screen (Head Office, divisions, teams,
   employees, categories) and trades: items, a provider and a customer,
   a purchase order, cash purchases and sales, a transfer, two POS
   sales, and Storage and Container movements.

Its checks are structural (next section) plus the P&L by item,
division and category.

Rules the fixture follows, each for a reason found on the `ui` path:

- **`Create Ledger` is an `api`-kind screen.** No screen creates a
  ledger on its own: the year-end page's rollover creates it
  (`resolveRollover`). The API path needs the ledger first, so the
  step calls `createLedgerSimple` on every path.
- **`Switch Session` runs again after the rollover, with its `ledger`
  field.** The trading screens have no ledger field (blank
  `field_selector`; they read `session.current.ledgerName`), so the
  session must point at `Actual 2027-28`. Choosing the ledger
  explicitly (`select >> nth=1`) avoids racing the page's own default.
- **A report checked as of a date gives that date.** The checks after
  Close Books give `asOfDate` `2027-06-30`: a blank date is "all time"
  for the verify but today's date in the page's date input, and a
  Balance Sheet before the close date leaves out the closing entry.
- **A screenshot of a screen with no `submit_selector` waits for the
  network to be idle** (`runStepViaUi`), since such a report renders
  after its last field changes, with nothing to wait on.
- **`maybe-click:`** clears a state an earlier step left: after a POS
  sale `/pos` shows the receipt until "New sale" is clicked, so `POS
  Sale`'s `open_selector` starts with `maybe-click:` on that button.

The Ice stall's net income is $1,900.00 ($2,000.00 of sales less
$100.00 rent): `completeCashPurchase` books the purchase to the item's
Inventory account, and `completePosSale` posts no cost of sales for an
item with no unit cost, which Ice never has. Its $1,000.00 stays in
Inventory.

```
make test-e2e-tutorial            # fast — API path only, no browser
make test-e2e-tutorial-browser    # same fixture, driven through a real browser
make test-e2e-tutorial-docs       # both of the above, plus every manual they feed, rebuilt
```

The first two reset the database first (`reset-db`).
`test-e2e-tutorial-browser` also needs the servers (`ensure-servers`
reuses healthy ones and starts the others). `test-e2e-tutorial-docs`
runs `test-e2e-tutorial`, then `tutorial-section-user-manual` (which
runs `test-e2e-tutorial-browser` and rebuilds the Chapter 3 PDF from
its screenshots), then `check-docs-coverage` (which regenerates
`docs/programmer-manual.md`), so the manual's screenshots come from the
run.

Chapter 3 describes more than the fixture does: no step sets a
location's capacity, creates a warehouse through Business Setup, or
receives a purchase order (`docs/realistic-tutorial-e2e-plan.md`).

## Manufacturing tutorial — a second, real business

A second business, "Tutorial Window & Door Manufacturing", run by the
same step runner, exercising the bill of materials
(`stageBomComponent`, `postBomComponents`, `getBomComponents`). The
User Manual narrates it in `docs/user-manual-ch4-manufacturing-tutorial.md`.

```
make test-e2e-manufacturing-tutorial          # fast — API path only, no browser
make test-e2e-manufacturing-tutorial-browser  # same fixture, driven through a real browser
```

Fixture: `shared-fixtures/manufacturing-tutorial-steps.csv`. Its steps' calls include `ensureItemInventoryAccountSimple`,
`setBomComponentSimple` (a Material line of the item's recipe, as the
Items page's Bill of Materials card makes) and
`receiveStockQuantitySimple`/`dispatchStockQuantitySimple`, one line at
a time. Its verifies: `bom_components_recorded`,
`stock_on_hand_nonnegative`. Assembly moves the materials out of "Raw
Materials Store" and the assemblies into "Finished Goods Store" at the
materials' cost (*Project Builder*, "Assembling from a bill of
materials").

## Project Builder tutorial — a third, real business

A third business, "Tutorial Dwelling Construction", exercising
recipes, plant, skills, prototypes, live projects, milestones and
scheduling (*Project Builder*). The User Manual narrates it in
`docs/user-manual-ch5-project-builder-tutorial.md`.

```
make test-e2e-project-builder-tutorial          # fast — API path only, no browser
make test-e2e-project-builder-tutorial-browser  # same fixture, driven through a real browser
```

Fixture: `shared-fixtures/project-builder-tutorial-steps.csv` (87
steps). Its steps' calls: `createPlantItemSimple`/
`ensureSkillSimple`/`tagSkillSimple`/`setEmployeeWageSimple` (Plant and
Skill setup); `createPrototypeSimple`/`addPrototypeLineSimple`/
`updatePrototypeLineSimple` (the Prototype library); `instantiateProjectProposalSimple`/
`acceptProjectProposalSimple` (turning a Prototype into a real, accepted
Live Project); `clockInToProjectSimple`/`clockOutOfProjectSimple`/
`clockPlantInSimple`/`clockPlantOutSimple` (real labour/plant cost posted
against a project). Its verifies: `schedule_risk_absent`/
`schedule_risk_flagged` (the real, computed Schedule Risk check),
`project_margin_sign` (a project's quoted-vs-actual cost comparison),
`prototype_line_updated` (confirms a bounded, explicit prototype revision
took effect).

The fixture's own narrative deliberately instantiates two Live Projects
("123 Oak St", "456 River Road") from the SAME Medium Dwelling prototype,
with overlapping dates on the same shared Labour/Plant resources — Project
A is accepted first (no real conflict yet, resolves exactly as requested,
`schedule_risk_absent`), and Project B, accepted second against a
deliberately tighter client-wanted date, gets every colliding Labour/Plant
line genuinely pushed into the future by the real scheduling engine,
missing its own client's wanted date and raising a real, computed
`schedule_risk_flagged`. Direct cost-simulation journal entries then give
Project A a positive margin and Project B a negative one
(`project_margin_sign`), and a final `Update Prototype Line` call on the
Medium Dwelling template's own Tower Crane line is confirmed via
`prototype_line_updated`.

## Border trading tutorial — a fourth business, in two currencies

"Tutorial Border Trading", a Canadian business on the US border: its
home (reporting) currency CAD, trading in USD as well
(`docs/multicurrency-design.md`). Its screens: the POS Terminal's tills
(a till added with a currency nominates it for its store), Exchange Rates
(`/exchange-rates`: a currency's buy and sell rates, typed to four
decimal places, and buying and selling a currency), the Year-end
translation section of `/setup/yearend` (proposed, reviewed, accepted),
and each report's Currency field. A POS sale on the screen is dated
today (the screen has no date), so its `transdate` is the API path's
only.

```
make test-e2e-border-tutorial          # API path
make test-e2e-border-tutorial-browser  # the same fixture through a real browser
make test-e2e-border-tutorial-text     # and through the terminal front end
```

On the backend the steps and checks are served by the foreign currency calls
(*The Core Middleware*, "Foreign currency"); the figures are the same
on both.

Fixture: `shared-fixtures/border-tutorial-steps.csv` (27 steps). It creates the business in CAD with a USD bank account,
puts the owner's capital in, buys one item in CAD, opens two tills at
one store (`Create POS Terminal`: a CAD till and a USD till), sets USD's
buy and sell rates against CAD (`Set Exchange Rate`, to four decimal
places), sells the item at each till in its own currency (`POS Sale At
Terminal`), buys USD and sells part of it at a gain (`Buy Currency`,
`Sell Currency`: a quantity and a total), checks each currency balances
on its own, translates the whole position into CAD at the year end
(`Translate To Reporting Currency`), revises the rate and translates
again, and checks the Balance Sheet once more.

Its `API_REGISTRY` entries: `createPosTerminalSimple` (a till, with the
currency it takes: none for the home currency; the location nominates
it), `setExchangeRateSimple`, `posSaleAtTerminalSimple`,
`buyCurrencySimple`, `sellCurrencySimple` and
`translateToReportingCurrencySimple`. Its `VERIFY_REGISTRY` entries:
`trial_balance_balanced_each_currency` (more than one currency, each
subtotal balanced), `balance_sheet_balanced_in_currency` (the Balance
Sheet in the row's `currency`, from `Check Balance Sheet Balanced In
Currency`), `fx_gain_realized` (an `FX Gain/Loss` credit in the P&L) and
`foreign_net_assets_translated` (a `Foreign Net Assets (<currency>)`
debit and a `Foreign Currency Translation Reserve` on a balanced Balance
Sheet).

## Standalone tests (`shared-fixtures/tests/`)

Every test of the running app is a data file the step runner runs.
There are no Playwright specs: the step runner's own browser driver,
the `playwright` library (a dependency of `backend/`), is the one way
into the browser, and `make check-step-tests` fails on any `*.spec.ts`
file or any use of `@playwright/test`.

A standalone test is one data file in `shared-fixtures/tests/`, its rows'
notes saying where one needs a path, a check or a picture of its own.
Each one:

- starts from a fresh database and relies on no other test and on no
  demo business: it builds the smallest business that shows what it
  checks;
- opens with comment lines saying what it checks; the file's name is
  the test's title, and the manual lists it under the code it
  exercises (`check-test-docs` counts them with the unit tests);
- takes its common steps from `shared-fixtures/common/`, each file
  there saying what it builds, what it needs first, and which
  variables it reads, with a `Default` for each.

`scripts/run-step-tests.ts` runs them, each by name:

```
make test-steps                 # every test, API path, a new core database each
make test-steps-browser         # every test in the browser, `make reset-db ensure-servers` before each
make test-steps TEST=a,b        # only those
make test-steps-erlang          # every test and the four tutorials on the Erlang backend
```

On the Erlang backend (`run-step-tests.ts erl`), the runner first starts
`make backend-erlang` once on a new database, so it installs itself, and
then, for each test, starts it again on a copy of that database and
sends each step over HTTP (`STEP_RUNNER_API_URL`) on the API path. A
name that is a tutorial (`tutorial`, `manufacturing-tutorial`,
`project-builder-tutorial`, `border-tutorial`, run from
`shared-fixtures/NAME-steps.csv`) runs that tutorial, and `tutorials`
runs all four; `make test-steps-erlang` runs every test and then
`tutorials`.

### Every posting rule tested

Every posting rule (*Core Middleware*, "Posting rules") must be posted by
a test, checked twice:

- `make check-posting-rules-tested`, a gate of `make check-manual`
  (`scripts/check-posting-rules-tested.mts`), follows the calls the
  standalone tests and the tutorials make (their steps' calls
  in `shared-fixtures/steps.entities`) through the calls, functions and
  rules each names in `application/application.entities`, and fails
  naming any rule none of them reaches.
- `make test-steps-erlang` runs the backend with `POSTING_RULES_LOG`
  (`backend/data/posting-rules-used.log`), where each rule writes its
  name when it posts, and then fails naming any rule the run did not
  post.

`posting-rules-coverage` posts the rules no other test reaches.

### Every call tested

Every call the backend serves (*Core Middleware*, "The calls, by area")
must be made by a test, or be listed below as not tested yet; the list
only shrinks. Checked twice, by `make check-calls-tested`
(`scripts/check-calls-tested.mts`):

- in `make check-manual`, with no run: a call is tested when a test
  names it (a step screen a fixture uses makes it, a backend test
  calls it by name, or a check of the step runner reads by it), so a new call cannot come without its test;
- in `make test`, which runs the backend with `CALLS_LOG`
  (`backend/data/calls-used.log`; `server:called` writes each call's
  name as it is made) through the unit tests, the standalone tests and
  the tutorials: a call the run did not make must be listed, and a
  listed call it made must come off the list. A call only the read sweep
  makes (D-8) goes on a second list, of calls swept: the sweep shows it
  changes nothing, not that what it returns is right. Each swept call must
  be made by the run, and no call may be on both lists.

Calls not tested yet:

<!-- untested-calls -->
Made only by the browser tests (make test-steps-browser), not by make test (34): `addBankAccount`, `assembleFromBom`, `bookTimeToJob`, `closeAccount`, `closeJob`, `closeReconciliation`, `confirmRestockPickedLine`, `createEmployeeContact`, `createHierarchyFromPrototype`, `createItem`, `createJob`, `createPosTerminal`, `deleteItem`, `deleteTypedAddress`, `generatePurchaseOrders`, `generateSalesInvoices`, `importStatement`, `issueToJob`, `markDelivered`, `openAccount`, `postBankItems`, `recordShipment`, `renameAccount`, `resolveRolloverLines`, `revokeEntity`, `saveCatalogItem`, `saveHierarchyPrototype`, `setContactCurrency`, `setItemLocationLevels`, `setSessionBusiness`, `setTaxCode`, `stageLine`, `stagedShortfalls`, `transferItems`.

Served, but made by no screen, step or test: candidates to remove (6): `createCustomer`, `createManufacturer`, `createProvider`, `postARReceipt`, `receiveItems`, `stageARReceipt`.

Made by a screen or a step, but by no test (2): `createHierarchyValueWithin`, `openStorageContainer`.
<!-- /untested-calls -->

Made only by the read sweep (D-8), which calls every `get…` and `list…` call, and every call declared `Changes`, on a business just made and sees that it changes nothing; no test yet checks what they return (48):
<!-- swept-calls -->
`getActiveLedger`, `getAgedSummary`, `getBankAccounts`, `getBelowReorderStock`, `getBomComponents`, `getBusinessTypeAccounts`, `getBusinessTypes`, `getContact`, `getCounterpartyHistory`, `getEmployeeSchedule`, `getHealth`, `getHierarchy`, `getHierarchyAssignments`, `getHierarchyLinksPointingAt`, `getHierarchyTag`, `getInvoiceById`, `getItemLocation`, `getJobCards`, `getJournalEntry`, `getLanguages`, `getLedgers`, `getOrganizationChart`, `getPosTerminals`, `getProductShapes`, `getProfitAndLossComparison`, `getReportingPeriods`, `getRestockPickingList`, `getRoles`, `getSalesReport`, `getStockMovementReport`, `getTerminalDrawers`, `getTrialBalanceComparison`, `getUserRoleMatrix`, `getVocabularyWords`, `listAddressBindings`, `listAssemblyItems`, `listAssetClasses`, `listBenefitCategories`, `listContactPersonTypes`, `listFbtPrototypes`, `listItems`, `listStagedPayments`, `listTaxCodes`, `listUnshippedDispatches`, `lookupByUpc`, `previewAssembly`, `previewReconciliation`, `proposeAllocation`.
<!-- /swept-calls -->

`make test` runs `make test-steps`. In the browser (`run-step-tests.ts
ui`), a session step is made in the page and through the frontend API,
and each check (`CORE_API_VERIFY`) reads the running server, so the
page's own work is what is checked. On the API path the browser-only
steps are skipped, so a test still builds and checks its data there.

### The common steps (`shared-fixtures/common/`)

- `login.csv` logs in as the administrator, the one user every new
  database has. A new database has no business, so it chooses no
  session; `business.csv` does, after creating one.
- `business.csv` logs in, creates the business `${business}` ("Test
  Business", 2026-27, a sole trader in `${currency}`, AUD) and switches
  the session to it; its screen's check verifies it exists.
- `bank-account.csv` nominates the bank account `${bank}` and builds
  its currency structure.
- `location.csv` creates the location `${location}` through the API.
- `division-hierarchy.csv`, `division.csv` and
  `two-locations-in-divisions.csv` give the business its Division
  hierarchy, put `${location}` in the division `${division}`, and build
  Head Office and Warehouse B, each in a division of its own.
- `item.csv`, `item-in-category.csv`, `provider.csv` and
  `customer.csv` create one item (in the category `${category}`), one
  provider and one customer.
- `buy-move-sell.csv` takes `${item}` through stock's whole journey:
  bought into Head Office, moved to Warehouse B, sold there.
- `journal-rent.csv` posts the general journal entry `${reference}`:
  rent paid from Cash and Bank.
- `language.csv` reopens the session screen and continues in
  `${language}`.
- `add-to-list-by-keyboard.csv`, `add-address-by-keyboard.csv`,
  `add-phone-by-keyboard.csv` and `no-add-remove-buttons.csv` work the
  shared address, phone and contact lists with the keyboard alone.
- `add-item-by-insert.csv`, `add-subcategory.csv`,
  `inline-add-on-items-page.csv` and `delete-on-items-page.csv` work
  the Items page's tree.

### Browser-only steps

A `ui`-kind screen is a gesture or a check made on the page, in the
browser or the terminal UI, its values the screen's fields in order. On
the text path `Page Opens Cleanly` finds no HTTP status (the TUI loads
no page) and a script error is in the TUI's console file
(`docs/tui-design.md`), and `Upload` fails. Each check waits up to ten seconds
for the page to agree, then fails saying what it waited for.

| Step | Values | Does |
|---|---|---|
| `Open Page` | route | goes to the route and waits for the network to settle |
| `Page Opens Cleanly` | route | goes to the route; fails on HTTP 500 or more, or on a script error the page throws (a minute to load: the dev server builds a page on its first visit) |
| `Click`, `Focus` | selector | clicks, or focuses, the first match |
| `Fill` | selector, value | types the value into the first match |
| `Select Option` | selector, label | chooses the option with that label |
| `Press Key` | key | presses the key (`Insert`, `Enter`, `Delete`, `Tab`) |
| `Page Shows` | selector, text | the matches' text (as written, before CSS changes its case) holds the text |
| `Page Lacks` | selector, text | it does not; with no text, there is no match at all |
| `Page Count` | selector, count | there are that many matches |
| `Page Value` | selector, value | the first match's input holds the value |
| `Page Enabled` | selector, `true`/`false` | the first match is enabled, or disabled |
| `Page Has Option` | selector, label, `true`/`false` | the first match, a select, has (or has not) that option |
| `Page Focused` | selector | the first match has the keyboard focus |
| `Download` | selector, file | clicks the match and keeps the file the page hands over under that name |
| `Upload` | selector, file | gives the file kept under that name to the match, a file input |
| `File Contains` | file, text | the kept file holds the text |

Downloaded files are kept in `STEP_RUNNER_FILES_DIR`, or
`step-runner-files` in the system's temporary directory.

### The `api`-kind screens a test uses for its setup

`Create Sales Invoice` (a draft, one line, today, source `manual` or
`pos`, so a test of POS invoices needs no stock), `Post Sales Invoice`
(revenue to Sales Revenue, tax to Sales Tax Payable), `Add Item
Source` (a known supplier of an item, at a price, preferred or not),
`Set Item Location Levels` (the stock listing's minimum, maximum and
reorder levels) and `Set Employee Salary`.
Each calls the `API_REGISTRY` function of its name in camel case with
`Simple` on the end (`createSalesInvoiceSimple`), configured in
`application/application.entities` like every call the runner makes.
`Check Entity Exists` calls nothing: it carries a name for its
screen's check, `entity_named_exists`.

### The tests

Tests (*Testing: Unit*, "Running the tests"):
- "ar-receipt-allocated-to-invoice" (`shared-fixtures/tests/ar-receipt-allocated-to-invoice.csv`)
- "bank-reconciliation" (`shared-fixtures/tests/bank-reconciliation.csv`)
- "general-ledger-batch" (`shared-fixtures/tests/general-ledger-batch.csv`)
- "staged-lines" (`shared-fixtures/tests/staged-lines.csv`)
- "customer-terminal-sign-in" (`shared-fixtures/tests/customer-terminal-sign-in.csv`)
- "currencies-setup" (`shared-fixtures/tests/currencies-setup.csv`)
- "foreign-currency-customer" (`shared-fixtures/tests/foreign-currency-customer.csv`)
- "payroll-prototype" (`shared-fixtures/tests/payroll-prototype.csv`)
- "picking" (`shared-fixtures/tests/picking.csv`)
- "posting-rules-coverage" (`shared-fixtures/tests/posting-rules-coverage.csv`)
- "pos-two-drawers" (`shared-fixtures/tests/pos-two-drawers.csv`)
- "tax-rates" (`shared-fixtures/tests/tax-rates.csv`)
- "tax-returns" (`shared-fixtures/tests/tax-returns.csv`)
- "fixed-assets" (`shared-fixtures/tests/fixed-assets.csv`)
- "fixed-assets-example" (`shared-fixtures/tests/fixed-assets-example.csv`)
- "loans" (`shared-fixtures/tests/loans.csv`)
- "bad-debts" (`shared-fixtures/tests/bad-debts.csv`)
- "income-tax" (`shared-fixtures/tests/income-tax.csv`)
- "accruals" (`shared-fixtures/tests/accruals.csv`)
- "cards-and-petty-cash" (`shared-fixtures/tests/cards-and-petty-cash.csv`)
- "expense-claims" (`shared-fixtures/tests/expense-claims.csv`)
- "documents" (`shared-fixtures/tests/documents.csv`)
- "bank-files" (`shared-fixtures/tests/bank-files.csv`)
- "fx-revaluation" (`shared-fixtures/tests/fx-revaluation.csv`)
- "quality-inspection" (`shared-fixtures/tests/quality-inspection.csv`)
- "quality-review" (`shared-fixtures/tests/quality-review.csv`)
- "gross-profit" (`shared-fixtures/tests/gross-profit.csv`)
- "price-lists" (`shared-fixtures/tests/price-lists.csv`)
- "landed-costs" (`shared-fixtures/tests/landed-costs.csv`)
- "cash-flow-statement" (`shared-fixtures/tests/cash-flow-statement.csv`)
- "online-shop" (`shared-fixtures/tests/online-shop.csv`)
- "item-tax-codes" (`shared-fixtures/tests/item-tax-codes.csv`)
- "prepayments" (`shared-fixtures/tests/prepayments.csv`)
- "fringe-benefits" (`shared-fixtures/tests/fringe-benefits.csv`)
- "shipping" (`shared-fixtures/tests/shipping.csv`)
- "jobs" (`shared-fixtures/tests/jobs.csv`)
- "goods-services" (`shared-fixtures/tests/goods-services.csv`)
- "assembly-from-bom" (`shared-fixtures/tests/assembly-from-bom.csv`)
- "lots" (`shared-fixtures/tests/lots.csv`)
- "menu-changes" (`shared-fixtures/tests/menu-changes.csv`)
- "payable-batch" (`shared-fixtures/tests/payable-batch.csv`)
- "payment-batch" (`shared-fixtures/tests/payment-batch.csv`)
- "generate-purchase-orders" (`shared-fixtures/tests/generate-purchase-orders.csv`)
- "generate-sales-invoices" (`shared-fixtures/tests/generate-sales-invoices.csv`)
- "business-setup-divisions" (`shared-fixtures/tests/business-setup-divisions.csv`)
- "chart-of-accounts-edit" (`shared-fixtures/tests/chart-of-accounts-edit.csv`)
- "hierarchy-prototype" (`shared-fixtures/tests/hierarchy-prototype.csv`)
- "cash-sale-storage-origin" (`shared-fixtures/tests/cash-sale-storage-origin.csv`)
- "contact-addresses-by-keyboard" (`shared-fixtures/tests/contact-addresses-by-keyboard.csv`)
- "contact-persons" (`shared-fixtures/tests/contact-persons.csv`)
- "contact-types" (`shared-fixtures/tests/contact-types.csv`)
- "contacts-focus" (`shared-fixtures/tests/contacts-focus.csv`)
- "classification-as-data-matches-built-in" (`shared-fixtures/tests/classification-as-data-matches-built-in.csv`)
- "e-invoice-export-and-import" (`shared-fixtures/tests/e-invoice-export-and-import.csv`)
- "employee-second-location-schedule" (`shared-fixtures/tests/employee-second-location-schedule.csv`)
- "entity-history" (`shared-fixtures/tests/entity-history.csv`)
- "every-page-opens" (`shared-fixtures/tests/every-page-opens.csv`)
- "general-journal-account-currency" (`shared-fixtures/tests/general-journal-account-currency.csv`)
- "general-journal-one-side-per-line" (`shared-fixtures/tests/general-journal-one-side-per-line.csv`)
- "general-journal-own-chart-of-accounts" (`shared-fixtures/tests/general-journal-own-chart-of-accounts.csv`)
- "help-text-in-german" (`shared-fixtures/tests/help-text-in-german.csv`)
- "hr-pay-hourly-and-salaried" (`shared-fixtures/tests/hr-pay-hourly-and-salaried.csv`)
- "installation-check" (`shared-fixtures/tests/installation-check.csv`)
- "invoices-source-filter-and-pages" (`shared-fixtures/tests/invoices-source-filter-and-pages.csv`)
- "items-categories-insert-delete" (`shared-fixtures/tests/items-categories-insert-delete.csv`)
- "location-addresses-by-keyboard" (`shared-fixtures/tests/location-addresses-by-keyboard.csv`)
- "location-has-no-built-in-classification" (`shared-fixtures/tests/location-has-no-built-in-classification.csv`)
- "profit-and-loss-by-division-and-category" (`shared-fixtures/tests/profit-and-loss-by-division-and-category.csv`)
- "profit-centers" (`shared-fixtures/tests/profit-centers.csv`)
- "project-views" (`shared-fixtures/tests/project-views.csv`)
- "proposal-lines" (`shared-fixtures/tests/proposal-lines.csv`)
- "purchase-order-known-suppliers" (`shared-fixtures/tests/purchase-order-known-suppliers.csv`)
- "restock-retail-outlet" (`shared-fixtures/tests/restock-retail-outlet.csv`)
- "stock-listing-by-division" (`shared-fixtures/tests/stock-listing-by-division.csv`)
- "stock-listing-over-capacity" (`shared-fixtures/tests/stock-listing-over-capacity.csv`)
- "stock-movement-by-hierarchy" (`shared-fixtures/tests/stock-movement-by-hierarchy.csv`)
- "user-manual-pictures" (`shared-fixtures/tests/user-manual-pictures.csv`)
- "year-end-close-and-rollover" (`shared-fixtures/tests/year-end-close-and-rollover.csv`)

`every-page-opens` opens every page of the app. `make
check-step-tests` fails when a page (each `+page.svelte` under
`frontend/src/routes` with no parameter in its path, the generated
ones too) has no `Page Opens Cleanly` row there, or a row names a page
that is gone; the one page with parameters, a journal entry, is opened
by its link on the journal list.

## Pictures for the manuals

Every picture a chapter shows (`manual-images/…png`,
`manual-images-tutorial/…png`) is taken by a test or a tutorial: the
step's row names it (`@picture:`), and the file's
steps build what it shows. `user-manual-pictures` takes the everyday
screens; a picture of one feature at work (`m_contact_persons`,
`m_po_supplier_matching`, `m_multi_location_schedule`,
`storage_origin_verified`) is taken by that feature's own test; the
tutorials take the tutorial chapter's. The terminal chapters' pictures
(`manual-images-tutorial-tui/…png` and the manufacturing and project
builder ones) are drawn from the terminal program's own screens, by the
capture scripts their `tutorial-section-user-manual-*-tui` targets run
(`capture-tui.ts`): each screen's text is written beside its picture
(`x.txt`), and `drawScreen` draws it, a character to a cell, the
line-drawing characters as solid lines with rounded corners.

`scripts/manual-pictures.ts` reads them all through the step runner's
`--list-screenshots`:

```
make check-manual-pictures      # every picture shown is taken by a test (a gate)
make pictures                   # takes, or retakes, every picture the User Manual shows that is out of date
make docs/manual-images/m_login.png   # that one, the same way
```

**What a picture is made from.** `manual-pictures.ts deps` writes
`docs/pictures.mk` (not tracked; remade when a chapter or a test's
steps change), which `make manual`, `make manual-terminal`, `make
pictures` and `make docs/…` read. For each test or tutorial that takes
pictures it has a stamp (`docs/.pictures/<test>.stamp`), made from the
test's steps and from `PICTURE_INPUTS`: everything a
screen is drawn from, the application's configuration
(`application/application.entities`), the generator
(`generator/src/*.lfe`), `shared-fixtures/steps.entities` and the common
steps, the frontend (`frontend/src/lib/`, its styles) and the backend
(`core/*.erl`, `server/*.erl`); a terminal capture's stamp also from `TUI_INPUTS`
(`tui/src/`, the capture scripts). When any of those is newer, the
stamp's test runs once, in the browser (`run-step-tests.ts ui`, a
tutorial's browser target, or a terminal chapter's capture target),
retaking every picture it takes. Each picture depends on its stamp, and
is refused if its test did not take it. It also lists the pictures the
User Manual shows (`USER_MANUAL_PICTURES`), which `make manual` and
`make pictures` depend on, and those of its terminal part
(`TERMINAL_PICTURES`), which `make manual-terminal` does. The pictures
are not tracked.

## Running everything, in CI or before delivering a change

```
make test && make test-steps-browser && make test-e2e-tutorials-browser && make test-e2e-tutorials-text
```

`make test` runs the unit tests, every standalone test and the four
tutorials on the Erlang backend, and every gate (CI runs it). `make
test-steps-browser` runs the standalone tests in the browser, and the
last two the four tutorials in the browser and the terminal UI, against
the Erlang backend the screens use.