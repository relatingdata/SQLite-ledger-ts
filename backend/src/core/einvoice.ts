// Invoices leaving and arriving as documents: a posted invoice exported as
// a UBL 2.1 e-invoice and imported by the other business as a draft
// purchase invoice, checked against its purchase order; and an invoice as
// a PDF, in the customer's language.
// Docs: docs/pm-core-middleware.md, "E-invoices and invoice PDFs".

import pdfmake from 'pdfmake';
import type { TableCell, TDocumentDefinitions } from 'pdfmake/interfaces.js';
import { NotFound, Refused, type Instance } from './core.js';
import * as invoices from './invoices.js';
import { homeCurrency } from './currency.js';

function xmlEscape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

const decimal = (minor: number) => (minor / 100).toFixed(2);

/** A posted invoice as a UBL 2.1 (Peppol BIS Billing 3.0) document. */
export function exportUbl(inst: Instance, inv: invoices.CoreInvoice): string {
  if (inv.status !== 'posted') throw new Refused(`Invoice ${inv.reference} must be posted before it is exported as an e-invoice.`);
  const currency = homeCurrency(inst) || 'AUD';
  const amount = (tag: string, minor: number) => `<cbc:${tag} currencyID="${currency}">${decimal(minor)}</cbc:${tag}>`;
  const lines = inv.lines
    .map(
      (l, n) => `  <cac:InvoiceLine>
    <cbc:ID>${n + 1}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="EA">${l.quantity ?? 1}</cbc:InvoicedQuantity>
    ${amount('LineExtensionAmount', l.amount)}
    <cac:Item>
      <cbc:Name>${xmlEscape(l.description)}</cbc:Name>
    </cac:Item>
    <cac:Price>
      ${amount('PriceAmount', l.unitPrice ?? l.amount)}
    </cac:Price>
  </cac:InvoiceLine>`
    )
    .join('\n');
  const [supplier, customer] = inv.type === 'AR' ? [inst.business.name, inv.counterparty] : [inv.counterparty, inst.business.name];
  return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  <cbc:ID>${xmlEscape(inv.reference)}</cbc:ID>
  <cbc:IssueDate>${inv.date}</cbc:IssueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>${currency}</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyName><cbc:Name>${xmlEscape(supplier)}</cbc:Name></cac:PartyName>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyName><cbc:Name>${xmlEscape(customer)}</cbc:Name></cac:PartyName>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:TaxTotal>
    ${amount('TaxAmount', inv.tax)}
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    ${amount('LineExtensionAmount', inv.total)}
    ${amount('TaxExclusiveAmount', inv.total)}
    ${amount('TaxInclusiveAmount', inv.total + inv.tax)}
    ${amount('PayableAmount', inv.total + inv.tax)}
  </cac:LegalMonetaryTotal>
${lines}
</Invoice>
`;
}

export interface UblInvoice {
  reference: string;
  issueDate: string;
  supplierName: string;
  total: number;
  tax: number;
  lines: { description: string; quantity: number; unitPrice: number; amount: number }[];
}

/** What a UBL invoice says. */
export function parseUbl(xml: string): UblInvoice {
  const tag = (name: string, source: string): string | null => source.match(new RegExp(`<(?:cbc:)?${name}[^>]*>([^<]*)</(?:cbc:)?${name}>`))?.[1] ?? null;
  const minor = (text: string | null) => Math.round(Number(text ?? '0') * 100);
  const reference = tag('ID', xml);
  const issueDate = tag('IssueDate', xml);
  if (!reference || !issueDate) throw new Refused('This is not a UBL invoice: it has no ID or IssueDate.');
  const supplier = xml.match(/<cac:AccountingSupplierParty>([\s\S]*?)<\/cac:AccountingSupplierParty>/);
  const tax = minor(tag('TaxAmount', xml));
  const lines = [...xml.matchAll(/<cac:InvoiceLine>([\s\S]*?)<\/cac:InvoiceLine>/g)].map(([, block]) => {
    const amount = minor(tag('LineExtensionAmount', block));
    const price = block.match(/<cac:Price>([\s\S]*?)<\/cac:Price>/);
    const item = block.match(/<cac:Item>([\s\S]*?)<\/cac:Item>/);
    return { description: (item && tag('Name', item[1])) ?? '(unnamed item)', quantity: Number(tag('InvoicedQuantity', block) ?? '1'), unitPrice: price ? minor(tag('PriceAmount', price[1])) : amount, amount };
  });
  return { reference, issueDate, supplierName: (supplier && tag('Name', supplier[1])) ?? '(unknown supplier)', total: minor(tag('PayableAmount', xml)) - tax, tax, lines };
}

export interface Discrepancy {
  field: string;
  poValue: string;
  invoiceValue: string;
}

/** A UBL invoice from a provider imported as a draft purchase invoice;
 * with a purchase order's reference, the provider and the total are
 * checked against the order (a difference of a cent a line is allowed). */
export function importUbl(inst: Instance, xml: string, providerName: string, poReference?: string): { invoice: invoices.CoreInvoice; discrepancies: Discrepancy[] } {
  const parsed = parseUbl(xml);
  const discrepancies: Discrepancy[] = [];
  if (poReference) {
    const order = inst.entry(poReference);
    if (!order) throw new NotFound(`No purchase order "${poReference}".`);
    const ordered = inst.core.related(order.id, 'Counterparty')?.name ?? '';
    if (ordered !== providerName) discrepancies.push({ field: 'Provider', poValue: ordered, invoiceValue: providerName });
    const value = inst.store.entryLines(order.id).filter((l) => l.amount > 0 && inst.unitOf(l.account) === '').reduce((t, l) => t + l.amount, 0);
    const billed = parsed.lines.reduce((t, l) => t + l.amount, 0);
    if (Math.abs(billed - value) > parsed.lines.length) discrepancies.push({ field: 'Total amount', poValue: decimal(value), invoiceValue: decimal(billed) });
  }
  const invoice = invoices.createInvoice(inst, {
    type: 'AP',
    reference: parsed.reference,
    counterparty: providerName,
    date: parsed.issueDate,
    lines: parsed.lines.map((l) => ({ description: l.description, quantity: l.quantity, unitPrice: l.unitPrice, amount: l.amount, tax: 0 })),
  });
  return { invoice, discrepancies };
}

// --- invoices as PDFs ------------------------------------------------------------------

pdfmake.setFonts({ Helvetica: { normal: 'Helvetica', bold: 'Helvetica-Bold', italics: 'Helvetica-Oblique', bolditalics: 'Helvetica-BoldOblique' } });
pdfmake.setUrlAccessPolicy(() => false);
const FONTS = new Set(['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique']);
pdfmake.setLocalAccessPolicy((path: string) => FONTS.has(path));

export interface BilledLine {
  description: string;
  quantity?: number;
  unitPrice?: number;
  amount: number;
  tax: number;
}

/** What one reference billed: an invoice's lines, or a sale's (its
 * item, quantity, revenue and tax). */
export function billedLines(inst: Instance, reference: string): BilledLine[] {
  const invoice = inst.existing('Invoices', reference);
  if (invoice) return invoices.invoice(inst, reference).lines;
  const entry = inst.entry(reference);
  if (!entry) throw new NotFound(`Nothing was billed under "${reference}".`);
  const lines = inst.store.entryLines(entry.id);
  const revenue = -lines.filter((l) => inst.typeOf(l.account) === 'Income').reduce((t, l) => t + l.amount, 0);
  const tax = -lines.filter((l) => inst.typeOf(l.account) === 'Liability' && /tax/i.test(inst.store.get(l.account).name)).reduce((t, l) => t + l.amount, 0);
  const sold = lines.filter((l) => l.amount > 0 && inst.store.get(inst.store.get(l.account).parent!).name === 'Units Sold').reduce((t, l) => t + l.amount, 0);
  const item = inst.core.related(entry.id, 'Item')?.name;
  return [{ description: item ?? inst.core.value(entry.id, 'Description') ?? reference, quantity: sold || undefined, unitPrice: sold ? Math.round(revenue / sold) : undefined, amount: revenue, tax }];
}

/** An invoice as a PDF: its lines, the customer's address, and the words
 * in the customer's preferred language (else the application's default). */
export async function invoicePdf(inst: Instance, input: { reference: string; customer: string; date: string; postedBy: string; references: string[]; words: (language: string) => Record<string, string>; defaultLanguage?: string }): Promise<Buffer> {
  const lines = input.references.flatMap((r) => billedLines(inst, r));
  const contact = inst.existing('Contacts', input.customer);
  const detail = (relation: string) => (contact && inst.core.value(contact.id, relation)) || '';
  const language = detail('Preferred Language') || input.defaultLanguage || 'English';
  const words = language === 'English' ? {} : input.words(language);
  const tr = (word: string) => words[word] ?? word;
  const subtotal = lines.reduce((t, l) => t + l.amount, 0);
  const tax = lines.reduce((t, l) => t + l.tax, 0);
  const rows: TableCell[][] = [
    [{ text: tr('Description'), bold: true }, ...['Qty', 'Unit Price', 'Amount', 'Tax'].map((w) => ({ text: tr(w), bold: true, alignment: 'right' as const }))],
    ...lines.map((l): TableCell[] => [
      l.description,
      { text: l.quantity !== undefined ? String(l.quantity) : '—', alignment: 'right' },
      { text: l.unitPrice !== undefined ? decimal(l.unitPrice) : '—', alignment: 'right' },
      { text: decimal(l.amount), alignment: 'right' },
      { text: decimal(l.tax), alignment: 'right' },
    ]),
  ];
  const place = `${detail('City')}${detail('City') && detail('Region') ? ', ' : ''}${detail('Region')} ${detail('Postal Code')}`.trim();
  const address = [detail('Address Line 1'), detail('Address Line 2'), place, detail('Country')].filter((l) => l.trim());
  const margin = (top: number, bottom: number) => [0, top, 0, bottom] as [number, number, number, number];
  const doc: TDocumentDefinitions = {
    defaultStyle: { font: 'Helvetica', fontSize: 10 },
    pageMargins: [40, 60, 40, 50],
    header: (page: number, pages: number) => ({ text: `${inst.business.name} — ${tr('Invoice')} ${input.reference}${pages > 1 ? ` (${tr('Page')} ${page}/${pages})` : ''}`, alignment: 'right', fontSize: 8, color: '#666666', margin: [40, 20, 40, 0] }),
    footer: (page: number, pages: number) => ({ text: `${tr('Page')} ${page}/${pages}`, alignment: 'center', fontSize: 8, color: '#666666', margin: [40, 0, 40, 20] }),
    content: [
      { text: tr('Invoice').toUpperCase(), style: 'header' },
      { text: `${tr('Reference')}: ${input.reference}`, margin: margin(4, 0) },
      { text: `${tr('Date')}: ${input.date}` },
      { text: `${tr('Posted by')}: ${input.postedBy}`, margin: margin(0, 12) },
      { text: `${tr('Bill to')}:`, bold: true },
      { text: input.customer },
      ...address.map((text) => ({ text })),
      { text: '', margin: margin(0, 16) },
      { table: { widths: ['*', 'auto', 'auto', 'auto', 'auto'], body: rows }, layout: 'lightHorizontalLines' },
      {
        table: {
          widths: ['*', 'auto'],
          body: [
            [tr('Subtotal'), { text: decimal(subtotal), alignment: 'right' }],
            [tr('Tax'), { text: decimal(tax), alignment: 'right' }],
            [{ text: tr('Total due'), bold: true }, { text: decimal(subtotal + tax), bold: true, alignment: 'right' }],
          ],
        },
        layout: 'noBorders',
        margin: margin(8, 0),
      },
    ],
    styles: { header: { fontSize: 18, bold: true } },
  };
  return pdfmake.createPdf(doc).getBuffer();
}
