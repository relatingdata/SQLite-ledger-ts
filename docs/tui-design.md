# The text user interface

The TUI (`tui/`) is a second client of the same backend as the web app,
in the terminal. Its screens are generated from the same descriptions
as the web's (docs/pm-application-config.md, "One description, two
front ends"): each route's screen is one of the forms in `tui/src/forms`
(`TransactionForm.svelte`, `ReportForm.svelte`, `FormsForm.svelte`,
`ReviewForm.svelte`, `PivotForm.svelte`, `ListForm.svelte`), one per
template, given the screen's description, and every action, choice, total and
report is the web's own `frontend/src/lib/screen-runtime.ts`. No screen
is hand-written: the TUI's own code is its shell (`App.svelte`), its
saved session, the forms, and the components they share
(`tui/src/components`: the panel, the text input, the typed lists).

## Running it

`make backend` starts the backend; `make text-frontend` starts the TUI
against it, in its own terminal (it needs real stdin and stdout, so it
is never part of `dev`/`dev-verbose`). The web frontend's target is
`make web-frontend` (`make frontend` is an alias). `make
test-e2e-tutorial-text` drives the TUI through the tutorial's first
sixteen steps (below), reseeding the database and starting the backend
first.

The TUI logs in through the generated login page, which sets the web's
own `auth` (the token and user) and the session page its `session`
(business, ledger, language) in `frontend/src/lib/state.svelte.ts`.
`tui/src/session.ts` keeps both in `~/.sql-ledger-ts-tui/session.json`
whenever a screen goes to another route, and sets them again when the
TUI starts, so a second run starts where the last left off.

## Screens and keys

The TUI starts on the login page with no saved session, on the session
page (business, ledger, language) with no business chosen, and on the
Menu otherwise. The Menu is the generated `/menu` screen: the live menu
(`getMenuTree`), its sections, then, Enter on one, its links (Escape
back to the sections); a link whose route has a screen opens it, any
other says under the screen that the TUI has none for it yet. Below the
sections, "Switch business, ledger or language" opens the session page.
A screen's action that goes to a route opens that route's screen (the
home page, `/`, is the Menu), and Escape goes back to the Menu.

A screen is a column of stops: a parameter, a field, a section's
button, a list, a Lines section's rows, a screen's tabs, a records
list, a grid's row, the typed lists of a section's `Uses`, the commands
of listed records.

| Key | Meaning |
|---|---|
| ↓ / Enter | The next stop; on a list or a button, Enter chooses or runs it |
| ↑ | The previous stop |
| I | Add: a new line, a tree's member or group, a Pick's Insert form, a record, a typed list's entry |
| Delete | Remove: the line, member, group, box, record or entry picked |
| Escape | Back: out of a line being added, a menu section, or to the Menu |
| Ctrl+C | Quit |

A typed field holding a value is cleared when reached, so what is
typed replaces it; left blank, it keeps that value ("blank keeps …").
A list shows its choices while it has the focus, and its value
otherwise.

## Theme: porting the web app's own color tokens

`frontend/src/lib/app.css`'s real, named tokens — not an invented, separate
TUI palette:

| Token | Hex | Web role | TUI role |
|---|---|---|---|
| `--ink` | `#1e2430` | primary text | primary foreground |
| `--ink-soft` | `#5a6472` | secondary text | dim/secondary foreground |
| `--paper` | `#ffffff` | page background | (terminal default background — not forced; see below) |
| `--paper-raised` | `#f7f8fa` | raised panel background | selected-row background (lightest) |
| `--paper-dim` | `#f9f5ec` | subtle warm panel tint | focused-field background |
| `--rule` | `#e2e5ea` | hairline borders | box-drawing borders, inactive |
| `--rule-strong` | `#c7ccd4` | emphasized borders | box-drawing borders, active panel |
| `--brass` | `#a9812f` | the app's own accent (links, active state) | selection highlight, focused-row accent, headings |
| `--brass-dark` | `#8a6a24` | hover/pressed brass | pressed/confirmed state (e.g. "posted") |

