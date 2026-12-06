// The core's frontend API: jobs (their stores and time cards),
// shipping and the POS, in the shape the screens read (frontend/src/lib/api.ts).
// Docs: docs/pm-core-middleware.md, "The frontend API".

import * as jobs from './jobs.js';
import * as shipping from './shipping.js';
import { orderDeliveries } from './invoices.js';
import { NotFound, Refused, today, type Instance } from './core.js';
import * as ops from './ops.js';
import * as currency from './currency.js';
import { type CoreCall, inst } from './context.js';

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
