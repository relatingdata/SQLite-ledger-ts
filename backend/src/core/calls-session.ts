// The core's frontend API: signing in, the session (business, ledger),
// the user's own settings, languages and translations, and the menu.
// The replies are in the shape the frontend's API module reads
// (frontend/src/lib/api.ts). Docs: docs/pm-core-middleware.md, "The
// frontend API".

import { randomBytes } from 'crypto';
import { csvField, splitCsvLine, unescapeAscii } from '../../../shared-fixtures/csv.js';
import { GLOBAL_BUSINESS, NotFound, Refused, type Instance } from './core.js';
import type { Node } from './store.js';
import * as ops from './ops.js';
import { hashPassword, verifyPassword } from '../password.js';
import { isRecording, startRecording, stopRecording } from '../recording.js';
import { type Args, type CoreCall, type Session, Unauthorised, sessions, openCore, instance, inst } from './context.js';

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
export function translations(language: string, business: string | undefined, user: string | undefined): Record<string, string> {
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
      const own = inst.existingBranch('Vocabulary');
      read(own);
      // A concept the business calls by one of its alternate names.
      for (const word of own ? core.things(own.id, 'Word') : []) {
        const preferred = core.value(word.id, PREFERRED);
        if (preferred) out[word.name] = out[preferred] ?? preferred;
      }
    } catch (err) {
      if (!(err instanceof NotFound)) throw err;
    }
  }
  return out;
}

const PREFERRED = 'Preferred Alternate';
const ALTERNATES = 'Alternates';

/** Every word of the vocabulary a business sees, the application's and
 * its own, each with its text in every language it has one in. */
function vocabularyWords(inst: Instance): { word: string; texts: Record<string, string> }[] {
  const core = inst.core;
  const byWord = new Map<string, Record<string, string>>();
  const read = (vocabulary: Node | undefined) => {
    for (const word of vocabulary ? core.things(vocabulary.id, 'Word') : []) {
      const texts = byWord.get(word.name) ?? {};
      for (const l of languages()) {
        const text = core.value(word.id, `Translation: ${l.name}`);
        if (text) texts[l.name] = text;
      }
      byWord.set(word.name, texts);
    }
  };
  read(core.store.child(core.at(['Application']).id, 'Vocabulary'));
  if (inst.business.name !== GLOBAL_BUSINESS) read(inst.existingBranch('Vocabulary'));
  return [...byWord.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([word, texts]) => ({ word, texts }));
}

/** Where a session's vocabulary changes go: the application's in the
 * Global Business, else the business's own. */
function vocabularyWord(here: Instance, word: string): Node | undefined {
  if (here.business.name === GLOBAL_BUSINESS) {
    const vocabulary = here.core.store.child(here.core.at(['Application']).id, 'Vocabulary');
    return vocabulary && here.core.findNamed(vocabulary.id, word);
  }
  return here.lookup('Vocabulary', word) ? here.localise('Vocabulary', word, 'Word') : undefined;
}

/** A word of the vocabulary a session changes (the application's in the
 * Global Business, else the business's own), made if it is not one yet. */
export function addWord(here: Instance, word: string): Node {
  const found = vocabularyWord(here, word);
  if (found) return found;
  const vocabulary = here.business.name === GLOBAL_BUSINESS ? here.core.ensure('Vocabulary', here.core.at(['Application']).id, here.id) : here.branch('Vocabulary');
  return here.core.thing(word, vocabulary.id, 'Word', here.id);
}

