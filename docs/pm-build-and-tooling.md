# Build, Run & Tooling

## The Makefile — the single entry point for everyday work

| Target | What it does |
|---|---|
| `make install` | Installs every workspace's packages (`$(RUN_INSTALL)`) and enables the commit hook (`git config core.hooksPath githooks`) |
| `make clean` | Removes `node_modules`, the lockfiles, `frontend/.svelte-kit`, the built PDFs and the assembled manuals |
| `make dev` | Starts backend (`:3001`) and frontend (`:5173`) together, one `Ctrl+C` stops both |
| `make web-frontend` / `make frontend` | The browser (SvelteKit) frontend alone |
| `make text-frontend` | The terminal UI (`tui/`: the web front end's own pages, rendered in the terminal by svelterm), built and run in the current terminal, so not part of `dev` (`docs/tui-design.md`) |
| `make manual-terminal` | The User Manual's part on the terminal UI on its own, `sql-ledger-ts_The_Terminal.pdf`: Chapter 7 and Chapters 3b, 4b and 5b, from the pictures of the terminal the three `tutorial-section-user-manual-*-tui` targets draw (any missing, by running its chapter's target first) |
| `make terminal-pictures` | Every picture of the terminal the chapters show (`manual-images-*-tui/x.png`): for each tutorial with one missing, runs its `tutorial-section-user-manual-*-tui` target once, which draws all of that tutorial's; `make manual` and `make manual-terminal` run it first |
| `make tui-renderer` | The terminal UI's renderer, Svelte's custom-renderer branch and svelterm at fixed commits with `tui/vendor/*.patch` applied, built into `tui/.vendor/`; made again when a patch changes (`docs/tui-design.md`, "The renderer") |
| `make test` | `make test-unit`, the standalone tests and tutorials on the Erlang backend (`make test-steps-erlang`), then `make check-manual` ("Gates", below) |
| `make test-unit` | The unit tests in six levels, `test-unit-gates`, `test-unit-frontend`, `test-unit-store`, `test-unit-core-erlang`, `test-unit-core` and `test-unit-calls`, each depending on the one before (*Testing: Unit*, "Levels") |
| `make core-erlang` | Compiles the core in Erlang (`core/core.erl`) into `core/ebin/`, first fetching and building esqlite (`core/fetch_deps.sh`) when it is not there (*The Core Middleware*, "The core in Erlang") |
| `make test-steps` / `make test-steps-browser` | The standalone tests in `shared-fixtures/tests/`, through the backend's frontend API (an Erlang backend started for each) or in the browser, each on a fresh database (`scripts/run-step-tests.ts`; `TEST=a,b` runs only those) — see the Testing: E2E chapter, "Standalone tests" |
| `make test-e2e-tutorials` | The Retail, Manufacturing, Project Builder and Border Trading fixtures on the API path: every step through the frontend API of an Erlang backend the step runner starts for itself (*The Core Middleware*, "Running it") |
| `make test-e2e-tutorial-text` | Builds the terminal UI and runs the tutorial through it (*Testing: The Test-Runner*, "`--path text` — driving the terminal UI") |
| `make reset-db` | Stops a running backend and deletes `backend/data/core.sqlite`; the core installs itself afresh when it is next opened |
| `make verify-fresh` | `reset-db`, then `make test` |
| `make manual` / `make programmer-manual` / `make historical-manual` | Builds the User Manual / this Programmer's Manual / the Historical Design & Decision Log, each from its own source chapters via pandoc + xelatex |
| `make source-reference` | A reference of the source, generated (`scripts/source-reference.ts`): every function, type and exported variable by file (common, then backend, then frontend), with an include graph, a call-graph summary and an index |
| `make tutorial-section-user-manual` | The User Manual's Chapter 3 alone, as a PDF, with screenshots from `test-e2e-tutorial-browser` |
| `make tutorial-section-user-manual-tui` / `make tutorial-section-user-manual-manufacturing-tui` / `make tutorial-section-user-manual-project-builder-tui` | Chapters 3, 4 and 5 in the terminal (3b, 4b, 5b), as PDFs: the API-path tutorial, then `backend/scripts/capture-tui-transcripts.ts`, `capture-manufacturing-tui-transcripts.ts` or `capture-project-builder-tui-transcripts.ts` driving the built terminal UI as the step runner's text path does (`capture-tui.ts`: each screen as it opens, and with a capture's `then`, again after that is done), each screen's text written to `x.txt` and drawn, a character to a cell, its line drawing as solid lines with rounded corners, as `x.png`, which the chapter shows as a numbered, titled figure |
| `make screens-inventory` | Regenerates `docs/screens-inventory.md` from the live frontend route tree |
| `make function-inventory` / `make check-function-inventory` | Regenerates / checks `docs/function-inventory.md` against the live backend source |
| `make traceability` / `make check-traceability` | Writes / checks `docs/traceability-matrix.md`, each requirement of the Functional Specification and the tests that verify it (*Quality and Change Control*, "Requirements and their tests") |
| `make servers-status` / `make ensure-servers` / `make stop-servers` | Dev-server lifecycle management, see below |

