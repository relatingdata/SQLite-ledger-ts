#!/usr/bin/env bun
// The manuals' pictures and the tests that take them. A picture is taken
// by the step runner, in the browser, at a step whose control row names
// it in the screenshot column; the test file that step belongs to builds
// the data the picture shows.
//
//   manual-pictures.ts check         every picture a chapter of docs/
//                                    shows (manual-images*/x.png) is taken
//                                    by some test or tutorial, or made by
//                                    a Makefile rule from one that is,
//                                    or (manual-images-*-tui/) drawn
//                                    from the terminal by its capture
//   manual-pictures.ts take <file>   takes that one picture: runs the
//                                    standalone test (or the tutorial's
//                                    browser target) that takes it
//   manual-pictures.ts deps          writes docs/pictures.mk: what each
//                                    picture is made from, so make retakes
//                                    it when any of that changes (the
//                                    application's configuration, the
//                                    generator, the frontend, the backend,
//                                    the steps, or the test that takes it),
//                                    and the pictures the manuals show
//
// Documented in docs/pm-testing-e2e.md, "Pictures for the manuals".
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const runtime = process.env.RUN_SCRIPT ?? 'npx tsx';
const fixtures = path.join(root, 'shared-fixtures');

// The tutorials take their pictures through their own make targets.
const TUTORIAL_TARGETS: Record<string, string> = {
  'shared-fixtures/tutorial-steps.csv': 'test-e2e-tutorial-browser',
  'shared-fixtures/manufacturing-tutorial-steps.csv': 'test-e2e-manufacturing-tutorial-browser',
  'shared-fixtures/project-builder-tutorial-steps.csv': 'test-e2e-project-builder-tutorial-browser',
  'shared-fixtures/border-tutorial-steps.csv': 'test-e2e-border-tutorial-browser',
};

// The terminal chapters' pictures are drawn from the terminal program's
// own screens by these targets' capture scripts (capture-tui.ts, drawScreen).
const TERMINAL_TARGETS: Record<string, string> = {
  'docs/manual-images-tutorial-tui': 'tutorial-section-user-manual-tui',
  'docs/manual-images-manufacturing-tutorial-tui': 'tutorial-section-user-manual-manufacturing-tui',
  'docs/manual-images-project-builder-tutorial-tui': 'tutorial-section-user-manual-project-builder-tui',
};

function run(cmd: string, args: string[], cwd = root): { status: number | null; stdout: string } {
  const [bin, ...pre] = cmd.split(' ');
  const r = spawnSync(bin, [...pre, ...args], { cwd, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, SEED_DEMO_BUSINESSES: 'false' } });
  return { status: r.status, stdout: r.stdout ?? '' };
}

/** picture (repository path) -> the data file whose steps take it. */
function takenBy(): Map<string, string> {
  const files = [
    ...Object.keys(TUTORIAL_TARGETS),
    ...readdirSync(path.join(fixtures, 'tests'))
      .filter((f) => f.endsWith('.csv') && !f.endsWith('.control.csv'))
      .map((f) => `shared-fixtures/tests/${f}`),
  ];
  const listed = run(runtime, ['scripts/step-runner.ts', ...files.map((f) => `../${f}`), '--list-screenshots'], path.join(root, 'backend'));
  if (listed.status !== 0) throw new Error('step-runner.ts --list-screenshots failed.');
  const map = new Map<string, string>();
  for (const line of listed.stdout.split('\n').filter(Boolean)) {
    const [file, picture] = line.split('\t');
    map.set(picture, file);
  }
  return map;
}

/** Every picture each chapter of docs/ shows: chapter -> pictures. */
function shownByChapter(): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const f of readdirSync(path.join(root, 'docs')).filter((f) => f.endsWith('.md')).sort()) {
    const pictures = [...new Set([...readFileSync(path.join(root, 'docs', f), 'utf-8').matchAll(/\((manual-images[^/\s)]*\/[\w.-]+\.png)\)/g)].map((m) => `docs/${m[1]}`))].sort();
    if (pictures.length) out.set(`docs/${f}`, pictures);
  }
  return out;
}

/** picture -> the picture a Makefile rule makes it from. */
function madeFrom(): Map<string, string> {
  const makefile = readFileSync(path.join(root, 'Makefile'), 'utf-8');
  const map = new Map<string, string>();
  for (const m of makefile.matchAll(/^(docs\/manual-images[^/\s]*\/[\w.-]+\.png):\s+(docs\/manual-images[^/\s]*\/[\w.-]+\.png)/gm)) map.set(m[1], m[2]);
  return map;
}

