// The step runner's side of the backend's frontend API: it builds each
// step into one request of the protocol, sends it over HTTP to the
// backend at STEP_RUNNER_API_URL (POST <url>/api/call), and reads the
// reply - exactly what a frontend does.

import { splitCsvLine, csvField, unescapeAscii, readCsv } from '../../shared-fixtures/csv.js';
import type { Step, Screen } from './step-runner.js';

export interface ApiReply {
  ok: boolean;
  status: number;
  /** The values of a single-result reply. */
  row: string[];
  /** The rows of a list reply, keyed by its header. */
  table: Record<string, string>[];
  error?: string;
}

export class CoreApiClient {
  token: string | undefined;

  constructor(private readonly baseUrl: string | undefined = process.env.STEP_RUNNER_API_URL) {}

  get transport(): string {
    return `HTTP ${this.baseUrl}/api/call`;
  }

  async call(name: string, values: string[] = [], lines: string[][] = []): Promise<ApiReply> {
    const body = [[name, ...values], ...lines].map((l) => l.map(csvField).join(',')).join('\n');
    if (!this.baseUrl) throw new Error('No backend: set STEP_RUNNER_API_URL.');
    const response = await fetch(`${this.baseUrl}/api/call`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain', ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}) },
      body,
    });
    const status = response.status;
    const text = await response.text();
    const newline = text.indexOf('\n');
    const first = newline === -1 ? text : text.slice(0, newline);
    const fields = splitCsvLine(first).map(unescapeAscii);
    if (fields[0] !== 'ok') return { ok: false, status, row: [], table: [], error: fields.slice(1).join(',') || `HTTP ${status}` };
    return { ok: true, status, row: fields.slice(1), table: newline === -1 ? [] : readCsv(text.slice(newline + 1)) };
  }

  /** A call whose failure is the step's failure. */
  async must(name: string, values: string[] = []): Promise<ApiReply> {
    const reply = await this.call(name, values);
    if (!reply.ok) throw new Error(reply.error);
    return reply;
  }
}

type Args = Record<string, string>;
type Verify = (a: Args, api: CoreApiClient) => Promise<boolean>;

// Figures recorded by one step for a later step to compare against.
const recordedTrialBalanceTotals = new Map<string, number>();
const recordedNetIncome = new Map<string, number>();
const tbKey = (a: Args) => `${a.businessName}::${a.ledger}::${a.asOfDate ?? ''}`;
const plKey = (a: Args) => `${a.businessName}::${a.ledger}::${a.fromDate ?? ''}::${a.toDate ?? ''}`;

/** The business's sales invoices, as the screens read them: reference,
 * status, tax and tax code. */
async function invoiceList(api: CoreApiClient, business: string, ledger: string): Promise<{ reference: string; status: string; tax_minor: string; tax_code: string }[]> {
  const row = (await api.must('listInvoices', [business, ledger, 'AR', 'all', '500', '0'])).row;
  const list = (field: string) => (field === '' ? [] : splitCsvLine(field).map(unescapeAscii));
  return list(row[1]).map((encoded) => {
    const f = list(encoded);
    return { reference: f[6], status: f[11], tax_minor: f[16], tax_code: f[17] ?? '' };
  });
}

async function trialBalance(a: Args, api: CoreApiClient): Promise<{ debit: number; credit: number }> {
  const row = (await api.must('getTrialBalance', [a.businessName, a.ledger, a.asOfDate ?? ''])).row;
  return { debit: Number(row[1]), credit: Number(row[2]) };
}

async function profitAndLoss(a: Args, api: CoreApiClient): Promise<{ income: number; expense: number; net: number }> {
  // The statement comes as one field: its lines and trees, then the
  // totals (income, expenses, gross profit, net).
  const f = splitCsvLine((await api.must('getProfitAndLoss', [a.businessName, a.ledger, a.fromDate ?? '', a.toDate ?? ''])).row[0]).map(unescapeAscii);
  return { income: Number(f[7]), expense: Number(f[8]), net: Number(f[10]) };
}

/** The outer groups of a breakdown, each with the keys of its inner groups. */
async function byAxis(a: Args, api: CoreApiClient, outer: string, inner: string): Promise<{ key: string; net: number; children: string[] }[]> {
  const list = (field: string) => (field ? splitCsvLine(field).map(unescapeAscii) : []);
  const nodes = list((await api.must('getProfitAndLossByAxis', [a.businessName, a.ledger, outer, inner, a.fromDate ?? '', a.toDate ?? ''])).row[0]).map(list);
  return nodes.map(([key, pl, children]) => ({ key, net: Number(list(pl)[10]), children: list(children).map((c) => list(c)[0]) }));
}