### Analysis, generation and one-off targets

| Target | What it does |
|---|---|
| `make untrack FILE=…` | Stops git tracking a file that should have been ignored, keeps it on disk, and commits that. |
| `make release` | Refuses while anything is uncommitted; otherwise pushes `main` and writes `dist/sql-ledger-ts-<commit>.zip` of the committed files (`git archive`). |
| `make test-one TEST=…` | Only the backend tests whose title contains `TEST`. A test file's tests share its database, so a test that fails alone may need the whole file. |
| `make load-translations-api` / `make load-translations-ui` | Reset the database and load every translation in `shared-fixtures/translations-steps.csv` into the application's vocabulary through the step runner, on the API path or through the browser. |
| `make manual-diagrams` | Render every `docs/diagrams/*.mmd` to SVG with `mmdc`. |
| `make call-graph` | Every exported backend function and how often it is called (`scripts/call-graph.ts`). |
| `make svelte-call-trace` | Which backend calls each screen makes, on load or on interaction (`scripts/svelte-call-trace.ts`). |
| `make find-symbols PATTERN=…` | Declarations, SQL objects, screens and manual headings whose name matches. |
| `make find-uses NAMES=a,b` or `PATTERN=…` | How many lines and files reference those names, by area: the reach of a rename. |
| `make explain-function NAME=…` | Every reference the compiler found for one function, behind its function-inventory entry. |
| `make rename-identifiers MAP=renames/….txt` | Applies a rename map by whole-word replacement; refuses a new name that already exists; `DRY=1` previews. |
| `make comment-out-functions FILE=… NAMES=…` | Comments out named unreferenced functions, with a marker pointing at `docs/unused-functions.md`; `DRY=1` previews. |
| `make measure-comments` / `make show-comments FILE=…` | Count code comments per file and how many point at the manual; list one file's comment lines. |
| `make strip-comments FILE=… DOC=…` | Removes a file's whole-line comments once its explanation is in the named chapter, checking the code is unchanged; `DRY=1` previews. |
| `make analyze-classification` | Writes `docs/classification-neutrality-analysis.md`: where the code treats one suggested hierarchy specially. |
| `make analyze-vocabulary` | Writes `docs/naming-vocabulary-analysis.md`: which words the code uses per concept. |
| `make check-node-refs` | Lists every `node` in the Makefile, to catch a script run that ignores `RUNTIME`. |
| `make check-test-docs` | Fails when a test's title is not in the manual (below). |

## Backend and frontend tests

`backend/test/*.test.ts` and `frontend/test/*.test.ts` use Node's
`node:test` and `node:assert/strict`, run by `$(RUN_TEST)` (`npx tsx
--test` by default). The frontend tests check plain TypeScript (the
journal grid, the entity tree, formatting), not rendered components;
the pages are tested by the step runner in the browser.

## Browser tests — the step runner, never a spec file

Every test of the running app is a step-runner data file: a tutorial
(`shared-fixtures/*-steps.csv`) or a standalone test
(`shared-fixtures/tests/*.csv`), each building its own business on a
fresh database (*Testing*, "Standalone tests"). In the browser
(`--path ui`) the runner drives Chromium through the `playwright`
library, a dependency of `backend/`; there is no Playwright test
runner, no spec file and no `e2e/` directory, and `check-step-tests`
keeps it so.

When a browser step fails, the runner saves a picture and the page's
text in `/tmp/step-runner-failures/` (*Testing*, "The CLI"): look there
first.

## Testing the terminal frontend

The step runner's `--path text` runs each step as `--path ui` does, in
the terminal UI instead of a browser, through `@microsoft/tui-test`
and svelterm's debug protocol (*Testing: The Test-Runner*, "`--path
text` — driving the terminal UI"). `docs/tui-design.md` describes the
terminal UI.

## This project ships no Python and no stray TypeScript/Playwright loaders

`make check-no-python` fails on any `.py` file, or any build file
that invokes python; part of `make check-manual`. All data loading
goes through the step runner (see the Testing: E2E chapter) — no
other `.ts` or raw Playwright script loads data anywhere in this
application.

## Dev-server lifecycle management

`make servers-status`, `make ensure-servers` and `make stop-servers`
keep one pid file a server (`/tmp/sql-ledger-ts-pids/`). A server
counts as up when its pid is alive (`kill -0`) and it answers (`curl
-sf --data-binary getHealth http://localhost:3001/api/call` for the backend, the root page
for the frontend). `ensure-servers` starts only the servers that are
not up, with `setsid nohup … &` so they outlive the recipe; the
screenshot targets depend on it, so consecutive runs reuse the servers.

