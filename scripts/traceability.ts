// The requirements of the Functional Specification (docs/spec-functional.md),
// each numbered [FR-<section>.<n>], and the tests that verify them: whether
// they agree, and the traceability matrix they make
// (docs/pm-quality-and-change-control.md, "Requirements and their tests";
// scripts/check-traceability.mts is the gate, scripts/check-traceability.test.ts
// its tests).
import fs from 'node:fs';
import path from 'node:path';
import { tests as unitTests } from './defects.ts';

const SPEC = 'docs/spec-functional.md';
const CHAPTER = 'docs/pm-quality-and-change-control.md';
export const MATRIX = 'docs/traceability-matrix.md';
const TAG = /\[FR-[^\]]*\]/g;
const STRICT = /^\[(FR-([0-9a-z]+(?:\.[0-9]+)*)\.(\d+))\]$/;

/** A requirement: its identifier, the section it is in (undefined when in
 *  none numbered), and what it says. */
interface Requirement { id: string; section: string | undefined; words: string }
/** A numbered section (## or ###): its number, its heading as written, and
 *  where its own text lies. */
interface Section { number: string; title: string; from: number; to: number }
/** A test and the requirements it verifies; only a test that always runs counts. */
interface Verifier { label: string; verifies: string[]; runs: boolean }

/** The specification with each fenced code block blanked, lines kept, so
 *  nothing in one is a heading or a tag. */
function unfenced(spec: string): string {
  return spec.replace(/^```[\s\S]*?^```.*$/gm, (block) => block.replace(/[^\n]/g, ' '));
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
    out.push({ number: m[1], title: h[2].trim(), from: h.index! + h[0].length, to: k + 1 < heads.length ? heads[k + 1].index! : text.length });
  });
  return { sections: out, odd };
}

