// The requirements of the Functional Specification (docs/spec-functional.md),
// each numbered [FR-<section>.<n>], and the tests that verify them: whether
// they agree, and the traceability matrix they make
// (docs/pm-quality-and-change-control.md, "Requirements and their tests";
// scripts/check-traceability.mts is the gate, scripts/check-traceability.test.ts
// its tests).
import fs from 'node:fs';
import path from 'node:path';
import { tests as unitTests, citation, citingLines } from './defects.ts';

const SPEC = 'docs/spec-functional.md';
const CHAPTER = 'docs/pm-quality-and-change-control.md';
const STEPS = 'shared-fixtures/steps.entities';
export const MATRIX = 'docs/traceability-matrix.md';
const WORKFLOW = '.github/workflows/check.yml';

/** The workflow's browser job, exactly: no condition, nothing let fail,
 *  no environment to narrow it, every standalone test in Chromium. */
export const BROWSER_JOB = `  browser:
    runs-on: ubuntu-22.04
    timeout-minutes: 180
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
      - uses: erlef/setup-beam@v1
        with:
          otp-version: '25'
      - name: Install
        run: make install
      - name: The browser
        run: cd backend && npx playwright install --with-deps chromium
      - name: Every standalone test in the browser
        run: make test-steps-browser
`;

/** Whether continuous integration surely runs every standalone test in the
 *  browser on every push and pull request, so that what they check only
 *  there counts: the workflow runs on both, and its job \`browser\`, the
 *  last, is BROWSER_JOB exactly. */
function browserInCi(root: string): boolean {
  const file = path.join(root, WORKFLOW);
  if (!fs.existsSync(file)) return false;
  const text = fs.readFileSync(file, 'utf8');
  const on = text.match(/^on:\n((?:  .*\n)+)/m)?.[1] ?? '';
  const job = text.slice(text.indexOf('\n  browser:\n') + 1);
  return /^  push:/m.test(on) && /^  pull_request:/m.test(on) && text.includes('\n  browser:\n') && job === BROWSER_JOB;
}
const TAG = /\[FR-[^\]]*\]/g;
const STRICT = /^\[FR-([1-9]\d*[a-z]?(?:\.[1-9]\d*)?)\.([1-9]\d*)\]$/;
const FENCE = /^ {0,3}(```|~~~)/;

/** A requirement: its identifier, its number within its section, the section
 *  it is in (undefined when in none numbered), and what it says. */
interface Requirement { id: string; n: number; section: string | undefined; words: string }
/** A numbered section (## or ###): its number, its heading as written, its
 *  level, and where its text lies (to the next heading of its level or
 *  above), less the numbered sections within it. */
interface Section { number: string; title: string; level: number; start: number; from: number; to: number; inner: [number, number][] }
/** A test and the requirements it verifies: on the path make test runs, and
 *  (a standalone test's) only in the browser. Only one that runs counts. */
interface Verifier { label: string; verifies: string[]; browser: string[]; runs: boolean }

/** The specification with each fenced code block blanked, lines kept, so
 *  nothing in one is a heading or a tag; and where each block is. */
function unfenced(spec: string): { text: string; fences: number[] } {
  const lines = spec.split('\n');
  const fences: number[] = [];
  let open: string | undefined;
  let at = 0;
  const out = lines.map((l) => {
    const pos = at;
    at += l.length + 1;
    const m = l.match(FENCE);
    if (open === undefined && m) { open = m[1]; fences.push(pos); return ' '.repeat(l.length); }
    if (open !== undefined) {
      if (m && m[1] === open && l.trim() === open) open = undefined;
      return ' '.repeat(l.length);
    }
    return l;
  });
  return { text: out.join('\n'), fences };
}

/** The specification's numbered sections, and its headings of neither form:
 *  a ## or ### heading starting with a digit that is not `N. `, `Na. ` or `N.N `. */
function sections(text: string): { sections: Section[]; odd: string[] } {
  const heads = [...text.matchAll(/^(#{1,6}) (.*)$/gm)];
  const out: Section[] = [];
  const odd: string[] = [];
  heads.forEach((h, k) => {
    if (h[1].length < 2 || h[1].length > 3 || !/^\d/.test(h[2])) return;
    const m = h[2].match(/^(\d+[a-z]?(?:\.\d+)?)\.? \S/);
    if (!m) { odd.push(h[0]); return; }
    const level = h[1].length;
    const end = heads.slice(k + 1).find((x) => x[1].length <= level);
    out.push({ number: m[1], title: h[2].trim(), level, start: h.index!, from: h.index! + h[0].length, to: end ? end.index! : text.length, inner: [] });
  });
  for (const s of out) s.inner = out.filter((t) => t !== s && t.from > s.from && t.from <= s.to).map((t) => [t.start, t.to]);
  return { sections: out, odd };
}

/** A section's own text: its text less that of the numbered sections in it. */
const own = (text: string, s: Section) => {
  let t = text.slice(s.from, s.to);
  for (const [a, b] of s.inner.slice().reverse()) t = t.slice(0, a - s.from) + ' '.repeat(b - a) + t.slice(b - s.from);
  return t;
};

/** Plain words: markdown's marks taken out, white space made single. */
const plain = (s: string) => s.replace(/[*`_]/g, '').replace(/\s+/g, ' ').trim();

