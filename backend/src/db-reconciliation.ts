// Bank reconciliation: a bank statement matched against the ledger's
// postings to one bank account. Docs: docs/pm-reports-reference.md, "Bank
// reconciliation (`db-reconciliation.ts`)".
import { db, getBankAccounts, requireEntity, typeBusinessName, typeRootName, resolveBusinessCoaAccountId, ValidationError, stageLine, postJournalEntry, asAccountName, type BusinessName, type LedgerName, type UserId } from './db.js';
import { getLedgerBalances } from './db-reports.js';
import { Entity } from './primitives.js';

export interface StatementLine {
  id: number;
  date: string;
  amount_minor: number;
  description: string;
  reference: string;
  /** The ledger line it is matched to (`<journal>@<date>`), or null. */
  matched: string | null;
}

export interface LedgerLine {
  key: string;
  journal_id: number;
  date: string;
  reference: string;
  description: string;
  amount_minor: number;
}

export interface ProposedBankItem extends StatementLine {
  account: string;
}

export interface ReconciliationPreview {
  matched: number;
  bankItems: ProposedBankItem[];
  postings: { account: string; amount_minor: number }[];
  unpresented: (LedgerLine & { age_days: number })[];
  uncredited: (LedgerLine & { age_days: number })[];
  ledger_balance_minor: number;
  statement_balance_minor: number;
  difference_minor: number;
}

const MATCH_WINDOW_DAYS = 7;

function businessId(business: BusinessName): number {
  return requireEntity(business, typeBusinessName, requireEntity('Businesses', typeRootName)).id;
}

function accountId(business: BusinessName, account: string): number {
  const id = resolveBusinessCoaAccountId(business, account);
  if (id === undefined) throw new ValidationError(`"${business}" has no account "${account}".`);
  return id;
}

/** The node holding an account's statement lines and reconciliations. */
function statementsOf(business: BusinessName, account: string, userId?: UserId): { id: number } | undefined {
  const root = userId !== undefined ? Entity.ensureUnder('Bank Statements', businessId(business), userId) : Entity.getUnder('Bank Statements', businessId(business));
  if (!root) return undefined;
  return userId !== undefined ? Entity.ensureUnder(account, root.id, userId) : Entity.getUnder(account, root.id);
}

const days = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);

