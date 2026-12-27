// The gate over the defect register and the tests reproducing each defect
// (scripts/defects.ts; docs/pm-quality-and-change-control.md, "Defects").
import path from 'node:path';
import { checkDefects } from './defects.ts';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const { problems, entries, tests } = checkDefects(root);
console.log(`${entries} defect(s) registered, ${tests} test(s) reproducing one.`);
if (problems.length > 0) {
  for (const p of problems) console.log(`❌ ${p}`);
  process.exit(1);
}
console.log('✅ PASS: every defect has all its parts and a test that reproduces it, and every such test an entry.');
