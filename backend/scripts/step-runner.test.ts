import { test, after } from '../test/test-runtime.ts';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { Screen } from './step-runner.ts';

function tempDir(): string {
  return mkdtempSync(join(tmpdir(), 'step-runner-test-'));
}

// The API-path tests below run steps through the backend's frontend API,
// an Erlang backend of their own on a database of their own.
const tmpDbPath = join(tmpdir(), `sql-ledger-ts-step-runner-test-${process.pid}-${Date.now()}.sqlite`);
const { startErlang, stopErlang, freePort } = await import('./erlang-backend.ts');
const port = await freePort();
const backend = await startErlang(port, tmpDbPath);
process.env.STEP_RUNNER_API_URL = `http://localhost:${port}`;

const { parseCsvLine, loadScreens, loadSteps, lintSteps, withChecks, asScreenSteps, stateDifferences } = await import('./step-runner.ts');
const { CoreApiClient, runStepViaFrontendApi } = await import('./core-api-client.ts');
const api = new CoreApiClient();
await api.call('login', ['admin', 'changeme123']).then((r) => (api.token = r.row[0]));

after(() => {
  stopErlang(backend);
  try {
    rmSync(tmpDbPath, { force: true });
    rmSync(`${tmpDbPath}-wal`, { force: true });
    rmSync(`${tmpDbPath}-shm`, { force: true });
  } catch {
    // best-effort cleanup only
  }
});

test('parseCsvLine: plain fields', () => {
  assert.deepEqual(parseCsvLine('a,b,c'), ['a', 'b', 'c']);
});

test('parseCsvLine: quoted fields with embedded commas', () => {
  assert.deepEqual(parseCsvLine('"Create Business","Wine Co, Ltd","2027-28"'), ['Create Business', 'Wine Co, Ltd', '2027-28']);
});

test('parseCsvLine: doubled quotes inside a quoted field', () => {
  assert.deepEqual(parseCsvLine('"She said ""hi""",ok'), ['She said "hi"', 'ok']);
});

test('loadScreens: reads each step screen with its fields in order and its check', () => {
  const dir = tempDir();
  const path = join(dir, 'steps.entities');
  writeFileSync(
    path,
    '(Root\n  (Active)\n  (Application\n    (Kinds\n      (Field (Ordered > /Root/Active))\n      (Step))\n    (Steps\n' +
      '      (Login :Step (Mode . session) (Path . "/login") (Submits . "button") (Check . logged_in)\n' +
      '        (a0 :Field (Name . username) (Selector . "input#user"))\n' +
      '        (a1 :Field (Name . password) (Selector . "input#pw") (Type . text_enter))))))\n'
  );
  const login = loadScreens(path).get('Login')!;
  assert.deepEqual([login.screen_kind, login.ui_path, login.submit_selector, login.check], ['session', '/login', 'button', 'logged_in']);
  assert.deepEqual(login.fields.map((f) => [f.position, f.field_name, f.field_selector, f.field_type]), [[1, 'username', 'input#user', 'text'], [2, 'password', 'input#pw', 'text_enter']]);
});

test('screenFieldSelector: a step field that names its screen\'s field takes the selector the generator draws', async () => {
  const { screenFieldSelector } = await import('./step-screens.ts');
  const dir = tempDir();
  const path = join(dir, 'app.entities');
  writeFileSync(
    path,
    '(Root\n  (Active)\n  (Application\n    (Kinds\n      (Field (Ordered > /Root/Active))\n      (Screen))\n    (Screens\n' +
      '      ("/places" :Screen\n' +
      '        (a0 :Field (Name . city) (Placeholder . "e.g. Brisbane"))\n' +
      '        (a1 :Field (Name . kind) (Label . Type) (Choices . kinds))\n' +
      '        (a2 :Field (Name . note) (Control . textarea) (Placeholder . "optional"))))))\n'
  );
  assert.equal(screenFieldSelector('/places', 'city', path), "input[placeholder='e.g. Brisbane']");
  assert.equal(screenFieldSelector('/places', 'kind', path), "fieldset:has(> legend:text-is('Type')) select");
  assert.equal(screenFieldSelector('/places', 'note', path), "textarea[placeholder='optional']");
});