`tui/src/theme.ts` exports these as plain hex strings, which sveltui's
`<Text color=…>` draws in 24-bit color where the terminal supports it.

One deliberate departure from the literal web palette: the TUI does
**not** force `--paper`'s white as the terminal background. A terminal's
own background (often dark) is the person's own, standing preference,
the same way their OS theme is; forcing white would fight it on every dark
terminal. Foreground colors (ink/brass/rule) carry the app's identity;
background stays whatever the terminal already is, with `--paper-raised`/
`--paper-dim` used only as relative (lighter-than-surrounding) highlight
states, not literal hex fills, so they read correctly on light or dark
terminals alike.

### Running on Svelte 5.56

sveltui 0.1.7 is its latest release. It starts its root with
`$effect.root` and calls the root component itself, bypassing Svelte's
own `mount()`. Five things need doing, three of them from Svelte 5.56
on, and `tui/src/cli.ts` does them before handing the root to sveltui:

- Svelte initialises its DOM operations only inside its own `mount()`,
  so the empty component `tui/src/components/Nothing.svelte` is mounted
  once into a detached element, and unmounted at once.
- A component appends its nodes before an anchor, which sveltui never
  passes, so the root `App` is called with a comment anchor in a
  detached element. sveltui draws from its own state, not from these
  nodes.
- sveltui keeps each component in a numbered slot and hands a destroyed
  component's slot to the next component created. On Svelte 5.56 the
  component given a reused slot is not drawn: after a screen change,
  rows of a list went missing (the Menu without "Accounts Payable", a
  section without its first item). `cli.ts` replaces sveltui's free list
  with one that stays empty, so every component gets a new slot. With
  slots never reused, the list rows draw.
- sveltui's `mount` registers an Escape handler, which clears sveltui's
  own focus, ahead of every screen's handler, and that handler consumes
  the key: no screen ever saw Escape. The TUI does not use sveltui's
  focus (each screen passes `focused` itself), so `cli.ts` leaves that
  one registration out while `mount` runs.
- sveltui reads each chunk of terminal input as one key. Keys pressed
  while a screen is busy (Customers parsing the entity tree) arrive
  together in one chunk: six Escapes came as `"\x1b\x1b\x1b\x1b\x1b\x1b"`,
  which matches no key. `cli.ts` splits each chunk into its keys
  (`splitKeys`: an escape sequence, a lone Escape, or one character)
  before sveltui sees it.

One problem has no workaround in `cli.ts`: content that appears inside
a Panel that stays mounted is placed after the Panel's other content
and draws as a blank row. A Panel created whole draws correctly, so
`FormsForm.svelte` keeps its Panel in `{#key layout}`, `layout` naming
everything whose rows come or go (the stops, the sections shown, the
line being added, the tab), and creates it again whenever that
changes. Its rows are keyed by the stop's name, not the stop object,
so rows that stay are not created again when the screen's data
reloads.

Pinning an older Svelte does not help: releases up to 5.56.0 cannot
compile sveltui's TypeScript.

### A saved session the backend no longer accepts

The TUI keeps its session in `~/.sql-ledger-ts-tui/session.json`. When
the backend refuses that session's token (an old token, a business
since removed), the web's API client clears `auth` on the 401, and the
TUI goes back to its login screen. `make test-e2e-tutorial-text` removes the
file first, so every run starts at the login screen.

## Architecture

```
tui/
  package.json           # workspace member, alongside backend/frontend/e2e
  sveltui-build          # compiles src/ and the web's shared modules (WEB_LIB)
  src/
    cli.ts               # start-up: the sveltui workarounds, then App
    theme.ts             # the token table above
    session.ts           # the web's auth and session, kept in ~/.sql-ledger-ts-tui/session.json
    App.svelte           # which screen shows, by the web's route
    generated/           # one screen per route, from application.entities (make generate)
    forms/
      TransactionForm.svelte  # the transaction template
      ReportForm.svelte       # the report and drill templates
      FormsForm.svelte        # the forms template: parameters, states, sections
    components/
      Panel.svelte, TextInput.svelte
```

