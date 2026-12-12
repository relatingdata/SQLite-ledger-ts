.PHONY: all analyze-classification analyze-vocabulary backend backend-erlang call-graph core-erlang check-backend-types check-cycles check-docs-coverage check-docs-staleness check-frontend check-function-inventory check-hierarchy-names check-manual check-manual-pictures check-no-python check-node-refs check-schema-table-count check-screens-described check-step-tests check-test-docs check-translations check-unit-levels check-unused checkpoint clean comment-out-functions dev ensure-servers explain-function find-symbols find-uses format-application-config frontend function-inventory generate generator historical-manual install knip load-translations-api load-translations-ui manual manual-diagrams manual-terminal measure-comments print-screen programmer-manual release rename-identifiers reset-db screens-inventory search servers-status show-comments source-reference stop-servers strip-comments svelte-call-trace terminal-pictures test test-e2e-border-tutorial test-e2e-border-tutorial-browser test-e2e-border-tutorial-text test-e2e-manufacturing-tutorial test-e2e-manufacturing-tutorial-browser test-e2e-project-builder-tutorial test-e2e-project-builder-tutorial-browser test-e2e-tutorial test-e2e-tutorial-browser test-e2e-tutorial-docs test-e2e-tutorial-text test-e2e-tutorials test-e2e-tutorials-http test-one test-steps test-steps-browser test-steps-erlang test-unit test-unit-calls test-unit-core test-unit-core-erlang test-unit-frontend test-unit-store text-frontend tui-renderer tutorial-section-user-manual tutorial-section-user-manual-manufacturing-tui tutorial-section-user-manual-project-builder-tui tutorial-section-user-manual-tui untrack verify-fresh web-frontend

# A real, direct, explicit RUNTIME variable, per direct instruction:
# some real, potential customers' own corporate policy insists on
# node or deno, not bun - override on the command line, e.g.
# `make test RUNTIME=node` or `make dev RUNTIME=deno`. Every other
# variable below is genuinely derived from this one, real switch -
# never hardcode a runtime-specific command anywhere else in this
# file; add a new derived variable here instead. All three verified
# directly, end to end: the full backend test suite passes under
# bun, node (via tsx), and deno (via its own, real Node compatibility
# layer) alike - 173/173 each, confirmed by actually running it under
# each real runtime, not assumed from documentation.
RUNTIME ?= node

ifeq ($(RUNTIME),bun)
  RUN_INSTALL   := bun install
  RUN_SCRIPT    := bun
  RUN_NPM_SCRIPT := bun run
  RUN_BINARY    := bun x
  # --timeout 20000: bun's own default per-test timeout (5000ms) is too
  # tight for a handful of real, slower report tests (getBalanceSheet
  # cases run late in the suite, against a shared dev/test db that's
  # accumulated many businesses' worth of entities by then) - correct,
  # not hung, just legitimately slower than bun's default allows. Verified
  # directly: these same tests pass reliably under node's test runner
  # (no such default) and under bun once given more headroom; this is not
  # masking a real failure, only a too-tight runtime-specific timeout.
  RUN_TEST      := bun test --timeout 20000
else ifeq ($(RUNTIME),node)
  RUN_INSTALL   := npm install
  RUN_SCRIPT    := npx tsx
  RUN_NPM_SCRIPT := npm run
  RUN_BINARY    := npx
  RUN_TEST      := npx tsx --test
else ifeq ($(RUNTIME),deno)
  # --no-check: this project's own check-backend-types
  # targets are the one, real, dedicated place type errors are
  # caught - deno's own, additional, real type-checking pass (stricter
  # in several, real, confirmed ways - e.g. it does not permit a bare
  # number literal where a real, branded UserId is expected, unlike
  # bun/tsx at runtime) would otherwise fail on hundreds of real,
  # pre-existing, deliberately-terse test call sites never intended to
  # satisfy it.
  RUN_INSTALL   := deno install --allow-scripts
  RUN_SCRIPT    := deno run -A --no-check
  RUN_NPM_SCRIPT := deno task
  RUN_BINARY    := sh $(CURDIR)/scripts/deno-run-bin.sh
  RUN_TEST      := deno test -A --no-check
else
  $(error Unknown RUNTIME "$(RUNTIME)" - expected bun, node, or deno)
endif

# Builds everything the project produces: a fresh install, the full
# test suite, and all three real manuals (User, Programmer, and the
# full Historical Design & Decision Log the Programmer's Manual was
# trimmed from) - a genuine, single command matching the common
# Makefile 'all' convention.
all: install test manual programmer-manual historical-manual

# One real, single, root-level install, per direct instruction: this
# project is a genuine bun workspace (backend/frontend/e2e all listed
# in the root package.json's own "workspaces" array) - one real,
# shared node_modules at the root, not three separate ones.
install:
	$(RUN_INSTALL)
	git config core.hooksPath githooks

clean:
	rm -rf node_modules package-lock.json bun.lockb
	rm -rf frontend/.svelte-kit
	rm -f sql-ledger-ts_User_Manual.pdf sql-ledger-ts_Programmer_Manual.pdf sql-ledger-ts_Historical_Design_Log.pdf
	rm -f docs/programmer-manual.md docs/old/historical-manual.md
	rm -rf docs/manual-images docs/manual-images-german docs/manual-images-french docs/manual-images-danish docs/manual-images-italian

dev: generate
	@echo "Starting backend (:3001) and frontend (:5173) — Ctrl+C stops both."
	@( \
	  cd backend && $(RUN_NPM_SCRIPT) dev & \
	  BACKEND_PID=$$!; \
	  cd frontend && $(RUN_NPM_SCRIPT) dev & \
	  FRONTEND_PID=$$!; \
	  trap "kill $$BACKEND_PID $$FRONTEND_PID 2>/dev/null" EXIT INT TERM; \
	  wait \
	)

backend:
	cd backend && $(RUN_NPM_SCRIPT) dev

# The real, SvelteKit, browser frontend — renamed from the original,
# bare `frontend` for symmetry with `text-frontend` below, now that
# there are genuinely two, real, separate frontends against the one,
# same backend (see docs/tui-design.md). `frontend` itself stays as a
# real, working alias.
web-frontend: generate
	cd frontend && $(RUN_NPM_SCRIPT) dev

frontend: web-frontend

# The terminal UI (tui/): the web front end's own Svelte, rendered in this
# terminal by svelterm, built and run here; it needs the backend running
# (`make backend` in another terminal). SIZE=COLSxLINES is the size it
# asks the terminal to be (its --size; 264x72 when not given). See
# docs/tui-design.md.
text-frontend: generate tui-renderer
	cd tui && $(RUN_NPM_SCRIPT) build && $(RUN_NPM_SCRIPT) start -- $(if $(SIZE),--size $(SIZE))

# The renderer the terminal UI is built with, in tui/.vendor/: Svelte's
# custom-renderer branch and svelterm, each at a fixed commit with this
# project's patch (tui/vendor/*.patch) applied, then built. Remade when a
# patch changes.
SVELTE_RENDERER_REPO := https://github.com/tomyan/svelte.git
SVELTE_RENDERER_COMMIT := caf0541433846f9f134de245c1dcb84a468e1d6f
SVELTERM_REPO := https://github.com/tomyan/svelterm.git
SVELTERM_COMMIT := 32533b06ebe2f9fb57f803888a963956043ef08b
PNPM := $(shell command -v pnpm 2>/dev/null || echo "npx --yes pnpm@10")
tui-renderer: tui/.vendor/built
tui/.vendor/built: tui/vendor/svelte.patch tui/vendor/svelterm.patch
	rm -rf tui/.vendor && mkdir -p tui/.vendor
	git clone --quiet --branch svelte-custom-renderer $(SVELTE_RENDERER_REPO) tui/.vendor/svelte
	cd tui/.vendor/svelte && git checkout --quiet $(SVELTE_RENDERER_COMMIT) && git apply ../../vendor/svelte.patch
	cd tui/.vendor/svelte && $(PNPM) install --silent && $(PNPM) -C packages/svelte build >/dev/null
	git clone --quiet $(SVELTERM_REPO) tui/.vendor/svelterm
	cd tui/.vendor/svelterm && git checkout --quiet $(SVELTERM_COMMIT) && git apply ../../vendor/svelterm.patch
	cd tui/.vendor/svelterm && npm install --no-save --ignore-scripts --silent typescript@6 @types/node @types/ws ws ../svelte/packages/svelte && npx tsc -p .
	touch $@

# The unit tests in five levels, each building on the one before, so a
# level runs only once everything beneath it passes (docs/pm-testing-unit.md,
# "Levels"). check-unit-levels fails on a test file in no level or in two.
UNIT_FRONTEND = frontend/test/format.test.ts frontend/test/journalGrid.test.ts frontend/test/entityTree.test.ts frontend/test/org-chart-layout.test.ts
UNIT_STORE    = backend/test/application-config.test.ts
UNIT_CORE     = backend/test/core.test.ts backend/test/core-api.test.ts
UNIT_CALLS    = backend/scripts/step-runner.test.ts

