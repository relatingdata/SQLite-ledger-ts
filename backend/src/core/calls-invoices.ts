// The core's frontend API: invoices as the invoice screens read them,
// receipts from customers and payments to providers, and the allocation
// of a receipt or payment to the invoices it settles. The replies are in
// the shape the frontend's API module reads (frontend/src/lib/api.ts).
// Docs: docs/pm-core-middleware.md, "The frontend API".

import { NotFound, Refused, today, type Instance } from './core.js';
import * as ops from './ops.js';
import * as invoices from './invoices.js';
import * as currency from './currency.js';
import * as staging from './staging.js';
import * as tax from './tax.js';
import * as reorder from './reorder.js';
import { encodeList, translations } from './calls-session.js';
import * as einvoice from './einvoice.js';
import { splitCsvLine, unescapeAscii } from '../../../shared-fixtures/csv.js';
import { type Args, type CoreCall, inst, openCore } from './context.js';

/** An invoice as the screens decode it, then its tax code. */
function encodeInvoice(i: Instance, inv: invoices.CoreInvoice): string {
  const lines = inv.lines.map((l, n) => encodeList([String(n + 1), l.description, l.quantity === undefined ? '' : String(l.quantity), l.unitPrice === undefined ? '' : String(l.unitPrice), String(l.amount), String(l.tax), l.item ?? '', '']));
  return encodeList([String(inv.id), inv.type, 'invoice', '', i.business.name, i.ledger.name, inv.reference, inv.counterparty, inv.date, '', '', inv.status, '', inv.source, encodeList(lines), String(inv.total), String(inv.tax), inv.taxCode]);
}

function byId(i: Instance, id: string): invoices.CoreInvoice {
  const found = invoices.invoices(i, undefined, 'all').find((x) => String(x.id) === id);
  if (!found) throw new NotFound(`No invoice ${id}.`);
  return found;
}

/** What has been allocated to an invoice: one relation per payment. */
function allocated(i: Instance, inv: invoices.CoreInvoice): number {
  const folder = i.store.child(inv.id, 'Allocations');
  return (folder ? i.store.children(folder.id) : []).reduce((t, a) => t + Number(i.core.value(a.id, 'Amount') ?? 0), 0);
}

/** A receipt (the customer's account credited) or a payment (the
 * provider's debited), staged against the cash in the contact's currency. */
function stageSettlement(i: Instance, reference: string, contact: string, amount: number, date: string, description: string, receipt: boolean): void {
  if (!(amount > 0)) throw new Refused('The amount must be positive.');
  const cash = currency.cashIn(i, currency.contactCurrency(i, contact));
  const about = { date: date || undefined, description: description || undefined };
  staging.stageLine(i, reference, { account: cash.name, amount: receipt ? amount : -amount, memo: '' }, about);
  staging.stageLine(i, reference, { account: contact, amount: receipt ? -amount : amount, memo: '' }, about);
}

// --- receipts, payments and credit notes ------------------------------------

/** A credit note: an overpayment the counterparty can use on invoices. */
interface CreditNote {
  id: number;
  reference: string;
  type: invoices.InvoiceType;
  counterparty: string;
  date: string;
  amount: number;
  /** What has been used of it (by a date, when one is given). */
  used: number;
  payment: string;
}

/** What has been allocated under a thing's Allocations (by a date). */
function allocationsOf(i: Instance, id: number, asOf?: string): number {
  const folder = i.store.child(id, 'Allocations');
  return (folder ? i.store.children(folder.id) : [])
    .filter((a) => asOf === undefined || (i.core.value(a.id, 'Date') ?? '') <= asOf)
    .reduce((t, a) => t + Number(i.core.value(a.id, 'Amount') ?? 0), 0);
}

/** A side's credit notes (one counterparty's, when one is given) to a
 * date, the oldest first. */
