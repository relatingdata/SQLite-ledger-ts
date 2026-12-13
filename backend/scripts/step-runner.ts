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

const __dirname = dirname(fileURLToPath(import.meta.url));

export interface ScreenField {
  position: number;
  field_name: string;
  field_selector: string;
  field_type: string;
}

export interface Screen {
  screen_name: string;
  screen_kind: string; // 'session' | 'data' (default) | 'api' (no browser form: runs through the API on every path) | 'ui' (a browser gesture or check)
  ui_path: string;
  open_selector: string;
  api_function: string;
  submit_selector: string;
  fields: ScreenField[];
}

export interface Step {
  index: number; // 1-indexed, real step number (excluding blank lines)
  file_line: number; // the line number in the data file the step came from
  file?: string; // the data file the step came from (an included file, or the test itself)
  screen_name: string;
  values: string[]; // positional, values[0] is position 1
  path: string; // 'api' | 'ui' | '' (falls back to the CLI's own --path)
  verify: string;
  screenshot: string;
  skip: boolean; // true if this real step's own control row marks it to be skipped
  comment: string; // free-text explanation of this step, from a '#' line preceding it in the data file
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

/** Loads the screen registry, hierarchy each screen's fields by position. */
export function loadScreens(path: string): Map<string, Screen> {
  const lines = readCsvLines(path).map((l) => l.line);
  const headers = parseCsvLine(lines[0]);
  const screens = new Map<string, Screen>();
  for (const line of lines.slice(1)) {
    const values = parseCsvLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { row[h] = values[i] ?? ''; });
    let screen = screens.get(row.screen_name);
    if (!screen) {
      screen = { screen_name: row.screen_name, screen_kind: row.screen_kind || 'data', ui_path: row.ui_path, open_selector: row.open_selector, api_function: row.api_function, submit_selector: row.submit_selector, fields: [] };
      screens.set(row.screen_name, screen);
    }
    if (row.field_name) screen.fields.push({ position: Number(row.position), field_name: row.field_name, field_selector: row.field_selector, field_type: row.field_type });
  }
  for (const screen of screens.values()) screen.fields.sort((a, b) => a.position - b.position);
  return screens;
}

/** Loads a positional data file (docs/pm-testing-e2e.md) plus its
 * optional sibling .control.csv (path/verify/screenshot/skip), row for
 * row, and expands its directives:
 *
 * - `"Include","common/x.csv"` inserts every step of that file (and its
 *   own control file), resolved relative to the including file. A file
 *   cannot include itself, directly or through another.
 * - `"Set","name","value"` sets a variable for the rows after it,
 *   included files too; `"Default","name","value"` sets it only when it
 *   is not set yet, so a common file can name its own default.
 * - `${name}` in any value, and in a control row, is replaced by the
 *   variable; an unset variable is an error.
 *
 * A directive's own control row is ignored. Steps are numbered 1..n in
 * the order they run. Shared steps live in shared-fixtures/common/. */