async function exists(api: CoreApiClient, kind: string, name: string, business = '', ledger = ''): Promise<boolean> {
  return (await api.must('exists', [kind, name, business, ledger])).row[0] === 'true';
}

async function stock(a: Args, api: CoreApiClient): Promise<Record<string, string>[]> {
  return (await api.must('getInventoryListing', [a.businessName ?? '', a.ledger ?? ''])).table;
}

async function project(a: Args, api: CoreApiClient): Promise<{ risk: string; margin: number }> {
  const row = (await api.must('getProject', [a.projectName])).row;
  return { risk: row[0], margin: Number(row[3]) };
}

const list = (text: string | undefined) => (text ?? '').split(',').map((r) => r.trim()).filter(Boolean);

/** What each check reads through the API, and what it requires of the reply. */
export const CORE_API_VERIFY: Record<string, Verify> = {
  business_exists: (a, api) => exists(api, 'Business', a.businessName),
  location_exists: (a, api) => exists(api, 'Location', a.locationName, a.businessName),
  cash_at_bank_exists: (a, api) => exists(api, 'Account', 'Cash at Bank', a.businessName),
  entity_named_exists: (a, api) => exists(api, 'Anything', a.name, a.businessName ?? ''),
  // A customer or provider made.
  customer_exists: (a, api) => exists(api, 'Anything', a.customerName, a.businessName ?? ''),
  provider_exists: (a, api) => exists(api, 'Anything', a.providerName, a.businessName ?? ''),
  transfer_landed: async (a, api) => (await stock(a, api)).some((r) => r.location === a.toLocationName && r.item === a.itemName && Number(r.quantity_on_hand) > 0),
  stock_on_hand_nonnegative: async (a, api) => (await stock(a, api)).every((r) => Number(r.quantity_on_hand) >= 0),
  purchase_order_posted: async (a, api) => {
    const reply = await api.call('getEntry', [a.reference, a.businessName, a.ledger]);
    return reply.ok && reply.row[1] === 'placed';
  },
  // The orders were placed: nothing more is proposed, and the row's
  // number of PO-AUTO orders were placed on its date.
  purchase_orders_placed: async (a, api) => {
    const proposed = (await api.must('proposePurchaseOrders', [a.businessName])).table;
    let placed = 0;
    while ((await api.call('getEntry', [`PO-AUTO-${a.orderDate}-${placed + 1}`, a.businessName, a.ledger || 'Actual'])).ok) placed++;
    return proposed.length === 0 && placed === Number(a.expected ?? 1);
  },
  sales_invoices_generated: async (a, api) => {
    const proposed = (await api.must('proposeSalesInvoices', [a.businessName, a.ledger || 'Actual'])).table;
    const written = (await invoiceList(api, a.businessName, a.ledger || 'Actual')).filter((r) => r.reference.startsWith(`INV-AUTO-${a.invoiceDate}-`) && r.status === 'posted');
    return proposed.length === 0 && written.length === Number(a.expected ?? 1);
  },
  assembled: async (a, api) => {
    const held = (await stock(a, api)).filter((r) => r.location === a.toLocation && r.item === a.assembly).reduce((s, r) => s + Number(r.quantity_on_hand), 0);
    const t = await trialBalance(a, api);
    return held === Number(a.quantity) && t.debit === t.credit;
  },
  // The customer owes nothing, and a foreign currency carries the sale
  // and the receipt, balancing on its own.
  customer_settled_in_currency: async (a, api) => {
    const owed = Number((await api.must('getAccountBalance', [a.businessName, 'Actual', a.customerName, ''])).row[0]);
    const totals = (await api.must('getTrialBalanceByCurrency', [a.businessName, 'Actual', ''])).table;
    return owed === 0 && totals.slice(1).some((r) => Number(r.total_debit_minor) > 0) && totals.every((r) => r.balanced === 'true');
  },
  currencies_balance_with_sales_in: async (a, api) => {
    const totals = (await api.must('getTrialBalanceByCurrency', [a.businessName, 'Actual', ''])).table;
    const own = totals.find((r) => r.currency === a.paidIn);
    return !!own && Number(own.total_debit_minor) > 0 && totals.every((r) => r.balanced === 'true');
  },
  catalog_entry_saved: async (a, api) => {
    const e = (await api.must('listCatalog', [a.businessName, a.hierarchy ?? ''])).table.find((r) => r.name === a.name);
    if (!e) return false;
    const want: [string | undefined, string][] = [[a.group, e.group], [a.unit, e.unit], [a.barcode, e.barcode], [a.price, e.price_minor]];
    if (!want.every(([w, got]) => !w || got === w)) return false;
    return !a.barcode || (await api.must('findByBarcode', [a.businessName, a.barcode])).row[0] === a.name;
  },
  // The row's job carries its cost (open), or is closed with its cost
  // expensed and nothing left in its account.
  job_costed: async (a, api) => {
    const j = (await api.must('listJobs', [a.businessName])).table.find((r) => r.name === a.job);
    if (!j) return false;
    const balance = async (account: string) => Number((await api.must('getAccountBalance', [a.businessName, 'Actual', account, ''])).row[0]);
    const held = await balance(`Work in Progress \u2014 ${a.job}`);
    const cost = Number(j.cost_minor);
    if (j.status === 'closed') return held === 0 && cost > 0 && (await balance('Job Costs')) === cost;
    return cost > 0 && held === cost;
  },
  dispatch_shipped: async (a, api) => {
    const s = (await api.must('listShipments', [a.businessName, 'Actual'])).table.find((r) => r.dispatch === a.dispatch);
    if (!s) return false;
    if (a.carrier === undefined) return s.status === 'delivered';
    const freight = Number((await api.must('getAccountBalance', [a.businessName, 'Actual', 'Freight Out', ''])).row[0]);
    return s.carrier === a.carrier && s.status === 'shipped' && freight === Number(a.freightMinor || 0);
  },
  invoice_tax_to_its_rate: async (a, api) => {
    const inv = (await invoiceList(api, a.businessName, 'Actual')).find((r) => r.reference === a.reference);
    if (!inv || !inv.tax_code || inv.status !== 'posted') return false;
    const owed = Number((await api.must('getAccountBalance', [a.businessName, 'Actual', `${inv.tax_code} Payable`, ''])).row[0]);
    return Number(inv.tax_minor) > 0 && owed === -Number(inv.tax_minor);
  },
  currency_listed: async (a, api) => (await api.must('listBusinessCurrencies', [a.businessName])).table.some((r) => r.currency === a.currency.trim().toUpperCase() && r.home === 'false'),
  bank_accounts_in_currency: async (a, api) => {
    const r = (await api.must('listBusinessCurrencies', [a.businessName])).table.find((x) => x.currency === a.currency);
    return (r?.bank_accounts ?? '').split('|').filter((b) => b.startsWith('Cash at Bank \u2014')).length === Number(a.expected);
  },
  // The row's reference was posted.
  entry_posted: async (a, api) => (await api.call('getEntry', [a.reference, a.businessName, a.ledger || 'Actual'])).ok,
  item_source_registered: async (a, api) => (await api.call('getItemSource', [a.businessName, a.itemName, a.providerName])).ok,
  bom_components_recorded: async (a, api) => {
    const reply = await api.call('getRecipeLines', [a.assemblyItem, a.businessName ?? '', a.ledger ?? '']);
    return reply.ok && reply.table.length === Number(a.expectedCount);
  },
  prototype_line_updated: async (a, api) => {
    const lines = (await api.must('getRecipeLines', [a.prototypeName, '', ''])).table;
    return lines.some((l) => l.component === a.component && Number(l.price_minor) === Number(a.expectedPriceMinor));
  },
  schedule_risk_absent: async (a, api) => (await project(a, api)).risk === '',
  schedule_risk_flagged: async (a, api) => (await project(a, api)).risk !== '',
  project_margin_sign: async (a, api) => {
    const margin = (await project(a, api)).margin;
    return a.expectedSign === 'positive' ? margin > 0 : margin < 0;
  },
  reconciliation_closed: async (a, api) => {
    const [, items, unpresented, , , , difference] = (await api.must('getReconciliation', [a.businessName, a.ledger, a.account, a.statementDate, a.statementBalance])).row.map(Number);
    return difference === 0 && items === 0 && unpresented === Number(a.unpresented ?? 0);
  },
  trial_balance_balanced: async (a, api) => {
    const t = await trialBalance(a, api);
    return t.debit === t.credit && t.debit > 0;
  },
  balance_sheet_balanced: async (a, api) => {
    const row = (await api.must('getBalanceSheet', [a.businessName, a.ledger, a.asOfDate ?? ''])).row;
    return row[9] === 'true' && Number(row[6]) > 0;
  },
  // The border tutorial: each currency on its own (docs/pm-testing-e2e.md).
  trial_balance_balanced_each_currency: async (a, api) => {
    const rows = (await api.must('getTrialBalanceByCurrency', [a.businessName, a.ledger, a.asOfDate ?? ''])).table;
    return rows.length > 1 && rows.every((r) => r.balanced === 'true');
  },
  balance_sheet_balanced_in_currency: async (a, api) => {
    const row = (await api.must('getBalanceSheet', [a.businessName, a.ledger, a.asOfDate ?? '', a.currency ?? ''])).row;
    return row[9] === 'true' && Number(row[6]) > 0;
  },
  fx_gain_realized: async (a, api) => Number((await api.must('getAccountBalance', [a.businessName, a.ledger, 'FX Gain/Loss', ''])).row[0]) < 0,
  foreign_net_assets_translated: async (a, api) => {
    const sheet = (await api.must('getBalanceSheet', [a.businessName, a.ledger, a.asOfDate ?? '', ''])).row;
    const foreign = (await api.must('getReportCurrencies', [a.businessName, a.ledger])).table.slice(1).map((r) => r.currency);
    const held = await Promise.all(foreign.map(async (c) => Number((await api.must('getAccountBalance', [a.businessName, a.ledger, `Foreign Net Assets (${c})`, a.asOfDate ?? ''])).row[0])));
    return sheet[9] === 'true' && held.length > 0 && held.every((h) => h > 0);
  },
  record_trial_balance_total: async (a, api) => {
    recordedTrialBalanceTotals.set(tbKey(a), (await trialBalance(a, api)).debit);
    return true;
  },
  trial_balance_total_matches_recorded: async (a, api) => recordedTrialBalanceTotals.get(tbKey(a)) === (await trialBalance(a, api)).debit,
  profit_and_loss_positive: async (a, api) => (await profitAndLoss(a, api)).net > 0,
  // The income and expenses over a period, each as a total.
  profit_and_loss_totals: async (a, api) => {
    const p = await profitAndLoss(a, api);
    return String(p.income) === a.incomeMinor && String(p.expense) === a.expenseMinor;
  },
  profit_and_loss_zero: async (a, api) => {
    const p = await profitAndLoss(a, api);
    return p.net === 0 && p.income === 0;
  },
  record_profit_and_loss_net_income: async (a, api) => {
    recordedNetIncome.set(plKey(a), (await profitAndLoss(a, api)).net);
    return true;
  },
  profit_and_loss_net_income_matches_recorded: async (a, api) => recordedNetIncome.get(plKey(a)) === (await profitAndLoss(a, api)).net,
  profit_and_loss_by_item_single_row: async (a, api) => {
    const nodes = await byAxis(a, api, 'Item', 'Consolidated');
    const item = nodes.find((n) => n.key === a.itemName);
    const summed = nodes.reduce((sum, n) => sum + n.net, 0);
    return !!item && item.net > 0 && summed === (await profitAndLoss(a, api)).net;
  },
  profit_and_loss_group_has_item: async (a, api) => {
    // The value valueName of the inner hierarchy holds the item itemName.
    const group = (await byAxis(a, api, a.innerAxis, 'Item')).find((n) => n.key === a.valueName);
    return !!group && group.children.includes(a.itemName);
  },
  profit_and_loss_group_is_whole: async (a, api) => {
    const nodes = await byAxis(a, api, a.outerAxis, a.innerAxis);
    const total = (await profitAndLoss(a, api)).net;
    const group = nodes.find((n) => n.key === a.valueName);
    return !!group && group.net === total && nodes.reduce((sum, n) => sum + n.net, 0) === total;
  },
  user_has_exact_roles: async (a, api) => {
    const expected = list(a.roles).sort();
    const actual = (await api.must('getUserRoles', [a.username])).table.map((r) => r.role).sort();
    return expected.length === actual.length && expected.every((r, n) => r === actual[n]);
  },
  translation_matches: async (a, api) => (await api.must('getTranslation', [a.concept, a.language])).row[0] === a.translationText,
  location_in_hierarchy_group: async (a, api) => (await api.must('getGroup', [a.businessName, a.locationName, a.hierarchyName])).row[0] === a.valueName,
  in_hierarchy_value: async (a, api) => (await api.must('getGroup', [a.businessName, a.entityName, a.hierarchyName])).row[0] === a.valueName,
  // The locations the business's rules for a use allow, from a location
  // (or, with none, to sell): exactly those listed.
  allowed_locations_are: async (a, api) => {
    const allowed = (await api.must('allowedLocations', [a.businessName ?? '', a.use, a.fromLocation ?? ''])).table.map((r) => r.name);
    return allowed.join(', ') === list(a.expected).join(', ');
  },
  // The values of the business's hierarchies a location is in, in order.
  location_groups_are: async (a, api) =>
    (await api.must('listLocations', [a.businessName ?? ''])).table.find((r) => r.name === a.locationName)?.classes === list(a.groups).join(', '),
  // The group the stock listing, by a hierarchy, puts a location in.
  stock_listing_group_is: async (a, api) =>
    (await api.must('getInventoryListingByLocation', [a.businessName ?? '', a.hierarchyName])).table.find((r) => r.location === a.locationName)?.group === a.valueName,
  // What a value of a hierarchy groups (locations, items, contacts, and
  // addresses named Holder: Type), in any order.
  hierarchy_members_are: async (a, api) => {
    const members = (await api.must('getHierarchyTree', [a.businessName ?? '', a.hierarchyName])).table.filter((r) => r.kind !== 'value' && r.parent === a.valueName).map((r) => r.name).sort();
    return members.join('|') === a.expected.split('|').map((x) => x.trim()).filter(Boolean).sort().join('|');
  },
  hierarchy_prototype_exists: async (a, api) => (await api.must('listHierarchyPrototypes', [a.businessName])).table.some((r) => r.prototype === a.prototypeName),
  // What an invoice (either side) has outstanding.
  invoice_outstanding: async (a, api) => {
    const row = (await api.must('listInvoices', [a.businessName, a.ledger, '', 'all', '500', '0'])).row;
    const list = (field: string) => (field === '' ? [] : splitCsvLine(field).map(unescapeAscii));
    const found = list(row[1]).map(list).find((f) => f[6] === a.reference);
    return !!found && (await api.must('getInvoiceOutstanding', [found[0]])).row[0] === a.outstandingMinor;
  },
  // How much of a counterparty's currency the business holds.
  currency_held: async (a, api) => (await api.must('currencyShortfall', [a.businessName, a.ledger, a.counterparty, '0'])).row[1] === a.heldMinor,
  // What a lot still holds (any lot expiring within ten years of the date).
  lot_held_is: async (a, api) =>
    (await api.must('getExpiringStock', [a.asOfDate, '3650'])).table.some((r) => r.item === a.itemName && r.lot_number === a.lotNumber && r.quantity_on_hand === a.quantity),
  // What an item costs a customer for a quantity today (price-for).
  price_is: async (a, api) => (await api.must('getPrice', [a.businessName, a.itemName, a.customerName, a.quantity, ''])).row[0] === a.priceMinor,
  // An account's balance, by name.
  account_balance_is: async (a, api) => (await api.must('getAccountBalance', [a.businessName, a.ledger, a.account, ''])).row[0] === a.balanceMinor,
  // What is left of a credit note.
  credit_note_open: async (a, api) =>
    (await api.must('listCreditNotes', [a.businessName, a.ledger, a.invoiceType])).table.some((r) => r.reference === a.reference && r.open_minor === a.openMinor),
  // What a customer's statement says is owed today.
  statement_owed: async (a, api) => (await api.must('getCustomerStatement', [a.businessName, a.ledger, a.customer, ''])).row[3] === a.owedMinor,
};

