// The Makefile's own rules: that each target builds what it runs on a fresh
// checkout (docs/pm-build-and-tooling.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

/** The commands make would run for a target with nothing yet built (a dry run, -n -B). */
const commands = (target: string) => execFileSync('make', ['-n', '-B', '-C', ROOT, target], { encoding: 'utf8' });

test('D-7: make test-unit-core builds the backend its tests start, the server and the generator, on a fresh checkout', () => {
  const run = commands('test-unit-core');
  assert.match(run, /erlc -o server\/ebin server\/server\.erl/, 'the server is not built');
  assert.match(run, /lfec -o generator\/ebin generator\/src\/[\w-]+\.lfe/, 'the generator is not built');
  // So does running the backend, alone or with the front end.
  for (const target of ['backend-erlang', 'dev']) {
    const its = commands(target);
    assert.match(its, /erlc -o server\/ebin server\/server\.erl/, `${target} does not build the server`);
    assert.match(its, /lfec -o generator\/ebin generator\/src\/[\w-]+\.lfe/, `${target} does not build the generator`);
  }
});