function creditNotes(i: Instance, type: invoices.InvoiceType, counterparty?: string, asOf?: string): CreditNote[] {
  const root = i.existingBranch('Credit Notes');
  if (!root) return [];
  return i.core
    .things(root.id, 'Credit Note')
    .map((n) => ({
      id: n.id,
      reference: n.name,
      type: (i.core.value(n.id, 'Invoice Type') ?? 'AR') as invoices.InvoiceType,
      counterparty: i.core.related(n.id, 'Counterparty')?.name ?? '',
      date: i.core.value(n.id, 'Date') ?? '',
      amount: i.core.number(n.id, 'Amount') ?? 0,
      used: allocationsOf(i, n.id, asOf),
      payment: i.core.value(n.id, 'Payment') ?? '',
    }))
    .filter((c) => c.type === type && (counterparty === undefined || c.counterparty === counterparty) && (asOf === undefined || c.date <= asOf))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
}

/** A counterparty's posted invoices of a side with something
 * outstanding, the oldest first. */
function openInvoices(i: Instance, type: invoices.InvoiceType, counterparty: string): { inv: invoices.CoreInvoice; outstanding: number }[] {
  return invoices
    .invoices(i, type, 'all')
    .filter((inv) => inv.counterparty === counterparty && inv.status === 'posted')
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
    .map((inv) => ({ inv, outstanding: inv.total + inv.tax - allocated(i, inv) }))
    .filter((x) => x.outstanding > 0);
}

interface Proposed {
  inv: invoices.CoreInvoice;
  outstanding: number;
  /** Credit notes used on it. */
  credit: number;
  /** The amount allocated to it. */
  allocate: number;
}

/** How an amount settles a counterparty's open invoices: their credit
 * notes first, then the amount, each the oldest invoice first. */
function propose(i: Instance, type: invoices.InvoiceType, counterparty: string, amount: number): Proposed[] {
  let credit = creditNotes(i, type, counterparty).reduce((t, c) => t + c.amount - c.used, 0);
  let left = amount;
  return openInvoices(i, type, counterparty).map(({ inv, outstanding }) => {
    const usedCredit = Math.min(outstanding, credit);
    credit -= usedCredit;
    const allocate = Math.max(0, Math.min(outstanding - usedCredit, left));
    left -= allocate;
    return { inv, outstanding, credit: usedCredit, allocate };
  });
}

/** Adds an amount under a thing's Allocations, named; dated. */
function addAllocation(i: Instance, id: number, name: string, amount: number, date: string): void {
  const node = i.core.ensure(name, i.core.ensure('Allocations', id, i.id).id, i.id);
  i.core.relate(node.id, 'Amount', String(Number(i.core.value(node.id, 'Amount') ?? 0) + amount), i.id);
  i.core.relate(node.id, 'Date', date, i.id);
}

/** Uses a counterparty's open credit notes on their open invoices, the
 * oldest of each first. Returns the credit used. */
function useCredits(i: Instance, type: invoices.InvoiceType, counterparty: string, date: string): number {
  const notes = creditNotes(i, type, counterparty).map((c) => ({ ...c, left: c.amount - c.used }));
  let used = 0;
  for (const { inv, outstanding } of openInvoices(i, type, counterparty)) {
    let owing = outstanding;
    for (const note of notes) {
      const take = Math.min(owing, note.left);
      if (take <= 0) continue;
      addAllocation(i, inv.id, note.reference, take, date);
      addAllocation(i, note.id, inv.reference, take, date);
      note.left -= take;
      owing -= take;
      used += take;
    }
  }
  return used;
}

/** A receipt (AR) or payment (AP) posted and allocated, in one
 * transaction: credit notes used first, then the amount as the lines say
 * (invoice id, amount; the proposal when there are none), what is left a
 * credit note. */
