# System Overview

This manual describes the system as it is, with what a programmer
needs to reimplement any part of it. Why it is so, what was rejected
and what went wrong on the way are in the **Historical Design &
Decision Log** (`make historical-manual`).

## What this is

A double-entry ledger application ("Better Brighter Multi-Ledger") on
a small SQLite schema: the `entities` table holds the whole tree
(businesses, accounts, locations, items, vocabulary, translations,
users), and `journal` and `journal_line` hold the postings (*Build, Run
& Tooling*, "The three tables"). See Part II, "The Entity Model," for
the one mechanism everything else in this system is built on.

## The two halves, and how they talk

- **Backend** — `backend/src/`, Express + SQLite, runs
  identically under Node, Bun, or Deno (see "Build, Run & Tooling").
  Owns the database; the frontend never touches SQLite directly.
- **Frontend** — `frontend/src/`, SvelteKit 5 + Svelte 5 (runes) + Vite,
  talks to the backend only over its HTTP API.
- **Middleware** — the business rules that turn what a form carries into
  journal entries and records — is the **core** (`backend/src/core/`):
  two stores and four calls, reached through its frontend API at
  `/api/call` by the web and terminal frontends and by the step runner.
  See "The Core Middleware." (The original middleware it replaced is
  described, as history, in the Historical Design & Decision Log.)
- **The Erlang backend** — `core/` (the core in one Erlang file) and
  `server/` (the HTTP server and the loader that compiles the calls
  kept as LFE in `application/application.entities`), started with
  `make backend-erlang`. It answers the same `/api/call` protocol and
  makes every call the step runner makes (`make test-steps-erlang`),
  but not yet every call the screens make, so the screens still use
  the backend above. See *Core Middleware*, "The core in Erlang" and
  "The backend".
- **Terminal UI** — `tui/`, the web front end's own pages rendered in
  a terminal by svelterm, so another client of `/api/call` through the
  web's own code (`docs/tui-design.md`).
- `backend`, `frontend` and `tui` are npm workspaces of the root
  `package.json`; `make install` installs all three.

## Where to find the rest of the real specification

What the application does for its user, and what each screen is
for, is in the **User Manual** (`docs/user-manual.md`, `make manual`),
the functional specification. This manual says how it is built. For a
change a user will see, read the User Manual chapter first, then this
manual for the mechanism.

The User Manual has not yet been checked against the application the
way this manual has.

## Everyday entry points

```
make install              # one install, all three workspaces
make dev                  # backend :3001, frontend :5173, together
make test                 # unit tests, standalone tests and the gates - see "Testing: Unit & Compile-Level"
make test-e2e-tutorials   # the four tutorials - see "Testing: The Test-Runner..."
make manual                     # User Manual PDF
make programmer-manual          # this manual
make historical-manual          # the full design/decision archive
```

Every command goes through `make`, from the repository root (*Build,
Run & Tooling*).
