# Debugging

This chapter is how to go from something wrong to its cause: what the
backend says, how to make one call by hand, how to record what a user
did and replay it on a new database, how to narrow a failing test to
one step, and how to read the database. Each part names the code it
uses; nothing here is a separate tool.

## Start with the version and the logs

- **Which code is running.** `getHealth` (an Open call) replies
  `ok,true,<version>`, the `VERSION` file the backend read when it
  started (`server:version/0`). The frontend compares it with its own
  (`checkVersion`): an older frontend reloads itself; an older backend
  is named in the browser's console, as it needs restarting.
- **The backend's log.** `make dev` prints it in its terminal;
  `make ensure-servers`, which the browser and terminal tests use,
  writes it to `/tmp/sql-ledger-ts-backend.log` and the frontend's to
  `/tmp/sql-ledger-ts-frontend.log`. A call that fails for a reason
  its code did not give (anything but a refusal, a missing thing or a
  missing sign-in) is printed there as `NAME failed:` with the class,
  the reason and the Erlang stack, and replies `error,<reason>` with
  status 500 (`run/5` in `server/server.erl`).
- **A refusal is not a failure.** A call that refuses (`refuse` in its
  code) replies status 400 and its reason, and changes nothing: the
  call's writes are one transaction (`core:transaction/2`).
- **The code is compiled when the backend starts.** `loader:load`
  compiles every Function and Call of `application/application.entities`
  into the module `app`; an error there stops the start, and the
  backend's log names the function. Fix it in the entities, never in
  generated code (`make generate` writes the screens, `api.ts` and
  `screen-runtime.ts` again).

## One call by hand

Every frontend speaks one protocol: a POST to `/api/call` whose first
CSV line is the call's name and its values, each further line one line
of the call (*The backend*, in *The Core Middleware*). So any call
can be made with `curl`:

```bash
curl -s --data-binary 'login,admin,changeme123' http://localhost:3001/api/call
# ok,<token>,…
curl -s -H 'Authorization: Bearer <token>' --data-binary 'whoAmI' http://localhost:3001/api/call
# ok,admin,Global Business,Actual
```

The reply is `ok,…` (a row), `ok` then a header and rows (a table), or
`error,<message>` with status 400, 401, 404 or 500. Text outside ASCII
is written `\u{hex}` both ways (`shared-fixtures/csv.ts`). The call's
values are its lambda's arguments in order; a blank business or ledger
is the session's.

## Recording and replaying

A user's actions can be recorded as they happen and replayed later, on
a new database, through the step runner: in the browser, in the
terminal or through the API. A bug report then comes with the steps
that make it, and a test can be made from them.

**Recording.** `startRecording` and `stopRecording` (an administrator's
*Recording: off* / *Recording: on* button beside *Change password*, or
the calls themselves) start and stop
recording a user; `getRecordingStatus` says whether they are. While a
user records, the backend writes each call of theirs to
`<user>.recording` in `RECORDING_DIR` (the backend's own directory, the
repository, unless set), from any of their sessions:

- only a call that **succeeded and changed something**: the core's
  stamp (`core:stamp/1`) moved on, or the session changed (a business
  or ledger chosen). A read, a refusal, and the recording calls
  themselves are not recorded. A read that writes (the first read of a
  business's accounts opens its `Accounts`) is recorded, as it changed
  the database;
- as a comment with the time and where it came from: the screen the
  page was on (the frontend sends its route as `X-Screen-Name` with
  every call, `screen` in `api-runtime.ts`), or `the API`;
- then a `"Call"` row: the call's name and its values, as sent; and a
  `"Line"` row for each line of a call that takes lines.

A recording starts with a comment naming the time and the user, and a
`"Call","switchSession",…` row for the session's business and ledger,
unless that is the Global Business, where every sign-in starts. It is
appended to; it ends with a comment when recording stops. The code is
`record_call/7`, `start_recording/1` and `stop_recording/1` in
`server/server.erl`.

```
# recording commenced on 2026-12-15T23:40:09Z by admin
# 2026-12-15T23:40:09Z from /setup/new-business
"Call","createBusiness","Rain Shop","2026-27","Sole Trader","AUD","",""
# 2026-12-15T23:40:09Z from the API
"Call","completeCashPurchase","","","Main Street","","","","2026-07-01"
"Line","Umbrella","50","100","0"
"Line","Raincoat","10","300","0"
```

A recording holds what the user typed, passwords included: it belongs
beside the database it was made on, not in a bug tracker as it is.
Recordings in the repository's own directory are ignored by git
(`/*.recording`); one kept as a test lives in `shared-fixtures/recordings/`.

**Replaying.** A recording is a data file of the step runner: a
`"Call"` row is the step screen `Call` (Mode api) and `"Line"` rows are
its lines (`loadSteps`). To replay one, sign in and include it:

```
"Include","../common/login.csv"
"Include","../recordings/rain-shop.recording"
"Check Profit And Loss Totals","Rain Shop","Actual","","","10500","5500"
```

- On the `api` path each call is made exactly as recorded
  (`runStepViaFrontendApi`).
- On the pages (`ui`, `text`) a call is made by the step screen whose
  `Call` it is (`asScreenSteps`): `switchSession` by Switch Session,
  `createUncategorizedItem` by Create Item No Category. A call no
  page's screen makes, one with lines, or one whose values go past its
  screen's fields stays a `Call`, made through the API on every path.

What a replay cannot make again:

- **The state it started from.** A recording starts from whatever the
  database had; replay it on a database that has the same (a new one,
  for a recording started just after signing in to one).
- **Ids.** A call that names something by its id (`setUserRolesApi`,
  `supersedeEntity`) replays only where the new database gave it the
  same id; compare by name.
- **Today.** A date left blank is the day the call is made, so a
  replay on another day posts on that day.

**Every page test is recorded and replayed.** `run-step-tests.ts ui`
and `text` run each test with `--verify-via-recording`: the step runner
starts recording right after the test's Login step (the user's own
session of the runner, so every call the pages and the runner make is
recorded), stops it at the end, replays the recording through the API
into a backend of its own on a new database (`replayAndCompare`), and
compares every business's accounts and balances in every ledger, by
name (`ledgerState`, `stateDifferences`). Any difference, or a call that
fails on replay, fails the test. `make test-steps-browser` therefore
also proves that the recording captures everything the pages do.

Tested by:

- "a recording replayed into a new database makes the same ledger" (`backend/test/core-api.test.ts`)
- "loadSteps: a recording's Line rows are the lines of the Call row before them" (`backend/scripts/step-runner.test.ts`)
- "asScreenSteps: a recorded call is made by its screen on the pages, else stays a call" (`backend/scripts/step-runner.test.ts`)
- "stateDifferences: an account made and replayed differently, or only on one side, is a difference" (`backend/scripts/step-runner.test.ts`)
- "replay-a-recording" (`shared-fixtures/tests/replay-a-recording.csv`)

## Narrowing a failing test

- **Run the one test.** `make test-steps TEST=name` (the API),
  `make test-steps-browser TEST=name` (the browser); the terminal is
  `scripts/run-step-tests.ts text name`.
- **Step by step.** Without `--non-interactive` the step runner shows
  each step and asks before running it, and after a failure asks
  whether to go on. `--steps N` runs N at a time, `--only N` one step,
  `--skip N` and `--until N` a range; `--pretty` prints the steps with
  their fields named, `--lint` checks the file against the step screens
  (*The CLI*, in *Testing: The Test-Runner*).
- **See the page.** `--ui` opens Playwright's Inspector. When a step
  fails on the `ui` path, the runner saves a full-page screenshot and
  the page's URL and text in `STEP_RUNNER_FAILURE_DIR`
  (`/tmp/step-runner-failures`, a folder per data file); on the `text`
  path it saves the terminal's route and text. The step's error quotes
  what the screen said (`The screen said: …`).
- **Through the API instead.** `--fallback-to-api` retries a failed
  `ui` step through the API and reports that as a line of its own: a
  step that passes there and fails on the page is a page's fault.
- **Slow, not wrong.** `--timing-file FILE` writes each step's time,
  and prints the slowest ten; each browser call's backend wait is
  printed as `[net]`.
- **The terminal UI.** The terminal tests start it with
  `SVELTERM_DEBUG_PORT` set, svelterm's debug protocol, which the step
  runner uses to find and press things (`terminal-page.ts`).
- **Every posting rule.** With `POSTING_RULES_LOG` set the backend
  writes each posting rule once it has posted (not one its checks
  refuse); `make test-steps-erlang` checks
  that the tests post every one.

## Reading the database

The database is one SQLite file (`CORE_DB_PATH`,
`backend/data/core.sqlite` by default) with three tables, all
append-only: `entities` (a change is a new row of the same `entity_id`;
the row with the highest `row_id` is current), `journal` and
`journal_line` (*The core in Erlang*, in *The Core Middleware*). Read it while the backend is
stopped, or read-only, and never write to it: the backend's reads are
kept until the core's stamp moves (`remembered/2`), and the triggers
refuse an update or a delete. `make reset-db` stops the backend and removes the
database; the next start installs a new one, with only the Global
Business and `admin`.
