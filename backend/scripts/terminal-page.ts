// The terminal front end (tui/) driven the way a browser page is: the
// part of Playwright's Page and Locator that runStepViaUi and the UI
// actions use (step-runner.ts), over the terminal. Every key and mouse
// click goes to the terminal as a person's would (@microsoft/tui-test);
// what is on the page is read, and elements are found, through
// svelterm's debug protocol, which the TUI serves when started with
// SVELTERM_DEBUG_PORT, as a test drives a browser through its debugging
// protocol. See docs/pm-testing-e2e.md, "`--path text`".
import { TuiTest } from '@microsoft/tui-test';
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync, copyFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const TUI_DIR = path.join(import.meta.dirname, '../../tui');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** What the debug protocol reports of an element (svelterm's DOM.describe). */
interface ElementInfo {
  nodeId: number;
  tag: string;
  type: string | null;
  text: string;
  value: string;
  checked: boolean;
  disabled: boolean;
  focused: boolean;
  visible: boolean;
  box: { x: number; y: number; width: number; height: number } | null;
  options?: { label: string; value: string; selected: boolean }[];
}

/** One request at a time over svelterm's debug socket. */
class DebugClient {
  #next = 1;
  #waiting = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  constructor(private socket: WebSocket) {
    socket.addEventListener('message', (e) => {
      const msg = JSON.parse(String(e.data));
      const w = msg.id !== undefined ? this.#waiting.get(msg.id) : undefined;
      if (!w) return;
      this.#waiting.delete(msg.id);
      if (msg.error) w.reject(new Error(msg.error.message));
      else w.resolve(msg.result);
    });
  }
  static async connect(port: number): Promise<DebugClient> {
    const socket = new WebSocket(`ws://127.0.0.1:${port}`);
    await new Promise<void>((resolve, reject) => {
      socket.addEventListener('open', () => resolve(), { once: true });
      socket.addEventListener('error', () => reject(new Error(`no debug protocol on port ${port}`)), { once: true });
    });
    return new DebugClient(socket);
  }
  call<T>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const id = this.#next++;
    this.socket.send(JSON.stringify({ id, method, params }));
    // A page that stops (a dialog nobody answers) answers nothing: a minute, then an error.
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#waiting.delete(id);
        reject(new Error(`The terminal UI did not answer ${method} within a minute`));
      }, 60_000);
      this.#waiting.set(id, {
        resolve: (v) => { clearTimeout(timer); (resolve as (v: unknown) => void)(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
    });
  }
  close(): void {
    this.socket.close();
  }
}

/** A Playwright key name (ArrowDown, Control+a, ' ') as tui-test names it (Down, Ctrl+a, Space). */
const TUI_TEST_KEYS: Record<string, string> = {
  ArrowDown: 'Down', ArrowUp: 'Up', ArrowLeft: 'Left', ArrowRight: 'Right',
  Control: 'Ctrl', ' ': 'Space', Esc: 'Escape',
};
function terminalKey(key: string): string {
  if (key === ' ' || key === '+') return key === ' ' ? 'Space' : key;
  return key.split('+').map((part) => TUI_TEST_KEYS[part] ?? part).join('+');
}

/** A text filter: substring (case and spacing ignored, as Playwright's hasText) or a regular expression. */
type HasText = string | RegExp;
const textMatches = (text: string, want: HasText) =>
  typeof want === 'string' ? text.replace(/\s+/g, ' ').toLowerCase().includes(want.replace(/\s+/g, ' ').toLowerCase()) : want.test(text.trim());

export class TerminalLocator {
  constructor(
    private page: TerminalPage,
    private selector: string,
    private parent: TerminalLocator | null = null,
    private filters: HasText[] = [],
    private index: number | 'last' | null = null,
  ) {}

