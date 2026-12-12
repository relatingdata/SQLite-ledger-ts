// The TypeScript backend is retired from maintenance: every file of
// backend/src but the Lisp file's reader and writer (backend/src/entities/)
// must be exactly as it was when it was frozen. The fingerprint it must
// have is the one the Programmer's Manual states (docs/pm-system-overview.md,
// "frozen at fingerprint `…`"): a SHA-256 over each file's path and
// contents, in path order. New behaviour goes into
// application/application.entities, for the Erlang backend. See
// docs/pm-build-and-tooling.md, "Gates".
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = path.join(root, 'backend/src');

/** Every file under a directory, by path relative to backend/src. */
function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return full === path.join(src, 'entities') ? [] : files(full);
    return [path.relative(src, full)];
  });
}

const hash = createHash('sha256');
for (const f of files(src).sort()) hash.update(`${f}\n`).update(fs.readFileSync(path.join(src, f))).update('\n');
const fingerprint = hash.digest('hex').slice(0, 16);

if (process.argv[2] === '--print') {
  console.log(fingerprint);
  process.exit(0);
}
const manual = fs.readFileSync(path.join(root, 'docs/pm-system-overview.md'), 'utf8');
const stated = manual.match(/frozen at fingerprint `([0-9a-f]{16})`/)?.[1];
if (!stated) {
  console.log('❌ docs/pm-system-overview.md does not state the TypeScript backend\'s fingerprint ("frozen at fingerprint `…`").');
  process.exit(1);
}
if (stated !== fingerprint) {
  console.log(`❌ backend/src has changed since the TypeScript backend was frozen (fingerprint ${fingerprint}, the manual says ${stated}).`);
  console.log('   It is retired from maintenance: put the change in application/application.entities, for the Erlang backend.');
  process.exit(1);
}
console.log(`✅ The TypeScript backend is as it was frozen (${fingerprint}).`);
