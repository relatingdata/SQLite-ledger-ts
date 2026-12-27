// The gate over the requirements of the Functional Specification and the
// tests that verify them, and the traceability matrix; with --write, the
// matrix written first (`make traceability`). See scripts/traceability.ts and
// docs/pm-quality-and-change-control.md, "Requirements and their tests".
import fs from 'node:fs';
import path from 'node:path';
import { checkTraceability, matrix, MATRIX } from './traceability.ts';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
if (process.argv.includes('--write')) fs.writeFileSync(path.join(root, MATRIX), matrix(root));
const { problems, requirements, backlog } = checkTraceability(root);
console.log(`${requirements} requirement(s) numbered; ${backlog} section(s) not yet numbered.`);
if (problems.length > 0) {
  for (const p of problems) console.log(`❌ ${p}`);
  process.exit(1);
}
console.log('✅ PASS: every requirement numbered is verified by a test, every test cites only requirements there are, and the matrix is as generated.');
