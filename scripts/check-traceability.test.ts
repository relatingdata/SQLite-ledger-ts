// The traceability gate (scripts/traceability.ts), on scratch repositories:
// one whose requirements, tests and matrix agree passes, and each way they
// can part is refused, each for its own reason
// (docs/pm-quality-and-change-control.md, "Requirements and their tests").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkTraceability, matrix } from './traceability.ts';

const SPEC = 'docs/spec-functional.md';
const CHAPTER = 'docs/pm-quality-and-change-control.md';
const UNIT = 'backend/test/core-api.test.ts';
const FIXTURE = 'shared-fixtures/tests/thing.csv';

/** A functional specification of two sections, the first numbered. */
const spec = (first = 'A thing is done. [FR-1.1] Another is done too. [FR-1.2]', second = 'Not yet numbered.') =>
  `# Functional Specification\n\n## 1. Things\n\n${first}\n\n## 2. Other things\n\n${second}\n`;
/** The chapter, its backlog of sections not yet numbered. */
const chapter = (backlog: string[] = ['2. Other things']) =>
  `# Quality and Change Control\n\n## Requirements and their tests\n\n### Sections not yet numbered (${backlog.length})\n\n${backlog.map((b) => `- ${b}`).join('\n')}\n\n## The defect register\n`;
/** A workflow that runs every standalone test in the browser on every push and pull request. */
const WORKFLOW = fs.readFileSync(path.join(import.meta.dirname, '../.github/workflows/check.yml'), 'utf8');
/** A unit test file's head: node:test's own test. */
const HEAD = "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\n";
const unit = (verifies = 'FR-1.1', how = 'test') => `${HEAD}// Verifies: ${verifies}\n${how}('the thing is done', async () => { assert.ok(true); });\n`;
/** A standalone test's row that checks something on the path make test runs. */
const ROW = '"Check Thing","x"\n';
const fixture = (verifies = 'FR-1.2', rows = ROW) => `# The other thing.\n# Verifies: ${verifies}\n${rows}`;
const STEPS = 'shared-fixtures/steps.entities';
const steps = '(Steps\n      ("Check Thing" :Step (Call . x) (Mode . api) (Check . thing_done))\n      ("Page Shows" :Step (Mode . ui)\n        (a0 :Field (Name . selector))))\n';
const TUTORIAL = 'shared-fixtures/border-tutorial-steps.csv';
const OTHER_CSV = 'shared-fixtures/translations.csv';

/** A scratch repository of these files; its matrix written, unless told not
 *  to; then the files of `after` written over them. */
function repo(files: Record<string, string>, withMatrix = true, after: Record<string, string> = {}): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sql-ledger-ts-trace-'));
  const all: Record<string, string> = { [SPEC]: spec(), [CHAPTER]: chapter(), [UNIT]: unit(), [FIXTURE]: fixture(), [STEPS]: steps, ...files };
  for (const [f, text] of Object.entries(all)) {
    fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
    fs.writeFileSync(path.join(root, f), text);
  }
  for (const d of ['backend/scripts', 'frontend/test', 'scripts']) fs.mkdirSync(path.join(root, d), { recursive: true });
  if (withMatrix) fs.writeFileSync(path.join(root, 'docs/traceability-matrix.md'), matrix(root));
  for (const [f, text] of Object.entries(after)) fs.writeFileSync(path.join(root, f), text);
  return root;
}

