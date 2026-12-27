// The defect register (docs/pm-quality-and-change-control.md, "The defect
// register") and the tests that reproduce each defect, read from a
// repository: whether they agree (scripts/check-defects.mts is the gate;
// scripts/check-defects.test.ts its tests). Test files are parsed with
// TypeScript, so comments, strings and regular expressions are what the
// language says they are (D-5).
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const PARTS = ['Found', 'Severity', 'What happened', 'Cause', 'Impact on records', 'Test', 'Fixed by', 'Status'];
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
}

/** The requirements the comment just before a statement says it verifies:
 *  only the last comment before it, so one above a test commented out or
 *  above another comment is not taken for it. */
function verifiesOf(text: string, node: ts.Node): string[] {
  const ranges = (ts.getLeadingCommentRanges(text, node.getFullStart()) ?? []).slice(-1);
  return ranges.flatMap((r) => [...text.slice(r.pos, r.end).matchAll(/Verifies:([^\n]*)/g)].flatMap((m) => m[1].match(/FR-[0-9a-z.]+\.\d+/g) ?? []));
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
          found.push({ name: named.name, file, runs: named.plain && plainTest && topLevel && !skips(options) && !skipsItself(fn),
                       verifies: verifiesOf(text, ts.isExpressionStatement(n.parent) ? n.parent : n) });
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
  entries.forEach((m, k) => {
    const id = m[1];
    if (seen.has(id)) problems.push(`${id} is entered twice.`);
    seen.add(id);
    if (id !== `D-${k + 1}`) problems.push(`${id} is out of order: D-${k + 1} was expected.`);
    const body = register.slice(m.index!, k + 1 < entries.length ? entries[k + 1].index : undefined);
    const part = (p: string) => body.match(new RegExp(`^- \\*\\*${p}:\\*\\* (.*)$`, 'm'))?.[1].trim() ?? '';
    for (const p of PARTS) if (!part(p)) problems.push(`${id} has no ${p}.`);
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
    if (status === 'open.') { if (fixedBy !== 'not yet.') problems.push(`${id} is open, so it is fixed by "not yet.".`); }
    else if (status === 'fixed.') { if (fixedBy === 'not yet.' || fixedBy.split(/\s+/).length < 3) problems.push(`${id} is fixed, so it says what fixed it.`); }
    else problems.push(`${id}'s status is not open or fixed.`);
  });
  for (const t of all) {
    const id = t.name.match(/^(D-\d+): /)?.[1];
    if (id && !seen.has(id)) problems.push(`The test "${t.name}" (${t.file}) has no entry ${id} in the register.`);
  }
  return { problems, entries: entries.length, tests: all.filter((t) => /^D-\d+: /.test(t.name)).length };
}
