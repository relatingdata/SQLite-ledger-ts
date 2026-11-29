// What the TUI tutorial chapters' transcripts are captured with
// (capture-tui-transcripts.ts, capture-manufacturing-tui-transcripts.ts,
// capture-project-builder-tui-transcripts.ts):
// the built TUI (tui/dist/src/cli.mjs) driven live through
// @microsoft/tui-test against a tutorial's business, each screen's
// terminal.text() written to <outDir>/<name>.txt, which the chapter
// embeds verbatim as a fenced code block — a terminal's own "screenshot"
// is its text. Every screen is captured as it first opens; nothing is
// posted, so the tutorial's figures stay as the web chapter shows them
// (a capture's `keys` only choose what is shown).
import { TuiTest } from '@microsoft/tui-test';
import { writeFileSync, mkdirSync } from 'fs';
import { press, typeAndEnter, findItemByText, navigateMenuGenerically, chooseTab } from './text-driver-helpers.js';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A screen to capture: its Menu label and the transcript's name; with
 * `keys`, those keys are pressed once it opens (choosing a record to show
 * it, say) and the screen captured again as `<name>-after`. */
export interface Capture {
  label: string;
  name: string;
  keys?: string[];
}

export async function captureTutorialScreens(business: string, outDir: string, rows: number, screens: Capture[]): Promise<void> {
  mkdirSync(outDir, { recursive: true });
  const terminal = await TuiTest.ephemeral('tui-capture');
  await terminal.run('bun', ['--conditions', 'browser', 'dist/src/cli.mjs'], { cwd: '../tui', rows, cols: 100 });
  await sleep(1000);

  const dump = async (name: string) => {
    // A screen still loading is waited for until it stops changing, up to five seconds.
    let previous = '';
    for (let waited = 0; waited < 5000; waited += 300) {
      const text = await terminal.text();
      if (text === previous && !text.includes('…')) break;
      previous = text;
      await sleep(300);
    }
    writeFileSync(`${outDir}/${name}.txt`, (await terminal.text()).replace(/\s+$/gm, '').replace(/\n{3,}/g, '\n\n'));
    console.log(`captured ${name}`);
  };
  const returnToMenu = async () => {
    for (let i = 0; i < 6; i++) {
      const text = await terminal.text();
      if (text.includes('Menu — ') && !text.includes(`Menu — ${business} — `)) return;
      await press(terminal, 'Escape');
    }
  };

  // Log in: username and password, then the Log in row.
  await terminal.getByText('Log in').expect({ timeout: 15_000 });
  await dump('01-login');
  await typeAndEnter(terminal, 'admin');
  await typeAndEnter(terminal, 'changeme123');
  await press(terminal, 'Enter');

  // The session page: the business, its Actual ledger, the language, Continue.
  await terminal.getByText('Choose a business, ledger, and language').expect({ timeout: 10_000 });
  await dump('02-session');
  await findItemByText(terminal, business, 10);
  await press(terminal, 'Enter');
  await findItemByText(terminal, 'Actual', 10);
  // The ledger, then each field after it (a business with profit
  // centers asks for one) keeps its value, then Continue.
  for (let i = 0; i < 8 && !(await terminal.text()).includes('Menu — '); i++) await press(terminal, 'Enter');
  await terminal.getByText('Menu — ').expect({ timeout: 10_000 });
  await dump('03-menu-top');

  for (const screen of screens) {
    await navigateMenuGenerically(terminal, screen.label);
    await dump(screen.name);
    if (screen.keys) {
      for (const key of screen.keys) await press(terminal, key);
      await dump(`${screen.name}-after`);
    }
    if (screen.label === 'Business Structure') {
      await chooseTab(terminal, 'Item Hierarchies');
      await dump(`${screen.name}-item-hierarchies`);
      await chooseTab(terminal, 'Other Hierarchies');
      await dump(`${screen.name}-other-hierarchies`);
    }
    await returnToMenu();
  }

  await terminal.close();
  console.log('done');
}
