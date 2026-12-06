// What every call of the core's frontend API is served with: the open
// core, the sessions (who is signed in, in which business and ledger),
// the instance a call runs in, and the shape of a call and its reply.
// The calls themselves are in api.ts and calls-*.ts.
// Docs: docs/pm-core-middleware.md, "The frontend API".

import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync, rmSync } from 'fs';
import { Core, Instance } from './core.js';

export type Args = Record<string, string>;
export type Scalar = string | number | boolean | undefined;
export type Result = void | { row: Scalar[] } | { header: string[]; rows: Scalar[][] };

/** Who is signed in, and the business and ledger they chose. */
export interface Session {
  user: string;
  business: string;
  ledger: string;
}

export interface CoreCall {
  /** The names of the positional values, in order. */
  params: string[];
  run: (a: Args, session: Session, token: string) => Result | unknown;
  /** True for a call that needs no session: signing in. */
  open?: boolean;
}

export class Unauthorised extends Error {}

const here = dirname(fileURLToPath(import.meta.url));
export const CORE_DB_PATH = process.env.CORE_DB_PATH ?? join(here, '..', '..', 'data', 'core.sqlite');

let core: Core | undefined;
export const sessions = new Map<string, Session>();
const instances = new Map<string, Instance>();
/** Journal lines typed one at a time, held until their entry is posted:
 * working memory, not a record. */
export const staged = new Map<string, { account: string; amount: number }[]>();

export function openCore(path = CORE_DB_PATH): Core {
  if (!core) {
    mkdirSync(dirname(path), { recursive: true });
    core = new Core(path);
  }
  return core;
}

/** Closes the store and ends every session. With `remove`, deletes the
 * database file too, so the next open starts from a fresh installation. */
export function resetCore(remove = false, path = CORE_DB_PATH): void {
  core?.close();
  core = undefined;
  sessions.clear();
  instances.clear();
  staged.clear();
  if (remove) for (const suffix of ['', '-wal', '-shm']) rmSync(path + suffix, { force: true });
}

export function instance(user: string, business: string, ledger: string): Instance {
  const key = `${user}\u0000${business}\u0000${ledger}`;
  let inst = instances.get(key);
  if (!inst) {
    inst = openCore().open(user, business, ledger);
    instances.set(key, inst);
  }
  return inst;
}

/** The instance a call is served by: the business and ledger its form
 * names, else the session's. The user is always the session's. */
export function inst(a: Args, s: Session): Instance {
  const business = a.businessName ? a.businessName : s.business;
  const ledger = a.ledger || (business === s.business ? s.ledger : 'Actual');
  return instance(s.user, business, ledger);
}