  /** The elements this locator names now, in document order. */
  async resolve(): Promise<ElementInfo[]> {
    const scopes = this.parent ? await this.parent.resolve() : [null];
    const found: ElementInfo[] = [];
    for (const scope of scopes) {
      const { nodes } = await this.page.debug.call<{ nodes: ElementInfo[] }>('DOM.locate', { selector: this.selector, within: scope?.nodeId ?? null });
      for (const n of nodes) if (!found.some((f) => f.nodeId === n.nodeId)) found.push(n);
    }
    let out = found.filter((n) => this.filters.every((f) => textMatches(n.text, f)));
    if (this.index === 'last') out = out.slice(-1);
    else if (this.index !== null) out = out[this.index] ? [out[this.index]] : [];
    return out;
  }

  /** The element, once there is one (as Playwright waits for it), else an error after `timeout`. */
  async element(timeout = 10_000): Promise<ElementInfo> {
    const end = Date.now() + timeout;
    for (;;) {
      const [first] = await this.resolve();
      if (first) return first;
      if (Date.now() > end) throw new Error(`No element for ${this.describe()} on ${await this.page.path()}`);
      await sleep(200);
    }
  }

  describe(): string {
    return `${this.parent ? this.parent.describe() + ' >> ' : ''}${this.selector}${this.filters.map((f) => ` [has text ${f}]`).join('')}${this.index !== null ? ` [${this.index}]` : ''}`;
  }

  first(): TerminalLocator {
    return new TerminalLocator(this.page, this.selector, this.parent, this.filters, 0);
  }
  last(): TerminalLocator {
    return new TerminalLocator(this.page, this.selector, this.parent, this.filters, 'last');
  }
  nth(i: number): TerminalLocator {
    return new TerminalLocator(this.page, this.selector, this.parent, this.filters, i);
  }
  locator(selector: string, options: { hasText?: HasText } = {}): TerminalLocator {
    return new TerminalLocator(this.page, selector, this, options.hasText !== undefined ? [options.hasText] : []);
  }
  filter(options: { hasText?: HasText }): TerminalLocator {
    return new TerminalLocator(this.page, this.selector, this.parent, [...this.filters, ...(options.hasText !== undefined ? [options.hasText] : [])], this.index);
  }

  async count(): Promise<number> {
    return (await this.resolve()).length;
  }
  async allTextContents(): Promise<string[]> {
    return (await this.resolve()).map((n) => n.text);
  }
  async allInnerTexts(): Promise<string[]> {
    return this.allTextContents();
  }
  async textContent(): Promise<string> {
    return (await this.element()).text;
  }
  async inputValue(): Promise<string> {
    return (await this.element()).value;
  }
  async isEnabled(): Promise<boolean> {
    return !(await this.element()).disabled;
  }
  async isVisible(options: { timeout?: number } = {}): Promise<boolean> {
    const end = Date.now() + (options.timeout ?? 0);
    for (;;) {
      const [first] = await this.resolve();
      if (first?.visible) return true;
      if (Date.now() >= end) return false;
      await sleep(200);
    }
  }

