#!/usr/bin/env bun
// The core's three tables, enforced: every CREATE TABLE the project's own
// code can run is found, and the build fails unless each is entities,
// journal or journal_line (core/core.erl; backend/entities/store.ts, the
// entities tooling's in-memory store, has the same).
// Tracked files only (git ls-files), so scratch files never count.
// Documented in docs/pm-build-and-tooling.md, "The three tables".
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PERMANENT = new Set(['entities', 'journal', 'journal_line']);

const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf-8' }).split('\n').filter(Boolean);
const schemaFiles = tracked.filter(
  (f) => f.endsWith('.sql') || f.endsWith('.erl') || (f.endsWith('.ts') && f.startsWith('backend/entities/'))
);

const found: { name: string; file: string }[] = [];
for (const file of schemaFiles) {
  const text = fs.readFileSync(path.join(root, file), 'utf-8');
  for (const m of text.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(?!IF\b)([A-Za-z_]\w*)/g)) found.push({ name: m[1], file });
}

const problems: string[] = [];
for (const t of found) {
  if (PERMANENT.has(t.name)) continue;
  problems.push(`${t.name} (${t.file})`);
}

const byName = new Map<string, Set<string>>();
for (const t of found) byName.set(t.name, (byName.get(t.name) ?? new Set()).add(t.file));
console.log('Tables the code creates:');
for (const [name, files] of [...byName].sort()) console.log(`  - ${name}: ${[...files].sort().join(', ')}`);

if (problems.length > 0) {
  console.error(`\n❌ FAIL: tables other than entities, journal and journal_line:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log('\n✅ PASS: only entities, journal and journal_line.');
