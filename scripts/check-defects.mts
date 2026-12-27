// The defect register (docs/pm-quality-and-change-control.md, "The defect
// register") and the tests that reproduce each defect agree: every entry
// has all its parts and names a test that exists, and every test named
// "D-<n>: ..." has an entry. See that chapter, "Defects".
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const chapter = fs.readFileSync(path.join(root, 'docs/pm-quality-and-change-control.md'), 'utf8');
const register = chapter.slice(chapter.indexOf('## The defect register'));
const PARTS = ['Found', 'Severity', 'What happened', 'Cause', 'Impact on records', 'Test', 'Fixed by', 'Status'];

/** Every test name in the unit tests and every standalone test's file name. */
function testNames(): string[] {
  const names: string[] = [];
  const dirs = ['backend/test', 'backend/scripts', 'frontend/test'];
  for (const d of dirs) {
    for (const f of fs.readdirSync(path.join(root, d))) {
      if (!/\.test\.(ts|mts)$/.test(f)) continue;
      const text = fs.readFileSync(path.join(root, d, f), 'utf8');
      for (const m of text.matchAll(/\btest\(\s*'((?:[^'\\]|\\.)*)'/g)) names.push(m[1].replace(/\\'/g, "'"));
    }
  }
  for (const f of fs.readdirSync(path.join(root, 'shared-fixtures/tests'))) names.push(f.replace(/\.csv$/, ''));
  return names;
}

const tests = testNames();
const problems: string[] = [];
const entries = [...register.matchAll(/^### (D-\d+): (.*)$/gm)];
const seen = new Set<string>();
entries.forEach((m, k) => {
  const id = m[1];
  if (seen.has(id)) problems.push(`${id} is entered twice.`);
  seen.add(id);
  if (id !== `D-${k + 1}`) problems.push(`${id} is out of order: D-${k + 1} was expected.`);
  const body = register.slice(m.index!, k + 1 < entries.length ? entries[k + 1].index : undefined);
  for (const part of PARTS) if (!new RegExp(`^- \\*\\*${part}:\\*\\* \\S`, 'm').test(body)) problems.push(`${id} has no ${part}.`);
  const test = body.match(/^- \*\*Test:\*\* `([^`]+)`/m);
  if (!test) problems.push(`${id} names no test in backquotes.`);
  else if (!test[1].startsWith(`${id}: `)) problems.push(`${id}'s test is not named "${id}: ...".`);
  else if (!tests.includes(test[1])) problems.push(`${id}'s test does not exist: ${test[1]}`);
  if (!/^- \*\*Severity:\*\* (critical|major|minor)\.$/m.test(body)) problems.push(`${id}'s severity is not critical, major or minor.`);
  if (!/^- \*\*Status:\*\* (open|fixed)\.$/m.test(body)) problems.push(`${id}'s status is not open or fixed.`);
});
for (const t of tests) {
  const id = t.match(/^(D-\d+): /)?.[1];
  if (id && !seen.has(id)) problems.push(`The test "${t}" has no entry ${id} in the register.`);
}

console.log(`${entries.length} defect(s) registered, ${tests.filter((t) => /^D-\d+: /.test(t)).length} test(s) reproducing one.`);
if (problems.length > 0) {
  for (const p of problems) console.log(`❌ ${p}`);
  process.exit(1);
}
console.log('✅ PASS: every defect has all its parts and a test that reproduces it, and every such test an entry.');
