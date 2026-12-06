// The frontend API of the core middleware.
//
// One endpoint, one plain-text protocol - the same one the frontends
// already speak to /api/call (routes/call.ts):
//
//   request   functionName,value1,value2,...      one CSV line, positional
//             (further lines are the form's line items)
//   reply     ok,value1,value2,...                a single result
//             ok\n<CSV table with a header row>   a list
//             error,message                       with status 400/401/404/500
//
// The caller signs in with `login`, which returns a token, and from then
// on sends it as `Authorization: Bearer <token>`. The token's session
// holds the user, the business and the ledger: the three globals of the
// instance that serves each call. An operation never receives them.
// Forms that still carry a business or a ledger field use it only to
// choose which of the user's instances serves that one call.
//
// Every function declares the order of its values in `params`, which is
// the order of the fields of its screen in shared-fixtures/screens.csv.

import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync, rmSync } from 'fs';
import { randomBytes } from 'crypto';
import { splitCsvLine, csvField, unescapeAscii, writeCsv } from '../../../shared-fixtures/csv.js';
import { Core, Instance, Refused, NotFound, GLOBAL_BUSINESS, today, HIERARCHY_KINDS, type HierarchyKind } from './core.js';
import * as ops from './ops.js';
import * as reports from './reports.js';
import * as currency from './currency.js';
import * as reconcile from './reconcile.js';
import * as reorder from './reorder.js';
import * as invoices from './invoices.js';
import * as tax from './tax.js';
import * as shipping from './shipping.js';
import * as jobs from './jobs.js';
import * as catalog from './catalog.js';
import { verifyPassword } from '../password.js';

type Args = Record<string, string>;
type Scalar = string | number | boolean | undefined;
type Result = void | { row: Scalar[] } | { header: string[]; rows: Scalar[][] };

/** Who is signed in, and the business and ledger they chose. */
interface Session {
  user: string;
  business: string;
  ledger: string;
}

interface CoreCall {
  /** The names of the positional values, in order. */
  params: string[];
  run: (a: Args, session: Session, token: string) => Result | unknown;
  /** True for the one call that needs no session: signing in. */
  open?: boolean;
}

export interface CoreReply {
  status: number;
  body: string;
}

class Unauthorised extends Error {}

const here = dirname(fileURLToPath(import.meta.url));
export const CORE_DB_PATH = process.env.CORE_DB_PATH ?? join(here, '..', '..', 'data', 'core.sqlite');

let core: Core | undefined;
const sessions = new Map<string, Session>();
const instances = new Map<string, Instance>();

export function openCore(path = CORE_DB_PATH): Core {
  if (!core) {
    mkdirSync(dirname(path), { recursive: true });
    core = new Core(path);
  }
  return core;
}

/** Closes the store and ends every session. With `remove`, deletes the
 * database file too, so the next open starts from a fresh installation. */
export function resetCore(remove = false, path = CORE_DB_PATH): void {
  core?.close();
  core = undefined;
  sessions.clear();
  instances.clear();
  staged.clear();
  if (remove) for (const suffix of ['', '-wal', '-shm']) rmSync(path + suffix, { force: true });
}


function instance(user: string, business: string, ledger: string): Instance {
  const key = `${user}\u0000${business}\u0000${ledger}`;
  let inst = instances.get(key);
  if (!inst) {
    inst = openCore().open(user, business, ledger);
    instances.set(key, inst);
  }
  return inst;
}

/** The instance a call is served by: the business and ledger its form
 * names, else the session's. The user is always the session's. */
function inst(a: Args, s: Session): Instance {
  const business = a.businessName ? a.businessName : s.business;
  const ledger = a.ledger || (business === s.business ? s.ledger : 'Actual');
  return instance(s.user, business, ledger);
}

// --- journal entries typed by hand --------------------------------------------
//
// Lines typed one at a time are held here until the entry is posted. This
// is working memory, not a record: an entry exists only once it is posted.

const staged = new Map<string, { account: string; amount: number }[]>();

function stageKey(i: Instance, reference: string): string {
  return `${i.ledger.id}\u0000${reference}`;
}

function stageLine(a: Args, s: Session): void {
  const i = inst(a, s);
  i.store.tx(() => i.accountNamed(a.account));
  const key = stageKey(i, a.reference);
  staged.set(key, [...(staged.get(key) ?? []).filter((l) => l.account !== a.account), { account: a.account, amount: Number(a.amountMinor) }]);
}

function postStaged(a: Args, s: Session): void {
  const i = inst(a, s);
  const key = stageKey(i, a.reference);
  const lines = staged.get(key);
  if (!lines || lines.length === 0) throw new NotFound(`Nothing staged for "${a.reference}".`);
  i.store.tx(() => i.post(a.reference, lines.map((l) => ({ account: i.accountNamed(l.account).id, amount: l.amount }))));
  staged.delete(key);
}

function list(text: string | undefined): string[] {
  return (text ?? '').split(',').map((r) => r.trim()).filter(Boolean);
}

function ensureValue(i: Instance, hierarchy: string, value: string): void {
  i.store.tx(() => i.valueOf(hierarchy, value));
}

function sale(a: Args, s: Session): void {
  ops.sell(inst(a, s), { item: a.itemName, location: a.locationName, quantity: Number(a.quantity), unitMinor: Number(a.unitPriceMinor) });
}

const CHARTS: Record<string, string> = { 'English / generic': 'English CoA' };
const SALE_PARAMS = ['businessName', 'locationName', 'itemName', 'quantity', 'unitPriceMinor', 'ledger'];
const optionalDate = (text: string) => text || undefined;

const KIND_BRANCHES: Record<string, string> = {
  Location: 'Locations',
  Item: 'Items',
  Contact: 'Contacts',
  Plant: 'Plant',
  Project: 'Projects',
  Prototype: 'Prototypes',
  User: 'Users',
  Skill: 'Skills',
};

function exists(a: Args, s: Session): boolean {
  if (a.kind === 'Business') {
    try {
      return !!openCore().business(a.name);
    } catch (err) {
      if (err instanceof NotFound) return false;
      throw err;
    }
  }
  const i = inst(a, s);
  if (a.kind === 'Account') return !i.isGlobal && !!i.core.findNamed(i.accountsRoot().id, a.name, 'Account');
  if (a.kind === 'Word') return !!i.lookup('Vocabulary', a.name);
  if (a.kind === 'Anything') return !!i.anything(a.name) || !!i.lookup('Vocabulary', a.name);
  const branch = KIND_BRANCHES[a.kind];
  if (!branch) throw new Refused(`"${a.kind}" is not a kind that can be looked up.`);
  return !!i.existing(branch, a.name);
}

