// The core's frontend API: invoices as the invoice screens read them,
// receipts from customers and payments to providers, and the allocation
// of a receipt or payment to the invoices it settles. The replies are in
// the shape the frontend's API module reads (frontend/src/lib/api.ts).
// Docs: docs/pm-core-middleware.md, "The frontend API".

import { NotFound, Refused, type Instance } from './core.js';
import * as invoices from './invoices.js';
import * as currency from './currency.js';
import * as staging from './staging.js';
import { encodeList } from './calls-session.js';
import { type CoreCall, inst } from './context.js';

/** An invoice as the screens decode it, then its tax code. */
function encodeInvoice(i: Instance, inv: invoices.CoreInvoice): string {
  const lines = inv.lines.map((l, n) => encodeList([String(n + 1), l.description, '', '', String(l.amount), String(l.tax), '', '']));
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

const settlementParams = (who: string) => ['reference', 'businessName', 'ledger', who, 'amountMinor', 'transdate', 'description'];

export const INVOICE_CALLS: Record<string, CoreCall> = {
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
  getInvoiceById: { params: ['id'], run: (a, s) => ({ row: [encodeInvoice(inst({}, s), byId(inst({}, s), a.id))] }) },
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
  stageARReceipt: { params: settlementParams('customer'), run: (a, s) => stageSettlement(inst(a, s), a.reference, a.customer, Number(a.amountMinor), a.transdate, a.description, true) },
  postARReceipt: { params: ['reference', 'businessName', 'ledger'], run: (a, s) => void staging.postStaged(inst(a, s), a.reference) },
  stageAPPayment: { params: settlementParams('vendor'), run: (a, s) => stageSettlement(inst(a, s), a.reference, a.vendor, Number(a.amountMinor), a.transdate, a.description, false) },
  postAPPayment: { params: ['reference', 'businessName', 'ledger'], run: (a, s) => void staging.postStaged(inst(a, s), a.reference) },
};
