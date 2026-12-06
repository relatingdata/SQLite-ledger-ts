// A bank statement as the bank exports it (CSV with a header row), read
// into lines, and the account a bank's own item is posted to. Shared by
// both middlewares; it touches no store. Docs: docs/pm-reports-reference.md,
// "Bank reconciliation".

export class StatementError extends Error {}

export interface StatementRow {
  date: string;
  amount_minor: number;
  description: string;
  reference: string;
}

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
  if (!parts) throw new StatementError(`"${text}" is not a date (YYYY-MM-DD or DD/MM/YYYY).`);
  const [y, m, d] = parts;
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

function parseAmount(text: string): number {
  const t = text.replace(/[,\s$]/g, '');
  if (t === '') return 0;
  const negative = /^\(.*\)$/.test(t) || t.startsWith('-');
  const n = Number(t.replace(/[()\-+]/g, ''));
  if (!Number.isFinite(n)) throw new StatementError(`"${text}" is not an amount.`);
  return Math.round(n * 100) * (negative ? -1 : 1);
}

/** The statement's lines: a header row (Date, Description, Amount or
 * Debit and Credit, Reference), then a line per transaction. */
export function parseStatement(csv: string): StatementRow[] {
  const rows = csv.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (rows.length < 2) throw new StatementError('A statement needs a header row and at least one line.');
  const header = csvFields(rows[0]).map((h) => h.toLowerCase());
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const date = col('date');
  const description = col('description', 'narrative', 'details', 'memo');
  const amount = col('amount');
  const debit = col('debit');
  const credit = col('credit');
  const reference = col('reference', 'cheque', 'ref');
  if (date < 0 || (amount < 0 && (debit < 0 || credit < 0))) throw new StatementError('A statement needs a Date column, and an Amount column or Debit and Credit columns.');
  return rows.slice(1).map((row) => {
    const f = csvFields(row);
    return {
      date: parseDate(f[date] ?? ''),
      amount_minor: amount >= 0 ? parseAmount(f[amount] ?? '') : parseAmount(f[credit] ?? '') - Math.abs(parseAmount(f[debit] ?? '')),
      description: description >= 0 ? (f[description] ?? '') : '',
      reference: reference >= 0 ? (f[reference] ?? '') : '',
    };
  });
}

/** The account a bank's own item would be posted to. */
export function classifyStatementLine(description: string, amountMinor: number): string {
  if (/fee|charge|commission/i.test(description)) return 'Bank Charges';
  if (/interest/i.test(description)) return amountMinor > 0 ? 'Interest Received' : 'Interest Paid';
  return 'Bank Suspense';
}

/** Where each account of a bank's own items sits in the chart. */
export const BANK_ITEM_CATEGORY: Record<string, string> = { 'Bank Charges': 'Expense', 'Interest Received': 'Income', 'Interest Paid': 'Expense', 'Bank Suspense': 'Liability' };

/** A statement line's identity, so one imported twice is kept once. */
export const statementKey = (l: StatementRow): string => `${l.date}|${l.amount_minor}|${l.description}|${l.reference}`;

/** Days from b to a (ISO dates). */
export const daysBetween = (a: string, b: string): number => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);

/** How far apart a statement line and a posting may be dated to match. */
export const MATCH_WINDOW_DAYS = 7;
