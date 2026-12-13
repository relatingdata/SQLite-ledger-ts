// What every client function in the generated API module (api.ts) shares:
// the request, the CSV codec, the branded names and the decoders of
// encoded lists, with the types that are not plain records. api.ts
// re-exports all of it. See docs/pm-frontend-reference.md, "frontend/src/
// lib/api.ts".
import { auth } from './state.svelte';
import type { EntityNode, HierarchyLinkPointingAt, AccountStatementLine, CategoryTreeNode, ProfitAndLoss, ProfitAndLossByGroup, HierarchyWithValues, JournalSummary, Contact, QuotationRecord, OrderInput, ItemSource, InvoiceLine, Invoice, LocationInput, EmployeeClock, ScheduleLine, ReconciliationLine, StockMovementRow } from './api';

export const BASE = 'http://localhost:3001/api';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Branded types, re-declared independently of the backend's own —
// see docs/pm-frontend-reference.md.
export type BusinessName = string & { readonly __brand: 'BusinessName' };
export type LedgerName = string & { readonly __brand: 'LedgerName' };
export type AccountName = string & { readonly __brand: 'AccountName' };
export type HierarchyGroupName = string & { readonly __brand: 'HierarchyGroupName' };
export type LocationName = string & { readonly __brand: 'LocationName' };
export type EmployeeName = string & { readonly __brand: 'EmployeeName' };
export type CustomerName = string & { readonly __brand: 'CustomerName' };
export type ProviderName = string & { readonly __brand: 'ProviderName' };
export type ItemName = string & { readonly __brand: 'ItemName' };
export function asBusinessName(name: string): BusinessName {
  return name as BusinessName;
}
export function asLedgerName(name: string): LedgerName {
  return name as LedgerName;
}
export function asAccountName(name: string): AccountName {
  return name as AccountName;
}
// UNUSED (checkpoint 426): no references found anywhere. Commented out, not deleted. See docs/unused-functions.md
// export function asHierarchyGroupName(name: string): HierarchyGroupName {
//   return name as HierarchyGroupName;
// }
export function asLocationName(name: string): LocationName {
  return name as LocationName;
}
export function asEmployeeName(name: string): EmployeeName {
  return name as EmployeeName;
}
export function asCustomerName(name: string): CustomerName {
  return name as CustomerName;
}
export function asProviderName(name: string): ProviderName {
  return name as ProviderName;
}
export function asItemName(name: string): ItemName {
  return name as ItemName;
}

