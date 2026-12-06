// The core's frontend API: jobs (their stores and time cards),
// shipping and the POS, in the shape the screens read (frontend/src/lib/api.ts).
// Docs: docs/pm-core-middleware.md, "The frontend API".

import * as jobs from './jobs.js';
import * as shipping from './shipping.js';
import { orderDeliveries } from './invoices.js';
import { NotFound, Refused, today, type Instance } from './core.js';
import * as ops from './ops.js';
import * as currency from './currency.js';
import { type Args, type CoreCall, type Session, inst } from './context.js';
import type { Node } from './store.js';
import { encodeList } from './calls-session.js';

export const OPERATION_CALLS: Record<string, CoreCall> = {
  createJob: { params: ['businessName', 'job', 'customer'], run: (a, s) => jobs.openJob(inst(a, s), a.job, a.customer || undefined) },
  issueToJob: {
    params: ['businessName', 'ledger', 'job', 'reference', 'item', 'location', 'quantity', 'date'],
    run: (a, s) => ({ row: [jobs.issueToJob(inst(a, s), a.job, a.reference, a.item, a.location, Number(a.quantity), a.date || today()).cost] }),
  },
  bookTimeToJob: {
    params: ['businessName', 'ledger', 'job', 'reference', 'employee', 'hours', 'date'],
    run: (a, s) => ({ row: [jobs.bookTime(inst(a, s), a.job, a.reference, a.employee, Number(a.hours), a.date || today()).cost] }),
  },
  closeJob: { params: ['businessName', 'ledger', 'job', 'date'], run: (a, s) => ({ row: [jobs.closeJob(inst(a, s), a.job, a.date || today()).cost] }) },
  getJobCards: {
    params: ['businessName', 'job'],
    run: (a, s) => ({
      header: ['kind', 'reference', 'date', 'what', 'quantity', 'cost_minor'],
      rows: jobs.job(inst(a, s), a.job).cards.map((c) => [c.kind, c.reference, c.date, c.what, c.quantity, c.cost]),
    }),
  },
  listUnshippedDispatches: {
    params: ['businessName', 'ledger'],
    run: (a, s) => {
      const i = inst(a, s);
      const shipped = new Set(shipping.shipments(i).map((x) => x.dispatch));
      return { header: ['reference', 'customer', 'transdate'], rows: orderDeliveries(i).filter((d) => !shipped.has(d.reference)).map((d) => [d.reference, d.customer, d.date]) };
    },
  },
  recordShipment: {
    params: ['businessName', 'ledger', 'dispatch', 'carrier', 'tracking', 'shipped', 'freightMinor'],
    run: (a, s) => shipping.ship(inst(a, s), a.dispatch, a.carrier, a.tracking, a.shipped || today(), a.freightMinor ? Number(a.freightMinor) : 0),
  },
  markDelivered: { params: ['businessName', 'dispatch', 'date'], run: (a, s) => shipping.markDelivered(inst(a, s), a.dispatch, a.date || today()) },
};

// --- the POS ---------------------------------------------------------------------

/** The location a till is at, found by the till's name. */
function tillLocation(i: Instance, terminal: string): string {
  const root = i.existingBranch('Locations');
  for (const l of root ? i.core.things(root.id, 'Location') : []) {
    const tills = i.store.child(l.id, 'Terminals');
    if (tills && i.store.child(tills.id, terminal)) return l.name;
  }
  throw new NotFound(`No till named "${terminal}".`);
}