function recordSettlement(i: Instance, a: Args, lines: string[][]): { used: number; allocated: number; creditNote: string } {
  const type = a.invoiceType as invoices.InvoiceType;
  if (type !== 'AR' && type !== 'AP') throw new Refused('A settlement is a receipt (AR) or a payment (AP).');
  const amount = Number(a.amountMinor);
  const date = a.transdate || today();
  return i.store.tx(() => {
    const cur = currency.contactCurrency(i, a.counterparty);
    if (type === 'AP')
      currency.coverShortfalls(i, [{ account: currency.cashIn(i, cur).id, amount: -amount }], a.approvedFxCostMinor ? Number(a.approvedFxCostMinor) : undefined, a.reference, date);
    stageSettlement(i, a.reference, a.counterparty, amount, date, a.description, type === 'AR');
    const posted = staging.postStaged(i, a.reference);
    const value = type === 'AR' ? currency.homeValue(i, cur, amount) : undefined;
    if (value !== undefined) i.core.relate(posted.id, 'Home Value', String(value), i.id);
    const used = useCredits(i, type, a.counterparty, date);
    const open = new Map(openInvoices(i, type, a.counterparty).map((x) => [String(x.inv.id), x]));
    const given = lines.length > 0
      ? lines.map(([id, minor]) => ({ id, minor: Number(minor) || 0 }))
      : propose(i, type, a.counterparty, amount).map((p) => ({ id: String(p.inv.id), minor: p.allocate }));
    let allocatedTotal = 0;
    for (const { id, minor } of given.filter((g) => g.minor !== 0)) {
      const x = open.get(id);
      if (!x) throw new Refused(`Invoice ${id} is not an outstanding invoice of ${a.counterparty}.`);
      if (minor < 0 || minor > x.outstanding) throw new Refused(`More than ${x.inv.reference} has outstanding.`);
      allocatedTotal += minor;
      if (allocatedTotal > amount) throw new Refused('More is allocated to invoices than the amount.');
      addAllocation(i, x.inv.id, `${a.reference}-alloc-${x.inv.id}`, minor, date);
    }
    let creditNote = '';
    if (amount > allocatedTotal) {
      creditNote = `CN-${a.reference}`;
      if (i.existing('Credit Notes', creditNote)) throw new Refused(`A credit note "${creditNote}" already exists.`);
      const node = i.thingIn('Credit Notes', creditNote, 'Credit Note');
      i.core.relate(node.id, 'Invoice Type', type, i.id);
      i.core.relate(node.id, 'Counterparty', i.contact(a.counterparty).id, i.id);
      i.core.relate(node.id, 'Date', date, i.id);
      i.core.relate(node.id, 'Amount', String(amount - allocatedTotal), i.id);
      i.core.relate(node.id, 'Payment', a.reference, i.id);
    }
    return { used, allocated: allocatedTotal, creditNote };
  });
}

const settlementParams = (who: string) => ['reference', 'businessName', 'ledger', who, 'amountMinor', 'transdate', 'description'];

/** An invoice's lines from the request's line items: description,
 * quantity, unit price, amount, tax, item. */
function invoiceLines(lines: string[][]): invoices.CoreInvoiceLine[] {
  const given = (v: string | undefined) => (v === '' || v === undefined ? undefined : Number(v));
  return lines.map(([description, quantity, unitPrice, amount, taxMinor, item]) => ({
    description,
    amount: Number(amount),
    tax: given(taxMinor) ?? 0,
    quantity: given(quantity),
    unitPrice: given(unitPrice),
    item: item || undefined,
  }));
}

