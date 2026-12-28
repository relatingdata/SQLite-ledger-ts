// The defect register (docs/pm-quality-and-change-control.md, "The defect
// register") and the tests that reproduce each defect, read from a
// repository: whether they agree (scripts/check-defects.mts is the gate;
// scripts/check-defects.test.ts its tests). Test files are parsed with
// TypeScript, so comments, strings and regular expressions are what the
// language says they are (D-5).
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const NOTICES = 'docs/notices.md';
const PARTS = ['Found', 'Severity', 'What happened', 'Cause', 'Impact on records', 'Test', 'Fixed by', 'Reported by', 'Reporter told', 'How to verify', 'Verified by', 'Notice', 'Status'];
/** Where a defect's test may be: the unit test files. */
export const TEST_DIRS = ['backend/test', 'backend/scripts', 'frontend/test', 'scripts'];

/** A test, or something that looks like one, found in a test file. */
export interface Found {
  /** Its name, or the start of a name it builds from parts. */
  name: string;
  file: string;
  /** A plain `test('<name>', …)` at the top of its file, never skipped:
   *  the only way a defect's test counts as there and run. */
  runs: boolean;
  /** The requirements its comment says it verifies (`// Verifies: FR-…`,
   *  just before it; scripts/traceability.ts). */
  verifies: string[];
  /** Whether its function does nothing: no statement at all. */
  empty: boolean;
  /** Whether `test` is node:test's own: imported from it, and not declared
   *  again in the file. */
  nodeTest: boolean;
  /** The lines (from 1) of its citation. */
  citedOn: number[];
  /** What is wrong with its citation, when something is. */
  miscited?: string;
}

/** A requirement's identifier: FR-, its section (a number, a letter or a
 *  .number after it), then .n; no number begins with 0. */
export const ID = 'FR-[1-9]\\d*[a-z]?(?:\\.[1-9]\\d*)?\\.[1-9]\\d*';
const LIST = new RegExp(`^\\s*${ID}(?:\\s*,\\s*${ID})*\\s*(,?)\\s*$`);

/** A citation read from comment lines, each without its comment mark: the
 *  line `Verifies: FR-…, FR-…`, continued on the next lines while one ends
 *  in a comma; the lines it took (indexes into lines), and what is wrong
 *  with it, if anything. `label` is the word before the colon. */
export function citation(lines: string[], label = 'Verifies'): { ids: string[]; took: number[]; wrong?: string } | undefined {
  const at = lines.findIndex((l) => new RegExp(`^\\s*${label}:`).test(l));
  if (at < 0) return undefined;
  const ids: string[] = [];
  const took: number[] = [];
  let rest = lines[at].replace(new RegExp(`^\\s*${label}:`), '');
  for (let k = at; ; ) {
    took.push(k);
    const m = rest.match(LIST);
    if (!m) return { ids, took, wrong: `"${lines[k].trim()}" is not a list of requirements: ${label}: FR-<section>.<n>, …` };
    ids.push(...rest.split(',').map((x) => x.trim()).filter((x) => x !== ''));
    if (m[1] !== ',') return { ids, took };
    k += 1;
    if (k >= lines.length) return { ids, took, wrong: `The citation ends in a comma with nothing after it.` };
    rest = lines[k];
  }
}

/** The run of // line comments just before a statement (no blank line
 *  between them, nor between the last and the statement). */
function commentBlock(text: string, node: ts.Node): { lines: string[]; first: number }[] {
  const ranges = ts.getLeadingCommentRanges(text, node.getFullStart()) ?? [];
  const block: ts.CommentRange[] = [];
  let next = node.getStart();
  for (let k = ranges.length - 1; k >= 0; k--) {
    const r = ranges[k];
    if (r.kind !== ts.SyntaxKind.SingleLineCommentTrivia || (text.slice(r.end, next).match(/\n/g) ?? []).length !== 1 || /\S/.test(text.slice(r.end, next))) break;
    block.unshift(r);
    next = r.pos;
  }
  if (block.length === 0) return [];
  const lineOf = (pos: number) => text.slice(0, pos).split('\n').length;
  return [{ lines: block.map((r) => text.slice(r.pos + 2, r.end)), first: lineOf(block[0].pos) }];
}

