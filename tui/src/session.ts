// The terminal's keeping of the web's own auth and session state
// (frontend/src/lib/state.svelte.ts), which the shared web code reads
// and the generated screens set: the token and user, and the business,
// ledger and language chosen, persisted to a small per-user file so a
// second run of the TUI starts where the last left off, as the
// browser's own storage does within the web app.
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { auth, session, type AuthUser, type SessionContext } from '$lib/state.svelte';


interface SessionState {
  token: string;
  user: AuthUser;
  /** The web's session: the business, ledger and language chosen. */
  context?: SessionContext;
}

const SESSION_DIR = path.join(os.homedir(), '.sql-ledger-ts-tui');
const SESSION_FILE = path.join(SESSION_DIR, 'session.json');

function loadSession(): SessionState | null {
  try {
    const raw = fs.readFileSync(SESSION_FILE, 'utf-8');
    return JSON.parse(raw) as SessionState;
  } catch {
    return null;
  }
}

function saveSession(state: SessionState | null): void {
  try {
    if (state === null) {
      fs.rmSync(SESSION_FILE, { force: true });
      return;
    }
    fs.mkdirSync(SESSION_DIR, { recursive: true });
    fs.writeFileSync(SESSION_FILE, JSON.stringify(state, null, 2), { mode: 0o600 });
  } catch {
    // Non-fatal — a real, failed write just means the next run asks to
    // log in again, never a reason to crash the one currently running.
  }
}

// The saved session, set into the web's state when the TUI starts.
const saved = loadSession();
if (saved) auth.set({ token: saved.token, user: saved.user });
if (saved?.context) session.set(saved.context);

/** Whether the TUI starts with someone logged in, and in a business. */
export const startsLoggedIn = () => !!auth.current;
export const startsInBusiness = () => !!auth.current && !!session.current;

/** Saves the web's auth and session state as they are now: none when
 * logged out (or refused by the backend, which clears auth). */
export function keepSession(): void {
  saveSession(auth.current ? { token: auth.current.token, user: auth.current.user, context: session.current ?? undefined } : null);
}