export const INVOICE_CALLS: Record<string, CoreCall> = {
  createInvoice: {
    params: ['invoiceType', 'businessName', 'ledger', 'reference', 'counterpartyName', 'invoiceDate', 'description', 'taxCode'],
    run: (a, s, _t, lines) => {
      const inv = invoices.createInvoice(inst(a, s), { type: a.invoiceType as invoices.InvoiceType, reference: a.reference, counterparty: a.counterpartyName, date: a.invoiceDate || undefined, lines: invoiceLines(lines), taxCode: a.taxCode || undefined });
      return { row: [inv.id] };
    },
  },
  // A draft posted: to the revenue or expense account, its tax to the tax
  // account (or its tax rate's).
  postInvoiceById: {
    params: ['id', 'revenueOrExpenseAccount', 'taxAccount', 'restockInventory'],
    run: (a, s) => {
      const i = inst({}, s);
      void invoices.postInvoice(i, byId(i, a.id).reference, a.revenueOrExpenseAccount, a.taxAccount || undefined);
    },
  },
  listDraftInvoices: {
    params: ['businessName', 'ledger', 'invoiceType'],
    run: (a, s) => {
      const i = inst(a, s);
      const drafts = invoices.invoices(i, a.invoiceType as invoices.InvoiceType, 'all').filter((x) => x.status === 'draft').reverse();
      return { row: [encodeList(drafts.map((inv) => encodeInvoice(i, inv)))] };
    },
  },
  discardDraftInvoice: {
    params: ['id'],
    run: (a, s) => {
      const i = inst({}, s);
      invoices.discardDraftInvoice(i, byId(i, a.id).reference);
    },
  },
  generateSalesInvoices: {
    params: ['businessName', 'ledger', 'date'],
    run: (a, s) => ({ header: ['reference'], rows: invoices.generateSalesInvoices(inst(a, s), a.date).map((r) => [r]) }),
  },
  generatePurchaseOrders: {
    params: ['businessName', 'ledger', 'date'],
    run: (a, s) => ({ header: ['reference'], rows: reorder.generatePurchaseOrders(inst(a, s), a.date).map((r) => [r]) }),
  },
  listTaxRates: {
    params: ['businessName'],
    run: (a, s) => ({ header: ['name', 'rate', 'jurisdiction', 'account'], rows: tax.taxRates(inst(a, s)).map((r) => [r.name, r.rate, r.jurisdiction, r.account]) }),
  },
  setTaxRate: {
    params: ['businessName', 'name', 'rate', 'jurisdiction'],
    run: (a, s) => ({ row: [tax.setTaxRate(inst(a, s), a.name, Number(a.rate), a.jurisdiction).account] }),
  },
  removeTaxRate: { params: ['businessName', 'name'], run: (a, s) => tax.removeTaxRate(inst(a, s), a.name) },

  listInvoices: {
    params: ['businessName', 'ledger', 'invoiceType', 'source', 'limit', 'offset'],
    run: (a, s) => {
      const i = inst(a, s);
      const all = invoices.invoices(i, (a.invoiceType || undefined) as invoices.InvoiceType | undefined, a.source || 'manual');
      const offset = Number(a.offset) || 0;
      const page = all.slice(offset, offset + (Number(a.limit) || 50));
      return { row: [all.length, encodeList(page.map((inv) => encodeInvoice(i, inv)))] };
    },
  },
  getInvoiceById: { params: ['id'], run: (a, s) => ({ row: ['1', encodeInvoice(inst({}, s), byId(inst({}, s), a.id))] }) },
  getInvoiceOutstanding: {
    params: ['id'],
    run: (a, s) => {
      const i = inst({}, s);
      const inv = byId(i, a.id);
      return { row: [inv.status === 'posted' ? inv.total + inv.tax - allocated(i, inv) : 0] };
    },
  },
  // A payment already posted, allocated to an invoice it settles.
  allocatePaymentToInvoice: {
    params: ['id', 'paymentReference', 'allocatedMinor', 'allocationDate', 'paymentAccount'],
    run: (a, s) => {
      const i = inst({}, s);
      const inv = byId(i, a.id);
      const amount = Number(a.allocatedMinor);
      if (!(amount > 0)) throw new Refused('The amount allocated must be positive.');
      if (amount > inv.total + inv.tax - allocated(i, inv)) throw new Refused(`More than ${inv.reference} has outstanding.`);
      i.store.tx(() => {
        const node = i.core.ensure(a.paymentReference, i.core.ensure('Allocations', inv.id, i.id).id, i.id);
        i.core.relate(node.id, 'Amount', String(amount), i.id);
        i.core.relate(node.id, 'Date', a.allocationDate || null, i.id);
      });
    },
  },
  // How an amount would settle a counterparty's open invoices: credit
  // notes first, then the amount, the oldest invoice first.
  proposeAllocation: {
    params: ['businessName', 'ledger', 'invoiceType', 'counterparty', 'amountMinor'],
    run: (a, s) => ({
      header: ['invoice_id', 'reference', 'invoice_date', 'outstanding_minor', 'credit_minor', 'allocate_minor'],
      rows: propose(inst(a, s), a.invoiceType as invoices.InvoiceType, a.counterparty, Number(a.amountMinor) || 0).map((p) => [p.inv.id, p.inv.reference, p.inv.date, p.outstanding, p.credit, p.allocate]),
    }),
  },
  // A receipt or payment posted and allocated in one transaction.
  recordSettlement: {
    params: ['invoiceType', 'businessName', 'ledger', 'counterparty', 'reference', 'amountMinor', 'transdate', 'description', 'approvedFxCostMinor'],
    run: (a, s, _t, lines) => {
      const r = recordSettlement(inst(a, s), a, lines);
      return { row: [r.used, r.allocated, r.creditNote] };
    },
  },
  // What paying a counterparty an amount in their currency would need
  // bought first.
  currencyShortfall: {
    params: ['businessName', 'ledger', 'counterparty', 'amountMinor'],
    run: (a, s) => {
      const i = inst(a, s);
      const cur = currency.contactCurrency(i, a.counterparty);
      const r = currency.currencyShortfall(i, cur, Number(a.amountMinor) || 0);
      return { row: [cur, r.held, r.short, r.rate ?? '', r.cost] };
    },
  },
  listCreditNotes: {
    params: ['businessName', 'ledger', 'invoiceType'],
    run: (a, s) => ({
      header: ['reference', 'counterparty', 'date', 'amount_minor', 'used_minor', 'open_minor', 'payment_reference'],
      rows: creditNotes(inst(a, s), a.invoiceType as invoices.InvoiceType).map((c) => [c.reference, c.counterparty, c.date, c.amount, c.used, c.amount - c.used, c.payment]),
    }),
  },
  stageARReceipt: { params: settlementParams('customer'), run: (a, s) => stageSettlement(inst(a, s), a.reference, a.customer, Number(a.amountMinor), a.transdate, a.description, true) },
  postARReceipt: { params: ['reference', 'businessName', 'ledger'], run: (a, s) => void staging.postStaged(inst(a, s), a.reference) },
  stageAPPayment: { params: settlementParams('vendor'), run: (a, s) => stageSettlement(inst(a, s), a.reference, a.vendor, Number(a.amountMinor), a.transdate, a.description, false) },
  postAPPayment: { params: ['reference', 'businessName', 'ledger'], run: (a, s) => void staging.postStaged(inst(a, s), a.reference) },
};