export function loadSteps(dataPath: string, vars: Record<string, string> = {}, including: string[] = []): Step[] {
  if (including.includes(dataPath)) throw new Error(`${dataPath} includes itself (through ${including.join(' -> ')}).`);
  const lines = splitDataAndComments(readCsvLines(dataPath));
  const controlPath = dataPath.replace(/\.csv$/, '.control.csv');
  const controlLines = existsSync(controlPath) ? readCsvLines(controlPath).map((l) => l.line) : [];
  const controlRows = controlLines.length > 0 ? controlLines.slice(1).map(parseCsvLine) : [];
  const substitute = (value: string, fileLine: number) =>
    value.replace(/\$\{(\w+)\}/g, (_m, name: string) => {
      // ${today}: the date the run is made (YYYY-MM-DD), unless a file sets it
      if (name === 'today' && !(name in vars)) return new Date().toISOString().slice(0, 10);
      if (!(name in vars)) throw new Error(`${dataPath}:${fileLine}: \${${name}} is not set.`);
      return vars[name];
    });

  const out: Step[] = [];
  lines.forEach((entry, i) => {
    const [screen_name, ...rawValues] = parseCsvLine(entry.line);
    const values = rawValues.map((v) => substitute(v, entry.fileLine));
    if (screen_name === 'Include') {
      out.push(...loadSteps(join(dirname(dataPath), values[0]), vars, [...including, dataPath]));
      return;
    }
    if (screen_name === 'Set') { vars[values[0]] = values[1] ?? ''; return; }
    if (screen_name === 'Default') { if (!(values[0] in vars)) vars[values[0]] = values[1] ?? ''; return; }
    const control = (controlRows[i] ?? []).map((v) => substitute(v, entry.fileLine));
    out.push({ index: 0, file_line: entry.fileLine, file: dataPath, screen_name, values, path: control[0] ?? '', verify: control[1] ?? '', screenshot: control[2] ?? '', skip: (control[3] ?? '').toLowerCase() === 'true', comment: entry.comment });
  });
  if (including.length === 0) out.forEach((step, i) => { step.index = i + 1; });
  return out;
}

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

// Reads the logged-in session's bearer token from sessionStorage ('sql-ledger-ts-auth',
// frontend/src/lib/state.svelte.ts) — a raw page.request call is not cookie-authenticated.
async function authHeader(page: Page): Promise<Record<string, string>> {
  const raw = await page.evaluate(() => sessionStorage.getItem('sql-ledger-ts-auth'));
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as { token?: string };
    return parsed.token ? { Authorization: `Bearer ${parsed.token}` } : {};
  } catch {
    return {};
  }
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

