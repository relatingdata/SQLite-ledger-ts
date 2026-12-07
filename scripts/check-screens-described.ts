// Fails when a screen is written by hand in a way the manual does not list.
//
// Every screen is described once in application/application.entities
// and its web page generated from it; the terminal UI draws those same
// pages (docs/pm-application-config.md, "One description, two front
// ends"). The pages still written by hand are listed there as debt, and
// this gate keeps that list true and shrinking:
// - every hand-written web page (a +page.svelte in git under
//   frontend/src/routes) is listed;
// - every listed one exists, so deleting a screen removes it from the list;
// - no route is both generated (has a Template) and hand-written;
// - a menu link (application/application.entities, Menu) is marked
//   "Not Implemented"=yes exactly when its screen's template is
//   `not-implemented`.
//
// Run via `make check-screens-described`; part of `make check-manual`.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const manual = readFileSync(join(ROOT, 'docs/pm-application-config.md'), 'utf8');

function listed(marker: string): string[] {
  const match = new RegExp(`<!-- ${marker} -->\\n([\\s\\S]*?)<!-- /${marker} -->`).exec(manual);
  if (!match) throw new Error(`docs/pm-application-config.md has no <!-- ${marker} --> list.`);
  return [...match[1].matchAll(/^- `([^`]+)`$/gm)].map((m) => m[1]);
}

const webPages = execSync('git ls-files frontend/src/routes', { cwd: ROOT, encoding: 'utf8' })
  .split('\n')
  .filter((f) => f.endsWith('/+page.svelte'))
  .map((f) => f.slice('frontend/src/routes'.length, -'/+page.svelte'.length) || '/');

// The screens the entities describe (Application/Screens, each a form
// `(<route> :Screen ...)` six spaces in, its own relations on that line or
// the lines eight spaces in below it), those with a Template or a variant
// of one, and the menu's links (`(- :"Menu Link" (Href . <route>) ...)`).
const entities = readFileSync(join(ROOT, 'application/application.entities'), 'utf8');
const templated = new Set<string>();
const stubs = new Set<string>();
const screens = new Set<string>();
let screen: string | undefined;
for (const line of entities.split('\n')) {
  const head = /^ {6}\("([^"]+)" :Screen\b/.exec(line);
  if (head) (screen = head[1]), screens.add(screen);
  else if (!line.startsWith('        ')) screen = undefined;
  if (!screen || !(head || /^ {8}\(/.test(line))) continue;
  const template = /\(Template \. ([^\s()]+)\)/.exec(line);
  if (template || /\("Variant Of" > /.test(line)) templated.add(screen);
  if (template?.[1] === 'not-implemented') stubs.add(screen);
}
const menuLinks = [...entities.matchAll(/:"Menu Link"((?:\s*\((?:[^()"]|"(?:[^"\\]|\\.)*")*\))*)/g)].map((m) => ({
  href: (/\(Href \. "?([^\s")]+)"?\)/.exec(m[1])?.[1] ?? '').replace(/\?.*$/, ''),
  flagged: /\("Not Implemented" \. yes\)/.test(m[1]),
}));

const failures: string[] = [];
for (const link of menuLinks) {
  if (!screens.has(link.href)) continue;
  if (link.flagged && !stubs.has(link.href)) failures.push(`Menu link ${link.href} is marked "Not Implemented" in the Menu, but its screen is built: remove the flag.`);
  if (!link.flagged && stubs.has(link.href)) failures.push(`Menu link ${link.href} leads to a not-implemented screen: mark it "Not Implemented"=yes in the Menu.`);
}
const compare = (what: string, actual: string[], list: string[]) => {
  for (const a of actual) if (!list.includes(a)) failures.push(`${what} ${a} is written by hand but not listed in docs/pm-application-config.md: describe it in application/application.entities instead.`);
  for (const l of list) if (!actual.includes(l)) failures.push(`${what} ${l} is listed in docs/pm-application-config.md but no longer exists: remove it from the list.`);
};
compare('Web page', webPages, listed('hand-written-web'));
for (const page of webPages) if (templated.has(page)) failures.push(`Web page ${page} is both generated and written by hand.`);

if (failures.length > 0) {
  for (const f of failures) console.log(`❌ ${f}`);
  process.exit(1);
}
console.log(`✅ PASS: ${webPages.length} hand-written web pages, all listed; ${templated.size} screens described in the entities.`);
