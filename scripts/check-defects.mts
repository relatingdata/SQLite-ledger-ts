// The defect register (docs/pm-quality-and-change-control.md, "The defect
// register") and the tests that reproduce each defect agree: every entry
// has all its parts, says how its test was seen to fail, and names a test
// that is in the file it names and runs; every test named "D-<n>: ..."
// has an entry. See that chapter, "Defects".
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const chapter = fs.readFileSync(path.join(root, 'docs/pm-quality-and-change-control.md'), 'utf8');
const register = chapter.slice(chapter.indexOf('## The defect register'));
const PARTS = ['Found', 'Severity', 'What happened', 'Cause', 'Impact on records', 'Test', 'Fixed by', 'Status'];

interface Found { name: string; file: string; runs: boolean }

/** A test file's text with its comments blanked out, strings kept. */
function uncommented(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < text.length && text[j] !== c) j += text[j] === '\\' ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j;
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
    } else if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      out += text.slice(i, end + 2).replace(/[^\n]/g, ' ');
      i = end + 1;
    } else out += c;
  }
  return out;
}

/** Every test in the unit test files, in any quotes, and whether it runs. */
function tests(): Found[] {
  const found: Found[] = [];
  for (const d of ['backend/test', 'backend/scripts', 'frontend/test']) {
    for (const f of fs.readdirSync(path.join(root, d))) {
      if (!/\.test\.(ts|mts)$/.test(f)) continue;
      const text = uncommented(fs.readFileSync(path.join(root, d, f), 'utf8'));
      for (const m of text.matchAll(/\btest(\.skip|\.todo|\.only)?\(\s*(['"`])((?:(?!\2)[^\\]|\\.)*)\2\s*(,\s*\{[^}]*\})?/g)) {
        const options = m[4] ?? '';
        const runs = !m[1]?.match(/skip|todo/) && !/\b(skip|todo)\s*:\s*(true|['"`])/.test(options);
        found.push({ name: m[3].replace(/\\(['"`])/g, '$1'), file: `${d}/${f}`, runs });
      }
    }
  }
  return found;
}

const all = tests();
const problems: string[] = [];
for (const h of register.matchAll(/^### D-.*$/gm)) if (!/^### D-\d+: \S/.test(h[0])) problems.push(`"${h[0]}" is not an entry: an entry's heading is "### D-<n>: <what happened>".`);
const entries = [...register.matchAll(/^### (D-\d+): (.*)$/gm)];
const seen = new Set<string>();
entries.forEach((m, k) => {
  const id = m[1];
  if (seen.has(id)) problems.push(`${id} is entered twice.`);
  seen.add(id);
  if (id !== `D-${k + 1}`) problems.push(`${id} is out of order: D-${k + 1} was expected.`);
  const body = register.slice(m.index!, k + 1 < entries.length ? entries[k + 1].index : undefined);
  for (const part of PARTS) if (!new RegExp(`^- \\*\\*${part}:\\*\\* \\S`, 'm').test(body)) problems.push(`${id} has no ${part}.`);
  const test = body.match(/^- \*\*Test:\*\* `([^`]+)` \(`([^`]+)`\)(.*)$/m);
  if (!test) problems.push(`${id}'s Test does not name a test and its file: \`<name>\` (\`<file>\`).`);
  else {
    const [, name, file, rest] = test;
    if (!name.startsWith(`${id}: `)) problems.push(`${id}'s test is not named "${id}: ...".`);
    const there = all.find((t) => t.name === name && t.file === file);
    if (!there) problems.push(`${id}'s test is not in ${file}: ${name}`);
    else if (!there.runs) problems.push(`${id}'s test is skipped or left to do: ${name}`);
    if (!/seen to fail/.test(rest)) problems.push(`${id}'s Test does not say how it was seen to fail.`);
  }
  if (!/^- \*\*Severity:\*\* (critical|major|minor)\.$/m.test(body)) problems.push(`${id}'s severity is not critical, major or minor.`);
  if (!/^- \*\*Status:\*\* (open|fixed)\.$/m.test(body)) problems.push(`${id}'s status is not open or fixed.`);
});
for (const t of all) {
  const id = t.name.match(/^(D-\d+): /)?.[1];
  if (id && !seen.has(id)) problems.push(`The test "${t.name}" (${t.file}) has no entry ${id} in the register.`);
}

console.log(`${entries.length} defect(s) registered, ${all.filter((t) => /^D-\d+: /.test(t.name)).length} test(s) reproducing one.`);
if (problems.length > 0) {
  for (const p of problems) console.log(`❌ ${p}`);
  process.exit(1);
}
console.log('✅ PASS: every defect has all its parts and a test that reproduces it, and every such test an entry.');