export const VOCABULARY_CALLS: Record<string, CoreCall> = {
  // One row per word and language it is translated into; a word with none, one row with no language.
  getVocabularyWords: {
    params: [],
    run: (a, s) => ({
      header: ['word', 'language', 'text'],
      rows: vocabularyWords(inst(a, s)).flatMap(({ word, texts }) => {
        const rows = Object.entries(texts).map(([l, text]) => [word, l, text]);
        return rows.length ? rows : [[word, '', '']];
      }),
    }),
  },
  // A word's text in a language; a text not yet a word becomes one.
  setTranslation: {
    params: ['entity', 'language', 'text'],
    run: (a, s) => {
      const here = inst(a, s);
      language(a.language);
      here.store.tx(() => here.core.relate(addWord(here, a.entity).id, `Translation: ${a.language}`, a.text.trim() || null, here.id));
    },
  },
  // A word no language translates.
  deleteVocabularyWord: {
    params: ['word'],
    run: (a, s) => {
      const here = inst(a, s);
      const entry = vocabularyWords(here).find((w) => w.word === a.word);
      if (!entry) throw new NotFound(`No word "${a.word}".`);
      if (Object.keys(entry.texts).length) throw new Refused(`"${a.word}" is still translated.`);
      here.store.tx(() => {
        const word = vocabularyWord(here, a.word);
        if (word) here.core.relate(word.id, 'Retired', true, here.id);
      });
    },
  },
  // The application's words that have alternate names.
  getConceptsWithAlternates: {
    params: [],
    run: () => {
      const core = openCore();
      const vocabulary = core.store.child(core.at(['Application']).id, 'Vocabulary');
      const rows = (vocabulary ? core.things(vocabulary.id, 'Word') : []).flatMap((w) => {
        const alternates = core.value(w.id, ALTERNATES);
        return alternates ? [[w.name, alternates, w.name]] : [];
      });
      return { header: ['headerAccountName', 'alternates', 'defaultAlternate'], rows };
    },
  },
  // The name a business uses for a concept, one of its alternates.
  setVocabularyPreference: {
    params: ['conceptName', 'scope', 'scopeId', 'preferredAlternateName'],
    run: (a, s) => {
      const here = inst(a, s);
      here.store.tx(() => here.core.relate(here.localise('Vocabulary', a.conceptName, 'Word').id, PREFERRED, a.preferredAlternateName, here.id));
    },
  },
  deleteVocabularyPreference: {
    params: ['conceptName', 'scope', 'scopeId'],
    run: (a, s) => {
      const here = inst(a, s);
      const found = here.lookup('Vocabulary', a.conceptName);
      if (found?.local) here.store.tx(() => here.core.relate(found.node.id, PREFERRED, null, here.id));
    },
  },
};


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
      if (openCore().is(openCore().open(a.username, GLOBAL_BUSINESS).user.id, 'Inactive')) throw new Unauthorised('This user is not active.');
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

// --- users and their roles -----------------------------------------------------------
// A user signs in as a user of the Global Business and works in a business
// as one of its users, holding that business's roles.

/** The business a users call is about: the one its form names, else the session's. */
function usersOf(a: Args, s: Session): Instance {
  return inst(a, s);
}

/** A user, by the id the users list gave, in the business and globally. */
function userById(a: Args, s: Session): { here: Instance; node: Node; global: Instance; globalNode: Node } {
  const here = usersOf(a, s);
  const node = businessUsers(here).find((u) => String(u.id) === a.userId);
  if (!node) throw new NotFound(`No user ${a.userId}.`);
  const global = instance(s.user, GLOBAL_BUSINESS, 'Actual');
  const globalNode = businessUsers(global).find((u) => u.name === node.name);
  if (!globalNode) throw new NotFound(`"${node.name}" cannot sign in.`);
  return { here, node, global, globalNode };
}

function applicationRoles(): Node[] {
  const core = openCore();
  return core.things(core.at(['Application', 'Roles']).id, 'Role');
}

/** A business's own users. */
function businessUsers(inst: Instance): Node[] {
  const users = inst.existingBranch('Users');
  return users ? inst.core.things(users.id, 'User') : [];
}

/** Makes a signed-in user one of a business's users, if not already. */
function joinBusiness(here: Instance, s: Session, username: string): void {
  if (businessUsers(here).some((u) => u.name === username)) return;
  const global = instance(s.user, GLOBAL_BUSINESS, 'Actual');
  const source = businessUsers(global).find((u) => u.name === username);
  if (!source) throw new NotFound(`No user named "${username}".`);
  const made = here.core.thing(username, here.branch('Users').id, 'User', here.id);
  const hash = here.core.value(source.id, 'Password Hash');
  if (hash) here.core.relate(made.id, 'Password Hash', hash, here.id);
}

