// Invoices in the core: a sales (AR) or purchase (AP) invoice kept as a
// thing of the business, written as a draft and posted once. The same
// rules as the original middleware's (docs/pm-domain-reference.md,
// "Invoices — AR and AP share one mechanism"), in the core's own terms.
// Docs: docs/pm-core-middleware.md, "Invoices".
import { Instance, NotFound, Refused, today } from './core.js';
import type { Node } from './store.js';
import { inCurrency } from './currency.js';
import { taxRate, taxOn } from './tax.js';

export type InvoiceType = 'AR' | 'AP';
export type InvoiceStatus = 'draft' | 'posted' | 'void';

export interface CoreInvoiceLine {
  description: string;
  amount: number;
  tax: number;
  quantity?: number;
  unitPrice?: number;
  /** The item billed, if any. */
  item?: string;
}

export interface CoreInvoice {
  id: number;
  reference: string;
  type: InvoiceType;
  counterparty: string;
  date: string;
  source: string;
  status: InvoiceStatus;
  /** Its tax rate, or ''. */
  taxCode: string;
  lines: CoreInvoiceLine[];
  total: number;
  tax: number;
}

export interface NewInvoice {
  type: InvoiceType;
  reference: string;
  counterparty: string;
  date?: string;
  /** 'manual' (the default) or 'pos'. */
  source?: string;
  lines: CoreInvoiceLine[];
  /** A tax rate: each line given no tax is taxed at it, and posting with
   * no tax account posts the tax to its account. */
  taxCode?: string;
}

function read(inst: Instance, node: Node): CoreInvoice {
  const lines = inst.core.things(node.id, 'Invoice Line').map((l) => ({
    description: inst.core.value(l.id, 'Description') ?? '',
    amount: inst.core.number(l.id, 'Amount') ?? 0,
    tax: inst.core.number(l.id, 'Tax') ?? 0,
    quantity: inst.core.number(l.id, 'Quantity'),
    unitPrice: inst.core.number(l.id, 'Unit Price'),
    item: inst.core.related(l.id, 'Item')?.name,
  }));
  return {
    id: node.id,
    reference: node.name,
    type: (inst.core.value(node.id, 'Invoice Type') ?? 'AR') as InvoiceType,
    counterparty: inst.core.related(node.id, 'Counterparty')?.name ?? '',
    date: inst.core.value(node.id, 'Date') ?? '',
    source: inst.core.value(node.id, 'Source') ?? 'manual',
    status: (inst.core.value(node.id, 'Status') ?? 'draft') as InvoiceStatus,
    taxCode: inst.core.related(node.id, 'Tax Code')?.name ?? '',
    lines,
    total: lines.reduce((s, l) => s + l.amount, 0),
    tax: lines.reduce((s, l) => s + l.tax, 0),
  };
}

/** A draft invoice, under the business's Invoices, named by its
 * reference, with a line per thing billed. */
