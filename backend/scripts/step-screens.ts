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

/** The selector of a generated screen's field, as the generator draws it:
 * an input (a textarea) by its placeholder, else the select or input of
 * the fieldset its label heads. A field names its screen by route (the
 * Screens of application/application.entities) and its field by Name. */
export function screenFieldSelector(route: string, fieldName: string, entitiesFile: string = join(__dirname, '../../application/application.entities')): string {
  if (!loaded.has(entitiesFile)) {
    const read = new Store(':memory:');
    loadEntitiesText(read, readFileSync(entitiesFile, 'utf-8'));
    loaded.set(entitiesFile, read);
  }
  const store = loaded.get(entitiesFile)!;
  const value = (id: number, relation: string) => {
    const r = store.child(id, relation);
    return r?.relation ? store.get(r.relation).name : undefined;
  };
  const fieldsOf = (id: number): number[] => store.children(id).flatMap((c) => (value(c.id, 'Kind') === 'Field' ? [c.id] : []).concat(fieldsOf(c.id)));
  const screens = store.child(store.child(store.child(null, 'Root')!.id, 'Application')!.id, 'Screens')!;
  const screen = store.child(screens.id, route);
  if (!screen) throw new Error(`No generated screen at ${route} for its field ${fieldName}`);
  const named = fieldsOf(screen.id).filter((id) => value(id, 'Name') === fieldName);
  if (named.length !== 1) throw new Error(`The screen at ${route} has ${named.length} fields named ${fieldName}`);
  const field = named[0];
  const control = value(field, 'Control') ?? (value(field, 'Choices') ? 'select' : 'text');
  const placeholder = value(field, 'Placeholder');
  if (placeholder !== undefined) return `${control === 'textarea' ? 'textarea' : 'input'}[placeholder='${placeholder}']`;
  return `fieldset:has(> legend:text-is('${value(field, 'Label')}')) ${control === 'select' ? 'select' : 'input'}`;
}
const loaded = new Map<string, Store>();

/** The step screens: shared-fixtures/steps.entities (docs/pm-testing-e2e.md,
 * "The step screens"), each with its fields in order; a field that names
 * its screen's field (`Field`) has that field's selector. */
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
      .map((c, i) => ({ position: i + 1, field_name: value(c.id, 'Name'), field_selector: value(c.id, 'Field') ? screenFieldSelector(value(s.id, 'Path'), value(c.id, 'Field')) : value(c.id, 'Selector'), field_type: value(c.id, 'Type') || 'text' }));
    screens.set(s.name, { screen_name: s.name, screen_kind: value(s.id, 'Mode') || 'data', ui_path: value(s.id, 'Path'), open_selector: value(s.id, 'Opens'), api_function: value(s.id, 'Call'), submit_selector: value(s.id, 'Submits'), check: value(s.id, 'Check'), fields });
  }
  return screens;
}