export const USER_CALLS: Record<string, CoreCall> = {
  getUsers: {
    params: [],
    run: (a, s) => {
      const here = usersOf(a, s);
      const global = instance(s.user, GLOBAL_BUSINESS, 'Actual');
      const inactive = new Set(businessUsers(global).filter((u) => global.core.is(u.id, 'Inactive')).map((u) => u.name));
      return {
        header: ['id', 'username', 'active', 'roles'],
        rows: businessUsers(here).map((u) => [u.id, u.name, String(!inactive.has(u.name)), encodeList(ops.userRoles(here, u.name))]),
      };
    },
  },
  getRoles: { params: [], run: () => ({ header: ['id', 'name'], rows: applicationRoles().map((r) => [r.id, r.name]) }) },
  // A new user who can sign in, made a user of the session's business with these roles.
  createUser: {
    params: ['username', 'password', 'roles'],
    run: (a, s) => {
      const name = a.username.trim();
      if (a.password.length < 8) throw new Refused('A password has at least 8 characters.');
      const roles = a.roles ? splitList(a.roles) : [];
      const global = instance(s.user, GLOBAL_BUSINESS, 'Actual');
      const here = usersOf(a, s);
      let user!: Node;
      global.store.tx(() => {
        user = ops.createUser(global, name, a.password, here === global ? roles : []);
        if (here !== global) {
          joinBusiness(here, s, name);
          ops.setUserRoles(here, name, roles);
          user = businessUsers(here).find((u) => u.name === name)!;
        }
      });
      return { row: [user.id, user.name, 'true', encodeList(roles)] };
    },
  },
  setUserRolesApi: {
    params: ['userId', 'roles'],
    run: (a, s) => {
      const { here, node } = userById(a, s);
      ops.setUserRoles(here, node.name, a.roles ? splitList(a.roles) : []);
    },
  },
  setUserActiveApi: {
    params: ['userId', 'active'],
    run: (a, s) => {
      const { global, globalNode } = userById(a, s);
      global.store.tx(() => global.core.relate(globalNode.id, 'Inactive', a.active !== 'true', global.id));
      if (a.active !== 'true') for (const [token, session] of sessions) if (session.user === globalNode.name) sessions.delete(token);
    },
  },
  changeUserPassword: {
    params: ['userId', 'password'],
    run: (a, s) => {
      const { global, globalNode } = userById(a, s);
      if (a.password.length < 8) throw new Refused('A password has at least 8 characters.');
      global.store.tx(() => global.core.relate(globalNode.id, 'Password Hash', hashPassword(a.password), global.id));
    },
  },
  // Who holds which role in a business.
  getUserRoleMatrix: {
    params: ['businessName'],
    run: (a, s) => {
      const here = usersOf(a, s);
      const users = businessUsers(here);
      const assignments = users.flatMap((u) => ops.userRoles(here, u.name).map((r) => encodeList([u.name, r])));
      return { row: [encodeList(users.map((u) => u.name)), encodeList(applicationRoles().map((r) => r.name)), encodeList(assignments)] };
    },
  },
  // A user given a role in a business, made one of its users if need be.
  setUserRoleInBusiness: {
    params: ['businessName', 'username', 'roleName'],
    run: (a, s) => {
      const here = usersOf(a, s);
      here.store.tx(() => {
        joinBusiness(here, s, a.username);
        const held = ops.userRoles(here, a.username);
        if (!held.includes(a.roleName)) ops.setUserRoles(here, a.username, [...held, a.roleName]);
      });
    },
  },
  unsetUserRoleInBusiness: {
    params: ['businessName', 'username', 'roleName'],
    run: (a, s) => {
      const here = usersOf(a, s);
      ops.setUserRoles(here, a.username, ops.userRoles(here, a.username).filter((r) => r !== a.roleName));
    },
  },
};

/** A list sent in one field, as the frontend encodes it. */
function splitList(field: string): string[] {
  return splitCsvLine(field).map(unescapeAscii).filter(Boolean);
}
