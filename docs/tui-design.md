# The text user interface

The TUI (`tui/`) is the web front end itself, in a terminal. It has no
screens, forms or components of its own: it is every `+page.svelte` in
`frontend/src/routes` and the `+layout.svelte` around them, the same
source the browser runs, compiled for a terminal renderer instead of
the DOM. Each page shows the same text in the same places as in the
browser: a fieldset's legend sits in its top border, a field's label in
the top edge of its box, the menus, tables and grids lie out as they do
on the web page, all drawn with box-drawing characters. What the web
app does, the TUI does, because it is the same code.

## Running it

`make backend` starts the backend; `make text-frontend` builds the TUI
and starts it in the current terminal (it needs the terminal's own
input and output, so it is never part of `dev`/`dev-verbose`). The web
front end's target is `make web-frontend` (`make frontend` is an
alias). `make test-e2e-tutorial-text` runs the tutorial through the TUI
(below).

The TUI opens on `/`, which the layout sends on to the login page, as
in a browser.

## The renderer

The pages are drawn by **svelterm** (`@svelterm/core`), a terminal
renderer for Svelte: it lays out the page's elements with the page's
own CSS (flex, grid, tables, borders, padding) in character cells and
paints them in the terminal, redrawing only what changed. It needs
Svelte compiled for a custom renderer, which Svelte's
`svelte-custom-renderer` branch adds.

`make tui-renderer` builds both into `tui/.vendor/` (not kept in git):
it clones Svelte's branch and svelterm at fixed commits (the
`SVELTE_RENDERER_*` and `SVELTERM_*` variables in the Makefile), applies
this project's patches, `tui/vendor/svelte.patch` and
`tui/vendor/svelterm.patch`, and builds them. It runs again whenever a
patch changes. A change to the renderer is made in
`tui/.vendor/svelterm` (or `tui/.vendor/svelte`) and kept by writing
the patch again (`git diff > ../../vendor/svelterm.patch` there).

### What the Svelte patch adds

- `bind:value`, `bind:checked`, `bind:group` and `bind:this` on a
  custom renderer's elements (the branch compiled none of them).
- `{@html …}`, parsed into the renderer's own elements.
- A binding's listener runs before the element's own `onchange` or
  `oninput`, so a handler sees the value already bound, as in the DOM;
  a bound select keeps its value when its options are drawn again, as
  a browser's select does.
- `<svelte:head>`, transitions, `animate:` and actions (`use:`) are
  accepted and do nothing: a terminal has no document head, no
  animation between frames, and no DOM for an action to work on.

### The terminal's size