/** Plain words: markdown's marks taken out, white space made single. */
const plain = (s: string) => s.replace(/[*`_]/g, '').replace(/\s+/g, ' ').trim();

/** The requirements of the specification, in order, each with the words
 *  since the previous tag or the start of its paragraph; the tags that are
 *  not one's form; and the statements of numbered sections not ended by a tag. */
function requirements(spec: string): { reqs: Requirement[]; malformed: string[]; untagged: { section: string; words: string }[] } {
  const text = unfenced(spec);
  const { sections: secs } = sections(text);
  const reqs: Requirement[] = [];
  const malformed: string[] = [];
  const untagged: { section: string; words: string }[] = [];
  for (const m of text.matchAll(TAG)) {
    const strict = m[0].match(STRICT);
    if (!strict) { malformed.push(m[0]); continue; }
    const at = m.index!;
    const sec = secs.find((s) => at >= s.from && at < s.to);
    const para = text.slice(0, at).split(/\n\s*\n/).pop()!;
    const since = para.split(TAG).pop()!;
    reqs.push({ id: strict[1], section: sec && sec.number === strict[2] ? sec.number : sec ? `${sec.number}!` : undefined, words: plain(since.replace(/^\s*[-|]\s*/, '')) });
  }
  for (const s of secs) {
    const own = text.slice(s.from, s.to);
    if (!TAG.test(own)) { TAG.lastIndex = 0; continue; }
    TAG.lastIndex = 0;
    for (const para of own.split(/\n\s*\n/)) {
      const rest = plain(para.split(TAG).pop()!);
      if (rest !== '') untagged.push({ section: s.number, words: rest.length > 60 ? `${rest.slice(0, 57)}…` : rest });
    }
  }
  return { reqs, malformed, untagged };
}

/** Every test that may verify a requirement: the unit tests, the standalone
 *  fixtures and the tutorials, whose header's `# Verifies:` lines say what. */
function verifiers(root: string): Verifier[] {
  const out: Verifier[] = unitTests(root).map((t) => ({ label: `\`${t.file}\`: ${t.name}`, verifies: t.verifies, runs: t.runs }));
  const runs = (d: string, keep: (f: string) => boolean) => {
    const dir = path.join(root, d);
    if (!fs.existsSync(dir)) return;
    for (const f of fs.readdirSync(dir).filter(keep).sort()) {
      const header = fs.readFileSync(path.join(dir, f), 'utf8').split('\n');
      const lines = header.slice(0, header.findIndex((l) => !l.startsWith('#')));
      const verifies = lines.flatMap((l) => l.match(/^#\s*Verifies:(.*)$/)?.[1].match(/FR-[0-9a-z.]+\.\d+/g) ?? []);
      out.push({ label: `\`${d}/${f}\``, verifies, runs: true });
    }
  };
  runs('shared-fixtures/tests', (f) => f.endsWith('.csv'));
  runs('shared-fixtures', (f) => f.endsWith('-tutorial-steps.csv'));
  return out;
}

/** The traceability matrix: each requirement, its words, and the tests that verify it. */
export function matrix(root: string): string {
  const { reqs } = requirements(fs.readFileSync(path.join(root, SPEC), 'utf8'));
  const vs = verifiers(root);
  const rows = reqs.map((r) => {
    const by = vs.filter((v) => v.runs && v.verifies.includes(r.id)).map((v) => v.label.replace(/\|/g, '\\|'));
    return `| ${r.id} | ${r.words.replace(/\|/g, '\\|')} | ${by.join('<br>') || '—'} |`;
  });
  return ['# Traceability Matrix', '',
    'Generated by `make traceability` (scripts/traceability.ts) from the requirements numbered in',
    'docs/spec-functional.md and the tests that say they verify them; not to be edited by hand.', '',
    '| Requirement | What it says | Verified by |', '|---|---|---|', ...rows, ''].join('\n');
}

/** What is wrong with the requirements, the tests and the matrix of a
 *  repository at root (none when they agree), and how many requirements it
 *  has and how many sections are not yet numbered. */
export function checkTraceability(root: string): { problems: string[]; requirements: number; backlog: number } {
  const spec = fs.readFileSync(path.join(root, SPEC), 'utf8');
  const chapter = fs.readFileSync(path.join(root, CHAPTER), 'utf8');
  const { reqs, malformed, untagged } = requirements(spec);
  const { sections: secs, odd } = sections(unfenced(spec));
  const vs = verifiers(root);
  const problems: string[] = [];
  for (const h of odd) problems.push(`"${h}" is a heading of neither form: a numbered section is "## N. ", "## Na. " or "### N.N ".`);
  for (const t of malformed) problems.push(`"${t}" is not a requirement's tag: a tag is [FR-<section>.<n>].`);
  for (const u of untagged) problems.push(`"${u.words}" in section ${u.section} is no requirement: each statement of a numbered section ends in its tag.`);
  const ids = new Set<string>();
  for (const r of reqs) {
    if (ids.has(r.id)) problems.push(`${r.id} is given twice.`);
    ids.add(r.id);
    if (r.section === undefined) problems.push(`${r.id} is outside every numbered section.`);
    else if (r.section.endsWith('!')) problems.push(`${r.id} is in section ${r.section.slice(0, -1)}, so it is numbered FR-${r.section.slice(0, -1)}.<n>.`);
    else if (!vs.some((v) => v.runs && v.verifies.includes(r.id))) problems.push(`${r.id} is verified by no test.`);
  }
  for (const v of vs) for (const id of v.verifies) if (!ids.has(id)) problems.push(`${v.label} cites ${id}, which no requirement is.`);
  const backlogAt = chapter.match(/^### Sections not yet numbered \((\d+)\)$/m);
  let backlog: string[] = [];
  if (!backlogAt) problems.push(`${CHAPTER} has no "### Sections not yet numbered (<n>)".`);
  else {
    backlog = (chapter.slice(backlogAt.index! + backlogAt[0].length).split(/^#/m)[0].match(/^- .*$/gm) ?? []).map((l) => l.slice(2).trim());
    if (Number(backlogAt[1]) !== backlog.length) problems.push(`The backlog says ${backlogAt[1]} sections but lists ${backlog.length}.`);
    const text = unfenced(spec);
    for (const s of secs) {
      const numbered = reqs.some((r) => r.section === s.number);
      const listed = backlog.includes(s.title);
      if (numbered && listed) problems.push(`"${s.title}" is numbered, so it leaves the backlog.`);
      if (!numbered && !listed && plain(text.slice(s.from, s.to)) !== '') problems.push(`"${s.title}" has no requirement numbered and is not in the backlog.`);
    }
    for (const b of backlog) if (!secs.some((s) => s.title === b)) problems.push(`"${b}" in the backlog is no section of ${SPEC}.`);
  }
  const kept = fs.existsSync(path.join(root, MATRIX)) ? fs.readFileSync(path.join(root, MATRIX), 'utf8') : '';
  if (kept !== matrix(root)) problems.push(`${MATRIX} is not as generated: run make traceability.`);
  return { problems, requirements: reqs.length, backlog: backlog.length };
}
