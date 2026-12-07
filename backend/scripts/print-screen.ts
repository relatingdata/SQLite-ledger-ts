// Prints screens' configuration as it is written in
// application/application.entities: each screen's form, (ROUTE :Screen
// ...), with everything under it (variants unresolved).
//
//   print-screen.ts <file.entities> <route> ...
//
// Run via `make print-screen SCREENS="/arap/cash-sale /arap/ar-sale"`.
import { readFileSync } from 'fs';
import { Store } from '../src/core/store.js';
import { loadEntitiesText, dumpEntitiesText } from '../src/entities/entities-text.js';

const [file, ...routes] = process.argv.slice(2);
if (!file || routes.length === 0) throw new Error('Usage: print-screen.ts <file.entities> <route> ...');
const store = new Store(':memory:');
loadEntitiesText(store, readFileSync(file, 'utf-8'));
const root = store.child(null, 'Root')!;
const screens = store.child(store.child(root.id, 'Application')!.id, 'Screens')!;
for (const route of routes) {
  const screen = store.child(screens.id, route);
  process.stdout.write(screen ? dumpEntitiesText(store, screen) : `; No screen ${route}\n`);
}