/** The lines (from 1) on which a comment of a file says `Verifies:`: every
 *  comment before or after a node of the parsed file, so text in a string
 *  or a template is not taken for one. */
export function citingLines(file: string, text: string): number[] {
  const kind = /\.m?js$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const seen = new Set<number>();
  const out: number[] = [];
  const take = (rs: ts.CommentRange[] | undefined) => {
    for (const r of rs ?? []) {
      if (seen.has(r.pos)) continue;
      seen.add(r.pos);
      const first = text.slice(0, r.pos).split('\n').length;
      text.slice(r.pos, r.end).split('\n').forEach((l, k) => { if (/Verifies:/.test(l)) out.push(first + k); });
    }
  };
  const visit = (n: ts.Node): void => {
    take(ts.getLeadingCommentRanges(text, n.pos));
    take(ts.getTrailingCommentRanges(text, n.end));
    n.getChildren(source).forEach(visit);
  };
  visit(source);
  return out;
}

/** Whether a file's `test` is node:test's: imported from it and not
 *  declared again at its top. */
function ownTest(source: ts.SourceFile): boolean {
  let imported = false;
  let declared = false;
  for (const st of source.statements) {
    if (ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier) && st.moduleSpecifier.text === 'node:test') {
      const b = st.importClause?.namedBindings;
      if (b && ts.isNamedImports(b) && b.elements.some((e) => e.name.text === 'test' && (e.propertyName?.text ?? 'test') === 'test')) imported = true;
    } else if (ts.isFunctionDeclaration(st) && st.name?.text === 'test') declared = true;
    else if (ts.isVariableStatement(st) && st.declarationList.declarations.some((d) => ts.isIdentifier(d.name) && d.name.text === 'test')) declared = true;
    else if (ts.isImportDeclaration(st) && st.importClause?.namedBindings && ts.isNamedImports(st.importClause.namedBindings)
             && st.importClause.namedBindings.elements.some((e) => e.name.text === 'test')) declared = true;
  }
  return imported && !declared;
}

/** Whether a test's function has no statement. */
function emptyFn(fn: ts.Expression | undefined): boolean {
  if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) return false;
  return ts.isBlock(fn.body) && fn.body.statements.length === 0;
}

/** The requirements the comments just before a statement say it verifies,
 *  the lines they are on, and what is wrong with the citation: the citation
 *  is the last of the run of line comments touching the statement, so one
 *  parted from it by a blank line, another comment or a test commented out
 *  is not taken for it. */
function verifiesOf(text: string, node: ts.Node): { ids: string[]; lines: number[]; wrong?: string } {
  const [block] = commentBlock(text, node);
  const c = block && citation(block.lines);
  if (!c) return { ids: [], lines: [] };
  const lines = c.took.map((k) => block.first + k);
  // Last, so a test commented out, or a note, between it and its test is not passed over.
  if (!c.wrong && c.took[c.took.length - 1] !== block.lines.length - 1) return { ids: [], lines, wrong: 'A Verifies: is the last comment before its test: a note goes above it.' };
  return { ids: c.ids, lines, wrong: c.wrong };
}

/** The name a call gives its test: the text of a plain string, or the start
 *  of one joined from parts, which is never plain. */
function nameOf(arg: ts.Expression | undefined): { name: string; plain: boolean } | undefined {
  if (!arg) return undefined;
  if (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) return { name: arg.text, plain: true };
  if (ts.isTemplateExpression(arg)) return { name: arg.head.text, plain: false };
  if (ts.isBinaryExpression(arg) && arg.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = nameOf(arg.left);
    return left && { name: left.name, plain: false };
  }
  if (ts.isParenthesizedExpression(arg)) return nameOf(arg.expression);
  return undefined;
}

/** Whether an options object skips its test or leaves it to do: any skip or
 *  todo that is not the literal false. */