/** The requirements of the specification, in order, each with the words
 *  since the previous tag or the start of its paragraph; the tags that are
 *  not one's form; the statements of numbered sections not ended by a tag;
 *  and the numbered sections with tags that hold a code block. */
function requirements(spec: string) {
  const { text, fences } = unfenced(spec);
  const { sections: secs } = sections(text);
  const innermost = (at: number) => secs.filter((s) => at >= s.from && at < s.to && !s.inner.some(([a, b]) => at >= a && at < b))[0];
  const reqs: Requirement[] = [];
  const malformed: string[] = [];
  const untagged: { section: string; words: string }[] = [];
  const fenced: string[] = [];
  for (const m of text.matchAll(TAG)) {
    const strict = m[0].match(STRICT);
    if (!strict) { malformed.push(m[0]); continue; }
    const at = m.index!;
    const sec = innermost(at);
    const para = text.slice(0, at).split(/\n\s*\n/).pop()!;
    const since = para.split(TAG).pop()!;
    const id = m[0].slice(1, -1);
    reqs.push({ id, n: Number(strict[2]), section: sec && sec.number === strict[1] ? sec.number : sec ? `${sec.number}!` : undefined, words: plain(since.replace(/^\s*[-|]\s*/, '')) });
  }
  for (const s of secs) {
    const mine = own(text, s);
    if (!/\[FR-/.test(mine)) continue;
    if (fences.some((f) => f >= s.from && f < s.to && !s.inner.some(([a, b]) => f >= a && f < b))) fenced.push(s.number);
    for (const para of mine.split(/\n\s*\n/)) {
      const words = para.split('\n').filter((l) => !/^#{1,6} /.test(l)).join('\n');
      const rest = plain(words.split(TAG).pop()!);
      if (rest !== '') untagged.push({ section: s.number, words: rest.length > 60 ? `${rest.slice(0, 57)}…` : rest });
    }
  }
  return { reqs, malformed, untagged, fenced };
}

/** The standalone tests' steps: whether each is browser-only, and whether
 *  it checks something on the path make test runs. */
function steps(root: string): Map<string, { ui: boolean; checks: boolean }> {
  const file = path.join(root, STEPS);
  const out = new Map<string, { ui: boolean; checks: boolean }>();
  if (!fs.existsSync(file)) return out;
  const blocks = fs.readFileSync(file, 'utf8').split(/\n(?=\s*\("[^"]+" :Step)/);
  for (const b of blocks) {
    const m = b.match(/^\s*\("([^"]+)" :Step/);
    if (m) out.set(m[1], { ui: /\(Mode \. ui\)/.test(b), checks: /\(Check \. /.test(b) || m[1].startsWith('Check ') });
  }
  return out;
}

/** Whether a standalone test has a row that checks something on the path
 *  make test runs (not the browser's alone, not skipped). */
function checksOnApi(lines: string[], known: Map<string, { ui: boolean; checks: boolean }>): boolean {
  return lines.some((l) => {
    const fields = [...l.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1]);
    if (fields.length === 0) return false;
    const step = known.get(fields[0]);
    const notes = fields.filter((f) => f.startsWith('@'));
    if (notes.includes('@skip') || notes.includes('@ui-only') || !step || step.ui) return false;
    const check = notes.find((f) => f.startsWith('@check:'));
    return check ? check !== '@check:none' : step.checks;
  });
}

/** Every test that may verify a requirement, and what is wrong with the way
 *  any cites one: the unit tests, the standalone tests and the tutorials,
 *  whose heading comments' `# Verifies:` and `# Verifies in the browser:`
 *  lines say what. */
function verifiers(root: string): { vs: Verifier[]; wrong: string[] } {
  const wrong: string[] = [];
  const found = unitTests(root).filter((t) => t.file.endsWith('.test.ts'));
  const vs: Verifier[] = found.map((t) => ({ label: `\`${t.file}\`: ${t.name}`, verifies: t.verifies, browser: [], runs: t.runs && !t.empty && t.nodeTest }));
  for (const t of found) if (t.miscited) wrong.push(`${t.file}: ${t.name}: ${t.miscited}`);
  const files = new Set(found.map((t) => t.file));
  for (const f of files) {
    const taken = new Set(found.filter((t) => t.file === f).flatMap((t) => t.citedOn));
    for (const k of citingLines(f, fs.readFileSync(path.join(root, f), 'utf8'))) if (!taken.has(k)) wrong.push(`${f}:${k}: a Verifies: that is not just before a test.`);
  }
  const known = steps(root);
  const fixtures = (d: string, keep: (f: string) => boolean) => {
    const dir = path.join(root, d);
    if (!fs.existsSync(dir)) return;
    for (const f of fs.readdirSync(dir).filter(keep).sort()) {
      const lines = fs.readFileSync(path.join(dir, f), 'utf8').split('\n');
      const top = lines.findIndex((l) => !l.startsWith('#'));
      const header = lines.slice(0, top < 0 ? lines.length : top).map((l) => l.replace(/^#/, ''));
      const label = `\`${d}/${f}\``;
      const api = citation(header, 'Verifies');
      const ui = citation(header, 'Verifies in the browser');
      for (const c of [api, ui]) if (c?.wrong) wrong.push(`${label}: ${c.wrong}`);
      const taken = new Set([...(api?.took ?? []), ...(ui?.took ?? [])]);
      lines.forEach((l, k) => { if (/Verifies/.test(l) && !(k < header.length && taken.has(k))) wrong.push(`${label}:${k + 1}: a Verifies line that is not in the comments heading the file.`); });
      if (api && api.ids.length > 0 && !checksOnApi(lines.slice(header.length), known))
        wrong.push(`${label} cites requirements but checks nothing that make test runs: cite them as "Verifies in the browser".`);
      vs.push({ label, verifies: api?.ids ?? [], browser: ui?.ids ?? [], runs: true });
    }
  };
  fixtures('shared-fixtures/tests', (f) => f.endsWith('.csv'));
  fixtures('shared-fixtures', (f) => f.endsWith('-tutorial-steps.csv'));
  return { vs, wrong };
}

/** The traceability matrix: each requirement, its words, the tests that
 *  verify it, and those that check it in the browser too. */
export function matrix(root: string): string {
  const { reqs } = requirements(fs.readFileSync(path.join(root, SPEC), 'utf8'));
  const { vs } = verifiers(root);
  const cell = (xs: string[]) => xs.map((x) => x.replace(/\|/g, '\\|')).join('<br>') || '—';
  const rows = reqs.map((r) => `| ${r.id} | ${r.words.replace(/\|/g, '\\|')} | ${cell(vs.filter((v) => v.runs && v.verifies.includes(r.id)).map((v) => v.label))} | ${cell(vs.filter((v) => v.browser.includes(r.id)).map((v) => v.label))} |`);
  return ['# Traceability Matrix', '',
    'Generated by `make traceability` (scripts/traceability.ts) from the requirements numbered in',
    'docs/spec-functional.md and the tests that say they verify them; not to be edited by hand.',
    '"Verified by" is what `make test` runs; "In the browser" is what `make test-steps-browser` checks, in continuous integration\'s browser job.', '',
    '| Requirement | What it says | Verified by | In the browser |', '|---|---|---|---|', ...rows, ''].join('\n');
}

/** What is wrong with the requirements, the tests and the matrix of a
 *  repository at root (none when they agree), and how many requirements it
 *  has and how many sections are not yet numbered. */
export function checkTraceability(root: string): { problems: string[]; requirements: number; backlog: number } {
  const spec = fs.readFileSync(path.join(root, SPEC), 'utf8');
  const chapter = fs.readFileSync(path.join(root, CHAPTER), 'utf8');
  const { reqs, malformed, untagged, fenced } = requirements(spec);
  const { text } = unfenced(spec);
  const { sections: secs, odd } = sections(text);
  const { vs, wrong } = verifiers(root);
  const browser = browserInCi(root);
  const problems: string[] = [...wrong];
  for (const h of odd) problems.push(`"${h}" is a heading of neither form: a numbered section is "## N. ", "## Na. " or "### N.N ".`);
  for (const t of malformed) problems.push(`"${t}" is not a requirement's tag: a tag is [FR-<section>.<n>], no number beginning with 0.`);
  for (const u of untagged) problems.push(`"${u.words}" in section ${u.section} is no requirement: each statement of a numbered section ends in its tag.`);
  for (const s of fenced) problems.push(`Section ${s} has a code block: a numbered section states each requirement in words.`);
  const ids = new Set<string>();
  const next = new Map<string, number>();
  for (const r of reqs) {
    if (ids.has(r.id)) { problems.push(`${r.id} is given twice.`); continue; }
    ids.add(r.id);
    if (r.section === undefined) problems.push(`${r.id} is outside every numbered section.`);
    else if (r.section.endsWith('!')) problems.push(`${r.id} is in section ${r.section.slice(0, -1)}, so it is numbered FR-${r.section.slice(0, -1)}.<n>.`);
    else {
      const expected = next.get(r.section) ?? 1;
      if (r.n !== expected) problems.push(`${r.id} is out of order: FR-${r.section}.${expected} was expected.`);
      next.set(r.section, r.n + 1);
      if (!vs.some((v) => v.runs && (v.verifies.includes(r.id) || (browser && v.browser.includes(r.id))))) problems.push(`${r.id} is verified by no test that make test, or continuous integration in the browser, runs.`);
    }
  }
  for (const v of vs) for (const id of [...v.verifies, ...v.browser]) if (!ids.has(id)) problems.push(`${v.label} cites ${id}, which no requirement is.`);
  const backlogAt = chapter.match(/^### Sections not yet numbered \((\d+)\)$/m);
  let backlog: string[] = [];
  if (!backlogAt) problems.push(`${CHAPTER} has no "### Sections not yet numbered (<n>)".`);
  else {
    backlog = (chapter.slice(backlogAt.index! + backlogAt[0].length).split(/^#/m)[0].match(/^- .*$/gm) ?? []).map((l) => l.slice(2).trim());
    if (Number(backlogAt[1]) !== backlog.length) problems.push(`The backlog says ${backlogAt[1]} sections but lists ${backlog.length}.`);
    for (const s of secs) {
      const numbered = reqs.some((r) => r.section === s.number);
      const listed = backlog.includes(s.title);
      if (numbered && listed) problems.push(`"${s.title}" is numbered, so it leaves the backlog.`);
      if (!numbered && !listed && plain(own(text, s).replace(/^#{1,6} .*$/gm, '')) !== '') problems.push(`"${s.title}" has no requirement numbered and is not in the backlog.`);
    }
    for (const b of backlog) if (!secs.some((s) => s.title === b)) problems.push(`"${b}" in the backlog is no section of ${SPEC}.`);
  }
  const kept = fs.existsSync(path.join(root, MATRIX)) ? fs.readFileSync(path.join(root, MATRIX), 'utf8') : '';
  if (kept !== matrix(root)) problems.push(`${MATRIX} is not as generated: run make traceability.`);
  return { problems, requirements: reqs.length, backlog: backlog.length };
}