// --- what customers owe and providers are owed --------------------------------------

/** Whole days from one date to another. */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** What a contact says, as a number, if anything. */
function contactNumber(i: Instance, name: string, relation: string): number | undefined {
  return i.core.number(i.contact(name).id, relation);
}

/** What has been allocated to an invoice by a date. */
function allocatedBy(i: Instance, inv: invoices.CoreInvoice, asOf: string): number {
  const folder = i.store.child(inv.id, 'Allocations');
  return (folder ? i.store.children(folder.id) : [])
    .filter((a) => (i.core.value(a.id, 'Date') ?? '') <= asOf)
    .reduce((t, a) => t + Number(i.core.value(a.id, 'Amount') ?? 0), 0);
}

/** An invoice falls due its counterparty's payment terms (30 days if
 * none) after its date. */
export function dueDate(i: Instance, inv: invoices.CoreInvoice): string {
  return addDays(inv.date, contactNumber(i, inv.counterparty, 'Payment Terms Days') ?? 30);
}

/** Overdue days bucketed by the counterparty's own payment terms. */
function bucket(days: number, terms: number): string {
  if (terms === 0) return days <= 0 ? 'Due immediately' : 'Over 0';
  for (let n = 1; n <= 3; n++) if (days <= terms * n) return `${terms * (n - 1) + 1}-${terms * n}`;
  return `Over ${terms * 3}`;
}

interface Aged {
  invoice: invoices.CoreInvoice;
  due: string;
  outstanding: number;
  daysOverdue: number;
  bucket: string;
}

/** Each posted invoice of a type with something outstanding on a date,
 * the longest overdue first. */
function aged(i: Instance, type: invoices.InvoiceType, asOf: string): Aged[] {
  return invoices
    .invoices(i, type, 'all')
    .filter((inv) => inv.status === 'posted' && inv.date <= asOf)
    .map((inv) => {
      const outstanding = inv.total + inv.tax - allocatedBy(i, inv, asOf);
      const due = dueDate(i, inv);
      const daysOverdue = Math.max(0, daysBetween(due, asOf));
      return { invoice: inv, due, outstanding, daysOverdue, bucket: bucket(daysOverdue, contactNumber(i, inv.counterparty, 'Payment Terms Days') ?? 30) };
    })
    .filter((r) => r.outstanding > 0)
    .sort((a, b) => b.daysOverdue - a.daysOverdue);
}