test('loadSteps: reads a purely positional data file with no header row', () => {
  const dir = tempDir();
  const path = join(dir, 'data.csv');
  writeFileSync(path, '"Login","admin","changeme123"\n"Create Business","Wine Co","2027-28"\n');
  const steps = loadSteps(path);
  assert.equal(steps.length, 2);
  assert.equal(steps[0].screen_name, 'Login');
  assert.deepEqual(steps[0].values, ['admin', 'changeme123']);
  assert.equal(steps[0].verify, '', 'a row without notes names no check');
});

test('loadSteps: a row\'s trailing @ cells are its notes, not values', () => {
  const dir = tempDir();
  const path = join(dir, 'data.csv');
  writeFileSync(path, '"Login","admin","changeme123","@api","@picture:login_shot"\n"Create Business","Wine Co","@x","@check:business_exists","@ui-only"\n"Close","now","@skip"\n');
  const steps = loadSteps(path);
  assert.deepEqual([steps[0].values, steps[0].path, steps[0].screenshot], [['admin', 'changeme123'], 'api', 'login_shot']);
  assert.deepEqual([steps[1].values, steps[1].path, steps[1].verify], [['Wine Co', '@x'], 'ui-only', 'business_exists'], 'a value that only looks like a note stays a value');
  assert.equal(steps[2].skip, true);
});

test('loadSteps: a recording\'s Line rows are the lines of the Call row before them', () => {
  const dir = tempDir();
  const path = join(dir, 'admin.recording');
  writeFileSync(path, '# recording commenced\n"Call","switchSession","Rain","Actual"\n# from /journal\n"Call","createRecurringJournal","","","R1"\n"Line","Rent","500"\n"Line","Cash and Bank","-500"\n');
  const steps = loadSteps(path);
  assert.deepEqual(steps.map((s) => [s.values[0], s.lines ?? []]), [['switchSession', []], ['createRecurringJournal', [['Rent', '500'], ['Cash and Bank', '-500']]]]);
  assert.equal(steps[1].comment, 'from /journal');
  writeFileSync(path, '"Line","Rent","500"\n');
  assert.throws(() => loadSteps(path), /a "Line" row follows a "Call" row/);
});

test('asScreenSteps: a recorded call is made by its screen on the pages, else stays a call', () => {
  const screens = loadScreens();
  const call = (values: string[], lines?: string[][]) => ({ index: 1, file_line: 1, screen_name: 'Call', values, path: '', verify: '', screenshot: '', skip: false, comment: '', lines });
  const steps = asScreenSteps([
    call(['switchSession', 'Rain', 'Actual']),
    call(['createUncategorizedItem', '', 'Rain']),
    call(['createRecurringJournal', '', '', 'R1'], [['Rent', '500']]),
    call(['noScreenMakesThis', 'x']),
  ], screens);
  assert.deepEqual(steps.map((s) => [s.screen_name, s.values]), [
    ['Switch Session', ['Rain', 'Actual']],
    ['Create Item No Category', ['', 'Rain']],
    ['Call', ['createRecurringJournal', '', '', 'R1']],
    ['Call', ['noScreenMakesThis', 'x']],
  ]);
});

test('stateDifferences: an account made and replayed differently, or only on one side, is a difference', () => {
  const made = new Map([['Rain / Actual / Sales Revenue / Umbrella', '-8000'], ['Rain / Actual / Write-offs / Umbrella', '0 (virtual)']]);
  assert.deepEqual(stateDifferences(made, new Map(made)), []);
  assert.deepEqual(stateDifferences(made, new Map([['Rain / Actual / Sales Revenue / Umbrella', '-4000']])), [
    'Rain / Actual / Sales Revenue / Umbrella: made -8000, replayed -4000',
    'Rain / Actual / Write-offs / Umbrella: made 0 (virtual), replayed nothing',
  ]);
});

