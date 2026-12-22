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

- **Backend** — the Erlang backend: `core/` (the core, one Erlang file,
  with SQLite) and `server/` (the HTTP server, and the loader that
  compiles the code kept as LFE in `application/application.entities`:
  its Functions, Posting rules and Calls). `make backend` (or `make
  backend-erlang`) runs it on port 3001; `make dev` runs it with the
  web frontend. It owns the database; the frontends never touch SQLite
  directly. Every behaviour, and every fix, is in
  `application/application.entities`. (It replaced a TypeScript backend,
  `backend/src`, removed on 2026-12-13 once the Erlang backend served
  every screen; generating that one from the entities would have meant
  translating their LFE into TypeScript, a second implementation of the
  same rules.)
- **Frontend** — `frontend/src/`, SvelteKit 5 + Svelte 5 (runes) + Vite,
  talks to the backend only over its HTTP API.
- **Middleware** — the business rules that turn what a form carries into
  journal entries and records — is the **core** and the entities' code
  on it: two stores and four calls, reached through the frontend API at
  `/api/call` by the web and terminal frontends and by the step runner.
  See "The Core Middleware." (The original middleware it replaced is
  described, as history, in the Historical Design & Decision Log.)
- **The entities tooling** — `backend/entities/`: the Lisp form's reader
  and writer (`entities-text.ts`) and an in-memory store for them
  (`store.ts`), used by the scripts that print, format or check
  `application/application.entities` (*Application Configuration*, "The
  Lisp form").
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

Two specifications distil both manuals for a reimplementation: the
**Functional Specification** (`docs/spec-functional.md`), what the
system does without regard to how, and the **Implementation
Specification** (`docs/spec-implementation.md`), every decision about
how it is built. `make check-specs` keeps them naming every route,
posting rule, call, Makefile target and kind (*Build, Run & Tooling*,
"Gates").

The User Manual has not yet been checked against the application the
way this manual has.

## Everyday entry points

```
make install              # one install, all three workspaces
make dev                  # backend :3001, frontend :5173, together
make test                 # unit tests, the tests and tutorials on the Erlang backend, and the gates
make manual                     # User Manual PDF
make programmer-manual          # this manual
make historical-manual          # the full design/decision archive
```

Every command goes through `make`, from the repository root (*Build,
Run & Tooling*).