  /** A mouse click in the middle of the element, as a person clicks it. */
  async click(): Promise<void> {
    // An element drawn again between being found and being clicked (the
    // page redrew it) is found again, as Playwright retries a click.
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.clickOnce();
      } catch (e) {
        if (attempt >= 3 || !/No node with id/.test(String(e))) throw e;
        await this.page.settle();
      }
    }
  }

  private async clickOnce(): Promise<void> {
    const el = await this.element();
    if (!el.box) throw new Error(`${this.describe()} is not on the screen`);
    await this.page.scrollIntoView(el);
    const now = (await this.page.debug.call<ElementInfo>('DOM.describe', { nodeId: el.nodeId })).box!;
    // The middle of the part of it on the screen (a box taller than the
    // terminal is clicked in the part shown, as a browser clicks the
    // middle of what it scrolled into view)
    const { rows, cols } = (await this.page.terminal.getSize()) as unknown as { rows: number; cols: number };
    const top = Math.max(0, now.y), bottom = Math.min(rows, now.y + now.height);
    const left = Math.max(0, now.x), right = Math.min(cols, now.x + now.width);
    if (bottom <= top || right <= left) throw new Error(`${this.describe()} is not on the screen`);
    let [x, y] = [left + Math.floor((right - left) / 2), top + Math.floor((bottom - top) / 2)];
    // A click on a container (a toolbar, a chart) is for the container,
    // as in a browser where its middle is usually its own space: when a
    // control of its own is drawn at its middle here, the click goes to
    // the nearest cell of the container that is not on a control.
    if (!['button', 'a', 'input', 'select', 'textarea', 'summary', 'label', 'option'].includes(el.tag)) {
      const at = (cx: number, cy: number) => this.page.debug.call<{ nodeId: number | null; interactive: boolean }>('DOM.nodeAt', { x: cx, y: cy });
      if ((await at(x, y)).interactive) {
        const cells: [number, number][] = [];
        for (let cy = top; cy < bottom; cy++) for (let cx = left; cx < right; cx++) cells.push([cx, cy]);
        cells.sort((a, b) => Math.abs(a[0] - x) + Math.abs(a[1] - y) * 4 - (Math.abs(b[0] - x) + Math.abs(b[1] - y) * 4));
        for (const [cx, cy] of cells.slice(0, 400)) {
          const hit = await at(cx, cy);
          if (hit.nodeId !== null && !hit.interactive) {
            [x, y] = [cx, cy];
            break;
          }
        }
      }
    }
    await this.page.terminal.mouse.click(x, y);
    await this.page.afterInput();
  }

  /** The keyboard focus on the element (a click in a field puts it there). */
  async focus(): Promise<void> {
    const el = await this.element();
    await this.page.debug.call('DOM.focus', { nodeId: el.nodeId });
    await this.page.settle();
  }

  /** The field's text replaced by the value in one go, as Playwright's
   * fill sets it with one input event: its text selected (Home, then
   * Shift+End) and the value pasted over it (a terminal's bracketed
   * paste), or the selection deleted when the value is empty. A field
   * that rewrites itself as it changes (a price shown as 0.00) is then
   * given the whole value, not a character at a time. */
  async fill(value: string): Promise<void> {
    const el = await this.element();
    await this.focus();
    if (el.value.length > 0) {
      await this.page.terminal.keyboard.press('Home');
      await this.page.terminal.keyboard.press('Shift+End');
      if (value === '') await this.page.terminal.keyboard.press('Backspace');
    }
    if (value !== '') await this.page.terminal.write(`\x1b[200~${value}\x1b[201~`);
    // until the terminal has taken it
    const end = Date.now() + 5_000;
    while (Date.now() < end) {
      const now = await this.page.debug.call<ElementInfo>('DOM.describe', { nodeId: el.nodeId }).catch(() => null);
      if (!now || now.value === value || !now.focused) break;
      await sleep(50);
    }
    await this.page.settle();
  }

  async press(key: string): Promise<void> {
    await this.focus();
    await this.page.keyboard.press(key);
  }

  /** An option chosen the way the terminal chooses one: ↓ through a focused select until it is selected. */
  async selectOption(want: { label?: string; value?: string } | string): Promise<void> {
    const target = typeof want === 'string' ? { value: want } : want;
    let el = await this.element();
    const end = Date.now() + 10_000;
    let options = el.options ?? [];
    const matches = (o: { label: string; value: string }) => (target.label !== undefined ? o.label.trim() === target.label : o.value === target.value);
    while (!options.some(matches)) {
      if (Date.now() > end) throw new Error(`${this.describe()} has no option ${JSON.stringify(target)} (it has ${options.map((o) => o.label).join(', ')})`);
      await sleep(200);
      options = (await this.element()).options ?? [];
    }
    // the element found once kept focused: a key that changes the
    // choice can draw another row, which a selector such as
    // `tr:last-child` would then find instead
    const refocus = async () => {
      await this.page.debug.call('DOM.focus', { nodeId: el.nodeId }).catch(async () => {
        el = await this.element();
        await this.page.debug.call('DOM.focus', { nodeId: el.nodeId });
      });
      await this.page.settle();
    };
    await refocus();
    // The element found once, as Playwright resolves a locator once per
    // action (a grid's `tr:last-child` is another row once a line is added).
    // the first option that matches, the one Playwright's selectOption chooses
    // (found again if the page drew the select anew)
    const chosen = async () => {
      const current = await this.page.debug.call<ElementInfo>('DOM.describe', { nodeId: el.nodeId }).catch(async () => {
        el = await this.element();
        await refocus();
        return el;
      });
      const now = current.options ?? [];
      const selected = Math.max(0, now.findIndex((o) => o.selected));
      return now.length > 0 && selected === now.findIndex(matches);
    };
    // As a person chooses in a long list: the option's text typed (a
    // select chooses the option starting with what is typed), then ↓ on
    // to it when another starts the same way
    if (!(await chosen())) {
      // from the top (Home), the text typed finds the first option it starts
      await this.page.terminal.keyboard.press('Home');
      const label = options.find(matches)!.label.trim();
      if (label !== '') {
        // only what a keyboard types: up to a character such as an em dash
        const cut = [...label].findIndex((c) => c > '~');
        const typed = cut === -1 ? label : [...label].slice(0, cut).join('');
        // in one write, as a person types quickly: the select's search keeps
        // what was typed together however long a large page takes to draw
        await this.page.terminal.write(typed);
        // the terminal takes the keys one at a time: until it has chosen, or a few seconds
        const end = Date.now() + 3_000;
        while (Date.now() < end && !(await chosen())) await sleep(100);
        await this.page.settle();
      }
    }
    // what was typed landed elsewhere (the terminal took the keys too
    // slowly for one search, say): ↑ or ↓ a key at a time, each waited
    // for (a choice redraws the page, and keys sent faster can be lost)
    const where = async () => {
      const now = ((await this.page.debug.call<ElementInfo>('DOM.describe', { nodeId: el.nodeId }).catch(() => el)).options ?? []);
      return { at: Math.max(0, now.findIndex((o) => o.selected)), want: now.findIndex(matches) };
    };
    // Two options of the same value (two accounts both called Miscellaneous)
    // are both selected again whenever the page draws its bound value, so
    // ↓ through them goes back to the first: on coming round again, from
    // the other end instead (End, then ↑; or Home, then ↓).
    if (!(await chosen())) await refocus();
    let way: 'Down' | 'Up' | undefined;
    let turned = false;
    const seen = new Set<number>();
    for (let presses = 0; presses <= 2 * options.length + 4 && !(await chosen()); presses++) {
      const { at, want } = await where();
      if (want < 0) break;
      if (seen.has(at) && !turned) {
        turned = true;
        way = way === 'Down' ? 'Up' : 'Down';
        await this.page.terminal.keyboard.press(way === 'Up' ? 'End' : 'Home');
        await this.page.settle();
        continue;
      }
      seen.add(at);
      if (!turned) way = want > at ? 'Down' : 'Up';
      await this.page.terminal.keyboard.press(way!);
      const until = Date.now() + 2_000;
      while (Date.now() < until && (await where()).at === at) await sleep(20);
    }
    if (!(await chosen())) throw new Error(`${this.describe()}: never chose ${JSON.stringify(target)}`);
    await this.page.settle();
  }

  async check(): Promise<void> {
    if (!(await this.element()).checked) await this.toggle();
  }
  async uncheck(): Promise<void> {
    if ((await this.element()).checked) await this.toggle();
  }
  private async toggle(): Promise<void> {
    await this.focus();
    await this.page.terminal.keyboard.press('Space');
    await this.page.settle();
  }

  /** The one browser-side question the steps ask of an element: is it the focused one. */
  async evaluate(fn: (el: unknown) => unknown): Promise<unknown> {
    if (/activeElement/.test(String(fn))) return (await this.element()).focused;
    throw new Error(`The terminal cannot evaluate ${String(fn)}`);
  }

  async setInputFiles(): Promise<void> {
    throw new Error('The terminal has no file picker');
  }
}

