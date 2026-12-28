// Every call the backend serves is made by some test, or is listed in the
// manual as not tested yet (docs/pm-testing-e2e.md, "Every call tested"),
// and that list only shrinks.
//
// With a file of the calls actually made (one name a line, the CALLS_LOG a
// `make test` run wrote: the unit tests over HTTP, every standalone test
// and the four tutorials), a call is tested when it is in it: a call not
// in it must be listed, and a listed call that is in it must come off the
// list. With no file (`make check-manual`, before a commit), a call is
// tested when a test names it: a step screen a fixture uses makes it, a
// backend test calls it by name, or a check of the step runner reads by it; every call neither named nor listed
// fails, so a new call cannot come without its test.
import fs from 'node:fs';
import path from 'node:path';
import { loadScreens } from '../backend/scripts/step-screens.ts';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (f: string): string => fs.readFileSync(path.join(root, f), 'utf8');

const entities = read('application/application.entities');
const start = entities.indexOf('\n    (Calls\n');
const rest = entities.slice(start + 1);
const callsText = rest.slice(0, rest.slice(1).search(/\n {4}\(/) + 1);
const calls = [...callsText.matchAll(/^ {6}\(("[^"]+"|[A-Za-z][\w-]*) :Call\b/gm)].map((m) => m[1].replace(/"/g, ''));
const callSet = new Set(calls);

const manual = read('docs/pm-testing-e2e.md');
const block = /<!-- untested-calls -->\n([\s\S]*?)<!-- \/untested-calls -->/.exec(manual);
if (!block) throw new Error('docs/pm-testing-e2e.md has no <!-- untested-calls --> list.');
const listed = [...block[1].matchAll(/`([^`]+)`/g)].map((m) => m[1]);
// The calls only the read sweep makes (D-8): each is made, and seen to change
// nothing, but no test yet checks what it returns.
const sweptBlock = /<!-- swept-calls -->\n([\s\S]*?)<!-- \/swept-calls -->/.exec(manual);
if (!sweptBlock) throw new Error('docs/pm-testing-e2e.md has no <!-- swept-calls --> list.');
const swept = [...sweptBlock[1].matchAll(/`([^`]+)`/g)].map((m) => m[1]);

const failures: string[] = [];
for (const name of listed) if (!callSet.has(name)) failures.push(`listed as untested, but no call is named ${name}`);
for (const name of swept) {
  if (!callSet.has(name)) failures.push(`listed as swept, but no call is named ${name}`);
  if (listed.includes(name)) failures.push(`${name} is listed both as untested and as swept`);
}

const logFile = process.argv[2];
let tested: Set<string>;
let how: string;
if (logFile) {
  tested = new Set(fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean));
  how = 'made during the run';
  for (const name of listed)
    if (tested.has(name)) failures.push(`${name} is made now: take it off the list of calls not tested yet (to the swept list if only the read sweep makes it)`);
  for (const name of swept)
    if (!tested.has(name)) failures.push(`${name} is listed as swept, but no test made it`);
} else {
  const fnOf = new Map<string, string>();
  for (const s of loadScreens().values()) if (s.api_function) fnOf.set(s.screen_name, s.api_function);
  const files = [
    ...fs.readdirSync(path.join(root, 'shared-fixtures/tests')).filter((f) => f.endsWith('.csv')).map((f) => `shared-fixtures/tests/${f}`),
    ...fs.readdirSync(path.join(root, 'shared-fixtures/common')).map((f) => `shared-fixtures/common/${f}`),
    ...['tutorial', 'manufacturing-tutorial', 'project-builder-tutorial', 'border-tutorial'].map((n) => `shared-fixtures/${n}-steps.csv`),
  ];
  tested = new Set();
  for (const f of files)
    for (const line of read(f).split('\n')) {
      const step = line.match(/^"([^"]+)"/)?.[1];
      if (step && fnOf.has(step)) tested.add(fnOf.get(step)!);
      const named = line.match(/^"Call","[^"]*","([^"]+)"/)?.[1];
      if (named) tested.add(named);
    }
  // The backend tests, and the step runner's checks (each read through a call).
  const scripts = fs.readdirSync(path.join(root, 'backend/scripts')).filter((f) => f.endsWith('.ts')).map((f) => `backend/scripts/${f}`);
  for (const f of ['backend/test/core-api.test.ts', ...scripts])
    for (const m of read(f).matchAll(/['"`]([A-Za-z][\w ]*)(?=['"`,])/g)) if (callSet.has(m[1])) tested.add(m[1]);
  how = 'named by a test';
}

const untested = calls.filter((c) => !tested.has(c) && !(how === 'named by a test' && swept.includes(c)));
for (const name of untested)
  if (!listed.includes(name)) failures.push(`${name} is made by no test (${how}) and is not listed as untested`);

console.log(`${calls.length} calls: ${calls.length - untested.length} ${how} (${swept.length} of them only by the read sweep), ${listed.length} listed as not tested yet.`);
if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('✅ PASS: every call is tested, or listed as not tested yet.');
