// The one, unified testing and data-loading tool for this application.
// Full documentation: docs/pm-testing-e2e.md.

import { readFileSync, mkdirSync, existsSync, writeFileSync, appendFileSync, rmSync } from 'fs';
import { createInterface } from 'readline';
import { join, dirname, relative, resolve } from 'path';
import { tmpdir } from 'os';
import { fileURLToPath } from 'url';
import { chromium, type Browser, type Page } from 'playwright';
import { unescapeAscii } from '../../shared-fixtures/csv.js';
import { TerminalPage } from './terminal-page.js';
import { CoreApiClient, runStepViaFrontendApi, CORE_API_VERIFY } from './core-api-client.js';
import { servedCalls, startErlang, stopErlang, freePort } from './erlang-backend.js';
import { loadScreens, type Screen, type ScreenField } from './step-screens.js';

export { loadScreens, type Screen, type ScreenField };

const __dirname = dirname(fileURLToPath(import.meta.url));

export interface Step {
  index: number; // 1-indexed, real step number (excluding blank lines)
  file_line: number; // the line number in the data file the step came from
  file?: string; // the data file the step came from (an included file, or the test itself)
  screen_name: string;
  values: string[]; // positional, values[0] is position 1
  path: string; // 'api' | 'ui-only' | '' (from the row's @api or @ui-only; '' is the CLI's own --path)
  verify: string;
  screenshot: string;
  skip: boolean; // true if the row is marked @skip
  comment: string; // free-text explanation of this step, from a '#' line preceding it in the data file
  lines?: string[][]; // a Call row's lines: the "Line" rows after it (a recording's)
}

/** A minimal, real CSV field parser handling real, quoted fields with
 * real, embedded commas and doubled quotes. */
export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cur += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { fields.push(unescapeAscii(cur)); cur = ''; }
    else cur += ch;
  }
  fields.push(unescapeAscii(cur));
  return fields;
}

function readCsvLines(path: string): { line: string; fileLine: number }[] {
  return readFileSync(path, 'utf-8')
    .split('\n')
    .map((line, i) => ({ line, fileLine: i + 1 }))
    .filter((l) => l.line.trim() !== '');
}

