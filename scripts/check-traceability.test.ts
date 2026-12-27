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
const unit = (verifies = 'FR-1.1', how = 'test') => `// Verifies: ${verifies}\n${how}('the thing is done', async () => {});\n`;
const fixture = (verifies = 'FR-1.2') => `# The other thing.\n# Verifies: ${verifies}\n"Step","x"\n`;

/** A scratch repository of these files; its matrix written, unless told not
 *  to; then the files of `after` written over them. */
function repo(files: Record<string, string>, withMatrix = true, after: Record<string, string> = {}): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sql-ledger-ts-trace-'));
  const all: Record<string, string> = { [SPEC]: spec(), [CHAPTER]: chapter(), [UNIT]: unit(), [FIXTURE]: fixture(), ...files };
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
});

test('the traceability matrix lists each requirement, its words and the tests that verify it', () => {
  const root = repo({});
  try {
    const m = matrix(root);
    assert.match(m, /\| FR-1\.1 \| A thing is done\. \| `backend\/test\/core-api\.test\.ts`: the thing is done \|/);
    assert.match(m, /\| FR-1\.2 \| Another is done too\. \| `shared-fixtures\/tests\/thing\.csv` \|/);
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
  [/stale/, /docs\/traceability-matrix\.md is not as generated/],
  [/missing matrix/, /docs\/traceability-matrix\.md is not as generated/],
];

test('check-traceability refuses each way requirements, tests and the matrix can part, each for its own reason', () => {
  const refused = (why: string, files: Record<string, string>, withMatrix = true, after: Record<string, string> = {}) => {
    const p = problems(files, withMatrix, after);
    assert.notDeepEqual(p, [], `not refused: ${why}`);
    assert.match(p.join(' | '), REASONS.find(([re]) => re.test(why))![1], why);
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
});
