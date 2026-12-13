# sql-ledger-ts

A double-entry ledger application ("Better Brighter Multi-Ledger") over a
deliberately minimal SQLite schema of three tables: `entities`, one tree
holding everything (businesses, accounts, locations, items, vocabulary,
users, and every relation of each), and the journal, `journal` and
`journal_line`, holding every amount.

The application is described in two manuals, which are the source of
truth for it:

- the **User Manual** (`docs/user-manual.md`, `make manual`): what it
  does for the people who use it;
- the **Programmer's Manual** (`docs/pm-*.md`, `make programmer-manual`):
  how it is built, starting with
  [`docs/pm-system-overview.md`](./docs/pm-system-overview.md).

## Quick start

```bash
make install
make dev      # the backend on :3001 and the web frontend on :5173
```

`make text-frontend` runs the same pages in a terminal.

## What's here

- `application/application.entities` — the application itself, in Lisp:
  its chart of accounts and other data, its screens, menu, styles and
  translations, and its code (Functions, Posting rules and Calls, in LFE).
- `core/` — the core in Erlang: the three tables and the four writes.
- `server/` — the backend: loads the entities into the core, compiles
  their code and serves the calls over HTTP (`/api/call`).
- `generator/` — makes the web frontend's pages from the entities.
- `frontend/` — the web frontend (SvelteKit); `tui/` — the same pages in
  a terminal.
- `backend/` — the step runner and its scripts (`backend/scripts`), the
  backend's tests (`backend/test`) and the tools that read and write the
  entities' Lisp form (`backend/entities`).
- `shared-fixtures/` — the tutorials and standalone tests, as steps.
- `docs/` — the manuals.

## Testing

```bash
make test     # unit tests, every test and tutorial on the API path, every gate
make test-steps-browser && make test-e2e-tutorials-browser && make test-e2e-tutorials-text
```

`make test` runs in CI and, through `githooks/pre-commit` (enabled by
`make install`), before every commit: the gates in it fail on any
difference between the Programmer's Manual and the code.

The project runs under Node (default), Bun or Deno (`RUNTIME=bun`,
`RUNTIME=deno`); see the Programmer's Manual, "Build, Run & Tooling".