/** The problems the gate finds in a scratch repository, which is then removed. */
function problems(files: Record<string, string>, withMatrix = true, after: Record<string, string> = {}): string[] {
  const root = repo(files, withMatrix, after);
  try {
    return checkTraceability(root).problems;
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

test('check-traceability passes requirements, tests and a matrix that agree', () => {
  assert.deepEqual(problems({}), []);
  // A test may verify several requirements; a requirement may be verified by several tests.
  assert.deepEqual(problems({ [UNIT]: unit('FR-1.1, FR-1.2') }), []);
  // A citation may go on over lines, each but the last ending in a comma, a note above it.
  assert.deepEqual(problems({ [UNIT]: `${HEAD}// The thing.\n// Verifies: FR-1.1,\n// FR-1.2\ntest('the thing is done', async () => { assert.ok(true); });\n`, [FIXTURE]: ROW }), []);
  // What it checks only in the browser counts once continuous integration runs the browser tests.
  const ci = { '.github/workflows/check.yml': WORKFLOW };
  assert.deepEqual(problems({ [FIXTURE]: `# The other thing.\n# Verifies in the browser: FR-1.2\n${ROW}`, ...ci }), []);
  // A standalone test may say what it checks in the browser besides.
  assert.deepEqual(problems({ [FIXTURE]: `# The other thing.\n# Verifies: FR-1.2\n# Verifies in the browser: FR-1.1\n${ROW}"Page Shows","x"\n` }), []);
});

test('the traceability matrix lists each requirement, its words and the tests that verify it', () => {
  const root = repo({});
  try {
    const m = matrix(root);
    assert.match(m, /\| FR-1\.1 \| A thing is done\. \| `backend\/test\/core-api\.test\.ts`: the thing is done \| — \|/);
    assert.match(m, /\| FR-1\.2 \| Another is done too\. \| `shared-fixtures\/tests\/thing\.csv` \| — \|/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

/** Why each way of parting is refused, by the words of the case. */
const REASONS: [RegExp, RegExp][] = [
  [/no test/, /FR-1\.2 is verified by no test/],
  [/skipped|nested/, /FR-1\.1 is verified by no test/],
  [/unknown/, /cites FR-9\.9, which no requirement is/],
  [/twice/, /FR-1\.1 is given twice/],
  [/out of its section/, /FR-2\.1 is in section 1/],
  [/neither/, /"2\. Other things" has no requirement numbered and is not in the backlog/],
  [/in the backlog yet numbered/, /"1\. Things" is numbered, so it leaves the backlog/],
  [/not a section/, /"9\. Nothing" in the backlog is no section/],
  [/count/, /The backlog says 5 sections but lists 1/],
  [/no backlog/, /has no "### Sections not yet numbered/],
  [/unnumbered section/, /FR-1\.3 is outside every numbered section/],
  [/malformed/, /"\[FR-1\.3 \]" is not a requirement's tag/],
  [/mis-numbered heading/, /"## 3: Odd" is a heading of neither form/],
  [/code fence|tilde fence|indented fence/, /Section 1 has a code block/],
  [/untagged/, /in section 1 is no requirement: each statement of a numbered section ends in its tag/],
  [/not run|after its header/, /a Verifies line that is not in the comments heading the file|FR-1\.2 is verified by no test/],
  [/above a commented-out test|note after/, /A Verifies: is the last comment before its test/],
  [/browser only|all marked/, /checks nothing that make test runs/],
  [/cited only in the browser|never run by make|empty test|shadowed/, /FR-1\.\d is verified by no test that make test, or continuous integration in the browser, runs/],
  [/prose/, /is not a list of requirements/],
  [/trailing|blank line/, /a Verifies: that is not just before a test/],
  [/leading zero/, /"\[FR-1\.01\]" is not a requirement's tag/],
  [/out of order|gap/, /is out of order: FR-1\.\d was expected/],
  [/subsection title/, /"3\.1\.? The chart" (has no requirement numbered and is not in the backlog|in the backlog is no section)/],
  [/stale/, /docs\/traceability-matrix\.md is not as generated/],
  [/missing matrix/, /docs\/traceability-matrix\.md is not as generated/],
];

test('check-traceability refuses each way requirements, tests and the matrix can part, each for its own reason', () => {
  const refused = (why: string, files: Record<string, string>, withMatrix = true, after: Record<string, string> = {}) => {
    const p = problems(files, withMatrix, after);
    assert.notDeepEqual(p, [], `not refused: ${why}`);
    const reason = REASONS.find(([re]) => re.test(why))![1];
    // Refused for its own reason, and for no other.
    for (const one of p) assert.match(one, reason, `${why}: ${p.join(' | ')}`);
  };
  refused('a requirement with no test', { [FIXTURE]: fixture('FR-1.1') });
  refused('its only test skipped', { [UNIT]: unit('FR-1.1', 'test.skip'), [FIXTURE]: fixture('FR-1.2') });
  refused('its only test nested in a describe', { [UNIT]: `describe('all', () => {\n${unit()}});\n` });
  refused('a test citing an unknown requirement', { [UNIT]: unit('FR-1.1, FR-9.9') });
  refused('a requirement given twice', { [SPEC]: spec('A thing is done. [FR-1.1] Another is done too. [FR-1.2] Again. [FR-1.1]') });
  refused('a requirement numbered out of its section', { [SPEC]: spec('A thing is done. [FR-1.1] Another is done too. [FR-1.2] Elsewhere. [FR-2.1]') });
  refused('a section neither numbered nor in the backlog', { [CHAPTER]: chapter([]) });
  refused('a section in the backlog yet numbered', { [CHAPTER]: chapter(['1. Things', '2. Other things']) });
  refused('a backlog entry that is not a section', { [CHAPTER]: chapter(['2. Other things', '9. Nothing']) });
  refused('a backlog whose count is wrong', { [CHAPTER]: chapter(['2. Other things']).replace('(1)', '(5)') });
  refused('a stale matrix', {}, true, { [UNIT]: unit('FR-1.1, FR-1.2') });
  refused('a missing matrix', {}, false);
  refused('no backlog heading', { [CHAPTER]: '# Quality and Change Control\n\n## The defect register\n' });
  refused('a tag in an unnumbered section', { [SPEC]: spec() + '\n## Glossary\n\nHidden. [FR-1.3]\n' });
  refused('a malformed tag', { [SPEC]: spec('A thing is done. [FR-1.1] Another is done too. [FR-1.2] Odd. [FR-1.3 ]') });
  refused('a mis-numbered heading', { [SPEC]: spec() + '\n## 3: Odd\n\nText.\n' });
  refused('a code fence in a numbered section', { [SPEC]: spec('A thing is done. [FR-1.1]\n\n```\nHidden; # not a heading\n```\n\nAnother is done too. [FR-1.2]') });
  refused('a tilde fence in a numbered section', { [SPEC]: spec('A thing is done. [FR-1.1] Another is done too. [FR-1.2]\n\n~~~\nHidden.\n~~~') });
  refused('an indented fence in a numbered section', { [SPEC]: spec('A thing is done. [FR-1.1] Another is done too. [FR-1.2]\n\n   ```\nHidden.\n   ```') });
  refused('an untagged statement under an unnumbered ###', { [SPEC]: spec('A thing is done. [FR-1.1] Another is done too. [FR-1.2]\n\n### Notes\n\nHidden statement.') });
  refused('an untagged statement under ####', { [SPEC]: spec('A thing is done. [FR-1.1] Another is done too. [FR-1.2]\n\n#### Aside\n\nHidden statement.') });
  refused('an untagged sentence after a tag', { [SPEC]: spec('A thing is done. [FR-1.1] Another is done too. [FR-1.2] And one more.') });
  refused('an untagged paragraph in a numbered section', { [SPEC]: spec('A thing is done. [FR-1.1] Another is done too. [FR-1.2]\n\nAn untagged paragraph.') });
  refused('a fixture that is not run', { [FIXTURE]: ROW, [OTHER_CSV]: fixture() });
  refused('a Verifies line after its header', { [FIXTURE]: `# The other thing.\n${ROW}# Verifies: FR-1.2\n` });
  refused('a Verifies above a commented-out test', { [UNIT]: `${unit()}// Verifies: FR-1.1\n// test('gone', async () => {});\ntest('another', async () => { assert.ok(true); });\n` });
  refused('a note after the citation', { [UNIT]: `${HEAD}// Verifies: FR-1.1\n// a note\ntest('the thing is done', async () => { assert.ok(true); });\n`, [FIXTURE]: fixture('FR-1.1, FR-1.2') });
  refused('a fixture citing what it checks in the browser only', { [FIXTURE]: fixture('FR-1.2', '"Page Shows","x"\n') });
  refused('a fixture whose checks are all marked @skip', { [FIXTURE]: fixture('FR-1.2', '"Check Thing","x","@skip"\n') });
  refused('a requirement cited only in the browser', { [FIXTURE]: `# The other thing.\n# Verifies in the browser: FR-1.2\n${ROW}` });
  refused('a test file never run by make', { [FIXTURE]: ROW, 'backend/test/extra.test.mjs': `${HEAD}// Verifies: FR-1.2\ntest('x', async () => { assert.ok(true); });\n` });
  refused('an empty test', { [UNIT]: `${HEAD}// Verifies: FR-1.1\ntest('the thing is done', async () => {});\n` });
  refused('a shadowed test', { [UNIT]: `const test = (n: string, f: () => void) => {};\n// Verifies: FR-1.1\ntest('the thing is done', () => { console.log(1); });\n` });
  refused('prose in a citation', { [UNIT]: unit('FR-1.1 (not FR-1.2, see D-6)'), [FIXTURE]: fixture('FR-1.1, FR-1.2') });
  refused('a trailing citation', { [UNIT]: `${HEAD}const y = 1; // Verifies: FR-1.1\ntest('the thing is done', async () => { assert.ok(y); });\n`, [FIXTURE]: fixture('FR-1.1, FR-1.2') });
  refused('a citation parted by a blank line', { [UNIT]: `${HEAD}// Verifies: FR-1.1\n\ntest('the thing is done', async () => { assert.ok(true); });\n`, [FIXTURE]: fixture('FR-1.1, FR-1.2') });
  refused('a tag with a leading zero', { [SPEC]: spec('A thing is done. [FR-1.1] Another is done too. [FR-1.2] Odd. [FR-1.01]') });
  refused('requirements out of order', { [SPEC]: spec('Another is done too. [FR-1.2] A thing is done. [FR-1.1]') });
  refused('a gap in the numbering', { [SPEC]: spec('A thing is done. [FR-1.1] Another is done too. [FR-1.3]'), [FIXTURE]: fixture('FR-1.3') });
  refused('a subsection title as written', { [SPEC]: spec() + '\n### 3.1 The chart\n\nText.\n', [CHAPTER]: chapter(['2. Other things', '3.1. The chart']) });
});

test('check-traceability counts a tutorial, a numbered ### subsection, and a parent with no text of its own', () => {
  assert.deepEqual(problems({ [FIXTURE]: ROW, [TUTORIAL]: fixture() }), []);
  assert.deepEqual(problems({ [SPEC]: spec() + '\n## 3. Parent\n\n### 3.1 The chart\n\nCharted. [FR-3.1.1]\n', [UNIT]: unit('FR-1.1, FR-3.1.1') }), []);
});

test('check-traceability counts what is checked only in the browser only while the workflow\'s browser job surely runs every standalone test', () => {
  const browserOnly = { [FIXTURE]: `# The other thing.\n# Verifies in the browser: FR-1.2\n${ROW}` };
  const counted = (workflow: string) => !problems({ ...browserOnly, '.github/workflows/check.yml': workflow }).some((p) => /FR-1\.2 is verified by no test/.test(p));
  assert.ok(counted(WORKFLOW));
  const job = WORKFLOW.slice(WORKFLOW.indexOf('\n  browser:'));
  for (const [why, workflow] of [
    ['the job never runs', WORKFLOW.replace('\n  browser:\n', '\n  browser:\n    if: false\n')],
    ['its failure is let pass', WORKFLOW.replace('\n  browser:\n', '\n  browser:\n    continue-on-error: true\n')],
    ['it runs one test only', WORKFLOW.replace('run: make test-steps-browser', 'run: make test-steps-browser TEST=contact-persons')],
    ['an environment narrows it', WORKFLOW.replace('\n  browser:\n', '\n  browser:\n    env:\n      TEST: contact-persons\n')],
    ['it is a line in another job', WORKFLOW.replace(job, '') + '      - run: |\n          make test-steps-browser\n'],
    ['it runs only by hand', WORKFLOW.replace(/^on:\n(  .*\n)+/m, 'on:\n  workflow_dispatch:\n')],
  ] as [string, string][]) assert.ok(!counted(workflow), why);
});