function skips(options: ts.Expression | undefined): boolean {
  if (!options) return false;
  if (!ts.isObjectLiteralExpression(options)) return true;
  return options.properties.some((p) => {
    const key = p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? p.name.text : '';
    if (key !== 'skip' && key !== 'todo') return ts.isSpreadAssignment(p);
    return !(ts.isPropertyAssignment(p) && p.initializer.kind === ts.SyntaxKind.FalseKeyword);
  });
}

/** Whether a test's function skips itself, or leaves itself to do, from inside. */
function skipsItself(fn: ts.Expression | undefined): boolean {
  if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) return false;
  const param = fn.parameters[0]?.name;
  if (!param || !ts.isIdentifier(param)) return false;
  let found = false;
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ts.isIdentifier(n.expression.expression)
        && n.expression.expression.text === param.text && ['skip', 'todo'].includes(n.expression.name.text)) found = true;
    ts.forEachChild(n, visit);
  };
  visit(fn.body);
  return found;
}

/** Every test-like call in a file: test, it or describe, with .skip, .todo
 *  or .only or none, at any depth. */
export function testsIn(file: string, text: string): Found[] {
  const kind = /\.m?js$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const found: Found[] = [];
  const nodeTest = ownTest(source);
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n)) {
      const callee = n.expression;
      const base = ts.isIdentifier(callee) ? callee : ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression) ? callee.expression : undefined;
      if (base && ['test', 'it', 'describe'].includes(base.text)) {
        const named = nameOf(n.arguments[0]);
        if (named) {
          const plainTest = ts.isIdentifier(callee) && callee.text === 'test';
          const topLevel = ts.isExpressionStatement(n.parent) && ts.isSourceFile(n.parent.parent);
          const options = n.arguments.length >= 3 ? n.arguments[1] : undefined;
          const fn = n.arguments[n.arguments.length - 1];
          const cited = verifiesOf(text, ts.isExpressionStatement(n.parent) ? n.parent : n);
          found.push({ name: named.name, file, runs: named.plain && plainTest && topLevel && !skips(options) && !skipsItself(fn),
                       verifies: cited.ids, citedOn: cited.lines, miscited: cited.wrong, empty: emptyFn(fn), nodeTest });
        }
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(source);
  return found;
}

/** Every test-like call in the test files of a repository. */
export function tests(root: string): Found[] {
  const found: Found[] = [];
  for (const d of TEST_DIRS) {
    const dir = path.join(root, d);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!/\.test\.(ts|mts|js|mjs)$/.test(f)) continue;
      found.push(...testsIn(`${d}/${f}`, fs.readFileSync(path.join(dir, f), 'utf8')));
    }
  }
  return found;
}

/** A day at the start of a text, "28 December 2026", as yyyy-mm-dd, or
 *  undefined when there is none or it is no day. */
function day(text: string): string | undefined {
  const m = text.trim().match(/^(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})\b/);
  if (!m) return undefined;
  const month = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].indexOf(m[2]) + 1;
  const d = new Date(Date.UTC(Number(m[3]), month - 1, Number(m[1])));
  if (d.getUTCDate() !== Number(m[1])) return undefined;
  return d.toISOString().slice(0, 10);
}

/** What is wrong with the notices (docs/notices.md) against the register:
 *  each defect fixed is in the notice its entry names and in no other, no
 *  open one is in any, each defect a notice lists is one, and each
 *  emergency fix notice is issued once, with all its parts. */
