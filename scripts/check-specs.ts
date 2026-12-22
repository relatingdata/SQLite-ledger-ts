// Fails when the two specifications leave out something the system has.
//
// docs/spec-functional.md says what the system does, and must name every
// route (`/route`) and every posting rule (`rule`). docs/spec-implementation.md
// says how it is built, and must name every call (`call`), Makefile target
// (`target`), kind and posting rule. The names are read from
// application/application.entities and the Makefile, so a new screen, rule,
// call, kind or target cannot be added without its specification
// (docs/pm-build-and-tooling.md, "Gates").
//
// Run via `make check-specs`; part of `make check-manual`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8');

const entities = read('application/application.entities');
const makefile = read('Makefile');
const functional = read('docs/spec-functional.md');
const implementation = read('docs/spec-implementation.md');

const section = (name: string): string => {
  const start = entities.indexOf(`\n    (${name}\n`);
  if (start < 0) throw new Error(`application/application.entities has no ${name} section.`);
  const rest = entities.slice(start + 1);
  const end = rest.slice(1).search(/\n {4}\(/);
  return end < 0 ? rest : rest.slice(0, end + 1);
};
const names = (text: string, kind: string): string[] =>
  [...text.matchAll(new RegExp(`^ {6}\\(("[^"]+"|[A-Za-z][\\w-]*) :${kind}\\b`, 'gm'))].map((m) =>
    m[1].replace(/"/g, ''),
  );

const routes = names(section('Screens'), 'Screen');
const postings = names(section('Postings'), 'Posting');
const calls = names(section('Calls'), 'Call');
const kinds = [...section('Kinds').matchAll(/^ {6}\(("[^"]+"|[A-Za-z][\w-]*)/gm)].map((m) => m[1].replace(/"/g, ''));
const targets = [...new Set([...makefile.matchAll(/^([a-z][a-z0-9-]*):/gm)].map((m) => m[1]))];

const ticked = (doc: string, name: string): boolean => doc.includes('`' + name + '`');
const word = (doc: string, name: string): boolean =>
  // A name may be broken over two lines of a paragraph.
  new RegExp(`(^|[^\\w-])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\w-])`).test(doc.replace(/\s+/g, ' '));

const missing: string[] = [];
const need = (what: string, doc: string, docName: string, list: string[], found: (d: string, n: string) => boolean) => {
  const absent = list.filter((n) => !found(doc, n));
  for (const n of absent) missing.push(`${docName}: ${what} ${n}`);
  console.log(`${docName}: ${list.length - absent.length} of ${list.length} ${what}s named.`);
};

need('route', functional, 'docs/spec-functional.md', routes, ticked);
need('posting rule', functional, 'docs/spec-functional.md', postings, ticked);
need('call', implementation, 'docs/spec-implementation.md', calls, ticked);
need('Makefile target', implementation, 'docs/spec-implementation.md', targets, ticked);
need('kind', implementation, 'docs/spec-implementation.md', kinds, word);
need('posting rule', implementation, 'docs/spec-implementation.md', postings, word);

if (missing.length > 0) {
  console.error(missing.join('\n'));
  console.error(`\n${missing.length} name(s) missing from the specifications.`);
  process.exit(1);
}
console.log('✅ PASS: the specifications name every route, posting rule, call, Makefile target and kind.');
