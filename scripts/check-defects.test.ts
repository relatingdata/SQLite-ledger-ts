// The defect gate (scripts/defects.ts), on scratch repositories: one whose
// register and tests agree passes, and each way a defect's test could seem
// to be there without running, or a test without an entry, is refused
// (docs/pm-quality-and-change-control.md, "Defects").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkDefects } from './defects.ts';

const NAME = 'D-1: the thing is done right';
const FILE = 'backend/test/core-api.test.ts';

/** A register entry for D-<n>, its parts as given or as a fixed defect's. */
function entry(n: number, parts: Partial<Record<string, string>> = {}, heading = `### D-${n}: something went wrong`): string {
  const p: Record<string, string> = {
    Found: '27 December 2026, by a test.',
    Severity: 'minor.',
    'What happened': 'something went wrong.',
    Cause: 'a cause.',
    'Impact on records': 'none.',
    Test: `\`D-${n}: the thing is done right\` (\`${FILE}\`); seen to fail with "wrong".`,
    'Fixed by': 'the thing done right in the code.',
    'Reported by': 'the independent reviewer.',
    'Reporter told': '28 December 2026, by message.',
    'How to verify': 'run make test.',
    'Verified by': 'not yet.',
    Notice: 'the next general update.',
    Status: 'fixed.',
    ...parts,
  };
  return [heading, '', ...Object.entries(p).map(([k, v]) => `- **${k}:** ${v}`), ''].join('\n');
}

/** The notices: emergency fix notices, and the changes of the next general update. */
const NOTICES = 'docs/notices.md';
const notices = (efn = '', next = '- D-1: something went wrong.') =>
  `# Notices\n\n## Emergency fix notices\n\n${efn}\n## Changes in the next general update\n\n${next}\n`;
const efn = (n: number, defects: string) => `### EFN-${n}: something went badly wrong\n\n- **Issued:** 28 December 2026.\n- **Defects:** ${defects}.\n- **What happened:** something went badly wrong.\n- **What to do:** check the records.\n\n`;

/** A scratch repository: the chapter with these entries, the notices, and these test files. */
function repo(entries: string[], files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sql-ledger-ts-defects-'));
  for (const d of ['docs', 'backend/test', 'backend/scripts', 'frontend/test', 'scripts', 'shared-fixtures/tests']) fs.mkdirSync(path.join(root, d), { recursive: true });
  fs.writeFileSync(path.join(root, 'docs/pm-quality-and-change-control.md'), ['# Quality and Change Control', '', '## The defect register', '', ...entries].join('\n'));
  fs.writeFileSync(path.join(root, NOTICES), notices());
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
    if (f === NOTICES && text === '') fs.rmSync(path.join(root, f));
    else fs.writeFileSync(path.join(root, f), text);
  }
  return root;
}