// '#'-prefixed lines in the data file (docs/pm-testing-e2e.md) — never a data row.
function splitDataAndComments(lines: { line: string; fileLine: number }[]): { line: string; fileLine: number; comment: string }[] {
  const out: { line: string; fileLine: number; comment: string }[] = [];
  let pending: string[] = [];
  for (const l of lines) {
    if (l.line.trim().startsWith('#')) { pending.push(l.line.trim().replace(/^#\s?/, '')); continue; }
    out.push({ ...l, comment: pending.join(' ') });
    pending = [];
  }
  return out;
}

/** Each step's check: the one its row names (`@check:name`; `@check:none`
 * for none), else its screen's own. */
export function withChecks(steps: Step[], screens: Map<string, Screen>): Step[] {
  return steps.map((s) => ({ ...s, verify: s.verify === 'none' ? '' : s.verify || screens.get(s.screen_name)?.check || '' }));
}

/** Loads a positional data file (docs/pm-testing-e2e.md), each row's
 * trailing `@` cells its notes (`@api`, `@ui-only`, `@check:name`,
 * `@picture:path`, `@skip`), and expands its directives:
 *
 * - `"Include","common/x.csv"` inserts every step of that file, resolved relative to the including file. A file
 *   cannot include itself, directly or through another.
 * - `"Set","name","value"` sets a variable for the rows after it,
 *   included files too; `"Default","name","value"` sets it only when it
 *   is not set yet, so a common file can name its own default.
 * - `${name}` in any value, and in a note, is replaced by the
 *   variable; an unset variable is an error.
 * - `"Line",…` adds a line to the `"Call"` row before it, as a recording
 *   writes a call that takes lines (docs/pm-debugging.md).
 *
 * Steps are numbered 1..n in
 * the order they run. Shared steps live in shared-fixtures/common/. */
export function loadSteps(dataPath: string, vars: Record<string, string> = {}, including: string[] = []): Step[] {
  if (including.includes(dataPath)) throw new Error(`${dataPath} includes itself (through ${including.join(' -> ')}).`);
  const lines = splitDataAndComments(readCsvLines(dataPath));
  const substitute = (value: string, fileLine: number) =>
    value.replace(/\$\{(\w+)\}/g, (_m, name: string) => {
      // ${today}: the date the run is made (YYYY-MM-DD), unless a file sets it
      if (name === 'today' && !(name in vars)) return new Date().toISOString().slice(0, 10);
      if (!(name in vars)) throw new Error(`${dataPath}:${fileLine}: \${${name}} is not set.`);
      return vars[name];
    });

  const out: Step[] = [];
  lines.forEach((entry) => {
    const [screen_name, ...cells] = parseCsvLine(entry.line);
    let n = cells.length;
    while (n > 0 && NOTE.test(cells[n - 1])) n--;
    const values = cells.slice(0, n).map((v) => substitute(v, entry.fileLine));
    const notes = cells.slice(n).map((v) => substitute(v, entry.fileLine));
    const note = (name: string) => notes.find((x) => x === '@' + name || x.startsWith('@' + name + ':'));
    const after = (name: string) => note(name)?.slice(name.length + 2) ?? '';
    if (screen_name === 'Include') {
      out.push(...loadSteps(join(dirname(dataPath), values[0]), vars, [...including, dataPath]));
      return;
    }
    if (screen_name === 'Set') { vars[values[0]] = values[1] ?? ''; return; }
    if (screen_name === 'Default') { if (!(values[0] in vars)) vars[values[0]] = values[1] ?? ''; return; }
    if (screen_name === 'Line') {
      const call = out[out.length - 1];
      if (call?.screen_name !== 'Call') throw new Error(`${dataPath}:${entry.fileLine}: a "Line" row follows a "Call" row.`);
      (call.lines ??= []).push(values);
      return;
    }
    out.push({ index: 0, file_line: entry.fileLine, file: dataPath, screen_name, values, path: note('api') ? 'api' : note('ui-only') ? 'ui-only' : '', verify: after('check'), screenshot: after('picture'), skip: !!note('skip'), comment: entry.comment });
  });
  if (including.length === 0) out.forEach((step, i) => { step.index = i + 1; });
  return out;
}

// A row's trailing notes: what a value never is.
const NOTE = /^@(api|ui-only|skip|check:[\w${}]+|picture:\S+)$/;

// {{fieldName}} templating — see docs/pm-testing-e2e.md "Field types and action sequences".
function resolveSelectorTemplate(selector: string, args: Record<string, string>): string {
  return selector.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => args[name] ?? '');
}

/** Builds a real, named-argument object for a step's own real,
 * positional values, using the screen registry's own field order. */
function buildArgs(step: Step, screen: Screen | undefined): Record<string, string> {
  const args: Record<string, string> = {};
  if (!screen) return args;
  for (const field of screen.fields) args[field.field_name] = step.values[field.position - 1] ?? '';
  return args;
}

/** A recording's "Call" rows as the step screens that make those calls,
 * for the pages to replay (docs/pm-debugging.md, "Recording and
 * replaying"): a call no screen of the pages makes, one with lines, or
 * one whose values go past its screen's fields, stays a Call row, which
 * runs through the API on every path. */
export function asScreenSteps(steps: Step[], screens: Map<string, Screen>): Step[] {
  const sessionScreens: Record<string, string> = { switchSession: 'Switch Session', selectBusiness: 'Select Business' };
  return steps.map((step) => {
    if (step.screen_name !== 'Call' || step.lines?.length) return step;
    const [call, ...values] = step.values;
    const session = sessionScreens[call];
    if (session && screens.has(session)) return { ...step, screen_name: session, values: values.slice(0, screens.get(session)!.fields.length) };
    const screen = [...screens.values()].find((s) => s.api_function === call && s.screen_kind === 'data' && s.ui_path && values.slice(s.fields.length).every((v) => v === ''));
    return screen ? { ...step, screen_name: screen.screen_name, values: values.slice(0, screen.fields.length) } : step;
  });
}

/** Where the backend writes a user's recording: RECORDING_DIR, else the
 * repository (docs/pm-debugging.md, "Recording and replaying"). */
export function recordingFile(user: string): string {
  return join(process.env.RECORDING_DIR ?? join(__dirname, '../..'), `${user}.recording`);
}

/** Every business's accounts in every ledger, by name: what a replay must
 * make again (ids are each database's own). */
export async function ledgerState(api: CoreApiClient): Promise<Map<string, string>> {
  const state = new Map<string, string>();
  for (const { name: business } of (await api.must('getBusinesses')).table) {
    if (business === 'Global Business') continue;
    for (const { name: ledger } of (await api.must('getLedgers', [business])).table) {
      for (const a of (await api.must('getAccounts', [business, ledger])).table) {
        state.set(`${business} / ${ledger} / ${a.parent ? `${a.parent} / ` : ''}${a.name}`, `${a.balance_minor}${a.virtual === 'true' ? ' (virtual)' : ''}`);
      }
    }
  }
  return state;
}

/** How two ledger states differ, one line each. */
export function stateDifferences(made: Map<string, string>, replayed: Map<string, string>): string[] {
  const keys = [...new Set([...made.keys(), ...replayed.keys()])].sort();
  return keys.flatMap((k) => (made.get(k) === replayed.get(k) ? [] : [`${k}: made ${made.get(k) ?? 'nothing'}, replayed ${replayed.get(k) ?? 'nothing'}`]));
}

/** Replays a recording through the API into a backend of its own on a
 * new database, signed in as the user who made it, and compares every
 * business's accounts with the ones the recording was made on. */
async function replayAndCompare(recordingPath: string, user: { name: string; password: string }, made: CoreApiClient, screens: Map<string, Screen>): Promise<string[]> {
  if (!existsSync(recordingPath)) return [`no recording at ${recordingPath}`];
  const db = join(tmpdir(), `step-runner-replay-${process.pid}.sqlite`);
  rmSync(db, { force: true });
  const port = await freePort();
  const backend = await startErlang(port, db);
  try {
    const api = new CoreApiClient(`http://localhost:${port}`);
    api.token = (await api.must('login', [user.name, user.password])).row[0];
    const problems: string[] = [];
    for (const step of loadSteps(recordingPath)) {
      const r = await runStepViaFrontendApi(step, screens, api);
      if (!r.ok) problems.push(`${recordingPath}:${step.file_line}: ${step.values[0]}: ${r.error}`);
    }
    return problems.concat(stateDifferences(await ledgerState(made), await ledgerState(api)));
  } finally {
    stopErlang(backend);
    rmSync(db, { force: true });
  }
}

/** Integrity checks on a data file and its referenced screens. */
export function lintSteps(steps: Step[], screens: Map<string, Screen>): string[] {
  const problems: string[] = [];
  for (const s of steps) {
    if (!s.screen_name) { problems.push(`Row ${s.index}: no real screen name in column 1.`); continue; }
    const screen = screens.get(s.screen_name);
    if (!screen) { problems.push(`Row ${s.index}: screen "${s.screen_name}" has no real entry in the screen registry.`); continue; }
    if (screen.fields.length > 0 && s.values.length !== screen.fields.length) {
      problems.push(`Row ${s.index} ("${s.screen_name}"): has ${s.values.length} real value(s), but the registry defines ${screen.fields.length} real field(s).`);
    }
    if (screen.api_function && !SERVED.has(screen.api_function)) {
      problems.push(`Row ${s.index}: screen "${s.screen_name}"'s api_function "${screen.api_function}" is no call of the core's frontend API.`);
    }
    if (screen.submit_selector && !screen.api_function && screen.screen_kind === 'data') {
      problems.push(`Row ${s.index}: screen "${s.screen_name}" has a real submit_selector but no real api_function - running this step via --path api would silently do nothing at all.`);
    }
    if (screen.screen_kind === 'ui' && !UI_ACTIONS[s.screen_name]) problems.push(`Row ${s.index}: browser-only screen "${s.screen_name}" has no UI_ACTIONS entry.`);
    if (s.verify && !CORE_API_VERIFY[s.verify]) problems.push(`Row ${s.index}: verify "${s.verify}" is no check of CORE_API_VERIFY.`);
  }
  return problems;
}

/** Human-readable printing of every step (--pretty). */
export function prettyPrintSteps(steps: Step[], screens: Map<string, Screen>): string {
  const lines: string[] = [];
  for (const s of steps) {
    lines.push(`\n━━━ ${s.index}: ${s.screen_name} ━━━`);
    if (s.comment) lines.push(`  # ${s.comment}`);
    const screen = screens.get(s.screen_name);
    const args = buildArgs(s, screen);
    for (const [k, v] of Object.entries(args)) lines.push(`  ${k}: ${v}`);
    if (s.path) lines.push(`  path: ${s.path}`);
    if (s.verify) lines.push(`  verify: ${s.verify}`);
    if (s.screenshot) lines.push(`  screenshot: ${s.screenshot}`);
    if (s.skip) lines.push(`  skip: true`);
  }
  lines.push(`\n${steps.length} real step(s) shown.`);
  return lines.join('\n');
}

/** The calls the backend serves, checked against each screen's api_function. */
const SERVED = servedCalls();

/** Whether a step through the API has changed the data since the page was last opened. */
let changedThroughApi = false;

// Shared by open_selector/submit_selector — see docs/pm-testing-e2e.md "Field types and action sequences".
async function runActionSequence(page: Page, actionsRaw: string): Promise<void> {
  for (const action of actionsRaw.split(';;').map((a) => a.trim()).filter(Boolean)) {
    if (action.startsWith('key:')) {
      await page.keyboard.press(action.slice(4));
    } else if (action.startsWith('select:')) {
      const rest = action.slice('select:'.length);
      const sepIdx = rest.indexOf('::');
      const selector = rest.slice(0, sepIdx);
      const optionValue = rest.slice(sepIdx + 2);
      await page.locator(selector).selectOption({ value: optionValue });
    } else if (action.startsWith('maybe-click:')) {
      // Clicks only if the element is genuinely there within a short, real wait - never fails the
      // step when it isn't. For a screen reused across several, real, same-page steps in a row
      // (e.g. POS Sale, run twice per shared-fixtures/tutorial-steps.csv) where an earlier run's
      // own real, live UI state (here: /pos's own post-sale receipt view replacing the register
      // form until "New sale" is clicked) would otherwise block every later run's own real fields.
      const selector = action.slice('maybe-click:'.length);
      const locator = page.locator(selector);
      if (await locator.first().isVisible({ timeout: 2000 }).catch(() => false)) {
        await locator.first().click();
      }
    } else {
      await page.locator(action).click();
    }
    await page.waitForTimeout(300);
  }
}

/** Waits up to `ms` for `check` to hold, polling; the last failure's
 * message, if any, explains why it never did. */
async function waitUntil(check: () => Promise<boolean>, what: string, ms = 10_000): Promise<void> {
  const until = Date.now() + ms;
  for (;;) {
    if (await check().catch(() => false)) return;
    if (Date.now() > until) throw new Error(`timed out after ${ms}ms waiting until ${what}`);
    await new Promise((r) => setTimeout(r, 200));
  }
}

/** The browser-only screens (Mode `ui` in steps.entities): a gesture
 * or a check of what the page shows, with no backend call of its own.
 * Each takes the step's named fields. On the api and text paths they are
 * skipped, since there is no page; the data a test builds is checked on
 * every path by its verify column. Documented in docs/pm-testing-e2e.md,
 * "Browser-only steps". */
export const UI_ACTIONS: Record<string, (page: Page, a: Record<string, string>) => Promise<void>> = {
  'Open Page': async (page, a) => {
    await page.goto(a.route);
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
  },
  Click: async (page, a) => { await page.locator(a.selector).first().click(); await page.waitForTimeout(300); },
  Focus: async (page, a) => { await page.locator(a.selector).first().focus(); },
  Fill: async (page, a) => { await page.locator(a.selector).first().fill(a.value); await page.waitForTimeout(200); },
  'Select Option': async (page, a) => { await page.locator(a.selector).first().selectOption({ label: a.label }); await page.waitForTimeout(300); },
  'Press Key': async (page, a) => { await page.keyboard.press(a.key); await page.waitForTimeout(200); },
  'Page Shows': async (page, a) =>
    waitUntil(async () => ((await page.locator(a.selector).allTextContents()).join('\n')).includes(a.text), `${a.selector} shows "${a.text}"`),
  'Page Lacks': async (page, a) =>
    waitUntil(
      async () => (a.text === '' ? (await page.locator(a.selector).count()) === 0 : !((await page.locator(a.selector).allTextContents()).join('\n')).includes(a.text)),
      a.text === '' ? `there is no ${a.selector}` : `${a.selector} no longer shows "${a.text}"`
    ),
  'Page Count': async (page, a) =>
    waitUntil(async () => (await page.locator(a.selector).count()) === Number(a.count), `there are ${a.count} of ${a.selector}`),
  'Page Value': async (page, a) =>
    waitUntil(async () => (await page.locator(a.selector).first().inputValue()) === a.value, `${a.selector} holds "${a.value}"`),
  'Page Enabled': async (page, a) =>
    waitUntil(async () => (await page.locator(a.selector).first().isEnabled()) === (a.enabled === 'true'), `${a.selector} is ${a.enabled === 'true' ? 'enabled' : 'disabled'}`),
  'Page Has Option': async (page, a) =>
    waitUntil(
      async () => (await page.locator(a.selector).first().locator('option').allInnerTexts()).some((t) => t.trim() === a.label) === (a.present !== 'false'),
      `${a.selector} ${a.present === 'false' ? 'has no' : 'has an'} option "${a.label}"`
    ),
  'Page Focused': async (page, a) =>
    waitUntil(async () => page.locator(a.selector).first().evaluate((el) => el === document.activeElement), `${a.selector} has the keyboard focus`),
  // Opens the route and fails on a server error (HTTP 500 or more) or on
  // a script error the page throws while it loads. A minute to load, as
  // the dev server builds a page on its first visit.
  'Page Opens Cleanly': async (page, a) => {
    const errors: string[] = [];
    const onError = (e: Error) => errors.push(e.message);
    page.on('pageerror', onError);
    try {
      const response = await page.goto(a.route, { timeout: 60000 });
      await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
      const status = response?.status() ?? 0;
      if (status >= 500) throw new Error(`${a.route} answered HTTP ${status}.`);
      if (errors.length > 0) throw new Error(`${a.route} threw: ${errors.join('; ')}`);
    } finally {
      page.off('pageerror', onError);
    }
  },
  // Files a page hands over or takes in, kept by name in stepFile().
  Download: async (page, a) => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator(a.selector).first().click()]);
    await download.saveAs(stepFile(a.file));
  },
  Upload: async (page, a) => { await page.locator(a.selector).first().setInputFiles(stepFile(a.file)); await page.waitForTimeout(300); },
  'File Contains': async (_page, a) => {
    if (!readFileSync(stepFile(a.file), 'utf-8').includes(a.text)) throw new Error(`${a.file} does not contain "${a.text}".`);
  },
};