export const CORE_CALLS: Record<string, CoreCall> = {
  // --- session ---------------------------------------------------------------
  login: {
    open: true,
    params: ['username', 'password'],
    run: (a) => {
      let hash: string | undefined;
      try {
        hash = openCore().value(openCore().open(a.username, GLOBAL_BUSINESS).user.id, 'Password Hash');
      } catch (err) {
        if (!(err instanceof NotFound)) throw err;
      }
      if (!hash || !verifyPassword(a.password, hash)) throw new Unauthorised('Wrong username or password.');
      const token = randomBytes(24).toString('hex');
      sessions.set(token, { user: a.username, business: GLOBAL_BUSINESS, ledger: 'Actual' });
      return { row: [token] };
    },
  },
  logout: { params: [], run: (_a, _s, token) => void sessions.delete(token) },
  whoAmI: { params: [], run: (_a, s) => ({ row: [s.user, s.business, s.ledger] }) },
  // Choosing a business, or a business and a ledger, changes which
  // instance serves the calls that follow. The user must be one of its own.
  selectBusiness: {
    params: ['businessName'],
    run: (a, s) => {
      const business = a.businessName;
      instance(s.user, business, 'Actual');
      s.business = business;
      s.ledger = 'Actual';
    },
  },
  switchSession: {
    params: ['businessName', 'ledger'],
    run: (a, s) => {
      const business = a.businessName;
      const ledger = a.ledger || 'Actual';
      instance(s.user, business, ledger);
      s.business = business;
      s.ledger = ledger;
    },
  },

  // --- businesses, users, banking ----------------------------------------------
  createBusiness: {
    params: ['businessName', 'financialYearLabel', 'businessType', 'homeCurrency', 'coaPrototype', 'secondaryCurrencies'],
    run: (a, s) =>
      void ops.createBusiness(instance(s.user, GLOBAL_BUSINESS, 'Actual'), {
        name: a.businessName,
        financialYear: a.financialYearLabel,
        businessType: a.businessType,
        homeCurrency: a.homeCurrency,
        chartOfAccounts: a.coaPrototype ? (CHARTS[a.coaPrototype] ?? a.coaPrototype) : 'English CoA',
        secondaryCurrencies: a.secondaryCurrencies,
      }),
  },
  createUserSimple: { params: ['username', 'password', 'roles'], run: (a, s) => void ops.createUser(inst(a, s), a.username, a.password, list(a.roles)) },
  setUserRolesSimple: { params: ['username', 'roles'], run: (a, s) => ops.setUserRoles(inst(a, s), a.username, list(a.roles)) },
  nominateBankAccountSimple: {
    params: ['businessName', 'bankAccountName', 'routingDetail', 'accountNumber'],
    run: (a, s) => void ops.nominateBankAccount(inst(a, s), a.bankAccountName, a.routingDetail, a.accountNumber),
  },
  buildBankCurrencyStructureSimple: {
    params: ['businessName', 'bankAccountName', 'currency', 'confirmCombination'],
    run: (a, s) => void ops.buildBankCurrencyStructure(inst(a, s), a.bankAccountName, a.currency),
  },

  // --- things and their relations ------------------------------------------------
  createAndConfigureLocation: {
    params: ['businessName', 'locationName', 'city', 'locationType', 'bottleCapacity', 'cartonCapacity'],
    run: (a, s) =>
      void ops.createLocation(inst(a, s), {
        name: a.locationName,
        city: a.city,
        locationType: a.locationType,
        bottleCapacity: a.bottleCapacity,
        cartonCapacity: a.cartonCapacity,
        timezone: 'Australia/Adelaide',
      }),
  },
  createEmployeeAt: { params: ['businessName', 'employeeName', 'locationName'], run: (a, s) => void ops.createEmployee(inst(a, s), a.employeeName, a.locationName) },
  createProviderSimple: { params: ['businessName', 'providerName', 'parent'], run: (a, s) => void ops.createContact(inst(a, s), a.providerName, 'Provider') },
  createCustomerSimple: { params: ['businessName', 'customerName', 'parent'], run: (a, s) => void ops.createContact(inst(a, s), a.customerName, 'Customer') },
  setEmployeeSalarySimple: {
    params: ['employeeName', 'salaryMinorPerYear'],
    run: (a, s) => {
      const i = inst(a, s);
      i.relate(i.contact(a.employeeName).id, 'Salary Per Year', a.salaryMinorPerYear);
    },
  },
  // Where an item is kept: Hot (the shelf) or Cold; empty clears it.
  setItemStorageOriginSimple: {
    params: ['itemName', 'origin'],
    run: (a, s) => {
      const i = inst(a, s);
      i.relate(i.item(a.itemName).id, 'Storage Origin', a.origin || null);
    },
  },
  // A provider's price for an item, the preferred one marked.
  addItemSourceSimple: {
    params: ['itemName', 'providerName', 'priceMinor', 'preferred'],
    run: (a, s) => {
      const i = inst(a, s);
      const pack = ops.itemSource(i, a.itemName, a.providerName)?.packageQuantity ?? 1;
      ops.setItemSource(i, a.itemName, a.providerName, Number(a.priceMinor), pack);
      if (a.preferred === 'true') i.relate(i.item(a.itemName).id, 'Preferred Source', i.contact(a.providerName).id);
    },
  },
  setItemLocationLevelsSimple: {
    params: ['businessName', 'itemName', 'locationName', 'minLevel', 'maxLevel', 'reorderLevel'],
    run: (a, s) => {
      const level = (text: string | undefined) => (text ? Number(text) : undefined);
      reorder.setItemLocationLevels(inst(a, s), a.itemName, a.locationName, level(a.minLevel), level(a.maxLevel), level(a.reorderLevel));
    },
  },
  // One row per purchase order proposed for stock at or below its
  // reorder level.
  proposePurchaseOrders: {
    params: ['businessName'],
    run: (a, s) => ({
      header: ['item', 'location', 'provider', 'quantity', 'unit_price_minor', 'on_hand', 'on_order', 'reorder_level', 'target'],
      rows: reorder.proposePurchaseOrders(inst(a, s)).map((p) => [p.item, p.location, p.provider, p.quantity, p.unitPrice, p.onHand, p.onOrder, p.reorder, p.target]),
    }),
  },
  generatePurchaseOrdersSimple: {
    params: ['businessName', 'ledger', 'orderDate', 'expected'],
    run: (a, s) => ({ header: ['reference'], rows: reorder.generatePurchaseOrders(inst(a, s), a.orderDate).map((r) => [r]) }),
  },
  // A draft sales invoice of one line, dated today; then posted, revenue
  // to Sales Revenue.
  createSalesInvoiceSimple: {
    params: ['businessName', 'customerName', 'reference', 'amountMinor', 'source'],
    run: (a, s) => void invoices.createInvoice(inst(a, s), { type: 'AR', reference: a.reference, counterparty: a.customerName, source: a.source || 'manual', lines: [{ description: a.reference, amount: Number(a.amountMinor), tax: 0 }] }),
  },
  postSalesInvoiceSimple: {
    params: ['businessName', 'reference'],
    run: (a, s) => void invoices.postInvoice(inst(a, s), a.reference, 'Sales Revenue'),
  },
  shipDispatchSimple: {
    params: ['businessName', 'dispatch', 'carrier', 'tracking', 'freightMinor'],
    run: (a, s) => shipping.ship(inst(a, s), a.dispatch, a.carrier, a.tracking ?? '', today(), a.freightMinor ? Number(a.freightMinor) : 0),
  },
  markDeliveredSimple: {
    params: ['businessName', 'dispatch'],
    run: (a, s) => shipping.markDelivered(inst(a, s), a.dispatch, today()),
  },
  saveCatalogItemSimple: {
    params: ['businessName', 'hierarchy', 'name', 'kind', 'group', 'unit', 'barcode', 'price'],
    run: (a, s) => void catalog.saveCatalogItem(inst(a, s), { name: a.name, kind: a.kind === 'service' ? 'service' : 'goods', group: a.group || undefined, unit: a.unit || undefined, barcode: a.barcode || undefined, price: a.price ? Number(a.price) : undefined }, a.hierarchy || undefined),
  },
  // One row per catalog entry.
  listCatalog: {
    params: ['businessName', 'hierarchy'],
    run: (a, s) => ({
      header: ['name', 'kind', 'group', 'unit', 'barcode', 'price_minor'],
      rows: catalog.catalog(inst(a, s), a.hierarchy || undefined).map((e) => [e.name, e.kind, e.group, e.unit, e.barcode, e.price === null ? '' : e.price]),
    }),
  },
  // The entry with a barcode.
  findByBarcode: {
    params: ['businessName', 'barcode'],
    run: (a, s) => {
      const e = catalog.findByBarcode(inst(a, s), a.barcode);
      if (!e) throw new NotFound(`No entry with barcode ${a.barcode}.`);
      return { row: [e.name, e.kind, e.group, e.unit, e.barcode, e.price === null ? '' : e.price] };
    },
  },
  openJobSimple: { params: ['businessName', 'jobName', 'customer'], run: (a, s) => jobs.openJob(inst(a, s), a.jobName, a.customer) },
  issueToJobSimple: {
    params: ['businessName', 'job', 'reference', 'item', 'location', 'quantity'],
    run: (a, s) => void jobs.issueToJob(inst(a, s), a.job, a.reference, a.item, a.location, Number(a.quantity), today()),
  },
  bookTimeToJobSimple: {
    params: ['businessName', 'job', 'reference', 'employee', 'hours'],
    run: (a, s) => void jobs.bookTime(inst(a, s), a.job, a.reference, a.employee, Number(a.hours), today()),
  },
  closeJobSimple: { params: ['businessName', 'job'], run: (a, s) => void jobs.closeJob(inst(a, s), a.job, today()) },
  // One row per job.
  listJobs: {
    params: ['businessName'],
    run: (a, s) => ({
      header: ['name', 'customer', 'status', 'materials_minor', 'labour_minor', 'cost_minor'],
      rows: jobs.jobs(inst(a, s)).map((j) => [j.name, j.customer, j.status, j.materials, j.labour, j.cost]),
    }),
  },
  // One row per shipment.
  listShipments: {
    params: ['businessName', 'ledger'],
    run: (a, s) => ({
      header: ['dispatch', 'customer', 'carrier', 'tracking', 'shipped', 'status', 'delivered', 'freight_minor'],
      rows: shipping.shipments(inst(a, s)).map((x) => [x.dispatch, x.customer, x.carrier, x.tracking, x.shipped, x.status, x.delivered, x.freight]),
    }),
  },
  addTaxRateSimple: {
    params: ['businessName', 'taxName', 'percent', 'jurisdiction'],
    run: (a, s) => ({ row: [tax.setTaxRate(inst(a, s), a.taxName, Math.round(Number(a.percent) * 100), a.jurisdiction ?? '').account] }),
  },
  createTaxedSalesInvoiceSimple: {
    params: ['businessName', 'customerName', 'reference', 'amountMinor', 'taxCode'],
    run: (a, s) => void invoices.createInvoice(inst(a, s), { type: 'AR', reference: a.reference, counterparty: a.customerName, taxCode: a.taxCode, lines: [{ description: a.reference, amount: Number(a.amountMinor), tax: 0 }] }),
  },
  // A draft purchase invoice (a bill) of one line; then approved, posted
  // to the expense account chosen.
  createPurchaseInvoiceSimple: {
    params: ['businessName', 'providerName', 'reference', 'amountMinor'],
    run: (a, s) => void invoices.createInvoice(inst(a, s), { type: 'AP', reference: a.reference, counterparty: a.providerName, lines: [{ description: a.reference, amount: Number(a.amountMinor), tax: 0 }] }),
  },
  approvePayableSimple: {
    params: ['businessName', 'ledger', 'expenseAccount', 'reference'],
    run: (a, s) => void invoices.postInvoice(inst(a, s), a.reference, a.expenseAccount),
  },
  // One row per invoice of a type (AR, AP or both) and source: reference,
  // counterparty, date, status, total and tax.
  listInvoices: {
    params: ['businessName', 'ledger', 'invoiceType', 'source'],
    run: (a, s) => ({
      header: ['reference', 'counterparty', 'date', 'status', 'total_minor', 'tax_minor', 'tax_code'],
      rows: invoices.invoices(inst(a, s), (a.invoiceType || undefined) as invoices.InvoiceType | undefined, a.source || 'manual').map((i) => [i.reference, i.counterparty, i.date, i.status, i.total, i.tax, i.taxCode]),
    }),
  },
  discardDraftInvoice: {
    params: ['businessName', 'reference'],
    run: (a, s) => void invoices.discardDraftInvoice(inst(a, s), a.reference),
  },
  // A sales order for a service, placed and delivered in full today: the
  // delivery posts the sale.
  dispatchSalesOrderSimple: {
    params: ['businessName', 'customerName', 'salesOrder', 'dispatch', 'quantity', 'priceMinor', 'taxMinor'],
    run: (a, s) => {
      const i = inst(a, s);
      const quantity = Number(a.quantity), price = Number(a.priceMinor);
      if (!i.existing('Items', 'Services')) ops.createItem(i, 'Services', false);
      ops.placeSalesOrder(i, a.salesOrder, a.customerName, 'Services', quantity, quantity * price);
      ops.sell(i, { item: 'Services', quantity, unitMinor: price, counterparty: a.customerName, taxMinor: Number(a.taxMinor || 0), order: a.salesOrder, reference: a.dispatch });
    },
  },
  proposeSalesInvoices: {
    params: ['businessName', 'ledger'],
    run: (a, s) => ({
      header: ['customer', 'dispatches', 'amount_minor', 'tax_minor'],
      rows: invoices.proposeSalesInvoices(inst(a, s)).map((p) => [p.customer, p.dispatches.map((d) => d.reference).join(','), p.amount, p.tax]),
    }),
  },
  generateSalesInvoicesSimple: {
    params: ['businessName', 'ledger', 'invoiceDate', 'expected'],
    run: (a, s) => ({ header: ['reference'], rows: invoices.generateSalesInvoices(inst(a, s), a.invoiceDate).map((r) => [r]) }),
  },
  assembleFromBomSimple: {
    params: ['businessName', 'ledger', 'assembly', 'quantity', 'fromLocation', 'toLocation', 'reference'],
    run: (a, s) => {
      const r = ops.assemble(inst(a, s), a.assembly, Number(a.quantity), a.fromLocation, a.toLocation, a.reference || undefined);
      return { row: [r.entry.name, r.cost] };
    },
  },
  // Approves a staged entry: posts it.
  approveStagedEntrySimple: {
    params: ['businessName', 'ledger', 'reference'],
    run: postStaged,
  },
  // A payment to a provider staged, not posted, for Payment Batch.
  stagePaymentSimple: {
    params: ['businessName', 'ledger', 'providerName', 'transdate', 'reference', 'amountMinor'],
    run: (a, s) => {
      stageLine({ ...a, account: a.providerName, amountMinor: a.amountMinor }, s);
      stageLine({ ...a, account: 'Cash and Bank', amountMinor: String(-Number(a.amountMinor)) }, s);
    },
  },
  setEmployeeWageSimple: {
    params: ['employeeName', 'wageMinorPerHour'],
    run: (a, s) => {
      const i = inst(a, s);
      i.relate(i.contact(a.employeeName).id, 'Wage Per Hour', a.wageMinorPerHour);
    },
  },
  createPlantItemSimple: {
    params: ['name', 'businessName', 'hourlyRateMinor', 'ownedOrHired', 'hireVendor'],
    run: (a, s) => void ops.createPlant(inst(a, s), a.name, Number(a.hourlyRateMinor), a.ownedOrHired, a.hireVendor),
  },
  ensureSkillSimple: { params: ['skillName'], run: (a, s) => void ops.ensureSkill(inst(a, s), a.skillName) },
  tagSkillSimple: { params: ['contactName', 'skillName', 'rateMinorPerHour'], run: (a, s) => ops.tagSkill(inst(a, s), a.contactName, a.skillName, Number(a.rateMinorPerHour)) },
  createUncategorizedItem: { params: ['businessName', 'itemName'], run: (a, s) => void ops.createItem(inst(a, s), a.itemName) },
  createItemInGroup: {
    params: ['businessName', 'itemName', 'hierarchyName', 'valueName'],
    run: (a, s) => {
      const i = inst(a, s);
      i.store.tx(() => {
        ops.createItem(i, a.itemName);
        ops.setGroup(i, a.itemName, a.hierarchyName, a.valueName);
      });
    },
  },
  createItemGroupValue: { params: ['businessName', 'hierarchyName', 'valueName'], run: (a, s) => ensureValue(inst(a, s), a.hierarchyName, a.valueName) },
  addItemGroupValueViaStructurePopup: { params: ['businessName', 'hierarchyName', 'valueName'], run: (a, s) => ensureValue(inst(a, s), a.hierarchyName, a.valueName) },
  addLocationGroupValueViaStructurePopup: { params: ['businessName', 'hierarchyName', 'valueName'], run: (a, s) => ensureValue(inst(a, s), a.hierarchyName, a.valueName) },
  createHierarchySimple: {
    params: ['businessName', 'hierarchyName', 'of'],
    run: (a, s) => {
      const i = inst(a, s);
      if (!(HIERARCHY_KINDS as readonly string[]).includes(a.of)) throw new Refused(`of must be one of ${HIERARCHY_KINDS.join(', ')}.`);
      i.store.tx(() => i.hierarchy(a.hierarchyName, a.of as HierarchyKind));
    },
  },
  createHierarchyValueSimple: { params: ['businessName', 'hierarchyName', 'valueName'], run: (a, s) => ensureValue(inst(a, s), a.hierarchyName, a.valueName) },
  tagItemHierarchy: { params: ['businessName', 'itemName', 'hierarchyName', 'valueName'], run: (a, s) => ops.setGroup(inst(a, s), a.itemName, a.hierarchyName, a.valueName) },
  setLocationGroup: { params: ['businessName', 'locationName', 'hierarchyName', 'valueName'], run: (a, s) => ops.setGroup(inst(a, s), a.locationName, a.hierarchyName, a.valueName) },
  createHierarchyValueWithin: {
    params: ['businessName', 'hierarchyName', 'valueName', 'entityName'],
    run: (a, s) => {
      const i = inst(a, s);
      i.store.tx(() => {
        i.valueOf(a.hierarchyName, a.entityName);
        ops.setGroup(i, a.entityName, a.hierarchyName, a.valueName);
      });
    },
  },
  setHierarchyParentSimple: { params: ['businessName', 'entityName', 'hierarchyName', 'valueName'], run: (a, s) => ops.setGroup(inst(a, s), a.entityName, a.hierarchyName, a.valueName) },
  saveHierarchyPrototypeSimple: { params: ['businessName', 'hierarchyName', 'prototypeName'], run: (a, s) => ops.saveHierarchyPrototype(inst(a, s), a.hierarchyName, a.prototypeName) },
  createHierarchyFromPrototypeSimple: { params: ['businessName', 'prototypeName', 'hierarchyName'], run: (a, s) => ops.createHierarchyFromPrototype(inst(a, s), a.prototypeName, a.hierarchyName) },
  listHierarchyPrototypes: { params: ['businessName'], run: (a, s) => ({ header: ['prototype', 'of', 'values'], rows: ops.listHierarchyPrototypes(inst(a, s)).map((p) => [p.prototype, p.of, p.values]) }) },
  addDepartmentViaStructurePopup: { params: ['businessName', 'departmentName'], run: (a, s) => void ops.createDepartment(inst(a, s), a.departmentName) },
  deleteDepartmentViaStructurePopup: { params: ['businessName', 'departmentName'], run: (a, s) => ops.deleteDepartment(inst(a, s), a.departmentName) },
  assignEmployeeDepartmentViaStructurePopup: {
    params: ['businessName', 'employeeName', 'departmentName'],
    run: (a, s) => ops.setEmployeeDepartment(inst(a, s), a.employeeName, a.departmentName),
  },
  setEmployeeManagerViaStructurePopup: {
    params: ['businessName', 'employeeName', 'managerName'],
    run: (a, s) => ops.setEmployeeManager(inst(a, s), a.employeeName, a.managerName),
  },
  renameEntitySimple: {
    params: ['businessName', 'oldName', 'newName', 'parentName'],
    run: (a, s) => ops.renameByName(inst(a, s), a.oldName, a.newName, a.parentName || undefined),
  },
  createEntitySimple: {
    params: ['name', 'parent'],
    run: (a, s) => {
      const i = inst(a, s);
      i.store.tx(() => i.core.thing(a.name, i.branch(a.parent || 'Vocabulary').id, 'Word', i.id));
    },
  },
  // A text not yet in the Vocabulary becomes a word of the business when
  // it is first translated.
  setTranslationSimple: {
    params: ['concept', 'language', 'translationText'],
    run: (a, s) => {
      const i = inst(a, s);
      i.store.tx(() => {
        const word = i.lookup('Vocabulary', a.concept) ? i.localise('Vocabulary', a.concept, 'Word') : i.thingIn('Vocabulary', a.concept, 'Word');
        i.relate(word.id, `Translation: ${a.language}`, a.translationText);
      });
    },
  },
  setItemCostAndPackSize: {
    params: ['businessName', 'itemName', 'providerName', 'unitCostMinor', 'packageQuantity'],
    run: (a, s) => ops.setItemSource(inst(a, s), a.itemName, a.providerName, Number(a.unitCostMinor), Number(a.packageQuantity)),
  },
  ensureItemInventoryAccountSimple: {
    params: ['businessName', 'itemName'],
    run: (a, s) => {
      const i = inst(a, s);
      i.store.tx(() => i.productAccount('Inventory', { item: i.item(a.itemName) }));
    },
  },

  // --- recipes, proposals, projects, clocking --------------------------------------
  setBomComponentSimple: {
    params: ['assemblyItem', 'businessName', 'componentItem', 'quantity', 'unit'],
    run: (a, s) => {
      const i = inst(a, s);
      i.item(a.componentItem);
      ops.setLine(i, i.item(a.assemblyItem), { component: a.componentItem, kind: 'Material', quantity: Number(a.quantity), unit: a.unit });
    },
  },
  createPrototypeSimple: { params: ['prototypeName', 'businessName'], run: (a, s) => void ops.createPrototype(inst(a, s), a.prototypeName) },
  addPrototypeLineSimple: {
    params: ['prototypeName', 'businessName', 'kind', 'resourceOrItemName', 'quantity', 'unit', 'priceMinor', 'durationHours', 'scheduledStart'],
    run: (a, s) => {
      const i = inst(a, s);
      ops.setLine(i, i.require('Prototypes', a.prototypeName, 'prototype'), {
        component: a.resourceOrItemName,
        kind: a.kind,
        quantity: Number(a.quantity),
        unit: a.unit,
        priceMinor: Number(a.priceMinor),
        durationHours: a.durationHours ? Number(a.durationHours) : undefined,
        scheduledStart: a.scheduledStart || undefined,
      });
    },
  },
  updatePrototypeLineSimple: {
    params: ['prototypeName', 'businessName', 'resourceOrItemName', 'newDurationHours', 'newPriceMinor'],
    run: (a, s) => {
      const i = inst(a, s);
      const prototype = i.require('Prototypes', a.prototypeName, 'prototype');
      if (!ops.getLines(i, prototype).some((l) => l.component === a.resourceOrItemName)) {
        throw new NotFound(`No "${a.resourceOrItemName}" line on prototype "${a.prototypeName}".`);
      }
      ops.setLine(i, prototype, {
        component: a.resourceOrItemName,
        durationHours: a.newDurationHours ? Number(a.newDurationHours) : undefined,
        priceMinor: a.newPriceMinor ? Number(a.newPriceMinor) : undefined,
      });
    },
  },
  instantiateProjectProposalSimple: {
    params: ['prototypeName', 'reference', 'client', 'businessName', 'ledger', 'headerItem', 'transdate', 'targetCompletionDate'],
    run: (a, s) => void ops.instantiateProposal(inst(a, s), a.prototypeName, a.reference, a.client, a.headerItem, a.transdate, a.targetCompletionDate),
  },
  acceptProjectProposalSimple: {
    params: ['reference', 'projectName', 'targetCompletionDate'],
    run: (a, s) => ops.acceptProposal(inst(a, s), a.reference, a.projectName, a.targetCompletionDate),
  },
  clockInToProjectSimple: {
    params: ['employeeName', 'projectExpenseAccount', 'businessName', 'ledger'],
    run: (a, s) => void ops.clockInToProject(inst(a, s), a.employeeName, a.projectExpenseAccount),
  },
  clockOutOfProjectSimple: { params: ['employeeName', 'businessName', 'ledger'], run: (a, s) => ops.clockOutOfProject(inst(a, s), a.employeeName) },
  clockPlantInSimple: {
    params: ['plantName', 'projectExpenseAccount', 'businessName', 'ledger'],
    run: (a, s) => void ops.clockPlantIn(inst(a, s), a.plantName, a.projectExpenseAccount),
  },
  clockPlantOutSimple: { params: ['plantName', 'businessName', 'ledger'], run: (a, s) => ops.clockPlantOut(inst(a, s), a.plantName) },

  // --- transactions -------------------------------------------------------------------
  stageJournalLine: { params: ['reference', 'businessName', 'ledger', 'account', 'amountMinor'], run: stageLine },
  postJournalEntrySimple: { params: ['reference', 'businessName', 'ledger'], run: postStaged },
  createPurchaseOrderInCartons: {
    params: ['businessName', 'providerName', 'itemName', 'cartons', 'pricePerCartonMinor', 'reference', 'ledger'],
    run: (a, s) => {
      const i = inst(a, s);
      const pack = ops.itemSource(i, a.itemName, a.providerName)?.packageQuantity ?? 1;
      const cartons = Number(a.cartons);
      ops.placePurchaseOrder(i, a.reference, a.providerName, a.itemName, cartons * pack, cartons * Number(a.pricePerCartonMinor));
    },
  },
  cashPurchaseSimple: {
    params: ['businessName', 'locationName', 'itemName', 'quantity', 'unitCostMinor', 'ledger'],
    run: (a, s) => void ops.purchase(inst(a, s), { item: a.itemName, location: a.locationName, quantity: Number(a.quantity), unitMinor: Number(a.unitCostMinor) }),
  },
  cashSaleSimple: { params: SALE_PARAMS, run: sale },
  posSaleSimple: { params: SALE_PARAMS, run: sale },
  posSaleInLedgerSimple: { params: ['businessName', 'locationName', 'ledger', 'itemName', 'quantity', 'unitPriceMinor'], run: sale },
  transferItemsSimple: {
    params: ['businessName', 'itemName', 'fromLocationName', 'toLocationName', 'quantity', 'reference', 'ledger'],
    run: (a, s) => void ops.transferStock(inst(a, s), a.reference || `TRANSFER-${a.itemName}`, a.itemName, a.fromLocationName, a.toLocationName, Number(a.quantity)),
  },
  receiveStockQuantitySimple: {
    params: ['reference', 'businessName', 'ledger', 'itemName', 'locationName', 'quantity'],
    run: (a, s) => void ops.receiveStock(inst(a, s), a.reference, a.itemName, a.locationName, Number(a.quantity)),
  },
  dispatchStockQuantitySimple: {
    params: ['reference', 'businessName', 'ledger', 'itemName', 'locationName', 'quantity'],
    run: (a, s) => void ops.dispatchStock(inst(a, s), a.reference, a.itemName, a.locationName, Number(a.quantity)),
  },
  receiveStockWithCombination: {
    params: ['businessName', 'itemName', 'locationName', 'quantity', 'hierarchyName', 'storageValue', 'ledger'],
    run: (a, s) => {
      const i = inst(a, s);
      i.store.tx(() => {
        const value = i.valueOf(a.hierarchyName, a.storageValue);
        const reference = i.freeReference(`RECEIVE-${a.itemName}-${a.storageValue}`);
        ops.receiveStock(i, reference, a.itemName, a.locationName, Number(a.quantity), undefined, { [a.hierarchyName]: value });
      });
    },
  },
  openContainer: {
    params: ['businessName', 'locationName', 'itemName', 'containerValue', 'cartonsOpened', 'unitValue', 'unitsProduced', 'ledger', 'hierarchyName'],
    run: (a, s) => {
      const i = inst(a, s);
      i.store.tx(() => {
        i.valueOf(a.hierarchyName, a.containerValue);
        i.valueOf(a.hierarchyName, a.unitValue);
        ops.openContainer(i, a.locationName, a.itemName, Number(a.cartonsOpened), Number(a.unitsProduced));
      });
    },
  },
  // Foreign currency (currency.ts): tills, rates, trades, the translation.
  createPosTerminalSimple: {
    params: ['businessName', 'locationName', 'terminalName', 'currency'],
    run: (a, s) => void currency.createPosTerminal(inst(a, s), a.locationName, a.terminalName, a.currency || undefined),
  },
  setExchangeRateSimple: {
    params: ['businessName', 'fromCurrency', 'toCurrency', 'buyRate', 'sellRate'],
    run: (a, s) => currency.setExchangeRate(inst(a, s), a.fromCurrency, a.toCurrency, a.buyRate ? Number(a.buyRate) : undefined, a.sellRate ? Number(a.sellRate) : undefined),
  },
  posSaleAtTerminalSimple: {
    params: ['businessName', 'locationName', 'terminalName', 'itemName', 'quantity', 'unitPriceMinor', 'transdate'],
    run: (a, s) => {
      const i = inst(a, s);
      void ops.sell(i, { item: a.itemName, location: a.locationName, quantity: Number(a.quantity), unitMinor: Number(a.unitPriceMinor), date: a.transdate || undefined, currency: currency.terminalCurrency(i, a.locationName, a.terminalName) });
    },
  },
  // A sale at a till with a drawer for each currency, paid into one.
  posSalePaidInSimple: {
    params: ['businessName', 'locationName', 'terminalName', 'paidIn', 'itemName', 'quantity', 'unitPriceMinor', 'transdate'],
    run: (a, s) => {
      const i = inst(a, s);
      void ops.sell(i, { item: a.itemName, location: a.locationName, quantity: Number(a.quantity), unitMinor: Number(a.unitPriceMinor), date: a.transdate || undefined, currency: currency.saleCurrency(i, a.locationName, a.terminalName, a.paidIn) });
    },
  },
  buyCurrencySimple: {
    params: ['businessName', 'ledger', 'currency', 'quantityMinor', 'totalMinor', 'transdate'],
    run: (a, s) => void currency.buyCurrency(inst(a, s), a.currency, Number(a.quantityMinor), Number(a.totalMinor), a.transdate || undefined),
  },
  sellCurrencySimple: {
    params: ['businessName', 'ledger', 'currency', 'quantityMinor', 'totalMinor', 'transdate'],
    run: (a, s) => void currency.sellCurrency(inst(a, s), a.currency, Number(a.quantityMinor), Number(a.totalMinor), a.transdate || undefined),
  },
  translateToReportingCurrencySimple: {
    params: ['businessName', 'ledger', 'asOfDate'],
    run: (a, s) => void currency.translate(inst(a, s), a.asOfDate),
  },
  // Bank reconciliation: the statement imported and matched, the bank's
  // own items posted; then the reconciliation closed.
  reconcileBankAccountSimple: {
    params: ['businessName', 'ledger', 'account', 'statementDate', 'statementBalance', 'statement'],
    run: (a, s) => {
      const i = inst(a, s);
      if (a.statement) reconcile.importStatement(i, a.account, a.statement);
      const r = reconcile.postBankItems(i, a.account, a.statementDate);
      return { row: [r.reference ?? '', r.posted] };
    },
  },
  closeReconciliationSimple: {
    params: ['businessName', 'ledger', 'account', 'statementDate', 'statementBalance', 'unpresented'],
    run: (a, s) => void reconcile.closeReconciliation(inst(a, s), a.account, a.statementDate, Number(a.statementBalance)),
  },
  getReconcilableAccounts: {
    params: ['businessName'],
    run: (a, s) => ({ header: ['account'], rows: reconcile.reconcilableAccounts(inst(a, s)).map((x) => [x]) }),
  },
  importStatement: {
    params: ['businessName', 'account', 'statement'],
    run: (a, s) => {
      const r = reconcile.importStatement(inst(a, s), a.account, a.statement);
      return { row: [r.imported, r.skipped] };
    },
  },
  // Where a reconciliation stands: matched, the bank's own items not yet
  // posted, unpresented, uncredited, the ledger balance, the statement
  // balance and the difference.
  getReconciliation: {
    params: ['businessName', 'ledger', 'account', 'statementDate', 'statementBalance'],
    run: (a, s) => {
      const p = reconcile.previewReconciliation(inst(a, s), a.account, a.statementDate, Number(a.statementBalance || 0));
      return { row: [p.matched, p.bankItems.length, p.unpresented.length, p.uncredited.length, p.ledgerBalance, p.statementBalance, p.difference] };
    },
  },
  addBusinessCurrencySimple: {
    params: ['businessName', 'currency'],
    run: (a, s) => ({ row: [currency.addCurrency(inst(a, s), a.currency)] }),
  },
  setContactCurrencySimple: {
    params: ['businessName', 'contactName', 'currency'],
    run: (a, s) => currency.setContactCurrency(inst(a, s), a.contactName, a.currency || undefined),
  },
  // A receipt from a customer, into the bank account in their currency.
  receiveFromCustomerSimple: {
    params: ['businessName', 'customerName', 'reference', 'amountMinor'],
    run: (a, s) => {
      const i = inst(a, s);
      i.store.tx(() => {
        const contact = i.contact(a.customerName);
        const amount = Number(a.amountMinor);
        const bank = currency.cashIn(i, currency.contactCurrency(i, a.customerName));
        i.post(a.reference, [{ account: bank.id, amount }, { account: i.contactAccount(contact).id, amount: -amount }], { relations: { Counterparty: contact.id } });
      });
    },
  },
  addBankAccountSimple: {
    params: ['businessName', 'bankName', 'currency', 'expected'],
    run: (a, s) => ({ row: [currency.addBankAccount(inst(a, s), a.bankName, a.currency || undefined).name] }),
  },
  // The currencies a business transacts in, the home currency first, each
  // with its bank account.
  listBusinessCurrencies: {
    params: ['businessName'],
    run: (a, s) => {
      const i = inst(a, s);
      const home = currency.homeCurrency(i);
      return { header: ['currency', 'home', 'bank_accounts'], rows: [[home, true, currency.bankAccountsIn(i, home).join('|')], ...currency.currencies(i).map((c) => [c, false, currency.bankAccountsIn(i, c).join('|')])] };
    },
  },
  // The currencies a ledger reports in: the home currency first.
  getReportCurrencies: {
    params: ['businessName', 'ledger'],
    run: (a, s) => {
      const i = inst(a, s);
      return { header: ['currency'], rows: [[currency.homeCurrency(i)], ...currency.currencies(i).map((c) => [c])] };
    },
  },
  // Each currency's Trial Balance totals: one row per currency.
  getTrialBalanceByCurrency: {
    params: ['businessName', 'ledger', 'asOfDate'],
    run: (a, s) => {
      const i = inst(a, s);
      const rows = [currency.homeCurrency(i), ...currency.currencies(i)].map((c) => {
        const t = reports.trialBalance(i, optionalDate(a.asOfDate), c);
        return [c, t.total_debit_minor, t.total_credit_minor, t.total_debit_minor === t.total_credit_minor];
      });
      return { header: ['currency', 'total_debit_minor', 'total_credit_minor', 'balanced'], rows };
    },
  },
  // An account's balance (by name, anywhere in the chart) as at a date.
  getAccountBalance: {
    params: ['businessName', 'ledger', 'account', 'asOfDate'],
    run: (a, s) => {
      const i = inst(a, s);
      const account = i.statementAccounts().find((x) => x.node.name === a.account);
      return { row: [account ? (i.sums({ to: optionalDate(a.asOfDate) }).get(account.node.id) ?? 0) : 0] };
    },
  },
  closeBooksSimple: {
    params: ['businessName', 'ledger', 'asOfDate', 'retainedEarningsAccount'],
    run: (a, s) => void ops.closeBooks(inst(a, s), a.asOfDate, a.retainedEarningsAccount),
  },
  createLedgerSimple: {
    params: ['businessName', 'ledger'],
    run: (a, s) => void ops.createLedger(instance(s.user, a.businessName, 'Actual'), a.ledger),
  },
  rolloverToNewPeriodSimple: {
    params: ['businessName', 'oldLedger', 'newLedger', 'asOfDate'],
    run: (a, s) => void ops.rollover(instance(s.user, a.businessName, a.oldLedger), a.newLedger, a.asOfDate),
  },

  // --- the year-end stock take, from a terminal or a phone ----------------------
  // An empty `counted` confirms the books' quantity.
  confirmStockCount: {
    params: ['itemName', 'locationName', 'counted', 'asOfDate', 'businessName', 'ledger'],
    run: (a, s) => void ops.confirmCount(inst(a, s), a.itemName, a.locationName || undefined, a.counted === '' ? undefined : Number(a.counted), a.asOfDate),
  },
  completeYearEndStockTake: {
    params: ['asOfDate', 'businessName', 'ledger'],
    run: (a, s) => ({ row: [ops.completeYearEndStockTake(inst(a, s), a.asOfDate)] }),
  },
  getStockTakeSheet: {
    params: ['asOfDate', 'businessName', 'ledger'],
    run: (a, s) => ({
      header: ['location', 'item', 'on_hand', 'counted'],
      rows: ops.stockTakeSheet(inst(a, s), a.asOfDate).map((l) => [l.location, l.item, l.onHand, l.counted]),
    }),
  },

  // --- reading ------------------------------------------------------------------------
  exists: { params: ['kind', 'name', 'businessName', 'ledger'], run: (a, s) => ({ row: [exists(a, s)] }) },
  getTrialBalance: {
    params: ['businessName', 'ledger', 'asOfDate'],
    run: (a, s) => {
      const t = reports.trialBalance(inst(a, s), optionalDate(a.asOfDate));
      return { row: [t.total_debit_minor, t.total_credit_minor] };
    },
  },
  getProfitAndLoss: {
    params: ['businessName', 'ledger', 'fromDate', 'toDate'],
    run: (a, s) => {
      const p = reports.profitAndLoss(inst(a, s), optionalDate(a.fromDate), optionalDate(a.toDate));
      return { row: [p.total_income_minor, p.total_expense_minor, p.net_income_minor] };
    },
  },
  getBalanceSheet: {
    params: ['businessName', 'ledger', 'asOfDate', 'currency'],
    run: (a, s) => {
      const b = reports.balanceSheet(inst(a, s), optionalDate(a.asOfDate), a.currency || undefined);
      return { row: [b.total_assets_minor, b.total_liabilities_minor, b.total_equity_minor, b.current_earnings_minor, b.balanced] };
    },
  },
  // One row per outer group, with `inner` empty, followed by one row for
  // each of its inner groups.
  getProfitAndLossByAxis: {
    params: ['businessName', 'ledger', 'fromDate', 'toDate', 'outerAxis', 'innerAxis'],
    run: (a, s) => {
      const nodes = reports.profitAndLossByAxis(inst(a, s), optionalDate(a.fromDate), optionalDate(a.toDate), a.outerAxis, a.innerAxis || 'Consolidated');
      const rows: Scalar[][] = [];
      for (const node of nodes) {
        rows.push([node.key, '', node.profitAndLoss.total_income_minor, node.profitAndLoss.total_expense_minor, node.profitAndLoss.net_income_minor]);
        for (const child of node.children) {
          rows.push([node.key, child.key, child.profitAndLoss.total_income_minor, child.profitAndLoss.total_expense_minor, child.profitAndLoss.net_income_minor]);
        }
      }
      return { header: ['outer', 'inner', 'total_income_minor', 'total_expense_minor', 'net_income_minor'], rows };
    },
  },
  getInventoryListing: {
    params: ['businessName', 'ledger'],
    run: (a, s) => ({
      header: ['location', 'item', 'quantity_on_hand'],
      rows: reports.inventoryListing(inst(a, s)).flatMap((g) => g.rows.map((r) => [g.location, r.item, r.quantity_on_hand])),
    }),
  },
  getUserRoles: { params: ['username'], run: (a, s) => ({ header: ['role'], rows: ops.userRoles(inst(a, s), a.username).map((r) => [r]) }) },
  getRecipeLines: {
    params: ['name', 'businessName', 'ledger'],
    run: (a, s) => {
      const i = inst(a, s);
      const owner = ops.recipeOwner(i, a.name);
      if (!owner) throw new NotFound(`Nothing named "${a.name}" carries a recipe.`);
      return {
        header: ['component', 'kind', 'quantity', 'unit', 'price_minor', 'duration_hours', 'scheduled_start', 'scheduled_end'],
        rows: ops.getLines(i, owner).map((l) => [l.component, l.kind, l.quantity, l.unit, l.priceMinor, l.durationHours, l.scheduledStart, l.scheduledEnd]),
      };
    },
  },
  getProject: {
    params: ['projectName'],
    run: (a, s) => {
      const i = inst(a, s);
      const margin = ops.projectMargin(i, a.projectName);
      return { row: [ops.scheduleRisk(i, a.projectName) ?? '', margin.quotedTotalMinor, margin.actualCostMinor, margin.marginMinor] };
    },
  },
  getEntry: {
    params: ['reference', 'businessName', 'ledger'],
    run: (a, s) => {
      const i = inst(a, s);
      const entry = i.entry(a.reference);
      if (!entry) throw new NotFound(`No entry named "${a.reference}".`);
      return { row: [i.store.entryDate(entry.id), i.core.value(entry.id, 'Status') ?? '', i.core.related(entry.id, 'Counterparty')?.name ?? ''] };
    },
  },
  getItemSource: {
    params: ['businessName', 'itemName', 'providerName'],
    run: (a, s) => {
      const source = ops.itemSource(inst(a, s), a.itemName, a.providerName);
      if (!source) throw new NotFound(`"${a.providerName}" is not a source of "${a.itemName}".`);
      return { row: [source.priceMinor, source.packageQuantity] };
    },
  },
  getGroup: { params: ['businessName', 'thingName', 'hierarchyName'], run: (a, s) => ({ row: [ops.groupOf(inst(a, s), a.thingName, a.hierarchyName) ?? ''] }) },
  getTranslation: {
    params: ['concept', 'language'],
    run: (a, s) => {
      const i = inst(a, s);
      const word = i.lookup('Vocabulary', a.concept);
      return { row: [(word && i.core.value(word.node.id, `Translation: ${a.language}`)) ?? ''] };
    },
  },
};

