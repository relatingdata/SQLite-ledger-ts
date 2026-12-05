// What the TUI tutorial chapters' transcripts are captured with
// (capture-tui-transcripts.ts, capture-manufacturing-tui-transcripts.ts,
// capture-project-builder-tui-transcripts.ts): the built terminal UI
// (tui/dist/app.mjs, the web's own pages in a terminal) driven as the
// step runner's text path drives it (terminal-page.ts) against a
// tutorial's business, each screen's text written to <outDir>/<name>.txt,
// which the chapter embeds verbatim as a fenced code block: a
// terminal's "screenshot" is its text, with its line drawing written in
// ASCII (asciiTranscript), so it lines up in any font in the PDF. Every screen is captured as it
// first opens; nothing is posted, so the tutorial's figures stay as the
// web chapter shows them (a capture's `then` only chooses what is shown).
import { writeFileSync, mkdirSync } from 'fs';
import * as db from '../src/db.js';
import { TerminalPage } from './terminal-page.js';

/** A screen to capture: its menu label and the transcript's name; with
 * `then`, that is done once it opens (a record chosen to show it, a tab,
 * a date) and the screen captured again as `<name>-<after>`. */
export interface Capture {
  label: string;
  name: string;
  then?: { after: string; act: (page: TerminalPage) => Promise<void> }[];
}

/** The route the menu's link with this label opens (getMenuTree, as the sidebar shows it). */
function routeOf(label: string): string {
  if (label === 'New Business') return '/setup/new-business';
  const link = db.getMenuTree().flatMap((section) => section.links).find((l) => l.label === label);
  if (!link) throw new Error(`The menu has no link "${label}".`);
  return link.href;
}

export async function captureTutorialScreens(business: string, outDir: string, rows: number, screens: Capture[], ledger = 'Actual'): Promise<void> {
  mkdirSync(outDir, { recursive: true });
  const page = await TerminalPage.open(160, rows);

  const dump = async (name: string) => {
    await page.waitForLoadState();
    writeFileSync(`${outDir}/${name}.txt`, asciiTranscript(await page.text()).replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '') + '\n');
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
  console.log('done');
}

/** A tab or other button chosen by its text. */
export const clickButton = (text: string) => async (page: TerminalPage) => page.locator(`button:text-is('${text}')`).first().click();

/** Each character the terminal draws outside ASCII, as the ASCII one
 * that takes its place, one for one so the columns stay as they are:
 * lines - and |, every corner +, a list's ▾ v. */
const ASCII: Record<string, string> = {
  '─': '-', '━': '-', '═': '-', '│': '|', '┃': '|', '║': '|',
  '╭': '+', '╮': '+', '╰': '+', '╯': '+', '┌': '+', '┐': '+', '└': '+', '┘': '+',
  '├': '+', '┤': '+', '┬': '+', '┴': '+', '┼': '+',
  '▾': 'v', '▼': 'v', '▸': '>', '▶': '>', '•': '*', '✓': '*', '✕': 'x', '⇄': '~',
  '…': '.', '—': '-', '–': '-', '‑': '-', '“': '"', '”': '"', '‘': "'", '’': "'", '·': '.', '\u00a0': ' ',
};

/** A transcript with its drawing in ASCII (a warning sign ⚠️, one column, is !). */
export function asciiTranscript(text: string): string {
  return text.replace(/⚠\ufe0f?/g, '!').replace(/[^\x00-\x7e]/g, (ch) => ASCII[ch] ?? ch);
}