/** Where Download saves a file and Upload finds it, by name: the
 * STEP_RUNNER_FILES_DIR environment variable, or step-runner-files in
 * the system's temporary directory. */
function stepFile(name: string): string {
  const dir = process.env.STEP_RUNNER_FILES_DIR ?? join(tmpdir(), 'step-runner-files');
  mkdirSync(dir, { recursive: true });
  return join(dir, name);
}

/** Where a screenshot goes: a name with a directory (`manual-images/x`)
 * is relative to docs/, a bare name goes to --screenshot-dir. */
function screenshotPath(name: string, screenshotDir: string): string {
  const file = screenshotFile(name, screenshotDir);
  mkdirSync(dirname(file), { recursive: true });
  return file;
}
function screenshotFile(name: string, screenshotDir: string): string {
  return `${name.includes('/') ? join(__dirname, '../../docs', name) : resolve(screenshotDir, name)}.png`;
}

export async function runStepViaUi(page: Page, step: Step, screens: Map<string, Screen>, screenshotDir: string, coreApi: CoreApiClient): Promise<{ ok: boolean; error?: string }> {
  try {
    const screen = screens.get(step.screen_name);
    const args = buildArgs(step, screen);
    // A screen with no browser wiring at all (screen_kind `api`: setup the
    // UI has no form for, or a check of the stored data) runs through the
    // API on every path, by design rather than as a fallback.
    if (screen?.screen_kind === 'api') return runStepViaFrontendApi(step, screens, coreApi);
    if (screen?.screen_kind === 'ui') {
      const action = UI_ACTIONS[step.screen_name];
      if (!action) return { ok: false, error: `No browser action named "${step.screen_name}".` };
      await action(page, args);
      if (step.screenshot) await page.screenshot({ path: screenshotPath(step.screenshot, screenshotDir), fullPage: true });
      return { ok: true };
    }
    // See docs/pm-testing-e2e.md — "runStepViaUi fails loudly when a screen has no UI wiring"
    const hasAnyRealUiWiring = !!(
      screen &&
      (screen.ui_path || screen.open_selector || screen.submit_selector || screen.fields.some((f) => f.field_selector))
    );
    if (!hasAnyRealUiWiring) {
      return {
        ok: false,
        error: `steps.entities has no real UI wiring (Path/Opens/Submits/Selector) for screen "${step.screen_name}" - only api_function is set, so there is no browser interaction to perform. This screen's UI path has never actually been implemented/tested.`,
      };
    }
    // A page already open is opened again when a step through the API has
    // changed the data since: what it loaded (a select's options, say) is
    // no longer what there is.
    if (screen?.ui_path && (!page.url().endsWith(screen.ui_path) || changedThroughApi)) {
      changedThroughApi = false;
      const navStart = Date.now();
      await page.goto(screen.ui_path);
      // A real, confirmed race, found wiring the New New P&L screen's
      // two axis <select>s: page.goto() resolves once the document has
      // loaded, which can be before SvelteKit has finished hydrating -
      // a selectOption() landing in that window sets the DOM value and
      // fires a native 'change' event into a page that isn't listening
      // yet, so the reactive state it should have driven (here,
      // allowedOuterAxes/allowedInnerAxes, each sourced from an onMount
      // fetch) never updates, and a later field's own selectOption call
      // times out hunting for an <option> that a fully-hydrated page
      // would already have rendered. Every "data" screen already waits
      // for networkidle once, right before its own screenshot, for the
      // same underlying reason (see below) - doing it here too, before
      // any field is ever touched, is the same fix applied where the
      // race actually first bites.
      await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
      console.log(`  [load] goto ${screen.ui_path}: ${Date.now() - navStart}ms`);
    }
    if (screen?.open_selector) {
      const openStart = Date.now();
      await runActionSequence(page, resolveSelectorTemplate(screen.open_selector, args));
      console.log(`  [load] open_selector ${screen.open_selector}: ${Date.now() - openStart}ms`);
    }
    if (screen) {
      // The fields typed into, with what each must hold when the form is
      // submitted (see below).
      const typed: { locator: ReturnType<Page['locator']>; value: string }[] = [];
      for (const field of screen.fields) {
        if (!field.field_selector) continue;
        const value = step.values[field.position - 1] ?? '';
        if (value === '') continue;
        const resolvedSelector = resolveSelectorTemplate(field.field_selector, args);
        if (field.field_type === 'signed_money') {
          const [debitSelector, creditSelector] = resolvedSelector.split('|');
          const minorUnits = Number(value);
          if (minorUnits === 0) continue;
          const targetSelector = minorUnits > 0 ? debitSelector : creditSelector;
          await page.locator(targetSelector).fill((Math.abs(minorUnits) / 100).toFixed(2));
          await page.waitForTimeout(200);
          continue;
        }
        if (field.field_type === 'check_by_text') {
          const container = page.locator(resolvedSelector);
          for (const name of value.split(',').map((n) => n.trim()).filter(Boolean)) {
            await container.locator('label', { hasText: name }).locator('input[type=checkbox]').check();
            await page.waitForTimeout(200);
          }
          continue;
        }
        if (field.field_type === 'search_and_select') {
          const [searchSelector, itemSelector] = resolvedSelector.split('|');
          await page.locator(searchSelector).fill(value);
          await page.waitForTimeout(300);
          const exact = new RegExp(`^${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
          await page.locator(itemSelector).filter({ hasText: exact }).first().click();
          await page.waitForTimeout(200);
          continue;
        }
        const locator = page.locator(resolvedSelector);
        if (field.field_type === 'select') await locator.selectOption({ label: value });
        else if (field.field_type === 'select_value') await locator.selectOption({ value });
        else if (field.field_type === 'radio') await page.locator(`${resolvedSelector}[value="${value}"]`).check();
        else if (field.field_type === 'check') await (value === 'true' ? locator.check() : locator.uncheck());
        else if (field.field_type === 'money') typed.push({ locator, value: (Number(value) / 100).toFixed(2) });
        else if (field.field_type === 'rate') typed.push({ locator, value: value === '' ? '' : (Number(value) / 10000).toFixed(4) });
        else if (field.field_type === 'text_enter') {
          await locator.fill(value);
          await locator.press('Enter');
        } else typed.push({ locator, value });
        if (typed.at(-1)?.locator === locator) await locator.fill(typed.at(-1)!.value);
        await page.waitForTimeout(200);
      }
      // A form drawn again after it was typed into (a panel opened anew
      // when the page caught up) has lost what was typed: before it is
      // submitted, each field typed into is read back and typed again when
      // it no longer holds its value, as a person would see and retype it.
      for (let attempt = 0; attempt < 3; attempt++) {
        const lost = [];
        for (const t of typed) if ((await t.locator.inputValue().catch(() => t.value)) !== t.value) lost.push(t);
        if (lost.length === 0) break;
        for (const t of lost) await t.locator.fill(t.value);
        await page.waitForTimeout(300);
      }
      if (screen.submit_selector) {
        const resolvedSubmitSelector = resolveSelectorTemplate(screen.submit_selector, args);
        for (const action of resolvedSubmitSelector.split(';;').map((a) => a.trim()).filter(Boolean)) {
          if (action.startsWith('key:')) await page.keyboard.press(action.slice(4));
          else await page.locator(action).click();
          // 2000ms margin after submit click, so the POST completes before the next verify reads the DB.
          await page.waitForTimeout(2000);
        }
        // a screen that refused shows why (its `.error`): the step failed
        const said = (await page.locator('.error').allTextContents()).map((s) => s.trim()).filter(Boolean);
        if (said.length > 0) return { ok: false, error: `The screen said: ${said.join(' ')}` };
      }
    }
    if (step.screenshot) {
      // Report screens (screen_kind 'data' with no submit_selector) fetch and render
      // reactively after the last field change rather than on a button click, so the
      // 200ms per-field margin above isn't enough: a screenshot taken right after filling
      // the last field can catch the page's own bootstrap/loading splash instead of the
      // real report. See docs/pm-testing-e2e.md - "Profit and Loss / Balance Sheet
      // after-close screenshots captured the loading spinner, not the report".
      if (!screen?.submit_selector) {
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
      }
      await page.screenshot({ path: screenshotPath(step.screenshot, screenshotDir), fullPage: true });
    }
    if (step.verify) {
      // The page's work is checked through the core's frontend API,
      // against the same running server.
      const verify = CORE_API_VERIFY[step.verify];
      if (!verify) return { ok: false, error: `No check named "${step.verify}" for the frontend API.` };
      if (!(await verify(args, coreApi))) return { ok: false, error: `Verify "${step.verify}" returned false.` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/** The text path: the same step, through the terminal front end (tui/),
 * which is the web front end's own pages rendered in a terminal. The
 * terminal page answers the part of Playwright's Page that runStepViaUi
 * uses (terminal-page.ts), so a step is carried out exactly as on the ui
 * path, with the same selectors, by real keys and mouse clicks in the
 * terminal. See docs/pm-testing-e2e.md, "`--path text`". */
export async function runStepViaText(terminal: TerminalPage, step: Step, screens: Map<string, Screen>, screenshotDir: string, coreApi: CoreApiClient): Promise<{ ok: boolean; error?: string }> {
  return runStepViaUi(terminal as unknown as Page, step, screens, screenshotDir, coreApi);
}

async function prompt(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => { rl.close(); resolve(answer); }));
}

async function main() {
  const args = process.argv.slice(2);
  const dataPath = args[0];
  if (!dataPath) {
    console.error('Usage: step-runner <data.csv> [--screens steps.entities] [--lint] [--pretty] [--path api|ui|text] [--steps N] [--only N] [--skip N] [--until N] [--non-interactive] [--delay MS] [--ui] [--screenshot-dir DIR] [--verify NAME] [--screenshot NAME] [--fallback-to-api] [--verify-via-recording] [--timing-file FILE] [--list-screenshots]');
    process.exit(1);
  }
  // The step screens: beside the data file, else shared-fixtures/steps.entities.
  const besideData = dataPath.replace(/[^/]+$/, 'steps.entities');
  const screensPath = args.includes('--screens') ? args[args.indexOf('--screens') + 1] : existsSync(besideData) ? besideData : undefined;
  const path = args.includes('--path') ? args[args.indexOf('--path') + 1] : 'api';
  const stepsArg = args.includes('--steps') ? Number(args[args.indexOf('--steps') + 1]) : 1;
  const nonInteractive = args.includes('--non-interactive');
  const onlyN = args.includes('--only') ? Number(args[args.indexOf('--only') + 1]) : undefined;
  const skipN = args.includes('--skip') ? Number(args[args.indexOf('--skip') + 1]) : 0;
  const untilN = args.includes('--until') ? Number(args[args.indexOf('--until') + 1]) : undefined;
  const delayMs = args.includes('--delay') ? Number(args[args.indexOf('--delay') + 1]) : 5000;
  const openInspector = args.includes('--ui');
  const screenshotDir = args.includes('--screenshot-dir') ? args[args.indexOf('--screenshot-dir') + 1] : '../docs/manual-images-tutorial';
  const inlineVerify = args.includes('--verify') ? args[args.indexOf('--verify') + 1] : undefined;
  const inlineScreenshot = args.includes('--screenshot') ? args[args.indexOf('--screenshot') + 1] : undefined;
  const fallbackToApi = args.includes('--fallback-to-api');
  const verifyViaRecording = args.includes('--verify-via-recording');
  const timingFile = args.includes('--timing-file') ? args[args.indexOf('--timing-file') + 1] : undefined;
  if (timingFile) writeFileSync(timingFile, 'index,screen_name,path,ms,ok,error\n');
  function recordTiming(stepIndex: number, screenName: string, stepPath: string, ms: number, ok: boolean, error?: string) {
    if (!timingFile) return;
    const escape = (s: string) => `"${s.replace(/"/g, '""')}"`;
    appendFileSync(timingFile, `${stepIndex},${escape(screenName)},${stepPath},${ms},${ok},${escape(error ?? '')}\n`);
  }

  const screens = loadScreens(screensPath);
  let allSteps = withChecks(loadSteps(dataPath), screens);
  if (skipN > 0) allSteps = allSteps.filter((s) => s.index > skipN);
  if (untilN !== undefined) allSteps = allSteps.filter((s) => s.index <= untilN);
  allSteps = allSteps.filter((s) => !s.skip);
  if (onlyN) allSteps = allSteps.filter((s) => s.index === onlyN);
  // On the pages, a recording's calls are made by their screens.
  if (path === 'ui' || path === 'text') allSteps = asScreenSteps(allSteps, screens);
  if (onlyN && (inlineVerify || inlineScreenshot)) {
    allSteps = allSteps.map((s) => ({ ...s, verify: inlineVerify ?? s.verify, screenshot: inlineScreenshot ?? s.screenshot }));
  }

  // Every picture the data files' rows take (`@picture:`; every .csv
  // argument is one), as "data file<TAB>picture" lines, both relative to
  // the repository (scripts/manual-pictures.ts reads these).
  if (args.includes('--list-screenshots')) {
    const repo = join(__dirname, '../..');
    for (const file of args.filter((a, i) => a.endsWith('.csv') && args[i - 1] !== '--screens')) {
      for (const step of loadSteps(file)) {
        if (step.screenshot && !step.skip) console.log(`${relative(repo, resolve(file))}\t${relative(repo, screenshotFile(step.screenshot, screenshotDir))}`);
      }
    }
    return;
  }

  if (args.includes('--lint')) {
    const problems = lintSteps(allSteps, screens);
    if (problems.length === 0) { console.log(`✅ ${dataPath}: ${allSteps.length} real step(s), no real problems found.`); return; }
    console.log(`❌ ${dataPath}: ${problems.length} real problem(s) found:\n`);
    for (const p of problems) console.log(`  - ${p}`);
    process.exitCode = 1;
    return;
  }

  // A fixture always builds its own business from scratch: with no
  // backend named (STEP_RUNNER_API_URL), one of its own is started on a
  // fresh database and stopped at the end. A backend named owns its
  // database: start it on a fresh one (make reset-db).
  let ownBackend: Awaited<ReturnType<typeof startErlang>> | undefined;
  if (!process.env.STEP_RUNNER_API_URL) {
    const db = join(tmpdir(), `step-runner-${process.pid}.sqlite`);
    const port = await freePort();
    ownBackend = await startErlang(port, db);
    process.env.STEP_RUNNER_API_URL = `http://localhost:${port}`;
    process.on('exit', () => { stopErlang(ownBackend!); rmSync(db, { force: true }); });
  }
  const coreApi = new CoreApiClient();
  if (path === 'api') console.log(`Frontend API: ${coreApi.transport}`);
  const runApiStep = async (step: Step) => runStepViaFrontendApi(step, screens, coreApi);
  // The pages, in the browser or the terminal: the checks go through the
  // core's frontend API, signed in as the page is (a session step is made
  // on both).
  const runStepOnPages = async (pageOf: () => Promise<Page>, step: Step) => {
    const result = await runStepViaUi(await pageOf(), step, screens, screenshotDir, coreApi);
    if (result.ok && screens.get(step.screen_name)?.screen_kind === 'session') {
      const mirrored = await runStepViaFrontendApi({ ...step, verify: '' }, screens, coreApi);
      if (!mirrored.ok) return mirrored;
    }
    return result;
  };

  if (args.includes('--pretty')) {
    console.log(prettyPrintSteps(args.includes('--steps') && !onlyN ? allSteps.slice(0, stepsArg) : allSteps, screens));
    return;
  }

  let browser: Browser | undefined;
  let page: Page | undefined;
  async function ensureUiPage(): Promise<Page> {
    if (!page) {
      browser = await chromium.launch({ headless: !openInspector });
      const context = await browser.newContext({ baseURL: 'http://localhost:5173', acceptDownloads: true });
      page = await context.newPage();
      // A confirmation dialog (Delete a division: "Are you sure?") is
      // accepted, as the person following the test would.
      page.on('dialog', (dialog) => { dialog.accept().catch(() => {}); });
      // Logs measured backend wait time (responseEnd - requestStart) per network call.
      page.on('requestfinished', async (req) => {
        if (!req.url().includes(':3001')) return;
        try {
          const t = req.timing();
          const res = await req.response();
          const waitMs = Math.round(t.responseEnd - t.requestStart);
          console.log(`  [net] ${req.method()} ${req.url().replace('http://localhost:3001', '')} -> ${res?.status()} [${waitMs}ms backend wait]`);
        } catch {
          // Response may already be gone by the time we read it; not fatal.
        }
      });
    }
    return page;
  }
  if (path === 'ui') await ensureUiPage();

  // One terminal front end for the whole run, as `ui` keeps one
  // Playwright page: the built tui/dist/app.mjs in a terminal of its own.
  let textTerminal: TerminalPage | undefined;
  async function ensureTextTerminal(): Promise<TerminalPage> {
    if (!textTerminal) textTerminal = await TerminalPage.open();
    return textTerminal;
  }
  if (path === 'text') await ensureTextTerminal();

  // --verify-via-recording state: docs/pm-debugging.md, "Recording and replaying".
  let recordingStarted = false;
  let recordingUser: { name: string; password: string } | undefined;

  // A run with any failed step exits non-zero, so `make` and CI see it.
  let failedSteps = 0;
  let index = 0;
  while (index < allSteps.length) {
    const batch = allSteps.slice(index, index + (nonInteractive ? allSteps.length : stepsArg));
    console.log(prettyPrintSteps(batch, screens));
    if (!nonInteractive) {
      const answer = await prompt(`\nRun these ${batch.length} step(s)? [Y/n] `);
      if (answer.trim().toLowerCase() === 'n') { console.log('Stopped.'); if (browser) await browser.close(); return; }
    }
    for (const step of batch) {
      // A control row's path `ui-only` runs the step only on the pages
      // (the browser, or the same pages in the terminal UI): a check of
      // data that only the page's gestures created.
      const uiOnly = step.path === 'ui-only';
      const stepPath = uiOnly ? path : step.path || path;
      if (step.comment) console.log(`\n# ${step.comment}`);
      if ((uiOnly || screens.get(step.screen_name)?.screen_kind === 'ui') && stepPath !== 'ui' && stepPath !== 'text') {
        console.log(`⏭  ${step.index}: ${step.screen_name} (on the page only, skipped on the ${stepPath} path)`);
        continue;
      }
      const stepStart = Date.now();
      let result = stepPath === 'ui'
        ? await runStepOnPages(ensureUiPage, step)
        : stepPath === 'text'
          ? await runStepOnPages(async () => (await ensureTextTerminal()) as unknown as Page, step)
          : await runApiStep(step);
      if (step.screen_name === 'Call' || (stepPath === 'api' && screens.get(step.screen_name)?.api_function)) changedThroughApi = true;
      const stepMs = Date.now() - stepStart;
      recordTiming(step.index, step.screen_name, stepPath, stepMs, result.ok, result.ok ? undefined : result.error);
      if (!result.ok && stepPath === 'ui' && page) {
        // What the page looked like when the step failed, for diagnosis.
        const failureDir = join(process.env.STEP_RUNNER_FAILURE_DIR ?? '/tmp/step-runner-failures', step.file ? step.file.replace(/^.*\//, '').replace(/\.csv$/, '') : 'run');
        mkdirSync(failureDir, { recursive: true });
        await page.screenshot({ path: join(failureDir, `${step.index}.png`), fullPage: true }).catch(() => {});
        writeFileSync(join(failureDir, `${step.index}.txt`), `${page.url()}\n\n${await page.locator('body').innerText().catch(() => '')}`);
      }
      if (!result.ok && stepPath === 'text' && textTerminal) {
        // What the terminal showed when the step failed, for diagnosis.
        const failureDir = join(process.env.STEP_RUNNER_FAILURE_DIR ?? '/tmp/step-runner-failures', 'text');
        mkdirSync(failureDir, { recursive: true });
        writeFileSync(join(failureDir, `${step.index}.txt`), `${await textTerminal.path().catch(() => '')}\n\n${await textTerminal.text().catch(() => '')}`);
      }
      const shown = step.screen_name === 'Call' ? `Call ${step.values[0]}` : step.screen_name;
      console.log(result.ok ? `✅ ${step.index}: ${shown} (${stepPath}) [${stepMs}ms]` : `❌ ${step.index}: ${shown} (${stepPath}): ${result.error} [${stepMs}ms]`);
      // --verify-via-recording: the user records from their sign-in on
      // (any session of theirs starts it, so the runner's own does).
      if (verifyViaRecording && result.ok && step.screen_name === 'Login' && !recordingStarted && (stepPath === 'ui' || stepPath === 'text')) {
        rmSync(recordingFile(step.values[0]), { force: true });
        const started = await coreApi.call('startRecording');
        recordingStarted = started.ok;
        recordingUser = { name: step.values[0], password: step.values[1] };
        console.log(started.ok ? `   ↳ recording started for "${step.values[0]}"` : `   ↳ could not start recording: ${started.error}`);
        if (!started.ok) failedSteps += 1;
      }
      if (!result.ok && stepPath === 'ui' && fallbackToApi) {
        const fallbackStart = Date.now();
        const apiResult = await runApiStep(step);
        const fallbackMs = Date.now() - fallbackStart;
        recordTiming(step.index, step.screen_name, 'api-fallback', fallbackMs, apiResult.ok, apiResult.ok ? undefined : apiResult.error);
        console.log(apiResult.ok
          ? `   ↳ ✅ ${step.index}: ${step.screen_name} (api fallback, after ui failure) [${fallbackMs}ms]`
          : `   ↳ ❌ ${step.index}: ${step.screen_name} (api fallback also failed): ${apiResult.error} [${fallbackMs}ms]`);
        result = apiResult;
      }
      if (!result.ok) failedSteps += 1;
      if (!result.ok && !nonInteractive) {
        const cont = await prompt('Step failed. Continue anyway? [y/N] ');
        if (cont.trim().toLowerCase() !== 'y') { if (browser) await browser.close(); return; }
      }
      if (stepPath === 'ui' && !nonInteractive) await new Promise((r) => setTimeout(r, delayMs));
    }
    index += batch.length;
  }
  if (verifyViaRecording && recordingStarted && recordingUser) {
    const stopped = await coreApi.call('stopRecording');
    if (!stopped.ok) console.log(`Could not stop recording: ${stopped.error}`);
    const recordingPath = recordingFile(recordingUser.name);
    console.log(`\n=== Recording verification: ${recordingPath} replayed on a new database ===`);
    const problems = await replayAndCompare(recordingPath, recordingUser, coreApi, screens);
    for (const p of problems) console.log(`  ❌ ${p}`);
    console.log(problems.length === 0
      ? 'Recording verification: replayed, every business has the same accounts and balances.'
      : `Recording verification: ${problems.length} difference(s).`);
    failedSteps += problems.length;
  }
  if (browser) await browser.close();
  if (textTerminal) await textTerminal.close();
  if (timingFile) {
    const rows = readFileSync(timingFile, 'utf-8').trim().split('\n').slice(1)
      .map((line) => {
        const m = line.match(/^(\d+),"((?:[^"]|"")*)",([a-z-]+),(\d+),(true|false),"((?:[^"]|"")*)"$/);
        if (!m) return null;
        return { index: Number(m[1]), screen_name: m[2].replace(/""/g, '"'), path: m[3], ms: Number(m[4]), ok: m[5] === 'true' };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => b.ms - a.ms);
    const slowest = rows.slice(0, 10);
    if (slowest.length > 0) {
      console.log(`\nSlowest step(s) (full detail in ${timingFile}):`);
      for (const r of slowest) console.log(`  ${r.ms}ms  #${r.index} ${r.screen_name} (${r.path})${r.ok ? '' : ' [FAILED]'}`);
    }
    console.log(`Per-step timing written to ${timingFile} (${rows.length} row(s)).`);
  }
  console.log(`\nDone - ${allSteps.length} step(s) processed${failedSteps > 0 ? `, ${failedSteps} FAILED` : ''}.`);
  if (failedSteps > 0) process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