test('withChecks: a step makes its screen\'s check unless its row names another, or none', () => {
  const screen = (check: string): Screen => ({ screen_name: 'S', screen_kind: 'data', ui_path: '', open_selector: '', api_function: '', submit_selector: '', check, fields: [] });
  const step = (verify: string) => ({ index: 1, file_line: 1, screen_name: 'S', values: [], path: '', verify, screenshot: '', skip: false, comment: '' });
  const screens = new Map([['S', screen('s_done')]]);
  assert.deepEqual(withChecks([step(''), step('other'), step('none')], screens).map((s) => s.verify), ['s_done', 'other', '']);
});

test('loadSteps: Include, Set and Default expand in order, ${name} in values and notes', () => {
  const dir = tempDir();
  mkdirSync(join(dir, 'common'));
  writeFileSync(join(dir, 'common', 'thing.csv'), '"Default","name","Default Thing"\n"Default","shot","thing"\n"Create Thing","${name}","@api","@check:thing_exists","@picture:${shot}"\n');
  const path = join(dir, 'data.csv');
  writeFileSync(path, '"Include","common/thing.csv"\n"Set","name","Chosen Thing"\n"Include","common/thing.csv"\n"Use Thing","${name}","@ui-only"\n');
  const steps = loadSteps(path);
  assert.deepEqual(steps.map((s) => [s.index, s.screen_name, s.values[0]]), [[1, 'Create Thing', 'Default Thing'], [2, 'Create Thing', 'Chosen Thing'], [3, 'Use Thing', 'Chosen Thing']]);
  assert.deepEqual([steps[0].path, steps[0].verify, steps[0].screenshot, steps[0].skip], ['api', 'thing_exists', 'thing', false]);
  assert.equal(steps[2].path, 'ui-only');
  assert.ok(steps[0].file?.endsWith(join('common', 'thing.csv')), 'each step knows the file it came from');
});

test('loadSteps: an unset ${name} and a file that includes itself are errors', () => {
  const dir = tempDir();
  const unset = join(dir, 'unset.csv');
  writeFileSync(unset, '"Use Thing","${nothing}"\n');
  assert.throws(() => loadSteps(unset), /\$\{nothing\} is not set/);
  const loop = join(dir, 'loop.csv');
  writeFileSync(loop, '"Include","loop.csv"\n');
  assert.throws(() => loadSteps(loop), /includes itself/);
});

test('lintSteps: flags a screen_name with no real registry entry', () => {
  const screens = new Map<string, Screen>();
  const steps = [{ index: 1, screen_name: 'Nonexistent Screen', values: ['x'], path: '', verify: '', screenshot: '', file_line: 1, skip: false, comment: '' }];
  const problems = lintSteps(steps, screens);
  assert.ok(problems.some((p) => p.includes('no real entry in the screen registry')));
});

test('lintSteps: flags a real value-count mismatch against the registry', () => {
  const screens = new Map<string, Screen>([
    ['Login', { screen_name: 'Login', screen_kind: 'data', ui_path: '', open_selector: '', api_function: '', submit_selector: '', check: '', fields: [
      { position: 1, field_name: 'username', field_selector: '', field_type: 'text' },
      { position: 2, field_name: 'password', field_selector: '', field_type: 'text' },
    ] }],
  ]);
  const steps = [{ index: 1, screen_name: 'Login', values: ['admin'], path: '', verify: '', screenshot: '', file_line: 1, skip: false, comment: '' }];
  const problems = lintSteps(steps, screens);
  assert.ok(problems.some((p) => p.includes('real value(s)') && p.includes('real field(s)')));
});