export const POS_CALLS: Record<string, CoreCall> = {
  getPosTerminals: {
    params: ['locationName'],
    run: (a, s) => {
      const i = inst({}, s);
      const tills = i.store.child(i.location(a.locationName).id, 'Terminals');
      return {
        header: ['name', 'currency', 'drawers'],
        rows: (tills ? i.store.children(tills.id) : []).map((t) => [t.name, currency.terminalCurrency(i, a.locationName, t.name) ?? '', currency.terminalDrawers(i, a.locationName, t.name).join(' ')]),
      };
    },
  },
  getTerminalDrawers: {
    params: ['terminalName'],
    run: (a, s) => {
      const i = inst({}, s);
      return { header: ['currency'], rows: currency.terminalDrawers(i, tillLocation(i, a.terminalName), a.terminalName).map((c) => [c]) };
    },
  },
  createPosTerminal: {
    params: ['locationName', 'terminalName', 'currency', 'businessName'],
    run: (a, s) => void currency.createPosTerminal(inst(a, s), a.locationName, a.terminalName, a.currency || undefined),
  },
  // A sale at the till: each line sold from the location at its price (the
  // line's, else the item's retail price) in the drawer's currency, one
  // entry each (`POS-<date>-<n>`); the change is what was tendered over the
  // total.
  completePosSale: {
    params: ['businessName', 'ledger', 'locationName', 'customerName', 'revenueAccount', 'taxAccount', 'paymentMethod', 'cashTenderedMinor', 'transdate', 'terminalName', 'paidIn'],
    run: (a, s, _t, lines) => {
      const i = inst(a, s);
      if (lines.length === 0) throw new Refused('A sale needs at least one line.');
      const date = a.transdate || today();
      const paidIn = a.terminalName ? currency.saleCurrency(i, a.locationName, a.terminalName, a.paidIn || undefined) : undefined;
      const reference = i.freeReference(`POS-${date}`);
      let total = 0;
      i.store.tx(() => {
        lines.forEach(([item, quantity, unitPrice, taxMinor], n) => {
          const q = Number(quantity);
          const price = unitPrice ? Number(unitPrice) : (i.core.number(i.item(item).id, 'Retail Price') ?? NaN);
          if (!Number.isFinite(price)) throw new Refused(`"${item}" has no price.`);
          const tax = Number(taxMinor) || 0;
          ops.sell(i, { item, quantity: q, unitMinor: price, location: a.locationName || undefined, taxMinor: tax, reference: lines.length === 1 ? reference : `${reference}-${n + 1}`, date, currency: paidIn });
          total += Math.round(q * price) + tax;
        });
      });
      const tendered = a.cashTenderedMinor ? Number(a.cashTenderedMinor) : total;
      return { row: [0, reference, total, Math.max(0, tendered - total)] };
    },
  },
};

// --- orders ----------------------------------------------------------------------

/** What is left of an order: its quantity and value less what has been
 * delivered against it. */
function orderLeft(i: Instance, reference: string): { quantity: number; value: number } {
  const order = i.entry(reference);
  if (!order) throw new NotFound(`No order named "${reference}".`);
  const accounts = i.store.entryLines(order.id).filter((l) => l.amount > 0).map((l) => l.account);
  const reversal = i.core.related(order.id, 'Reversed By')?.id;
  let quantity = 0;
  let value = 0;
  for (const l of i.store.accountLines(accounts)) {
    if (l.entry !== order.id && l.entry !== reversal && i.core.related(l.entry, 'Order')?.id !== order.id) continue;
    if (i.unitOf(l.account) === '') value += l.amount;
    else quantity += l.amount;
  }
  return { quantity, value };
}

const orderParams = (who: string) => ['businessName', 'ledger', 'reference', who, 'item', 'quantity', 'priceMinor', 'location', 'transdate', 'description'];

export const ORDER_CALLS: Record<string, CoreCall> = {
  // A purchase or sales order: a commitment, posted only to counter
  // accounts, until a receipt or dispatch delivers it.
  placePurchaseOrder: {
    params: orderParams('provider'),
    run: (a, s) => void ops.placePurchaseOrder(inst(a, s), a.reference, a.provider, a.item, Number(a.quantity), Math.round(Number(a.quantity) * Number(a.priceMinor)), a.transdate || undefined),
  },
  placeSalesOrder: {
    params: orderParams('customer'),
    run: (a, s) => void ops.placeSalesOrder(inst(a, s), a.reference, a.customer, a.item, Number(a.quantity), Math.round(Number(a.quantity) * Number(a.priceMinor)), a.transdate || undefined),
  },
  getOrderStatus: {
    params: ['reference'],
    run: (a, s) => {
      const left = orderLeft(inst({}, s), a.reference);
      return { row: [left.quantity, left.value] };
    },
  },
  // Goods or a service received against a purchase order, at its value,
  // into a location.
  receiveOrder: {
    params: ['businessName', 'ledger', 'reference', 'order', 'provider', 'item', 'location', 'quantity', 'valueMinor', 'taxMinor', 'transdate'],
    run: (a, s) => {
      const q = Number(a.quantity);
      void ops.purchase(inst(a, s), { item: a.item, location: a.location || undefined, quantity: q, unitMinor: Number(a.valueMinor) / q, counterparty: a.provider, taxMinor: Number(a.taxMinor) || 0, order: a.order, reference: a.reference, date: a.transdate || undefined });
    },
  },
  // Goods or a service delivered against a sales order from a location,
  // at its sale price; its cost is first in, first out.
  dispatchOrder: {
    params: ['businessName', 'ledger', 'reference', 'order', 'customer', 'item', 'location', 'quantity', 'priceMinor', 'taxMinor', 'transdate'],
    run: (a, s) =>
      void ops.sell(inst(a, s), { item: a.item, location: a.location || undefined, quantity: Number(a.quantity), unitMinor: Number(a.priceMinor), counterparty: a.customer, taxMinor: Number(a.taxMinor) || 0, order: a.order, reference: a.reference, date: a.transdate || undefined }),
  },
};

