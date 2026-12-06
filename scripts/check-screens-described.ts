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
// - a menu link (backend/src/db-seed.ts) is marked notImplemented exactly
//   when its screen's template is `not-implemented`.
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

// The routes the entities describe with a Template: one line per screen,
// `   "<route>" :Screen ... Template=<name>`, or a variant of one.
const entities = readFileSync(join(ROOT, 'application/application.entities'), 'utf8');
const templated = new Set<string>();
for (const line of entities.split('\n')) {
  const m = /^ {3}"([^"]+)" :Screen .*(Template=|"Variant Of">)/.exec(line);
  if (m) templated.add(m[1]);
}

const stubs = new Set<string>();
const screens = new Set<string>();
for (const line of entities.split('\n')) {
  const m = /^ {3}"([^"]+)" :Screen /.exec(line);
  if (!m) continue;
  screens.add(m[1]);
  if (/Template=not-implemented\b/.test(line)) stubs.add(m[1]);
}
const seed = readFileSync(join(ROOT, 'backend/src/db-seed.ts'), 'utf8');
const menuLinks = [...seed.matchAll(/href: '([^']+)'(, notImplemented: true)?/g)].map((m) => ({ href: m[1], flagged: m[2] !== undefined }));

const failures: string[] = [];
for (const link of menuLinks) {
  if (!screens.has(link.href)) continue;
  if (link.flagged && !stubs.has(link.href)) failures.push(`Menu link ${link.href} is marked notImplemented in backend/src/db-seed.ts, but its screen is built: remove the flag.`);
  if (!link.flagged && stubs.has(link.href)) failures.push(`Menu link ${link.href} leads to a not-implemented screen: mark it notImplemented in backend/src/db-seed.ts.`);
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
