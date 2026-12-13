// What the TUI tutorial chapters' transcripts are captured with
// (capture-tui-transcripts.ts, capture-manufacturing-tui-transcripts.ts,
// capture-project-builder-tui-transcripts.ts): the built terminal UI
// (tui/dist/app.mjs, the web's own pages in a terminal) driven as the
// step runner's text path drives it (terminal-page.ts) against a
// tutorial's business, each screen's text written to <outDir>/<name>.txt
// and drawn as the terminal shows it, in <outDir>/<name>.png
// (drawScreen), which the chapter shows as a figure: a terminal's
// "screenshot" is its text, in its own lines and rounded corners
// (transcriptText). Every screen is captured as it
// first opens; nothing is posted, so the tutorial's figures stay as the
// web chapter shows them (a capture's `then` only chooses what is shown).
import { writeFileSync, mkdirSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { chromium, type Browser } from 'playwright';
import { Store } from '../entities/store.js';
import { loadEntitiesText } from '../entities/entities-text.js';
import { TERMINAL_SIZE, TerminalPage } from './terminal-page.js';

/** A screen to capture: its menu label and the transcript's name; with
 * `then`, that is done once it opens (a record chosen to show it, a tab,
 * a date) and the screen captured again as `<name>-<after>`. */
export interface Capture {
  label: string;
  name: string;
  then?: { after: string; act: (page: TerminalPage) => Promise<void> }[];
}

/** The route the menu's link with this label opens (the application's Menu, as the sidebar shows it). */
function routeOf(label: string): string {
  if (label === 'New Business') return '/setup/new-business';
  const store = new Store(':memory:');
  loadEntitiesText(store, readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../application/application.entities'), 'utf-8'));
  // What a relation of a node relates it to: its value.
  const value = (id: number, relation: string) => {
    const r = store.child(id, relation);
    return r?.relation ? store.get(r.relation).name : undefined;
  };
  const menu = store.child(store.child(store.child(null, 'Root')!.id, 'Application')!.id, 'Menu')!;
  const link = store.children(menu.id).flatMap((section) => store.children(section.id)).find((l) => value(l.id, 'Kind') === 'Menu Link' && (value(l.id, 'Label') ?? l.name) === label);
  if (!link) throw new Error(`The menu has no link "${label}".`);
  return value(link.id, 'Href') ?? '';
}

export async function captureTutorialScreens(business: string, outDir: string, screens: Capture[], ledger = 'Actual'): Promise<void> {
  mkdirSync(outDir, { recursive: true });
  const page = await TerminalPage.open();
  const browser = await chromium.launch();

  const dump = async (name: string) => {
    await page.waitForLoadState();
    // The whole screen, every line of it, so every picture is the same size.
    const lines = transcriptText(await page.text()).split('\n').map((l) => l.replace(/[ \t]+$/, '')).slice(0, TERMINAL_SIZE.rows);
    while (lines.length < TERMINAL_SIZE.rows) lines.push('');
    const text = lines.join('\n') + '\n';
    writeFileSync(`${outDir}/${name}.txt`, text);
    await drawScreen(browser, text, `${outDir}/${name}.png`);
    console.log(`captured ${name}`);
  };

  // Log in, then choose the business and its ledger, as the tutorial's Login and Switch Session steps do.
  await page.locator('input[autocomplete=username]').element(15_000);
  await dump('01-login');
  await page.locator('input[autocomplete=username]').fill('admin');
  await page.locator('input[autocomplete=current-password]').fill('changeme123');
  await page.locator("button:has-text('Log in')").click();
  await page.locator('select >> nth=0').element(10_000);
  await page.locator('select >> nth=0').selectOption({ label: business });
  await page.locator('select >> nth=1').selectOption({ label: ledger });
  await dump('02-session');
  await page.locator("button:has-text('Continue')").click();
  await page.waitForLoadState();
  await dump('03-home');

  for (const screen of screens) {
    await page.goto(routeOf(screen.label));
    await dump(screen.name);
    for (const step of screen.then ?? []) {
      await step.act(page);
      await dump(`${screen.name}-${step.after}`);
    }
  }

  await page.close();
  await browser.close();
  console.log('done');
}

/** A tab or other button chosen by its text. */
export const clickButton = (text: string) => async (page: TerminalPage) => page.locator(`button:text-is('${text}')`).first().click();

/** A screen's text as its picture is drawn from: the terminal's own line drawing
 * (─ │ ╭ ╮ ╰ ╯), with the emoji selector after ⚠ dropped (it takes no
 * column). */
export function transcriptText(text: string): string {
  return text.replace(/\ufe0f/g, '');
}

/** A screen's text drawn as the terminal shows it, a character to a
 * cell of the terminal's grid (TERMINAL_SIZE): the text in a monospaced font (DejaVu Sans
 * Mono), and the line drawing (─ │ ╭ ╮ ╰ ╯ ┌ ┬ ├ ┼ …) as lines from the
 * middle of its cell to the cell's edges, so a border is one solid line
 * and its rounded corners are arcs; a wide character (an emoji, CJK)
 * takes two cells, as in the terminal. Black on white, at three times
 * the size for print. */
export async function drawScreen(browser: Browser, text: string, png: string): Promise<void> {
  const page = await browser.newPage({ deviceScaleFactor: 3 });
  try {
    await page.setContent('<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#fff}</style><canvas></canvas>');
    // Run in the page as plain JavaScript, so nothing this script is compiled with is needed there.
    await page.evaluate(`(async (screen) => {
      await document.fonts.load("14px 'DejaVu Sans Mono'");
      const lines = screen;
      const font = "14px 'DejaVu Sans Mono', monospace";
      const canvas = document.querySelector('canvas');
      let ctx = canvas.getContext('2d');
      ctx.font = font;
      const cw = ctx.measureText('M').width, ch = 18, pad = 10;
      const wide = (c) => (c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe30 && c <= 0xfe4f) || (c >= 0xff00 && c <= 0xff60) || (c >= 0xffe0 && c <= 0xffe6) || (c >= 0x1f300 && c <= 0x1faff) || (c >= 0x20000 && c <= 0x3fffd);
      const cells = lines.map((line) => {
        const row = [];
        let col = 0;
        for (const g of Array.from(line)) {
          row.push({ ch: g, col });
          col += wide(g.codePointAt(0)) ? 2 : 1;
        }
        return row;
      });
      const cols = ${TERMINAL_SIZE.cols};
      const dpr = window.devicePixelRatio;
      canvas.width = Math.ceil((cols * cw + 2 * pad) * dpr);
      canvas.height = Math.ceil((lines.length * ch + 2 * pad) * dpr);
      canvas.style.width = \`\${canvas.width / dpr}px\`;
      canvas.style.height = \`\${canvas.height / dpr}px\`;
      ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#000';
      ctx.strokeStyle = '#000';
      ctx.font = font;
      ctx.textBaseline = 'middle';
      // Each line-drawing character: the edges of its cell its line reaches (up, right, down, left), heavy or double counted as one.
      const arms = {
        '─': 'rl', '━': 'rl', '═': 'rl', '│': 'ud', '┃': 'ud', '║': 'ud',
        '┌': 'rd', '┐': 'dl', '└': 'ur', '┘': 'ul', '╔': 'rd', '╗': 'dl', '╚': 'ur', '╝': 'ul',
        '┏': 'rd', '┓': 'dl', '┗': 'ur', '┛': 'ul',
        '├': 'urd', '┤': 'udl', '┬': 'rdl', '┴': 'url', '┼': 'urdl', '╠': 'urd', '╣': 'udl', '╦': 'rdl', '╩': 'url', '╬': 'urdl',
        '╴': 'l', '╶': 'r', '╵': 'u', '╷': 'd',
      };
      const rounded = { '╭': 'rd', '╮': 'dl', '╰': 'ur', '╯': 'ul' };
      ctx.lineWidth = 1.1;
      cells.forEach((row, y) => {
        for (const { ch: g, col } of row) {
          const x0 = pad + col * cw, y0 = pad + y * ch, mx = x0 + cw / 2, my = y0 + ch / 2;
          const a = arms[g], r = rounded[g];
          if (a) {
            ctx.beginPath();
            if (a.includes('u')) { ctx.moveTo(mx, my); ctx.lineTo(mx, y0); }
            if (a.includes('d')) { ctx.moveTo(mx, my); ctx.lineTo(mx, y0 + ch); }
            if (a.includes('l')) { ctx.moveTo(mx, my); ctx.lineTo(x0, my); }
            if (a.includes('r')) { ctx.moveTo(mx, my); ctx.lineTo(x0 + cw, my); }
            ctx.stroke();
          } else if (r) {
            // From the one edge to the other, round the cell's middle.
            const ex = r.includes('r') ? x0 + cw : x0, ey = r.includes('d') ? y0 + ch : y0;
            const rad = cw / 2;
            ctx.beginPath();
            ctx.moveTo(ex, my);
            ctx.arcTo(mx, my, mx, ey, rad);
            ctx.lineTo(mx, ey);
            ctx.stroke();
          } else if (g !== ' ') {
            ctx.fillText(g, x0, my + 1);
          }
        }
      });
    })(${JSON.stringify(text.replace(/\n$/, '').split('\n'))})`);
    await page.locator('canvas').screenshot({ path: png });
  } finally {
    await page.close();
  }
}