`tui/src/main.ts` takes `--size COLSxLINES` (264x72 when not given;
`make text-frontend SIZE=…`). At start, if the terminal is another
size, it asks the terminal to be that size with xterm's window escape
(`CSI 8 ; lines ; columns t`), and on the way out asks it back to the
size it had. A terminal that can resize does; one of a fixed size (a
text console, a terminal with window operations turned off) ignores the
escape. Either way the pages are laid out to the size the terminal
really has (`process.stdout.columns` and `rows`), and again at once
whenever it changes (`SIGWINCH`, stdout's `resize` event); a page longer
than the terminal scrolls. Nothing else changes the window: the program
does not maximise it. The tests and the manual's pictures use a
terminal of 264 by 72 (`TERMINAL_SIZE`).

### What the svelterm patch adds

The page's CSS is in browser units, so the patch maps them to cells: a
cell is 7 pixels across and 16 down, `rem` and `em` are 16 pixels, and
`vw`/`vh` are the terminal's size. A border is drawn with box-drawing
characters (rounded where the CSS has a `border-radius`), and a
`<legend>` in its fieldset's top border. Beyond that it makes svelterm
lay out what the web's pages use as a browser does: flex basis, grow
and shrink (an item stretched across a row keeps the width it grew to
when it is laid out again at its stretched height), definite and
minimum sizes, auto margins (told apart from a margin of -1 cell,
which is an ordinary margin), negative margins (a flex item pulled up
one row, as each page's titled box is so its title sits on the bar
above, grows by that row, so it still ends where the menu beside it
does: a flex item's box is its flexed size less its margins along the
axis), grids with
`repeat(auto-fit, minmax(…))`, tables sized to their content and to
`width: 100%`, shrink-to-fit boxes, `text-align` (`start`, `end`),
bold from `font-weight: 600`, inline elements, inputs 20 characters
wide by default, placeholders. A box that clips what overflows it
(`overflow: auto`, as the org chart's canvas) clips its children's
borders as well as their text. Content that overflows a box which does
not clip it (the layout's `min-height: 100vh` shell, for one) is
painted and can be clicked, as in a browser. An element laid out
again in the space it had before (as measuring flex items, a table's
columns and shrink-to-fit boxes does, one level inside another) is
not laid out again: the boxes its first layout made are put back where
it now is, so a page of thousands of elements (the Structured Editor's
tree) is laid out in a moment, not in minutes; restyling a few
elements finds the CSS custom properties of those elements only, not
of the whole page.

And it gives the pages the browser they were written for:

- **Elements**: `querySelector`/`querySelectorAll`, `matches`,
  `closest`, `contains`, `tagName`, `dataset`, attributes,
  `focus`/`blur`/`click`, `addEventListener`, `getBoundingClientRect`
  (in browser pixels, on the screen), `scrollIntoView` (down and
  across).
- **Events**: `currentTarget`, `key` and its modifiers, `detail`,
  `stopImmediatePropagation`; `focusin`/`focusout`.
- **document and window**: `document.activeElement`, `body`,
  `getElementById`, `querySelector`, `createElement`,
  `elementFromPoint`, `addEventListener`; `requestAnimationFrame`,
  `requestIdleCallback`, `matchMedia`, `innerWidth`/`innerHeight`.
- **Dialogs**: `alert`, `confirm` and `prompt` stop the page, as a
  browser's do, and show a box over it ("localhost says"): Enter is OK,
  Escape is Cancel.
- **Keys**, in the browser's order: `keydown` first, then its default
  action: Tab and Shift+Tab move the focus in document order (an
  element with a negative `tabindex` is never a stop), Enter submits a
  form from one of its fields or activates a button or link, Space
  toggles a checkbox, ↑/↓ change a focused select (Home and End choose
  its first and last option), and typed text goes
  into the focused field; typing in a focused select chooses the option
  whose text is what was typed, else the first whose text starts with it. Several keys arriving in one
  read (typed quickly) are taken one at a time, each in a task of its
  own, as a browser dispatches each key event, so what one key changed
  on the page settles before the next; mouse events and pastes take
  their turn in the same order. A paste (the terminal's bracketed
  paste) goes into the focused field as one input, replacing the text
  selected (Shift with the arrows, Home or End selects); a character outside
  ASCII (é, א) is a key like any other; the arrows are read in either
  of the terminal's encodings (`ESC [ B` and `ESC O B`).
- **The mouse**: a click focuses what it lands on and clicks it (a
  link, a button, a checkbox, a select), as in a browser; the wheel,
  PageUp and PageDown scroll.
- **Downloads**: a link with `download` saves its file, under that
  name, in the folder the TUI was started in.

## The TUI's own code

```
tui/
  package.json      # the build (rolldown) and @microsoft/tui-test
  build.mjs         # bundles the web's pages for svelterm: tui/dist/app.mjs
  src/
    main.ts         # storage, console, window and location; runs App
    App.svelte      # the layout, and the page for the URL
    router.svelte.ts  # the URL, and going to another
    app/            # SvelteKit's $app/environment, $app/navigation, $app/stores
  vendor/           # the renderer patches (above)
```

`build.mjs` compiles every `.svelte` file with Svelte's
`customRenderer` option (`@svelterm/core`), runs `.svelte.ts` modules
through Svelte's module compiler, gives each stylesheet to svelterm,
resolves `$lib` to `frontend/src/lib` and `$app/*` to `tui/src/app`,
and writes one file, `tui/dist/app.mjs`. Its `virtual:routes` module
lists every page by its route.

What SvelteKit gives a page in a browser, the TUI gives it:

- **Routing**: `App.svelte` finds the page for the URL (a `[param]`
  route sets `$page.params`), inside the layout, and makes it anew when
  the URL changes; `goto` (`$app/navigation`) and a click on a link to
  one of the app's pages change the URL (`router.svelte.ts`). A new page
  starts at its top.
- **`$app/environment`**: `browser` is true, since the pages run their
  browser code.
- **Storage**: `localStorage` (the chosen business, the display
  language) is kept in `~/.sql-ledger-ts-tui/local-storage.json`;
  `sessionStorage` (the login) lasts as long as the TUI runs, as a
  browser tab's does.
- **The console**: what a page logs, and any error nothing caught, is
  appended to `~/.sql-ledger-ts-tui/console.log`, where a browser's
  console would show it; the page carries on, as in a browser.

## Testing: the terminal page

`backend/scripts/step-runner.ts`'s `--path text` runs each step as
`--path ui` does, with the same `screens.csv` rows and selectors, in
the TUI instead of a browser (*Testing: The Test-Runner*, "`--path
text`"). `backend/scripts/terminal-page.ts` gives `runStepViaUi` the
part of Playwright's `Page` and `Locator` it uses:

- It starts the built TUI in a terminal of its own, 264 columns by 72
  lines (`TERMINAL_SIZE`) (`@microsoft/tui-test`, a real terminal emulator) with
  `SVELTERM_DEBUG_PORT` set, so svelterm serves its debug protocol, as a
  browser serves its debugging protocol to Playwright.
- It finds elements with that protocol: `DOM.locate` takes a
  Playwright selector (CSS with `:has()`, `:has-text()`, `:text-is()`
  and `:visible`, `text=`, `role=`, `nth=`, steps joined by `>>`), and
  `DOM.describe` gives an element's text, value, state, options and
  place on the screen. `main.ts` adds a `Page` domain: the URL,
  going to a URL, and an item of `sessionStorage`.
- It acts as a person does, in the terminal: a click is a mouse click
  in the middle of the element (scrolled onto the screen first), a
  field is filled by typing into it, a select's option chosen with ↓, a
  checkbox toggled with Space. A dialog the action opens is answered
  OK, as the ui path accepts every dialog. After each it waits until
  the screen stops changing (`Screen.settle`).

A step that fails leaves the terminal's text in
`/tmp/step-runner-failures/text/<step>.txt`. With
`STEP_RUNNER_TEXT_SCREENS` set to a folder, a step's screenshot is the
terminal's text, in that folder, named as the screenshot is.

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

## What the terminal cannot show

- Pictures drawn as SVG (the org chart's connecting lines) and images
  are not drawn.
- A date field shows and takes its value as `YYYY-MM-DD`; there is no
  date picker.
- Right-to-left languages (Hebrew, Arabic) are laid out left to right.
- Transitions and animations do not run; the page is drawn in its
  final state.
- Nothing is dragged: the pivot screens' axis chooser takes its fields
  by clicking them, as it also does in a browser.
- `window.print` (the statement's Print button) does nothing.