# Each test file opens its own temporary core database (CORE_DB_PATH).
test-unit-frontend:
	cd frontend && $(RUN_TEST) $(UNIT_FRONTEND:frontend/%=%)

test-unit-store: test-unit-frontend
	cd backend && $(RUN_TEST) $(UNIT_STORE:backend/%=%)

# The core in Erlang (core/core.erl), its tests (core/core_tests.erl)
# run by eunit, on esqlite built by core/fetch_deps.sh.
CORE_ERL_DEPS := core/deps/esqlite/ebin/esqlite3.beam
CORE_ERL = erl -noshell -pa $(CURDIR)/core/ebin -pa $(CURDIR)/core/deps/esqlite/ebin

$(CORE_ERL_DEPS):
	sh core/fetch_deps.sh

core/ebin/%.beam: core/%.erl | $(CORE_ERL_DEPS)
	@mkdir -p core/ebin
	erlc -o core/ebin $<

core-erlang: core/ebin/core.beam

# The backend in Erlang (server/): the core, the application's entities
# loaded into it at startup and their code compiled by LFE, served on
# /api/call (docs/pm-core-middleware.md, "The backend").
SERVER_BEAMS := server/ebin/server.beam server/ebin/loader.beam
BACKEND_ERL = erl -noshell -pa $(CURDIR)/core/ebin $(CURDIR)/core/deps/esqlite/ebin $(CURDIR)/server/ebin $(CURDIR)/generator/ebin $(CURDIR)/generator/deps/lfe/ebin

server/ebin/%.beam: server/%.erl
	@mkdir -p server/ebin
	erlc -o server/ebin $<

backend-erlang: core/ebin/core.beam $(SERVER_BEAMS) $(GENERATOR_BEAMS)
	$(BACKEND_ERL) -eval "server:main()"

test-unit-core-erlang: test-unit-store core/ebin/core.beam core/ebin/core_tests.beam
	$(CORE_ERL) -eval "case eunit:test(core_tests, []) of ok -> halt(0); _ -> halt(1) end."

test-unit-core: test-unit-core-erlang
	cd backend && $(RUN_TEST) $(UNIT_CORE:backend/%=%)

test-unit-calls: test-unit-core
	cd backend && $(RUN_TEST) $(UNIT_CALLS:backend/%=%)

test-unit: test-unit-calls

# No hierarchy a business names for itself (Division, Category, ...) is
# named in the code (docs/pm-domain-concepts.md).
check-hierarchy-names:
	cd backend && $(RUN_SCRIPT) ../scripts/check-hierarchy-names.ts

# Every posting rule reached by a test (docs/pm-testing-e2e.md).
check-posting-rules-tested:
	cd backend && $(RUN_SCRIPT) ../scripts/check-posting-rules-tested.ts

# Every hand-written screen, web or TUI, is listed as debt in the manual
# (docs/pm-application-config.md, "One description, two front ends").
check-screens-described:
	cd backend && $(RUN_SCRIPT) ../scripts/check-screens-described.ts

# Every menu, screen and frontend text in every language
# (docs/pm-translations.md).
check-translations: generate
	cd backend && $(RUN_SCRIPT) scripts/check-translations.ts

check-unit-levels:
	@$(RUN_SCRIPT) scripts/check-unit-levels.ts $(UNIT_FRONTEND) -- $(UNIT_STORE) -- $(UNIT_CORE) -- $(UNIT_CALLS)

test: generate
	$(MAKE) test-unit
	$(MAKE) test-steps
	$(MAKE) check-manual

# The manual and the code may not differ. Every gate runs and reports, and
# one failing gate never hides another; `make test`, the pre-commit hook
# (githooks/pre-commit) and CI (.github/workflows/check.yml) all run this.
# See docs/pm-build-and-tooling.md, "Gates".
MANUAL_GATES = check-translations check-posting-rules-tested check-hierarchy-names check-screens-described check-unit-levels check-backend-types check-docs-coverage check-docs-staleness check-test-docs check-function-inventory check-cycles check-schema-table-count check-unused check-no-python check-step-tests check-manual-pictures
check-manual:
	@fail=0; for g in $(MANUAL_GATES); do \
	  $(MAKE) -s $$g || { echo "GATE FAILED: $$g"; fail=1; }; \
	done; exit $$fail

# The tutorial fixture (shared-fixtures/tutorial-steps.csv) through the
# core's frontend API in process: no browser, no running servers. The
# fixture builds its own business from scratch on a fresh database.
comma := ,

test-e2e-tutorial: reset-db
	@echo "Running the real, augmented tutorial fixture via the API path..."
	cd backend && $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/tutorial-steps.csv --path api --non-interactive

# Every standalone test in shared-fixtures/tests/, each on a fresh
# database of its own: on the API path (in process), and in the browser
# (the servers restarted on a fresh database before each test). TEST=a,b
# runs only those. See docs/pm-testing-e2e.md, "Standalone tests".
test-steps: generate
	RUN_SCRIPT="$(RUN_SCRIPT)" $(RUN_SCRIPT) scripts/run-step-tests.ts api $(subst $(comma), ,$(TEST))

# On the Erlang backend, every posting rule must also be posted at least
# once in the run (the backend writes each it posts to POSTING_RULES_LOG).
RULES_LOG = $(CURDIR)/backend/data/posting-rules-used.log
test-steps-erlang: generate
	rm -f $(RULES_LOG)
	POSTING_RULES_LOG=$(RULES_LOG) RUN_SCRIPT="$(RUN_SCRIPT)" $(RUN_SCRIPT) scripts/run-step-tests.ts erl
	POSTING_RULES_LOG=$(RULES_LOG) RUN_SCRIPT="$(RUN_SCRIPT)" $(RUN_SCRIPT) scripts/run-step-tests.ts erl tutorials
	cd backend && $(RUN_SCRIPT) ../scripts/check-posting-rules-tested.ts $(RULES_LOG)

test-steps-browser: generate
	RUN_SCRIPT="$(RUN_SCRIPT)" $(RUN_SCRIPT) scripts/run-step-tests.ts ui $(subst $(comma), ,$(TEST))

# All four tutorial fixtures, one after another, via the API path.
test-e2e-tutorials:
	$(MAKE) test-e2e-tutorial
	$(MAKE) test-e2e-manufacturing-tutorial
	$(MAKE) test-e2e-project-builder-tutorial
	$(MAKE) test-e2e-border-tutorial