/** The browser-only screens (screen_kind `ui` in screens.csv): a gesture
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
        error: `screens.csv has no real UI wiring (ui_path/open_selector/submit_selector/field_selector) for screen "${step.screen_name}" - only api_function is set, so there is no browser interaction to perform. This screen's UI path has never actually been implemented/tested.`,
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
    console.error('Usage: step-runner <data.csv> [--screens screens.csv] [--lint] [--pretty] [--path api|ui|text] [--steps N] [--only N] [--skip N] [--until N] [--non-interactive] [--delay MS] [--ui] [--screenshot-dir DIR] [--verify NAME] [--screenshot NAME] [--fallback-to-api] [--verify-via-recording] [--timing-file FILE] [--list-screenshots]');
    process.exit(1);
  }
  // The one screen registry: beside the data file, else shared-fixtures/screens.csv.
  const besideData = dataPath.replace(/[^/]+$/, 'screens.csv');
  const screensPath = args.includes('--screens') ? args[args.indexOf('--screens') + 1] : existsSync(besideData) ? besideData : join(__dirname, '../../shared-fixtures/screens.csv');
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
  let allSteps = loadSteps(dataPath);
  if (skipN > 0) allSteps = allSteps.filter((s) => s.index > skipN);
  if (untilN !== undefined) allSteps = allSteps.filter((s) => s.index <= untilN);
  allSteps = allSteps.filter((s) => !s.skip);
  if (onlyN) allSteps = allSteps.filter((s) => s.index === onlyN);
  if (onlyN && (inlineVerify || inlineScreenshot)) {
    allSteps = allSteps.map((s) => ({ ...s, verify: inlineVerify ?? s.verify, screenshot: inlineScreenshot ?? s.screenshot }));
  }

  // Every picture the data files' screenshot columns take (every .csv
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

  // --verify-via-recording state — see docs/pm-testing-e2e.md "The Admin recording feature".
  let recordingStarted = false;
  let recordingUsername: string | undefined;
  const recordedExpectations: { screen_name: string; values: string[] }[] = [];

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
      if (stepPath === 'api' && screens.get(step.screen_name)?.api_function) changedThroughApi = true;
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
      const uiSucceededDirectly = stepPath === 'ui' && result.ok;
      console.log(result.ok ? `✅ ${step.index}: ${step.screen_name} (${stepPath}) [${stepMs}ms]` : `❌ ${step.index}: ${step.screen_name} (${stepPath}): ${result.error} [${stepMs}ms]`);
      if (verifyViaRecording && uiSucceededDirectly) {
        if (step.screen_name === 'Login' && !recordingStarted) {
          try {
            const startResp = await (await ensureUiPage()).request.post('http://localhost:3001/api/call', {
              headers: await authHeader(await ensureUiPage()),
              data: 'startRecording',
            });
            if (!startResp.ok()) throw new Error(`startRecording returned ${startResp.status()}`);
            recordingStarted = true;
            recordingUsername = step.values[0];
            console.log(`   ↳ recording started for "${recordingUsername}"`);
          } catch (err) {
            console.log(`   ↳ could not start recording: ${err instanceof Error ? err.message : String(err)}`);
          }
        } else if (recordingStarted && (screens.get(step.screen_name)?.screen_kind ?? 'data') === 'data') {
          recordedExpectations.push({ screen_name: step.screen_name, values: step.values });
        }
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
  if (verifyViaRecording && recordingStarted && page) {
    try {
      const stopResp = await page.request.post('http://localhost:3001/api/call', { headers: await authHeader(page), data: 'stopRecording' });
      if (!stopResp.ok()) console.log(`Could not stop recording: stopRecording returned ${stopResp.status()}`);
    } catch (err) {
      console.log(`Could not stop recording: ${err instanceof Error ? err.message : String(err)}`);
    }
    // Recording file lives at the project root (backend/src/recording.ts); read back via loadSteps.
    const recordingPath = join(__dirname, '../../', `${recordingUsername}.recording`);
    if (existsSync(recordingPath)) {
      const actualRows = loadSteps(recordingPath);
      console.log(`\n=== Recording verification (${recordedExpectations.length} expected real UI action(s), ${actualRows.length} real recorded row(s)) ===`);
      const max = Math.max(recordedExpectations.length, actualRows.length);
      let mismatches = 0;
      for (let i = 0; i < max; i++) {
        const expected = recordedExpectations[i];
        const actual = actualRows[i];
        if (!expected) { console.log(`  [${i}] ❌ unexpected extra recorded row: ${actual.screen_name} ${JSON.stringify(actual.values)}`); mismatches++; continue; }
        if (!actual) { console.log(`  [${i}] ❌ missing recorded row for expected ${expected.screen_name} ${JSON.stringify(expected.values)}`); mismatches++; continue; }
        if (actual.screen_name !== expected.screen_name) { console.log(`  [${i}] ❌ screen mismatch: expected ${expected.screen_name}, recorded ${actual.screen_name}`); mismatches++; continue; }
        const valueProblems: string[] = [];
        for (let j = 0; j < expected.values.length; j++) {
          const exp = expected.values[j] ?? '';
          const act = actual.values[j] ?? '';
          if (exp !== act) {
            valueProblems.push(act === ''
              ? `position ${j + 1}: expected "${exp}", recorded blank (either a known, honest gap in REAL_FIELD_SOURCE_OVERRIDES, or a real, confirmed bug - check backend/src/recording.ts directly)`
              : `position ${j + 1}: expected "${exp}", recorded "${act}"`);
          }
        }
        if (valueProblems.length > 0) { console.log(`  [${i}] ⚠️  ${expected.screen_name}: ${valueProblems.join('; ')}`); mismatches++; }
        else console.log(`  [${i}] ✅ ${expected.screen_name}: recorded exactly as expected`);
      }
      console.log(mismatches === 0
        ? `Recording verification: all ${recordedExpectations.length} real UI action(s) independently confirmed by the real backend.`
        : `Recording verification: ${mismatches} of ${max} real UI action(s) did NOT match what the backend actually recorded.`);
    } else {
      console.log(`Recording verification requested but no recording file was found at ${recordingPath}.`);
    }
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
