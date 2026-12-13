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

const { parseCsvLine, loadScreens, loadSteps, lintSteps } = await import('./step-runner.ts');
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

test('loadScreens: groups fields by screen and sorts by position', () => {
  const dir = tempDir();
  const path = join(dir, 'screens.csv');
  writeFileSync(
    path,
    'screen_name,ui_path,open_selector,api_function,submit_selector,position,field_name,field_selector,field_type\n' +
      'Login,/login,,,button:has-text(\'Log in\'),2,password,input#pw,text\n' +
      'Login,/login,,,button:has-text(\'Log in\'),1,username,input#user,text\n'
  );
  const screens = loadScreens(path);
  const login = screens.get('Login')!;
  assert.equal(login.fields.length, 2);
  assert.equal(login.fields[0].field_name, 'username', 'fields must be sorted by position, not file order');
  assert.equal(login.fields[1].field_name, 'password');
});

test('loadSteps: reads a purely positional data file with no header row', () => {
  const dir = tempDir();
  const path = join(dir, 'data.csv');
  writeFileSync(path, '"Login","admin","changeme123"\n"Create Business","Wine Co","2027-28"\n');
  const steps = loadSteps(path);
  assert.equal(steps.length, 2);
  assert.equal(steps[0].screen_name, 'Login');
  assert.deepEqual(steps[0].values, ['admin', 'changeme123']);
  assert.equal(steps[0].verify, '', 'no .control.csv exists, so verify must default to empty, not throw');
});

test('loadSteps: reads a matching .control.csv when present, aligned by row', () => {
  const dir = tempDir();
  const path = join(dir, 'data.csv');
  writeFileSync(path, '"Login","admin","changeme123"\n"Create Business","Wine Co","2027-28"\n');
  writeFileSync(join(dir, 'data.control.csv'), 'path,verify,screenshot\napi,,login_shot\nui,business_exists,biz_shot\n');
  const steps = loadSteps(path);
  assert.equal(steps[0].path, 'api');
  assert.equal(steps[0].screenshot, 'login_shot');
  assert.equal(steps[1].path, 'ui');
  assert.equal(steps[1].verify, 'business_exists');
});

test('loadSteps: reads the real skip column from a matching .control.csv', () => {
  const dir = tempDir();
  const path = join(dir, 'data.csv');
  writeFileSync(path, '"Login","admin","changeme123"\n"Create Business","Wine Co","2027-28"\n');
  writeFileSync(join(dir, 'data.control.csv'), 'path,verify,screenshot,skip\napi,,,true\napi,,,false\n');
  const steps = loadSteps(path);
  assert.equal(steps[0].skip, true, 'a real "true" skip value must be read as skip');
  assert.equal(steps[1].skip, false, 'a real "false" skip value must not be treated as skip');
});

test('loadSteps: Include, Set and Default expand in order, ${name} in values and control rows, a directive\'s own control row ignored', () => {
  const dir = tempDir();
  mkdirSync(join(dir, 'common'));
  writeFileSync(join(dir, 'common', 'thing.csv'), '"Default","name","Default Thing"\n"Default","shot","thing"\n"Create Thing","${name}"\n');
  writeFileSync(join(dir, 'common', 'thing.control.csv'), 'path,verify,screenshot,skip\n,,,false\n,,,false\napi,thing_exists,${shot},false\n');
  const path = join(dir, 'data.csv');
  writeFileSync(path, '"Include","common/thing.csv"\n"Set","name","Chosen Thing"\n"Include","common/thing.csv"\n"Use Thing","${name}"\n');
  writeFileSync(join(dir, 'data.control.csv'), 'path,verify,screenshot,skip\nui,ignored,ignored,true\n,,,false\n,,,false\nui-only,,,false\n');
  const steps = loadSteps(path);
  assert.deepEqual(steps.map((s) => [s.index, s.screen_name, s.values[0]]), [[1, 'Create Thing', 'Default Thing'], [2, 'Create Thing', 'Chosen Thing'], [3, 'Use Thing', 'Chosen Thing']]);
  assert.deepEqual([steps[0].path, steps[0].verify, steps[0].screenshot, steps[0].skip], ['api', 'thing_exists', 'thing', false], 'the included file\'s own control row, not the directive\'s');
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
    ['Login', { screen_name: 'Login', screen_kind: 'data', ui_path: '', open_selector: '', api_function: '', submit_selector: '', fields: [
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
    ['Made Up', { screen_name: 'Made Up', screen_kind: 'data', ui_path: '', open_selector: '', api_function: 'notARealFunction', submit_selector: '', fields: [] }],
  ]);
  const steps = [{ index: 1, screen_name: 'Made Up', values: [], path: '', verify: '', screenshot: '', file_line: 1, skip: false, comment: '' }];
  const problems = lintSteps(steps, screens);
  assert.ok(problems.some((p) => p.includes('is no call of the core')));
});

test('lintSteps: a genuinely correct fixture reports zero real problems', () => {
  const screens = new Map<string, Screen>([
    ['Login', { screen_name: 'Login', screen_kind: 'data', ui_path: '', open_selector: '', api_function: '', submit_selector: '', fields: [
      { position: 1, field_name: 'username', field_selector: '', field_type: 'text' },
    ] }],
  ]);
  const steps = [{ index: 1, screen_name: 'Login', values: ['admin'], path: '', verify: '', screenshot: '', file_line: 1, skip: false, comment: '' }];
  assert.deepEqual(lintSteps(steps, screens), []);
});

test('lintSteps: flags a real, data-submitting screen with no real api_function as a real, silent no-op waiting to happen', () => {
  const screens = new Map<string, Screen>([
    ['Create Item', { screen_name: 'Create Item', screen_kind: 'data', ui_path: '/items', open_selector: '', api_function: '', submit_selector: "button:has-text('+ Add')", fields: [] }],
  ]);
  const steps = [{ index: 1, screen_name: 'Create Item', values: [], path: '', verify: '', screenshot: '', file_line: 1, skip: false, comment: '' }];
  const problems = lintSteps(steps, screens);
  assert.ok(problems.some((p) => p.includes('silently do nothing at all')));
});

test('runStepViaFrontendApi: a createBusiness step, run through the core, creates the business', async () => {
  const screens = new Map<string, Screen>([
    ['Create Business', {
      screen_name: 'Create Business', screen_kind: 'data', ui_path: '', open_selector: '', api_function: 'Create Business', submit_selector: '',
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
      screen_name: 'Create Business', screen_kind: 'data', ui_path: '', open_selector: '', api_function: 'Create Business', submit_selector: '',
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