function text(value: Scalar): string {
  return value === undefined ? '' : String(value);
}

function failure(status: number, message: string): CoreReply {
  return { status, body: 'error,' + csvField(message) };
}

/** Serves one request of the protocol: the request body in, the reply out. */
export function callCore(body: string, token?: string): CoreReply {
  const first = body.split('\n').find((l) => l.length > 0) ?? '';
  const parts = splitCsvLine(first).map(unescapeAscii);
  const name = parts[0];
  if (!name) return failure(400, 'Request body must be at least one CSV line: functionName,value1,value2,...');
  const call = CORE_CALLS[name];
  if (!call) return failure(404, `No function named "${name}".`);
  const session = token ? sessions.get(token) : undefined;
  if (!call.open && !session) return failure(401, 'Not signed in.');

  const args: Args = {};
  call.params.forEach((param, n) => {
    args[param] = parts[n + 1] ?? '';
  });
  try {
    const result = call.run(args, session ?? { user: '', business: GLOBAL_BUSINESS, ledger: 'Actual' }, token ?? '') as Result;
    if (result && 'row' in result) return { status: 200, body: ['ok', ...result.row.map((v) => csvField(text(v)))].join(',') };
    if (result && 'header' in result) {
      const rows = result.rows.map((r) => Object.fromEntries(result.header.map((h, n) => [h, text(r[n])])));
      return { status: 200, body: 'ok\n' + writeCsv(rows, result.header) };
    }
    return { status: 200, body: 'ok' };
  } catch (err) {
    if (err instanceof Unauthorised) return failure(401, err.message);
    if (err instanceof NotFound) return failure(404, err.message);
    if (err instanceof Refused) return failure(400, err.message);
    console.error(err);
    return failure(500, err instanceof Error ? err.message : 'Internal error.');
  }
}