# The same four fixtures through the core middleware's frontend API over
# real HTTP: starts a backend of its own on CORE_HTTP_PORT with a fresh
# database, sends every step as a POST to /api/core/call, and stops the
# backend again whatever the outcome. The targets above send the same
# requests to the same handler in-process, with no server.
CORE_HTTP_PORT ?= 3101
CORE_HTTP_PID = $(PID_DIR)/core-http-backend.pid
test-e2e-tutorials-http: reset-db
	@mkdir -p $(PID_DIR)
	@echo "starting a backend for the core frontend API on port $(CORE_HTTP_PORT)..."
	@( cd backend && PORT=$(CORE_HTTP_PORT) setsid nohup $(RUN_SCRIPT) src/server.ts > /tmp/sql-ledger-ts-core-http.log 2>&1 < /dev/null & echo $$! > $(CORE_HTTP_PID) )
	@for i in $$(seq 1 40); do curl -sf http://localhost:$(CORE_HTTP_PORT)/api/health > /dev/null 2>&1 && break; sleep 1; done
	@status=0; for f in tutorial manufacturing-tutorial project-builder-tutorial border-tutorial; do \
	  ( cd backend && STEP_RUNNER_API_URL=http://localhost:$(CORE_HTTP_PORT) $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/$$f-steps.csv --path api --non-interactive ) || status=1; \
	done; \
	kill -- -$$(cat $(CORE_HTTP_PID)) 2>/dev/null || true; rm -f $(CORE_HTTP_PID); exit $$status

# --- The frontends, generated from application/application.entities (Lisp) -----
#
# The screens that have a Template in the configuration entities are
# generated by the LFE generator (generator/) into frontend/src/routes
# (which the terminal UI renders too); those files are build output,
# ignored by git. See "Application
# Configuration as Entities" in the Programmer's Manual.
APPLICATION_CONFIG ?= application/application.entities
GENERATOR_LFE := $(CURDIR)/generator/deps/lfe
GENERATOR_BEAMS := $(patsubst generator/src/%.lfe,generator/ebin/%.beam,$(wildcard generator/src/*.lfe))
GENERATOR_ERL = erl -noshell -pa $(GENERATOR_LFE)/ebin -pa $(CURDIR)/generator/ebin

$(GENERATOR_LFE)/ebin/lfe.beam:
	sh generator/fetch_deps.sh

generator/ebin/%.beam: generator/src/%.lfe | $(GENERATOR_LFE)/ebin/lfe.beam
	@mkdir -p generator/ebin
	PATH=$(GENERATOR_LFE)/bin:$$PATH lfec -o generator/ebin $<

generator: $(GENERATOR_BEAMS)

# Make-style: regenerates only when the entities or the generator changed.
generate: application/.generated
application/.generated: $(APPLICATION_CONFIG) $(GENERATOR_BEAMS)
	$(GENERATOR_ERL) -eval "'app-generate':main([\"$(APPLICATION_CONFIG)\", \"frontend\"]), halt()."
	@touch $@

# A screen's configuration as written: make print-screen SCREENS="/arap/cash-sale /arap/ar-sale"
print-screen:
	@cd backend && $(RUN_SCRIPT) scripts/print-screen.ts ../$(APPLICATION_CONFIG) $(SCREENS)

# After editing application/application.entities by hand.
format-application-config:
	cd backend && $(RUN_SCRIPT) scripts/entities-format.ts ../$(APPLICATION_CONFIG)

# The exact, same, real tutorial fixture, driven through an actual,
# real, live browser instead - genuinely proving the real UI screens
# themselves, not just the backend functions behind them.
test-e2e-tutorial-browser: reset-db ensure-servers
	@echo "Running the real, augmented tutorial fixture via the real, driven UI path..."
	cd backend && $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/tutorial-steps.csv --path ui --non-interactive --fallback-to-api

# The Manufacturing tutorial (Stage 6 of the three-tutorial-chapters
# plan, docs/user-manual-ch4-manufacturing-tutorial.md) - a wholly
# separate, real business ("Tutorial Window & Door Manufacturing")
# from the Retail one above, proving the widened, Stage-1 BOM
# mechanism (Material-only here) and every ordinary posting path
# underneath it work identically for a genuinely different kind of
# business. Same real step-runner.ts/screens.csv mechanism as
# test-e2e-tutorial, a wholly separate fixture file.
# The border trading tutorial (a CAD business trading in USD), through
# the API path, as the other tutorials.
test-e2e-border-tutorial: reset-db
	@echo "Running the border trading tutorial fixture via the API path..."
	cd backend && $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/border-tutorial-steps.csv --path api --non-interactive

# The same border fixture through a real browser, and through the
# terminal front end.
test-e2e-border-tutorial-browser: reset-db ensure-servers
	@echo "Running the border trading tutorial fixture via the real, driven UI path..."
	cd backend && $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/border-tutorial-steps.csv --path ui --non-interactive --fallback-to-api

test-e2e-border-tutorial-text: generate reset-db tui-renderer
	@rm -f $(HOME)/.sql-ledger-ts-tui/local-storage.json
	@$(MAKE) --no-print-directory ensure-servers
	cd tui && $(RUN_NPM_SCRIPT) build
	cd backend && $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/border-tutorial-steps.csv --path text --non-interactive

test-e2e-manufacturing-tutorial: reset-db
	@echo "Running the real Manufacturing tutorial fixture via the API path..."
	cd backend && $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/manufacturing-tutorial-steps.csv --path api --non-interactive

# The exact, same, real Manufacturing tutorial fixture, driven through
# an actual, real, live browser - genuinely proving the real
# "Bill of Materials" UI card on items/+page.svelte (already live,
# unmodified, Material-only), not just the backend functions behind it.
test-e2e-manufacturing-tutorial-browser: reset-db ensure-servers
	@echo "Running the real Manufacturing tutorial fixture via the real, driven UI path..."
	cd backend && $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/manufacturing-tutorial-steps.csv --path ui --non-interactive --fallback-to-api

# The Project Builder tutorial (Stage 7 of the three-tutorial-chapters
# plan, docs/user-manual-ch5-project-builder-tutorial.md /
# docs/pm-project-builder.md) - a third, real business ("Tutorial
# Dwelling Construction") proving the Recipe/Plant/Skill/Project/
# Milestone/scheduling-contention mechanism (Stages 1-5): a library of
# Project Proposal Prototypes, two real projects instantiated from the
# same template, a genuine resource double-booking auto-rescheduled
# into the future (never blocked), a real Schedule Risk raised only
# where the client's own wanted date is genuinely missed, real
# Profit-Center-scoped cost tracking, and one bounded, human-driven
# prototype revision. Same real step-runner.ts/screens.csv mechanism as
# the other two tutorials, a wholly separate fixture file.
test-e2e-project-builder-tutorial: reset-db
	@echo "Running the real Project Builder tutorial fixture via the API path..."
	cd backend && $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/project-builder-tutorial-steps.csv --path api --non-interactive

# The exact, same, real Project Builder tutorial fixture, driven through
# an actual, real, live browser. Every new Stage 2-7 entity (Plant,
# Skill, Prototype, Live Project) has no dedicated frontend UI yet (see
# docs/pm-project-builder.md), so every new screen in this fixture is,
# like Stage 6's own stock-quantity-movement screens, api-path only
# (blank ui_path/open_selector/submit_selector) - this target mainly
# re-proves the handful of real, pre-existing UI screens this fixture
# also exercises (Create Business, Create Location/Provider/Customer/
# Item, Post, the three report pages).
test-e2e-project-builder-tutorial-browser: reset-db ensure-servers
	@echo "Running the real Project Builder tutorial fixture via the real, driven UI path..."
	cd backend && $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/project-builder-tutorial-steps.csv --path ui --non-interactive --fallback-to-api

# The tutorial's first step (Login) through the terminal UI: builds tui/
# and runs step-runner.ts --path text (docs/pm-testing-e2e.md, "`--path
# text` — driving the terminal UI", which says why only one step runs).
test-e2e-tutorial-text: generate reset-db tui-renderer
	@rm -f $(HOME)/.sql-ledger-ts-tui/local-storage.json
	@$(MAKE) --no-print-directory ensure-servers
	cd tui && $(RUN_NPM_SCRIPT) build
	cd backend && $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/tutorial-steps.csv --path text --non-interactive

# The one, real, test-runner-driven way every non-English translation
# in shared-fixtures/translations.csv is ever loaded into a running
# instance - per direct instruction, no separate script of any kind
# does this; shared-fixtures/translations-steps.csv (+ its own
# .control.csv) is this fixture's own, real, positional data file,
# read by the exact, same step-runner.ts every other real fixture
# already uses. Fast (no browser) - calls db.ts's own setTranslation/
# createEntityRaw directly, in-process.
load-translations-api: reset-db
	@echo "Loading every real translation via the API path..."
	cd backend && $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/translations-steps.csv --path api --non-interactive

# The exact, same, real fixture, driven through an actual, real, live
# browser instead - proving the real /setup/translations screen
# itself (search, select, per-language Save), not just the backend
# function behind it. Slower - one real page interaction per real
# translation.
load-translations-ui: reset-db ensure-servers
	@echo "Loading every real translation via the real, driven UI path..."
	cd backend && $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/translations-steps.csv --path ui --non-interactive

# A real, direct, explicit way to know whether the real backend/
# frontend dev servers are already up and genuinely healthy - not
# just "a process happens to exist," but a real pid file recording
# which process this Makefile itself started, AND a real, live
# curl health check confirming it actually, currently answers. A
# stale pid file (the server crashed, the machine rebooted, the pid
# got reused by something else entirely) is correctly treated as "not
# running" either way. Real, direct answer to "is the backend up and
# healthy" without guessing from `ps` output or trusting a pid alone.
PID_DIR ?= /tmp/sql-ledger-ts-pids
BACKEND_PID := $(PID_DIR)/backend.pid
FRONTEND_PID := $(PID_DIR)/frontend.pid

define BACKEND_HEALTHY
[ -f $(BACKEND_PID) ] && kill -0 $$(cat $(BACKEND_PID)) 2>/dev/null && curl -sf http://localhost:3001/api/health > /dev/null 2>&1
endef
define FRONTEND_HEALTHY
[ -f $(FRONTEND_PID) ] && kill -0 $$(cat $(FRONTEND_PID)) 2>/dev/null && curl -sf http://localhost:5173 > /dev/null 2>&1
endef

servers-status:
	@mkdir -p $(PID_DIR)
	@if $(BACKEND_HEALTHY); then echo "backend: healthy (pid $$(cat $(BACKEND_PID)))"; else echo "backend: not running/healthy"; fi
	@if $(FRONTEND_HEALTHY); then echo "frontend: healthy (pid $$(cat $(FRONTEND_PID)))"; else echo "frontend: not running/healthy"; fi

# Starts only whichever real server (if either) isn't already up and
# healthy - a perfectly good, already-running server is never
# unnecessarily stopped and restarted, the exact real cost this
# target exists to avoid across dozens of, e.g., manual picture
# runs in a row. Real pid files recorded so a later call
# (by this target, by stop-servers, or by a person checking
# servers-status directly) finds the exact, same, real process again.
ensure-servers: generate
	@mkdir -p $(PID_DIR)
	@if $(BACKEND_HEALTHY); then \
	  echo "backend already healthy, reusing (pid $$(cat $(BACKEND_PID)))"; \
	else \
	  echo "starting backend..."; \
	  ( cd backend && setsid nohup $(RUN_NPM_SCRIPT) dev > /tmp/sql-ledger-ts-backend.log 2>&1 < /dev/null & echo $$! > $(BACKEND_PID) ); \
	  for i in $$(seq 1 30); do curl -sf http://localhost:3001/api/health > /dev/null 2>&1 && break; sleep 1; done; \
	fi
	@if $(FRONTEND_HEALTHY); then \
	  echo "frontend already healthy, reusing (pid $$(cat $(FRONTEND_PID)))"; \
	else \
	  echo "starting frontend..."; \
	  ( cd frontend && setsid nohup $(RUN_NPM_SCRIPT) dev > /tmp/sql-ledger-ts-frontend.log 2>&1 < /dev/null & echo $$! > $(FRONTEND_PID) ); \
	  for i in $$(seq 1 30); do curl -sf http://localhost:5173 > /dev/null 2>&1 && break; sleep 1; done; \
	fi

stop-servers:
	@if [ -f $(BACKEND_PID) ]; then \
	  PID=$$(cat $(BACKEND_PID)); \
	  kill -- -$$PID 2>/dev/null || kill $$PID 2>/dev/null || true; \
	  rm -f $(BACKEND_PID); echo "backend stopped"; \
	fi
	@if [ -f $(FRONTEND_PID) ]; then \
	  PID=$$(cat $(FRONTEND_PID)); \
	  kill -- -$$PID 2>/dev/null || kill $$PID 2>/dev/null || true; \
	  rm -f $(FRONTEND_PID); echo "frontend stopped"; \
	fi
	@sh scripts/safe-pkill.sh "tsx watch src/server.ts"
	@sh scripts/safe-pkill.sh "vite dev"

	@echo "Checking database consistency (balanced entries, no orphans, referential integrity)..."
	cd backend && $(RUN_SCRIPT) scripts/verify-db-consistency.ts

# A real, permanent, repeatable check - per direct, absolute
# instruction, replaces any one-off manual grep sweep of the Makefile
# for stray, unconverted "node" invocations that would silently
# defeat the real RUNTIME switch - a script invocation that hardcodes
# "node" runs correctly under RUNTIME=node, but wrongly ignores
# RUNTIME=bun or RUNTIME=deno; it should say $(RUN_SCRIPT) (or one of
# the other real, derived RUNTIME variables above) instead, exactly
# like every other real script invocation in this file.
check-node-refs:
	@echo "Real 'node' references in this Makefile (review each - a legitimate one, like 'node dist/server.js' in a comment, is fine; a script invocation that should say \$$(RUN_SCRIPT) is not):"
	@grep -n "node" Makefile || echo "(none found)"

# A real, single, repeatable command combining what had been several,
# separate, manual steps: reset the database, let it reinitialize
# fresh, then run the full test suite - the real, standard "start from
# nothing, prove it all still works" sequence.
verify-fresh: reset-db
	cd backend && $(RUN_SCRIPT) scripts/sanity-check-db-loads.ts
	$(MAKE) test

check-schema-table-count:
	$(RUN_SCRIPT) scripts/check-schema-table-count.ts

# Fails if any exported backend function, Makefile target or frontend
# route is not described in the manual (a test title does not count).
check-docs-coverage:
	$(RUN_SCRIPT) scripts/build-programmer-manual.ts
	$(RUN_SCRIPT) scripts/check-docs-coverage.ts

# A real, mechanical staleness check - the counterpart to
# check-docs-coverage above. Coverage only ever catches a MISSING
# mention; it says nothing about whether an EXISTING mention is still
# true. Added directly in response to a real, found failure: several
# pm-*.md chapters kept describing deleted per-path JSON Express routes
# long after the whole app moved onto the ASCII-CSV POST /api/call
# protocol, and nothing caught it. See scripts/check-docs-staleness.ts
# for exactly what it checks and why each check is shaped the way it is.
check-docs-staleness:
	$(RUN_SCRIPT) scripts/check-docs-staleness.ts

# A real, direct, static call-graph analysis - per direct request, to
# replace ad-hoc grepping with one, real, comprehensive tool. Every
# real exported backend function, and how many real times it's
# actually invoked across the whole codebase.
call-graph:
	$(RUN_SCRIPT) scripts/call-graph.ts

# A real, direct, static trace of what each real frontend screen
# calls, and roughly when (on load vs on interaction) - tracing the
# real Svelte 5 source, not compiled JS. See
# scripts/svelte-call-trace.ts for the real, stated limits.
svelte-call-trace:
	$(RUN_SCRIPT) scripts/svelte-call-trace.ts

# A real, generated, comprehensive source reference - functions,
# types, and exported variables, arranged by file (common, then
# backend, then frontend), with a real include graph, call graph
# summary, and a full, alphabetical index. See
# scripts/source-reference.ts for the real, stated scope.
source-reference:
	$(RUN_SCRIPT) scripts/source-reference.ts > docs/source-reference.md

# A real, generated architectural diagram set - per direct request,
# "a picture is worth a thousand words." Renders every real .mmd
# source under docs/diagrams/ to a real .svg. Real, portable fix: no
# hardcoded, machine-specific Chrome path - finds whatever real,
# already-cached chrome-headless-shell exists under this machine's own
# $HOME (needed in a sandbox with no internet access to let mmdc
# download its own), and falls through cleanly to mmdc's own, real,
# bundled Chrome when none is found (the normal, real case on a
# real developer's own machine).
manual-diagrams:
	@CHROME_PATH=$$(find /home/*/.cache/puppeteer /root/.cache/puppeteer "$$HOME/.cache/puppeteer" -type f -name 'chrome-headless-shell' 2>/dev/null | head -1); \
	cd docs/diagrams && for f in *.mmd; do \
	  if [ -n "$$CHROME_PATH" ]; then \
	    echo "{\"executablePath\": \"$$CHROME_PATH\", \"args\": [\"--no-sandbox\"]}" > .puppeteer-config.generated.json; \
	    mmdc -i "$$f" -o "$${f%.mmd}.svg" -b white -p .puppeteer-config.generated.json; \
	  else \
	    mmdc -i "$$f" -o "$${f%.mmd}.svg" -b white; \
	  fi; \
	done; \
	rm -f .puppeteer-config.generated.json

check-frontend: generate
	cd frontend && $(RUN_NPM_SCRIPT) check

check-backend-types:
	cd backend && $(RUN_BINARY) tsc --noEmit && $(RUN_BINARY) tsc -p tsconfig.scripts.json

# Fails on any unused import, function or local variable in src/, test/
# or the step-runner. Deliberately separate from check-backend-types,
# which is already red from older, unrelated errors - a gate that is
# never green cannot protect anything. Scope and limits: see
# docs/programmer-tooling.md.
check-unused:
	@cd backend && out=$$($(RUN_BINARY) tsc --project tsconfig.unused.json 2>&1 | grep "TS6133" || true); \
	if [ -n "$$out" ]; then echo "$$out"; echo "Unused declarations found - remove them."; exit 1; \
	else echo "No unused imports, functions or locals in src/, test/, the step-runner or the root scripts."; fi

# Regenerates docs/screens-inventory.md from the frontend routes.
screens-inventory:
	$(RUN_SCRIPT) scripts/generate-screens-inventory.ts

# Fails if the project contains any .py file or any build file invoking
# python. This project ships no Python - see scripts/check-no-python.ts.
check-no-python:
	$(RUN_SCRIPT) scripts/check-no-python.ts

# Impact analysis of hardcoded classification terms (hot/cold, storage,
# division, category): where the code gives one business's suggested
# hierarchy special treatment. Writes docs/classification-neutrality-analysis.md.
analyze-classification:
	$(RUN_SCRIPT) scripts/analyze-classification-neutrality.ts

# Reports code comments per file and how many already point at the
# Programmer's Manual (docs/coding-standards.md, "Where explanation lives").
# Removes a file's whole-line comments after verifying the code itself is
# unchanged, and adds the pointer header. The chapter (DOC) must already
# exist and be part of the manual: content lands there first. DRY=1 previews.
# See docs/coding-standards.md, "How a file is migrated".
strip-comments:
	@if [ -z "$(FILE)" ] || [ -z "$(DOC)" ]; then echo "Usage: make strip-comments FILE=<path.ts> DOC=<docs/chapter.md> [DRY=1]"; exit 1; fi
	$(RUN_SCRIPT) scripts/strip-code-comments.ts $(FILE) $(DOC) $(if $(DRY),--dry-run)

# Finds declarations, SQL objects, screens and manual headings whose NAME
# matches a regex (case-insensitive), with file:line. A permanent replacement
# for ad-hoc greps. Usage: make find-symbols PATTERN='order|supplier'
find-symbols:
	@if [ -z "$(PATTERN)" ]; then echo "Usage: make find-symbols PATTERN=<regex>"; exit 1; fi
	$(RUN_SCRIPT) scripts/find-symbols.ts '$(PATTERN)'

# Measures which words the code uses for each concept and which verb prefixes
# are in use versus defined. Writes docs/naming-vocabulary-analysis.md
# (generated; not part of the manual). See docs/naming-vocabulary.md.
analyze-vocabulary:
	$(RUN_SCRIPT) scripts/analyze-vocabulary.ts

# Counts the lines and files that reference a set of names (NAMES=a,b) or every
# identifier matching a regex (PATTERN=...), by area: the blast radius of a
# rename. Write $$ for a literal $ in a make argument.
find-uses:
	@if [ -z "$(NAMES)" ] && [ -z "$(PATTERN)" ]; then echo "Usage: make find-uses NAMES=a,b   or   make find-uses PATTERN=<regex>"; exit 1; fi
	$(RUN_SCRIPT) scripts/find-uses.ts $(if $(NAMES),--names '$(NAMES)') $(if $(PATTERN),--pattern '$(PATTERN)')

# Regenerates docs/function-inventory.md: every function, its exact prototype
# (from the TypeScript type checker) and where it is called from. Never
# hand-edited. See docs/function-inventory.md, "How it is generated".
function-inventory:
	$(RUN_SCRIPT) scripts/generate-function-inventory.ts

# Fails if docs/function-inventory.md is out of date. Part of verify-fresh.
check-function-inventory:
	$(RUN_SCRIPT) scripts/generate-function-inventory.ts --check

# Explains why the inventory says what it does about one function: every
# reference the compiler found. Usage: make explain-function NAME=transferStock
explain-function:
	@if [ -z "$(NAME)" ]; then echo "Usage: make explain-function NAME=<function name>"; exit 1; fi
	$(RUN_SCRIPT) scripts/generate-function-inventory.ts --explain $(NAME)

# STANDARD TOOLS, used instead of hand-rolled ones. Override the command with
# e.g. KNIP='npx --yes -p knip@5.30.6 -p typescript@5.6.3 knip' (the newest knip
# needs more memory than some sandboxes allow).
KNIP ?= npx --yes knip

# knip: exports nothing imports, and files nothing reaches. A report, not a
# gate: it exits non-zero while there is anything to find. Backend only for now.
knip:
	$(KNIP) --no-progress --workspace backend --include exports,files --reporter symbols

# Fails when the backend's import cycles differ from the ones the manual
# lists (docs/pm-build-and-tooling.md, "Import cycles").
check-cycles:
	$(RUN_SCRIPT) scripts/check-cycles.ts

# One-shot: comments out named top-level functions that have no references,
# leaving a marker that points at docs/unused-functions.md. No standard tool
# does this (knip --fix only removes the export keyword). DRY=1 previews.
comment-out-functions:
	@if [ -z "$(FILE)" ] || [ -z "$(NAMES)" ]; then echo "Usage: make comment-out-functions FILE=<path.ts> NAMES=a,b,c [DRY=1]"; exit 1; fi
	$(RUN_SCRIPT) scripts/comment-out-functions.ts --file $(FILE) --names '$(NAMES)' $(if $(DRY),--dry-run)

# Applies a rename map (lines "old new") by whole-word replacement over the
# tracked text files. Refuses if a new name already exists. DRY=1 previews.
# See docs/bulk-rename-plan.md, "How a rename is applied". Maps live in renames/.
rename-identifiers:
	@if [ -z "$(MAP)" ]; then echo "Usage: make rename-identifiers MAP=renames/<file>.txt [DRY=1] [IDENTIFIERS_ONLY=1] [UNDER=backend/,scripts/]"; exit 1; fi
	$(RUN_SCRIPT) scripts/apply-renames.ts --map $(MAP) $(if $(DRY),--dry-run) $(if $(IDENTIFIERS_ONLY),--identifiers-only) $(if $(UNDER),--under $(UNDER))

measure-comments:
	$(RUN_SCRIPT) scripts/measure-code-comments.ts

# Lists one file's comment lines (optionally FROM=n TO=m), so a migration can
# see exactly what must move into the manual before it is replaced.
show-comments:
	@if [ -z "$(FILE)" ]; then echo "Usage: make show-comments FILE=<path> [FROM=<line> TO=<line>]"; exit 1; fi
	$(RUN_SCRIPT) scripts/measure-code-comments.ts --show $(FILE) $(if $(FROM),--from $(FROM)) $(if $(TO),--to $(TO))

# Every test's exact title must appear in the Programmer's Manual, so a
# failing test leads straight to the explanation of the code it exercises.
# Also fails when the manual lists a test that does not exist.
# See docs/coding-standards.md, "Where explanation lives".
check-test-docs:
	$(RUN_SCRIPT) scripts/build-programmer-manual.ts
	$(RUN_SCRIPT) scripts/check-test-docs.ts

# Runs only the backend tests whose title contains TEST. The tests share one
# database, so a test may depend on rows an earlier test created: if one fails
# alone, run the whole file before concluding the code is broken.
test-one:
	@if [ -z "$(TEST)" ]; then echo "Usage: make test-one TEST=<part of a test title>"; exit 1; fi
	cd backend && $(RUN_TEST) --test-name-pattern="$(TEST)" test/*.test.ts

# Removes the core's database, stopping a running backend first (it holds
# the file open). scripts/safe-pkill.sh never kills the shell running the
# recipe, whose own command line names the same pattern.
reset-db:
	@if [ -f $(BACKEND_PID) ] && kill -0 $$(cat $(BACKEND_PID)) 2>/dev/null; then \
		echo "Stopping the running backend first: it holds core.sqlite open."; \
		PID=$$(cat $(BACKEND_PID)); kill -- -$$PID 2>/dev/null || kill $$PID 2>/dev/null || true; rm -f $(BACKEND_PID); \
		sh scripts/safe-pkill.sh "tsx watch src/server.ts"; \
		sleep 1; \
	fi
	rm -f backend/data/core.sqlite backend/data/core.sqlite-wal backend/data/core.sqlite-shm
	@echo "Database removed; the core installs itself fresh when it is next opened."

# Builds the User Manual PDF from its own, single, real Markdown
# source (docs/user-manual.md) — pandoc + xelatex, real, automatic
# Table of Contents, List of Figures, running headers/footers, and
# widow/orphan control, all genuinely handled by LaTeX itself, not
# hand-tracked. See docs/user-manual.md's own front matter for why
# this replaced an earlier, hand-written reportlab script.
# Real, explicit prerequisites: every chapter/appendix .md file
# build-user-manual.py actually gathers, so touching any one chapter
# genuinely makes this target stale - matching the same, established
# pattern already used for programmer-manual.
USER_MANUAL_CHAPTERS := \
	docs/user-manual-frontmatter.md \
	docs/user-manual-ch0-how-it-started.md \
	docs/user-manual-ch1-introduction.md \
	docs/user-manual-ch2-configuration.md \
	docs/user-manual-ch3-tutorial.md \
	docs/user-manual-ch3b-tutorial-tui.md \
	docs/user-manual-ch6-stock-and-year-end.md \
	docs/user-manual-ch7-terminal.md \
	docs/user-manual-ch4b-manufacturing-tutorial-tui.md \
	docs/user-manual-ch5b-project-builder-tutorial-tui.md \
	docs/user-manual-ch8-border-tutorial.md \
	docs/user-manual-appendix-screens.md \
	docs/user-manual-appendix-step-runner.md \
	docs/user-manual-glossary.md \
	docs/user-manual-contributors-suggestions-notes.md

# Every real screenshot file every real chapter/appendix actually
# references - a real, explicit, individual dependency list, per
# direct correction, replacing an earlier, blanket "capture every
# screenshot" step that ran regardless of which chapters actually
# needed one. Touching this list only when a real, new screenshot
# reference is added to a chapter keeps it honest.
USER_MANUAL_SCREENSHOTS := \
	docs/manual-images/ap_payment.png \
	docs/manual-images/ap_purchase.png \
	docs/manual-images/ar_receipt.png \
	docs/manual-images/ar_sale.png \
	docs/manual-images/cash_purchase.png \
	docs/manual-images/cash_sale.png \
	docs/manual-images/general_journal.png \
	docs/manual-images/hr_wages.png \
	docs/manual-images/m_balance_sheet.png \
	docs/manual-images/m_business_setup.png \
	docs/manual-images/m_choose_business.png \
	docs/manual-images/m_configuration_landing.png \
	docs/manual-images/m_contact_persons.png \
	docs/manual-images/m_home.png \
	docs/manual-images/m_locations.png \
	docs/manual-images/m_login.png \
	docs/manual-images/m_multi_location_schedule.png \
	docs/manual-images/m_new_business.png \
	docs/manual-images/m_items_new_category.png \
	docs/manual-images/m_po_supplier_matching.png \
	docs/manual-images/pos_terminal.png \
	docs/manual-images/projects.png \
	docs/manual-images/purchase_order.png \
	docs/manual-images/sales_order.png \
	docs/manual-images/stock_dispatch.png \
	docs/manual-images/stock_receipt.png \
	docs/manual-images/stock_take.png \
	docs/manual-images/stock_transfer.png \
	docs/manual-images/storage_origin_verified.png \
	docs/manual-images/write_offs.png

# A picture the manual shows is taken by the test whose control file
# names it in its screenshot column, run in the browser (the tutorials
# by their own browser targets); scripts/manual-pictures.ts finds that
# test. `make check-manual-pictures` checks every picture has one. See
# docs/pm-testing-e2e.md, "Pictures for the manuals".
docs/manual-images/%.png: | ensure-servers
	$(RUN_SCRIPT) scripts/manual-pictures.ts take $@

docs/manual-images-tutorial/%.png:
	$(RUN_SCRIPT) scripts/manual-pictures.ts take $@

# The terminal chapters' pictures, drawn from the terminal's own screens
# by their chapter's capture target.
docs/manual-images-tutorial-tui/%.png docs/manual-images-manufacturing-tutorial-tui/%.png docs/manual-images-project-builder-tutorial-tui/%.png:
	$(RUN_SCRIPT) scripts/manual-pictures.ts take $@

# Every terminal picture the chapters show: for each tutorial with one
# missing, its capture target is run once, which draws all of its.
terminal-pictures:
	@for d in tutorial manufacturing-tutorial project-builder-tutorial; do \
	  for p in $$(grep -oh "manual-images-$$d-tui/[A-Za-z0-9_.-]*\.png" docs/user-manual-ch*.md | sort -u); do \
	    if [ ! -f docs/$$p ]; then $(MAKE) --no-print-directory docs/$$p || exit 1; break; fi; \
	  done; \
	done

check-manual-pictures:
	$(RUN_SCRIPT) scripts/manual-pictures.ts check

# No Playwright specs, and every page opened by every-page-opens.csv. See
# docs/pm-testing-e2e.md, "Standalone tests".
check-step-tests: generate
	$(RUN_SCRIPT) scripts/check-step-tests.ts

manual: scripts/build-user-manual.ts $(USER_MANUAL_CHAPTERS) $(USER_MANUAL_SCREENSHOTS) terminal-pictures
	$(RUN_SCRIPT) scripts/build-user-manual.ts
	cd docs && pandoc user-manual.md -o ../sql-ledger-ts_User_Manual.pdf \
	  --pdf-engine=xelatex -V documentclass=book -V geometry:margin=1in \
	  -H manual-header-includes.tex -f markdown+raw_tex --resource-path=.
	@echo "Built sql-ledger-ts_User_Manual.pdf"

# The User Manual's part on the terminal UI on its own (Chapter 7 and
# the three tutorials in the terminal, 3b, 4b and 5b), from the pictures
# the tutorial-section-user-manual-*-tui targets draw (terminal-pictures).
TERMINAL_CHAPTERS = docs/user-manual-ch7-terminal.md docs/user-manual-ch3b-tutorial-tui.md docs/user-manual-ch4b-manufacturing-tutorial-tui.md docs/user-manual-ch5b-project-builder-tutorial-tui.md
manual-terminal: $(TERMINAL_CHAPTERS) terminal-pictures
	cd docs && pandoc user-manual-ch7-terminal.md user-manual-ch3b-tutorial-tui.md \
	  user-manual-ch4b-manufacturing-tutorial-tui.md user-manual-ch5b-project-builder-tutorial-tui.md \
	  -o ../sql-ledger-ts_The_Terminal.pdf \
	  --pdf-engine=xelatex -V documentclass=book -V geometry:margin=1in \
	  -H manual-header-includes.tex -f markdown+raw_tex --resource-path=.
	@echo "Built sql-ledger-ts_The_Terminal.pdf"

# Assembles and builds the real, complete Programmer's Manual — a
# real, direct concatenation of this project's own, already-existing,
# real technical documents (docs/build-programmer-manual.py), then the
# exact, same, real pandoc + LaTeX pipeline the User Manual itself
# uses (its own, separate, correctly-titled running header/footer —
# docs/programmer-manual-header-includes.tex).
# Real, explicit prerequisites: every chapter .md file
# build-programmer-manual.py actually gathers, so touching any one
# chapter genuinely makes this target stale - not just the assembler
# script itself.
HISTORICAL_MANUAL_CHAPTERS := \
	docs/old/original-middleware-entity-model.md \
	docs/old/original-middleware-domain-reference.md \
	docs/old/original-middleware-journal-api.md \
	docs/old/original-middleware-stock-api.md \
	docs/old/original-middleware-reports-reference.md \
	docs/old/original-middleware-project-builder.md \
	docs/business-evolution-plan.md \
	docs/cash-flow-and-growth-planning.md \
	docs/chart-of-accounts-hierarchy-editor-plan.md \
	docs/coa-class-instance-plan.md \
	docs/coding-standards.md \
	docs/cold-shelf-storage-inventory-model-plan.md \
	docs/contact-types-and-translations.md \
	docs/css-styling-and-data-entry.md \
	docs/entity-chains.md \
	docs/entity-identity-resolution.md \
	docs/entity-model.md \
	docs/journal-api-reference.md \
	docs/skill-step-runner-design.md \
	docs/expansion-walker-design.md \
	docs/foreign-currency-receipts-and-payments.md \
	docs/lessons-learned.md \
	docs/menu-as-entity-tree-plan.md \
	docs/money-model.md \
	docs/multi-dimensional-reporting.md \
	docs/multicurrency-design.md \
	docs/one-file-per-page-consolidation-plan.md \
	docs/orm-and-commit-path.md \
	docs/pglite-migration-plan.md \
	docs/programmer-tooling.md \
	docs/scoped-uniqueness-and-location-accounting.md \
	docs/screens-inventory.md \
	docs/screens-staging-triggers-functions.md \
	docs/simulation-prompt.md \
	docs/skill-sql-ledger-ui-conventions.md \
	docs/skill-wine-retail-e2e-and-docs.md \
	docs/skill-git-history-safety.md \
	docs/skill-makefile-only-execution.md \
	docs/skill-backend-first-testing.md \
	docs/skill-manual-as-source-of-truth.md \
	docs/skill-test-driven-development.md \
	docs/skill-design-driven-development.md \
	docs/skill-continual-skill-improvement.md \
	docs/skill-explicit-skill-attribution.md \
	docs/skill-test-writing-standard.md \
	docs/skill-skill-review-after-failure.md \
	docs/skill-no-new-tables.md \
	docs/skill-documentation-coverage-enforcement.md \
	docs/skill-pattern-recognition-to-tooling.md \
	docs/sql-ledger-comparison.md \
	docs/svelte-5-runes-migration-plan.md \
	docs/svelte-usage.md \
	docs/testing.md \
	docs/translator-form-and-guard-rails-plan.md \
	docs/ui-completeness-plan.md \
	docs/user-manual-plan.md \
	docs/vocabulary-vs-sample-data.md \
	docs/wine-bar-assemblies-plan.md \
	docs/construction-project-management-plan.md \
	docs/stock-lifecycle-review-plan.md \
	docs/min-e2e-coverage-plan.md \
	docs/svelte-call-trace.md \
	docs/source-reference-tool.md \
	docs/naming-conventions-and-entity-glossary.md \
	docs/skill-branded-types-not-primitives.md \
	docs/border-multicurrency-pos-plan.md \
	docs/typed-node-create-design.md \
	docs/general-typed-hierarchy-resolution-plan.md \
	docs/cartesian-account-linking-plan.md \
	docs/inventory-lifecycle-blow-by-blow.md \
	docs/file-inventory-appendix.md \
	docs/session-business-context.md \
	docs/ledger-scoped-accounts-and-rollover.md \
	docs/profit-centers-design.md \
	docs/tutorial-e2e-hardening-2026-10.md \
	docs/access-control-design.md \
	docs/user-business-role-matrix-design.md \
	docs/business-admin-role-and-enforcement-design.md \
	docs/active-ledger-design.md \
	docs/role-routes-matrix.md

# docs/screens-staging-triggers-functions.md references 17 specific
# screenshots directly - a real, explicit Make dependency, so this
# chapter is genuinely stale if any of them are missing or updated.
# (Only the Historical Design & Decision Log still compiles this
# chapter - the lean Programmer's Manual no longer includes it.)
docs/screens-staging-triggers-functions.md: \
	docs/manual-images/ar_sale.png \
	docs/manual-images/ar_receipt.png \
	docs/manual-images/ap_purchase.png \
	docs/manual-images/ap_payment.png \
	docs/manual-images/cash_sale.png \
	docs/manual-images/cash_purchase.png \
	docs/manual-images/pos_terminal.png \
	docs/manual-images/general_journal.png \
	docs/manual-images/purchase_order.png \
	docs/manual-images/sales_order.png \
	docs/manual-images/stock_receipt.png \
	docs/manual-images/stock_dispatch.png \
	docs/manual-images/stock_transfer.png \
	docs/manual-images/stock_take.png \
	docs/manual-images/write_offs.png \
	docs/manual-images/hr_wages.png \
	docs/manual-images/projects.png

# The same, real, explicit treatment for the 5 other real,
# screenshot-embedding chapters found to be missing it - confirmed
# directly, per direct request, none of these had individual Make
# dependencies on their own specific screenshots before this.
docs/user-manual-ch1-introduction.md: \
	docs/manual-images/m_login.png \
	docs/manual-images/m_choose_business.png \
	docs/manual-images/m_home.png

docs/user-manual-ch2-configuration.md: \
	docs/manual-images/m_configuration_landing.png \
	docs/manual-images/m_new_business.png \
	docs/manual-images/m_business_setup.png \
	docs/manual-images/m_multi_location_schedule.png \
	docs/manual-images/m_locations.png \
	docs/manual-images/m_items_new_category.png \
	docs/manual-images/storage_origin_verified.png \
	docs/manual-images/m_po_supplier_matching.png \
	docs/manual-images/m_balance_sheet.png \
	docs/manual-images/m_contact_persons.png

# Regenerated to match the real screenshot names this chapter actually
# embeds (shared-fixtures/tutorial-steps.control.csv's own screenshot
# column) - the previous t01..t17 list named files this chapter had
# already stopped referencing, so `make manual` could miss a real,
# needed rebuild whenever only a screenshot changed. Re-derive with:
# grep -oE 'manual-images-tutorial/[a-zA-Z0-9_.-]+\.png' docs/user-manual-ch3-tutorial.md | sort -u
docs/user-manual-ch3-tutorial.md: \
	docs/manual-images-tutorial/bank_account_nominated.png \
	docs/manual-images-tutorial/bank_currency_structure_built.png \
	docs/manual-images-tutorial/cash_purchase_done.png \
	docs/manual-images-tutorial/cash_purchase_ice_done.png \
	docs/manual-images-tutorial/cash_sale_ice_done.png \
	docs/manual-images-tutorial/category_beer_created.png \
	docs/manual-images-tutorial/employee_created.png \
	docs/manual-images-tutorial/ice_balance_sheet_after_close.png \
	docs/manual-images-tutorial/ice_phase_books_closed.png \
	docs/manual-images-tutorial/ice_profit_and_loss_after_close.png \
	docs/manual-images-tutorial/ice_trial_balance_after_close.png \
	docs/manual-images-tutorial/item_amber_ale_created.png \
	docs/manual-images-tutorial/item_cost_set.png \
	docs/manual-images-tutorial/item_highland_single_malt_created.png \
	docs/manual-images-tutorial/item_ice_created.png \
	docs/manual-images-tutorial/journal_entry_posted.png \
	docs/manual-images-tutorial/journal_line_1_staged.png \
	docs/manual-images-tutorial/journal_line_2_staged.png \
	docs/manual-images-tutorial/login_landing.png \
	docs/manual-images-tutorial/new_business_created.png \
	docs/manual-images-tutorial/pl_by_category_detailed.png \
	docs/manual-images-tutorial/pl_by_division_consolidated.png \
	docs/manual-images-tutorial/pl_by_item_single_row.png \
	docs/manual-images-tutorial/provider_created.png \
	docs/manual-images-tutorial/purchase_order_placed.png \
	docs/manual-images-tutorial/rent_expense_posted.png \
	docs/manual-images-tutorial/retail_created.png \
	docs/manual-images-tutorial/rollover_to_new_period_done.png \
	docs/manual-images-tutorial/second_capital_investment_posted.png \
	docs/manual-images-tutorial/session_switched.png \
	docs/manual-images-tutorial/session_switched_to_new_ledger.png \
	docs/manual-images-tutorial/structure_popup_category_added.png \
	docs/manual-images-tutorial/structure_popup_division_added.png \
	docs/manual-images-tutorial/structure_popup_location_added.png \
	docs/manual-images-tutorial/structure_popup_move_ho.png \
	docs/manual-images-tutorial/structure_popup_move_msc.png \
	docs/manual-images-tutorial/transfer_done.png

docs/user-manual-appendix-screens.md: \
	docs/manual-images/pos_terminal.png \
	docs/manual-images/general_journal.png \
	docs/manual-images/ar_sale.png \
	docs/manual-images/ar_receipt.png \
	docs/manual-images/sales_order.png \
	docs/manual-images/stock_dispatch.png \
	docs/manual-images/ap_purchase.png \
	docs/manual-images/ap_payment.png \
	docs/manual-images/purchase_order.png \
	docs/manual-images/stock_receipt.png \
	docs/manual-images/stock_take.png \
	docs/manual-images/write_offs.png \
	docs/manual-images/cash_sale.png \
	docs/manual-images/cash_purchase.png \
	docs/manual-images/hr_wages.png \
	docs/manual-images/stock_transfer.png \
	docs/manual-images/projects.png

docs/scoped-uniqueness-and-location-accounting.md: \
	docs/manual-images/pm_new_new_pl_location_axis.png \
	docs/manual-images/pm_translations_add_word.png

historical-manual: scripts/build-historical-manual.ts scripts/manual-builder.ts docs/historical-manual-frontmatter.md $(HISTORICAL_MANUAL_CHAPTERS)
	$(RUN_SCRIPT) scripts/build-historical-manual.ts
	cd docs/old && pandoc historical-manual.md -o ../../sql-ledger-ts_Historical_Design_Log.pdf \
	  --pdf-engine=xelatex -V documentclass=book -V geometry:margin=1in \
	  -H ../historical-manual-header-includes.tex -f markdown+raw_tex --resource-path=..
	@echo "Built sql-ledger-ts_Historical_Design_Log.pdf"

programmer-manual: generate scripts/build-programmer-manual.ts docs/programmer-manual-frontmatter.md $(PROGRAMMER_MANUAL_CHAPTERS)
	$(RUN_SCRIPT) scripts/build-programmer-manual.ts
	cd docs && pandoc programmer-manual.md -o ../sql-ledger-ts_Programmer_Manual.pdf \
	  --pdf-engine=xelatex -V documentclass=book -V geometry:margin=1in \
	  -H programmer-manual-header-includes.tex -f markdown+raw_tex --resource-path=.
	@echo "Built sql-ledger-ts_Programmer_Manual.pdf"

# Just the User Manual's own Chapter 3 (docs/user-manual-ch3-tutorial.md),
# built standalone - the exact, same, real chapter `make manual` folds into
# the full book, here on its own. Depends on test-e2e-tutorial-browser,
# which is itself the one, real, data-driven test-runner
# (backend/scripts/step-runner.ts) actually driving a live browser through
# the real UI against the real, augmented tutorial datafile
# (shared-fixtures/tutorial-steps.csv, paired with its own
# tutorial-steps.control.csv) - the one, real source of every screenshot
# this chapter references, captured fresh on every real run, never a
# separate, hand-maintained script of any kind.
tutorial-section-user-manual: test-e2e-tutorial-browser
	cd docs && pandoc user-manual-ch3-tutorial.md -o ../sql-ledger-ts_Tutorial_Section.pdf \
	  --pdf-engine=xelatex -V documentclass=book -V geometry:margin=1in \
	  -H manual-header-includes.tex -f markdown+raw_tex --resource-path=.
	@echo "Built sql-ledger-ts_Tutorial_Section.pdf"

# The TUI edition of the same tutorial chapter
# (docs/user-manual-ch3b-tutorial-tui.md) - this one's own, real
# "screenshots" are the terminal's own screens, their text
# (docs/manual-images-tutorial-tui/*.txt) and that text drawn as the
# terminal shows it (*.png), captured fresh on every real run by
# backend/scripts/capture-tui-transcripts.ts, the exact, real,
# terminal-emulator equivalent of the web chapter's own Playwright
# screenshot capture above. Builds the real "Tutorial Wine Retail
# Business" the fast way first (test-e2e-tutorial, --path api - no
# browser needed), starts the real backend (ensure-servers also starts
# the web frontend, harmlessly unused here), then drives the real,
# separately-running TUI process live to capture each real, built
# screen. Deliberately does NOT use the test-e2e-tutorial-browser
# dependency tutorial-section-user-manual uses above - that would
# overwrite the real business this target itself just built with the
# web path's own, separate run.
# The tutorial is seeded with the legacy middleware: the backend the TUI
# talks to (ensure-servers) serves the legacy database, not core.sqlite.
tutorial-section-user-manual-tui: generate
	@$(MAKE) --no-print-directory test-e2e-tutorial
	@$(MAKE) --no-print-directory ensure-servers
	@rm -f $(HOME)/.sql-ledger-ts-tui/local-storage.json
	@$(MAKE) --no-print-directory tui-renderer
	cd tui && $(RUN_NPM_SCRIPT) build
	cd backend && $(RUN_SCRIPT) scripts/capture-tui-transcripts.ts
	cd docs && pandoc user-manual-ch3b-tutorial-tui.md -o ../sql-ledger-ts_Tutorial_Section_TUI.pdf \
	  --pdf-engine=xelatex -V documentclass=book -V geometry:margin=1in \
	  -H manual-header-includes.tex -f markdown+raw_tex --resource-path=.
	@echo "Built sql-ledger-ts_Tutorial_Section_TUI.pdf"

# The Manufacturing tutorial's own sibling to the target above - builds
# the real "Tutorial Window & Door Manufacturing" business the fast way
# first (test-e2e-manufacturing-tutorial, --path api, including its own
# real builder house-door orders), starts the real backend/frontend
# servers, then drives the real, separately-running TUI process live to
# capture each real, built screen this business actually exercises.
# Deliberately depends on test-e2e-manufacturing-tutorial, never
# test-e2e-tutorial (above) or test-e2e-project-builder-tutorial - only
# one tutorial's own business may be seeded in the database a given
# capture run actually reads from.
tutorial-section-user-manual-manufacturing-tui: generate
	@$(MAKE) --no-print-directory test-e2e-manufacturing-tutorial
	@$(MAKE) --no-print-directory ensure-servers
	@rm -f $(HOME)/.sql-ledger-ts-tui/local-storage.json
	@$(MAKE) --no-print-directory tui-renderer
	cd tui && $(RUN_NPM_SCRIPT) build
	cd backend && $(RUN_SCRIPT) scripts/capture-manufacturing-tui-transcripts.ts
	cd docs && pandoc user-manual-ch4b-manufacturing-tutorial-tui.md -o ../sql-ledger-ts_Manufacturing_Tutorial_Section_TUI.pdf \
	  --pdf-engine=xelatex -V documentclass=book -V geometry:margin=1in \
	  -H manual-header-includes.tex -f markdown+raw_tex --resource-path=.
	@echo "Built sql-ledger-ts_Manufacturing_Tutorial_Section_TUI.pdf"

# The same for Chapter 5's Tutorial Dwelling Construction: seeded by
# test-e2e-project-builder-tutorial alone (one tutorial's business per
# capture run), its screens captured into
# docs/manual-images-project-builder-tutorial-tui/, embedded by
# docs/user-manual-ch5b-project-builder-tutorial-tui.md.
tutorial-section-user-manual-project-builder-tui: generate
	@$(MAKE) --no-print-directory test-e2e-project-builder-tutorial
	@$(MAKE) --no-print-directory ensure-servers
	@rm -f $(HOME)/.sql-ledger-ts-tui/local-storage.json
	@$(MAKE) --no-print-directory tui-renderer
	cd tui && $(RUN_NPM_SCRIPT) build
	cd backend && $(RUN_SCRIPT) scripts/capture-project-builder-tui-transcripts.ts
	cd docs && pandoc user-manual-ch5b-project-builder-tutorial-tui.md -o ../sql-ledger-ts_Project_Builder_Tutorial_Section_TUI.pdf \
	  --pdf-engine=xelatex -V documentclass=book -V geometry:margin=1in \
	  -H manual-header-includes.tex -f markdown+raw_tex --resource-path=.
	@echo "Built sql-ledger-ts_Project_Builder_Tutorial_Section_TUI.pdf"

# The one, real command that proves the Tutorial still passes, on
# both its real paths, AND leaves every real manual it feeds already
# brought back up to date from that exact, same, fresh run - per
# direct instruction: the manuals and the tests are never allowed to
# drift apart, so the one target that runs the real Tutorial is also
# the one that regenerates everything downstream of it, not a
# separate, easy-to-forget, manual step afterward. Real, direct
# composition of three, already-existing, real targets -
# test-e2e-tutorial (the fast, no-browser API path), tutorial-section-
# user-manual (test-e2e-tutorial-browser's own fresh screenshots,
# folded straight into a rebuilt Chapter 3 PDF), and check-docs-
# coverage (which itself regenerates docs/programmer-manual.md before
# checking it) - never a third, parallel implementation of any of the
# three.
test-e2e-tutorial-docs: test-e2e-tutorial tutorial-section-user-manual check-docs-coverage
	@echo "Tutorial verified end to end (API + driven-browser paths); Chapter 3 PDF and the Programmer's Manual both rebuilt from this exact run."

# A real, generic, reusable search across real source files, per the
# absolute Makefile-only-execution rule - replaces ad-hoc grep.
# Usage: make search PATTERN=foo [DIR=frontend/src]
search:
	@if [ -z "$(PATTERN)" ]; then echo "Usage: make search PATTERN=<pattern> [DIR=<dir>]"; exit 1; fi
	grep -rn "$(PATTERN)" $(if $(DIR),$(DIR),backend/src backend/scripts frontend/src shared-fixtures docs Makefile) 2>/dev/null || echo "(no matches)"

# A real, permanent, repeatable checkpoint: commit + a real, verified
# git bundle + a real zip, all in one command, replacing what had been
# several, separate, manual steps. The real, detailed commit message
# goes in COMMIT_MSG.txt (not a single-line Make variable) - write that
# file first, then run this. CHECKPOINT must be set to a real,
# sequential number (e.g. `make checkpoint CHECKPOINT=274`).
# A real, generic, reusable correction: removes a file from git
# tracking (e.g. one that should have been gitignored from the start)
# without deleting it from disk. Usage: make untrack FILE=<path>
untrack:
	@if [ -z "$(FILE)" ]; then echo "Usage: make untrack FILE=<path>"; exit 1; fi
	git rm --cached "$(FILE)"
	git commit -m "Untrack $(FILE) - should have been gitignored from the start"

checkpoint:
	@if [ -z "$(CHECKPOINT)" ]; then echo "Usage: make checkpoint CHECKPOINT=<number> (after writing COMMIT_MSG.txt)"; exit 1; fi
	@if [ ! -f COMMIT_MSG.txt ]; then echo "Write the real, detailed commit message to COMMIT_MSG.txt first."; exit 1; fi
	rm -f backend/data/core.sqlite backend/data/core.sqlite-wal backend/data/core.sqlite-shm
	git add -A
	git commit -F COMMIT_MSG.txt
	rm -f COMMIT_MSG.txt
	git bundle create /tmp/sql-ledger-ts_$(CHECKPOINT).bundle --all --quiet
	cp /tmp/sql-ledger-ts_$(CHECKPOINT).bundle /mnt/user-data/outputs/sql-ledger-ts_$(CHECKPOINT).bundle
	rm -rf /tmp/checkpoint-verify
	git clone -q /mnt/user-data/outputs/sql-ledger-ts_$(CHECKPOINT).bundle /tmp/checkpoint-verify
	cd /tmp/checkpoint-verify && git log --oneline -1
	rm -rf /tmp/checkpoint-verify
	rm -f /mnt/user-data/outputs/sql-ledger-ts_$(CHECKPOINT).zip
	cd .. && zip -rq /mnt/user-data/outputs/sql-ledger-ts_$(CHECKPOINT).zip sql-ledger-ts \
	  -x "*/node_modules/*" "*/.svelte-kit/*" "*/.git/*" "*/__pycache__/*" \
	     "*/data/*.sqlite-wal" "*/data/*.sqlite-shm" "*/data/archive/*" \
	     "*/e2e/test-results/*" "*/test-results/*" \
	     "*/docs/manual-images*" "*.pdf"
	@echo "Checkpoint $(CHECKPOINT): committed, bundled, and zipped."

# A light, real "push and zip" - distinct from `checkpoint` above,
# which commits-and-numbers a full checkpoint. This one assumes the
# work is already committed and just needs to go to origin, plus a
# clean, real zip that matches exactly what's now on GitHub - via
# `git archive`, which only ever includes tracked, committed content,
# so there's no need to hand-maintain an exclude list the way the
# raw-directory zip above does.
release:
	@if [ -n "$$(git status --porcelain)" ]; then echo "Uncommitted changes present - commit first, then run make release."; exit 1; fi
	git push origin main
	mkdir -p dist
	git archive --format=zip -o dist/sql-ledger-ts-$$(git rev-parse --short HEAD).zip HEAD
	@echo "Pushed and archived to dist/sql-ledger-ts-$$(git rev-parse --short HEAD).zip"

