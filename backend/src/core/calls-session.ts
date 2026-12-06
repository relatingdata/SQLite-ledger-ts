// The core's frontend API: signing in, the session (business, ledger),
// the user's own settings, languages and translations, and the menu.
// The replies are in the shape the frontend's API module reads
// (frontend/src/lib/api.ts). Docs: docs/pm-core-middleware.md, "The
// frontend API".

import { randomBytes } from 'crypto';
import { csvField } from '../../../shared-fixtures/csv.js';
import { GLOBAL_BUSINESS, NotFound, Refused, type Instance } from './core.js';
import type { Node } from './store.js';
import * as ops from './ops.js';
import { hashPassword, verifyPassword } from '../password.js';
import { isRecording, startRecording, stopRecording } from '../recording.js';
import { type CoreCall, type Session, Unauthorised, sessions, openCore, instance } from './context.js';

/** A list of strings in one field, as the frontend decodes it. */
export function encodeList(values: string[]): string {
  return values.map(csvField).join(',');
}

/** The signed-in user's own entity, in the Global Business. */
function globalUser(user: string): { inst: Instance; node: Node } {
  const inst = instance(user, GLOBAL_BUSINESS, 'Actual');
  return { inst, node: inst.user };
}

const PAGE_SIZE = 'Page Size';
const NUMBER_FORMAT = 'Number Format';
const DATE_FORMAT = 'Date Format';

/** The user's row as login reports it: token, id, name, roles, page size,
 * number format, date format. */
function userRow(token: string, user: string): string[] {
  const { inst, node } = globalUser(user);
  const value = (r: string) => inst.core.value(node.id, r);
  return [token, String(node.id), user, encodeList(ops.userRoles(inst, user)), value(PAGE_SIZE) ?? '50', value(NUMBER_FORMAT) ?? '1,234.56', value(DATE_FORMAT) ?? 'YYYY-MM-DD'];
}

function setOwn(s: Session, relation: string, text: string): void {
  const { inst, node } = globalUser(s.user);
  inst.store.tx(() => inst.core.relate(node.id, relation, text, inst.id));
}

/** The business's word for a concept in a language: the business's own
 * vocabulary first, then the application's. */
function translations(language: string, business: string | undefined, user: string | undefined): Record<string, string> {
  const core = openCore();
  const out: Record<string, string> = {};
  const read = (vocabulary: Node | undefined) => {
    for (const word of vocabulary ? core.things(vocabulary.id, 'Word') : []) {
      const text = core.value(word.id, `Translation: ${language}`);
      if (text) out[word.name] = text;
    }
  };
  read(core.store.child(core.at(['Application']).id, 'Vocabulary'));
  if (business && user) {
    try {
      const inst = instance(user, business, 'Actual');
      read(inst.existingBranch('Vocabulary'));
    } catch (err) {
      if (!(err instanceof NotFound)) throw err;
    }
  }
  return out;
}

function languages(): Node[] {
  const core = openCore();
  return core.things(core.at(['Application', 'Languages']).id, 'Language');
}

function language(name: string): Node {
  const found = languages().find((l) => l.name === name);
  if (!found) throw new NotFound(`No language named "${name}".`);
  return found;
}

/** The menu as rows, one per link (a section with none as one row). */
function menuRows(): string[][] {
  const core = openCore();
  const rows: string[][] = [];
  for (const section of core.things(core.at(['Application', 'Menu']).id, 'Menu Section')) {
    const label = core.value(section.id, 'Label') ?? section.name;
    const links = core.things(section.id, 'Menu Link');
    if (links.length === 0) rows.push([String(section.id), label, 'false', '', '', '', '', '', '', 'false']);
    for (const link of links) {
      const value = (r: string) => core.value(link.id, r) ?? '';
      rows.push([String(section.id), label, 'false', String(link.id), value('Href'), value('Label'), String(value('Not Implemented') === 'yes'), String(value('Subheading') === 'yes'), value('Required Roles'), 'false']);
    }
  }
  return rows;
}

/** The businesses the user belongs to, the Global Business left out. */
function businessesOf(user: string): Node[] {
  const core = openCore();
  return core.things(core.at(['Businesses']).id, 'Business').filter((b) => {
    if (b.name === GLOBAL_BUSINESS) return false;
    const users = core.store.child(b.id, 'Users');
    return !!users && !!core.store.child(users.id, user);
  });
}