// Numeric, part-by-part comparison, not lexical — see docs/pm-frontend-reference.md.
export function compareVersions(a: string, b: string): number {
  const partsA = a.split('.').map(Number);
  const partsB = b.split('.').map(Number);
  for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
    const diff = (partsA[i] ?? 0) - (partsB[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

// Reloads the frontend if it's older than the live backend; otherwise
// just warns — see docs/pm-frontend-reference.md.
export async function checkVersion(): Promise<void> {
  try {
    const health = await request<{ ok: boolean; appVersion: string }>('/health');
    const cmp = compareVersions(__APP_VERSION__, health.appVersion);
    if (cmp === 0) return;
    if (cmp < 0) {
      console.warn(`Frontend version ${__APP_VERSION__} is older than the real, running backend's own ${health.appVersion} - reloading.`);
      window.location.reload();
    } else {
      console.warn(`Backend version ${health.appVersion} is older than this real, running frontend's own ${__APP_VERSION__} - the backend needs restarting; this cannot be done from the frontend.`);
    }
  } catch {
    // A real, failed version check (backend genuinely unreachable) is
    // not this function's own concern - every other real call already
    // surfaces that failure on its own.
  }
}

// Minimal ASCII-CSV line codec, mirroring shared-fixtures/csv.ts's
// escaping exactly (duplicated, not imported, since the frontend has its
// own Vite build separate from the backend/shared-fixtures package) -
// the wire format for the new direct, no-JSON call protocol
// (the core's api.ts, served by routes/core-call.ts). Per direct instruction: the
// screen's own name is the backend call, looked up with a plain
// property read there, never eval - an unrecognized name just fails
// cleanly (see callScreen below).
export function escapeAscii(text: string): string {
  return Array.from(text)
    .map((ch) => {
      const code = ch.codePointAt(0)!;
      return code >= 32 && code < 128 ? ch : '\\u{' + code.toString(16) + '}';
    })
    .join('');
}
export function unescapeAscii(text: string): string {
  return text.replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
}
export function csvField(value: string): string {
  const escaped = escapeAscii(value);
  if (escaped.includes(',') || escaped.includes('"') || escaped.includes('\n')) return '"' + escaped.replace(/"/g, '""') + '"';
  return escaped;
}
export function splitCsvLine(line: string): string[] {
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

// Calls the one /api/call endpoint: the call's name and its positional
// values (its lambda's arguments, in the Call's order in the entities),
// no JSON either way. Returns the reply's lines, CSV-split and unescaped;
// callRow and callTable read its two shapes (a row is one line, a table
// a header line and zero or more data lines).
export async function callRaw(name: string, values: (string | undefined)[]): Promise<string[][]> {
  const current = auth.current;
  const headers: Record<string, string> = { 'Content-Type': 'text/csv' };
  if (current) headers.Authorization = `Bearer ${current.token}`;
  const line = [name, ...values.map((v) => v ?? '')].map(csvField).join(',');
  let res: Response;
  try {
    res = await fetch(`${BASE}/call`, { method: 'POST', headers, body: line });
  } catch {
    throw new ApiError(0, `Can't reach the backend at ${BASE}. Make sure it's running (make dev).`);
  }
  if (res.status === 401) auth.clear();
  const lines = text_lines(await res.text());
  const firstFields = splitCsvLine(lines[0] ?? '').map(unescapeAscii);
  if (firstFields[0] === 'error') throw new ApiError(res.status, firstFields[1] ?? res.statusText);
  return lines.map((l) => splitCsvLine(l).map(unescapeAscii));
}
export function text_lines(text: string): string[] {
  return text.split('\n').filter((l) => l.length > 0);
}

// A scalar result: exactly one response line, "ok,value1,value2,...".
export async function callRow<T>(name: string, values: (string | undefined)[], parseResult: (fields: string[]) => T): Promise<T> {
  const lines = await callRaw(name, values);
  return parseResult(lines[0].slice(1));
}

// A tabular/list result: line 1 is bare "ok", line 2 is the header row,
// lines 3+ are one data row each (possibly zero rows).
export async function callTable<T>(name: string, values: (string | undefined)[], parseRow: (fields: Record<string, string>) => T): Promise<T[]> {
  const lines = await callRaw(name, values);
  if (lines.length < 2) return [];
  const header = lines[1];
  return lines.slice(2).map((fields) => parseRow(Object.fromEntries(header.map((h, i) => [h, fields[i] ?? '']))));
}

// As callRaw, for a call that also takes lines (a cart's, a journal's):
// each line is one more CSV line of the request, after the first.
export async function callRawWithLines(name: string, values: (string | undefined)[], lineItems: (string | undefined)[][]): Promise<string[][]> {
  const current = auth.current;
  const headers: Record<string, string> = { 'Content-Type': 'text/csv' };
  if (current) headers.Authorization = `Bearer ${current.token}`;
  const firstLine = [name, ...values.map((v) => v ?? '')].map(csvField).join(',');
  const itemLines = lineItems.map((item) => item.map((v) => csvField(v ?? '')).join(','));
  const body = [firstLine, ...itemLines].join('\n');
  let res: Response;
  try {
    res = await fetch(`${BASE}/call`, { method: 'POST', headers, body });
  } catch {
    throw new ApiError(0, `Can't reach the backend at ${BASE}. Make sure it's running (make dev).`);
  }
  if (res.status === 401) auth.clear();
  const lines = text_lines(await res.text());
  const firstFields = splitCsvLine(lines[0] ?? '').map(unescapeAscii);
  if (firstFields[0] === 'error') throw new ApiError(res.status, firstFields[1] ?? res.statusText);
  return lines.map((l) => splitCsvLine(l).map(unescapeAscii));
}
export async function callRowWithLines<T>(name: string, values: (string | undefined)[], lineItems: (string | undefined)[][], parseResult: (fields: string[]) => T): Promise<T> {
  const lines = await callRawWithLines(name, values, lineItems);
  return parseResult(lines[0].slice(1));
}


export async function request<T>(path: string, init?: RequestInit, screenName?: string): Promise<T> {
  const current = auth.current;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (current) headers.Authorization = `Bearer ${current.token}`;
  if (screenName) headers['X-Screen-Name'] = screenName;

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { headers, ...init });
  } catch {
    throw new ApiError(0, `Can't reach the backend at ${BASE}. Make sure it's running (make dev).`);
  }
  if (res.status === 401) {
    auth.clear(); // the session is gone (expired, logged out elsewhere, or deactivated) — treat as logged out
  }
  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      message = body.error?.message ?? body.error ?? message;
      if (typeof message === 'object') message = JSON.stringify(message);
    } catch {
      /* ignore parse failure */
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export function parseEntityNode(f: Record<string, string>): EntityNode {
  return {
    id: Number(f.id),
    name: f.name,
    parent_id: f.parent_id === '' ? null : Number(f.parent_id),
    relation_id: f.relation_id === '' ? null : Number(f.relation_id),
    accountnumber: f.accountnumber || null,
    balance_minor: f.balance_minor === '' ? null : Number(f.balance_minor),
    currency: f.currency || null,
    depth: Number(f.depth),
    is_postable_account: f.is_postable_account === 'true',
  };
}
export function parseHierarchyLinkPointingAt(f: Record<string, string>): HierarchyLinkPointingAt {
  return { entityName: f.entityName, hierarchyName: f.hierarchyName };
}

export function parseEntityNodeRow(f: string[]): EntityNode {
  return {
    id: Number(f[0]),
    name: f[1],
    parent_id: f[2] === '' ? null : Number(f[2]),
    relation_id: f[3] === '' ? null : Number(f[3]),
    accountnumber: f[4] || null,
    balance_minor: f[5] === '' ? null : Number(f[5]),
    currency: f[6] || null,
    depth: 0,
    is_postable_account: false,
  };
}
// UNUSED (checkpoint 426): no references found anywhere. Commented out, not deleted. See docs/unused-functions.md
// export const setMenuOverride = (menuItemKey: string, scope: 'business' | 'user', scopeId: number, overrideLabel: string | null, hidden: boolean) =>
//   request<{ ok: true }>('/menu/override', { method: 'POST', body: JSON.stringify({ menuItemKey, scope, scopeId, overrideLabel, hidden }) });
// UNUSED (checkpoint 426): no references found anywhere. Commented out, not deleted. See docs/unused-functions.md
// export const deleteMenuOverride = (menuItemKey: string, scope: 'business' | 'user', scopeId: number) =>
//   request<{ ok: true }>('/menu/override', { method: 'DELETE', body: JSON.stringify({ menuItemKey, scope, scopeId }) });

export const STATEMENT_LINE_FIELDS = ['name', 'accountnumber', 'debit_minor', 'credit_minor', 'is_contra'];
export function decodeStatementLines(encoded: string): AccountStatementLine[] {
  return decodeRecordList(STATEMENT_LINE_FIELDS, encoded).map((r) => ({
    name: r.name,
    accountnumber: r.accountnumber || null,
    debit_minor: Number(r.debit_minor),
    credit_minor: Number(r.credit_minor),
    is_contra: r.is_contra === 'true',
  }));
}
// Matches the core's encodeProfitAndLoss exactly - one
// shared decoder reused by the plain getProfitAndLoss row response, each
// row of getProfitAndLossByHierarchy's table, and each node of
// getProfitAndLossByHierarchyTree's recursive tree below.
export function decodeProfitAndLoss(encoded: string): ProfitAndLoss {
  const f = decodeStringList(encoded);
  return {
    income: decodeStatementLines(f[0]),
    expenses: decodeStatementLines(f[1]),
    cogs_expenses: decodeStatementLines(f[2]),
    operating_expenses: decodeStatementLines(f[3]),
    income_tree: decodeCategoryTree(f[4]),
    cogs_tree: decodeCategoryTree(f[5]),
    operating_expenses_tree: decodeCategoryTree(f[6]),
    total_income_minor: Number(f[7]),
    total_expenses_minor: Number(f[8]),
    gross_profit_minor: Number(f[9]),
    net_income_minor: Number(f[10]),
  };
}

export interface ProfitAndLossByGroupNode extends ProfitAndLossByGroup {
  children: ProfitAndLossByGroupNode[];
}
// Matches the core's encodeProfitAndLossByGroupTree -
// a genuine, arbitrary-depth group tree where every node also carries a
// full ProfitAndLoss (itself containing three more arbitrary-depth
// category trees), decoded by the same self-recursive technique as
// decodeCategoryTree.
export function decodeProfitAndLossByGroupTree(encoded: string): ProfitAndLossByGroupNode[] {
  return decodeStringList(encoded).map((lineEncoded) => {
    const f = decodeStringList(lineEncoded);
    return { group: (f[0] || null) as HierarchyGroupName | null, profitAndLoss: decodeProfitAndLoss(f[1]), children: decodeProfitAndLossByGroupTree(f[2]) };
  });
}
// Generic replacement for the former, privileged getDivisions() — see docs/pm-frontend-reference.md.
/** What a business's own hierarchy is of: its items or its locations (docs/pm-core-middleware.md). */
export type HierarchyKind = 'Items' | 'Locations';
/** The business's hierarchies of its items, or of its locations, in the
 * order they were created. */
export const hierarchiesOf = (hierarchy: HierarchyWithValues[], kind: HierarchyKind): HierarchyWithValues[] => hierarchy.filter((h) => h.of === kind);
export type ReportingFrequency = 'annual' | 'biannual' | 'quarterly' | 'monthly';
export function parseJournalSummary(f: Record<string, string>): JournalSummary {
  return {
    journal_id: Number(f.journal_id),
    occurrence_date: f.occurrence_date || null,
    reference: f.reference,
    description: f.description,
    business: f.business as BusinessName,
    ledger: f.ledger as LedgerName,
    recurrence: f.recurrence,
    total_debit_minor: Number(f.total_debit_minor),
    total_credit_minor: Number(f.total_credit_minor),
  };
}

export interface JournalDetail extends JournalSummary {
  lines: { account: AccountName; accountnumber: string | null; amount_minor: number; memo: string }[];
}
export const COMPARISON_LINE_FIELDS = ['name', 'accountnumber', 'a_minor', 'b_minor', 'variance_minor'];

export const CONTACT_FIELD_ORDER: (keyof Contact)[] = [
  'business_name', 'phone', 'email', 'address_line1', 'address_line2', 'city', 'region', 'postal_code', 'country',
  'payment_terms_days', 'credit_limit_minor', 'wage_minor_per_hour', 'salary_minor_per_year', 'preferred_language',
];

// Quotations (AR, to a customer) and RFQs (AP, to a provider) — each is
// a real Sales/Purchase Order staged exactly as one would be, just not
// yet posted. See docs/pm-core-middleware.md.
export type QuotationStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired';
export type QuotationDirection = 'AR' | 'AP';
export function parseQuotationRecord(f: Record<string, string>): QuotationRecord {
  return {
    reference: f.reference,
    direction: f.direction as QuotationDirection,
    status: f.status as QuotationStatus,
    business: f.business,
    ledger: f.ledger,
    customer: f.customer || undefined,
    vendor: f.vendor || undefined,
    item: f.item,
    quantity: Number(f.quantity),
    price_minor: Number(f.price_minor),
    location: f.location || null,
    transdate: f.transdate || null,
    description: f.description || null,
    expiryDate: f.expiryDate || null,
  };
}
export const orderValues = (business: BusinessName, ledger: LedgerName, o: OrderInput) => [business, ledger, o.reference, o.party, o.item, String(o.quantity), String(o.price_minor), o.location, o.transdate, o.description];
// UNUSED (checkpoint 426): no references found anywhere. Commented out, not deleted. See docs/unused-functions.md
// export const getItemStorageOrigin = (itemName: string) => request<{ origin: 'Hot' | 'Cold' | null }>(`/items/${encodeURIComponent(itemName)}/storage-origin`);
// UNUSED (checkpoint 426): no references found anywhere. Commented out, not deleted. See docs/unused-functions.md
// export const setItemStorageOrigin = (itemName: string, origin: 'Hot' | 'Cold' | null) =>
//   request<void>(`/items/${encodeURIComponent(itemName)}/storage-origin`, { method: 'PUT', body: JSON.stringify({ origin }) });

export type BomComponent = { component: string; quantity: number; unit: string };
export function parseBomComponent(f: Record<string, string>): BomComponent {
  return { component: f.component, quantity: Number(f.quantity), unit: f.unit };
}
export function parseItemSource(f: Record<string, string>): ItemSource {
  return {
    id: Number(f.id),
    item_id: Number(f.item_id),
    item_name: f.item_name,
    manufacturer_id: f.manufacturer_id ? Number(f.manufacturer_id) : null,
    manufacturer_name: f.manufacturer_name || null,
    vendor_id: Number(f.vendor_id),
    vendor_name: f.vendor_name,
    vendor_sku: f.vendor_sku || null,
    vendor_upc: f.vendor_upc || null,
    price_minor: f.price_minor ? Number(f.price_minor) : null,
    currency: f.currency || null,
    package_quantity: f.package_quantity ? Number(f.package_quantity) : null,
    is_preferred: f.is_preferred === 'true',
    preference_notes: f.preference_notes || null,
  };
}

export const INVOICE_LINE_FIELDS = ['id', 'description', 'quantity', 'unitPriceMinor', 'amountMinor', 'taxMinor', 'itemName', 'dispatchReference'];
export function decodeInvoiceLines(encoded: string): (InvoiceLine & { id: number })[] {
  return decodeRecordList(INVOICE_LINE_FIELDS, encoded).map((r) => ({
    id: Number(r.id),
    description: r.description,
    quantity: r.quantity === '' ? null : Number(r.quantity),
    unitPriceMinor: r.unitPriceMinor === '' ? null : Number(r.unitPriceMinor),
    amountMinor: Number(r.amountMinor),
    taxMinor: Number(r.taxMinor),
    itemName: r.itemName || null,
    dispatchReference: r.dispatchReference || null,
  }));
}
// Matches the core's encodeInvoice exactly - shared
// by getInvoiceById (one invoice) and listInvoices (an array of them).
export function decodeInvoice(encoded: string): Invoice {
  const f = decodeStringList(encoded);
  return {
    id: Number(f[0]),
    invoice_type: f[1] as 'AR' | 'AP',
    document_type: f[2] as 'invoice' | 'credit_note' | 'debit_memo',
    references_invoice_id: f[3] === '' ? null : Number(f[3]),
    business: f[4] as BusinessName,
    ledger: f[5] as LedgerName,
    reference: f[6],
    counterparty: f[7],
    invoice_date: f[8],
    due_date: f[9] || null,
    description: f[10],
    status: f[11] as 'draft' | 'posted' | 'void',
    posted_by: f[12] || null,
    source: f[13] as 'manual' | 'pos',
    lines: decodeInvoiceLines(f[14]),
    total_amount_minor: Number(f[15]),
    total_tax_minor: Number(f[16]),
  };
}
export interface LocationRecord extends LocationInput {
  name: string;
}
export const parseEmployeeClock = (f: string[]): EmployeeClock => ({ employee: f[0], po_reference: f[1], project_expense_account: f[2], clocked_in_at: f[3] });
export interface EmployeeScheduleLine extends ScheduleLine {
  location: string;
}
export interface LocationScheduleLine extends ScheduleLine {
  employee: string;
}

// ---------------------------------------------------------------------------
// POS terminal
// ---------------------------------------------------------------------------

export function decodeStringList(encoded: string): string[] {
  if (encoded === '') return [];
  return splitCsvLine(encoded).map(unescapeAscii);
}
export function decodeShape(encoded: string): [string, string][] | undefined {
  if (encoded === '') return undefined;
  const flat = decodeStringList(encoded);
  const pairs: [string, string][] = [];
  for (let i = 0; i < flat.length; i += 2) pairs.push([flat[i], flat[i + 1]]);
  return pairs;
}
export function encodeStringList(values: string[] | undefined): string {
  if (!values || values.length === 0) return '';
  return values.map(csvField).join(',');
}
export function encodeShape(shape: [string, string][] | undefined): string {
  if (!shape || shape.length === 0) return '';
  return encodeStringList(shape.flat());
}
// Matches the core's encodeRecordList/decodeRecordList exactly
// — a real response can nest a whole further array of records inside one
// field (journal.ts's previewCloseBooks: lines[]/groupBreakdown[]/
// profitCenterBreakdown[]), encoded by reusing encodeStringList one level
// deeper rather than inventing a new scheme.
export function decodeRecordList(fields: string[], encoded: string): Record<string, string>[] {
  return decodeStringList(encoded).map((lineEncoded) => {
    const values = decodeStringList(lineEncoded);
    return Object.fromEntries(fields.map((f, i) => [f, values[i] ?? '']));
  });
}
export function encodeRecordList<T>(fields: (keyof T & string)[], records: T[]): string {
  return encodeStringList(records.map((r) => encodeStringList(fields.map((f) => (r[f] === null || r[f] === undefined ? '' : String(r[f]))))));
}

// Matches the core's encodeCategoryTree/decodeCategoryTree
// exactly — a genuine, arbitrary-depth recursive tree (Balance Sheet/
// Profit and Loss's own category trees), decoded by calling itself again
// on each node's own encoded children, however deep the real tree goes.
export function decodeCategoryTree(encoded: string): CategoryTreeNode[] {
  return decodeStringList(encoded).map((lineEncoded) => {
    const f = decodeStringList(lineEncoded);
    return { name: f[0], accountnumber: f[1] || null, is_leaf: f[2] === 'true', debit_minor: Number(f[3]), credit_minor: Number(f[4]), is_contra: f[5] === 'true', children: decodeCategoryTree(f[6]) };
  });
}
export function parseGroupBreakdown(f: string): { group: HierarchyGroupName | null; netIncomeMinor: number }[] {
  return decodeRecordList(['group', 'netIncomeMinor'], f).map((r) => ({ group: (r.group || null) as HierarchyGroupName | null, netIncomeMinor: Number(r.netIncomeMinor) }));
}
export function parseProfitCenterBreakdown(f: string): { profitCenter: string | null; netIncomeMinor: number }[] {
  return decodeRecordList(['profitCenter', 'netIncomeMinor'], f).map((r) => ({ profitCenter: r.profitCenter || null, netIncomeMinor: Number(r.netIncomeMinor) }));
}
export const reconciliationLines = (text: string): ReconciliationLine[] =>
  decodeRecordList(['date', 'reference', 'description', 'amount_minor', 'age_days'], text).map((l) => ({
    date: l.date,
    reference: l.reference,
    description: l.description,
    amount_minor: Number(l.amount_minor),
    age_days: Number(l.age_days),
  }));
export interface OrderReceiptRow extends StockMovementRow {
  location: string;
  vendor: string | null;
}
export interface StockTransferRow extends StockMovementRow {
  from_location: string;
  to_location: string;
}
export interface StockSaleRow extends StockMovementRow {
  location: string;
  vendor: string | null;
  amount_minor: number;
}
export const decodeHierarchyValues = (encoded: string): Record<string, string | null> => Object.fromEntries((decodeShape(encoded) ?? []).map(([k, v]) => [k, v || null]));