export function createInvoice(inst: Instance, input: NewInvoice): CoreInvoice {
  if (input.lines.length === 0) throw new Refused('An invoice needs at least one line.');
  return inst.store.tx(() => {
    const contact = inst.contact(input.counterparty);
    if (inst.existing('Invoices', input.reference)) throw new Refused(`An invoice "${input.reference}" already exists.`);
    const node = inst.thingIn('Invoices', input.reference, 'Invoice');
    inst.core.relate(node.id, 'Invoice Type', input.type, inst.id);
    inst.core.relate(node.id, 'Counterparty', contact.id, inst.id);
    inst.core.relate(node.id, 'Date', input.date || today(), inst.id);
    inst.core.relate(node.id, 'Source', input.source || 'manual', inst.id);
    inst.core.relate(node.id, 'Status', 'draft', inst.id);
    const rate = input.taxCode ? taxRate(inst, input.taxCode) : undefined;
    if (rate) inst.core.relate(node.id, 'Tax Code', inst.existing('Tax Rates', rate.name)!.id, inst.id);
    const lines = rate ? input.lines.map((l) => (l.tax ? l : { ...l, tax: taxOn(l.amount, rate.rate) })) : input.lines;
    lines.forEach((l, n) => {
      const line = inst.core.thing(`Line ${n + 1}`, node.id, 'Invoice Line', inst.id);
      inst.core.relate(line.id, 'Description', l.description, inst.id);
      inst.core.relate(line.id, 'Amount', String(l.amount), inst.id);
      if (l.tax) inst.core.relate(line.id, 'Tax', String(l.tax), inst.id);
      if (l.quantity !== undefined) inst.core.relate(line.id, 'Quantity', String(l.quantity), inst.id);
      if (l.unitPrice !== undefined) inst.core.relate(line.id, 'Unit Price', String(l.unitPrice), inst.id);
      if (l.item) inst.core.relate(line.id, 'Item', inst.require('Items', l.item, 'item').id, inst.id);
    });
    return read(inst, node);
  });
}

/** One invoice by its reference. */
export function invoice(inst: Instance, reference: string): CoreInvoice {
  return read(inst, inst.require('Invoices', reference, 'invoice'));
}

/** The business's invoices of one type (both when none is given), and of
 * one source ('all' for every source), newest first. */
export function invoices(inst: Instance, type?: InvoiceType, source = 'manual'): CoreInvoice[] {
  const root = inst.existingBranch('Invoices');
  if (!root) return [];
  return inst.core
    .things(root.id, 'Invoice')
    .map((n) => read(inst, n))
    .filter((i) => (!type || i.type === type) && (source === 'all' || i.source === source))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

/** Posts a draft: a sale to the customer's account against the revenue
 * account and Sales Tax Payable; a purchase from the provider's account
 * against the expense account and the tax account. The entry is named by
 * the invoice's reference and related to it. */
export function postInvoice(inst: Instance, reference: string, account: string, taxAccountGiven?: string): Node {
  return inst.store.tx(() => {
    const node = inst.require('Invoices', reference, 'invoice');
    const inv = read(inst, node);
    if (inv.status !== 'draft') throw new Refused(`Invoice ${reference} is ${inv.status}, not a draft.`);
    // No tax account given: its tax rate's account, or Sales Tax Payable.
    const taxAccount = taxAccountGiven || (inv.taxCode ? taxRate(inst, inv.taxCode).account : 'Sales Tax Payable');
    const contact = inst.contact(inv.counterparty);
    const sign = inv.type === 'AR' ? 1 : -1;
    // A counterparty in a foreign currency is invoiced in it: the revenue
    // or expense and the tax go to their siblings in that currency.
    const counterparty = inst.contactAccount(contact);
    const unit = inst.unitOf(counterparty.id) || undefined;
    const lines = [
      { account: counterparty.id, amount: sign * (inv.total + inv.tax) },
      { account: inCurrency(inst, inst.accountNamed(account), unit).id, amount: -sign * inv.total },
    ];
    if (inv.tax) lines.push({ account: inCurrency(inst, inst.accountNamed(taxAccount), unit).id, amount: -sign * inv.tax });
    const entry = inst.post(reference, lines, { date: inv.date, relations: { Counterparty: contact.id, Invoice: node.id } });
    inst.core.relate(node.id, 'Status', 'posted', inst.id);
    return entry;
  });
}

export interface CoreUninvoicedDispatch {
  entry: number;
  reference: string;
  date: string;
  amount: number;
  tax: number;
}

/** The deliveries against sales orders (a sale related to an Order,
 * debiting a customer) that no invoice, other than a void one, carries
 * yet, by customer. */
export function proposeSalesInvoices(inst: Instance): { customer: string; dispatches: CoreUninvoicedDispatch[]; amount: number; tax: number }[] {
  const invoiced = new Set<number>();
  for (const inv of invoices(inst, 'AR', 'all')) {
    if (inv.status === 'void') continue;
    for (const line of inst.core.things(inv.id, 'Invoice Line')) {
      const d = inst.core.related(line.id, 'Dispatch');
      if (d) invoiced.add(d.id);
    }
  }
  const byCustomer = new Map<string, CoreUninvoicedDispatch[]>();
  for (const { customer, ...d } of orderDeliveries(inst)) {
    if (invoiced.has(d.entry)) continue;
    byCustomer.set(customer, [...(byCustomer.get(customer) ?? []), d]);
  }
  return [...byCustomer]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([customer, dispatches]) => ({ customer, dispatches, amount: dispatches.reduce((s, d) => s + d.amount, 0), tax: dispatches.reduce((s, d) => s + d.tax, 0) }));
}