// --- restocking outlets and the movement report -----------------------------------

/** A restock run: the items picked so far (`Picked: <item>`). */
function restockRun(i: Instance, run: string) {
  return i.store.tx(() => i.core.ensure(run, i.branch('Restock Runs').id, i.id));
}

export const RESTOCK_CALLS: Record<string, CoreCall> = {
  // The picking list of a run: each line to pick at the warehouse, and
  // whether it is picked.
  getRestockPickingList: {
    params: ['runReference', 'warehouseName'],
    run: (a, s, _t, lines) => {
      const i = inst({}, s);
      const run = restockRun(i, a.runReference);
      return {
        header: ['invoiceLineId', 'item', 'quantity', 'shelfSide', 'rack', 'level', 'picked'],
        rows: lines.map(([item, quantity], n) => [n + 1, item, quantity, '', '', '', String(i.core.value(run.id, `Picked: ${item}`) === 'yes')]),
      };
    },
  },
  confirmRestockPickedLine: {
    params: ['runReference', 'item', 'businessName', 'ledger'],
    run: (a, s) => {
      const i = inst(a, s);
      const run = restockRun(i, a.runReference);
      i.store.tx(() => i.core.relate(run.id, `Picked: ${a.item}`, 'yes', i.id));
    },
  },
  // The run's lines moved from the warehouse to the outlet.
  dispatchRestockRun: {
    params: ['runReference', 'businessName', 'ledger', 'warehouseName', 'retailOutletName', 'transdate'],
    run: (a, s, _t, lines) => {
      const i = inst(a, s);
      if (lines.length === 0) throw new Refused('Nothing to dispatch.');
      i.store.tx(() => lines.forEach(([item, quantity], n) => void ops.transferStock(i, `${a.runReference}-${n + 1}`, item, a.warehouseName, a.retailOutletName, Number(quantity))));
    },
  },
  // Every movement of stock over a period: receipts, transfers between
  // locations and sales, read from the on-hand quantity lines of each entry.
  getStockMovementReport: {
    params: ['businessName', 'ledger', 'fromDate', 'toDate'],
    run: (a, s) => {
      const i = inst(a, s);
      const quantities = i.store.child(i.accountsRoot().id, 'Quantities');
      const onHand = quantities && i.store.child(quantities.id, 'On Hand');
      const accounts = onHand ? i.core.things(onHand.id, 'Account') : [];
      const byEntry = new Map<number, { account: Node; amount: number; date: string }[]>();
      for (const l of i.store.accountLines(accounts.map((x) => x.id))) {
        if ((a.fromDate && l.date < a.fromDate) || (a.toDate && l.date > a.toDate)) continue;
        byEntry.set(l.entry, [...(byEntry.get(l.entry) ?? []), { account: i.store.get(l.account), amount: l.amount, date: l.date }]);
      }
      const hierarchies = (() => {
        const root = i.existingBranch('Hierarchy');
        return (root ? i.core.things(root.id, 'Hierarchy') : []).map((h) => h.name);
      })();
      const itemOf = (n: Node) => i.core.related(n.id, 'Item');
      const placeOf = (n: Node) => i.core.related(n.id, 'Location')?.name ?? '';
      // The item's value in each item hierarchy, the location's in each
      // location hierarchy.
      const values = (account: Node) => {
        const item = itemOf(account);
        const location = i.core.related(account.id, 'Location');
        return encodeList(hierarchies.flatMap((h) => [h, (item && i.core.related(item.id, h)?.name) ?? (location && i.core.related(location.id, h)?.name) ?? '']));
      };
      const income = new Set(i.statementAccounts().filter((x) => x.type === 'Income').map((x) => x.node.id));
      const receipts: string[] = [];
      const transfers: string[] = [];
      const sales: string[] = [];
      for (const [entry, ls] of byEntry) {
        const counterparty = i.core.related(entry, 'Counterparty')?.name ?? '';
        const ins = ls.filter((l) => l.amount > 0);
        const outs = ls.filter((l) => l.amount < 0);
        if (ins.length > 0 && outs.length > 0) {
          for (const o of outs) {
            const to = ins.find((x) => itemOf(x.account)?.id === itemOf(o.account)?.id);
            transfers.push(encodeList([itemOf(o.account)?.name ?? '', values(o.account), String(-o.amount), o.date, placeOf(o.account), to ? placeOf(to.account) : '']));
          }
        } else if (ins.length > 0) {
          for (const x of ins) receipts.push(encodeList([itemOf(x.account)?.name ?? '', values(x.account), String(x.amount), x.date, placeOf(x.account), counterparty]));
        } else {
          const revenue = -i.store.entryLines(entry).filter((l) => income.has(l.account)).reduce((t, l) => t + l.amount, 0);
          for (const o of outs) sales.push(encodeList([itemOf(o.account)?.name ?? '', values(o.account), String(-o.amount), o.date, placeOf(o.account), counterparty, String(revenue)]));
        }
      }
      return { row: [encodeList(receipts), encodeList(transfers), encodeList(sales)] };
    },
  },
};

