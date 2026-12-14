// The step screens (docs/pm-testing-e2e.md, "The step screens"): each
// screen a step names, how the browser and the terminal reach it, the
// call that does it over the API, its fields in order, and the check its
// steps make. Read from shared-fixtures/steps.entities.

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { Store } from '../entities/store.js';
import { loadEntitiesText } from '../entities/entities-text.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export interface ScreenField {
  position: number;
  field_name: string;
  field_selector: string;
  field_type: string;
}

export interface Screen {
  screen_name: string;
  screen_kind: string; // 'session' | 'data' (default) | 'api' (no browser form: runs through the API on every path) | 'ui' (a browser gesture or check)
  ui_path: string;
  open_selector: string;
  api_function: string;
  submit_selector: string;
  check: string; // the check its steps make unless a row names another
  fields: ScreenField[];
}

/** The step screens: shared-fixtures/steps.entities (docs/pm-testing-e2e.md,
 * "The step screens"), each with its fields in order. */
export function loadScreens(file: string = join(__dirname, '../../shared-fixtures/steps.entities')): Map<string, Screen> {
  const store = new Store(':memory:');
  loadEntitiesText(store, readFileSync(file, 'utf-8'));
  const value = (id: number, relation: string) => {
    const r = store.child(id, relation);
    return r?.relation ? store.get(r.relation).name : '';
  };
  const steps = store.child(store.child(store.child(null, 'Root')!.id, 'Application')!.id, 'Steps');
  const screens = new Map<string, Screen>();
  for (const s of steps ? store.children(steps.id) : []) {
    const fields = store
      .children(s.id)
      .filter((c) => value(c.id, 'Kind') === 'Field')
      .sort((x, y) => (x.name < y.name ? -1 : x.name > y.name ? 1 : 0))
      .map((c, i) => ({ position: i + 1, field_name: value(c.id, 'Name'), field_selector: value(c.id, 'Selector'), field_type: value(c.id, 'Type') || 'text' }));
    screens.set(s.name, { screen_name: s.name, screen_kind: value(s.id, 'Mode') || 'data', ui_path: value(s.id, 'Path'), open_selector: value(s.id, 'Opens'), api_function: value(s.id, 'Call'), submit_selector: value(s.id, 'Submits'), check: value(s.id, 'Check'), fields });
  }
  return screens;
}