const [command, target] = process.argv.slice(2);
if (command === 'check') {
  const taken = takenBy();
  const derived = madeFrom();
  const shown = new Map<string, string>();
  for (const f of readdirSync(path.join(root, 'docs')).filter((f) => f.endsWith('.md'))) {
    for (const m of readFileSync(path.join(root, 'docs', f), 'utf-8').matchAll(/\((manual-images[^/\s)]*\/[\w.-]+\.png)\)/g)) shown.set(`docs/${m[1]}`, `docs/${f}`);
  }
  const missing = [...shown].filter(([p]) => !taken.has(p) && !(derived.has(p) && taken.has(derived.get(p)!)) && !(path.dirname(p) in TERMINAL_TARGETS));
  console.log(`${shown.size} picture(s) shown in docs/, ${taken.size} taken by tests and tutorials.`);
  for (const [p, chapter] of missing) console.error(`  ${chapter} shows ${p}, which no test takes.`);
  if (missing.length > 0) {
    console.error('\n❌ FAIL: give each picture a test whose control file takes it (docs/pm-testing-e2e.md, "Pictures for the manuals").');
    process.exit(1);
  }
  console.log('✅ PASS: every picture the manuals show is taken by a test.');
} else if (command === 'deps') {
  // One stamp per test, tutorial or terminal capture: running it takes all
  // its pictures at once, so make runs it once however many are stale.
  const taken = takenBy();
  const derived = madeFrom();
  const chapters = shownByChapter();
  const stamp = (name: string) => `docs/.pictures/${name}.stamp`;
  const lines = ['# Made by scripts/manual-pictures.ts deps; see docs/pm-testing-e2e.md, "Pictures for the manuals".', ''];
  const stamps = new Map<string, { deps: string[]; recipe: string }>();
  const pictureStamp = new Map<string, string>();
  const all = new Set([...chapters.values()].flat());
  for (const picture of [...all].sort()) {
    const dir = path.dirname(picture);
    if (dir in TERMINAL_TARGETS) {
      const t = TERMINAL_TARGETS[dir];
      const fixture = `shared-fixtures/${dir.replace(/^docs\/manual-images-/, '').replace(/-tui$/, '')}-steps.csv`;
      stamps.set(stamp(t), { deps: [fixture, '$(PICTURE_INPUTS)', '$(TUI_INPUTS)'], recipe: `$(MAKE) --no-print-directory ${t}` });
      pictureStamp.set(picture, stamp(t));
      continue;
    }
    const source = taken.get(picture) ?? (derived.has(picture) ? taken.get(derived.get(picture)!) : undefined);
    if (!source) continue;
    const base = path.basename(source, '.csv');
    const control = source.replace(/\.csv$/, '.control.csv');
    const make = TUTORIAL_TARGETS[source];
    stamps.set(stamp(base), {
      deps: [source, control, '$(PICTURE_INPUTS)'],
      recipe: make ? `$(MAKE) --no-print-directory ${make}` : `$(RUN_SCRIPT) scripts/run-step-tests.ts ui ${base}`,
    });
    if (!derived.has(picture)) pictureStamp.set(picture, stamp(base));
  }
  for (const [s2, { deps, recipe }] of [...stamps].sort()) {
    lines.push(`${s2}: ${deps.join(' ')} | ensure-servers`, `\t${recipe}`, '\t@mkdir -p $(@D) && touch $@', '');
  }
  for (const [picture, s2] of [...pictureStamp].sort()) {
    lines.push(`${picture}: ${s2}`, '\t@test -f $@ || { echo "$@ was not taken by its test."; exit 1; }', '\t@touch $@', '');
  }
  // No rule makes a chapter depend on its pictures: the chapters are what
  // this file is made from, so such a rule would take pictures whenever
  // make reads it. The manuals' targets depend on these lists instead.
  const of = (keep: (chapter: string) => boolean) => [...new Set([...chapters].filter(([c]) => keep(c)).flatMap(([, p]) => p))].sort().join(' ');
  lines.push(`USER_MANUAL_PICTURES := ${of((c) => /\/user-manual-ch/.test(c))}`, '');
  lines.push(`TERMINAL_PICTURES := ${of((c) => /\/user-manual-ch(7-terminal|\d+b-[\w-]+-tui)\.md$/.test(c))}`, '');
  writeFileSync(path.join(root, 'docs/pictures.mk'), lines.join('\n'));
  console.log(`Wrote docs/pictures.mk: ${all.size} picture(s), ${stamps.size} test(s) that take them.`);
} else if (command === 'take' && target && path.dirname(target) in TERMINAL_TARGETS) {
  process.exit(spawnSync('make', [TERMINAL_TARGETS[path.dirname(target)]], { cwd: root, stdio: 'inherit' }).status ?? 1);
} else if (command === 'take' && target) {
  const file = takenBy().get(target);
  if (!file) {
    console.error(`No test takes ${target}.`);
    process.exit(1);
  }
  const make = TUTORIAL_TARGETS[file];
  const r = make
    ? spawnSync('make', [make], { cwd: root, stdio: 'inherit' })
    : spawnSync(runtime.split(' ')[0], [...runtime.split(' ').slice(1), 'scripts/run-step-tests.ts', 'ui', path.basename(file, '.csv')], { cwd: root, stdio: 'inherit' });
  process.exit(r.status ?? 1);
} else {
  console.error('Usage: manual-pictures.ts check | deps | take <docs/manual-images/x.png>');
  process.exit(2);
}