// --- quotations and requests for quotation, clocking on and off ------------------------

const QUOTE_FIELDS = ['Direction', 'Quotation Status', 'Unit Price', 'Quantity Quoted', 'Location', 'Description', 'Expiry Date'] as const;

/** A quotation (AR) or request for quotation (AP) is an order placed in
 * draft: the entry commits the quantity and value as any order does. */
function quote(direction: 'AR' | 'AP') {
  return {
    params: ['reference', 'businessName', 'ledger', direction === 'AR' ? 'customer' : 'vendor', 'item', 'quantity', 'priceMinor', 'location', 'transdate', 'description', 'expiryDate'],
    run: (a: Args, s: Session) => {
      const i = inst(a, s);
      const party = direction === 'AR' ? a.customer : a.vendor;
      const quantity = Number(a.quantity);
      const value = Math.round(quantity * Number(a.priceMinor));
      i.store.tx(() => {
        const entry = (direction === 'AR' ? ops.placeSalesOrder : ops.placePurchaseOrder)(i, a.reference, party, a.item, quantity, value, a.transdate || undefined);
        const values: Record<(typeof QUOTE_FIELDS)[number], string> = { Direction: direction, 'Quotation Status': 'draft', 'Unit Price': a.priceMinor, 'Quantity Quoted': a.quantity, Location: a.location ?? '', Description: a.description ?? '', 'Expiry Date': a.expiryDate ?? '' };
        for (const f of QUOTE_FIELDS) i.core.relate(entry.id, f, values[f] || null, i.id);
        i.core.relate(entry.id, 'Quotation', true, i.id);
      });
    },
  };
}

function quotation(i: Instance, reference: string): Node {
  const entry = i.entry(reference);
  if (!entry || !i.core.is(entry.id, 'Quotation')) throw new NotFound(`No quotation or request for quotation "${reference}".`);
  return entry;
}

function setQuoteStatus(i: Instance, reference: string, to: string): void {
  const entry = quotation(i, reference);
  const now = i.core.value(entry.id, 'Quotation Status');
  if (now === 'accepted') throw new Refused(`"${reference}" has already been accepted.`);
  if (now === 'rejected') throw new Refused(`"${reference}" is already rejected.`);
  i.store.tx(() => {
    if (to === 'rejected') ops.reverseEntry(i, reference);
    i.core.relate(entry.id, 'Quotation Status', to, i.id);
  });
}

function clockRow(i: Instance, employee: string): (string | number)[] {
  const order = i.core.related(i.contact(employee).id, 'Open Clock');
  if (!order) return [''];
  return [employee, order.name, i.core.related(order.id, 'Project Expense Account')?.name ?? '', i.core.value(order.id, 'Clocked On At') ?? ''];
}

