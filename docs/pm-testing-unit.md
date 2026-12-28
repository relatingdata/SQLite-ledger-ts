# Testing: Unit, Sanity, and Compile-Level

This chapter covers the tests below the browser: the unit tests, their
fixtures, and the compile and structural checks. The step runner, the
tutorials and the simulations are in *Testing: The Test-Runner*.

## The testing pyramid — pick the lowest level that can prove it

Test a behaviour at the lowest level that can show it:

1. **The core**: the core's four writes and reads in Erlang
   (`core/core_tests.erl`), with no protocol (milliseconds a test).
2. **The frontend API**: requests of the protocol over HTTP to an Erlang
   backend of the test's own, as the step runner's `api` path makes them
   (`core-api.test.ts`, and every standalone test and tutorial).
3. **Browser**: the step runner's `ui` path, which drives the pages with
   Playwright, for what only the screen can show (layout, right-to-left
   mirroring, translations, interactive widgets). There are no
   hand-written Playwright specs (`check-step-tests`).

A scenario tested at more than one level uses the same data: the step
runner's CSV files in `shared-fixtures/` run unchanged on every path.

## The one non-negotiable check every transaction must pass

Every transaction in this application — however entered, whatever
screen or script produced it — must end up posted in the General
Journal, and from there be fully inspectable via the Trial Balance.
This is the single, unifying correctness check for the whole
double-entry design:

- Any action that changes money, stock quantity, or any other
  ledger-tracked fact must post through the established journal
  mechanism (`Instance.post`, which refuses an entry that does not
  balance within each unit) — never a direct table write that never
  reaches a journal line.
- After any transaction, the General Journal must show it, and the
  Trial Balance, run for the relevant ledger/date range, must still
  balance (debits equal credits) and correctly reflect the new
  figures.
- This is the first thing to check when a screen's own "success"
  message is suspected of being misleading — open the General Journal
  and the Trial Balance directly, rather than trusting the originating
  screen's own account of what happened.

## Running the tests

Every chapter lists the tests of what it describes, under "Tests":
each line is a test's title and its file. `make check-test-docs` keeps
those lists true: every test is listed somewhere, and every listed test
exists. What kind of test a line names is told by its file, and so is
how to run it:

| File | Kind | Run by |
|---|---|---|
| `backend/test/*.test.ts`, `backend/scripts/*.test.ts` | backend unit tests, Node's built-in test runner | `make test-unit` (in `make test`), by level (below) |
| `scripts/*.test.ts` | the repository's own gates, on scratch repositories; and the Makefile's own rules, by dry runs | `make test-unit-gates` |
| `frontend/test/*.test.ts` | frontend unit tests (logic, not rendered components) | `make test-unit-frontend` |
| `shared-fixtures/tests/*.csv` | standalone step-runner tests, each on a fresh database | `make test-steps` (in `make test`), `make test-steps-browser`; see *Testing: The Test-Runner*, "Standalone tests" |

`make test` runs `make test-unit`, then the standalone tests without a
browser, then `make check-manual` (*Build, Run & Tooling*, "Gates").
It prints how many tests passed. `make test-one TEST="part of a
title"` runs only the backend tests whose titles hold it.

### Levels

`make test-unit` runs the unit tests in six levels, from the least
code under test to the most. Each level's target depends on the one
before, so `make test-unit-core` runs the first four, and a level
runs only once everything beneath it passes:

| Target | Files (`UNIT_*` in the Makefile) | What they exercise |
|---|---|---|
| `test-unit-gates` | `scripts/check-defects.test.ts`, `scripts/check-traceability.test.ts`, `scripts/makefile.test.ts` | the repository's own gates (`scripts/defects.ts`, `scripts/traceability.ts`), on scratch repositories made for each test; and that each target builds what it runs on a fresh checkout, by a dry run (`make -n -B`); no database, no server |
| `test-unit-frontend` | `frontend/test/format.test.ts`, `journalGrid.test.ts`, `entityTree.test.ts`, `org-chart-layout.test.ts` | pure functions; no database, no server |
| `test-unit-store` | `backend/test/application-config.test.ts` | the entity store and its Lisp form, in memory |
| `test-unit-core-erlang` | `core/core_tests.erl` (eunit) | the core in Erlang: its two stores, four writes and reads (*The Core Middleware*, "The core in Erlang") |
| `test-unit-core` | `backend/test/core-api.test.ts` | the backend's call API over HTTP, on an Erlang backend of its own |
| `test-unit-calls` | `backend/scripts/step-runner.test.ts` | the step runner, through the frontend API, on top of everything above |

`make check-unit-levels` (a manual gate) fails when a test file is in
no level or in more than one, so a new test file must be given its
level.

Unit tests prove one mechanism at a time, against small scenarios built
for it: "an entry must add up to zero within each unit", "stock leaves
first in, first out". A bug that shows only once a large, interrelated
set of data exists is for the tutorials and standalone tests (next
chapter).

## Each test its own database

The backend unit tests are `backend/test/application-config.test.ts`
and `core-api.test.ts`; the step runner's own tests are
`backend/scripts/step-runner.test.ts`. No test reads or writes anything
it did not create:

- `core-api.test.ts` and `step-runner.test.ts` each start an Erlang
  backend of their own (`startErlang`, `backend/scripts/erlang-backend.ts`)
  on a temporary database and a free port, then sign in as `admin` and call the
  protocol as a frontend does.

The order matters for the second kind: a static `import` runs before any
statement, so the core is imported dynamically (`await import(...)`)
after `CORE_DB_PATH` is set.

## Compile-level and sanity checks

```
make check-backend-types     # tsc over backend/entities and every backend script
make check-frontend          # svelte-check over frontend/
make check-unused            # tsc noUnusedLocals over src/, test/ and the step runner
make check-function-inventory
make check-docs-coverage
make check-no-python
make check-cycles            # import cycles are exactly the listed ones
make check-schema-table-count
make knip                    # backend exports nothing imports, files nothing reaches
```

None needs a database, browser or server. `knip` is a report, not a gate: it exits
non-zero while it finds anything. `make check-manual` runs the ones that
are manual gates (*Build, Run & Tooling*, "Gates").