`stop-servers` kills each server's process group (`kill -- -$PID`;
`setsid` made it a group leader), so the backend's Erlang runtime and
the frontend's child processes go too, then whatever still listens on
port 3001 (`fuser -k 3001/tcp`, so a backend a script started on a port
of its own is left alone) and `scripts/safe-pkill.sh "vite dev"`, which
never matches the recipe's own shell.

## Gates: the manual and the code may not differ

`make check-manual` runs every gate below and reports each failure by
name, so one failing gate never hides another. It runs in three places,
so a difference between the Programmer's Manual and the code cannot be
committed, pushed or merged unnoticed:

- at the end of `make test` (and so of `make verify-fresh`);
- before every commit, in `githooks/pre-commit`, which `make install`
  enables (`git config core.hooksPath githooks`);
- on every push and pull request, in `.github/workflows/check.yml`
  (`make install` and `make test`; and beside it a second job, `browser`,
  which installs Playwright's Chromium and runs every standalone test in
  the browser, `make test-steps-browser`, its screens' checks included).

`make test` runs the unit tests (`make test-unit`), every standalone
test and the four tutorials on the Erlang backend, checking every
posting rule was posted (`make test-steps-erlang`), with the backend
logging every call made (`CALLS_LOG`; its folder made when missing,
a write that fails failing the call), checks every call was made or is
listed as not tested yet (`make check-calls-tested LOG=…`), type-checks
the generated front end (`make check-frontend`), then `make
check-manual`.

None of them has a baseline or an exception list: each gate passes only
when the manual and the code agree.

| Gate | What it enforces |
|---|---|
| `check-docs-coverage` | Every exported backend function and constant, Makefile target and frontend route is described in the manual. A name that occurs only in a generated section (the function inventory, the screens inventory) or only in a test title does not count. |
| `check-docs-staleness` | Everything the manual names exists. A file path with a directory names a real file (the whole path, or its tail); an HTTP route is the backend's one mount (`/api/call`); every code-shaped name in backticks (camelCase, PascalCase, snake_case) occurs in some tracked source file outside its comments. |
| `check-test-docs` | Every test is listed in the manual: the TypeScript unit tests and the step runner's standalone tests (by file name). Every test the manual lists as `- "title" (`file`)` exists in that file. |
| `check-function-inventory` | `docs/function-inventory.md` matches the code (`make function-inventory` regenerates it). |
| `check-cycles` | The backend's import cycles are exactly the ones listed under "Import cycles" below. |
| `check-schema-table-count` | No table but the core's three (see "The three tables" below). |
| `check-unused` | `noUnusedLocals` (`TS6133` only) over `backend/entities/`, `backend/test/` and the step runner, via `backend/tsconfig.unused.json`. A name prefixed `_` is exempt by TypeScript design. |
| `check-no-python` | No `.py` file, and no build file that invokes python. |
| `check-calls-tested` | Every call the backend serves is made by a test, or listed as not tested yet in *Testing: End to End*, "Every call tested" (`scripts/check-calls-tested.mts`): here by the tests that name it; in `make test`, by the calls the backend logged (`CALLS_LOG`, `backend/data/calls-used.log`), the list only shrinking. |
| `check-traceability` | Every requirement numbered in *Functional Specification* is verified by a test that always runs; every test cites only requirements there are; every section is numbered or in the backlog; the traceability matrix (docs/traceability-matrix.md) is as `make traceability` writes it (`scripts/check-traceability.mts`, `scripts/traceability.ts`; its tests, `scripts/check-traceability.test.ts`). |
| `check-defects` | Every entry of the defect register (*Quality and Change Control*, "The defect register") has all its parts, says how its test was seen to fail, and names a test, `D-<n>: …`, that is a plain `test(…)` at the top of the file it names and is never skipped; and every test, `it` or `describe` named `D-<n>: …` has an entry. Each fixed or closed entry has its reporter told, is verified by its reporter (the owner, for one the developer found) before it is closed, and is in the notice it names in docs/notices.md, an emergency fix notice if it is critical. The test files are parsed with TypeScript (`scripts/check-defects.mts`, `scripts/defects.ts`; its tests, `scripts/check-defects.test.ts`). |
| `check-specs` | The two specifications, `docs/spec-functional.md` (what the system does) and `docs/spec-implementation.md` (how it is built), name every route and posting rule, and every call, Makefile target, kind and posting rule, as read from `application/application.entities` and the Makefile (`scripts/check-specs.ts`). |
| `check-step-tests` | No Playwright spec (`*.spec.ts`) and no use of `@playwright/test`; every page of the app is opened by `shared-fixtures/tests/every-page-opens.csv`, and every page it opens exists (`scripts/check-step-tests.ts`; it runs `make generate` first, as some pages are generated). |
| `check-manual-pictures` | Every picture a chapter shows is taken by a test or tutorial's screenshot column (`scripts/manual-pictures.ts check`). |
| `check-translations` | Every menu, screen and frontend text has a translation in every language, English included (*Translations*). |
| `check-hierarchy-names` | No hierarchy a business names for itself (the fixtures' Division, Category, Size, ...) is a string literal in the code (*Domain Concepts*, "No hierarchy name is in the code"). |
| `check-unit-levels` | Every unit test file is in exactly one level of `make test-unit` (`scripts/check-unit-levels.ts`). |
| `check-backend-types` | `backend/entities`, `shared-fixtures` and every script in `backend/scripts` type-check (`tsc --noEmit`, then `tsc -p backend/tsconfig.scripts.json`, which also allows `.ts` import paths as tsx does). A script that calls something the core no longer has fails here. |

Other checks, not part of `check-manual`:

| Check | What it does |
|---|---|
| `check-frontend` | `svelte-check` across every `.svelte` file. |

`backend/test/` is type-checked only for unused names (`check-unused`).

## The three tables

The database (`backend/data/core.sqlite`) has three tables, all made by
the core (`core/core.erl`): `entities`, which holds every thing and
every relation of a thing, and the journal, `journal` (an entry and its
date) and `journal_line` (the entry, the account and the amount).
Everything else is an entity or a relation (*The Core Middleware*, "The
design in one page"); a staged entry, an invoice, a contact's details are
all entities. `make check-schema-table-count` reads every `CREATE TABLE`
in the tracked SQL, Erlang and entities tooling (`backend/entities/store.ts`,
the same three in memory) and fails on any other table.

## Multi-Runtime Support (bun / node / deno)

`RUNTIME` (default `node`) picks the commands every target uses:

```
make test                  # node
make test RUNTIME=bun
make test RUNTIME=deno
```

| | `RUN_INSTALL` | `RUN_SCRIPT` | `RUN_NPM_SCRIPT` | `RUN_BINARY` | `RUN_TEST` |
|---|---|---|---|---|---|
| node | `npm install` | `npx tsx` | `npm run` | `npx` | `npx tsx --test` |
| bun | `bun install` | `bun` | `bun run` | `bun x` | `bun test --timeout 20000` |
| deno | `deno install --allow-scripts` | `deno run -A --no-check` | `deno task` | `scripts/deno-run-bin.sh` | `deno test -A --no-check` |

A target runs a script, a binary or a package script only through these
variables. The exception is the terminal UI, whose build and program
run on node whatever `RUNTIME` is (`tui/package.json`), as its renderer
is built for node.

Two modules hide the differences:

- **`backend/entities/sqlite-runtime.ts`** exports `Database`: `bun:sqlite`
  under bun, `better-sqlite3` under node and deno. `better-sqlite3`'s
  `.transaction()` behaves as `bun:sqlite`'s, so no adapter is needed
  for it.
- **`backend/test/test-runtime.ts`** gives the tests `test`, `before`
  and `after`: `node:test` under node and deno, `bun:test` under bun.

Under bun, the backend tests get a 20-second timeout, longer than bun's
default 5 seconds. Under deno, every command passes `--no-check`:
`check-backend-types` is the type check. `make test` calls `$(RUN_TEST)`
directly rather than through `deno task`, which type-checks too.
`scripts/deno-run-bin.sh` finds a package's binary in `node_modules`
for `RUN_BINARY`, because `deno run npm:<pkg>` needs the name as one
token. Playwright does not run under deno (it rejects deno's
`process.version`), so the browser targets need `RUNTIME=node` or
`bun`.

### Import cycles

`make check-cycles` (`scripts/check-cycles.ts`) finds every group of
the backend's TypeScript files (`backend/entities`, `backend/scripts`)
that import each other in a ring (`import type` is left
out, since it is erased at run time). The groups below are the ones
there are; the check fails on a group not listed here, and on a listed
group that is no longer a cycle.

There are none: the entities tooling imports downwards only
(`sqlite-runtime.ts`, `store.ts`, `entities-text.ts`), and the step
runner's scripts import each other only for types (erased).
