// The terminal front end: the web front end's own Svelte, rendered by
// svelterm in this terminal (docs/tui-design.md).
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

// The browser's storage, in the terminal: localStorage kept in a file
// (the chosen business, the display language), sessionStorage (the
// login) for as long as the program runs, as a browser tab's is.
const dir = path.join(homedir(), '.sql-ledger-ts-tui');
mkdirSync(dir, { recursive: true });
function storage(file: string | null): Storage {
  let data: Record<string, string> = {};
  if (file) {
    try {
      data = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      /* nothing kept yet */
    }
  }
  const save = () => {
    if (file) writeFileSync(file, JSON.stringify(data));
  };
  return {
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = String(v);
      save();
    },
    removeItem: (k: string) => {
      delete data[k];
      save();
    },
    clear: () => {
      data = {};
      save();
    },
    key: (i: number) => Object.keys(data)[i] ?? null,
    get length() {
      return Object.keys(data).length;
    },
  };
}
const g = globalThis as Record<string, unknown>;
g.localStorage = storage(path.join(dir, 'local-storage.json'));
g.sessionStorage = storage(null);

// --size COLSxROWS (default 264x72): the size the terminal is asked to
// be, with xterm's "resize the window" escape (CSI 8 ; rows ; cols t),
// and asked back to its own size on the way out. A terminal that can is
// resized; one of a fixed size ignores it. Either way each page is laid
// out to the size the terminal really has, and again whenever that
// changes (docs/tui-design.md, "The terminal's size").
const DEFAULT_SIZE = '264x72';
function sizeArgument(argv: string[]): { cols: number; rows: number } {
  const at = argv.findIndex((a) => a === '--size' || a.startsWith('--size='));
  const value = at < 0 ? DEFAULT_SIZE : argv[at].startsWith('--size=') ? argv[at].slice(7) : argv[at + 1];
  const m = /^(\d+)x(\d+)$/.exec(value ?? '');
  if (!m) {
    process.stderr.write(`--size wants COLUMNSxLINES, as ${DEFAULT_SIZE}; it was given "${value ?? ''}".\n`);
    process.exit(2);
  }
  return { cols: Number(m[1]), rows: Number(m[2]) };
}
const wanted = sizeArgument(process.argv.slice(2));
if (process.stdout.isTTY) {
  const own = { cols: process.stdout.columns, rows: process.stdout.rows };
  if (own.cols !== wanted.cols || own.rows !== wanted.rows) {
    process.stdout.write(`\x1b[8;${wanted.rows};${wanted.cols}t`);
    process.on('exit', () => process.stdout.write(`\x1b[8;${own.rows};${own.cols}t`));
  }
}

const { run } = await import('@svelterm/core/app');
const { default: App } = await import('./App.svelte');
const { location } = await import('./router.svelte.ts');

// window: this global scope, its location the router's.
g.window = g;
g.location = {
  get href() {
    return location.url.href;
  },
  get pathname() {
    return location.url.pathname;
  },
  reload: () => location.go(location.url.pathname + location.url.search),
};

// A terminal has no printer dialog: printing the page does nothing.
g.print = () => {};

// The browser's console, in the terminal: what the app logs, and any
// error nothing caught (which a browser reports there and carries on
// after), appended to console.log in the same folder.
const consoleFile = path.join(dir, 'console.log');
const record = (level: string, text: string) => appendFileSync(consoleFile, `${new Date().toISOString()} ${level} ${text}\n`);
process.on('uncaughtException', (e) => record('error', e instanceof Error ? (e.stack ?? e.message) : String(e)));
process.on('unhandledRejection', (e) => record('error', e instanceof Error ? (e.stack ?? e.message) : String(e)));

location.go('/');
// With SVELTERM_DEBUG_PORT set (as the terminal tests set it), svelterm's
// debug protocol is served on that port, with a Page domain beside its
// own: the URL shown, and navigate, as a browser's address bar has them.
const debug = process.env.SVELTERM_DEBUG_PORT !== undefined;
run(App, {
  onConsole: (entry) => record(entry.level, entry.args.join(' ')),
  debug,
  debugDomains: {
    Page: {
      handle(method: string, params: Record<string, string>) {
        if (method === 'url') return { url: location.url.pathname + location.url.search };
        if (method === 'navigate') {
          location.go(params.url);
          return {};
        }
        // What the tab keeps in sessionStorage (the login), as a test reads it from a browser's.
        if (method === 'sessionItem') return { value: (g.sessionStorage as Storage).getItem(params.key) };
        throw new Error(`Page.${method} not implemented`);
      },
    },
  },
});

// A new page starts at its top, as SvelteKit scrolls a browser's window back up when it navigates.
location.subscribe(() => {
  const body = (g.document as { body?: { scrollTop: number; scrollLeft: number } }).body;
  if (body) {
    body.scrollTop = 0;
    body.scrollLeft = 0;
  }
});

// A link to a page of the app opens it here, as SvelteKit's router does in a browser.
(g.document as { addEventListener: (type: string, h: (e: { defaultPrevented: boolean; target: { closest?: (s: string) => { getAttribute(n: string): string | null; href?: unknown } | null }; preventDefault(): void }) => void) => void }).addEventListener('click', (e) => {
  if (e.defaultPrevented) return;
  const a = e.target?.closest?.('a');
  const href = a ? (typeof a.href === 'string' ? a.href : a.getAttribute('href')) : null;
  if (typeof href === 'string' && href.startsWith('/')) {
    e.preventDefault();
    location.go(href);
  }
});