/** The API function a session screen maps to. */
const SESSION_CALLS: Record<string, string> = { Login: 'login', 'Select Business': 'selectBusiness', 'Switch Session': 'switchSession' };

/** Runs one step through the frontend API: the screen's function is called
 * with the step's values in order, then the step's check, if it has one,
 * is made from what the API returns. */
export async function runStepViaFrontendApi(step: Step, screens: Map<string, Screen>, api: CoreApiClient): Promise<{ ok: boolean; error?: string }> {
  try {
    const screen = screens.get(step.screen_name);
    const args: Args = {};
    for (const field of screen?.fields ?? []) args[field.field_name] = step.values[field.position - 1] ?? '';

    // A recording's "Call" row: the call it names, its values and lines.
    const recorded = step.screen_name === 'Call';
    const name = recorded ? step.values[0] : screen?.screen_kind === 'session' ? SESSION_CALLS[step.screen_name] : screen?.api_function;
    if (name) {
      const reply = await api.call(name, recorded ? step.values.slice(1) : step.values, step.lines ?? []);
      if (!reply.ok) return { ok: false, error: reply.error };
      if (name === 'login') api.token = reply.row[0];
    }
    if (step.verify) {
      const verify = CORE_API_VERIFY[step.verify];
      if (!verify) return { ok: false, error: `No check named "${step.verify}" for the frontend API.` };
      if (!(await verify(args, api))) return { ok: false, error: `Verify "${step.verify}" returned false.` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
