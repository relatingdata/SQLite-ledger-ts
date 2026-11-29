// The TUI's own session (its token, kept in session.ts's file, and the
// web's auth state, which the shared web code reads its token from,
// following it) and the Menu's one call, getMenuTree, over the same
// POST /api/call ASCII-CSV protocol as frontend/src/lib/api.ts. A call
// the backend answers 401 ends the session (docs/tui-design.md, "A
// saved session the backend no longer accepts").
import { loadSession, saveSession, type SessionState } from './session.ts';
import { auth as webAuth } from '$lib/state.svelte';

const BASE = 'http://localhost:3001/api';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

let session: SessionState | null = loadSession();
// The web's own auth state, which the shared web code (frontend/src/lib,
// the generated screens' API client) reads its token from, follows this
// session.
if (session) webAuth.set({ token: session.token, user: session.user });

export function getSession(): SessionState | null {
  return session;
}

/** Called when the session ends: logged out, or refused by the backend. */
const onSessionEnd: (() => void)[] = [];
export function whenSessionEnds(callback: () => void): void {
  onSessionEnd.push(callback);
}

export function setSession(next: SessionState | null): void {
  const ended = session !== null && next === null;
  session = next;
  saveSession(next);
  if (next) webAuth.set({ token: next.token, user: next.user });
  else webAuth.clear();
  if (ended) for (const callback of onSessionEnd) callback();
}

// --- The one, real wire protocol: ASCII-CSV over POST /api/call --------
// Mirrors frontend/src/lib/api.ts's own codec exactly (duplicated, not
// imported, since the TUI has its own separate build from the frontend's
// Vite one) — see backend/src/call-dispatch/*.ts for each function's own,
// documented positional-argument order and backend/src/routes/call.ts for
// the two response shapes ('row': one scalar line; 'table': a header
// line then zero or more data rows).
function escapeAscii(text: string): string {
  return Array.from(text)
    .map((ch) => {
      const code = ch.codePointAt(0)!;
      return code >= 32 && code < 128 ? ch : '\\u{' + code.toString(16) + '}';
    })
    .join('');
}
function unescapeAscii(text: string): string {
  return text.replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
}
function csvField(value: string): string {
  const escaped = escapeAscii(value);
  if (escaped.includes(',') || escaped.includes('"') || escaped.includes('\n')) return '"' + escaped.replace(/"/g, '""') + '"';
  return escaped;
}
function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') inQuotes = false;
      else current += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') {
      fields.push(current);
      current = '';
    } else current += ch;
  }
  fields.push(current);
  return fields;
}
function text_lines(text: string): string[] {
  return text.split('\n').filter((l) => l.length > 0);
}

async function callRaw(name: string, values: (string | undefined)[]): Promise<string[][]> {
  const headers: Record<string, string> = { 'Content-Type': 'text/csv' };
  if (session) headers.Authorization = `Bearer ${session.token}`;
  const line = [name, ...values.map((v) => v ?? '')].map(csvField).join(',');
  let res: Response;
  try {
    res = await fetch(`${BASE}/call`, { method: 'POST', headers, body: line });
  } catch {
    throw new ApiError(0, `Can't reach the backend at ${BASE}. Make sure it's running (cd backend && npm run dev).`);
  }
  if (res.status === 401) setSession(null); // the session is gone — treat as logged out, same as the web frontend does
  const lines = text_lines(await res.text());
  const firstFields = splitCsvLine(lines[0] ?? '').map(unescapeAscii);
  if (firstFields[0] === 'error') throw new ApiError(res.status, firstFields[1] ?? res.statusText);
  return lines.map((l) => splitCsvLine(l).map(unescapeAscii));
}

// A tabular/list result: line 1 is bare "ok", line 2 is the header row,
// lines 3+ are one data row each (possibly zero rows).
async function callTable<T>(name: string, values: (string | undefined)[], parseRow: (fields: Record<string, string>) => T): Promise<T[]> {
  const lines = await callRaw(name, values);
  if (lines.length < 2) return [];
  const header = lines[1];
  return lines.slice(2).map((fields) => parseRow(Object.fromEntries(header.map((h, i) => [h, fields[i] ?? '']))));
}

export interface MenuLinkRow {
  key: string;
  href: string;
  label: string;
  notImplemented: boolean;
  isSubheading: boolean;
  requiredRoles: string[] | null;
}
export interface MenuSectionRow {
  key: string;
  label: string;
  links: MenuLinkRow[];
}
// getMenuTree's two-level sections->links shape arrives flattened (one row
// per link, a no-link section as one row with empty link_* fields) —
// reassembled here into the same MenuSectionRow[] shape every screen
// already expects.
export const getMenuTree = async (businessName?: string): Promise<MenuSectionRow[]> => {
  const flatRows = await callTable('getMenuTree', [businessName], (f) => f);
  const sections = new Map<string, MenuSectionRow>();
  for (const f of flatRows) {
    let section = sections.get(f.section_key);
    if (!section) {
      section = { key: f.section_key, label: f.section_label, links: [] };
      sections.set(f.section_key, section);
    }
    if (f.link_key) {
      section.links.push({
        key: f.link_key,
        href: f.link_href,
        label: f.link_label,
        notImplemented: f.link_notImplemented === 'true',
        isSubheading: f.link_isSubheading === 'true',
        requiredRoles: f.link_requiredRoles ? f.link_requiredRoles.split('|') : null,
      });
    }
  }
  return [...sections.values()];
};