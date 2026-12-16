#!/usr/bin/env bun
// Runs every standalone test in shared-fixtures/tests/ through the step
// runner, each on a fresh database of its own, and reports each by name.
//
//   run-step-tests.ts api [name…]   the same as erl (below)
//   run-step-tests.ts ui  [name…]   the browser against the running
//                                   servers, `make reset-db ensure-servers`
//                                   before each test, each check made
//                                   through the frontend API; each test
//                                   recorded and its recording replayed
//                                   (--verify-via-recording)
//   run-step-tests.ts text [name…]  the terminal UI (tui/, built) against
//                                   the running servers, as ui
//   run-step-tests.ts erl [name…]   through the frontend API over HTTP to
//                                   the Erlang backend (`make
//                                   backend-erlang`), started for each
//                                   test on a copy of a freshly installed
//                                   database, on a port of its own
//
// A test never relies on another test or on demo data: it builds what it
// needs, mostly through shared-fixtures/common/*.csv. With names, only
// those tests run. A name that is a tutorial (shared-fixtures/NAME-steps.csv,
// such as tutorial or border-tutorial) runs that tutorial; `tutorials` runs
// all four. Exits non-zero when any test fails.
// Documented in docs/pm-testing-e2e.md, "Standalone tests".
import { spawnSync, type ChildProcess } from 'node:child_process';
import { copyFileSync, readdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startErlang, stopErlang, freePort } from '../backend/scripts/erlang-backend.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const testsDir = path.join(root, 'shared-fixtures', 'tests');
const [given = 'api', ...only] = process.argv.slice(2);
const mode = given === 'api' ? 'erl' : given;
if (mode !== 'ui' && mode !== 'text' && mode !== 'erl') {
  console.error('Usage: run-step-tests.ts api|ui|text|erl [test-name …]');
  process.exit(2);
}
const runtime = process.env.RUN_SCRIPT ?? 'npx tsx';
const TUTORIALS = ['tutorial', 'manufacturing-tutorial', 'project-builder-tutorial', 'border-tutorial'];
const named = only.flatMap((name) => (name === 'tutorials' ? TUTORIALS : [name]));
const tests = readdirSync(testsDir)
  .filter((f) => f.endsWith('.csv'))
  .map((f) => f.replace(/\.csv$/, ''))
  .filter((name) => named.length === 0 || named.includes(name))
  .sort()
  .concat(named.filter((name) => TUTORIALS.includes(name)));
// The fixture a test or tutorial runs, relative to backend/.
const fixture = (name: string) =>
  TUTORIALS.includes(name) ? `../shared-fixtures/${name}-steps.csv` : `../shared-fixtures/tests/${name}.csv`;

// The Erlang backend (backend/scripts/erlang-backend.ts), on a port of its own.
let ERL_PORT = 0;
const template = path.join(os.tmpdir(), `step-test-erl-template-${process.pid}.sqlite`);
void (async () => {
ERL_PORT = await freePort();
if (mode === 'erl') {
  rmSync(template, { force: true });
  stopErlang(await startErlang(ERL_PORT, template));
}

const failed: string[] = [];
for (const name of tests) {
  console.log(`\n=== ${name} (${mode}) ===`);
  const env: NodeJS.ProcessEnv = { ...process.env };
  if (mode === 'erl') {
    const db = path.join(os.tmpdir(), `step-test-erl-${name}-${process.pid}.sqlite`);
    copyFileSync(template, db);
    env.STEP_RUNNER_API_URL = `http://localhost:${ERL_PORT}`;
    let backend: ChildProcess | undefined;
    try {
      backend = await startErlang(ERL_PORT, db);
    } catch (err) {
      console.error(String(err));
      failed.push(name);
      continue;
    }
    const [cmd, ...cmdArgs] = runtime.split(' ');
    const run = spawnSync(cmd, [...cmdArgs, 'scripts/step-runner.ts', fixture(name), '--path', 'api', '--non-interactive', '--delay', '0'], {
      cwd: path.join(root, 'backend'),
      env,
      stdio: 'inherit',
    });
    stopErlang(backend);
    rmSync(db, { force: true });
    if (run.status !== 0) failed.push(name);
    continue;
  } else {
    env.STEP_RUNNER_API_URL = 'http://localhost:3001';
    const reset = spawnSync('make', ['-s', 'reset-db', 'ensure-servers'], { cwd: root, stdio: 'inherit', env });
    if (reset.status !== 0) { failed.push(name); continue; }
    // The terminal UI starts from nothing it kept from a run before.
    if (mode === 'text') rmSync(path.join(process.env.HOME ?? '', '.sql-ledger-ts-tui', 'local-storage.json'), { force: true });
  }
  const [cmd, ...cmdArgs] = runtime.split(' ');
  const run = spawnSync(
    cmd,
    // On the pages every test is recorded and its recording replayed on a
    // new database: it must make the same accounts (docs/pm-debugging.md).
    [...cmdArgs, 'scripts/step-runner.ts', fixture(name), '--path', mode, '--non-interactive', '--delay', '0', '--verify-via-recording'],
    { cwd: path.join(root, 'backend'), env, stdio: 'inherit' }
  );
  if (run.status !== 0) failed.push(name);
}

console.log(`\n${tests.length - failed.length} of ${tests.length} test(s) passed on the ${mode} path.`);
for (const name of failed) console.log(`  FAILED: ${name}`);
process.exit(failed.length > 0 ? 1 : 0);
})();