Built with **sveltui** (Svelte for terminals), so a generated screen is a
Svelte component like the web's, sharing the web's
`frontend/src/lib/screen-runtime.ts` for everything a screen does. A
screen's action that goes to a route opens that route's screen: the
login page goes to the session page, the session page to the Menu.

## Testing: the generic text driver

There is no hand-written TUI test. `backend/scripts/step-runner.ts`'s
`--path text` (`runStepViaText`) drives the built TUI through
`@microsoft/tui-test`, a terminal-testing library built on a real
terminal emulator, from the same `screens.csv` rows and fixtures as the
api and ui paths, with no per-screen code. Its keystroke helpers
(`press`, `typeAndEnter`, `findItemByText`, `navigateMenuGenerically`,
`openScreenGenerically`, `openSessionScreen`) are in
`backend/scripts/text-driver-helpers.ts`. Text is typed one key per
`press()`, each followed by a short pause, so keys never arrive
together.

- **Opening the screen**: the Menu's link to the screen's route, found
  by its on-screen text; a screen already open (its title is the link's
  label) stays open, as the ui path stays on a page already at its
  route, so lines added by one step are there for the next. The session
  page opens from the Menu's last entry.
- **Fields**: each field with a `field_selector` is driven by its
  `field_type`: text is typed and confirmed with Enter; a select's
  choice is found by its text and chosen with Enter; a blank value
  presses Enter, keeping what is there.
- **Adding**: a step with an `open_selector`, or with no
  `submit_selector`, presses I first.
- **Submitting**: a `submit_selector` naming a button's text is the row
  with that text below the form: Enter passes the fields left (a
  field's own list included) until it is reached, then chooses it.
- **Checking**: a step that writes must change the database (its
  entities, journal entries, lines and staged lines) or it fails. On a
  failure the terminal's text is saved in
  `/tmp/step-runner-failures/text/<step>.txt`.

`make test-e2e-tutorial-text` runs the tutorial's first sixteen steps
this way: Log in, Create Business, Switch Session, the owner's capital
entry (two Stage Journal Line steps and Post Journal Entry), Create
Location, Create Item No Category, Cash Purchase, Cash Sale, the rent
entry and the first trial balance check. From step 17 the tutorial
needs Profit and Loss with its two axes chosen by the web's own
controls, and Close Books and Rollover, whose rows are written for the
web's page.

## Entity-tree inspection: `backend/scripts/inspect-entities.ts`

No general-purpose way to search, filter, or dump a subtree of the
live entity tree existed anywhere in this codebase before this —
every existing caller of `db.getEntityTree()` (`step-runner.ts`'s own
`VERIFY_REGISTRY`, the web frontend's read-only `/setup/tree` screen
and its heavier `/editor` Structured Editor) either does a one-off,
hardcoded `.find()`/`.some()` lookup, or renders the whole, unfiltered
tree. `inspect-entities.ts` is a small, read-only CLI over the real
`getEntityTree()`/`getEntityLinksPointingAt()` primitives
(`backend/src/db.ts`):

```
tsx scripts/inspect-entities.ts tree [--business NAME] [--root NAME] [--depth N]
tsx scripts/inspect-entities.ts search <substring> [--business NAME]
tsx scripts/inspect-entities.ts show <exact-name>
```

`show` prints an entity's parent chain, its direct children, and any
`"<entity> — <linkType>"` records pointing at it via `setEntityLink`
(the Department/Manager tags, for one): where an entity really ended
up, and what points at it.

## What the TUI does differently

- Delete does not ask before deleting where the web asks with a dialog
  (an org chart box, a hierarchy or its value), except in a list
  screen's records list whose description asks (`Confirm`): Delete again
  deletes, Escape cancels.
