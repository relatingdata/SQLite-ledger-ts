.PHONY: all traceability check-traceability analyze-classification analyze-vocabulary backend backend-erlang call-graph core-erlang check-backend-types check-cycles check-docs-coverage check-docs-staleness check-frontend check-function-inventory check-hierarchy-names check-manual check-manual-pictures check-no-python check-node-refs check-schema-table-count check-screens-described check-step-tests check-test-docs check-translations check-unit-levels check-unused checkpoint clean comment-out-functions dev ensure-servers explain-function find-symbols find-uses format-application-config frontend function-inventory generate generator historical-manual install knip load-translations-api load-translations-ui manual manual-diagrams manual-terminal measure-comments print-screen programmer-manual release rename-identifiers reset-db screens-inventory search servers-status show-comments source-reference stop-servers strip-comments svelte-call-trace pictures test test-e2e-border-tutorial test-e2e-border-tutorial-browser test-e2e-border-tutorial-text test-e2e-manufacturing-tutorial test-e2e-manufacturing-tutorial-browser test-e2e-project-builder-tutorial test-e2e-project-builder-tutorial-browser test-e2e-tutorial test-e2e-tutorial-browser test-e2e-tutorial-docs test-e2e-tutorial-text test-e2e-tutorials test-e2e-tutorials-browser test-e2e-tutorials-text test-e2e-manufacturing-tutorial-text test-e2e-project-builder-tutorial-text test-one test-steps test-steps-browser test-steps-erlang test-unit test-unit-calls test-unit-core test-unit-core-erlang test-unit-gates test-unit-frontend test-unit-store text-frontend tui-renderer tutorial-section-user-manual tutorial-section-user-manual-manufacturing-tui tutorial-section-user-manual-project-builder-tui tutorial-section-user-manual-tui untrack verify-fresh web-frontend

# The JavaScript runtime the scripts run on (node, bun or deno): every
# command below is derived from it. make test RUNTIME=bun, say.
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

# Everything: install, test, and the three manuals.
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