/** The terminal the tests and the manual's pictures use: 264 columns by
 * 72 lines, the size the program asks its terminal to be by default
 * (--size). It lays its pages out to whatever size its terminal has, and
 * again when that changes. */
export const TERMINAL_SIZE = { cols: 264, rows: 72 };

export class TerminalPage {
  #downloads: string[] = [];
  private constructor(
    readonly terminal: TuiTest,
    readonly debug: DebugClient,
  ) {
    this.#downloads = readdirSync(TUI_DIR);
  }

  /** The terminal front end started (built tui/dist/app.mjs) with its debug protocol on, in a terminal of its own, by default 264 columns by 72 lines (TERMINAL_SIZE), with 4 GB of heap as `npm start` gives it. */
  static async open(cols = TERMINAL_SIZE.cols, rows = TERMINAL_SIZE.rows): Promise<TerminalPage> {
    if (!existsSync(path.join(TUI_DIR, 'dist/app.mjs'))) throw new Error('tui/dist/app.mjs is not built (make text-frontend builds it)');
    const portFile = path.join(mkdtempSync(path.join(tmpdir(), 'tui-debug-')), 'port');
    const terminal = TuiTest.ephemeral('terminal-page');
    await terminal.run('env', [`SVELTERM_DEBUG_PORT=0`, `SVELTERM_DEBUG_PORT_FILE=${portFile}`, 'COLORTERM=truecolor', 'node', '--max-old-space-size=4096', 'dist/app.mjs'], {
      cwd: TUI_DIR,
      cols,
      rows,
      timeouts: { text: 10_000 } as never,
    });
    const end = Date.now() + 20_000;
    while (!existsSync(portFile) || readFileSync(portFile, 'utf8') === '') {
      if (Date.now() > end) throw new Error('The terminal front end did not start its debug protocol');
      await sleep(100);
    }
    const page = new TerminalPage(terminal, await DebugClient.connect(Number(readFileSync(portFile, 'utf8'))));
    page.answerDialogs();
    await page.settle();
    return page;
  }