/** One CSV record's fields, quotes honoured. */
function csvFields(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function parseDate(text: string): string {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  const parts = iso ? [iso[1], iso[2], iso[3]] : dmy ? [dmy[3], dmy[2], dmy[1]] : undefined;
  if (!parts) throw new ValidationError(`"${text}" is not a date (YYYY-MM-DD or DD/MM/YYYY).`);
  const [y, m, d] = parts;
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

function parseAmount(text: string): number {
  const t = text.replace(/[,\s$]/g, '');
  if (t === '') return 0;
  const negative = /^\(.*\)$/.test(t) || t.startsWith('-');
  const n = Number(t.replace(/[()\-+]/g, ''));
  if (!Number.isFinite(n)) throw new ValidationError(`"${text}" is not an amount.`);
  return Math.round(n * 100) * (negative ? -1 : 1);
}

/** Reads a statement (CSV with a header row) and keeps its lines. */
export function importStatement(business: BusinessName, account: string, csv: string, userId: UserId): { imported: number; skipped: number } {
  accountId(business, account);
  const rows = csv.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (rows.length < 2) throw new ValidationError('A statement needs a header row and at least one line.');
  const header = csvFields(rows[0]).map((h) => h.toLowerCase());
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const date = col('date');
  const description = col('description', 'narrative', 'details', 'memo');
  const amount = col('amount');
  const debit = col('debit');
  const credit = col('credit');
  const reference = col('reference', 'cheque', 'ref');
  if (date < 0 || (amount < 0 && (debit < 0 || credit < 0))) throw new ValidationError('A statement needs a Date column, and an Amount column or Debit and Credit columns.');
  const node = statementsOf(business, account, userId)!;
  const existing = new Set(statementLines(business, account).map((l) => `${l.date}|${l.amount_minor}|${l.description}|${l.reference}`));
  let imported = 0;
  let skipped = 0;
  for (const row of rows.slice(1)) {
    const f = csvFields(row);
    const line = {
      date: parseDate(f[date] ?? ''),
      amount_minor: amount >= 0 ? parseAmount(f[amount] ?? '') : parseAmount(f[credit] ?? '') - Math.abs(parseAmount(f[debit] ?? '')),
      description: description >= 0 ? (f[description] ?? '') : '',
      reference: reference >= 0 ? (f[reference] ?? '') : '',
    };
    const key = `${line.date}|${line.amount_minor}|${line.description}|${line.reference}`;
    if (existing.has(key)) { skipped++; continue; }
    existing.add(key);
    const n = Entity.children(node.id).filter((c) => c.name.startsWith('Line ')).length + 1;
    const created = Entity.create(`Line ${n}`, node.id, userId);
    Entity.setAttr(created.id, 'Date', line.date, userId);
    Entity.setAttr(created.id, 'Amount', String(line.amount_minor), userId);
    Entity.setAttr(created.id, 'Description', line.description, userId);
    Entity.setAttr(created.id, 'Reference', line.reference, userId);
    imported++;
  }
  return { imported, skipped };
}

/** An account's statement lines, by date. */
export function statementLines(business: BusinessName, account: string): StatementLine[] {
  const node = statementsOf(business, account);
  if (!node) return [];
  return Entity.children(node.id)
    .filter((c) => c.name.startsWith('Line '))
    .map((c) => ({
      id: c.id,
      date: Entity.getAttr(c.id, 'Date') ?? '',
      amount_minor: Number(Entity.getAttr(c.id, 'Amount') ?? 0),
      description: Entity.getAttr(c.id, 'Description') ?? '',
      reference: Entity.getAttr(c.id, 'Reference') ?? '',
      matched: Entity.getAttr(c.id, 'Matched') ?? null,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
}

/** The ledger's postings to the account on or before a date. */
function ledgerLines(business: BusinessName, ledger: LedgerName, account: string, upTo: string): LedgerLine[] {
  const ledgerId = Entity.getUnder(ledger, Entity.getUnder('Ledgers', businessId(business))?.id ?? -1)?.id ?? -1;
  const rows = db
    .prepare(
      `SELECT jo.journal_id AS journal_id, jo.transdate AS date, jo.amount_minor AS amount_minor, j.reference AS reference, COALESCE(j.description, '') AS description
       FROM journal_occurrences jo JOIN journal j ON j.id = jo.journal_id
       WHERE jo.account_id = ? AND jo.ledger_id = ? AND jo.transdate <= ?
       ORDER BY jo.transdate, jo.journal_id`
    )
    .all(accountId(business, account), ledgerId, upTo) as Omit<LedgerLine, 'key'>[];
  return rows.map((r) => ({ ...r, key: `${r.journal_id}@${r.date}` }));
}

/** The last closed reconciliation's date, or ''. */
function lockedThrough(business: BusinessName, account: string): string {
  const node = statementsOf(business, account);
  if (!node) return '';
  return Entity.children(node.id)
    .filter((c) => c.name.startsWith('Reconciled '))
    .map((c) => c.name.slice('Reconciled '.length))
    .sort()
    .pop() ?? '';
}

/** Matches each unmatched statement line on or before the date to an
 * unmatched ledger line of the same amount within seven days. */
export function autoMatch(business: BusinessName, ledger: LedgerName, account: string, statementDate: string, userId: UserId): number {
  const locked = lockedThrough(business, account);
  const lines = statementLines(business, account);
  const taken = new Set(lines.map((l) => l.matched).filter((m): m is string => m !== null));
  const open = ledgerLines(business, ledger, account, statementDate).filter((l) => !taken.has(l.key));
  let matched = 0;
  for (const s of lines) {
    if (s.matched !== null || s.date > statementDate || s.date <= locked) continue;
    const candidates = open
      .filter((l) => !taken.has(l.key) && l.amount_minor === s.amount_minor && Math.abs(days(l.date, s.date)) <= MATCH_WINDOW_DAYS)
      .map((l) => ({ l, named: s.reference !== '' && (l.reference.includes(s.reference) || l.description.includes(s.reference)) }))
      .sort((a, b) => Number(b.named) - Number(a.named) || Math.abs(days(a.l.date, s.date)) - Math.abs(days(b.l.date, s.date)) || a.l.date.localeCompare(b.l.date) || a.l.journal_id - b.l.journal_id);
    const pick = candidates[0]?.l;
    if (!pick) continue;
    Entity.setAttr(s.id, 'Matched', pick.key, userId);
    taken.add(pick.key);
    matched++;
  }
  return matched;
}

/** The account a bank's own item would be posted to. */
export function classifyStatementLine(description: string, amountMinor: number): string {
  if (/fee|charge|commission/i.test(description)) return 'Bank Charges';
  if (/interest/i.test(description)) return amountMinor > 0 ? 'Interest Received' : 'Interest Paid';
  return 'Bank Suspense';
}

const CATEGORY: Record<string, string> = { 'Bank Charges': 'Expense', 'Interest Received': 'Income', 'Interest Paid': 'Expense', 'Bank Suspense': 'Liability' };

/** Matches, then works out what is left (docs/pm-reports-reference.md). */
export function previewReconciliation(business: BusinessName, ledger: LedgerName, account: string, statementDate: string, statementBalanceMinor: number, userId: UserId): ReconciliationPreview {
  autoMatch(business, ledger, account, statementDate, userId);
  const lines = statementLines(business, account).filter((l) => l.date <= statementDate);
  const matchedKeys = new Set(statementLines(business, account).map((l) => l.matched).filter((m): m is string => m !== null));
  const bankItems = lines.filter((l) => l.matched === null).map((l) => ({ ...l, account: classifyStatementLine(l.description, l.amount_minor) }));
  const byAccount = new Map<string, number>();
  for (const b of bankItems) byAccount.set(b.account, (byAccount.get(b.account) ?? 0) + b.amount_minor);
  const itemsTotal = bankItems.reduce((t, b) => t + b.amount_minor, 0);
  const postings = bankItems.length === 0 ? [] : [{ account, amount_minor: itemsTotal }, ...[...byAccount].map(([a, amount]) => ({ account: a, amount_minor: -amount }))].filter((p) => p.amount_minor !== 0);
  const open = ledgerLines(business, ledger, account, statementDate).filter((l) => !matchedKeys.has(l.key));
  const aged = (l: LedgerLine) => ({ ...l, age_days: days(statementDate, l.date) });
  const ledgerBalance = getLedgerBalances(business, ledger, undefined, statementDate).get(accountId(business, account)) ?? 0;
  const outstanding = open.reduce((t, l) => t + l.amount_minor, 0);
  return {
    matched: lines.length - bankItems.length,
    bankItems,
    postings,
    unpresented: open.filter((l) => l.amount_minor < 0).map(aged),
    uncredited: open.filter((l) => l.amount_minor > 0).map(aged),
    ledger_balance_minor: ledgerBalance,
    statement_balance_minor: statementBalanceMinor,
    difference_minor: statementBalanceMinor - (ledgerBalance - outstanding + itemsTotal),
  };
}

/** Posts the bank's own items (BANK-<date>-<n>) and matches them to it. */
export function postBankItems(business: BusinessName, ledger: LedgerName, account: string, statementDate: string, userId: UserId): { reference: string | null; posted: number } {
  const preview = previewReconciliation(business, ledger, account, statementDate, 0, userId);
  if (preview.bankItems.length === 0) return { reference: null, posted: 0 };
  for (const p of preview.postings) {
    if (p.account === account) continue;
    const root = resolveBusinessCoaAccountId(business, CATEGORY[p.account]);
    if (!Entity.getUnder(p.account, root)) Entity.create(p.account, root, userId);
  }
  const n = (db.prepare(`SELECT COUNT(DISTINCT reference) AS n FROM journal WHERE reference LIKE ?`).get(`BANK-${statementDate}-%`) as { n: number }).n;
  const reference = `BANK-${statementDate}-${n + 1}`;
  for (const p of preview.postings) {
    stageLine({ reference, business, ledger, description: `Bank statement items to ${statementDate}`, transdate: statementDate, account: asAccountName(p.account), amount_minor: p.amount_minor });
  }
  postJournalEntry(reference, business, ledger, userId);
  const journal = db.prepare(`SELECT id FROM journal WHERE reference = ? ORDER BY id DESC LIMIT 1`).get(reference) as { id: number };
  for (const b of preview.bankItems) Entity.setAttr(b.id, 'Matched', `${journal.id}@${statementDate}`, userId);
  return { reference, posted: preview.bankItems.length };
}

/** Records the reconciliation, when everything is accounted for. */
export function closeReconciliation(business: BusinessName, ledger: LedgerName, account: string, statementDate: string, statementBalanceMinor: number, userId: UserId): ReconciliationPreview {
  const preview = previewReconciliation(business, ledger, account, statementDate, statementBalanceMinor, userId);
  if (preview.bankItems.length > 0) throw new ValidationError(`${preview.bankItems.length} of the bank's own items are not posted yet.`);
  if (preview.difference_minor !== 0) throw new ValidationError(`The reconciliation is out by ${(preview.difference_minor / 100).toFixed(2)}.`);
  const node = statementsOf(business, account, userId)!;
  const closed = Entity.ensureUnder(`Reconciled ${statementDate}`, node.id, userId);
  Entity.setAttr(closed.id, 'Statement Balance', String(statementBalanceMinor), userId);
  return preview;
}

/** The accounts a statement can be reconciled against. */
export function getReconcilableAccounts(business: BusinessName): string[] {
  const names = new Set(getBankAccounts(business, 'Actual' as LedgerName).map((b) => b.name));
  const assetRoot = resolveBusinessCoaAccountId(business, 'Asset');
  for (const header of ['Cash at Bank', 'Cash and Bank']) {
    const node = Entity.getUnder(header, assetRoot);
    if (!node) continue;
    const leaves = Entity.children(node.id);
    if (leaves.length === 0) names.add(node.name);
    for (const leaf of leaves) if (Entity.children(leaf.id).length === 0) names.add(leaf.name);
  }
  return [...names].sort();
}