function checkNotices(root: string, noticed: { id: string; notice: string }[], ids: Set<string>, open: Set<string>): string[] {
  const file = path.join(root, NOTICES);
  if (!fs.existsSync(file)) return [`${NOTICES} is not there.`];
  const problems: string[] = [];
  const text = fs.readFileSync(file, 'utf8');
  const lists = new Map<string, string[]>();
  for (const sec of text.split(/^(?=##+ )/m)) {
    const efn = sec.match(/^### (EFN-\d+): /);
    const update = sec.match(/^## (Changes in the next general update|General update (\S+))\s*$/m);
    if (efn) {
      if (lists.has(efn[1])) problems.push(`${efn[1]} is issued twice.`);
      for (const p of ['Issued', 'Defects', 'What happened', 'What to do']) if (!new RegExp(`^- \\*\\*${p}:\\*\\* \\S`, 'm').test(sec)) problems.push(`${efn[1]} has no ${p}.`);
      const line = sec.match(/^- \*\*Defects:\*\* (.*)$/m)?.[1].trim() ?? '';
      if (line && !/^D-\d+(, D-\d+)*\.$/.test(line)) problems.push(`${efn[1]}'s Defects is not a list of defects, as "D-2, D-6.".`);
      lists.set(efn[1], line.match(/D-\d+/g) ?? []);
    } else if (update) lists.set(update[2] ? `general update ${update[2]}` : 'the next general update', sec.match(/^- (D-\d+):/gm)?.map((l) => l.slice(2, -1)) ?? []);
  }
  for (const { id, notice } of noticed) {
    const listed = lists.get(notice);
    if (listed === undefined) problems.push(`${notice === 'the next general update' ? 'The changes of the next general update are' : `${notice} is`} not in ${NOTICES}.`);
    else if (!listed.includes(id)) problems.push(notice.startsWith('EFN-') ? `${id} is not among the defects of ${notice} in ${NOTICES}.` : `${id} is not listed in the changes of ${notice} in ${NOTICES}.`);
    for (const [other, l] of lists) if (other !== notice && l.includes(id)) problems.push(`${id} is in another notice than its own: ${other}.`);
  }
  for (const [n, l] of lists) for (const id of l) {
    if (!ids.has(id)) problems.push(`${NOTICES} lists ${id}, which is no defect (in ${n}).`);
    else if (open.has(id)) problems.push(`${id} is open, so no notice lists it (${n} does).`);
  }
  return problems;
}

/** What is wrong with the register and the tests of a repository at root: its
 *  problems (none when they agree), and how many entries and D tests it has. */
export function checkDefects(root: string): { problems: string[]; entries: number; tests: number } {
  const chapter = fs.readFileSync(path.join(root, 'docs/pm-quality-and-change-control.md'), 'utf8');
  const register = chapter.slice(chapter.indexOf('## The defect register'));
  const all = tests(root);
  const problems: string[] = [];
  for (const h of register.matchAll(/^### D-.*$/gm)) if (!/^### D-\d+: \S/.test(h[0])) problems.push(`"${h[0]}" is not an entry: an entry's heading is "### D-<n>: <what happened>".`);
  const entries = [...register.matchAll(/^### (D-\d+): (.*)$/gm)];
  const seen = new Set<string>();
  const noticed: { id: string; notice: string }[] = [];
  const open = new Set<string>();
  entries.forEach((m, k) => {
    const id = m[1];
    if (seen.has(id)) problems.push(`${id} is entered twice.`);
    seen.add(id);
    if (id !== `D-${k + 1}`) problems.push(`${id} is out of order: D-${k + 1} was expected.`);
    const body = register.slice(m.index!, k + 1 < entries.length ? entries[k + 1].index : undefined);
    const part = (p: string) => body.match(new RegExp(`^- \\*\\*${p}:\\*\\* (.*)$`, 'm'))?.[1].trim() ?? '';
    for (const p of PARTS) if (!part(p)) problems.push(`${id} has no ${p}.`);
    for (const p of PARTS) if ((body.match(new RegExp(`^- \\*\\*${p}:\\*\\* `, 'gm')) ?? []).length > 1) problems.push(`${id} has ${p} twice.`);
    const found = day(part('Found'));
    const test = part('Test').match(/^`([^`]+)` \(`([^`]+)`\)(.*)$/);
    if (!test) problems.push(`${id}'s Test does not name a test and its file: \`<name>\` (\`<file>\`).`);
    else {
      const [, name, file, rest] = test;
      if (!name.startsWith(`${id}: `)) problems.push(`${id}'s test is not named "${id}: ...".`);
      const there = all.filter((t) => t.name === name && t.file === file);
      if (there.length === 0) problems.push(`${id}'s test is not in ${file}: ${name}`);
      else if (!there.some((t) => t.runs)) problems.push(`${id}'s test is not a plain test('…', …) at the top of ${file} that always runs: ${name}`);
      if (!/\bseen to fail\b/.test(rest) || /\b(not|never)\b[^.;]*\bseen to fail\b/i.test(rest)) problems.push(`${id}'s Test does not say how it was seen to fail.`);
    }
    const severity = part('Severity');
    if (!['critical.', 'major.', 'minor.'].includes(severity)) problems.push(`${id}'s severity is not critical, major or minor.`);
    const status = part('Status');
    const fixedBy = part('Fixed by');
    const told = part('Reporter told');
    const verified = part('Verified by');
    const notice = part('Notice');
    const reporter = part('Reported by').replace(/[.,;:(].*$/, '').trim();
    const developer = /\bdeveloper\b/i.test(reporter);
    if (status === 'open.') {
      open.add(id);
      if (fixedBy !== 'not yet.') problems.push(`${id} is open, so it is fixed by "not yet.".`);
      if (told !== 'not yet.' || verified !== 'not yet.' || notice !== 'not yet.') problems.push(`${id} is open, so its reporter is told nothing yet, it is verified by "not yet." and its notice is "not yet.".`);
    } else if (status === 'fixed.' || status === 'closed.') {
      if (fixedBy === 'not yet.' || fixedBy.split(/\s+/).length < 3) problems.push(`${id} is ${status.slice(0, -1)}, so it says what fixed it.`);
      if (told === 'not yet.') problems.push(`${id} is ${status.slice(0, -1)}, so its reporter is told of the fix: when, and how.`);
      else {
        const toldOn = day(told);
        if (!toldOn) problems.push(`${id}'s Reporter told does not start with a day, as "28 December 2026, by …".`);
        else if (found && toldOn < found) problems.push(`${id}'s reporter was told before it was found.`);
      }
      if (part('How to verify').split(/\s+/).length < 3) problems.push(`${id}'s How to verify does not say how: steps its reporter can follow.`);
      if (status === 'fixed.' && verified !== 'not yet.') problems.push(`${id} is fixed, so it is not yet verified, or it is closed.`);
      if (status === 'closed.') {
        const who = verified.split(',')[0].trim();
        const on = day(verified.slice(verified.indexOf(',') + 1));
        if (verified === 'not yet.') problems.push(`${id} is closed, so it is verified: "<who>, <day>: <what they did>".`);
        else if (!on || !/:\s+\S/.test(verified)) problems.push(`${id}'s Verified by does not start with who and a day: "<who>, 28 December 2026: <what they did>".`);
        else {
          if (found && on < found) problems.push(`${id} was verified before it was found.`);
          if (developer) { if (who !== 'the owner') problems.push(`${id}: the developer found it, so it is verified by the owner, not by whoever fixed it.`); }
          else if (who !== reporter) problems.push(`${id} is verified by its reporter, ${reporter}.`);
          if (/review/i.test(who)) {
            const record = verified.match(/\bdocs\/reviews\/[\w.-]+\.md\b/)?.[0];
            if (!record) problems.push(`${id} is verified by a reviewer, so it names the review's record under docs/reviews/.`);
            else if (!fs.existsSync(path.join(root, record))) problems.push(`${id}'s verification names ${record}, which is not there.`);
          }
        }
      }
      const n = notice.match(/^(EFN-\d+|the next general update|general update \S+)\.$/)?.[1];
      if (!n) problems.push(`${id}'s notice is not EFN-<n>, the next general update or general update <version>.`);
      else {
        if (severity === 'critical.' && !n.startsWith('EFN-')) problems.push(`${id} is critical, so its notice is an emergency fix notice, EFN-<n>.`);
        if (severity !== 'critical.' && n.startsWith('EFN-')) problems.push(`An emergency fix notice is for a critical defect: ${id} is ${severity.slice(0, -1)}.`);
        noticed.push({ id, notice: n });
      }
    } else problems.push(`${id}'s status is not open, fixed or closed.`);
  });
  problems.push(...checkNotices(root, noticed, seen, open));
  for (const t of all) {
    const id = t.name.match(/^(D-\d+): /)?.[1];
    if (id && !seen.has(id)) problems.push(`The test "${t.name}" (${t.file}) has no entry ${id} in the register.`);
  }
  return { problems, entries: entries.length, tests: all.filter((t) => /^D-\d+: /.test(t.name)).length };
}