/** The aged invoices summed by counterparty. */
function agedByCounterparty(rows: Aged[]): { counterparty: string; outstanding: number; oldest: number }[] {
  const by = new Map<string, { outstanding: number; oldest: number }>();
  for (const r of rows) {
    const t = by.get(r.invoice.counterparty) ?? { outstanding: 0, oldest: 0 };
    t.outstanding += r.outstanding;
    t.oldest = Math.max(t.oldest, r.daysOverdue);
    by.set(r.invoice.counterparty, t);
  }
  return [...by.entries()].map(([counterparty, t]) => ({ counterparty, ...t })).sort((a, b) => b.outstanding - a.outstanding);
}

const asOfDate = (a: Args) => a.asOfDate || today();

/** What is outstanding on a posted invoice on a date. */
export function outstandingOn(i: Instance, inv: invoices.CoreInvoice, asOf: string): number {
  return inv.total + inv.tax - allocatedBy(i, inv, asOf);
}

export const RECEIVABLE_CALLS: Record<string, CoreCall> = {
  getAgedInvoices: {
    params: ['businessName', 'ledger', 'invoiceType', 'asOfDate'],
    run: (a, s) => ({
      header: ['invoice_id', 'reference', 'counterparty', 'invoice_date', 'due_date', 'outstanding_minor', 'days_overdue', 'bucket'],
      rows: aged(inst(a, s), a.invoiceType as invoices.InvoiceType, asOfDate(a)).map((r) => [r.invoice.id, r.invoice.reference, r.invoice.counterparty, r.invoice.date, r.due, r.outstanding, r.daysOverdue, r.bucket]),
    }),
  },
  getAgedSummary: {
    params: ['businessName', 'ledger', 'invoiceType', 'asOfDate'],
    run: (a, s) => ({
      header: ['counterparty', 'outstanding_minor', 'oldest_days_overdue'],
      rows: agedByCounterparty(aged(inst(a, s), a.invoiceType as invoices.InvoiceType, asOfDate(a))).map((r) => [r.counterparty, r.outstanding, r.oldest]),
    }),
  },
  // A customer's posted sales invoices to a date: each one's total, what has been paid and what is outstanding.
  getCustomerStatement: {
    params: ['businessName', 'ledger', 'customer', 'asOfDate'],
    run: (a, s) => {
      const i = inst(a, s);
      const asOf = asOfDate(a);
      const lines = invoices
        .invoices(i, 'AR', 'all')
        .filter((inv) => inv.counterparty === a.customer && inv.status === 'posted' && inv.date <= asOf)
        .sort((x, y) => x.date.localeCompare(y.date))
        .map((inv) => {
          const total = inv.total + inv.tax;
          const paid = allocatedBy(i, inv, asOf);
          const outstanding = total - paid;
          const status = outstanding <= 0 ? 'Paid' : paid > 0 ? 'Partially paid' : 'Outstanding';
          return [String(inv.id), inv.reference, inv.date, dueDate(i, inv), String(total), String(paid), String(outstanding), status];
        });
      const credits = creditNotes(i, 'AR', a.customer, asOf).map((c) => [String(c.id), c.reference, c.date, '', String(-c.amount), String(-c.used), String(c.used - c.amount), 'Credit note']);
      const owed = lines.reduce((t, l) => t + Math.max(0, Number(l[6])), 0) + credits.reduce((t, l) => t + Number(l[6]), 0);
      lines.push(...credits);
      lines.sort((x, y) => x[2].localeCompare(y[2]));
      return { row: [a.customer, asOf, encodeList(lines.map(encodeList)), owed] };
    },
  },
  // Every line of a counterparty's posted invoices, the latest first.
  getCounterpartyHistory: {
    params: ['businessName', 'ledger', 'counterparty'],
    run: (a, s) => ({
      header: ['invoice_reference', 'invoice_date', 'document_type', 'description', 'quantity', 'unit_price_minor', 'amount_minor'],
      rows: invoices
        .invoices(inst(a, s), undefined, 'all')
        .filter((inv) => inv.counterparty === a.counterparty && inv.status === 'posted')
        .sort((x, y) => y.date.localeCompare(x.date))
        .flatMap((inv) => inv.lines.map((l) => [inv.reference, inv.date, 'invoice', l.description, l.quantity ?? '', l.unitPrice ?? '', l.amount])),
    }),
  },
  // What a contact owes against their credit limit.
  getCreditStatus: {
    params: ['name'],
    run: (a, s) => {
      const i = inst({}, s);
      const balance = Math.abs(i.balance(i.contact(a.name).id));
      const limit = contactNumber(i, a.name, 'Credit Limit');
      return { row: [balance, limit ?? '', String(limit !== undefined && balance > limit), limit === undefined ? '' : limit - balance] };
    },
  },
  // Customers with overdue invoices, at the reminder level they have had and the next.
  getReminderCandidates: {
    params: ['businessName', 'ledger', 'asOfDate'],
    run: (a, s) => {
      const i = inst(a, s);
      return {
        header: ['counterparty', 'current_level', 'next_level', 'outstanding_minor', 'oldest_days_overdue'],
        rows: agedByCounterparty(aged(i, 'AR', asOfDate(a)).filter((r) => r.daysOverdue > 0)).map((r) => {
          const level = contactNumber(i, r.counterparty, 'Reminder Level') ?? 0;
          return [r.counterparty, level, Math.min(3, level + 1), r.outstanding, r.oldest];
        }),
      };
    },
  },
  // A reminder sent: the customer's reminder level goes up, to at most 3.
  sendReminder: {
    params: ['counterparty'],
    run: (a, s) => {
      const i = inst({}, s);
      const level = Math.min(3, (contactNumber(i, a.counterparty, 'Reminder Level') ?? 0) + 1);
      i.store.tx(() => i.core.relate(i.contact(a.counterparty).id, 'Reminder Level', String(level), i.id));
      return { row: [level] };
    },
  },
  resetReminder: {
    params: ['counterparty'],
    run: (a, s) => {
      const i = inst({}, s);
      i.store.tx(() => i.core.relate(i.contact(a.counterparty).id, 'Reminder Level', null, i.id));
    },
  },
  // Each posted sales line in a period, and the lines summed by a hierarchy of the items.
  getSalesReport: {
    params: ['businessName', 'ledger', 'fromDate', 'toDate', 'itemHierarchy'],
    run: (a, s) => {
      const i = inst(a, s);
      const lines = invoices
        .invoices(i, 'AR', 'all')
        .filter((inv) => inv.status === 'posted' && (!a.fromDate || inv.date >= a.fromDate) && (!a.toDate || inv.date <= a.toDate))
        .sort((x, y) => x.date.localeCompare(y.date) || x.reference.localeCompare(y.reference))
        .flatMap((inv) => inv.lines.map((l) => ({ inv, l })));
      const detailed = lines.map(({ inv, l }) => encodeList([inv.date, inv.reference, l.item ?? '', l.description, l.quantity === undefined ? '' : String(l.quantity), l.unitPrice === undefined ? '' : String(l.unitPrice), String(l.amount)]));
      const groups = new Map<string, { quantity: number; amount: number }>();
      if (a.itemHierarchy) {
        for (const { l } of lines) {
          const group = (l.item && ops.groupOf(i, l.item, a.itemHierarchy)) || '';
          const t = groups.get(group) ?? { quantity: 0, amount: 0 };
          t.quantity += l.quantity ?? 0;
          t.amount += l.amount;
          groups.set(group, t);
        }
      }
      const summary = [...groups.entries()].sort(([x], [y]) => x.localeCompare(y)).map(([g, t]) => encodeList([g, String(t.quantity), String(t.amount)]));
      const quantity = lines.reduce((t, { l }) => t + (l.quantity ?? 0), 0);
      const amount = lines.reduce((t, { l }) => t + l.amount, 0);
      return { row: [encodeList(detailed), encodeList(summary), quantity, amount, a.itemHierarchy || ''] };
    },
  },
};