/** The problems the gate finds in a scratch repository, which is then removed. */
function problems(entries: string[], files: Record<string, string>): string[] {
  const root = repo(entries, files);
  try {
    return checkDefects(root).problems;
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

const runs = `test('${NAME}', async () => {});\n`;
// A regular expression with an odd number of quote marks, as in core-api.test.ts.
const quoted = `const r = /a""b"/;\n`;

test('check-defects passes a register and tests that agree', () => {
  assert.deepEqual(problems([entry(1)], { [FILE]: runs }), []);
  assert.deepEqual(problems([entry(1)], { [FILE]: `import { test } from 'node:test';\n${quoted}${runs}// a comment\n` }), []);
});

/** Why each way through is refused, by the words of the case. */
const REASONS: [RegExp, RegExp][] = [
  [/comment|string|another file/, /test is not in /],
  [/skip|todo|left to do|behind an if/, /not a plain test/],
  [/with it|quotes|joining|\.test\.js|in a describe/, /has no entry/],
  [/seen to fail/, /how it was seen to fail/],
  [/fixed by|fixed, yet/, /so it says what fixed it|so it is fixed by/],
  [/heading/, /is not an entry/],
  [/twice/, /entered twice/],
  [/out of order/, /out of order/],
  [/part missing/, /has no Cause/],
];

test('D-5: the defect gate refuses a defect test commented out, skipped, conditional or misnamed, wherever it is in its file, and an entry that does not say it was seen to fail', () => {
  const refused = (why: string, entries: string[], files: Record<string, string>) => {
    const p = problems(entries, files);
    assert.notDeepEqual(p, [], `not refused: ${why}`);
    assert.match(p.join(' | '), REASONS.find(([re]) => re.test(why))![1], why);
  };
  // The test not there to run.
  refused('commented out after a regular expression with quotes', [entry(1)], { [FILE]: `${quoted}// ${runs}` });
  refused('in a block comment after a regular expression with quotes', [entry(1)], { [FILE]: `${quoted}/* ${runs} */\n` });
  refused('in a comment never closed', [entry(1)], { [FILE]: `/* ${runs}` });
  refused('only text in a string', [entry(1)], { [FILE]: `const s = \`${runs}\`;\n` });
  refused('skipped with test.skip', [entry(1)], { [FILE]: `test.skip('${NAME}', async () => {});\n` });
  refused('left to do with test.todo', [entry(1)], { [FILE]: `test.todo('${NAME}');\n` });
  refused('skipped by an option', [entry(1)], { [FILE]: `test('${NAME}', { skip: true }, async () => {});\n` });
  refused('skipped by an option among nested braces', [entry(1)], { [FILE]: `test('${NAME}', { timeout: 1, x: { y: 1 }, skip: true }, async () => {});\n` });
  refused('skipped by an option of 1', [entry(1)], { [FILE]: `test('${NAME}', { skip: 1 }, async () => {});\n` });
  refused('skipped by an option of a variable', [entry(1)], { [FILE]: `const SK = true;\ntest('${NAME}', { skip: SK }, async () => {});\n` });
  refused('skipped from inside', [entry(1)], { [FILE]: `test('${NAME}', async (t) => { t.skip(); });\n` });
  refused('inside a skipped describe', [entry(1)], { [FILE]: `describe.skip('all', () => { ${runs} });\n` });
  refused('behind an if', [entry(1)], { [FILE]: `if (false) ${runs}` });
  refused('in another file than its entry names', [entry(1)], { 'frontend/test/format.test.ts': runs });
  // A test of a defect with no entry, however it is written.
  refused('with it(', [], { [FILE]: `it('${NAME}', async () => {});\n` });
  refused('in double quotes', [], { [FILE]: `test("${NAME}", async () => {});\n` });
  refused('in backquotes', [], { [FILE]: `test(\`${NAME}\`, async () => {});\n` });
  refused('its name built by joining', [], { [FILE]: `test('D-1: ' + 'the thing', async () => {});\n` });
  refused('in a .test.js file', [], { 'backend/test/other.test.js': runs });
  refused('in a describe', [], { [FILE]: `describe('all', () => { ${runs} });\n` });
  // An entry that does not say it was seen to fail, or how it was fixed.
  refused('not yet seen to fail', [entry(1, { Test: `\`${NAME}\` (\`${FILE}\`); not yet seen to fail.` })], { [FILE]: runs });
  refused('never seen to fail', [entry(1, { Test: `\`${NAME}\` (\`${FILE}\`); never seen to fail.` })], { [FILE]: runs });
  refused('fixed by a dash', [entry(1, { 'Fixed by': '-' })], { [FILE]: runs });
  refused('open, yet fixed by something', [entry(1, { 'Fixed by': 'the code.', Status: 'open.' })], { [FILE]: runs });
  refused('fixed, yet fixed by nothing yet', [entry(1, { 'Fixed by': 'not yet.' })], { [FILE]: runs });
  // The register itself.
  refused('a heading that is not an entry', [entry(1), '### D-2 - no colon\n'], { [FILE]: runs });
  refused('an entry twice', [entry(1), entry(1)], { [FILE]: runs });
  refused('an entry out of order', [entry(2)], { [FILE]: `test('D-2: the thing is done right', async () => {});\n` });
  refused('an entry with a part missing', [entry(1, { Cause: '' })], { [FILE]: runs });
});

test('check-defects follows a defect from its filing to its closing: its reporter told of the fix, the fix verified by them, and a notice of it', () => {
  // Open, fixed and closed as they should be.
  assert.deepEqual(problems([entry(1, { Status: 'open.', 'Fixed by': 'not yet.', 'Reporter told': 'not yet.', Notice: 'not yet.' })], { [FILE]: runs, [NOTICES]: notices('', '') }), []);
  assert.deepEqual(problems([entry(1, { Status: 'closed.', 'Verified by': 'the independent reviewer, 28 December 2026, in docs/reviews/v.md: ran the test and the steps.' })], { [FILE]: runs, 'docs/reviews/v.md': '# A review\n' }), []);
  // One the developer found is verified by the owner, not by the one who fixed it.
  assert.deepEqual(problems([entry(1, { 'Reported by': 'the developer.', Status: 'closed.', 'Verified by': 'the owner, 29 December 2026: ran make test.' })], { [FILE]: runs }), []);
  // A critical one has an emergency fix notice.
  assert.deepEqual(problems([entry(1, { Severity: 'critical.', Notice: 'EFN-1.' })], { [FILE]: runs, [NOTICES]: notices(efn(1, 'D-1'), '') }), []);

  const refused = (why: RegExp, parts: Partial<Record<string, string>>, notes = notices(), more: Record<string, string> = {}, extra = '') => {
    const p = problems([entry(1, parts) + extra], { [FILE]: runs, [NOTICES]: notes, ...more });
    assert.notDeepEqual(p, [], `not refused: ${why}`);
    for (const one of p) assert.match(one, why, p.join(' | '));
  };
  refused(/has no Reported by/, { 'Reported by': '' });
  refused(/is fixed, so its reporter is told of the fix/, { 'Reporter told': 'not yet.' });
  refused(/is fixed, so it is not yet verified, or it is closed/, { 'Verified by': 'the independent reviewer, 28 December 2026: ran it.' });
  refused(/is closed, so it is verified/, { Status: 'closed.' });
  refused(/is verified by its reporter, the independent reviewer/, { Status: 'closed.', 'Verified by': 'Bob, 28 December 2026: ran it.' });
  for (const developer of ['developer.', 'The developer.', 'the developer (Claude).']) {
    refused(/the developer found it, so it is verified by the owner/, { 'Reported by': developer, Status: 'closed.', 'Verified by': `${developer.replace(/\.$/, '')}, 28 December 2026: ran it.` });
  }
  // A reviewer is a role: the record of the review that verified it is named, and is there.
  refused(/is verified by a reviewer, so it names the review's record under docs\/reviews\//, { Status: 'closed.', 'Verified by': 'the independent reviewer, 28 December 2026: ran it.' });
  refused(/names docs\/reviews\/none\.md, which is not there/, { Status: 'closed.', 'Verified by': 'the independent reviewer, 28 December 2026, in docs/reviews/none.md: ran it.' });
  // Dates that are days, in order; parts that say something; each part once.
  refused(/'s Verified by does not start with who and a day/, { Status: 'closed.', 'Verified by': 'the independent reviewer, 99 Smarch 0000, in docs/reviews/v.md: ran it.' }, notices(), { 'docs/reviews/v.md': '#\n' });
  refused(/was verified before it was found/, { Status: 'closed.', 'Verified by': 'the independent reviewer, 1 January 2026, in docs/reviews/v.md: ran it.' }, notices(), { 'docs/reviews/v.md': '#\n' });
  refused(/'s reporter was told before it was found/, { 'Reporter told': '1 January 2026, by message.' });
  refused(/'s Reporter told does not start with a day/, { 'Reporter told': 'no.' });
  refused(/'s How to verify does not say how/, { 'How to verify': 'n/a.' });
  refused(/has Status twice/, {}, notices(), {}, '- **Status:** closed.\n');
  refused(/the developer found it, so it is verified by the owner/, { 'Reported by': 'the developer.', Status: 'closed.', 'Verified by': 'the developer, 28 December 2026: ran it.' });
  refused(/is open, so its reporter is told nothing yet, it is verified by "not yet\." and its notice is "not yet\."/, { Status: 'open.', 'Fixed by': 'not yet.', 'Reporter told': 'not yet.' }, notices('', ''));
  refused(/is critical, so its notice is an emergency fix notice/, { Severity: 'critical.' }, notices('', '- D-1: something went wrong.'));
  refused(/'s notice is not EFN-<n>, the next general update or general update <version>/, { Notice: 'soon.' }, notices('', ''));
  refused(/EFN-3 is not in docs\/notices\.md/, { Severity: 'critical.', Notice: 'EFN-3.' }, notices('', ''));
  refused(/is not among the defects of EFN-1|lists D-2, which is no defect/, { Severity: 'critical.', Notice: 'EFN-1.' }, notices(efn(1, 'D-2'), ''));
  refused(/is not listed in the changes of the next general update/, {}, notices('', ''));
  refused(/D-1 is in another notice than its own/, {}, notices(efn(1, 'D-1')));
  refused(/docs\/notices\.md lists D-9, which is no defect/, {}, notices('', '- D-1: something went wrong.\n- D-9: another.'));
  // The notices say only what is so.
  refused(/D-1 is open, so no notice lists it/, { Status: 'open.', 'Fixed by': 'not yet.', 'Reporter told': 'not yet.', Notice: 'not yet.' });
  refused(/D-1 is open, so no notice lists it/, { Status: 'open.', 'Fixed by': 'not yet.', 'Reporter told': 'not yet.', Notice: 'not yet.' }, notices(efn(1, 'D-1'), ''));
  refused(/An emergency fix notice is for a critical defect: D-1 is minor/, { Notice: 'EFN-1.' }, notices(efn(1, 'D-1'), ''));
  refused(/EFN-1 has no What to do/, { Severity: 'critical.', Notice: 'EFN-1.' }, notices(efn(1, 'D-1').replace(/- \*\*What to do:\*\*.*\n/, ''), ''));
  refused(/EFN-1's Defects is not a list of defects/, { Severity: 'critical.', Notice: 'EFN-1.' }, notices(efn(1, 'D-1').replace('D-1.', 'none (not D-1).'), ''));
  refused(/EFN-1 is issued twice/, { Severity: 'critical.', Notice: 'EFN-1.' }, notices(efn(1, 'D-1') + efn(1, 'D-1'), ''));
  refused(/docs\/notices\.md is not there/, { Status: 'open.', 'Fixed by': 'not yet.', 'Reporter told': 'not yet.', Notice: 'not yet.' }, '');
});