  /** After a click or key: the screen settled. */
  async afterInput(): Promise<void> {
    await sleep(100);
    await this.settle();
  }

  /** Every dialog the page opens (confirm, alert) answered OK as soon as
   * it shows, as the ui path accepts every dialog. A dialog stops the
   * page, debug protocol and all, so it is watched for on the terminal's
   * own screen. */
  #answering = false;
  #watcher: ReturnType<typeof setInterval> | null = null;
  private answerDialogs(): void {
    this.#watcher = setInterval(async () => {
      if (this.#answering) return;
      this.#answering = true;
      try {
        if ((await this.terminal.text()).includes(' localhost says ')) await this.terminal.keyboard.press('Enter');
      } catch {
        /* the terminal closing */
      } finally {
        this.#answering = false;
      }
    }, 250);
  }

  async path(): Promise<string> {
    return (await this.debug.call<{ url: string }>('Page.url')).url;
  }

  /** The URL as a browser page reports it, for the steps' checks of where the page is. */
  url(): string {
    return this.#lastPath;
  }
  #lastPath = '/';

  async goto(route: string, _options?: unknown): Promise<{ status: () => number }> {
    await this.debug.call('Page.navigate', { url: route });
    this.#lastPath = route;
    await this.settle();
    return { status: () => 200 };
  }

  /** Until the screen stops changing (svelterm's Screen.settle), at most `timeout`. */
  async settle(timeout = 2_000): Promise<void> {
    await Promise.race([this.debug.call('Screen.settle', {}).catch(() => sleep(300)), sleep(timeout)]);
    this.#lastPath = await this.path().catch(() => this.#lastPath);
  }

  async waitForLoadState(_state?: string, options: { timeout?: number } = {}): Promise<void> {
    await this.settle(options.timeout ?? 2_000);
    await sleep(500);
    await this.settle(options.timeout ?? 2_000);
  }

  async waitForTimeout(ms: number): Promise<void> {
    await sleep(ms);
    this.#lastPath = await this.path().catch(() => this.#lastPath);
  }

  readonly keyboard = {
    press: async (key: string) => {
      await this.terminal.keyboard.press(terminalKey(key));
      await this.afterInput();
    },
  };

  locator(selector: string, options: { hasText?: HasText } = {}): TerminalLocator {
    return new TerminalLocator(this, selector, null, options.hasText !== undefined ? [options.hasText] : []);
  }

  /** An element brought onto the screen, as a browser scrolls to what is clicked: its scroll container scrolled (element.scrollIntoView). */
  async scrollIntoView(el: ElementInfo): Promise<void> {
    // Every box that scrolls, out to the page, is scrolled only as far as
    // it needs to be to show it: one on the screen but outside the part of
    // a scrolling box shown (a chart's canvas) is scrolled to as well.
    await this.debug.call('DOM.scrollIntoView', { nodeId: el.nodeId });
    await this.settle();
  }

  /** The screen as text, in STEP_RUNNER_TEXT_SCREENS (when set) under the screenshot's name with .txt. */
  async screenshot(options: { path?: string } = {}): Promise<void> {
    const dir = process.env.STEP_RUNNER_TEXT_SCREENS;
    if (dir && options.path) writeFileSync(path.join(dir, path.basename(options.path).replace(/\.png$/, '.txt')), await this.terminal.text());
  }

  /** The page's text, as a browser's body.innerText (for a failed step's record). */
  async text(): Promise<string> {
    return this.terminal.text();
  }

  /** The one browser-side question the steps ask of the page: the saved login's token. */
  async evaluate(fn: () => unknown): Promise<unknown> {
    if (/sessionStorage\.getItem\('sql-ledger-ts-auth'\)/.test(String(fn))) return (await this.debug.call<{ value: string | null }>('Page.sessionItem', { key: 'sql-ledger-ts-auth' })).value;
    throw new Error(`The terminal cannot evaluate ${String(fn)}`);
  }

  on(): void {}
  off(): void {}

  /** A download: the file the terminal front end saves in its folder (tui/) when a download link is clicked. */
  async waitForEvent(event: 'download'): Promise<{ saveAs: (to: string) => Promise<void>; suggestedFilename: () => string }> {
    if (event !== 'download') throw new Error(`The terminal has no ${event} event`);
    const before = new Set(this.#downloads);
    const end = Date.now() + 15_000;
    for (;;) {
      const now = readdirSync(TUI_DIR).filter((f) => !before.has(f) && statSync(path.join(TUI_DIR, f)).isFile());
      if (now.length > 0) {
        this.#downloads = readdirSync(TUI_DIR);
        const file = now[0];
        await sleep(300);
        // moved out of tui/, as a browser's download is the test's to keep
        return {
          saveAs: async (to: string) => {
            copyFileSync(path.join(TUI_DIR, file), to);
            unlinkSync(path.join(TUI_DIR, file));
          },
          suggestedFilename: () => file,
        };
      }
      if (Date.now() > end) throw new Error('No download came');
      await sleep(200);
    }
  }

  async close(): Promise<void> {
    if (this.#watcher) clearInterval(this.#watcher);
    this.debug.close();
    await this.terminal.kill().catch(() => {});
  }
}
