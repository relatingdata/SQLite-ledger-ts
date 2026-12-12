// Every posting rule in application/application.entities is reached by at
// least one test: from the calls the standalone tests and the tutorials
// make (their steps' API functions in shared-fixtures/screens.csv), through
// the calls, functions and rules each one names, in the Erlang backend's
// code. With a file of the rules actually posted (one name a line, the
// POSTING_RULES_LOG an Erlang test run wrote), every rule must be in it
// instead. See docs/pm-testing-e2e.md, "Every posting rule tested".
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const text = fs.readFileSync(path.join(root, 'application/application.entities'), 'utf8');

/** Where the form starting at i ends. */
function formEnd(i: number): number {
  let depth = 0;
  for (; i < text.length; i++) {
    const c = text[i];
    if (c === '"') { i++; while (text[i] !== '"') i += text[i] === '\\' ? 2 : 1; continue; }
    if (c === ';') { while (text[i] !== '\n') i++; continue; }
    if (c === '#' && text[i + 1] === '\\') { i += 2; continue; }
    if (c === '(') depth++;
    else if (c === ')' && --depth === 0) return i + 1;
  }
  throw new Error('application.entities does not balance');
}

const bodies = new Map<string, string>();
const kinds = new Map<string, string>();
for (const m of text.matchAll(/^ {6}\(([^ ()]+) :(Function|Posting|Call)\b/gm)) {
  bodies.set(m[1], text.slice(m.index!, formEnd(m.index!)).replace(/;;.*$/gm, ''));
  kinds.set(m[1], m[2]);
}
const rules = [...kinds].filter(([, k]) => k === 'Posting').map(([n]) => n).sort();

const logFile = process.argv[2];
let reached: Set<string>;
let how: string;
if (logFile) {
  reached = new Set(fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean));
  how = 'posted during the run';
} else {
  const fnOf = new Map<string, string>();
  for (const line of fs.readFileSync(path.join(root, 'shared-fixtures/screens.csv'), 'utf8').split('\n')) {
    const cols = line.split(',');
    if (cols[4]) fnOf.set(cols[0], cols[4]);
  }
  const files = [
    ...fs.readdirSync(path.join(root, 'shared-fixtures/tests')).filter((f) => f.endsWith('.csv') && !f.endsWith('.control.csv')).map((f) => `shared-fixtures/tests/${f}`),
    ...fs.readdirSync(path.join(root, 'shared-fixtures/common')).map((f) => `shared-fixtures/common/${f}`),
    ...['tutorial', 'manufacturing-tutorial', 'project-builder-tutorial', 'border-tutorial'].map((n) => `shared-fixtures/${n}-steps.csv`),
  ];
  const calls = new Set<string>();
  for (const f of files)
    for (const line of fs.readFileSync(path.join(root, f), 'utf8').split('\n')) {
      const step = line.match(/^"([^"]+)"/)?.[1];
      if (step && fnOf.has(step)) calls.add(fnOf.get(step)!);
    }
  reached = new Set();
  const todo = [...calls].filter((c) => bodies.has(c));
  while (todo.length) {
    const name = todo.pop()!;
    for (const m of bodies.get(name)!.matchAll(/\(([A-Za-z][A-Za-z0-9?!*+<>=/-]*)[\s)]/g))
      if (bodies.has(m[1]) && kinds.get(m[1]) !== 'Call' && !reached.has(m[1])) { reached.add(m[1]); todo.push(m[1]); }
  }
  how = 'reached from the calls the tests make';
}
const missing = rules.filter((r) => !reached.has(r));
if (missing.length) {
  console.log(`❌ ${missing.length} of ${rules.length} posting rule(s) not ${how}: ${missing.join(', ')}`);
  console.log('   Add a test that posts each (shared-fixtures/tests/), or remove the rule.');
  process.exit(1);
}
console.log(`✅ All ${rules.length} posting rules ${how}.`);