// --- invoices on account, as e-invoices and as PDFs -----------------------------------

/** An invoice and its stock movement posted together: each item line is a
 * purchase into, or a sale from, the location on account with the
 * counterparty; any other line goes to the revenue or expense account. */
function postOnAccount(i: Instance, a: Args, lines: invoices.CoreInvoiceLine[]): invoices.CoreInvoice {
  const type = a.invoiceType as invoices.InvoiceType;
  if (type !== 'AR' && type !== 'AP') throw new Refused('An invoice is a sale (AR) or a purchase (AP).');
  if (lines.length === 0) throw new Refused('An invoice needs at least one line.');
  return i.store.tx(() => {
    const created = invoices.createInvoice(i, { type, reference: a.reference, counterparty: a.counterpartyName, date: a.invoiceDate || undefined, lines });
    const items = lines.filter((l) => l.item && i.existing('Items', l.item));
    const rest = lines.filter((l) => !items.includes(l));
    items.forEach((l, n) => {
      const trade = { item: l.item!, quantity: l.quantity ?? 1, unitMinor: l.unitPrice ?? Math.round(l.amount / (l.quantity ?? 1)), location: a.locationName || undefined, counterparty: a.counterpartyName, taxMinor: l.tax, reference: `${a.reference}-${n + 1}`, date: a.invoiceDate || undefined };
      const entry = type === 'AP' ? ops.purchase(i, trade) : ops.sell(i, trade);
      i.core.relate(entry.id, 'Invoice', created.id, i.id);
    });
    if (rest.length > 0) {
      const contact = i.contact(a.counterpartyName);
      const sign = type === 'AR' ? 1 : -1;
      const amount = rest.reduce((t, l) => t + l.amount, 0);
      const taxed = rest.reduce((t, l) => t + l.tax, 0);
      const posting = [
        { account: i.contactAccount(contact).id, amount: sign * (amount + taxed) },
        { account: i.accountNamed(a.revenueOrExpenseAccount || (type === 'AR' ? 'Sales Revenue' : 'Expense')).id, amount: -sign * amount },
      ];
      if (taxed) posting.push({ account: i.accountNamed(a.taxAccount || 'Sales Tax Payable').id, amount: -sign * taxed });
      i.post(i.freeReference(a.reference), posting, { date: a.invoiceDate || undefined, relations: { Counterparty: contact.id, Invoice: created.id } });
    }
    i.core.relate(created.id, 'Status', 'posted', i.id);
    return invoices.invoice(i, a.reference);
  });
}