test('lintSteps: flags an api_function that is no call of the core', () => {
  const screens = new Map<string, Screen>([
    ['Made Up', { screen_name: 'Made Up', screen_kind: 'data', ui_path: '', open_selector: '', api_function: 'notARealFunction', submit_selector: '', check: '', fields: [] }],
  ]);
  const steps = [{ index: 1, screen_name: 'Made Up', values: [], path: '', verify: '', screenshot: '', file_line: 1, skip: false, comment: '' }];
  const problems = lintSteps(steps, screens);
  assert.ok(problems.some((p) => p.includes('is no call of the core')));
});

test('lintSteps: a genuinely correct fixture reports zero real problems', () => {
  const screens = new Map<string, Screen>([
    ['Login', { screen_name: 'Login', screen_kind: 'data', ui_path: '', open_selector: '', api_function: '', submit_selector: '', check: '', fields: [
      { position: 1, field_name: 'username', field_selector: '', field_type: 'text' },
    ] }],
  ]);
  const steps = [{ index: 1, screen_name: 'Login', values: ['admin'], path: '', verify: '', screenshot: '', file_line: 1, skip: false, comment: '' }];
  assert.deepEqual(lintSteps(steps, screens), []);
});

test('lintSteps: flags a real, data-submitting screen with no real api_function as a real, silent no-op waiting to happen', () => {
  const screens = new Map<string, Screen>([
    ['Create Item', { screen_name: 'Create Item', screen_kind: 'data', ui_path: '/items', open_selector: '', api_function: '', submit_selector: "button:has-text('+ Add')", check: '', fields: [] }],
  ]);
  const steps = [{ index: 1, screen_name: 'Create Item', values: [], path: '', verify: '', screenshot: '', file_line: 1, skip: false, comment: '' }];
  const problems = lintSteps(steps, screens);
  assert.ok(problems.some((p) => p.includes('silently do nothing at all')));
});

test('runStepViaFrontendApi: a createBusiness step, run through the core, creates the business', async () => {
  const screens = new Map<string, Screen>([
    ['Create Business', {
      screen_name: 'Create Business', screen_kind: 'data', ui_path: '', open_selector: '', api_function: 'Create Business', submit_selector: '', check: '',
      fields: [
        { position: 1, field_name: 'businessName', field_selector: '', field_type: 'text' },
        { position: 2, field_name: 'financialYearLabel', field_selector: '', field_type: 'text' },
      ],
    }],
  ]);
  const step = { index: 1, screen_name: 'Create Business', values: ['StepRunnerUnitTest Co', '2027-28'], path: 'api', verify: 'business_exists', screenshot: '', file_line: 1, skip: false, comment: '' };
  const result = await runStepViaFrontendApi(step, screens, api);
  assert.equal(result.ok, true, result.error);
  assert.ok((await api.call('getBusinesses', [])).table.some((b) => b.name === 'StepRunnerUnitTest Co'), 'the business must exist after the step runs');
});

test('runStepViaFrontendApi: a deliberately wrong verify reports failure, not a false pass', async () => {
  const screens = new Map<string, Screen>([
    ['Create Business', {
      screen_name: 'Create Business', screen_kind: 'data', ui_path: '', open_selector: '', api_function: 'Create Business', submit_selector: '', check: '',
      fields: [
        { position: 1, field_name: 'businessName', field_selector: '', field_type: 'text' },
        { position: 2, field_name: 'financialYearLabel', field_selector: '', field_type: 'text' },
      ],
    }],
  ]);
  const step = { index: 1, screen_name: 'Create Business', values: ['StepRunnerUnitTest Co Two', '2027-28'], path: 'api', verify: 'location_exists', screenshot: '', file_line: 1, skip: false, comment: '' };
  const result = await runStepViaFrontendApi(step, screens, api);
  assert.equal(result.ok, false, 'verify checks a locationName that was never provided, so this must fail, not silently pass');
});
