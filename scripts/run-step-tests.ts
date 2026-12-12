#!/usr/bin/env bun
// Runs every standalone test in shared-fixtures/tests/ through the step
// runner, each on a fresh database of its own, and reports each by name.
//
//   run-step-tests.ts api [name…]   through the core's frontend API, in
//                                   process, a new core database per test
//   run-step-tests.ts ui  [name…]   the browser against the running
//                                   servers, `make reset-db ensure-servers`
//                                   before each test, each check made
//                                   through the frontend API
//   run-step-tests.ts text [name…]  the terminal UI (tui/, built) against
//                                   the running servers, as ui
//   run-step-tests.ts erl [name…]   through the frontend API over HTTP to
//                                   the Erlang backend (`make
//                                   backend-erlang`), started for each
//                                   test on a copy of a freshly installed
//                                   database
//
// A test never relies on another test or on demo data: it builds what it
// needs, mostly through shared-fixtures/common/*.csv. With names, only
// those tests run. A name that is a tutorial (shared-fixtures/NAME-steps.csv,
// such as tutorial or border-tutorial) runs that tutorial; `tutorials` runs
// all four. Exits non-zero when any test fails.
// Documented in docs/pm-testing-e2e.md, "Standalone tests".
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { copyFileSync, readdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const testsDir = path.join(root, 'shared-fixtures', 'tests');
const [mode = 'api', ...only] = process.argv.slice(2);
if (mode !== 'api' && mode !== 'ui' && mode !== 'text' && mode !== 'erl') {
  console.error('Usage: run-step-tests.ts api|ui|text|erl [test-name …]');
  process.exit(2);
}
const runtime = process.env.RUN_SCRIPT ?? 'npx tsx';
const TUTORIALS = ['tutorial', 'manufacturing-tutorial', 'project-builder-tutorial', 'border-tutorial'];
const named = only.flatMap((name) => (name === 'tutorials' ? TUTORIALS : [name]));
const tests = readdirSync(testsDir)
  .filter((f) => f.endsWith('.csv') && !f.endsWith('.control.csv'))
  .map((f) => f.replace(/\.csv$/, ''))
  .filter((name) => named.length === 0 || named.includes(name))
  .sort()
  .concat(named.filter((name) => TUTORIALS.includes(name)));
// The fixture a test or tutorial runs, relative to backend/.
const fixture = (name: string) =>
  TUTORIALS.includes(name) ? `../shared-fixtures/${name}-steps.csv` : `../shared-fixtures/tests/${name}.csv`;

// The Erlang backend on a database, until it says it is listening.
const ERL_PORT = 3201;
function startErlang(db: string): Promise<ChildProcess> {
  const child = spawn('make', ['-s', 'backend-erlang', `PORT=${ERL_PORT}`, `CORE_DB_PATH=${db}`], { cwd: root, detached: true });
  return new Promise((resolve, reject) => {
    let out = '';
    child.stdout!.on('data', (d) => {
      out += d;
      if (out.includes('listening')) resolve(child);
    });
    child.stderr!.on('data', (d) => (out += d));
    child.on('exit', () => reject(new Error(`The Erlang backend stopped:\n${out}`)));
  });
}
const stopErlang = (child: ChildProcess) => {
  try {
    process.kill(-child.pid!, 'SIGKILL');
  } catch {
    /* already stopped */
  }
};
const template = path.join(os.tmpdir(), `step-test-erl-template-${process.pid}.sqlite`);
void (async () => {
if (mode === 'erl') {
  rmSync(template, { force: true });
  stopErlang(await startErlang(template));
}

const failed: string[] = [];
for (const name of tests) {
  console.log(`\n=== ${name} (${mode}) ===`);
  const env: NodeJS.ProcessEnv = { ...process.env };
  if (mode === 'api') {
    const corePath = path.join(os.tmpdir(), `step-test-core-${name}-${process.pid}.sqlite`);
    for (const suffix of ['', '-wal', '-shm']) rmSync(corePath + suffix, { force: true });
    env.CORE_DB_PATH = corePath;
  } else if (mode === 'erl') {
    const db = path.join(os.tmpdir(), `step-test-erl-${name}-${process.pid}.sqlite`);
    copyFileSync(template, db);
    env.STEP_RUNNER_API_URL = `http://localhost:${ERL_PORT}`;
    let backend: ChildProcess | undefined;
    try {
      backend = await startErlang(db);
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
    [...cmdArgs, 'scripts/step-runner.ts', fixture(name), '--path', mode, '--non-interactive', '--delay', '0'],
    { cwd: path.join(root, 'backend'), env, stdio: 'inherit' }
  );
  if (run.status !== 0) failed.push(name);
}

console.log(`\n${tests.length - failed.length} of ${tests.length} test(s) passed on the ${mode} path.`);
for (const name of failed) console.log(`  FAILED: ${name}`);
process.exit(failed.length > 0 ? 1 : 0);
})();