export const EINVOICE_CALLS: Record<string, CoreCall> = {
  postOnAccountInvoice: {
    params: ['invoiceType', 'businessName', 'ledger', 'reference', 'counterpartyName', 'invoiceDate', 'description', 'locationName', 'revenueOrExpenseAccount', 'taxAccount'],
    run: (a, s, _t, lines) => ({ row: [postOnAccount(inst(a, s), a, invoiceLines(lines)).id] }),
  },
  // An on-account invoice of one line that is not stock (for the step runner).
  postOnAccountInvoiceSimple: {
    params: ['invoiceType', 'businessName', 'ledger', 'reference', 'counterpartyName', 'invoiceDate', 'description', 'amountMinor', 'taxMinor'],
    run: (a, s) =>
      ({ row: [postOnAccount(inst(a, s), { ...a, locationName: '', revenueOrExpenseAccount: '', taxAccount: '' }, invoiceLines([[a.description, '', '', a.amountMinor, a.taxMinor, '']])).id] }),
  },
  exportInvoiceAsEInvoice: {
    params: ['id'],
    run: (a, s) => {
      const i = inst({}, s);
      return { row: [einvoice.exportUbl(i, byId(i, a.id))] };
    },
  },
  // A provider's e-invoice as a draft purchase invoice, checked against a purchase order when one is named.
  importEInvoice: {
    params: ['xml', 'businessName', 'ledger', 'vendorName', 'poReference'],
    run: (a, s) => {
      const r = einvoice.importUbl(inst(a, s), a.xml, a.vendorName, a.poReference || undefined);
      return { row: [r.invoice.id, encodeList(r.discrepancies.map((d) => encodeList([d.field, d.poValue, d.invoiceValue])))] };
    },
  },
  // What was billed under each reference, as one PDF invoice (base64).
  exportInvoicePdf: {
    params: ['invoiceReference', 'customerName', 'date', 'businessName', 'ledger', 'lineReferences'],
    run: async (a, s) => {
      const i = inst(a, s);
      const references = a.lineReferences ? splitCsvLine(a.lineReferences).map(unescapeAscii) : [a.invoiceReference];
      const core = openCore();
      const pdf = await einvoice.invoicePdf(i, {
        reference: a.invoiceReference,
        customer: a.customerName,
        date: a.date,
        postedBy: s.user,
        references,
        words: (language) => translations(language, i.business.name, s.user),
        defaultLanguage: core.value(core.at(['Application', 'Languages']).id, 'Default'),
      });
      return { row: [pdf.toString('base64')] };
    },
  },
};