export const SESSION_CALLS: Record<string, CoreCall> = {
  login: {
    open: true,
    params: ['username', 'password'],
    run: (a) => {
      let hash: string | undefined;
      try {
        hash = openCore().value(openCore().open(a.username, GLOBAL_BUSINESS).user.id, 'Password Hash');
      } catch (err) {
        if (!(err instanceof NotFound)) throw err;
      }
      if (!hash || !verifyPassword(a.password, hash)) throw new Unauthorised('Wrong username or password.');
      const token = randomBytes(24).toString('hex');
      sessions.set(token, { user: a.username, business: GLOBAL_BUSINESS, ledger: 'Actual' });
      return { row: userRow(token, a.username) };
    },
  },
  logout: { params: [], run: (_a, _s, token) => void sessions.delete(token) },
  whoAmI: { params: [], run: (_a, s) => ({ row: [s.user, s.business, s.ledger] }) },
  getMe: { params: [], run: (_a, s) => ({ row: userRow('', s.user).slice(1) }) },
  changeOwnPassword: {
    params: ['currentPassword', 'newPassword'],
    run: (a, s) => {
      const { inst, node } = globalUser(s.user);
      const hash = inst.core.value(node.id, 'Password Hash');
      if (!hash || !verifyPassword(a.currentPassword, hash)) throw new Refused('The current password is wrong.');
      if (a.newPassword.length < 8) throw new Refused('A password has at least 8 characters.');
      inst.store.tx(() => inst.core.relate(node.id, 'Password Hash', hashPassword(a.newPassword), inst.id));
    },
  },
  setOwnPageSize: { params: ['pageSize'], run: (a, s) => setOwn(s, PAGE_SIZE, String(Number(a.pageSize) || 50)) },
  setOwnNumberFormat: { params: ['numberFormat'], run: (a, s) => setOwn(s, NUMBER_FORMAT, a.numberFormat) },
  setOwnDateFormat: { params: ['dateFormat'], run: (a, s) => setOwn(s, DATE_FORMAT, a.dateFormat) },

  // Choosing a business, or a business and a ledger, changes which
  // instance serves the calls that follow. The user must be one of its own.
  selectBusiness: {
    params: ['businessName'],
    run: (a, s) => {
      instance(s.user, a.businessName, 'Actual');
      s.business = a.businessName;
      s.ledger = 'Actual';
    },
  },
  setSessionBusiness: {
    params: ['businessName'],
    run: (a, s) => {
      instance(s.user, a.businessName, 'Actual');
      if (s.business !== a.businessName) s.ledger = 'Actual';
      s.business = a.businessName;
    },
  },
  switchSession: {
    params: ['businessName', 'ledger'],
    run: (a, s) => {
      const ledger = a.ledger || 'Actual';
      instance(s.user, a.businessName, ledger);
      s.business = a.businessName;
      s.ledger = ledger;
    },
  },
  // A profit center narrows nothing in the core yet: accepted, not kept.
  setSessionProfitCenter: { params: ['profitCenterName'], run: () => undefined },
  getBusinesses: { params: [], run: (_a, s) => ({ header: ['id', 'name'], rows: businessesOf(s.user).map((b) => [b.id, b.name]) }) },
  getLedgers: {
    params: ['businessName'],
    run: (a, s) => {
      const inst = instance(s.user, a.businessName, 'Actual');
      const ledgers = inst.core.store.child(inst.business.id, 'Ledgers');
      return { header: ['id', 'name'], rows: (ledgers ? inst.core.things(ledgers.id, 'Ledger') : []).map((l) => [l.id, l.name]) };
    },
  },
  getActiveLedger: { params: ['businessName'], run: (a, s) => ({ row: [s.business === a.businessName ? s.ledger : 'Actual'] }) },
  getBusinessTypes: {
    params: [],
    run: () => {
      const core = openCore();
      return {
        header: ['name', 'questions'],
        rows: core.things(core.at(['Application', 'Business Types']).id, 'Business Type').map((t) => {
          const questions = core.store.child(t.id, 'Questions');
          return [t.name, encodeList((questions ? core.things(questions.id, 'Question') : []).map((q) => core.value(q.id, 'Text') ?? q.name))];
        }),
      };
    },
  },

  // --- languages and translations ----------------------------------------------
  getLanguages: { open: true, params: [], run: () => ({ header: ['id', 'name'], rows: languages().map((l) => [l.id, l.name]) }) },
  getLanguageDirection: { open: true, params: ['language'], run: (a) => ({ row: [openCore().value(language(a.language).id, 'Direction') ?? 'LTR'] }) },
  setLanguageDirection: {
    params: ['language', 'direction'],
    run: (a) => {
      if (a.direction && a.direction !== 'LTR' && a.direction !== 'RTL') throw new Refused('A direction is LTR or RTL.');
      const core = openCore();
      core.store.tx(() => core.relate(language(a.language).id, 'Direction', a.direction || null, 0));
    },
  },
  getDefaultLanguage: { open: true, params: [], run: () => ({ row: [openCore().value(openCore().at(['Application', 'Languages']).id, 'Default') ?? ''] }) },
  setDefaultLanguage: {
    params: ['language'],
    run: (a) => {
      const core = openCore();
      language(a.language);
      core.store.tx(() => core.relate(core.at(['Application', 'Languages']).id, 'Default', a.language, 0));
    },
  },
  getLocalizedText: {
    open: true,
    params: ['language', 'businessName'],
    run: (a, s) => ({ header: ['entity', 'text'], rows: Object.entries(translations(a.language, a.businessName || undefined, s.user || undefined)) }),
  },

  // --- recording a user's steps (docs/pm-testing-e2e.md, "The Admin
  // recording feature") ----------------------------------------------------------
  getRecordingStatus: { params: [], run: (_a, s) => ({ row: [String(isRecording(globalUser(s.user).node.id))] }) },
  startRecording: {
    params: [],
    run: (_a, s) => {
      startRecording(globalUser(s.user).node.id, s.user);
      return { row: ['true'] };
    },
  },
  stopRecording: {
    params: [],
    run: (_a, s) => {
      void stopRecording(globalUser(s.user).node.id);
      return { row: ['false'] };
    },
  },

  // --- the menu ------------------------------------------------------------------
  getMenuTree: {
    open: true,
    params: ['businessName'],
    run: () => ({
      header: ['section_key', 'section_label', 'section_hidden', 'link_key', 'link_href', 'link_label', 'link_notImplemented', 'link_isSubheading', 'link_requiredRoles', 'link_hidden'],
      rows: menuRows(),
    }),
  },
};