/** Every delivery against a sales order (a sale related to an Order,
 * debiting a customer), oldest first, with its customer. */
export function orderDeliveries(inst: Instance): (CoreUninvoicedDispatch & { customer: string })[] {
  const entries = inst.store.child(inst.ledger.id, 'Entries');
  const out: (CoreUninvoicedDispatch & { customer: string })[] = [];
  for (const entry of entries ? inst.core.things(entries.id, 'Entry') : []) {
    if (!inst.core.related(entry.id, 'Order')) continue;
    const customer = inst.core.related(entry.id, 'Counterparty');
    if (!customer) continue;
    const account = inst.contactAccount(customer);
    if (inst.typeOf(account.id) !== 'Asset') continue;
    const lines = inst.store.entryLines(entry.id);
    const owed = lines.filter((l) => l.account === account.id).reduce((s, l) => s + l.amount, 0);
    if (owed <= 0) continue;
    const taxAccount = inst.accountNamed('Sales Tax Payable').id;
    const tax = -lines.filter((l) => l.account === taxAccount).reduce((s, l) => s + l.amount, 0);
    out.push({ entry: entry.id, reference: entry.name, date: inst.store.entryDate(entry.id) ?? '', amount: owed - tax, tax, customer: customer.name });
  }
  return out;
}

/** Writes the proposed sales invoices, INV-AUTO-<date>-<n>, a line per
 * delivery related to it (`Dispatch`). The deliveries already posted the
 * sales, so each invoice is recorded as posted (`Posted By` the first
 * delivery) rather than posted again. */
export function generateSalesInvoices(inst: Instance, date: string): string[] {
  if (!date) throw new Refused('The invoice date is required.');
  return inst.store.tx(() =>
    proposeSalesInvoices(inst).map((p) => {
      let n = 1;
      while (inst.existing('Invoices', `INV-AUTO-${date}-${n}`)) n++;
      const reference = `INV-AUTO-${date}-${n}`;
      const inv = createInvoice(inst, { type: 'AR', reference, counterparty: p.customer, date, lines: p.dispatches.map((d) => ({ description: `Dispatch ${d.reference}`, amount: d.amount, tax: d.tax })) });
      const lines = inst.core.things(inv.id, 'Invoice Line');
      p.dispatches.forEach((d, i) => inst.core.relate(lines[i].id, 'Dispatch', d.entry, inst.id));
      inst.core.relate(inv.id, 'Status', 'posted', inst.id);
      inst.core.relate(inv.id, 'Posted By', p.dispatches[0].entry, inst.id);
      return reference;
    })
  );
}

/** Discards a draft: void, never posted. */
export function discardDraftInvoice(inst: Instance, reference: string): void {
  inst.store.tx(() => {
    const node = inst.existing('Invoices', reference);
    if (!node) throw new NotFound(`No invoice named "${reference}".`);
    const status = read(inst, node).status;
    if (status !== 'draft') throw new Refused(`Invoice ${reference} is ${status}, not a draft: only a draft can be discarded.`);
    inst.core.relate(node.id, 'Status', 'void', inst.id);
  });
}