# The backend's own modules: the server's, and the generator's that read the
# entities. Defined before any rule names them as prerequisites, since make
# reads a rule's prerequisites where it reaches the rule (D-7).
SERVER_BEAMS := server/ebin/server.beam server/ebin/loader.beam
GENERATOR_LFE := $(CURDIR)/generator/deps/lfe
GENERATOR_BEAMS := $(patsubst generator/src/%.lfe,generator/ebin/%.beam,$(wildcard generator/src/*.lfe))

dev: generate core/ebin/core.beam $(SERVER_BEAMS) $(GENERATOR_BEAMS)
	@echo "Starting backend (:3001) and frontend (:5173) — Ctrl+C stops both."
	@( \
	  $(BACKEND_ERL) -eval "server:main()" & \
	  BACKEND_PID=$$!; \
	  cd frontend && $(RUN_NPM_SCRIPT) dev & \
	  FRONTEND_PID=$$!; \
	  trap "kill $$BACKEND_PID $$FRONTEND_PID 2>/dev/null" EXIT INT TERM; \
	  wait \
	)

# The backend the screens use: the Erlang one (backend-erlang), on :3001.
backend: backend-erlang

# The web front end (frontend/); `frontend` is the same.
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

# The unit tests in six levels, each building on the one before, so a
# level runs only once everything beneath it passes (docs/pm-testing-unit.md,
# "Levels"). check-unit-levels fails on a test file in no level or in two.
UNIT_GATES    = scripts/check-defects.test.ts scripts/check-traceability.test.ts scripts/makefile.test.ts
UNIT_FRONTEND = frontend/test/format.test.ts frontend/test/journalGrid.test.ts frontend/test/entityTree.test.ts frontend/test/org-chart-layout.test.ts
UNIT_STORE    = backend/test/application-config.test.ts
UNIT_CORE     = backend/test/core-api.test.ts
UNIT_CALLS    = backend/scripts/step-runner.test.ts

# Each test file opens its own temporary database (an Erlang backend of its own where it needs one).
# The repository's own gates, on scratch repositories.
test-unit-gates:
	cd backend && $(RUN_TEST) $(UNIT_GATES:%=../%)

test-unit-frontend: test-unit-gates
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
BACKEND_ERL = erl -noshell -pa $(CURDIR)/core/ebin $(CURDIR)/core/deps/esqlite/ebin $(CURDIR)/server/ebin $(CURDIR)/generator/ebin $(CURDIR)/generator/deps/lfe/ebin

server/ebin/%.beam: server/%.erl
	@mkdir -p server/ebin
	erlc -o server/ebin $<

backend-erlang: core/ebin/core.beam $(SERVER_BEAMS) $(GENERATOR_BEAMS)
	$(BACKEND_ERL) -eval "server:main()"

test-unit-core-erlang: test-unit-store core/ebin/core.beam core/ebin/core_tests.beam
	$(CORE_ERL) -eval "case eunit:test(core_tests, []) of ok -> halt(0); _ -> halt(1) end."

# Its tests start backends of their own, so it builds them (D-7).
test-unit-core: test-unit-core-erlang core/ebin/core.beam $(SERVER_BEAMS) $(GENERATOR_BEAMS)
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
	cd backend && $(RUN_SCRIPT) ../scripts/check-posting-rules-tested.mts

# Every call is made by some test, or listed as not tested yet
# (docs/pm-testing-e2e.md, "Every call tested"); with CALLS_LOG, by the
# calls a run made.
check-calls-tested:
	cd backend && $(RUN_SCRIPT) ../scripts/check-calls-tested.mts $(if $(LOG),$(LOG),)

# Every hand-written screen, web or TUI, is listed as debt in the manual
# (docs/pm-application-config.md, "One description, two front ends").
check-screens-described:
	cd backend && $(RUN_SCRIPT) ../scripts/check-screens-described.ts

# The requirements of the Functional Specification, the tests verifying
# them and the traceability matrix agree; `make traceability` writes the
# matrix (docs/pm-quality-and-change-control.md, "Requirements and their tests").
check-traceability:
	cd backend && $(RUN_SCRIPT) ../scripts/check-traceability.mts

traceability:
	cd backend && $(RUN_SCRIPT) ../scripts/check-traceability.mts --write

# The defect register and the tests reproducing each defect agree
# (docs/pm-quality-and-change-control.md, "Defects").
check-defects:
	cd backend && $(RUN_SCRIPT) ../scripts/check-defects.mts

# The two specifications name every route, posting rule, call, Makefile
# target and kind (docs/pm-build-and-tooling.md, "Gates").
check-specs:
	cd backend && $(RUN_SCRIPT) ../scripts/check-specs.ts

# Every menu, screen and frontend text in every language
# (docs/pm-translations.md).
check-translations: generate
	cd backend && $(RUN_SCRIPT) scripts/check-translations.ts

check-unit-levels:
	@$(RUN_SCRIPT) scripts/check-unit-levels.ts $(UNIT_GATES) -- $(UNIT_FRONTEND) -- $(UNIT_STORE) -- $(UNIT_CORE) -- $(UNIT_CALLS)

# The calls every test makes, logged by the backend (CALLS_LOG), so that
# check-calls-tested knows which calls no test makes.
CALLS_LOG_FILE = $(CURDIR)/backend/data/calls-used.log
test: generate
	rm -f $(CALLS_LOG_FILE)
	CALLS_LOG=$(CALLS_LOG_FILE) $(MAKE) test-unit
	CALLS_LOG=$(CALLS_LOG_FILE) $(MAKE) test-steps-erlang
	$(MAKE) check-calls-tested LOG=$(CALLS_LOG_FILE)
	$(MAKE) check-frontend
	$(MAKE) check-manual

# The manual and the code may not differ. Every gate runs and reports, and
# one failing gate never hides another; `make test`, the pre-commit hook
# (githooks/pre-commit) and CI (.github/workflows/check.yml) all run this.
# See docs/pm-build-and-tooling.md, "Gates".
MANUAL_GATES = check-specs check-defects check-traceability check-calls-tested check-translations check-posting-rules-tested check-hierarchy-names check-screens-described check-unit-levels check-backend-types check-docs-coverage check-docs-staleness check-test-docs check-function-inventory check-cycles check-schema-table-count check-unused check-no-python check-step-tests check-manual-pictures
check-manual:
	@fail=0; for g in $(MANUAL_GATES); do \
	  $(MAKE) -s $$g || { echo "GATE FAILED: $$g"; fail=1; }; \
	done; exit $$fail

# The tutorial fixture (shared-fixtures/tutorial-steps.csv) through the
# backend's frontend API: no browser, no running servers. The step runner
# starts an Erlang backend of its own on a fresh database, and the
# fixture builds its own business from scratch.
comma := ,

# The four tutorials (docs/pm-testing-e2e.md, "The tutorials"), each on
# a fresh database: test-e2e-<tutorial> through the API path,
# test-e2e-<tutorial>-browser in the browser and test-e2e-<tutorial>-text
# in the terminal UI (the servers restarted on a fresh database first);
# test-e2e-tutorials[-browser|-text] runs all four.
TUTORIALS := tutorial manufacturing-tutorial project-builder-tutorial border-tutorial

$(addprefix test-e2e-,$(TUTORIALS)): test-e2e-%:
	cd backend && $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/$*-steps.csv --path api --non-interactive

$(addsuffix -browser,$(addprefix test-e2e-,$(TUTORIALS)) test-e2e-tutorials): test-e2e-%-browser: generate
	RUN_SCRIPT="$(RUN_SCRIPT)" $(RUN_SCRIPT) scripts/run-step-tests.ts ui $(if $(filter tutorials,$*),tutorials,$*)

$(addsuffix -text,$(addprefix test-e2e-,$(TUTORIALS)) test-e2e-tutorials): test-e2e-%-text: generate tui-renderer
	cd tui && $(RUN_NPM_SCRIPT) build
	RUN_SCRIPT="$(RUN_SCRIPT)" $(RUN_SCRIPT) scripts/run-step-tests.ts text $*

test-e2e-tutorials: $(addprefix test-e2e-,$(TUTORIALS))

# Every standalone test in shared-fixtures/tests/, each on a fresh
# database, through the API and in the browser; TEST=a,b runs only those
# (docs/pm-testing-e2e.md, "Standalone tests").
test-steps: generate
	RUN_SCRIPT="$(RUN_SCRIPT)" $(RUN_SCRIPT) scripts/run-step-tests.ts api $(subst $(comma), ,$(TEST))

# On the Erlang backend, every posting rule must also be posted at least
# once in the run (the backend writes each it posts to POSTING_RULES_LOG).
RULES_LOG = $(CURDIR)/backend/data/posting-rules-used.log
test-steps-erlang: generate
	rm -f $(RULES_LOG)
	POSTING_RULES_LOG=$(RULES_LOG) RUN_SCRIPT="$(RUN_SCRIPT)" $(RUN_SCRIPT) scripts/run-step-tests.ts erl
	POSTING_RULES_LOG=$(RULES_LOG) RUN_SCRIPT="$(RUN_SCRIPT)" $(RUN_SCRIPT) scripts/run-step-tests.ts erl tutorials
	cd backend && $(RUN_SCRIPT) ../scripts/check-posting-rules-tested.mts $(RULES_LOG)

test-steps-browser: generate
	RUN_SCRIPT="$(RUN_SCRIPT)" $(RUN_SCRIPT) scripts/run-step-tests.ts ui $(subst $(comma), ,$(TEST))

# --- Generated from application/application.entities ---------------------------
# The screens, the API module and the screens' behaviour (build output,
# ignored by git). See "Application Configuration as Entities" in the
# Programmer's Manual.
APPLICATION_CONFIG ?= application/application.entities
GENERATOR_ERL = erl -noshell -pa $(GENERATOR_LFE)/ebin -pa $(CURDIR)/generator/ebin

$(GENERATOR_LFE)/ebin/lfe.beam:
	sh generator/fetch_deps.sh

generator/ebin/%.beam: generator/src/%.lfe | $(GENERATOR_LFE)/ebin/lfe.beam
	@mkdir -p generator/ebin
	PATH=$(GENERATOR_LFE)/bin:$$PATH lfec -o generator/ebin $<

generator: $(GENERATOR_BEAMS)

# Make-style: regenerates only when the entities or the generator changed.
generate: application/.generated
application/.generated: $(APPLICATION_CONFIG) $(GENERATOR_BEAMS) frontend/src/lib/api-runtime.ts frontend/src/lib/screen-library.ts
	$(GENERATOR_ERL) -eval "'app-generate':main([\"$(APPLICATION_CONFIG)\", \"frontend\"]), halt()."
	@touch $@

# A screen's configuration as written: make print-screen SCREENS="/arap/cash-sale /arap/ar-sale"
print-screen:
	@cd backend && $(RUN_SCRIPT) scripts/print-screen.ts ../$(APPLICATION_CONFIG) $(SCREENS)

# After editing application/application.entities or shared-fixtures/steps.entities by hand.
format-application-config:
	cd backend && $(RUN_SCRIPT) scripts/entities-format.ts ../$(APPLICATION_CONFIG) && $(RUN_SCRIPT) scripts/entities-format.ts ../shared-fixtures/steps.entities

# Loads every translation (shared-fixtures/translations-steps.csv) into
# the running servers on a fresh database, through the API.
load-translations-api: reset-db ensure-servers
	@echo "Loading every real translation via the API path..."
	cd backend && STEP_RUNNER_API_URL=http://localhost:3001 $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/translations-steps.csv --path api --non-interactive

# The same, through the browser's /setup/translations screen (slower).
load-translations-ui: reset-db ensure-servers
	@echo "Loading every real translation via the real, driven UI path..."
	cd backend && $(RUN_SCRIPT) scripts/step-runner.ts ../shared-fixtures/translations-steps.csv --path ui --non-interactive

# Whether the servers this Makefile started are up: a pid file each, and
# an answer to a request (a stale pid file counts as not running).
PID_DIR ?= /tmp/sql-ledger-ts-pids
BACKEND_PID := $(PID_DIR)/backend.pid
FRONTEND_PID := $(PID_DIR)/frontend.pid

define BACKEND_HEALTHY
[ -f $(BACKEND_PID) ] && kill -0 $$(cat $(BACKEND_PID)) 2>/dev/null && curl -sf --data-binary getHealth http://localhost:3001/api/call > /dev/null 2>&1
endef
define FRONTEND_HEALTHY
[ -f $(FRONTEND_PID) ] && kill -0 $$(cat $(FRONTEND_PID)) 2>/dev/null && curl -sf http://localhost:5173 > /dev/null 2>&1
endef

servers-status:
	@mkdir -p $(PID_DIR)
	@if $(BACKEND_HEALTHY); then echo "backend: healthy (pid $$(cat $(BACKEND_PID)))"; else echo "backend: not running/healthy"; fi
	@if $(FRONTEND_HEALTHY); then echo "frontend: healthy (pid $$(cat $(FRONTEND_PID)))"; else echo "frontend: not running/healthy"; fi

# Starts whichever server is not already up, recording its pid.
ensure-servers: generate core/ebin/core.beam $(SERVER_BEAMS) $(GENERATOR_BEAMS)
	@mkdir -p $(PID_DIR)
	@if $(BACKEND_HEALTHY); then \
	  echo "backend already healthy, reusing (pid $$(cat $(BACKEND_PID)))"; \
	else \
	  echo "starting backend..."; \
	  ( setsid nohup $(BACKEND_ERL) -eval "server:main()" > /tmp/sql-ledger-ts-backend.log 2>&1 < /dev/null & echo $$! > $(BACKEND_PID) ); \
	  for i in $$(seq 1 60); do curl -sf --data-binary getHealth http://localhost:3001/api/call > /dev/null 2>&1 && break; sleep 1; done; \
	  curl -sf --data-binary getHealth http://localhost:3001/api/call > /dev/null 2>&1 || { echo "the backend did not start:"; tail -20 /tmp/sql-ledger-ts-backend.log; exit 1; }; \
	fi
	@if $(FRONTEND_HEALTHY); then \
	  echo "frontend already healthy, reusing (pid $$(cat $(FRONTEND_PID)))"; \
	else \
	  echo "starting frontend..."; \
	  ( cd frontend && setsid nohup $(RUN_NPM_SCRIPT) dev > /tmp/sql-ledger-ts-frontend.log 2>&1 < /dev/null & echo $$! > $(FRONTEND_PID) ); \
	  for i in $$(seq 1 30); do curl -sf http://localhost:5173 > /dev/null 2>&1 && break; sleep 1; done; \
	  curl -sf http://localhost:5173 > /dev/null 2>&1 || { echo "the frontend did not start:"; tail -20 /tmp/sql-ledger-ts-frontend.log; exit 1; }; \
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
	@fuser -k 3001/tcp > /dev/null 2>&1 || true
	@sh scripts/safe-pkill.sh "vite dev"

# Lists every `node` in this Makefile, to see that none is a script run
# that should say $(RUN_SCRIPT).
check-node-refs:
	@echo "Real 'node' references in this Makefile (review each - a legitimate one, like 'node dist/server.js' in a comment, is fine; a script invocation that should say \$$(RUN_SCRIPT) is not):"
	@grep -n "node" Makefile || echo "(none found)"

# A real, single, repeatable command combining what had been several,
# separate, manual steps: reset the database, let it reinitialize
# fresh, then run the full test suite - the real, standard "start from
# nothing, prove it all still works" sequence.
verify-fresh: reset-db
	$(MAKE) test

check-schema-table-count:
	$(RUN_SCRIPT) scripts/check-schema-table-count.ts

# Fails if any exported backend function, Makefile target or frontend
# route is not described in the manual (a test title does not count).
check-docs-coverage:
	$(RUN_SCRIPT) scripts/build-programmer-manual.ts
	$(RUN_SCRIPT) scripts/check-docs-coverage.ts

# Fails where the manual names something that no longer exists (the
# counterpart of check-docs-coverage); see scripts/check-docs-staleness.ts.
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

# A source reference (functions, types, exports by file, with an index),
# written to docs/source-reference.md (not tracked).
source-reference:
	$(RUN_SCRIPT) scripts/source-reference.ts > docs/source-reference.md

# Renders docs/diagrams/*.mmd to .svg, with a cached headless Chrome when
# there is one.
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

# Fails on any unused import, function or local variable in the backend's
# scripts, entities and tests.
check-unused:
	@cd backend && out=$$($(RUN_BINARY) tsc --project tsconfig.unused.json 2>&1 | grep "TS6133" || true); \
	if [ -n "$$out" ]; then echo "$$out"; echo "Unused declarations found - remove them."; exit 1; \
	else echo "No unused imports, functions or locals in entities/, test/, the step-runner or the root scripts."; fi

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
		fuser -k 3001/tcp > /dev/null 2>&1 || true; \
		sleep 1; \
	fi
	rm -f backend/data/core.sqlite backend/data/core.sqlite-wal backend/data/core.sqlite-shm
	@echo "Database removed; the core installs itself fresh when it is next opened."

# The User Manual PDF (pandoc and xelatex), stale when any chapter is.
USER_MANUAL_CHAPTERS := \
	docs/user-manual-frontmatter.md \
	docs/user-manual-ch0-how-it-started.md \
	docs/user-manual-ch1-introduction.md \
	docs/user-manual-ch2-configuration.md \
	docs/user-manual-ch3-tutorial.md \
	docs/user-manual-ch3b-tutorial-tui.md \
	docs/user-manual-ch6-stock-and-year-end.md \
	docs/user-manual-ch6b-fixed-assets-example.md \
	docs/user-manual-ch7-terminal.md \
	docs/user-manual-ch4b-manufacturing-tutorial-tui.md \
	docs/user-manual-ch5b-project-builder-tutorial-tui.md \
	docs/user-manual-ch8-border-tutorial.md \
	docs/user-manual-appendix-screens.md \
	docs/user-manual-appendix-step-runner.md \
	docs/user-manual-glossary.md \
	docs/user-manual-contributors-suggestions-notes.md

# The manuals' pictures: docs/pictures.mk (scripts/manual-pictures.ts)
# says what each is made from (its test, that test's steps, and
# PICTURE_INPUTS, everything a screen is drawn from; TUI_INPUTS too for
# the terminal's). See docs/pm-testing-e2e.md, "Pictures for the manuals".
PICTURE_INPUTS := application/application.entities $(wildcard generator/src/*.lfe) shared-fixtures/steps.entities \
	$(wildcard shared-fixtures/common/*.csv) $(wildcard frontend/src/lib/*.ts frontend/src/lib/*.svelte frontend/src/*.css frontend/src/*.html) \
	$(wildcard core/*.erl server/*.erl)
TUI_INPUTS := $(wildcard tui/src/*.ts tui/src/*.svelte tui/src/app/*) $(wildcard backend/scripts/capture-*.ts)
PICTURE_GOALS := manual manual-terminal pictures docs/%
ifneq ($(filter $(PICTURE_GOALS),$(MAKECMDGOALS)),)
include docs/pictures.mk
endif
docs/pictures.mk: scripts/manual-pictures.ts $(wildcard docs/*.md) $(wildcard shared-fixtures/tests/*.csv) $(wildcard shared-fixtures/*-steps.csv)
	$(RUN_SCRIPT) scripts/manual-pictures.ts deps

# Every picture the User Manual shows, taken or retaken as needed.
pictures: $(USER_MANUAL_PICTURES)

check-manual-pictures:
	$(RUN_SCRIPT) scripts/manual-pictures.ts check

# No Playwright specs, and every page opened by every-page-opens.csv. See
# docs/pm-testing-e2e.md, "Standalone tests".
check-step-tests: generate
	$(RUN_SCRIPT) scripts/check-step-tests.ts

manual: scripts/build-user-manual.ts $(USER_MANUAL_CHAPTERS) $(USER_MANUAL_PICTURES)
	$(RUN_SCRIPT) scripts/build-user-manual.ts
	cd docs && pandoc user-manual.md -o ../sql-ledger-ts_User_Manual.pdf \
	  --pdf-engine=xelatex -V documentclass=book -V geometry:margin=1in \
	  -H manual-header-includes.tex -f markdown+raw_tex --resource-path=.
	@echo "Built sql-ledger-ts_User_Manual.pdf"

# The User Manual's part on the terminal UI on its own (Chapter 7 and
# the three tutorials in the terminal, 3b, 4b and 5b), from the pictures
# the tutorial-section-user-manual-*-tui targets draw (docs/pictures.mk).
TERMINAL_CHAPTERS = docs/user-manual-ch7-terminal.md docs/user-manual-ch3b-tutorial-tui.md docs/user-manual-ch4b-manufacturing-tutorial-tui.md docs/user-manual-ch5b-project-builder-tutorial-tui.md
manual-terminal: $(TERMINAL_CHAPTERS) $(TERMINAL_PICTURES)
	cd docs && pandoc user-manual-ch7-terminal.md user-manual-ch3b-tutorial-tui.md \
	  user-manual-ch4b-manufacturing-tutorial-tui.md user-manual-ch5b-project-builder-tutorial-tui.md \
	  -o ../sql-ledger-ts_The_Terminal.pdf \
	  --pdf-engine=xelatex -V documentclass=book -V geometry:margin=1in \
	  -H manual-header-includes.tex -f markdown+raw_tex --resource-path=.
	@echo "Built sql-ledger-ts_The_Terminal.pdf"

# The Programmer's Manual and the Historical Design Log, each assembled
# from its chapters (scripts/build-*-manual.ts) and built with pandoc.
HISTORICAL_MANUAL_CHAPTERS := \
	docs/future-directions.md \
	docs/sql-ledger-mapping.md \
	docs/bank-accounts-and-currencies-design.md \
	docs/canned-journal-to-frontend-design.md \
	docs/engine-single-writer-plan.md \
	docs/root-application-businesses-separation.md \
	docs/foreign-businesses-preserved-for-later-reconstruction.md \
	docs/sales-item-cartesian-product.md \
	docs/shared-tree-editor-component-plan.md \
	docs/api-e2e-readiness-and-seed-separation-plan.md \
	docs/documentation-debt-tally.md \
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
	docs/active-ledger-design.md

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

# Chapter 3 of the User Manual on its own, its pictures retaken by the
# tutorial in the browser.
tutorial-section-user-manual: test-e2e-tutorial-browser
	cd docs && pandoc user-manual-ch3-tutorial.md -o ../sql-ledger-ts_Tutorial_Section.pdf \
	  --pdf-engine=xelatex -V documentclass=book -V geometry:margin=1in \
	  -H manual-header-includes.tex -f markdown+raw_tex --resource-path=.
	@echo "Built sql-ledger-ts_Tutorial_Section.pdf"

# The terminal edition of Chapter 3: the tutorial's business built
# through the API, then its screens captured from the terminal UI
# (backend/scripts/capture-tui-transcripts.ts).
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

# The same for Chapter 4's manufacturing business (one tutorial's
# business per capture run).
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

# The tutorial through the API and the browser, then Chapter 3 and the
# Programmer's Manual rebuilt from that run.
test-e2e-tutorial-docs: test-e2e-tutorial tutorial-section-user-manual check-docs-coverage
	@echo "Tutorial verified end to end (API + driven-browser paths); Chapter 3 PDF and the Programmer's Manual both rebuilt from this exact run."

# A real, generic, reusable search across real source files, per the
# absolute Makefile-only-execution rule - replaces ad-hoc grep.
# Usage: make search PATTERN=foo [DIR=frontend/src]
search:
	@if [ -z "$(PATTERN)" ]; then echo "Usage: make search PATTERN=<pattern> [DIR=<dir>]"; exit 1; fi
	grep -rn "$(PATTERN)" $(if $(DIR),$(DIR),application core server backend/entities backend/scripts frontend/src shared-fixtures docs Makefile) 2>/dev/null || echo "(no matches)"

# Removes a file from git without deleting it: make untrack FILE=<path>
untrack:
	@if [ -z "$(FILE)" ]; then echo "Usage: make untrack FILE=<path>"; exit 1; fi
	git rm --cached "$(FILE)"
	git commit -m "Untrack $(FILE) - should have been gitignored from the start"

# A numbered checkpoint: commit (message in COMMIT_MSG.txt), bundle and
# zip. make checkpoint CHECKPOINT=<n>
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

# Pushes main and zips HEAD (git archive) into dist/.
release:
	@if [ -n "$$(git status --porcelain)" ]; then echo "Uncommitted changes present - commit first, then run make release."; exit 1; fi
	git push origin main
	mkdir -p dist
	git archive --format=zip -o dist/sql-ledger-ts-$$(git rev-parse --short HEAD).zip HEAD
	@echo "Pushed and archived to dist/sql-ledger-ts-$$(git rev-parse --short HEAD).zip"