export const QUOTATION_CALLS: Record<string, CoreCall> = {
  createQuotation: quote('AR'),
  createRfq: quote('AP'),
  listQuotations: {
    params: ['businessName', 'ledger', 'direction'],
    run: (a, s) => {
      const i = inst(a, s);
      const header = ['reference', 'direction', 'status', 'business', 'ledger', 'customer', 'vendor', 'item', 'quantity', 'price_minor', 'location', 'transdate', 'description', 'expiryDate'];
      const rows = i
        .entriesMarked('Quotation')
        .map((id) => i.store.get(id))
        .filter((e) => !a.direction || i.core.value(e.id, 'Direction') === a.direction)
        .map((e) => {
          const v = (r: string) => i.core.value(e.id, r) ?? '';
          const party = i.core.related(e.id, 'Counterparty')?.name ?? '';
          const ar = v('Direction') === 'AR';
          return [e.name, v('Direction'), v('Quotation Status'), i.business.name, i.ledger.name, ar ? party : '', ar ? '' : party, i.core.related(e.id, 'Item')?.name ?? '', v('Quantity Quoted'), v('Unit Price'), v('Location'), i.store.entryDate(e.id) ?? '', v('Description'), v('Expiry Date')];
        });
      return { header, rows };
    },
  },
  markQuotationSent: { params: ['reference'], run: (a, s) => setQuoteStatus(inst({}, s), a.reference, 'sent') },
  acceptQuotation: { params: ['reference'], run: (a, s) => setQuoteStatus(inst({}, s), a.reference, 'accepted') },
  // A rejected quotation's commitment is reversed.
  rejectQuotation: { params: ['reference'], run: (a, s) => setQuoteStatus(inst({}, s), a.reference, 'rejected') },

  // An employee clocked on to a project: an order for an hour of Labour at their wage, charged to the project's expense account when they clock off.
  clockInToProject: {
    params: ['employeeName', 'projectExpenseAccount', 'businessName', 'ledger'],
    run: (a, s) => {
      const i = inst(a, s);
      ops.clockInToProject(i, a.employeeName, a.projectExpenseAccount);
      return { row: clockRow(i, a.employeeName) };
    },
  },
  clockOutOfProject: { params: ['employeeName', 'businessName', 'ledger'], run: (a, s) => ops.clockOutOfProject(inst(a, s), a.employeeName) },
  getOpenProjectClock: { params: ['employeeName'], run: (a, s) => ({ row: clockRow(inst({}, s), a.employeeName) }) },
};

// --- bills of materials and assembly ----------------------------------------------------

function bom(i: Instance, item: string): { header: string[]; rows: (string | number)[][] } {
  return { header: ['component', 'quantity', 'unit'], rows: ops.getLines(i, i.item(item)).filter((l) => l.kind === 'Material').map((l) => [l.component, l.quantity, l.unit]) };
}

export const ASSEMBLY_CALLS: Record<string, CoreCall> = {
  // The items that have a bill of materials.
  listAssemblyItems: {
    params: [],
    run: (_a, s) => {
      const i = inst({}, s);
      const root = i.existingBranch('Items');
      return { header: ['item'], rows: (root ? i.core.things(root.id, 'Item') : []).filter((it) => ops.getLines(i, it).some((l) => l.kind === 'Material')).map((it) => [it.name]) };
    },
  },
  getBomComponents: { params: ['itemName'], run: (a, s) => bom(inst({}, s), a.itemName) },
  // A component of an item's bill of materials, so many of it per item made; the bill as it now is.
  setBomComponent: {
    params: ['itemName', 'businessName', 'componentItem', 'quantity', 'unit'],
    run: (a, s) => {
      const i = inst(a, s);
      if (!(Number(a.quantity) > 0)) throw new Refused('The quantity must be positive.');
      if (a.componentItem === a.itemName) throw new Refused('An item cannot be a component of itself.');
      i.store.tx(() => {
        i.item(a.componentItem);
        ops.setLine(i, i.item(a.itemName), { component: a.componentItem, kind: 'Material', quantity: Number(a.quantity), unit: a.unit });
      });
      return bom(i, a.itemName);
    },
  },
  deleteBomComponent: {
    params: ['itemName', 'componentItem'],
    run: (a, s) => {
      const i = inst({}, s);
      ops.removeLine(i, i.item(a.itemName), a.componentItem);
    },
  },
  previewAssembly: {
    params: ['businessName', 'ledger', 'assembly', 'quantity'],
    run: (a, s) => ({ header: ['component', 'quantity', 'cost_minor'], rows: ops.previewAssembly(inst(a, s), a.assembly, Number(a.quantity)).map((l) => [l.component, l.quantity, l.cost]) }),
  },
  // Materials out of one location, the assembled items into another, carrying their cost.
  assembleFromBom: {
    params: ['businessName', 'ledger', 'reference', 'assembly', 'quantity', 'fromLocation', 'toLocation', 'transdate'],
    run: (a, s) => {
      const r = ops.assemble(inst(a, s), a.assembly, Number(a.quantity), a.fromLocation, a.toLocation, a.reference || undefined, a.transdate || undefined);
      return { row: [r.entry.name, r.cost] };
    },
  },
};
