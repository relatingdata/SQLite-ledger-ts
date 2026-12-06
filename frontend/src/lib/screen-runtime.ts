// What generated screens do, by name. A screen's configuration
// (application/application.entities) names its choice sources, its totals
// rule and its action; this module is the hand-written behaviour behind
// those names. Everything else about a generated screen (its fields,
// layout, labels, styling) is configuration.
//
// An action takes the context (business, ledger, the screen's fixed
// contact), the field values and the filled lines, makes the backend
// calls, and returns the message to show. A validation failure throws
// Invalid, whose message is shown as is.

import { auth, hasRole, session, translations } from '$lib/state.svelte';
import { formatAmount, formatDate, todayIsoDate } from '$lib/format';
import {
  getEntityTree,
  listItems,
  listLocations,
  postOnAccountInvoice,
  completeCashPurchase,
  completePosSale,
  listPendingCustomers,
  verifyCustomer,
  getPosTerminals,
  getTerminalDrawers,
  createPosTerminal,
  lookupItemByUpc,
  transferItems,
  getItemLocation,
  listItemSources,
  setHierarchyTag,
  getHierarchyAssignments,
  setItem,
  getItem,
  addOrUpdateItemSource,
  deleteItemSource,
  getBomComponents,
  setBomComponent,
  deleteBomComponent,
  receiveIntoStorageStock,
  resolveReceiveAccounts,
  stagePurchaseOrder,
  postPurchaseOrder,
  stageSalesOrder,
  stageOrderReceipt,
  postOrderReceipt,
  getOrderStatus,
  getTrialBalance,
  getBelowReorderStock,
  listAssemblyItems,
  previewAssembly,
  assembleFromBom,
  getStockOutRiskReport,
  listJournalEntries,
  getLedgers,
  getStockMovementReport,
  changeOwnPassword,
  getPeriodStatus,
  closePeriod,
  reopenPeriod,
  ApiError,
  setOwnPageSize,
  setOwnNumberFormat,
  setOwnDateFormat,
  getInventoryListingByLocation,
  setItemLocationLevels,
  type OrderReceiptRow,
  type StockTransferRow,
  type StockSaleRow,
  getTrialBalanceComparison,
  getProfitAndLossComparison,
  getAgedInvoices,
  getAgedSummary,
  getReminderCandidates,
  getCustomerStatement,
  getSalesReport,
  getHierarchy,
  saveLocation,
  createLocation,
  deleteLocation,
  getLocationTypes,
  createLocationType,
  getLocationCurrencies,
  nominateLocationCurrency,
  convertStorageSpace,
  resolveOpenContainerAccounts,
  hierarchiesOf,
  getCashFlowForecast,
  getBusinessConfigurationReport,
  createBusiness,
  getBusinessTypes,
  saveBusinessTypeAnswers,
  nominateBankAccount,
  buildBankCurrencyStructure,
  getCoaPrototypeAccounts,
  sendReminder,
  resetReminder,
  getStorageSpaceReport,
  getBalanceSheet,
  getReportCurrencies,
  type CategoryTreeNode,
  type ProfitAndLoss,
  type ProfitAndLossComparisonLine,
  type ReconciliationPreview,
  postSalesOrder,
  createQuotation,
  createRfq,
  listQuotations,
  acceptQuotation,
  rejectQuotation,
  markQuotationSent,
  asAccountName,
  asBusinessName,
  asLedgerName,
  asLocationName,
  asProviderName,
  asCustomerName,
  asItemName,
  type EntityNode,
  previewCloseBooks,
  setCurrencyExchangeRate,
  listBusinessCurrencies,
  addBusinessCurrency,
  addBankAccount,
  setContactCurrency,
  buyCurrency,
  sellCurrency,
  previewTranslation,
  getReconcilableAccounts,
  listRecurringJournals,
  listStagedEntries,
  listStagedPayments,
  listDraftInvoices,
  listTaxRates,
  listShipments,
  listJobs,
  listCatalog,
  findByBarcode,
  saveCatalogItem,
  getJobCards,
  createJob,
  issueToJob,
  bookTimeToJob,
  closeJob,
  listUnshippedDispatches,
  recordShipment,
  markDelivered,
  setTaxRate,
  removeTaxRate,
  proposeSalesInvoices,
  generateSalesInvoices,
  discardDraftInvoice,
  proposePurchaseOrders,
  generatePurchaseOrders,
  discardStagedEntry,
  importStatement,
  previewReconciliation,
  postBankItems,
  closeReconciliation,
  translateToReportingCurrency,
  resolveRolloverLines,
  stageLine,
  postJournalEntry,
  createRecurringJournal,
  createLedger,
  getReportingPeriods,
  type CloseBooksPreview,
  type ResolvedRollover,
  getConceptsWithAlternates,
  setVocabularyPreference,
  deleteVocabularyPreference,
  getBankAccounts,
  getCashPosition,
  registerBankAccount,
  unregisterBankAccount,
  createHierarchy,
  createHierarchyValue,
  deleteHierarchy,
  deleteHierarchyValue,
  getProductShapes,
  defineProductShape,
  listHierarchyPrototypes,
  saveHierarchyPrototype,
  createHierarchyFromPrototype,
  type HierarchyKind,
  getVocabularyWords,
  getLanguages,
  getLanguageDirection,
  setLanguageDirection,
  setTranslation,
  createEntity,
  revokeEntity,
  supersedeEntity,
  createProvider,
  createCustomer,
  getHierarchyLinksPointingAt,
  deleteVocabularyWord,
  type VocabularyWord,
  getUsers,
  getRoles,
  createUserAccount,
  setUserRolesApi,
  setUserActiveApi,
  changeUserPassword,
  getBusinesses,
  getUserRoleMatrix,
  setUserRoleInBusiness,
  unsetUserRoleInBusiness,
  clockInToProject,
  clockOutOfProject,
  getOpenProjectClock,
  asEmployeeName,
  getContact,
  payEmployeeWages,
  getOrganizationChart,
  getHierarchyTree,
  setEntityRelationship,
  createEmployeeContact,
  getLocationByName,
  getLocationOpenHours,
  setLocationOpenHours,
  getHierarchyTag,
  deleteHierarchyTag,
  getEmployeeSchedule,
  setEmployeeSchedule,
  writeOffItems,
  receiveLot,
  getExpiringStock,
  createStockTake,
  getStockTake,
  recordStockTakeCount,
  completeStockTake,
  apiLogin,
  getLocalizedText,
  getDefaultLanguage,
  setDefaultLanguage,
  getActiveLedger,
  getProfitCenters,
  setSessionBusiness,
  registerCustomer,
  getRestockPickingList,
  confirmRestockPickedLine,
  dispatchRestockRun,
  type RestockLineInput,
  stageOrderDispatch,
  postOrderDispatch,
  exportInvoicePdf,
  getJournalEntry,
  reverseJournalEntry,
  setContact,
  getCreditStatus,
  getCounterpartyHistory,
  listInvoices,
  createInvoice,
  getInvoiceById,
  postInvoiceById,
  getInvoiceOutstanding,
  getMenuTree,
  createDepartment,
  listDepartments,
  deleteDepartment,
  getOrgChartStructure,
  setEmployeeDepartment,
  deleteEmployeeDepartment,
  setEmployeeManager,
  deleteEmployeeManager,
  stageAPPayment,
  postAPPayment,
  stageARReceipt,
  postARReceipt,
  allocatePaymentToInvoice,
  exportInvoiceAsEInvoice,
  importEInvoice,
  renameEntity,
} from '$lib/api';
import { getCube, getAxes, getProfitAndLossByAxis, type ProfitAndLossByAxisNode } from '$lib/matrix-api';
import { parseMinorUnits, parseQuantity } from '$lib/money';
import type { OrgChartBox } from '$lib/org-chart-layout';
import { activeRows, addRow, autoBalanceTrailingRow, autoExpandIfTrailingRowFilled, canSave, creditTotalMinor, debitTotalMinor, differenceMinor, emptyRow, removeRowAt, type Row as JournalRow } from '$lib/journalGrid';
import { toTreePaths } from '$lib/treeAdapter';
import { openContainerLines, freshReference } from '$lib/canned-journal';
import { receiveIntoStorageLines } from '$lib/canned-journal';

/** A group tree's member (an item in a group) or a group (a value of a
 * hierarchy), with the members and groups within it. */
export interface GroupMember { name: string; label: string; note?: string; members?: GroupMember[] }
export interface GroupNode { name: string; label: string; members: GroupMember[]; children: GroupNode[] }
/** A group tree: its groups, the members in none (loose, under its
 * looseTitle), any sub-members in no member (top, under its topTitle),
 * and its legend. */
export interface GroupTree { groups: GroupNode[]; loose: GroupMember[]; looseTitle?: string; top?: GroupMember[]; topTitle?: string; legend?: string }
/** The business's own Items root's id. *//** A weekly grid's lines, as JSON, from open hours or a schedule. */
const weeklyJson = (lines: { day: string; from: string; to: string }[]) => JSON.stringify(lines.map((l) => ({ day: l.day, from_time: l.from, to_time: l.to })));
const weeklyLines = (json: string | undefined) => {
  try {
    return (JSON.parse(json || '[]') as { day: string; from_time: string; to_time: string }[]);
  } catch {
    return [];
  }
};
/** The business's own Locations root's id. */
const locationsRootId = async (business: string) => {
  const tree = await getEntityTree();
  const biz = tree.find((e) => e.name === business);
  return tree.find((e) => e.name === 'Locations' && e.parent_id === biz?.id)?.id;
};

const itemsRootId = async (business: string) => {
  const tree = await getEntityTree(business);
  const biz = tree.find((e) => e.name === business);
  return tree.find((e) => e.name === 'Items' && e.parent_id === biz?.id)?.id;
};

/** A location's refrigerated section: a location of its own. */
const COLD_SUFFIX = ' \u2014 Refrigerated';
const ownLocations = async (business: string) => (await listLocations(asBusinessName(business)));

export interface Context {
  business: string;
  ledger: string;
  /** The screen's fixed contact (its Party), if it has one. */
  party: string;
  /** The screen's ledger side (its Side: AR or AP), if it has one. */
  side?: string;
}
/** A record a screen lists: its fields as shown. */
export type Row = Record<string, string>;
export type Values = Record<string, string>;
export interface Line {
  itemName: string;
  quantity: number;
  unitPriceMinor: number;
  taxMinor?: number;
}
export interface Choice {
  value: string;
  label: string;
  /** Shown under this heading (an optgroup on the web). */
  group?: string;
  /** For report axes: the side the axis is on (item or location). */
  side?: string;
  /** For locations: the city, which filters can use. */
  city?: string;
}
/** What a reaction changes: field values, a field's narrowed choices
 * (undefined restores the full list), and the screen's information line. */
export interface Patch {
  values?: Values;
  choices?: Record<string, Choice[] | undefined>;
  info?: string;
  /** The screen's text direction, for its language. */
  dir?: 'ltr' | 'rtl';
}
export interface Totals {
  subtotalMinor: number;
  taxMinor: number;
  totalMinor: number;
}

export class Invalid extends Error {}

const t = (word: string) => translations.current[word] ?? word;

// --- choice sources -----------------------------------------------------------

const named = (es: { name: string }[]): Choice[] => es.map((e) => ({ value: e.name, label: e.name }));
const under = (es: EntityNode[], parentName: string) => es.filter((e) => es.find((p) => p.id === e.parent_id)?.name === parentName);

const STOCK_BY_LOCATION = '\u0000location';
const STOCK_BY_PROVIDER = '\u0000provider';

/** Report axes as choices: Consolidated, then each axis that can group a
 * report (Item, Location and the business's hierarchies) under its own
 * heading, the whole axis first and then each of its values
 * ("Division::South Australia"). */
async function axisChoices(business: string, ledger: string): Promise<Choice[]> {
  let values: Record<string, string[]> = { Item: [], Location: [] };
  let groups: Record<string, string> = {};
  try {
    ({ values, groups } = await getAxes(business, ledger));
  } catch {
    // the whole axes still work without their values
  }
  const sideOf = (axis: string) => (axis === 'Item' ? 'item' : axis === 'Location' ? 'location' : groups[axis]);
  const axes = ['Item', ...Object.keys(values).filter((k) => !['Item', 'Location'].includes(k) && groups[k] === 'item'), 'Location', ...Object.keys(values).filter((k) => !['Item', 'Location'].includes(k) && groups[k] === 'location')];
  return [
    { value: 'Consolidated', label: 'Consolidated' },
    ...axes.flatMap((axis) => [
      { value: axis, label: axis, group: axis, side: sideOf(axis) },
      ...(values[axis] ?? []).map((v) => ({ value: `${axis}::${v}`, label: v, group: axis, side: sideOf(axis) })),
    ]),
  ];
}
const axisOf = (selection: string) => selection.split('::')[0];
/** Choices in their groups, in order: consecutive choices of one group
 * together; a choice with no group stands alone. */
export function groupsOf(choices: Choice[]): { label?: string; choices: Choice[] }[] {
  const out: { label?: string; choices: Choice[] }[] = [];
  for (const c of choices) {
    const last = out[out.length - 1];
    if (last && c.group && last.label === c.group) last.choices.push(c);
    else out.push({ label: c.group, choices: [c] });
  }
  return out;
}
/** The axes another axis can be nested with: those on the other side. */
const againstAxis = (choices: Choice[], other: string): Choice[] => {
  const side = choices.find((c) => c.value === axisOf(other))?.side;
  return choices.filter((c) => c.value === 'Consolidated' || !side || c.side !== side);
};

export const sources: Record<string, (business: string, ledger: string) => Promise<Choice[]>> = {
  /** The business's location hierarchies, by name. */
  locationHierarchies: async (business) => hierarchiesOf(await getHierarchy(business), 'Locations').map((h) => ({ value: h.hierarchy, label: h.hierarchy })),
  /** The prototypes a location hierarchy can start from. */
  locationPrototypes: async () => (await listHierarchyPrototypes()).filter((p) => p.of === 'Locations').map((p) => ({ value: p.prototype, label: `${t('From')} ${p.prototype}` })),
  /** The session business's locations where an employee (the employee
   * given as the business argument) has no schedule yet, nor files under. */
  employeeNewLocations: async (employee) => {
    if (!employee) return [];
    const business = session.current?.businessName ?? '';
    const chart = await getOrganizationChart(business);
    const all = chart.groups.flatMap((g) => g.locations.map((l) => l.location));
    const own = chart.groups.flatMap((g) => g.locations.filter((l) => l.employees.includes(employee)).map((l) => l.location));
    const scheduled = (await getEmployeeSchedule(asEmployeeName(employee))).map((x) => x.location);
    return [...new Set(all)].filter((l) => !own.includes(l) && !scheduled.includes(l)).map((l) => ({ value: l, label: l }));
  },
  /** Every location type (getLocationTypes). */
  locationTypes: async () => (await getLocationTypes()).map((x) => ({ value: x, label: x })),
  /** The item prototypes a new item hierarchy can start from. */
  itemPrototypes: async () => (await listHierarchyPrototypes()).filter((p) => p.of === 'Items').map((p) => ({ value: p.prototype, label: `${t('From')} ${p.prototype}` })),
  /** Where an org chart's box (as moveBox gives it: kind, name and the
   * location hierarchy shown) can move: a location within a value or
   * none, a value within another value it does not hold or at the top,
   * an employee into a department or none. */
  orgMoveTargets: async (box) => {
    const [kind, name, hierarchy] = box.split('\u0000');
    const business = session.current?.businessName ?? '';
    if (kind === 'employee') return [{ value: '', label: t('Unassigned (no department)') }, ...(await listDepartments(business)).map((d) => ({ value: d.name, label: t(d.name) }))];
    if (!hierarchy) return [];
    const tree = await getHierarchyTree(business, hierarchy);
    const values = tree.filter((n) => n.kind === 'value').map((n) => n.name);
    if (kind === 'location') return [{ value: '', label: t('Unassigned') }, ...values.map((x) => ({ value: x, label: t(x) }))];
    if (kind !== 'division') return [];
    const parentOf = Object.fromEntries(tree.filter((n) => n.kind === 'value').map((n) => [n.name, n.parent]));
    const held = (x: string | null): boolean => x === name || (x != null && held(parentOf[x] ?? null));
    return [{ value: '', label: t('(top level)') }, ...values.filter((x) => !held(x)).map((x) => ({ value: x, label: t(x) }))];
  },
  /** Whom an employee (the employee given) can report to: no one, or any
   * other of the business's employees. */
  orgManagers: async (employee) => {
    if (!employee) return [];
    const chart = await getOrgChartStructure(session.current?.businessName ?? '');
    const names = [...chart.departments.flatMap((d) => d.employees.map((e) => e.name)), ...chart.unassignedEmployees.map((e) => e.name)];
    return [{ value: '', label: t('No manager') }, ...names.filter((n) => n !== employee).sort((a, b) => a.localeCompare(b)).map((n) => ({ value: n, label: t(n) }))];
  },
  /** The business's locations but their refrigerated sections, each
   * with its city and type. */
  locationEntries: async (business) =>
    (await ownLocations(business)).filter((l) => !l.name.endsWith(COLD_SUFFIX)).map((l) => ({ value: l.name, label: l.name, note: `${l.city} \u00b7 ${l.location_type}` })),
  /** Every IANA time zone the browser knows. */
  timezones: async () => Intl.supportedValuesOf('timeZone').map((z) => ({ value: z, label: z })),
  /** The business's hierarchies (getHierarchy), by name. */
  hierarchies: async (business) => (await getHierarchy(business)).map((h) => ({ value: h.hierarchy, label: h.hierarchy })),
  /** The values of one of the session business's hierarchies (the
   * hierarchy given as the business argument). */
  hierarchyValues: async (hierarchy) =>
    !hierarchy ? [] : ((await getHierarchy(session.current?.businessName ?? '')).find((h) => h.hierarchy === hierarchy)?.values ?? []).map((x) => ({ value: x, label: x })),
  /** The business's retail stores (not a refrigerated one), with their city. */
  retailStores: async (business) =>
    (await listLocations(asBusinessName(business)))
      .filter((l) => l.location_type === 'Retail' && !l.name.includes('Refrigerated'))
      .map((l) => ({ value: l.name, label: `${t(l.name)} (${l.city})` })),
  /** A store's POS terminals (the store given as the business argument),
   * each with its currency. */
  posTerminals: async (location) =>
    location
      ? (await getPosTerminals(location)).map((x) => ({ value: x.name, label: `${x.name}${x.drawers.length > 1 ? ` (${x.drawers.join(' / ')})` : x.currency ? ` (${x.currency})` : ''}` }))
      : [],
  /** A terminal's cash drawers (the terminal given as the business
   * argument), one per currency; none for a terminal with one drawer. */
  terminalDrawers: async (terminal) => (terminal ? (await getTerminalDrawers(terminal)).map((c) => ({ value: c, label: c })) : []),
  /** Every entity a parent or relation can be: all but the Vocabulary's
   * childless children (and Vocabulary itself). */
  parentableEntities: async () => {
    const es = await getEntityTree();
    const vocab = es.find((e) => e.name === 'Vocabulary');
    const parents = new Set(es.map((e) => e.parent_id));
    return es.filter((e) => !vocab || (e.id !== vocab.id && !(e.parent_id === vocab.id && !parents.has(e.id)))).map((e) => ({ value: e.name, label: t(e.name) }));
  },
  /** The business types a new business can be (getBusinessTypes). */
  businessTypes: async () => (await getBusinessTypes()).map((b) => ({ value: b.name, label: b.name })),
  /** The accounts a General Journal line can post to: postable accounts
   * with no children, of the business's own Chart of Accounts prototype,
   * and accounts with no prototype at all; a rollover's ledger node is
   * not a child, and is not offered. Each names its number and, when it
   * has one, its currency. */
  journalAccounts: async (business) => {
    const accounts = await getEntityTree();
    const nameOf = (id: number | null) => (id == null ? null : accounts.find((a) => a.id === id)?.name ?? null);
    const own = nameOf(accounts.find((a) => a.name === business)?.relation_id ?? null);
    const prototypes = new Set(['English CoA', 'German CoA', 'French CoA', 'Italian CoA', 'Swiss CoA']);
    const ledgerIds = new Set(accounts.filter((a) => accounts.find((p) => p.id === a.parent_id)?.name === 'Ledgers').map((a) => a.id));
    const isLedgerNode = (a: (typeof accounts)[number]) => a.relation_id != null && ledgerIds.has(a.relation_id);
    return accounts
      .filter((a) => {
        if (isLedgerNode(a)) return false;
        if (!a.is_postable_account || accounts.some((ch) => ch.parent_id === a.id && !isLedgerNode(ch))) return false;
        const prototype = nameOf(a.relation_id);
        return prototype == null || !prototypes.has(prototype) || prototype === own;
      })
      .map((a) => ({
        value: t(a.name),
        label: `${a.accountnumber ? `${a.accountnumber} \u2014 ${t(a.name)}` : a.name}${a.currency ? ` (${a.currency})` : ''}`,
      }));
  },
  /** Report axes (axisChoices). */
  axes: axisChoices,
  /** How a user's amounts can be written. */
  numberFormats: async () => ['1,000.00', '1 000.00', '1.000,00', '1000,00', "1'000.00", '1000.00'].map((f) => ({ value: f, label: f })),
  /** How a user's dates can be written. */
  dateFormats: async () => ['dd/mm/yyyy', 'mm/dd/yyyy', 'dd.mm.yyyy', 'dd-mm-yyyy', 'yyyy-mm-dd'].map((f) => ({ value: f, label: f })),
  /** What stock movements group by: the business's location hierarchies,
   * Location, Provider, then its item hierarchies. */
  stockGroupings: async (business) => {
    let hierarchies: { hierarchy: string; of?: string | null }[] = [];
    try {
      hierarchies = (await getHierarchy(business)).filter((g) => g.of);
    } catch {
      // grouping by location or provider still works
    }
    const named = (of: string) => hierarchies.filter((g) => g.of === of).map((g) => ({ value: g.hierarchy, label: g.hierarchy }));
    return [...named('Locations'), { value: STOCK_BY_LOCATION, label: 'Location' }, { value: STOCK_BY_PROVIDER, label: 'Provider' }, ...named('Items')];
  },
  /** The business's ledgers, the session's own first. */
  ledgers: async (business, ledger) =>
    (await getLedgers(asBusinessName(business)))
      .map((l) => l.name)
      .sort((a, b) => (a === ledger ? -1 : b === ledger ? 1 : 0))
      .map((name) => ({ value: name, label: name })),
  /** The business's reporting periods, from its financial-year start and
   * reporting frequency (none when it has not stored them). */
  reportingPeriods: async (business) => {
    try {
      return (await getReportingPeriods(asBusinessName(business))).map((p) => ({ value: p.label, label: `${p.label} (${t('ends')} ${p.endDate})` }));
    } catch {
      return [];
    }
  },
  /** The postable asset accounts not yet registered as bank accounts. */
  bankAccountCandidates: async (business, ledger) => {
    const [entities, registered] = await Promise.all([getEntityTree(), getBankAccounts(asBusinessName(business), asLedgerName(ledger))]);
    const byId = new Map(entities.map((e) => [e.id, e]));
    const underAsset = (e: EntityNode | undefined): boolean => !!e && (e.name === 'Asset' || underAsset(e.parent_id !== null ? byId.get(e.parent_id) : undefined));
    const taken = new Set(registered.map((a) => a.name));
    return entities.filter((e) => e.is_postable_account && underAsset(e) && !taken.has(e.name)).map((e) => ({ value: e.name, label: e.name }));
  },
  /** What a bank account can belong to: the business, or any group of its
   * locations. */
  bankScopes: async (business) => {
    let groups: string[] = [];
    try {
      groups = hierarchiesOf(await getHierarchy(asBusinessName(business)), 'Locations').flatMap((h) => h.values);
    } catch {
      // the business itself is still a scope
    }
    return [business, ...groups].map((name) => ({ value: name, label: name }));
  },
  /** The employees, by name. */
  employees: async () => {
    const entities = await getEntityTree();
    const root = entities.find((e) => e.name === 'Employees');
    return entities.filter((e) => e.parent_id === root?.id).map((e) => ({ value: e.name, label: e.name })).sort((a, b) => a.value.localeCompare(b.value));
  },
  /** The postable accounts under Expense: what a project is charged to. */
  expenseAccounts: async () => {
    const entities = await getEntityTree();
    const byId = new Map(entities.map((e) => [e.id, e]));
    const underExpense = (e: EntityNode | undefined): boolean => !!e && (e.name === 'Expense' || underExpense(e.parent_id !== null ? byId.get(e.parent_id) : undefined));
    return entities.filter((e) => e.is_postable_account && underExpense(e.parent_id !== null ? byId.get(e.parent_id) : undefined)).map((e) => ({ value: e.name, label: e.name }));
  },
  /** The accounts directly under Expense. */
  expenseHeads: async () => {
    const entities = await getEntityTree();
    const root = entities.find((e) => e.name === 'Expense');
    return entities.filter((e) => e.parent_id === root?.id).map((e) => ({ value: e.name, label: e.name }));
  },
  /** The accounts directly under Asset. */
  assetHeads: async () => {
    const entities = await getEntityTree();
    const root = entities.find((e) => e.name === 'Asset');
    return entities.filter((e) => e.parent_id === root?.id).map((e) => ({ value: e.name, label: e.name }));
  },
  /** The ledgers of a business (given as the first argument). */
  ledgersOf: async (business) => (business ? (await getLedgers(asBusinessName(business))).map((l) => ({ value: l.name, label: l.name })) : []),
  /** The profit centers of a business (given as the first argument). */
  profitCentersOf: async (business) => (business ? (await getProfitCenters(business)).map((p) => ({ value: p.name, label: p.name })) : []),
  /** The business's warehouses. */
  warehouses: async (business) =>
    (await listLocations(asBusinessName(business))).filter((l) => l.location_type === 'Warehouse').map((l) => ({ value: l.name, label: l.name })),
  /** The session business's retail outlets in the same city as a warehouse
   * (given as the first argument); none until one is. */
  outletsNear: async (warehouse) => {
    if (!warehouse) return [];
    const all = await listLocations(asBusinessName(session.current?.businessName ?? ''));
    const city = all.find((l) => l.name === warehouse)?.city;
    return all.filter((l) => l.location_type === 'Retail' && l.city === city).map((l) => ({ value: l.name, label: l.name }));
  },
  /** The currencies this ledger has amounts in, the home currency first
   * (a money report's Currency: docs/pm-reports-reference.md, "Reports by
   * currency"). */
  currencies: async (business, ledger) =>
    (await getReportCurrencies(asBusinessName(business), asLedgerName(ledger))).map((c, i) => ({ value: c, label: i === 0 ? `${c || t('Home currency')} (${t('Home currency').toLowerCase()})` : c })),
  /** The roles, by name. */
  roles: async () => (await getRoles()).map((r) => ({ value: r.name, label: r.name })),
  /** Every business, by name. */
  businesses: async () => (await getBusinesses()).map((b) => ({ value: b.name, label: b.name })),
  /** The languages, by name. */
  languages: async () => (await getLanguages()).map((l) => ({ value: l.name, label: l.name })),
  /** The saved hierarchy prototypes: what each groups and how many values. */
  hierarchyPrototypes: async () =>
    (await listHierarchyPrototypes()).map((p) => ({ value: p.prototype, label: `${t(p.prototype)} (${t(p.of === 'Items' ? 'Of items' : 'Of locations')}, ${p.values})` })),
  /** The postable accounts under Equity, Owner's Equity first. */
  /** The accounts a bank statement can be reconciled against. */
  reconcilableAccounts: async (business) => (await getReconcilableAccounts(asBusinessName(business))).map((a) => ({ value: a, label: a })),
  equityAccounts: async () => {
    const entities = await getEntityTree();
    const byId = new Map(entities.map((e) => [e.id, e]));
    const underEquity = (e: EntityNode | undefined): boolean => !!e && (e.name === 'Equity' || underEquity(e.parent_id !== null ? byId.get(e.parent_id) : undefined));
    return entities
      .filter((e) => e.is_postable_account && underEquity(e))
      .sort((a, b) => (a.name === "Owner's Equity" ? -1 : b.name === "Owner's Equity" ? 1 : 0))
      .map((e) => ({ value: e.name, label: e.name }));
  },
  /** The business's hierarchies of its items, by name. */
  itemHierarchies: async (business) => named(hierarchiesOf(await getHierarchy(business), 'Items').map((g) => ({ name: g.hierarchy }))),
  /** The business's open jobs. */
  openJobs: async (business) => (await listJobs(asBusinessName(business))).filter((j) => j.status === 'open').map((j) => ({ value: j.name, label: j.name })),
  /** The dispatches not shipped yet. */
  unshippedDispatches: async (business, ledger) => (await listUnshippedDispatches(asBusinessName(business), asLedgerName(ledger))).map((d) => ({ value: d.reference, label: `${d.reference} \u2014 ${d.customer} (${d.transdate})` })),
  /** The business's tax rates, by name. */
  taxRates: async (business) => (await listTaxRates(asBusinessName(business))).map((r) => ({ value: r.name, label: `${r.name} (${(r.rate / 100).toFixed(2)}%)` })),
  /** The business's currencies, the home currency first. */
  businessCurrencies: async (business) => (await listBusinessCurrencies(asBusinessName(business))).map((x) => ({ value: x.currency, label: x.currency })),
  /** The items that have a bill of materials. */
  assemblyItems: async () => (await listAssemblyItems()).map((x) => ({ value: x, label: x })),
  locations: async (business) => (await listLocations(asBusinessName(business))).map((l) => ({ value: l.name, label: l.name, city: l.city ?? undefined })),
  items: async (business) => named((await listItems(business)).rows),
  providers: async () => named(under(await getEntityTree(), 'Accounts Payable')),
  /** The customers: those under Customers (where createCustomer puts
   * them) and under Accounts Receivable, by name. */
  customers: async () => {
    const tree = await getEntityTree();
    return named([...new Set([...under(tree, 'Customers'), ...under(tree, 'Accounts Receivable')].map((e) => e.name))].sort().map((name) => ({ name })));
  },
  /** Every customer and provider, by name. */
  tradingContacts: async () => {
    const tree = await getEntityTree();
    const names = [...new Set([...under(tree, 'Accounts Receivable'), ...under(tree, 'Customers'), ...under(tree, 'Accounts Payable')].map((e) => e.name))].sort();
    return names.map((n) => ({ value: n, label: n }));
  },
  /** The posted invoices (sales and purchases) a credit note or debit memo
   * can reference: reference and counterparty. */
  postedInvoices: async (business, ledger) =>
    (await listInvoices(asBusinessName(business), asLedgerName(ledger), undefined, 'all', 500, 0)).rows
      .filter((i) => i.status === 'posted' && i.document_type === 'invoice')
      .map((i) => ({ value: String(i.id), label: `${i.reference} \u2014 ${i.counterparty}` })),
  /** The manufacturers, by name. */
  manufacturers: async () => named(under(await getEntityTree(), 'Manufacturers')),
  postableAccounts: async () => {
    const es = await getEntityTree();
    return es
      .filter((a) => a.is_postable_account && !es.some((c) => c.parent_id === a.id))
      .map((a) => ({ value: a.name, label: a.accountnumber ? `${a.accountnumber} — ${a.name}` : a.name }));
  },
};

// --- filters: a field's choices narrowed by the other values ---------------------

export const filters: Record<string, (choices: Choice[], values: Values) => Choice[]> = {
  /** Every ledger but the one chosen as ledger A. */
  otherThanLedgerA: (choices, v) => choices.filter((c) => c.value !== v.ledgerA),
  /** Every language but the reference language. */
  otherThanReference: (choices, v) => choices.filter((c) => c.value !== v.referenceLanguage),
  /** The axes the inner axis allows: on the other side from it. */
  againstInner: (choices, v) => againstAxis(choices, v.innerAxis ?? ''),
  /** The axes the outer axis allows: on the other side from it. */
  againstOuter: (choices, v) => againstAxis(choices, v.outerAxis ?? ''),
  /** Other locations in the same city as fromLocation. */
  sameCityAsFrom: (choices, v) => {
    const city = choices.find((c) => c.value === v.fromLocation)?.city;
    return choices.filter((c) => c.value !== v.fromLocation && c.city === city);
  },
};

// --- reactions: run when a field marked Reacts changes ---------------------------

async function onHandAtFrom(v: Values): Promise<string> {
  if (!v.item || !v.fromLocation) return '';
  try {
    const levels = await getItemLocation(asItemName(v.item), asLocationName(v.fromLocation));
    return `${t('On hand at')} ${v.fromLocation}: ${levels.quantity_on_hand}`;
  } catch {
    return '';
  }
}

/** An axis no longer allowed beside the one just chosen goes back to
 * Consolidated. */
async function keepAxesApart(c: Context, v: Values, changed: 'outerAxis' | 'innerAxis'): Promise<Patch> {
  const other = changed === 'outerAxis' ? 'innerAxis' : 'outerAxis';
  if (!v[other] || v[other] === 'Consolidated') return {};
  const choices = await axisChoices(c.business, c.ledger);
  const sideOf = (sel: string) => choices.find((ch) => ch.value === axisOf(sel))?.side;
  return sideOf(v[changed]) && sideOf(v[changed]) === sideOf(v[other]) ? { values: { [other]: 'Consolidated' } } : {};
}

export const reactions: Record<string, (c: Context, v: Values) => Promise<Patch>> = {
  /** Sales or purchases: back to the first page, nothing chosen or open. */
  invoiceTypeChosen: async () => ({ values: { invoice: '', page: '0', mode: '' } }),
  /** Another source of invoices: back to the first page. */
  invoiceSourceChosen: async () => ({ values: { page: '0' } }),
  /** Another warehouse: the outlet and any run start again. */
  warehouseChosen: async () => ({ values: { outlet: '', runReference: '' } }),
  /** Another outlet: any run starts again. */
  outletChosen: async () => ({ values: { runReference: '' } }),
  /** The display language chosen (language): the screen's words in it,
   * remembered in this browser, and its text direction. */
  displayLanguage: async (_c, v) => {
    if (!v.language) return {};
    if (typeof localStorage !== 'undefined') localStorage.setItem(DISPLAY_LANGUAGE_KEY, v.language);
    try {
      translations.set(v.language === 'English' ? {} : await getLocalizedText(v.language));
    } catch {
      translations.set({});
    }
    return { dir: await directionOf(v.language) };
  },
  /** The business chosen (business): its active ledger (else the session's,
   * else Actual, else its first) and the session's profit center there. */
  businessChosen: async (_c, v) => {
    if (!v.business) return {};
    const ledgers = await getLedgers(asBusinessName(v.business));
    const active = await getActiveLedger(v.business).then((r) => r.activeLedger, () => null);
    const current = session.current;
    const ledger =
      ledgers.find((l) => l.name === active) ??
      (current?.businessName === v.business ? ledgers.find((l) => l.name === current.ledgerName) : undefined) ??
      ledgers.find((l) => l.name === 'Actual') ??
      ledgers[0];
    const profitCenter = current?.businessName === v.business ? current.profitCenterName ?? '' : '';
    return { values: { ledger: ledger?.name ?? '', profitCenter } };
  },
  /** A reporting period chosen: the as-of date becomes its end, and a new
   * ledger not yet named is named "Actual <period>". */
  periodChosen: async (c, v) => {
    const period = (await getReportingPeriods(asBusinessName(c.business))).find((p) => p.label === v.period);
    if (!period) return {};
    return { values: { asOfDate: period.endDate, ...(!v.newLedger && !(v.newLedgerName ?? '').trim() ? { newLedgerName: `Actual ${period.label}` } : {}) } };
  },
  /** Ledger A changed: ledger B, if empty or now the same, becomes the
   * first other ledger. */
  ledgerAChanged: async (c, v) => {
    if (v.ledgerB && v.ledgerB !== v.ledgerA) return {};
    const other = (await getLedgers(asBusinessName(c.business))).find((l) => l.name !== v.ledgerA);
    return { values: { ledgerB: other?.name ?? '' } };
  },
  /** The outer axis changed: the inner one stays only on the other side. */
  outerAxisChanged: (c, v) => keepAxesApart(c, v, 'outerAxis'),
  /** The inner axis changed: the outer one stays only on the other side. */
  innerAxisChanged: (c, v) => keepAxesApart(c, v, 'innerAxis'),
  /** What is still open on the order named in the order field. */
  orderStatus: async (_c, v) => {
    if (!v.order?.trim()) return { info: '' };
    try {
      const open = await getOrderStatus(v.order);
      return { info: `${t('Still open on that order:')} ${open.quantity} ${t('units')}, ${formatAmount(open.value_minor, auth.current?.user.number_format ?? '1 000.00')}` };
    } catch {
      return { info: '' };
    }
  },
  /** The stock on hand of the item at the location it leaves from. */
  onHand: async (_c, v) => ({ info: await onHandAtFrom(v) }),
  /** A new location to leave from: the destination must be chosen again. */
  fromLocationChanged: async (_c, v) => ({ values: { toLocation: '' }, info: await onHandAtFrom(v) }),
  /** An item's known sources: the preferred provider and its price, and
   * the providers narrowed to those known for it. */
  itemSources: async (_c, v) => {
    if (!v.item) return { choices: { provider: undefined } };
    try {
      const known = await listItemSources(asItemName(v.item));
      const preferred = known.find((s) => s.is_preferred) ?? known[0];
      return {
        choices: { provider: known.length > 0 ? known.map((s) => ({ value: s.vendor_name, label: s.vendor_name })) : undefined },
        values: preferred
          ? { provider: preferred.vendor_name, ...(preferred.price_minor != null ? { price: (preferred.price_minor / 100).toFixed(2) } : {}) }
          : { provider: '' },
      };
    } catch {
      return { choices: { provider: undefined } };
    }
  },
  /** A provider chosen: follow its known price for the item. */
  providerPrice: async (_c, v) => {
    if (!v.item || !v.provider) return {};
    try {
      const match = (await listItemSources(asItemName(v.item))).find((s) => s.vendor_name === v.provider);
      return match?.price_minor != null ? { values: { price: (match.price_minor / 100).toFixed(2) } } : {};
    } catch {
      return {};
    }
  },
};

// --- totals ------------------------------------------------------------------

const subtotal = (lines: Line[]) => lines.reduce((sum, l) => sum + (l.itemName.trim() ? l.quantity * l.unitPriceMinor : 0), 0);

export const totals: Record<string, (lines: Line[], values: Values) => Totals> = {
  /** Tax typed on each line. */
  lineTax: (lines) => {
    const subtotalMinor = subtotal(lines);
    const taxMinor = lines.reduce((sum, l) => sum + (l.itemName.trim() ? (l.taxMinor ?? 0) : 0), 0);
    return { subtotalMinor, taxMinor, totalMinor: subtotalMinor + taxMinor };
  },
  /** A quantity field times a price field, for a screen with no lines. */
  quantityTimesPrice: (_lines, values) => {
    const totalMinor = values.quantity && values.price ? parseQuantity(values.quantity) * parseMinorUnits(values.price) : 0;
    return { subtotalMinor: totalMinor, taxMinor: 0, totalMinor };
  },
  /** A tax percentage (the taxRate field) of an amount (the value field). */
  valueTaxRate: (_lines, values) => {
    const subtotalMinor = values.value ? parseMinorUnits(values.value) : 0;
    const taxMinor = values.taxRate ? Math.round(subtotalMinor * (Number(values.taxRate) / 100)) : 0;
    return { subtotalMinor, taxMinor, totalMinor: subtotalMinor + taxMinor };
  },
  /** A quantity times a sale price, with a tax percentage (taxRate) on
   * top, for a screen with no lines. */
  salePriceTaxRate: (_lines, values) => {
    const subtotalMinor = values.quantity && values.salePrice ? parseQuantity(values.quantity) * parseMinorUnits(values.salePrice) : 0;
    const taxMinor = values.taxRate ? Math.round(subtotalMinor * (Number(values.taxRate) / 100)) : 0;
    return { subtotalMinor, taxMinor, totalMinor: subtotalMinor + taxMinor };
  },
  /** A tax percentage (the taxRate field) of the subtotal. */
  taxRate: (lines, values) => {
    const subtotalMinor = subtotal(lines);
    const taxMinor = values.taxRate ? Math.round(subtotalMinor * (Number(values.taxRate) / 100)) : 0;
    return { subtotalMinor, taxMinor, totalMinor: subtotalMinor + taxMinor };
  },
};

// --- actions -----------------------------------------------------------------

const lineTaxAt = (values: Values) => (l: Line) =>
  values.taxRate ? Math.round(l.quantity * l.unitPriceMinor * (Number(values.taxRate) / 100)) : 0;

/** The lines that are real catalogue items, which move stock. */
async function stockLines(business: string, lines: Line[]): Promise<Line[]> {
  const items = new Set((await listItems(business)).rows.map((i) => i.name));
  return lines.filter((l) => items.has(l.itemName));
}

/** An on-account invoice (AP or AR) with its stock movement, posted in one
 * backend transaction (postOnAccountInvoice). */
async function onAccount(kind: 'AP' | 'AR', c: Context, v: Values, lines: Line[], counterparty: string, location: string, account: string, taxAccount: string): Promise<void> {
  if (!v.reference?.trim() || !counterparty || (kind === 'AP' && !account) || lines.length === 0) {
    throw new Invalid(kind === 'AP' ? 'Reference, provider, account, and at least one item line are all required.' : 'Reference, customer, and at least one item line are all required.');
  }
  if ((await stockLines(c.business, lines)).length > 0 && !location) {
    throw new Invalid(kind === 'AP' ? 'Select a location — these items will be received into stock.' : 'Select a location — these items will be dispatched from stock.');
  }
  const taxOf = lineTaxAt(v);
  await postOnAccountInvoice({
    invoiceType: kind,
    business: asBusinessName(c.business),
    ledger: asLedgerName(c.ledger),
    reference: v.reference,
    counterpartyName: counterparty,
    invoiceDate: v.transdate,
    description: v.description || undefined,
    lines: lines.map((l) => ({
      description: l.itemName,
      quantity: l.quantity,
      unitPriceMinor: l.unitPriceMinor,
      amountMinor: l.quantity * l.unitPriceMinor,
      taxMinor: taxOf(l),
      itemName: l.itemName,
    })),
    locationName: location ? asLocationName(location) : undefined,
    revenueOrExpenseAccount: account,
    taxAccount,
  });
}

const itemLines = (lines: Line[]) => lines.map((l) => ({ ...l, itemName: asItemName(l.itemName), taxMinor: l.taxMinor ?? 0 }));

export const actions: Record<string, (c: Context, v: Values, lines: Line[]) => Promise<string>> = {
  /** A purchase: from the Cash provider it is paid off at once (the
   * backend's one atomic cash purchase); otherwise it is posted on account
   * to the chosen provider. */
  purchase: async (c, v, lines) => {
    if (c.party === 'Cash') {
      if (!v.location) throw new Invalid('Select a location.');
      const res = await completeCashPurchase({
        business: asBusinessName(c.business),
        ledger: asLedgerName(c.ledger),
        locationName: asLocationName(v.location),
        vendorName: asProviderName(c.party),
        lines: itemLines(lines),
        taxAccount: 'Sales Tax Payable',
        paymentMethod: v.paymentMethod,
        transdate: v.transdate,
      });
      return `${t('Purchase completed')}: ${res.reference}`;
    }
    await onAccount('AP', c, v, lines, v.provider, v.location, v.expenseAccount, 'Purchases Tax Claimed');
    return `Purchase ${v.reference} from ${v.provider} recorded.`;
  },
  /** A sale: to the Cash customer it is paid off at once; otherwise it is
   * posted on account to the chosen customer. */
  sale: async (c, v, lines) => {
    if (c.party === 'Cash') {
      if (!v.location) throw new Invalid('Select a location.');
      const res = await completePosSale({
        business: asBusinessName(c.business),
        ledger: asLedgerName(c.ledger),
        locationName: asLocationName(v.location),
        customerName: asCustomerName(c.party),
        lines: itemLines(lines),
        taxAccount: 'Sales Tax Payable',
        paymentMethod: v.paymentMethod,
        transdate: v.transdate,
      });
      return `${t('Sale completed')}: ${res.reference}`;
    }
    await onAccount('AR', c, v, lines, v.customer, v.location, 'Sales Revenue', 'Sales Tax Payable');
    return `Sale ${v.reference} to ${v.customer} recorded.`;
  },
  transfer: async (c, v) => {
    const quantity = Math.round(Math.abs(Number(v.quantity ?? '')));
    if (!v.item || !v.fromLocation || !v.toLocation) throw new Invalid('Item, from location and to location are all required.');
    const business = asBusinessName(c.business);
    const ledger = asLedgerName(c.ledger);
    // One call, as every other caller makes it: the stock and, at its
    // first-in-first-out cost, its value move together.
    await transferItems({ business, ledger, itemName: asItemName(v.item), fromLocationName: asLocationName(v.fromLocation), toLocationName: asLocationName(v.toLocation), quantity, reference: v.reference });
    return `${t('Transferred')} ${quantity} ${v.item}: ${v.fromLocation} \u2192 ${v.toLocation}.`;
  },
  /** Goods or a service received against a purchase order. */
  orderReceipt: async (c, v) => {
    if (!v.reference?.trim() || !v.order?.trim() || !v.provider || !v.item || !v.quantity || !v.value) {
      throw new Invalid('Reference, PO reference, provider, item, quantity, and value are all required.');
    }
    const business = asBusinessName(c.business);
    const ledger = asLedgerName(c.ledger);
    const value_minor = parseMinorUnits(v.value);
    await stageOrderReceipt({
      reference: v.reference, business, ledger, po_reference: v.order, item: v.item,
      item_qty: v.isService ? undefined : v.itemQty || undefined,
      vendor: v.provider, quantity: parseQuantity(v.quantity), value_minor,
      tax_minor: v.taxRate ? Math.round(value_minor * (Number(v.taxRate) / 100)) : 0,
      transdate: v.transdate, description: v.description || undefined,
    });
    await postOrderReceipt(v.reference, business, ledger);
    return `Receipt ${v.reference} recorded against ${v.order}.`;
  },
  /** Fulfills (all or part of) a Sales Order: ships the item (with its
   * cost of goods sold at the unit cost, unless it is a service) and
   * invoices the customer at the sale price plus tax. */
  orderDispatch: async (c, v) => {
    if (!v.reference?.trim() || !v.order?.trim() || !v.customer || !v.quantity || !v.salePrice) {
      throw new Invalid('Reference, SO reference, customer, quantity, and sale price are all required.');
    }
    if (!v.isService && (!v.item || !v.itemQty || !v.unitCost)) {
      throw new Invalid('For a physical item, the item account, quantity account, and unit cost are all required.');
    }
    const business = asBusinessName(c.business);
    const ledger = asLedgerName(c.ledger);
    const sale = parseQuantity(v.quantity) * parseMinorUnits(v.salePrice);
    await stageOrderDispatch({
      reference: v.reference, business, ledger, so_reference: v.order,
      item: v.isService ? undefined : v.item,
      item_qty: v.isService ? undefined : v.itemQty,
      unit_cost_minor: v.isService ? undefined : parseMinorUnits(v.unitCost),
      customer: v.customer, quantity: parseQuantity(v.quantity), sale_price_minor: parseMinorUnits(v.salePrice),
      tax_minor: v.taxRate ? Math.round(sale * (Number(v.taxRate) / 100)) : 0,
      transdate: v.transdate, description: v.description || undefined,
    });
    await postOrderDispatch(v.reference, business, ledger);
    return `Dispatch ${v.reference} recorded against ${v.order}.`;
  },
  salesOrder: async (c, v) => {
    if (!v.reference?.trim() || !v.customer || !v.item || !v.quantity || !v.price) {
      throw new Invalid('Reference, customer, item, quantity, and price are all required.');
    }
    const business = asBusinessName(c.business);
    const ledger = asLedgerName(c.ledger);
    await stageSalesOrder({
      reference: v.reference, business, ledger, customer: asCustomerName(v.customer), item: asAccountName(v.item),
      quantity: parseQuantity(v.quantity), price_minor: parseMinorUnits(v.price),
      location: v.deliveryLocation ? asLocationName(v.deliveryLocation) : undefined,
      transdate: v.transdate, description: v.description || undefined,
    });
    await postSalesOrder(v.reference, business, ledger);
    return `Sales Order ${v.reference} placed for ${v.customer}.`;
  },
  /** A quotation (side AR) or a request for quotation (side AP): an order
   * staged but not posted until it is accepted. */
  quotation: async (c, v) => {
    if (!v.reference?.trim() || !v.party || !v.item || !v.quantity || !v.price) {
      throw new Invalid(`Reference, ${c.side === 'AP' ? 'provider' : 'customer'}, item, quantity, and price are all required.`);
    }
    const common = {
      reference: v.reference, business: asBusinessName(c.business), ledger: asLedgerName(c.ledger),
      item: asAccountName(v.item), quantity: parseQuantity(v.quantity), price_minor: parseMinorUnits(v.price),
      location: v.location ? asLocationName(v.location) : undefined, transdate: v.transdate,
      description: v.description || undefined, expiryDate: v.expiryDate || undefined,
    };
    if (c.side === 'AP') {
      await createRfq({ ...common, vendor: asProviderName(v.party) });
      return `RFQ ${v.reference} drafted for ${v.party}.`;
    }
    await createQuotation({ ...common, customer: asCustomerName(v.party) });
    return `Quotation ${v.reference} drafted for ${v.party}.`;
  },
  purchaseOrder: async (c, v) => {
    if (!v.reference?.trim() || !v.provider || !v.item || !v.quantity || !v.price) {
      throw new Invalid('Reference, provider, item, quantity, and price are all required.');
    }
    const business = asBusinessName(c.business);
    const ledger = asLedgerName(c.ledger);
    await stagePurchaseOrder({
      reference: v.reference,
      business,
      ledger,
      vendor: asProviderName(v.provider),
      item: asAccountName(v.item),
      quantity: parseQuantity(v.quantity),
      price_minor: parseMinorUnits(v.price),
      location: v.deliveryLocation ? asLocationName(v.deliveryLocation) : undefined,
      transdate: v.transdate,
      description: v.description || undefined,
    });
    await postPurchaseOrder(v.reference, business, ledger);
    return `Purchase Order ${v.reference} placed with ${v.provider}.`;
  },
};

// --- records -------------------------------------------------------------------

/** The records a screen lists below its form, refreshed after each action. */
// Every vocabulary word with its translations, kept until something
// changes one (forgetWords), since searching filters it as each letter is
// typed; and each language's text direction.
let wordsKept: Promise<VocabularyWord[]> | null = null;
const allWords = () => (wordsKept ??= getVocabularyWords().catch((e) => { wordsKept = null; throw e; }));
const forgetWords = () => { wordsKept = null; };
const directions: Record<string, Promise<'ltr' | 'rtl'>> = {};
const directionOf = (language: string) =>
  (directions[language] ??= getLanguageDirection(language).then((d): 'ltr' | 'rtl' => (d.direction === 'RTL' ? 'rtl' : 'ltr'), (): 'ltr' | 'rtl' => 'ltr'));

/** What a list screen lists; a detail list's records are those of the
 * row selected in its parent list (parent). */
export const records: Record<string, (c: Context, parent?: Row) => Promise<Row[]>> = {
  /** The business's hierarchies: hierarchy (its name), name (as shown),
   * of (Items or Locations, or none for the application's own), and
   * detail: what it groups and how many values it has. */
  hierarchies: async (c) =>
    (await getHierarchy(asBusinessName(c.business))).map((g) => ({
      hierarchy: g.hierarchy,
      name: t(g.hierarchy),
      of: g.of ?? '',
      detail: `(${g.of ? `${t(g.of)}, ` : ''}${g.values.length})`,
    })),
  /** Every vocabulary word: word (its name) and name (as shown). */
  vocabularyWords: async () => (await allWords()).map((w) => ({ word: w.name, name: t(w.name) })),
  /** The languages: id, language (its name) and name (as shown). */
  languages: async () => (await getLanguages()).map((l) => ({ id: String(l.id), language: l.name, name: t(l.name) })),
  /** The values of the hierarchy selected (parent.hierarchy). */
  hierarchyValues: async (c, parent) =>
    ((await getHierarchy(asBusinessName(c.business))).find((g) => g.hierarchy === parent?.hierarchy)?.values ?? []).map((v) => ({
      value: v,
      name: t(v),
      hierarchy: parent?.hierarchy ?? '',
    })),
  /** The registered bank accounts: account (its name), name (as shown),
   * scope, currency, balance and overdraft limit. */
  bankAccounts: async (c) =>
    (await getBankAccounts(asBusinessName(c.business), asLedgerName(c.ledger))).map((a) => ({
      account: a.name,
      name: t(a.name),
      scope: a.scope,
      currency: a.currency ?? '',
      balance: amount(a.balance_minor),
      overdraft: a.overdraft_limit_minor === null ? '\u2014' : amount(a.overdraft_limit_minor),
    })),
  quotations: async (c) =>
    (await listQuotations(asBusinessName(c.business), asLedgerName(c.ledger), c.side === 'AP' ? 'AP' : 'AR')).map((q) => ({
      reference: q.reference,
      party: q.customer ?? q.vendor ?? '',
      what: `${q.item} \u00d7 ${q.quantity}`,
      status: q.status,
      expires: q.expiryDate ?? '\u2014',
    })),
};

/** What a listed record's buttons do; each returns the message to show. */
export const commands: Record<string, (c: Context, row: Row) => Promise<string>> = {
  /** Deletes a vocabulary word (row.word). */
  deleteVocabularyWord: async (_c, row) => {
    await deleteVocabularyWord(row.word);
    forgetWords();
    return '';
  },
  /** Removes a language (row.id). */
  removeLanguage: async (_c, row) => {
    await revokeEntity(Number(row.id));
    forgetWords();
    return '';
  },
  /** Deletes a hierarchy (row.hierarchy). */
  deleteHierarchy: async (c, row) => {
    await deleteHierarchy(c.business, row.hierarchy);
    return '';
  },
  /** Deletes a value (row.value) of its hierarchy (row.hierarchy). */
  deleteHierarchyValue: async (c, row) => {
    await deleteHierarchyValue(c.business, row.hierarchy, row.value);
    return '';
  },
  /** Unregisters a bank account (row.account); the account itself stays. */
  unregisterBankAccount: async (_c, row) => {
    await unregisterBankAccount(row.account);
    return '';
  },
  sendReminder: async (_c, row) => {
    const { new_level } = await sendReminder(row.party);
    return `Sent level ${new_level} reminder to ${row.party}.`;
  },
  resetReminder: async (_c, row) => {
    await resetReminder(row.party);
    return `Reset reminder level for ${row.party}.`;
  },
  markSent: async (_c, row) => {
    await markQuotationSent(row.reference);
    return '';
  },
  accept: async (c, row) => {
    await acceptQuotation(row.reference);
    return `${row.reference} accepted \u2014 a real ${c.side === 'AP' ? 'Purchase' : 'Sales'} Order now exists for it.`;
  },
  reject: async (_c, row) => {
    await rejectQuotation(row.reference);
    return `${row.reference} marked rejected.`;
  },
};

// --- reports -------------------------------------------------------------------

/** One line of a report: its cells, already formatted, by column name. A
 * line under others in a tree names them (ancestors), so it shows only when
 * they are open; a parent line opens and closes. */
export interface ReportRow {
  key: string;
  depth: number;
  ancestors: string[];
  parent: boolean;
  cells: Record<string, string>;
  /** Columns whose amount is contra (shown in red). */
  contra?: string[];
  /** A class for the whole line, and classes for single cells. */
  mark?: string;
  marks?: Record<string, string>;
  /** A small tag after the first cell, with its explanation. */
  badge?: string;
  badgeTitle?: string;
}
export interface ReportGroup {
  title: string;
  /** Which of the screen's tables shows it (its entries' Table); none: the default. */
  table?: string;
  /** Lines shown above the table (who and when, on a statement). */
  meta?: { label: string; value: string }[];
  /** Column headings that differ from the configured labels, by entry name. */
  labels?: Record<string, string>;
  warn?: string;
  rows: ReportRow[];
  footer?: Record<string, string>;
  footerContra?: string[];
}
/** A column of the page: groups stacked, then an optional summary line. */
export interface ReportColumn {
  groups: ReportGroup[];
  summary?: { label: string; value: string };
}
/** A section of a drillable report: a heading line with its figure, which
 * opens to show its table (rows, as a group's) and the sections under it. */
export interface ReportSection {
  key: string;
  name: string;
  figure: string;
  /** More figures after the first (a quantity, then an amount). */
  figures?: string[];
  negative?: boolean;
  open?: boolean;
  rows: ReportRow[];
  /** The table's columns; none: an account (a tree), its debit and credit.
   * An `input` column is a number field: changing it calls `save`. */
  columns?: { name: string; label: string; numeric?: boolean; input?: boolean }[];
  /** Saves a row's changed cells (an input column's value), throwing an
   * Error whose message the row shows. */
  save?: (row: ReportRow, cells: Record<string, string>) => Promise<void>;
  /** The heading's class, in place of axis-head and group-head. */
  headClass?: string;
  /** A detail beside the name (a location's city). */
  detail?: string;
  /** Tags beside the name (a warning). */
  tags?: { text: string; class: string; title?: string }[];
  /** A line under the table (rows left out, say). */
  note?: string;
  children: ReportSection[];
}
export interface Report {
  columns: ReportColumn[];
  /** A drillable report's sections (Template=drill), and its total line. */
  sections?: ReportSection[];
  /** Shown instead of the sections (why there are none to show). */
  message?: string;
  grandTotal?: { label: string; value: string; negative: boolean };
  /** For a report paged on the server (Paged=server): how many rows in all. */
  total?: number;
  /** A title and intro that differ from the screen's, for these parameters. */
  title?: string;
  intro?: string;
  /** Buttons for the report as a whole: formActions, given the screen's
   * values, after asking confirm when there is one. */
  actions?: { name: string; label: string; confirm?: string }[];
  status?: { ok: boolean; text: string };
  note?: string;
}

const money = (minor: number) => formatAmount(minor, auth.current?.user.number_format ?? '1 000.00');

/** A tree of categories as rows, each under its ancestors. */
function treeRows(section: string, nodes: CategoryTreeNode[], cellOf: (n: CategoryTreeNode) => Record<string, string>, ancestors: string[] = []): ReportRow[] {
  return nodes.flatMap((n) => {
    const key = `${section}/${[...ancestors, n.name].join('/')}`;
    const parent = !n.is_leaf && n.children.length > 0;
    const row: ReportRow = {
      key, depth: ancestors.length, ancestors: ancestors.map((_, i) => `${section}/${ancestors.slice(0, i + 1).join('/')}`), parent,
      cells: { name: t(n.name), ...cellOf(n) },
      contra: n.is_contra ? ['debit', 'credit'].filter((c) => (c === 'debit' ? n.debit_minor : n.credit_minor) > 0) : [],
    };
    return [row, ...(parent ? treeRows(section, n.children, cellOf, [...ancestors, n.name]) : [])];
  });
}

/** A Profit and Loss statement as rows: income, then costs of goods sold,
 * then other operating expenses, each a tree of accounts with its total,
 * then the profit or loss. Rows marked section-head, rule-row or
 * heavy-rule-row are one cell across the table. */
function statementRows(key: string, pl: ProfitAndLoss): ReportRow[] {
  const cellOf = (n: CategoryTreeNode) => ({ debit: n.debit_minor === 0 ? '' : n.is_contra ? `(${money(n.debit_minor)})` : money(n.debit_minor), credit: n.credit_minor === 0 ? '' : n.is_contra ? `(${money(n.credit_minor)})` : money(n.credit_minor) });
  const rule = (k: string, heavy = true): ReportRow => line(`${key}/${k}`, {}, { mark: heavy ? 'heavy-rule-row' : 'rule-row' });
  const part = (k: string, title: string, nodes: CategoryTreeNode[], totalCells: Record<string, string>, last: boolean): ReportRow[] => {
    const rows = treeRows(`${key}/${k}`, nodes, cellOf);
    return [
      line(`${key}/${k}/head`, { name: t(title) }, { mark: 'section-head' }),
      rule(`${k}/top`),
      ...(rows.length > 0 ? rows : [line(`${key}/${k}/none`, { name: t('None') }, { mark: 'empty' })]),
      rule(`${k}/bottom`),
      line(`${key}/${k}/total`, { name: t('Total'), ...totalCells }, { mark: 'total-row' }),
      ...(last ? [] : [rule(`${k}/gap`, false)]),
    ];
  };
  const cost = (lines: { debit_minor: number; credit_minor: number }[]) => money(lines.reduce((sum, l) => sum + l.debit_minor - l.credit_minor, 0));
  const net = pl.net_income_minor;
  return [
    ...part('income', 'Income from Retail Sales of Goods', pl.income_tree, { credit: money(pl.total_income_minor) }, false),
    ...part('cogs', 'Less Costs of Goods Sold', pl.cogs_tree, { debit: cost(pl.cogs_expenses) }, false),
    ...part('operating', 'Less Other Direct Operating Expenses', pl.operating_expenses_tree, { debit: cost(pl.operating_expenses) }, true),
    rule('net/top'),
    line(`${key}/net`, { name: t('Total Profit/(Loss)'), credit: net < 0 ? `(${money(-net)})` : money(net) }, { mark: net < 0 ? 'grand-total-row negative' : 'grand-total-row' }),
    rule('net/bottom'),
  ];
}

/** A section total in its debit or credit column, parenthesised when it is
 * on the other side than normal. */
function totalCells(amountMinor: number, normal: 'debit' | 'credit'): { cells: Record<string, string>; contra: string[] } {
  const isNormal = amountMinor >= 0;
  const side = (normal === 'debit') === isNormal ? 'debit' : 'credit';
  const shown = amountMinor === 0 ? '' : isNormal ? money(Math.abs(amountMinor)) : `(${money(Math.abs(amountMinor))})`;
  return { cells: { [side]: shown }, contra: isNormal ? [] : [side] };
}

const line = (key: string, cells: Record<string, string>, more: Partial<ReportRow> = {}): ReportRow => ({ key, depth: 0, ancestors: [], parent: false, cells, ...more });
/** A count in the user's number format (no decimals). */
const units = (n: number) => n.toLocaleString(auth.current?.user.number_format?.includes(',') ? 'de-DE' : 'en-US');
const count = (n: number | null | undefined) => (n == null ? '' : String(n));

const reminderLevel = (l: number) => t(l === 0 ? 'None sent' : l === 1 ? 'Level 1 (polite)' : l === 2 ? 'Level 2' : 'Level 3 (firm)');

export const reports: Record<string, (c: Context, v: Values) => Promise<Report>> = {
  /** What is outstanding per customer or provider (side), as a summary or
   * invoice by invoice (view), against each account's own terms. */
  aged: async (c, v) => {
    const side = v.side === 'AP' ? 'AP' : 'AR';
    const [business, ledger] = [asBusinessName(c.business), asLedgerName(c.ledger)];
    const labels = { party: t(side === 'AR' ? 'Customer' : 'Provider') };
    const rows: ReportRow[] = v.view === 'detail'
      ? (await getAgedInvoices(business, ledger, side, v.asOfDate || undefined)).map((r) => line(String(r.invoice_id),
          { reference: r.reference, party: r.counterparty, due: r.due_date ?? '', outstanding: money(r.outstanding_minor), days: String(r.days_overdue), bucket: r.bucket }))
      : (await getAgedSummary(business, ledger, side, v.asOfDate || undefined)).map((r) => line(r.counterparty,
          { party: r.counterparty, outstanding: money(r.outstanding_minor), days: String(r.oldest_days_overdue) }));
    return {
      title: t(side === 'AR' ? 'Aged Receivables' : 'Aged Payables'),
      intro: t(`What's outstanding, bucketed against each ${side === 'AR' ? 'customer' : 'provider'}'s own payment terms \u2014 not a fixed 30/60/90 for everyone, since account management practice genuinely varies per account.`),
      columns: [{ groups: [{ title: '', table: v.view === 'detail' ? 'detail' : '', labels, rows }] }],
    };
  },
  /** Everything the business's setup captured, section by section. */
  businessConfiguration: async (c) => {
    const r = await getBusinessConfigurationReport(c.business);
    const lines = (title: string, texts: string[]): ReportGroup => ({ title: t(title), table: 'lines', rows: texts.map((text, i) => line(String(i), { text })) });
    return { columns: [{ groups: [
      lines('Business Name', [r.businessName]),
      lines('Addresses', r.addresses.map((a) => `${a.address_type}: ${a.address1 ?? ''} ${a.city ?? ''}`)),
      lines('Phones', r.phones.map((p) => `${p.phone_type}: ${p.phone ?? ''}`)),
      lines('Owner(s) / Partner(s)', r.ownerOrPartners),
      { title: t('Banking Details'), table: 'banks', rows: r.bankAccounts.map((b) => line(b.name, { name: b.name, routing: b.routingDetail, number: b.accountNumber })) },
      lines('Currencies', [`${t('Home currency')}: ${r.homeCurrency ?? '\u2014'}`, ...(r.secondaryCurrencies.length > 0 ? [`${t('Also trades in')}: ${r.secondaryCurrencies.join(', ')}`] : [])]),
      lines('Hierarchies', r.hierarchies.map((h) => `${t(h.hierarchy)}${h.of ? ` (${t(h.of)})` : ''}: ${h.values.length > 0 ? h.values.join(', ') : t('None recorded.')}`)),
      { title: t('Locations'), table: 'locations', rows: r.locations.map((l) => line(l.name, { name: l.name, city: l.city, type: l.locationType })) },
      lines('Products', r.products),
      lines('Notes to the Financial Statements', r.notes.map((n) => n.text)),
    ] }] };
  },
  /** Cash projected forward: outstanding invoices on their due dates and
   * recurring movements on their schedules, against the overdraft limit. */
  cashFlow: async (c, v) => {
    const f = await getCashFlowForecast(asBusinessName(c.business), asLedgerName(c.ledger), v.asOfDate || undefined, Number(v.horizon) || 90);
    let running = f.starting_cash_minor;
    return {
      columns: [{ groups: [{
        title: t('Anticipated movements'),
        meta: [
          { label: t('Starting cash'), value: money(f.starting_cash_minor) },
          { label: t('Projected ending cash'), value: money(f.ending_cash_minor) },
          { label: t('Lowest projected balance'), value: `${money(f.lowest_projected_balance_minor)} (${f.lowest_balance_date})` },
          { label: t('Overdraft limit'), value: f.overdraft_limit_minor === null ? '\u2014' : money(f.overdraft_limit_minor) },
        ],
        rows: f.lines.map((l, i) => {
          running += l.amount_minor;
          return line(String(i), { date: l.date, description: l.description, source: l.source, amount: money(l.amount_minor), balance: money(running) },
            { marks: running < 0 ? { balance: 'warn' } : undefined });
        }),
      }] }],
      status: f.first_shortfall_date !== null
        ? { ok: false, text: `${t('Projected shortfall')}: ${t('Cash is projected to fall below your arranged overdraft limit on')} ${f.first_shortfall_date}, ${t('by')} ${money(f.first_shortfall_amount_minor ?? 0)}.` }
        : f.overdraft_limit_minor !== null
          ? { ok: true, text: t('No shortfall projected \u2014 cash stays within your arranged overdraft limit throughout this horizon.') }
          : undefined,
    };
  },
  /** Every posted sale in a period, summed by an item hierarchy (or by
   * item when the business has none) or line by line (view). */
  sales: async (c, v) => {
    const r = await getSalesReport(asBusinessName(c.business), asLedgerName(c.ledger), v.fromDate || undefined, v.toDate || undefined, v.hierarchy || undefined);
    const rows: ReportRow[] = v.view === 'detailed'
      ? r.detailed.map((l, i) => line(String(i), {
          date: l.invoice_date, reference: l.reference, item: l.item_name ?? l.description, quantity: count(l.quantity),
          unitPrice: l.unit_price_minor != null ? money(l.unit_price_minor) : '', amount: money(l.amount_minor),
        }))
      : r.group_summary.map((cs) => line(cs.group, {
          group: cs.group, quantity: String(cs.quantity), amount: money(cs.amount_minor),
          share: `${r.total_amount_minor > 0 ? ((cs.amount_minor / r.total_amount_minor) * 100).toFixed(1) : '0.0'}%`,
        }));
    return { columns: [{
      groups: [{ title: '', table: v.view === 'detailed' ? 'detailed' : '', rows, labels: { group: t(r.hierarchy ?? 'Item') } }],
      summary: { label: t('Total'), value: `${r.total_quantity} ${t('units')}, ${money(r.total_amount_minor)}` },
    }] };
  },
  /** Every posted invoice of one customer as of a date, paid or not. */
  statement: async (c, v) => {
    if (!v.customer) return { columns: [{ groups: [] }] };
    const st = await getCustomerStatement(asBusinessName(c.business), asLedgerName(c.ledger), v.customer, v.asOfDate || undefined);
    return { columns: [{ groups: [{
      title: t('Statement of Account'),
      meta: [{ label: t('Business'), value: c.business }, { label: t('Customer'), value: st.customer }, { label: t('As of'), value: st.as_of_date }],
      rows: st.lines.map((l) => line(String(l.invoice_id), {
        reference: l.reference, date: l.invoice_date, due: l.due_date ?? '', total: money(l.total_minor), paid: money(l.paid_minor), outstanding: money(l.outstanding_minor), status: t(l.status),
      })),
      footer: { reference: t('Total outstanding'), outstanding: money(st.total_outstanding_minor) },
    }] }] };
  },
  /** Customers overdue now, with the reminder level each has reached. */
  reminders: async (c, v) => ({
    columns: [{ groups: [{
      title: '',
      rows: (await getReminderCandidates(asBusinessName(c.business), asLedgerName(c.ledger), v.asOfDate || undefined)).map((r) => line(r.counterparty, {
        party: r.counterparty, outstanding: money(r.outstanding_minor), days: String(r.oldest_days_overdue),
        level: reminderLevel(r.current_level), next: reminderLevel(r.next_level), status: r.current_level > 0 ? 'sent' : 'none',
      })),
    }] }],
  }),
  /** Every item at every location at or below its reorder level; critical
   * when at or below its minimum. */
  /** Every recurring journal entry: how often, how many times, and when next. */
  recurringJournals: async (c) => {
    const rows = await listRecurringJournals(asBusinessName(c.business), asLedgerName(c.ledger));
    return { columns: [{
      groups: rows.length === 0 ? [] : [{
        title: '',
        rows: rows.map((r) => line(String(r.journal_id), {
          id: String(r.journal_id), date: r.start_date, reference: r.reference, description: r.description,
          repeats: t(r.recurrence.charAt(0).toUpperCase() + r.recurrence.slice(1)), times: r.occurrences == null ? t('Until ended') : String(r.occurrences),
          next: r.next_date || t('Finished'), amount: amount(r.amount_minor),
        })),
      }],
    }] };
  },
  belowReorder: async () => {
    const rows = await getBelowReorderStock();
    return { columns: [{
      groups: rows.length === 0 ? [] : [{
        title: '',
        rows: rows.map((r, i) => line(String(i),
          { item: r.item, location: r.location, onHand: count(r.quantity_on_hand), reorder: count(r.reorder_level), min: count(r.min_level), max: count(r.max_level) },
          { mark: r.min_level != null && r.quantity_on_hand <= r.min_level ? 'critical' : undefined })),
      }],
    }] };
  },
  /** Stock's journey over a period: purchases received, transfers or
   * sales (movement), grouped by a hierarchy, location or provider
   * (groupBy), each group showing its quantity (and a sale's amount) and
   * opening to its first 100 rows. */
  stockMovement: async (c, v) => {
    const report = await getStockMovementReport(asBusinessName(c.business), asLedgerName(c.ledger), v.fromDate || undefined, v.toDate || undefined);
    let itemHierarchies: string[] = [];
    try {
      itemHierarchies = (await getHierarchy(c.business)).filter((g) => g.of === 'Items').map((g) => g.hierarchy);
    } catch {
      // only Location and item hierarchies can group transfers
    }
    const movement = v.movement || 'receipts';
    const groupBy = v.groupBy || STOCK_BY_LOCATION;
    if (movement === 'transfers' && groupBy !== STOCK_BY_LOCATION && !itemHierarchies.includes(groupBy)) {
      return { columns: [], sections: [], message: t('A transfer is between two locations: group transfers by Location or by a hierarchy of the items.') };
    }
    type Row = OrderReceiptRow | StockTransferRow | StockSaleRow;
    const keyOf = (row: Row): string => {
      if (groupBy === STOCK_BY_LOCATION) return 'from_location' in row ? row.to_location : row.location;
      if (groupBy === STOCK_BY_PROVIDER) return ('vendor' in row ? row.vendor : null) ?? '(No provider on file)';
      return row.hierarchyValues[groupBy] ?? `(${t('No')} ${t(groupBy)})`;
    };
    const rows: Row[] = movement === 'transfers' ? report.transfers : movement === 'sales' ? report.sales : report.receipts;
    const amount = (minor: number) => (minor / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const columns = [
      { name: 'item', label: t('Item') },
      { name: 'date', label: t('Date') },
      ...(movement === 'receipts' ? [{ name: 'location', label: t('Location') }, { name: 'provider', label: t('Provider') }]
        : movement === 'transfers' ? [{ name: 'from', label: t('From') }, { name: 'to', label: 'To' }]
        : [{ name: 'location', label: t('Location') }]),
      { name: 'quantity', label: t('Qty'), numeric: true },
      ...(movement === 'sales' ? [{ name: 'amount', label: t('Amount'), numeric: true }] : []),
    ];
    const groups = new Map<string, Row[]>();
    for (const row of rows) groups.set(keyOf(row), [...(groups.get(keyOf(row)) ?? []), row]);
    const sections = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, members]): ReportSection => {
      const quantity = members.reduce((sum, r) => sum + r.quantity, 0);
      const total = members.reduce((sum, r) => sum + ('amount_minor' in r ? r.amount_minor : 0), 0);
      return {
        key: name,
        name: t(name),
        figure: quantity.toLocaleString(),
        figures: movement === 'sales' ? [amount(total)] : [],
        columns,
        rows: members.slice(0, 100).map((r, i) => line(`${name}/${i}`, {
          item: r.item, date: r.date, quantity: r.quantity.toLocaleString(),
          ...('from_location' in r ? { from: r.from_location, to: r.to_location } : { location: r.location }),
          ...('vendor' in r && !('amount_minor' in r) ? { provider: r.vendor ?? '\u2014' } : {}),
          ...('amount_minor' in r ? { amount: amount(r.amount_minor) } : {}),
        })),
        note: members.length > 100 ? `Showing the first 100 of ${members.length} real rows \u2014 narrow the date range or group by a finer dimension to see the rest.` : undefined,
        children: [],
      };
    });
    return { columns: [], sections, message: sections.length === 0 ? `No ${movement} in the selected period.` : undefined };
  },
  /** Every item at every location that carries stock, grouped by the
   * business's first location hierarchy, then by location: each item's
   * quantity on hand, and its min, max and reorder levels, which save as
   * they are changed. A location over its capacity is tagged so. */
  inventoryListing: async (c) => {
    let hierarchy: string | undefined;
    try {
      hierarchy = hierarchiesOf(await getHierarchy(c.business), 'Locations')[0]?.hierarchy;
    } catch {
      // the listing still works without its groups
    }
    const locations = await getInventoryListingByLocation(c.business, hierarchy);
    const NO_GROUP = '\u0000none';
    const byGroup = new Map<string, typeof locations>();
    for (const l of locations) byGroup.set(l.group ?? NO_GROUP, [...(byGroup.get(l.group ?? NO_GROUP) ?? []), l]);
    const level = (n: number | null) => (n == null ? '' : String(n));
    const columns = [
      { name: 'item', label: t('Item') },
      { name: 'onHand', label: t('On hand'), numeric: true },
      { name: 'min', label: t('Min'), numeric: true, input: true },
      { name: 'max', label: t('Max'), numeric: true, input: true },
      { name: 'reorder', label: t('Reorder level'), numeric: true, input: true },
    ];
    const toLevel = (text: string) => (text.trim() === '' ? null : Number(text));
    const save = async (row: ReportRow, cells: Record<string, string>) => {
      await setItemLocationLevels(asItemName(cells.item), asLocationName(cells.location),
        { minLevel: toLevel(cells.min), maxLevel: toLevel(cells.max), reorderLevel: toLevel(cells.reorder) }, c.business, c.ledger);
    };
    const sections = [...byGroup.entries()]
      .sort(([a], [b]) => (a === NO_GROUP ? 1 : b === NO_GROUP ? -1 : a.localeCompare(b)))
      .map(([group, locs]): ReportSection => ({
        key: group,
        name: group === NO_GROUP ? t('No group') : group,
        figure: locs.reduce((sum, l) => sum + l.total_on_hand, 0).toLocaleString(),
        rows: [],
        children: locs.map((l): ReportSection => ({
          key: `${group}/${l.location}`,
          name: l.location,
          headClass: 'location-head',
          detail: l.city ?? undefined,
          tags: l.capacity.bottleOverCapacity || l.capacity.cartonOverCapacity ? [{ text: t('Over capacity'), class: 'capacity-warning', title: 'Over its own, real configured capacity' }] : [],
          figure: l.total_on_hand.toLocaleString(),
          columns,
          save,
          rows: l.rows.map((r) => line(`${l.location}/${r.item}`,
            { item: r.item, location: r.location, onHand: String(r.quantity_on_hand), min: level(r.min_level), max: level(r.max_level), reorder: level(r.reorder_level) },
            { mark: r.reorder_level != null && r.quantity_on_hand <= r.reorder_level ? 'below' : undefined })),
          children: [],
        })),
      }));
    return { columns: [], sections };
  },
  /** Two ledgers side by side (ledgerA, ledgerB): their Profit and Loss
   * with each line's variance, and their Trial Balances. */
  compareLedgers: async (c, v) => {
    if (!v.ledgerA || !v.ledgerB) return { columns: [] };
    const business = asBusinessName(c.business);
    const [tb, pl] = await Promise.all([getTrialBalanceComparison(business, v.ledgerA, v.ledgerB), getProfitAndLossComparison(business, v.ledgerA, v.ledgerB)]);
    const net = (minor: number) => (minor < 0 ? `(${money(Math.abs(minor))})` : money(minor));
    const sign = (minor: number) => (minor > 0 ? 'amount-credit' : minor < 0 ? 'amount-debit' : '');
    // A variance is favourable when income is above, or expenses below, ledger B.
    const plLine = (l: ProfitAndLossComparisonLine, favourable: number) => line(`pl/${l.name}`,
      { name: t(l.name), a: net(l.a_minor), b: net(l.b_minor), variance: favourable < 0 ? `(${money(Math.abs(l.variance_minor))})` : money(Math.abs(l.variance_minor)) },
      { marks: { a: l.a_minor < 0 ? 'amount-debit' : '', b: l.b_minor < 0 ? 'amount-debit' : '', variance: sign(favourable) } });
    const heading = (key: string, name: string) => line(`pl/${key}`, { name: t(name) }, { mark: 'group-heading' });
    const amount = (minor: number) => (minor ? money(minor) : '');
    const groups: ReportGroup[] = [
          {
            title: `${t('Profit and Loss Statement')} \u2014 ${pl.ledgerA} vs ${pl.ledgerB}`,
            table: 'pl',
            labels: { a: pl.ledgerA, b: pl.ledgerB },
            rows: [
              heading('income', 'Income'),
              ...pl.income.map((l) => plLine(l, l.variance_minor)),
              heading('expenses', 'Expenses'),
              ...pl.expenses.map((l) => plLine(l, -l.variance_minor)),
            ],
            footer: { name: t('Net income'), a: net(pl.a_net_income_minor), b: net(pl.b_net_income_minor),
              variance: pl.net_income_variance_minor < 0 ? `(${money(Math.abs(pl.net_income_variance_minor))})` : money(Math.abs(pl.net_income_variance_minor)) },
          },
          {
            title: `${t('Trial Balance')} \u2014 ${tb.ledgerA} vs ${tb.ledgerB}`,
            table: 'tb',
            labels: { aDebit: `${tb.ledgerA} ${t('Debit')}`, aCredit: `${tb.ledgerA} ${t('Credit')}`, bDebit: `${tb.ledgerB} ${t('Debit')}`, bCredit: `${tb.ledgerB} ${t('Credit')}` },
            rows: tb.rows.map((r) => line(`tb/${r.id}`,
              { name: t(r.name), aDebit: amount(r.a_debit_minor), aCredit: amount(r.a_credit_minor), bDebit: amount(r.b_debit_minor), bCredit: amount(r.b_credit_minor) },
              { marks: { aDebit: 'amount-debit', aCredit: 'amount-credit', bDebit: 'amount-debit', bCredit: 'amount-credit' } })),
          },
    ];
    return { columns: [{ groups }] };
  },
  /** Profit and Loss by two nested axes (outerAxis, innerAxis; either one
   * narrowed to one value as "Axis::value"), over an optional period. */
  profitAndLossByAxis: async (c, v) => {
    const [outer, outerFilter] = (v.outerAxis || 'Consolidated').split('::');
    const [inner, innerFilter] = (v.innerAxis || 'Consolidated').split('::');
    const nodes = await getProfitAndLossByAxis(c.business, c.ledger, outer, inner, v.fromDate || undefined, v.toDate || undefined, outerFilter, innerFilter, v.currency || undefined);
    const signed = (minor: number) => (minor < 0 ? `(${money(-minor)})` : money(minor));
    const section = (n: ProfitAndLossByAxisNode, path: string, open: boolean): ReportSection => ({
      key: `${path}/${n.key}`,
      name: n.key,
      figure: signed(n.profitAndLoss.net_income_minor),
      negative: n.profitAndLoss.net_income_minor < 0,
      open,
      rows: n.profitAndLoss.total_income_minor !== 0 || n.profitAndLoss.total_expenses_minor !== 0 ? statementRows(`${path}/${n.key}`, n.profitAndLoss) : [],
      children: n.children.map((child) => section(child, `${path}/${n.key}`, false)),
    });
    const total = nodes.reduce((sum, n) => sum + n.profitAndLoss.net_income_minor, 0);
    return {
      columns: [],
      sections: nodes.map((n) => section(n, '', outer === 'Consolidated')),
      grandTotal: { label: t('Total Profit/(Loss)'), value: signed(total), negative: total < 0 },
    };
  },
  /** The ledger's journal entries, a page at a time (Paged=server), each
   * linked to the entry by its id and date, a recurring one marked. */
  /** One journal entry (id, on date): its lines (account, account number,
   * memo, debit, credit) and totals, titled with its reference; its date,
   * description, business, ledger and recurrence above. Reverse is offered
   * to an Administrator or Bookkeeper unless it is itself a reversal. */
  journalEntry: async (c, v) => {
    if (!v.date) return { columns: [], message: 'Missing occurrence date.' };
    const entry = await getJournalEntry(asBusinessName(c.business), asLedgerName(c.ledger), Number(v.id), v.date);
    const reversal = entry.reference.includes('-REV-');
    return {
      title: entry.reference,
      intro: `${entry.occurrence_date ?? ''} \u2014 ${entry.description || 'No description'} \u00b7 ${entry.business} / ${entry.ledger}${entry.recurrence !== 'once' ? ` (recurring: ${entry.recurrence})` : ''}`,
      actions:
        hasRole(auth.current, 'Administrator', 'Bookkeeper') && !reversal
          ? [{ name: 'reverseJournal', label: t('Reverse'), confirm: 'Reverse this entry? This posts a new offsetting entry \u2014 it does not delete or edit this one.' }]
          : [],
      columns: [{
        groups: [{
          title: '',
          rows: entry.lines.map((l, i) => line(String(i), { account: l.account, number: l.accountnumber ?? '', memo: l.memo, debit: l.amount_minor > 0 ? money(l.amount_minor) : '', credit: l.amount_minor < 0 ? money(-l.amount_minor) : '' },
            { marks: { debit: 'amount-debit', credit: 'amount-credit' } })),
          footer: { account: t('Total'), debit: money(entry.total_debit_minor), credit: money(entry.total_credit_minor) },
        }],
      }],
    };
  },
  journalEntries: async (c, v) => {
    const page = await listJournalEntries(asBusinessName(c.business), asLedgerName(c.ledger), Number(v.limit || 100), Number(v.offset || 0));
    return {
      total: page.totalCount,
      columns: [{
        groups: page.rows.length === 0 ? [] : [{
          title: '',
          rows: page.rows.map((tx) => line(`${tx.journal_id}/${tx.occurrence_date}`,
            { date: tx.occurrence_date ?? '', reference: tx.reference, id: String(tx.journal_id), description: tx.description,
              debit: money(tx.total_debit_minor), credit: money(tx.total_credit_minor) },
            { badge: tx.recurrence !== 'once' ? tx.recurrence : undefined, marks: { debit: 'amount-debit', credit: 'amount-credit' } })),
        }],
      }],
    };
  },
  /** Every item on track to run out before an order placed today could
   * arrive: its recent daily use against the shortest provider lead time. */
  stockOutRisk: async () => {
    const rows = await getStockOutRiskReport(2);
    return { columns: [{
      groups: rows.length === 0 ? [] : [{
        title: '',
        rows: rows.map((r, i) => line(String(i),
          { item: r.item, location: r.location, onHand: count(r.quantity_on_hand), dailyUse: r.daily_consumption_rate.toFixed(1),
            daysLeft: r.days_until_stockout?.toFixed(1) ?? '', leadTime: count(r.shortest_lead_time_days) },
          { mark: 'critical' })),
      }],
    }] };
  },
  /** Each location's storage space per storage unit. */
  storageSpace: async () => ({
    columns: [{
      groups: (await getStorageSpaceReport()).map((g) => ({
        title: g.location,
        rows: g.currencies.map((c) => line(`${g.location}/${c.currency}`,
          { unit: c.currency.replace(/^SPACE-/, ''), installed: units(Math.abs(c.installed_minor)), occupied: units(c.occupied_minor), remaining: units(c.remaining_minor),
            balanced: c.balanced ? t('Yes') : t('No \u2014 real mismatch') },
          { marks: { balanced: c.balanced ? 'ok' : 'warn' } })),
      })),
    }],
  }),
  /** Every account with a balance, by currency, in its debit or credit column. */
  trialBalance: async (c, v) => {
    const tb = await getTrialBalance(asBusinessName(c.business), asLedgerName(c.ledger), v.asOfDate || undefined);
    const currencies = [...new Set(tb.rows.map((r) => r.currency))].sort((a, b) => (a ?? '').localeCompare(b ?? ''));
    const shown = (minor: number, currency: string | null) => (currency === null || !currency.startsWith('SPACE-') ? money(minor) : minor.toLocaleString());
    const groups: ReportGroup[] = currencies.map((currency) => {
      const sub = tb.by_currency.find((s) => s.currency === currency);
      return {
        title: currency ?? t('Home currency'),
        warn: sub && !sub.balanced ? t('Out of balance') : undefined,
        rows: tb.rows.filter((r) => r.currency === currency).map((r) => ({
          key: String(r.id), depth: 0, ancestors: [], parent: false,
          cells: { number: r.accountnumber ?? '', name: t(r.name), debit: r.debit_minor ? shown(r.debit_minor, currency) : '', credit: r.credit_minor ? shown(r.credit_minor, currency) : '' },
          badge: r.has_quantity_postings ? t('Qty') : undefined,
          badgeTitle: r.has_quantity_postings ? t('This account mixes a real quantity-tracking posting with an ordinary dollar posting - its balance may not be a plain dollar figure without a closer look.') : undefined,
        })),
        footer: { name: t('Subtotal'), debit: shown(sub?.total_debit_minor ?? 0, currency), credit: shown(sub?.total_credit_minor ?? 0, currency) },
      };
    });
    const balanced = tb.total_debit_minor === tb.total_credit_minor;
    return {
      columns: [{ groups }],
      status: groups.length === 1 ? { ok: balanced, text: balanced ? `\u2713 ${t('Balanced')}` : t('Out of balance') } : undefined,
      note: groups.length > 1 ? t("More than one currency is present - see each currency's own subtotal above; a single combined total across different currencies would not be a real number.") : undefined,
    };
  },
  /** Assets against liabilities and equity, each a tree of categories. */
  balanceSheet: async (c, v) => {
    const bs = await getBalanceSheet(asBusinessName(c.business), asLedgerName(c.ledger), v.asOfDate || undefined, v.currency || undefined);
    const amount = (minor: number, contra: boolean) => (minor === 0 ? '' : contra ? `(${money(minor)})` : money(minor));
    const cellOf = (n: CategoryTreeNode) => ({ debit: amount(n.debit_minor, n.is_contra), credit: amount(n.credit_minor, n.is_contra) });
    const section = (title: string, nodes: CategoryTreeNode[], total: number, normal: 'debit' | 'credit', totalLabel: string): ReportGroup => {
      const tot = totalCells(total, normal);
      return { title: t(title), rows: treeRows(title, nodes, cellOf), footer: { name: t(totalLabel), ...tot.cells }, footerContra: tot.contra };
    };
    const [a, l, e] = [t('Assets'), t('Liabilities'), t('Equity')];
    return {
      columns: [
        { groups: [section('Assets', bs.assets_tree, bs.total_assets_minor, 'debit', 'Total Assets')] },
        {
          groups: [
            section('Liabilities', bs.liabilities_tree, bs.total_liabilities_minor, 'credit', 'Total Liabilities'),
            section('Equity', bs.equity_tree, bs.total_equity_minor, 'credit', 'Total Equity'),
          ],
          summary: { label: t('Total Liabilities + Equity'), value: money(bs.total_liabilities_minor + bs.total_equity_minor) },
        },
      ],
      status: { ok: bs.balanced, text: bs.balanced ? `\u2713 ${a} = ${l} + ${e}` : `${a} \u2260 ${l} + ${e}` },
    };
  },
};

// --- pivots --------------------------------------------------------------------

/** One cell of a pivot: its row and column values, and the additive
 * figures behind it (totals are sums of these). */
export interface PivotCell {
  row: string;
  col: string;
  base: Record<string, number>;
}

/** A measure a pivot shows in each cell, and how it is formatted. */
export interface Measure {
  name: string;
  label: string;
  format: 'amount' | 'quantity' | 'percent';
  /** Shown in the grand total line above the grid. */
  summary?: boolean;
}

/** A measure as configured: totalled by the cube from its Source, or
 * worked out by its Formula from the other measures' (summed) totals. */
export interface MeasureDef {
  name: string;
  source?: string;
  formula?: string;
}

/** The cells of a pivot: the cube, for the measures that have a Source.
 * A period (fromDate to toDate) applies to postings; stock is as it is now. */
export async function cube(c: Context, v: Values, rowAxis: string, colAxis: string, defs: MeasureDef[]): Promise<PivotCell[]> {
  const sources = defs.filter((d): d is MeasureDef & { source: string } => !!d.source).map((d) => ({ name: d.name, source: d.source }));
  return (await getCube(c.business, c.ledger, rowAxis, colAxis, sources, v.fromDate || undefined, v.toDate || undefined, v.currency || undefined)).map((x) => ({
    row: x.rowKey,
    col: x.colKey,
    base: x.values,
  }));
}

/** Every measure's value from summed totals: a sourced measure is its
 * total, a formula is worked out from those (no value where it divides by
 * nothing). */
export function measureValues(defs: MeasureDef[], base: Record<string, number>): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const d of defs) out[d.name] = d.formula ? evaluate(d.formula, { ...base, ...out }) : (base[d.name] ?? 0);
  return out;
}

/** Arithmetic on measure names: numbers, names, + - * / and brackets. */
export function evaluate(formula: string, names: Record<string, number | null>): number | null {
  const tokens = formula.match(/\d+(\.\d+)?|[A-Za-z_][A-Za-z0-9_]*|[-+*/()]/g) ?? [];
  let at = 0;
  const peek = () => tokens[at];
  const next = () => tokens[at++];
  function primary(): number | null {
    const tok = next();
    if (tok === '(') {
      const v = sum();
      next();
      return v;
    }
    if (tok === '-') {
      const v = primary();
      return v == null ? null : -v;
    }
    if (tok !== undefined && /^\d/.test(tok)) return Number(tok);
    return tok !== undefined ? (names[tok] ?? 0) : null;
  }
  function product(): number | null {
    let v = primary();
    while (peek() === '*' || peek() === '/') {
      const op = next();
      const r = primary();
      if (v == null || r == null) v = null;
      else if (op === '*') v = v * r;
      else v = r === 0 ? null : v / r;
    }
    return v;
  }
  function sum(): number | null {
    let v = product();
    while (peek() === '+' || peek() === '-') {
      const op = next();
      const r = product();
      v = v == null || r == null ? null : op === '+' ? v + r : v - r;
    }
    return v;
  }
  return sum();
}

/** The axes a pivot can break down by, in groups: Item and the item
 * hierarchies, Location and the location hierarchies. Two axes of the same
 * group would only repeat each other, so they never cross. Values per
 * axis, for narrowing to one. */
export interface Axes {
  groups: string[][];
  values: Record<string, string[]>;
}

export async function loadAxes(c: Context): Promise<Axes> {
  const { values, groups }: { values: Record<string, string[]>; groups: Record<string, string> } = await getAxes(c.business, c.ledger).catch(() => ({ values: { Item: [], Location: [] }, groups: {} }));
  // A hierarchy with no values here would only say "No ..." everywhere.
  const further = (side: string) => Object.keys(values).filter((k) => !['Item', 'Location'].includes(k) && groups[k] === side && values[k].length > 0);
  return { groups: [['Item', ...further('item')], ['Location', ...further('location')]], values };
}

export const sameGroup = (axes: Axes, a: string, b: string): boolean =>
  a !== 'Consolidated' && b !== 'Consolidated' && axes.groups.some((g) => g.includes(a) && g.includes(b));

// --- forms (the forms template) ----------------------------------------------
//
// A forms screen is a column of forms, each a Section of the screen's
// description with its fields: its Action saves it (an Error's message is
// shown under the form; a returned Values replaces the form's values),
// its Initial gives its first values, its Preview a line shown under it.

/** A form's first values. */
/** A party's posted invoices on one side with something outstanding:
 * reference, date and outstanding amount, and an amount to allocate. None
 * when they cannot be read: the payment can still be recorded. */
async function outstandingInvoices(c: Context, side: 'AP' | 'AR', party: string): Promise<FormRecord[]> {
  if (!party) return [];
  try {
    const { rows } = await listInvoices(asBusinessName(c.business), asLedgerName(c.ledger), side, 'manual', 500);
    const own = rows.filter((inv) => inv.counterparty === party && inv.status === 'posted');
    const withOutstanding = await Promise.all(own.map(async (inv) => ({ inv, outstanding: (await getInvoiceOutstanding(inv.id)).outstanding_minor })));
    return withOutstanding
      .filter((x) => x.outstanding > 0)
      .map(({ inv, outstanding }) => ({
        key: String(inv.id),
        title: inv.reference,
        values: { allocate: '' },
        options: {},
        cells: { reference: inv.reference, date: inv.invoice_date, outstanding: (outstanding / 100).toFixed(2) },
      }));
  } catch {
    return [];
  }
}

/** A payment to a provider (AP) or a receipt from a customer (AR): staged
 * and posted, then each allocation (allocations, as JSON) to an invoice
 * made after it, each with its own reference. */
async function recordSettlement(c: Context, v: Values, side: 'AP' | 'AR'): Promise<Values> {
  const isPayment = side === 'AP';
  const reference = (v.reference ?? '').trim();
  const party = v.party ?? '';
  if (!reference || !party || !v.amount) throw new Invalid(t(isPayment ? 'Reference, provider, and amount are all required.' : 'Reference, customer, and amount are all required.'));
  const amount_minor = parseMinorUnits(v.amount);
  const allocations = (JSON.parse(v.allocations || '[]') as { key: string; values: Values }[])
    .map((r) => ({ invoiceId: Number(r.key), minor: parseMinorUnits(r.values.allocate || '0') || 0 }))
    .filter((a) => a.minor > 0);
  const allocated = allocations.reduce((sum, a) => sum + a.minor, 0);
  if (allocated > amount_minor) throw new Invalid(t(isPayment ? 'More is allocated to invoices than is being paid.' : 'More is allocated to invoices than is being received.'));
  const business = asBusinessName(c.business);
  const ledger = asLedgerName(c.ledger);
  const transdate = v.transdate || todayIsoDate();
  const description = v.description || undefined;
  if (isPayment) {
    await stageAPPayment({ reference, business, ledger, vendor: asProviderName(party), amount_minor, transdate, description });
    await postAPPayment(reference, business, ledger);
  } else {
    await stageARReceipt({ reference, business, ledger, customer: asCustomerName(party), amount_minor, transdate, description });
    await postARReceipt(reference, business, ledger);
  }
  for (const a of allocations) await allocatePaymentToInvoice(a.invoiceId, `${reference}-alloc-${a.invoiceId}`, a.minor, transdate, 'Cash and Bank');
  return { message: `${t(isPayment ? 'Payment recorded.' : 'Receipt recorded.')} ${reference}` };
}

export const formInitials: Record<string, () => Values> = {
  /** A new location: Retail, in the browser's own time zone. */
  newLocation: () => ({ name: '', city: '', locationType: 'Retail', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
  /** A new business: this year's financial year, from 1 July, annual. */
  newBusiness: () => ({ financialYear: '2026-27', financialYearStart: `${new Date().getFullYear()}-07-01`, businessType: 'Sole Trader', prototype: 'English', reportingFrequency: 'annual' }),
  /** A new location of the business structure: Retail. */
  structureLocation: () => ({ locationType: 'Retail' }),
  /** A payment or receipt: today. */
  settlement: () => ({ transdate: todayIsoDate() }),
  /** Closing through today. */
  closeThrough: () => ({ throughDate: new Date().toISOString().slice(0, 10) }),
  /** The user's page size. */
  pageSize: () => ({ pageSize: String(auth.current?.user.page_size ?? 20) }),
  /** The user's number and date formats. */
  formats: () => ({ numberFormat: auth.current?.user.number_format ?? '1 000.00', dateFormat: auth.current?.user.date_format ?? 'dd/mm/yyyy' }),
};

/** A form's saving. */
/** Asks before something that cannot be undone: a confirm dialog (the
 * terminal UI shows the same dialog, docs/tui-design.md). */
const confirmed = (question: string) => window.confirm(question);

export const formActions: Record<string, (c: Context, v: Values) => Promise<Values | void>> = {
  /** Deletes the org chart's box picked (picked, of the kind pickedKind),
   * after asking: a location, a value of the location hierarchy shown
   * (hierarchy) or a department. An employee is not deleted here. */
  deleteOrgBox: async (c, v) => {
    const kind = v.pickedKind ?? '';
    if (!v.picked || !['location', 'division', 'department'].includes(kind)) return;
    if (!confirmed(`${t('Delete this? It cannot be undone.')}\n\n${t(v.picked)}`)) return;
    if (kind === 'location') await deleteLocation(v.picked, c.business);
    else if (kind === 'division') await deleteHierarchyValue(c.business, v.hierarchy, v.picked);
    else await deleteDepartment(v.picked, c.business);
    return { picked: '', pickedKind: '' };
  },
  /** Moves the org chart's box picked (picked): a location or a value
   * within a value of the location hierarchy shown (hierarchy), or out of
   * any; an employee into a department, or out of any (destination). */
  moveOrgBox: async (_c, v) => {
    if (v.pickedKind === 'employee') {
      if (v.destination) await setEmployeeDepartment(v.picked, v.destination);
      else await deleteEmployeeDepartment(v.picked);
    } else {
      if (v.destination === v.picked) throw new Error(t('A value cannot be within itself.'));
      if (v.destination) await setHierarchyTag(v.picked, v.hierarchy, v.destination);
      else await deleteHierarchyTag(v.picked, v.hierarchy);
    }
    return { message: t('Saved.') };
  },
  /** Sets whom the employee picked (picked) reports to (manager), or no one. */
  setPickedManager: async (_c, v) => {
    if (v.manager) await setEmployeeManager(v.picked, v.manager);
    else await deleteEmployeeManager(v.picked);
    return { message: t('Saved.') };
  },
  /** Creates a location (name, city, locationType and optional bottle
   * and carton capacities) in the browser's own time zone. */
  createStructureLocation: async (c, v) => {
    const name = v.name?.trim() ?? '';
    if (!name) throw new Error(t('Enter a name.'));
    const capacity = (x: string | undefined) => (x?.trim() && Number.isFinite(Number(x)) ? Number(x) : null);
    await createLocation(name, c.business, {
      city: v.city?.trim() ?? '',
      location_type: v.locationType || 'Retail',
      is_billing_address: false,
      bottle_capacity: capacity(v.bottleCapacity),
      carton_capacity: capacity(v.cartonCapacity),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    return { message: t('Saved.') };
  },
  /** Adds a department (departmentName) to the business. */
  addDepartment: async (c, v) => {
    const name = v.departmentName?.trim() ?? '';
    if (!name) throw new Error(t('Enter a name.'));
    await createDepartment(c.business, name);
    return { message: t('Saved.') };
  },
  /** Adds an item hierarchy (itemHierarchyName), empty or from a
   * prototype (itemStartFrom), and shows it. */
  addStructureItemHierarchy: async (c, v) => {
    const name = v.itemHierarchyName?.trim() ?? '';
    if (!name) throw new Error(t('Enter a name.'));
    if (v.itemStartFrom) await createHierarchyFromPrototype(c.business, v.itemStartFrom, name);
    else await createHierarchy(c.business, name, 'Items');
    return { itemHierarchy: name, pickedValue: '', pickedValueKind: '' };
  },
  /** Adds a value (name) to the item hierarchy shown (itemHierarchy),
   * within another (parent, or group) or at the top. */
  addItemValue: async (c, v) => {
    const name = v.name?.trim() ?? '';
    if (!name) throw new Error(t('Enter a name.'));
    if (!v.itemHierarchy) throw new Error(t('Select a hierarchy first.'));
    await createHierarchyValue(c.business, v.itemHierarchy, name, v.parent || v.group || undefined);
    return { message: t('Saved.') };
  },
  /** Deletes the item hierarchy's value picked (pickedValue), after asking. */
  deleteItemValue: async (c, v) => {
    if (!v.pickedValue || !confirmed(`${t('Delete this? It cannot be undone.')}\n\n${t(v.pickedValue)}`)) return;
    await deleteHierarchyValue(c.business, v.itemHierarchy, v.pickedValue);
    return { pickedValue: '', pickedValueKind: '', pickedValueGroup: '', pickedValueMember: '' };
  },
  /** Moves the item hierarchy's value picked (pickedValue) within another
   * value (itemMoveTarget), or to the top. */
  moveItemValue: async (_c, v) => {
    if (v.itemMoveTarget === v.pickedValue) throw new Error(t('A value cannot be within itself.'));
    if (v.itemMoveTarget) await setHierarchyTag(v.pickedValue, v.itemHierarchy, v.itemMoveTarget);
    else await deleteHierarchyTag(v.pickedValue, v.itemHierarchy);
    return { message: t('Saved.') };
  },
  /** Adds a hierarchy (anyHierarchyName) of items or of locations (of). */
  addAnyHierarchy: async (c, v) => {
    const name = v.anyHierarchyName?.trim() ?? '';
    if (!name) throw new Error(t('Enter a name.'));
    await createHierarchy(c.business, name, v.of === 'Locations' ? 'Locations' : 'Items');
    return { message: t('Saved.') };
  },
  /** Adds a value (name) to a hierarchy (group, or parent). */
  addHierarchyValueTo: async (c, v) => {
    const name = v.name?.trim() ?? '';
    const hierarchy = v.group || v.parent || '';
    if (!name) throw new Error(t('Enter a name.'));
    if (!hierarchy) throw new Error(t('Select a hierarchy first.'));
    await createHierarchyValue(c.business, hierarchy, name);
    return { message: t('Saved.') };
  },
  /** Deletes the hierarchy or value picked (node, nodeKind group or
   * member of nodeGroup), after asking. */
  deleteHierarchyNode: async (c, v) => {
    if (!v.node || !confirmed(`${t('Delete this? It cannot be undone.')}\n\n${t(v.node)}`)) return;
    if (v.nodeKind === 'group') await deleteHierarchy(c.business, v.node);
    else await deleteHierarchyValue(c.business, v.nodeGroup, v.node);
    return { node: '', nodeKind: '', nodeGroup: '', nodeMember: '' };
  },
  /** Pays a provider (party): the payment staged and posted, then
   * allocated to their invoices as the allocations table says. */
  recordPayment: (c, v) => recordSettlement(c, v, 'AP'),
  /** Records a customer's (party) receipt, as recordPayment. */
  recordReceipt: (c, v) => recordSettlement(c, v, 'AR'),
  /** Adds a value (name) to a location hierarchy (hierarchy), within
   * another (parent) or at the top; it belongs to the business. */
  addOrgGroup: async (c, v) => {
    const name = v.name?.trim() ?? '';
    if (!name) throw new Error(t('Enter a name.'));
    await createHierarchyValue(c.business, v.hierarchy, name, v.parent || undefined);
    await setEntityRelationship(name, 'Belongs To Business', c.business);
  },
  /** Adds a location (name, its city extra) in a value (group) of a
   * location hierarchy (hierarchy): Retail, in the browser's time zone. */
  addOrgLocation: async (c, v) => {
    const name = v.name?.trim() ?? '';
    const city = v.extra?.trim() ?? '';
    if (!name || !city) throw new Error(t('Location name and city are both required.'));
    await createEntity({ name, parentId: await locationsRootId(c.business) });
    await saveLocation(name, { city, location_type: 'Retail', is_billing_address: false, bottle_capacity: null, carton_capacity: null, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }, c.business);
    if (v.group) {
      await setEntityRelationship(name, 'Belongs To Group', v.group);
      if (v.hierarchy) await setHierarchyTag(name, v.hierarchy, v.group);
    }
  },
  /** Adds an employee (name) filed under a location (member). */
  addEmployeeAt: async (_c, v) => {
    const name = v.name?.trim() ?? '';
    if (!name) throw new Error(t('Enter a name.'));
    await createEmployeeContact(name, v.member);
  },
  /** Deletes what is picked (picked), after asking. */
  deleteOrgPicked: async (_c, v) => {
    if (!v.picked || !confirmed(`${t('Delete this? It cannot be undone.')}\n\n${t(v.picked)}`)) return;
    const target = (await getEntityTree()).find((e) => e.name === v.picked);
    if (!target) throw new Error(`${t('No real entity named')} \u201c${v.picked}\u201d.`);
    await revokeEntity(target.id);
    return { picked: '', pickedKind: '', pickedGroup: '', pickedMember: '', moving: '' };
  },
  /** Shows the move form. */
  startMoving: async () => ({ moving: 'yes' }),
  /** Moves the value or location picked (picked) within another value
   * (moveTarget) of the hierarchy shown (hierarchy), or out of any. */
  moveOrgPicked: async (_c, v) => {
    if (v.moveTarget === v.picked) throw new Error(t('A value cannot be within itself.'));
    if (v.moveTarget) await setHierarchyTag(v.picked, v.hierarchy, v.moveTarget);
    else await deleteHierarchyTag(v.picked, v.hierarchy);
    if (v.pickedKind === 'member') await setEntityRelationship(v.picked, 'Belongs To Group', v.moveTarget || v.picked);
    return { moving: '', pickedGroup: v.moveTarget ?? '' };
  },
  /** Adds a location hierarchy (hierarchyName), empty or from a
   * prototype (startFrom), and shows it. */
  addLocationHierarchy: async (c, v) => {
    const name = v.hierarchyName?.trim() ?? '';
    if (!name) throw new Error(t('Enter a name.'));
    if (v.startFrom) await createHierarchyFromPrototype(c.business, v.startFrom, name);
    else await createHierarchy(c.business, name, 'Locations');
    return { hierarchy: name, picked: '', pickedKind: '' };
  },
  /** Saves the location picked (picked): its city, type and open hours. */
  saveOrgLocation: async (c, v) => {
    const loc = await getLocationByName(v.picked);
    await saveLocation(v.picked, { city: v.city, location_type: v.locationType, is_billing_address: loc.is_billing_address, bottle_capacity: loc.bottle_capacity, carton_capacity: loc.carton_capacity, timezone: loc.timezone }, c.business);
    await setLocationOpenHours(asLocationName(v.picked), weeklyLines(v.openHours).map((h) => ({ day: h.day, opens_at: h.from_time, closes_at: h.to_time })));
    return { message: 'Saved.' };
  },
  /** Tags the location picked (picked) with a value (value) of another of
   * the business's location hierarchies (key), or untags it. */
  saveLocationTag: async (_c, v) => {
    if (v.value) await setHierarchyTag(v.picked, v.key, v.value);
    else await deleteHierarchyTag(v.picked, v.key);
  },
  /** Saves the employee picked (picked): a wage or a salary (giving one
   * clears the other) and the weekly schedule at the location filed under
   * (pickedMember). */
  saveOrgEmployee: async (_c, v) => {
    const minor = (x: string | undefined) => (x ? Math.round(Number(x) * 100) : null);
    const wage = minor(v.wage);
    await setContact(v.picked, { wage_minor_per_hour: wage, salary_minor_per_year: wage == null ? minor(v.salary) : null });
    if (v.pickedMember) await setEmployeeSchedule(asEmployeeName(v.picked), asLocationName(v.pickedMember), weeklyLines(v.schedule).map((x) => ({ day: x.day, starts_at: x.from_time, ends_at: x.to_time })));
    return { message: 'Saved.' };
  },
  /** Saves the employee's (picked) weekly schedule (schedule) at another
   * location: the one chosen (otherLocation), or a new one (newLocation). */
  saveOtherSchedule: async (_c, v) => {
    const location = v.otherLocation === '+' ? v.newLocation : v.otherLocation;
    if (!location) throw new Error(t('Pick a location.'));
    await setEmployeeSchedule(asEmployeeName(v.picked), asLocationName(location), weeklyLines(v.schedule).map((x) => ({ day: x.day, starts_at: x.from_time, ends_at: x.to_time })));
    return { otherLocation: location };
  },
  /** Adds an item (name) in a value (group) of an item hierarchy
   * (hierarchy), or in none, and picks it. */
  addItem: async (c, v) => {
    const name = v.name?.trim() ?? '';
    if (!name) throw new Error(t('Enter a name.'));
    const parentId = await itemsRootId(c.business);
    await createEntity({ name, parentId });
    await setItem(name, { description: null, unit_of_measure: null, upc: null });
    if (v.group) await setHierarchyTag(name, v.hierarchy, v.group);
    return { picked: name, pickedKind: 'member', pickedGroup: v.group ?? '' };
  },
  /** Adds a value (name) to an item hierarchy (hierarchy), within another
   * (parent) or at the top. */
  addItemGroup: async (c, v) => {
    const name = v.name?.trim() ?? '';
    if (!name) throw new Error(t('Enter a name.'));
    await createHierarchyValue(c.business, v.hierarchy, name, v.parent || undefined);
  },
  /** Deletes the item or value picked (picked, pickedKind), after asking;
   * a value only once nothing is in it. */
  deletePicked: async (c, v) => {
    if (!v.picked || !confirmed(`${t(v.pickedKind === 'group' ? 'Delete this group? This cannot be undone.' : 'Delete this item? This cannot be undone.')}\n\n${t(v.picked)}`)) return;
    if (v.pickedKind === 'group') await deleteHierarchyValue(c.business, v.hierarchy, v.picked);
    else {
      const target = (await getEntityTree(c.business)).find((e) => e.name === v.picked);
      if (!target) throw new Error(`${t('No real entity named')} \u201c${v.picked}\u201d.`);
      await revokeEntity(target.id);
    }
    return { picked: '', pickedKind: '', pickedGroup: '' };
  },
  /** Adds an item hierarchy (hierarchyName) and shows it. */
  addItemHierarchy: async (c, v) => {
    const name = v.hierarchyName?.trim() ?? '';
    if (!name) throw new Error(t('Enter a name.'));
    await createHierarchy(c.business, name, 'Items');
    return { hierarchy: name, picked: '', pickedKind: '', pickedGroup: '' };
  },
  /** Saves the item picked (picked): its description, unit and UPC. */
  saveItemDetails: async (_c, v) => {
    await setItem(v.picked, { description: v.description || null, unit_of_measure: v.unit || null, upc: v.upc || null });
    return { message: `${t(v.picked)} \u2014 ${t('Saved.')}` };
  },
  /** Adds a source of the item picked (picked): its provider, manufacturer,
   * SKU, UPC, price and currency, package quantity, and whether (and why)
   * it is preferred. */
  addItemSource: async (_c, v) => {
    if (!v.picked || !v.provider) throw new Error(t('A provider is required.'));
    await addOrUpdateItemSource(asItemName(v.picked), {
      manufacturerName: v.manufacturer || null,
      vendorName: asProviderName(v.provider),
      vendorSku: v.sku || null,
      vendorUpc: v.sourceUpc || null,
      priceMinor: v.price ? Math.round(Math.abs(Number(v.price)) * 100) : null,
      currency: v.currency?.trim().toUpperCase() || null,
      packageQuantity: v.packageQuantity ? Math.round(Math.abs(Number(v.packageQuantity))) : null,
      isPreferred: v.preferred === 'yes',
      preferenceNotes: v.notes || null,
    });
    return { manufacturer: '', provider: '', sku: '', sourceUpc: '', price: '', currency: '', packageQuantity: '', preferred: '', notes: '' };
  },
  /** Removes an item source (key: its id). */
  removeItemSource: async (_c, v) => {
    await deleteItemSource(Number(v.key));
  },
  /** Receives a quantity of the item picked (picked) at a location
   * (receiveLocation), into a storage value (storageValue) of a hierarchy
   * (storageHierarchy) when one is given: the stock first, then its value
   * (receiveIntoStorageLines). */
  receiveIntoStorage: async (c, v) => {
    if (!v.picked || !v.receiveLocation || !v.receiveQuantity) throw new Error(t('Pick a location and a quantity.'));
    const business = asBusinessName(c.business);
    const ledger = asLedgerName(c.ledger);
    const quantity = Number(v.receiveQuantity);
    const stored = v.storageHierarchy && v.storageValue;
    const combinationValues = stored ? [v.storageValue] : undefined;
    const combinationShape: [string, string][] | undefined = stored ? [[v.storageHierarchy, v.storageHierarchy]] : undefined;
    const reference = freshReference(`RECEIVE-${v.picked}`);
    await receiveIntoStorageStock(asLocationName(v.receiveLocation), { business, ledger, reference, itemName: asItemName(v.picked), quantity, combinationValues, combinationShape });
    const resolved = await resolveReceiveAccounts({ business, itemName: asItemName(v.picked), combinationValues, combinationShape });
    const lines = receiveIntoStorageLines({ quantity, resolved });
    if (lines.length > 0) {
      const valueReference = `${reference}-VALUE`;
      for (const line of lines) await stageLine({ reference: valueReference, business, ledger, account: asAccountName(line.account), amount_minor: line.amount_minor });
      await postJournalEntry(valueReference, business, ledger);
    }
    return { message: t('Stock received.'), receiveQuantity: '' };
  },
  /** Adds a component (component, quantity, unit) to the Bill of
   * Materials of the item picked (picked). */
  addBomComponent: async (c, v) => {
    if (!v.picked || !v.component || !v.componentQuantity) throw new Error(t('Pick a component and a quantity.'));
    await setBomComponent(v.picked, c.business, v.component, parseFloat(v.componentQuantity), v.componentUnit || 'ml');
    return { component: '', componentQuantity: '', componentUnit: v.componentUnit || 'ml' };
  },
  /** Removes a component (key) from the Bill of Materials of the item
   * picked (picked). */
  removeBomComponent: async (_c, v) => {
    await deleteBomComponent(v.picked, v.key);
  },
  /** Creates a location (name, city, locationType, timezone) and chooses it. */
  createLocationNamed: async (c, v) => {
    const name = v.name?.trim() ?? '';
    const city = v.city?.trim() ?? '';
    if (!name || !city) throw new Error(t('Location name and city are both required.'));
    await createLocation(name, c.business, { city, location_type: v.locationType || 'Retail', is_billing_address: false, bottle_capacity: null, carton_capacity: null, timezone: v.timezone || 'UTC' });
    return { location: name, inserting: '' };
  },
  /** Adds a location type (newType), chosen in the forms it goes into. */
  addLocationType: async (_c, v) => {
    const name = v.newType?.trim() ?? '';
    if (!name) throw new Error(t('Enter a name.'));
    await createLocationType(name);
    return { locationType: name };
  },
  /** Saves the location chosen (location): its type, time zone, city and
   * capacities; a refrigerated capacity creates its refrigerated section
   * when it has none yet, or saves it. */
  saveLocationDetails: async (c, v) => {
    const num = (x: string | undefined) => (x ? Number(x) : null);
    await saveLocation(v.location, { city: v.city, location_type: v.locationType, is_billing_address: false, bottle_capacity: num(v.bottleCapacity), carton_capacity: num(v.cartonCapacity), timezone: v.timezone }, c.business);
    if (v.locationType === 'Retail') {
      const coldName = `${v.location}${COLD_SUFFIX}`;
      const all = await ownLocations(c.business);
      const cold = all.find((l) => l.name === coldName);
      if (cold || v.coldBottleCapacity || v.coldCartonCapacity) {
        if (!cold) {
          const tree = await getEntityTree();
          const biz = tree.find((e) => e.name === c.business);
          const parentId = tree.find((e) => e.name === 'Locations' && e.parent_id === biz?.id)?.id;
          await createEntity({ name: coldName, parentId });
        }
        await saveLocation(coldName, { city: v.city, location_type: 'Retail', is_billing_address: false, bottle_capacity: num(v.coldBottleCapacity), carton_capacity: num(v.coldCartonCapacity), timezone: v.timezone }, c.business);
      }
    }
    return { message: 'Saved.' };
  },
  /** Deletes the location chosen (location), after asking. */
  deleteLocation: async (c, v) => {
    if (!v.location || !confirmed(`${t('Delete this location? This cannot be undone.')}\n\n${t(v.location)}`)) return;
    await deleteLocation(v.location, c.business);
    return { location: '', message: `${t(v.location)} ${t('deleted.')}` };
  },
  /** Nominates a further currency (currencyCode) the location chosen
   * (location) trades in. */
  nominateLocationCurrency: async (_c, v) => {
    const code = v.currencyCode?.trim().toUpperCase() ?? '';
    if (!code) throw new Error(t('Enter a currency code.'));
    await nominateLocationCurrency(v.location, code);
    return { message: 'Saved.' };
  },
  /** Opens containers of an item (item) at the location chosen
   * (location): cartonsOpened of a hierarchy's (hierarchy) container
   * value (containerValue) become unitsProduced of its unit value
   * (unitValue): two space movements, and the item's value moved with
   * them (openContainerLines). */
  openContainer: async (c, v) => {
    if (!v.location || !v.item || !v.hierarchy || !v.containerValue || !v.unitValue) throw new Error(t('Fill in the item, the hierarchy and both values.'));
    const business = asBusinessName(c.business);
    const ledger = asLedgerName(c.ledger);
    const resolved = await resolveOpenContainerAccounts({ business: c.business, location: v.location, item: v.item, definitionDimensions: [[v.hierarchy, v.hierarchy]], containerValues: [v.containerValue], unitValues: [v.unitValue] });
    const built = openContainerLines({ cartonsOpened: Number(v.cartonsOpened) || 1, unitsProduced: Number(v.unitsProduced) || 0, ...resolved });
    const reference = freshReference('STORAGE-OPEN');
    for (const line of built.spaceLines) await stageLine({ reference, business, ledger, account: asAccountName(line.account), accountId: line.accountId, amount_minor: line.amount_minor });
    await postJournalEntry(reference, business, ledger);
    if (built.valueLines.length > 0) {
      const valueReference = `${reference}-ITEM-VALUE`;
      for (const line of built.valueLines) await stageLine({ reference: valueReference, business, ledger, account: asAccountName(line.account), accountId: line.accountId, amount_minor: line.amount_minor });
      await postJournalEntry(valueReference, business, ledger);
    }
    return { message: t('Container opened.') };
  },
  /** Converts storage at the location chosen (location): convertQuantity
   * of a hierarchy's (convertHierarchy) value convertFrom into convertTo. */
  convertStorage: async (c, v) => {
    if (!v.location || !v.convertHierarchy || !v.convertFrom || !v.convertTo) throw new Error(t('Fill in the hierarchy and both values.'));
    await convertStorageSpace({ business: c.business, ledger: c.ledger, itemName: v.location, definitionDimensions: [[v.convertHierarchy, v.convertHierarchy]], fromValues: [v.convertFrom], toValues: [v.convertTo], quantity: Number(v.convertQuantity) || 0 });
    return { message: t('Storage converted.') };
  },
  /** Completes a POS sale at a store (location), on a terminal
   * (terminal), of the cart (cart, as JSON): for cash (sale) paid by
   * paymentMethod with cashTendered, or on account to a customer. */
  completePosSale: async (c, v) => {
    if (!v.location) throw new Error(t('Pick a store first.'));
    const rows = JSON.parse(v.cart || '[]') as Values[];
    const onAccount = v.sale === 'account';
    const method = v.paymentMethod || 'cash';
    const result = await completePosSale({
      business: asBusinessName(c.business),
      ledger: asLedgerName(c.ledger),
      locationName: asLocationName(v.location),
      customerName: asCustomerName(onAccount ? v.customer || 'Cash' : 'Cash'),
      lines: rows.map((r) => ({ itemName: asItemName(r.item), quantity: Number(r.quantity || 0), unitPriceMinor: r.unitPrice ? parseMinorUnits(r.unitPrice) : undefined, taxMinor: r.tax ? parseMinorUnits(r.tax) : 0 })),
      taxAccount: asAccountName('Sales Tax Payable'),
      paymentMethod: onAccount ? undefined : method,
      cashTenderedMinor: onAccount || method !== 'cash' ? undefined : v.cashTendered ? parseMinorUnits(v.cashTendered) : 0,
      terminalName: v.terminal || undefined,
      paidIn: v.paidIn || undefined,
    });
    return {
      message: `${t('Sale complete')} \u2014 ${result.reference}: ${t('Total')} ${amount(result.totalMinor)}${result.changeDueMinor > 0 ? `, ${t('Change due:')} ${amount(result.changeDueMinor)}` : ''}`,
      cashTendered: '',
    };
  },
  /** Adds a POS terminal (terminalName, its currency terminalCurrency)
   * to the store chosen (location), and chooses it. */
  addPosTerminal: async (c, v) => {
    if (!v.location || !v.terminalName?.trim()) throw new Error(t('Terminal name') + ': ' + t('Enter a name.'));
    await createPosTerminal(v.location, v.terminalName.trim(), v.terminalCurrency?.trim() || undefined, asBusinessName(c.business));
    return { terminal: v.terminalName.trim() };
  },
  /** A currency's buy and sell rates in another, typed to four decimal
   * places (1.3600); a blank rate leaves that side as it is. */
  setExchangeRate: async (c, v) => {
    const from = (v.fromCurrency ?? '').trim().toUpperCase();
    const to = (v.toCurrency ?? '').trim().toUpperCase();
    if (!from || !to) throw new Error(t('Name both currencies.'));
    const rate = (x?: string) => (x && x.trim() ? Math.round(Number(x) * 10000) : undefined);
    await setCurrencyExchangeRate(asBusinessName(c.business), from, to, rate(v.buyRate), rate(v.sellRate));
  },
  /** A currency bought like any item: how much of it, and its total in the home currency. */
  buyCurrency: async (c, v) => {
    const currency = (v.buyCurrency ?? '').trim().toUpperCase();
    if (!currency) throw new Error(t('Name the currency.'));
    await buyCurrency(asBusinessName(c.business), asLedgerName(c.ledger), currency, parseMinorUnits(v.buyQuantity ?? '', currency), parseMinorUnits(v.buyTotal ?? ''), v.buyDate);
  },
  /** Records a foreign currency the business trades in (currency); it
   * opens no bank account. */
  addCurrency: async (c, v) => {
    const code = await addBusinessCurrency(asBusinessName(c.business), (v.currency ?? '').trim());
    return { message: `${t('Added.')} ${code}` };
  },
  /** Opens a job (jobName) for a customer (jobCustomer), and chooses it. */
  /** Adds a catalog entry or changes one (catalogName): goods or a
   * service (catalogKind, for a new one), its group (catalogGroup, a
   * value of the hierarchy chosen, groupedBy), unit, barcode and price;
   * a blank field is left as it is. */
  saveCatalogEntry: async (c, v) => {
    const name = (v.catalogName ?? '').trim();
    if (!name) throw new Invalid(t('Enter the name.'));
    const price = (v.catalogPrice ?? '').trim();
    await saveCatalogItem(asBusinessName(c.business), v.groupedBy ?? '', name, v.catalogKind === 'service' ? 'service' : 'goods', (v.catalogGroup ?? '').trim(), (v.catalogUnit ?? '').trim(), (v.catalogBarcode ?? '').trim(), price ? parseMinorUnits(price) : null);
    return { message: `${t('Saved.')} ${name}` };
  },
  /** The entry a barcode (lookupBarcode) belongs to. */
  lookUpBarcode: async (c, v) => {
    const code = (v.lookupBarcode ?? '').trim();
    if (!code) throw new Invalid(t('Enter the barcode.'));
    const e = await findByBarcode(asBusinessName(c.business), code);
    return { message: `${e.name}${e.price_minor !== null ? ` \u2014 ${amount(e.price_minor)}` : ''}` };
  },
  openJob: async (c, v) => {
    const name = (v.jobName ?? '').trim();
    if (!name) throw new Invalid(t('Enter the job\'s name.'));
    await createJob(asBusinessName(c.business), name, (v.jobCustomer ?? '').trim());
    return { job: name, message: `${t('Opened.')} ${name}` };
  },
  /** A stores card for the job chosen (job): an item (cardItem) issued
   * from a location (cardLocation), a quantity, a reference and a date. */
  issueStores: async (c, v) => {
    if (!v.job) throw new Invalid(t('Choose the job first.'));
    if (!v.storesReference?.trim() || !v.cardItem || !v.cardLocation || !(Number(v.cardQuantity) > 0)) throw new Invalid(t('Enter the reference, item, location and quantity.'));
    const cost = await issueToJob(asBusinessName(c.business), asLedgerName(c.ledger), v.job, v.storesReference.trim(), v.cardItem, v.cardLocation, Number(v.cardQuantity), v.storesDate || todayIsoDate());
    return { message: `${t('Issued.')} ${amount(cost)}` };
  },
  /** A time card for the job chosen (job): an employee's (cardEmployee)
   * hours, a reference and a date. */
  bookTime: async (c, v) => {
    if (!v.job) throw new Invalid(t('Choose the job first.'));
    if (!v.timeReference?.trim() || !v.cardEmployee || !(Number(v.cardHours) > 0)) throw new Invalid(t('Enter the reference, employee and hours.'));
    const cost = await bookTimeToJob(asBusinessName(c.business), asLedgerName(c.ledger), v.job, v.timeReference.trim(), v.cardEmployee, Number(v.cardHours), v.timeDate || todayIsoDate());
    return { message: `${t('Booked.')} ${amount(cost)}` };
  },
  /** Closes the job chosen (job): its cost to Job Costs. */
  closeJob: async (c, v) => {
    if (!v.job) throw new Invalid(t('Choose the job first.'));
    const cost = await closeJob(asBusinessName(c.business), asLedgerName(c.ledger), v.job, todayIsoDate());
    return { message: `${t('Closed.')} ${v.job}: ${amount(cost)}` };
  },
  /** Ships the dispatch chosen (dispatch) with a carrier, tracking
   * number, date (shipped) and the freight paid (freight). */
  shipDispatch: async (c, v) => {
    if (!v.dispatch || !v.carrier?.trim()) throw new Invalid(t('Choose the dispatch and enter its carrier.'));
    await recordShipment(asBusinessName(c.business), asLedgerName(c.ledger), v.dispatch, v.carrier.trim(), (v.tracking ?? '').trim(), v.shipped || todayIsoDate(), v.freight?.trim() ? parseMinorUnits(v.freight) : undefined);
    return { message: `${t('Shipped.')} ${v.dispatch}` };
  },
  /** Records the shipment chosen (key: its dispatch) delivered today. */
  markDelivered: async (c, v) => {
    await markDelivered(asBusinessName(c.business), v.key, todayIsoDate());
  },
  /** Adds a tax rate, or changes one of that name (taxName): its rate as
   * a percentage (taxPercent, e.g. 10 or 7.25) and its jurisdiction. */
  addTaxRate: async (c, v) => {
    const name = (v.taxName ?? '').trim();
    const percent = Number((v.taxPercent ?? '').replace('%', '').trim());
    if (!name || v.taxPercent === undefined || v.taxPercent.trim() === '' || !Number.isFinite(percent)) throw new Invalid(t('Enter the tax\'s name and its rate as a percentage.'));
    const account = await setTaxRate(asBusinessName(c.business), name, Math.round(percent * 100), v.jurisdiction ?? '');
    return { message: `${t('Saved.')} ${name} \u2014 ${account}` };
  },
  /** Removes the tax rate chosen (key: its name) from the list. */
  removeTaxRate: async (c, v) => {
    await removeTaxRate(asBusinessName(c.business), v.key);
  },
  /** Puts a customer's or provider's account (contact) in a currency
   * (contactCurrency): its invoices, receipts and payments are then in it. */
  setContactCurrency: async (c, v) => {
    if (!v.contact) throw new Invalid(t('Choose the customer or provider.'));
    await setContactCurrency(asBusinessName(c.business), v.contact, v.contactCurrency ?? '');
    return { message: `${t('Saved.')} ${v.contact}: ${v.contactCurrency}` };
  },
  /** Opens a bank account (bankName) in a currency (bankCurrency, the
   * home currency when none), with its routing detail and number. */
  addBankAccount: async (c, v) => {
    if (!v.bankName?.trim()) throw new Invalid(t('Enter the bank account\'s name.'));
    const account = await addBankAccount(asBusinessName(c.business), v.bankName.trim(), v.bankCurrency ?? '', (v.routingDetail ?? '').trim(), (v.accountNumber ?? '').trim());
    return { message: `${t('Added.')} ${account}` };
  },
  /** A currency sold like any item, from what was bought first. */
  sellCurrency: async (c, v) => {
    const currency = (v.sellCurrency ?? '').trim().toUpperCase();
    if (!currency) throw new Error(t('Name the currency.'));
    await sellCurrency(asBusinessName(c.business), asLedgerName(c.ledger), currency, parseMinorUnits(v.sellQuantity ?? '', currency), parseMinorUnits(v.sellTotal ?? ''), v.sellDate);
  },
  /** Approves a staged entry (key: its reference): posts it. */
  postStagedEntry: async (c, v) => {
    await postJournalEntry(v.key, asBusinessName(c.business), asLedgerName(c.ledger));
  },
  /** Discards a staged entry (key: its reference), posting nothing. */
  discardStagedEntry: async (c, v) => {
    await discardStagedEntry(v.key, asBusinessName(c.business), asLedgerName(c.ledger));
  },
  /** Approves a draft purchase invoice (key: its id): posts it to the
   * expense account (expenseAccount) and the tax account (taxAccount,
   * Sales Tax Payable when none is given). */
  approvePayable: async (_c, v) => {
    if (!v.expenseAccount) throw new Error(t('Choose the expense account first.'));
    await postInvoiceById(Number(v.key), v.expenseAccount, (v.taxAccount ?? '').trim() || 'Sales Tax Payable');
  },
  /** Discards a draft purchase invoice (key: its id): void, never posted. */
  discardPayable: async (_c, v) => {
    await discardDraftInvoice(Number(v.key));
  },
  /** Stages a payment to a provider (party) for a second person to
   * approve: reference, amount, date and description. Nothing is posted. */
  stagePayment: async (c, v) => {
    const reference = (v.reference ?? '').trim();
    if (!reference || !v.party || !v.amount) throw new Invalid(t('Reference, provider, and amount are all required.'));
    await stageAPPayment({ reference, business: asBusinessName(c.business), ledger: asLedgerName(c.ledger), vendor: asProviderName(v.party), amount_minor: parseMinorUnits(v.amount), transdate: v.transdate || todayIsoDate(), description: v.description || undefined });
    return { message: `${t('Staged for approval.')} ${reference}` };
  },
  /** Approves a customer's self-registration (key: the customer). */
  approveCustomer: async (_c, v) => {
    await verifyCustomer(v.key, true);
  },
  /** Rejects a customer's self-registration (key: the customer). */
  rejectCustomer: async (_c, v) => {
    await verifyCustomer(v.key, false);
  },
  /** Saves an entity's name, parent, relation and account number (key:
   * its id), asking first when its parent changes. */
  saveEntity: async (_c, v) => {
    const es = await getEntityTree();
    const e = es.find((x) => String(x.id) === v.key);
    if (!e) return;
    const before = e.parent_id == null ? '' : es.find((x) => x.id === e.parent_id)?.name ?? '';
    if ((v.parent ?? '') !== before && !confirmed(`${t('Move this entity to a new parent? Everything reported under its old parent will no longer include it.')}\n\n${before || '\u2014'} \u2192 ${v.parent || '\u2014'}`)) return;
    await supersedeEntity(e.id, { name: v.name, parent: v.parent || null, relation: v.relation || null, accountnumber: v.accountNumber || null });
    return { message: 'Saved.' };
  },
  /** Saves an entity's email and payment terms (key: its id); its
   * addresses and phones are saved as they are edited. */
  saveEntityContact: async (_c, v) => {
    const e = (await getEntityTree()).find((x) => String(x.id) === v.key);
    if (!e) return;
    const contact = await getContact(e.name).catch(() => null);
    await setContact(e.name, { email: v.email || null, payment_terms_days: v.paymentTerms ? Number(v.paymentTerms) : null, reminder_level: contact?.reminder_level ?? 0, preferred_language: contact?.preferred_language ?? null });
    return { message: 'Saved.' };
  },
  /** Creates an entity (name, parent, relation, account number), asking
   * first when one of much the same name exists; with no relation, one
   * under Accounts Payable is a provider and one under Customers a
   * customer. */
  createEntityNamed: async (_c, v) => {
    const name = v.name?.trim() ?? '';
    if (!name) throw new Error(t('Enter a name.'));
    const same = (x: string) => x.trim().toLowerCase().replace(/[\s\-\u2013\u2014.,'\u2019]+/g, ' ').trim();
    const es = await getEntityTree();
    const twin = es.find((e) => same(e.name) === same(name));
    if (twin && !confirmed(`${t('An entity of much the same name already exists \u2014 did you mean to link to it via Relation instead? Create a new, separate entity anyway?')}\n\n${t(twin.name)}`)) return;
    if (v.parent === 'Accounts Payable' && !v.relation) await createProvider(name);
    else if (v.parent === 'Customers' && !v.relation) await createCustomer(name);
    else await createEntity({ name, parent: v.parent || null, relation: v.relation || null, accountnumber: v.accountNumber || null });
  },
  /** Nominates a bank account (bankName, routingDetail, accountNumber)
   * of the business just created (created). */
  nominateBank: async (_c, v) => {
    if (!v.created || !v.bankName?.trim()) throw new Error(t('Enter the bank account\'s name.'));
    await nominateBankAccount(v.created, v.bankName.trim(), (v.routingDetail ?? '').trim(), (v.accountNumber ?? '').trim());
    return { message: t('Bank account added.') };
  },
  /** Builds the business's Cash at Bank accounts (created) for every
   * bank account and currency ticked (pairs), in its home currency
   * (homeCurrency). */
  buildCashAtBank: async (_c, v) => {
    const picked = (JSON.parse(v.pairs || '[]') as { key: string; values: Values }[])
      .filter((r) => r.values.include === 'yes')
      .map((r) => {
        const [bankAccountName, currency] = r.key.split('\u0000');
        return { bankAccountName, currency };
      });
    if (picked.length === 0) throw new Error(t('Tick at least one bank account and currency.'));
    await buildBankCurrencyStructure(v.created, 'Cash at Bank', 'asset', picked, (v.homeCurrency || 'AUD').trim().toUpperCase());
    return { message: t('Cash at Bank structure built.') };
  },
  /** Posts a General Journal entry (its lines as JSON in lines): each
   * line staged and the entry posted, or with a recurrence (recurrence,
   * occurrences) a recurring journal starting on its date. */
  postJournal: async (c, v) => {
    if (!v.reference?.trim()) throw new Error(`${t('Reference')} is required.`);
    const rows = asJournal(JSON.parse(v.lines || '[]'));
    if (!canSave(rows)) throw new Error(t('This entry does not balance yet.'));
    const business = asBusinessName(c.business);
    const ledger = asLedgerName(c.ledger);
    const lines = activeRows(rows).map((r) => ({
      account: asAccountName(r.account),
      amount_minor: parseMinorUnits(r.debit || '0') - parseMinorUnits(r.credit || '0'),
      memo: r.memo || undefined,
    }));
    if (!v.recurrence || v.recurrence === 'once') {
      for (const line of lines) {
        await stageLine({ reference: v.reference, business, ledger, description: v.description || undefined, transdate: v.date, ...line });
      }
      await postJournalEntry(v.reference, business, ledger);
    } else {
      await createRecurringJournal(business, ledger, v.reference, v.date, v.recurrence as 'weekly' | 'monthly' | 'yearly', lines, v.description || undefined, v.occurrences ? Number(v.occurrences) : undefined);
    }
    return { message: `${v.reference} \u2014 ${t('Saved.')}`, reference: '', description: '', recurrence: 'once', occurrences: '' };
  },
  /** Closes the session's ledger through a date: normal posting on or
   * before it is rejected. */
  closePeriod: async (c, v) => {
    await closePeriod(asBusinessName(c.business), asLedgerName(c.ledger), v.throughDate);
  },
  /** Reopens the session's ledger: normal posting is allowed again. */
  reopenPeriod: async (c) => {
    await reopenPeriod(asBusinessName(c.business), asLedgerName(c.ledger));
  },
  /** The business's preferred name for a concept (key: its default
   * name); the default itself removes the preference. The page reloads,
   * so every screen shows the new name. */
  saveVocabulary: async (c, v) => {
    const business = (await getEntityTree()).find((e) => e.name === c.business);
    if (!business) throw new Error(t('Could not complete.'));
    if (v.preferred === v.key) await deleteVocabularyPreference(v.key, 'business', business.id);
    else await setVocabularyPreference(v.key, 'business', business.id, v.preferred);
    window.location.reload();
  },
  /** A new user (username) with a password (password, at least 8
   * characters) and at least one role (roles, comma-separated). */
  createUser: async (_c, v) => {
    const roleNames = (v.roles ?? '').split(',').filter(Boolean);
    if (!v.username || (v.password ?? '').length < 8 || roleNames.length === 0) {
      throw new Error('Username, a password of at least 8 characters, and at least one role are all required.');
    }
    await createUserAccount(v.username, v.password, roleNames);
  },
  /** Clocks the employee chosen (employee) in against a project's expense
   * account (project): a standing order for their time. */
  clockIn: async (c, v) => {
    if (!v.employee || !v.project) throw new Error(t('Select project...'));
    await clockInToProject(asEmployeeName(v.employee), asAccountName(v.project), asBusinessName(c.business), asLedgerName(c.ledger));
    return { message: `${v.employee} clocked in against "${v.project}".` };
  },
  /** Clocks the employee chosen (employee) out: the hours worked are
   * posted as due for payment. */
  clockOut: async (c, v) => {
    if (!v.employee) return;
    await clockOutOfProject(asEmployeeName(v.employee), asBusinessName(c.business), asLedgerName(c.ledger));
    return { message: `${v.employee} clocked out \u2014 the real hours worked have been posted as due for payment.` };
  },
  /** The picking list for the lines (restockLines) from the warehouse
   * chosen: a new run (runReference). */
  generatePickingList: async (_c, v) => {
    if (!v.warehouse || !v.outlet || restockLines(v).length === 0) return;
    return { runReference: `RESTOCK-${Date.now()}` };
  },
  /** Ticks off a line (key) of the run (runReference) as picked. */
  tickPicked: async (c, v) => {
    await confirmRestockPickedLine(v.runReference, v.key, asBusinessName(c.business), asLedgerName(c.ledger));
  },
  /** Dispatches the run: its stock moves from the warehouse to the outlet;
   * the run is done. */
  dispatchRestock: async (c, v) => {
    await dispatchRestockRun(v.runReference, asBusinessName(c.business), asLedgerName(c.ledger), v.warehouse, v.outlet, restockLines(v), undefined);
    return { runReference: '', message: `Restocking run ${v.runReference} dispatched \u2014 real stock has moved from ${v.warehouse} to ${v.outlet}.` };
  },
  /** A new account (childName) under the account chosen (account). */
  addChildAccount: async (_c, v) => {
    const parent = await entityById(v.account);
    if (!parent || !(v.childName ?? '').trim()) return;
    await createEntity({ name: v.childName.trim(), parentId: parent.id });
    return { message: `"${v.childName.trim()}" ${t('added under')} "${t(parent.name)}".` };
  },
  /** Renames the account chosen (account) to name. */
  renameAccount: async (_c, v) => {
    const account = await entityById(v.account);
    if (!account || !(v.name ?? '').trim() || v.name === account.name) return;
    await renameEntity(account.id, v.name.trim());
    return { message: `${t('Renamed to')} "${v.name.trim()}".` };
  },
  /** Deletes the account chosen (account). */
  deleteAccount: async (_c, v) => {
    const account = await entityById(v.account);
    if (!account || STRUCTURAL_ACCOUNTS.has(account.name)) return;
    await revokeEntity(account.id);
    return { account: '', message: `"${t(account.name)}" ${t('deleted.')}` };
  },
  /** A new sales or purchase invoice to write. */
  openNewInvoice: async () => ({ mode: 'new', invoice: '' }),
  /** A new credit note (sales) or debit memo (purchases) to write. */
  openCreditNote: async () => ({ mode: 'credit', invoice: '' }),
  /** Shows, or hides, importing an e-invoice. */
  openImport: async (_c, v) => ({ mode: v.mode === 'import' ? '' : 'import' }),
  /** Closes the form open. */
  closeInvoiceForm: async () => ({ mode: '' }),
  /** Saves a draft invoice (credit note, debit memo) of the type chosen:
   * reference, date, customer or provider, what it references, a
   * description, and its lines (invoiceLines) with a description. */
  createInvoice: async (c, v) => {
    const lines = (JSON.parse(v.invoiceLines || '[]') as Values[]).filter((l) => l.description);
    const type = v.type === 'AP' ? 'AP' : 'AR';
    const { id } = await createInvoice({
      invoiceType: type,
      documentType: v.mode === 'credit' ? (type === 'AR' ? 'credit_note' : 'debit_memo') : 'invoice',
      referencesInvoiceId: v.referencesInvoice ? Number(v.referencesInvoice) : null,
      business: asBusinessName(c.business),
      ledger: asLedgerName(c.ledger),
      reference: v.reference,
      counterpartyName: type === 'AR' ? v.customer : v.provider,
      invoiceDate: v.invoiceDate,
      description: v.description,
      taxCode: v.taxCode || undefined,
      lines: lines.map((l) => ({
        description: l.description,
        quantity: l.quantity ? Number(l.quantity) : null,
        unitPriceMinor: l.unitPrice ? Math.round(Math.abs(Number(l.unitPrice)) * 100) : null,
        amountMinor: Math.round(Math.abs(Number(l.amount))),
        taxMinor: l.tax ? Math.round(Math.abs(Number(l.tax))) : 0,
      })),
    });
    return { invoice: String(id), mode: '', message: 'Created.' };
  },
  /** Posts the draft chosen (invoice) to a revenue (sales) or expense
   * (purchases) account and a tax account, restocking returned goods
   * when asked (restock). */
  postInvoice: async (_c, v) => {
    await postInvoiceById(Number(v.invoice), v.account, v.taxAccount, v.restock === 'yes');
    return { message: 'Posted.' };
  },
  /** Allocates a payment (its reference, amount, date and account) to the
   * invoice chosen (invoice). */
  allocatePayment: async (_c, v) => {
    await allocatePaymentToInvoice(Number(v.invoice), v.paymentReference, Math.round(Math.abs(Number(v.amount)) * 100), v.paymentDate, v.paymentAccount);
    return { message: 'Allocated.' };
  },
  /** The invoice chosen (invoice) as a UBL 2.1 e-invoice, downloaded. */
  exportEInvoice: async (_c, v) => {
    const invoice = await getInvoiceById(Number(v.invoice));
    const xml = await exportInvoiceAsEInvoice(invoice.id);
    return { downloadName: `invoice-${invoice.reference}.xml`, downloadType: 'application/xml', downloadBase64: btoa(String.fromCharCode(...new TextEncoder().encode(xml))) };
  },
  /** The contact's (contact) details; an employee has a wage or a salary,
   * never both (the wage wins). Its addresses, phones and contact people
   * are kept as they are. */
  saveContact: async (_c, v) => {
    if (!v.contact) return;
    const minor = (x: string) => (x === '' || x == null ? null : Math.round(Number(x) * 100));
    const wage = minor(v.wage);
    await setContact(v.contact, {
      email: v.email || null,
      payment_terms_days: v.paymentTerms === '' || v.paymentTerms == null ? null : Number(v.paymentTerms),
      credit_limit_minor: minor(v.creditLimit),
      wage_minor_per_hour: wage,
      salary_minor_per_year: wage !== null ? null : minor(v.salary),
      preferred_language: v.language || null,
    });
    return { message: `Saved ${v.contact}.` };
  },
  /** Back to every kind of contact. */
  showAllContacts: async () => ({ go: '/contacts' }),
  /** Reverses a journal entry (id, on date): a new offsetting entry, then
   * back to the journal. */
  reverseJournal: async (c, v) => {
    await reverseJournalEntry(asBusinessName(c.business), asLedgerName(c.ledger), Number(v.id), v.date);
    return { go: '/journal' };
  },
  /** Logs in (username, password) and goes on to choosing a business. */
  logIn: async (_c, v) => {
    if (!v.username || !v.password) throw new Error(translations.current['Username And Password Required'] ?? 'Username and password are both required.');
    try {
      const { token, user } = await apiLogin(v.username, v.password);
      auth.set({ token, user });
    } catch (e) {
      throw e instanceof ApiError ? new Error(e.message) : new Error(translations.current['Could Not Log In'] ?? 'Could not log in.');
    }
    return { go: '/session' };
  },
  /** Works in the business, ledger, profit center (if any) and language
   * chosen, kept with the login, then goes to the home page. */
  chooseSession: async (_c, v) => {
    if (!v.business || !v.ledger || !v.language) return;
    const [businesses, ledgers, languages, profitCenters] = await Promise.all([
      getBusinesses(),
      getLedgers(asBusinessName(v.business)),
      getLanguages(),
      v.profitCenter ? getProfitCenters(v.business) : Promise.resolve([]),
    ]);
    const business = businesses.find((b) => b.name === v.business);
    const ledger = ledgers.find((l) => l.name === v.ledger);
    const language = languages.find((l) => l.name === v.language);
    if (!business || !ledger || !language) return;
    await setSessionBusiness(business.name).catch(() => undefined);
    const profitCenter = profitCenters.find((p) => p.name === v.profitCenter);
    session.set({
      businessId: business.id,
      businessName: asBusinessName(business.name),
      ledgerId: ledger.id,
      ledgerName: asLedgerName(ledger.name),
      languageId: language.id,
      languageName: language.name,
      ...(profitCenter ? { profitCenterId: profitCenter.id, profitCenterName: profitCenter.name } : {}),
    });
    return { go: '/' };
  },
  /** Goes to creating a new business. */
  openNewBusiness: async () => ({ go: '/setup/new-business' }),
  /** The language the login screen starts in for a new visitor
   * (defaultLanguage). */
  saveDefaultLanguage: async (_c, v) => {
    if (!v.defaultLanguage) return;
    await setDefaultLanguage(v.defaultLanguage);
    return { message: `Saved \u2014 new visitors to the login screen will default to ${v.defaultLanguage}.` };
  },
  /** Starts a stock take of a location (location) on a date (date); its
   * id becomes the screen's takeId. */
  startStockTake: async (c, v) => {
    if (!v.location || !v.date) throw new Error(t('Location'));
    const { id } = await createStockTake(asLocationName(v.location), v.date, c.business);
    return { takeId: String(id) };
  },
  /** Records an item's (key) count (count) on the stock take (takeId). */
  recordCount: async (_c, v) => {
    if (!v.takeId || v.count === undefined || v.count === '') return;
    await recordStockTakeCount(Number(v.takeId), asItemName(v.key), Math.round(Math.abs(Number(v.count))));
    return { message: `Recorded count for ${v.key}.` };
  },
  /** Completes the stock take (takeId): each variance (variances, the
   * unit costs given) is posted between the variance account
   * (varianceAccount) and the inventory account (inventoryAccount), and
   * quantity on hand set to what was counted. */
  finishStockTake: async (c, v) => {
    const variances: { key: string; values: Values }[] = JSON.parse(v.variances || '[]');
    const unitCostMinorByItem = Object.fromEntries(variances.map((r) => [r.key, Math.round(Math.abs(Number(r.values.unitCost ?? '0')) * 100)]));
    await completeStockTake(Number(v.takeId), asBusinessName(c.business), asLedgerName(c.ledger), asAccountName(v.varianceAccount), v.inventoryAccount || 'Inventory', unitCostMinorByItem);
    return { message: 'Stock take completed.' };
  },
  /** Leaves the stock take, to start a different one. */
  leaveStockTake: async () => ({ takeId: '' }),
  /** Writes off broken, spoiled or expired stock: quantity of an item at
   * a unit cost, charged to an expense account out of an inventory
   * account, with a reason, on a date (today when blank). */
  writeOff: async (c, v) => {
    await writeOffItems({
      business: asBusinessName(c.business),
      ledger: asLedgerName(c.ledger),
      reference: v.reference,
      itemName: asItemName(v.item),
      quantity: Math.round(Math.abs(Number(v.quantity))),
      unitCostMinor: Math.round(Math.abs(Number(v.unitCost)) * 100),
      writeOffExpenseAccount: asAccountName(v.expenseAccount),
      inventoryAccount: v.inventoryAccount,
      reason: v.reason,
      transdate: v.transdate || undefined,
    });
    return { message: `Wrote off ${v.quantity} of ${v.item}.` };
  },
  /** Receives a lot of an item: its number, received and (optionally)
   * expiration dates, and quantity. */
  receiveLot: async (c, v) => {
    await receiveLot({
      business: asBusinessName(c.business),
      ledger: asLedgerName(c.ledger),
      reference: v.reference,
      itemName: asItemName(v.item),
      lotNumber: v.lotNumber,
      receivedDate: v.receivedDate,
      expirationDate: v.expirationDate || null,
      quantity: Math.round(Math.abs(Number(v.quantity))),
    });
    return { message: `Received lot ${v.lotNumber} of ${v.item}.` };
  },
  /** A new vocabulary word (word). */
  addVocabularyWord: async (_c, v) => {
    if (!(v.word ?? '').trim()) return;
    await createEntity({ name: v.word.trim(), parent: 'Vocabulary' });
    forgetWords();
  },
  /** A new language (language) written left to right or right to left
   * (direction). */
  addLanguage: async (_c, v) => {
    const name = (v.language ?? '').trim();
    if (!name) return;
    await createEntity({ name, parent: 'Languages' });
    await setLanguageDirection(name, v.direction === 'RTL' ? 'RTL' : 'LTR');
    forgetWords();
  },
  /** A word's (parent, or key when translating many) text (text) in a
   * language (key, or targetLanguage); a blank text changes nothing. */
  setTranslation: async (_c, v) => {
    const text = (v.text ?? '').trim();
    if (!text) return;
    if (v.parent) await setTranslation(v.parent, v.key, text);
    else await setTranslation(v.key, v.targetLanguage, text);
    forgetWords();
  },
  /** A new hierarchy (name) of items or of locations (of). */
  createHierarchy: async (c, v) => {
    if (!(v.name ?? '').trim()) return;
    await createHierarchy(c.business, v.name.trim(), (v.of || 'Items') as HierarchyKind);
  },
  /** A new value (value) of the hierarchy selected (parent). */
  createHierarchyValue: async (c, v) => {
    if (!(v.value ?? '').trim()) return;
    await createHierarchyValue(c.business, v.parent, v.value.trim());
  },
  /** Saves the selected hierarchy (selected) as a prototype
   * (prototypeName) any business can start from. */
  saveHierarchyPrototype: async (c, v) => {
    const name = (v.prototypeName ?? '').trim();
    if (!name || !v.selected) return;
    await saveHierarchyPrototype(c.business, v.selected, name);
    return { message: `${t('Saved as prototype')}: ${name}` };
  },
  /** A new hierarchy (hierarchyName) started from a prototype
   * (prototype); it is then selected. */
  createHierarchyFromPrototype: async (c, v) => {
    const name = (v.hierarchyName ?? '').trim();
    if (!v.prototype || !name) return;
    await createHierarchyFromPrototype(c.business, v.prototype, name);
    return { select: name };
  },
  /** Registers an account as a bank account of a scope, with an optional
   * overdraft limit. */
  registerBankAccount: async (c, v) => {
    if (!v.account || !v.scope) throw new Error('Account and scope are both required.');
    const limitMinor = v.overdraftLimit === '' || v.overdraftLimit == null ? null : Math.round(Number(v.overdraftLimit) * 100);
    await registerBankAccount(v.account, asBusinessName(c.business), v.scope, limitMinor);
  },
  /** The user's page size: a whole number from 5 to 200. */
  savePageSize: async (_c, v) => {
    const pageSize = Number(v.pageSize);
    if (!Number.isInteger(pageSize) || pageSize < 5 || pageSize > 200) throw new Error('Page size must be a whole number between 5 and 200.');
    await setOwnPageSize(pageSize);
    if (auth.current) auth.set({ ...auth.current, user: { ...auth.current.user, page_size: pageSize } });
  },
  /** The user's number and date formats. */
  saveFormats: async (_c, v) => {
    await setOwnNumberFormat(v.numberFormat);
    await setOwnDateFormat(v.dateFormat);
    if (auth.current) auth.set({ ...auth.current, user: { ...auth.current.user, number_format: v.numberFormat, date_format: v.dateFormat } });
  },
  /** The user's password: at least 8 characters, confirmed; the form is
   * cleared once it is changed. */
  changePassword: async (_c, v) => {
    if ((v.newPassword ?? '').length < 8) throw new Error('New password must be at least 8 characters.');
    if (v.newPassword !== v.confirmPassword) throw new Error('New password and confirmation do not match.');
    try {
      await changeOwnPassword(v.currentPassword ?? '', v.newPassword);
    } catch (e) {
      throw e instanceof ApiError ? new Error(e.message) : new Error('Could not change password.');
    }
    return { currentPassword: '', newPassword: '', confirmPassword: '' };
  },
};

/** A table of figures a screen shows: its columns, and its rows' cells
 * with any cell's class (classes). */
export interface Table {
  columns: { name: string; label: string; numeric?: boolean }[];
  rows: { cells: Row; classes?: Record<string, string> }[];
  /** Said when there are no rows. */
  empty?: string;
  /** A heading above it, and lines under the heading. */
  title?: string;
  caption?: string[];
  /** Its totals line, by column. */
  footer?: Row;
}

/** A grid's row: its key, text cells, which check columns are ticked,
 * its buttons (one with `input` first asks for a value, that kind of
 * input), and whether Delete applies to it. */
export interface GridRow {
  key: string;
  cells: Row;
  checked: Record<string, boolean>;
  actions: { name: string; label: string; input?: string; placeholder?: string }[];
  deletable?: boolean;
}
/** A grid: text columns, check columns, and its rows. */
export interface Grid {
  columns: { name: string; label: string }[];
  checks: { name: string; label: string }[];
  rows: GridRow[];
}

/** The grids a list screen shows, from its values (its own fields). */
export const grids: Record<string, (c: Context, v: Values) => Promise<Grid>> = {
  /** Every entity, in tree order (its name indented by depth), with its
   * parent and relation; any can be deleted. */
  entities: async () => {
    const es = await getEntityTree();
    const byId = new Map(es.map((e) => [e.id, e]));
    const nameOf = (id: number | null) => (id == null ? '\u2014' : byId.get(id)?.name ?? '\u2014');
    return {
      columns: [{ name: 'name', label: t('Name') }, { name: 'parent', label: t('Parent') }, { name: 'relation', label: t('Relation') }],
      checks: [],
      rows: es.map((e) => ({ key: String(e.id), cells: { name: `${'\u2003'.repeat(e.depth)}${t(e.name)}`, parent: nameOf(e.parent_id), relation: nameOf(e.relation_id) }, checked: {}, actions: [], deletable: true })),
    };
  },
  /** Every user: username and whether active, a tick per role held, and
   * Reactivate (when inactive) and Reset password; Delete deactivates an
   * active user. */
  users: async () => {
    const [users, roles] = await Promise.all([getUsers(), getRoles()]);
    return {
      columns: [{ name: 'username', label: t('Username') }, { name: 'active', label: t('Active') }],
      checks: roles.map((r) => ({ name: r.name, label: t(r.name) })),
      rows: users.map((u) => ({
        key: String(u.id),
        cells: { username: u.username, active: u.active ? t('Active') : '' },
        checked: Object.fromEntries(roles.map((r) => [r.name, u.roles.includes(r.name)])),
        actions: [
          ...(u.active ? [] : [{ name: 'reactivateUser', label: t('Reactivate') }]),
          { name: 'resetPassword', label: t('Reset password'), input: 'password', placeholder: t('New password') },
        ],
        deletable: u.active,
      })),
    };
  },
  /** The roles each user holds in one business (business), beside their
   * global roles. */
  businessRoles: async (_c, v) => {
    if (!v.business) return { columns: [], checks: [], rows: [] };
    const matrix = await getUserRoleMatrix(v.business);
    return {
      columns: [{ name: 'username', label: t('Username') }],
      checks: matrix.roles.map((r) => ({ name: r, label: t(r) })),
      rows: matrix.users.map((u) => ({
        key: u,
        cells: { username: u },
        checked: Object.fromEntries(matrix.roles.map((r) => [r, matrix.assignments.some((a) => a.user === u && a.role === r)])),
        actions: [],
      })),
    };
  },
};

/** Ticking or clearing a grid's check (row key, check name). */
export const gridToggles: Record<string, (c: Context, v: Values, key: string, check: string, on: boolean) => Promise<void>> = {
  /** A user's global role. */
  userRole: async (_c, _v, key, role, on) => {
    const user = (await getUsers()).find((u) => String(u.id) === key);
    if (!user) return;
    await setUserRolesApi(user.id, on ? [...user.roles.filter((r) => r !== role), role] : user.roles.filter((r) => r !== role));
  },
  /** A user's role in the business chosen (business). */
  businessRole: async (_c, v, user, role, on) => {
    if (on) await setUserRoleInBusiness(v.business, user, role);
    else await unsetUserRoleInBusiness(v.business, user, role);
  },
};

/** A grid row's buttons (row key, and the value asked for); a returned
 * text is shown as done. */
/** A grid row's values, for the form of the row selected (Edit Of). */
export const rowLoads: Record<string, (c: Context, key: string) => Promise<Values>> = {
  /** An entity's name, parent, relation and account number, and the
   * hierarchy links that reach it (note). */
  entityEdit: async (_c, key) => {
    const es = await getEntityTree();
    const e = es.find((x) => String(x.id) === key);
    if (!e) return { name: '', parent: '', relation: '', accountNumber: '', note: '' };
    const nameOf = (id: number | null) => (id == null ? '' : es.find((x) => x.id === id)?.name ?? '');
    const links = await getHierarchyLinksPointingAt(e.id).catch(() => []);
    return {
      name: e.name,
      parent: nameOf(e.parent_id),
      relation: nameOf(e.relation_id),
      accountNumber: e.accountnumber ?? '',
      note: links.length > 0 ? `${t('Reached via a hierarchy link by:')} ${links.map((l) => `\u201c${l.entityName}\u201d (${l.hierarchyName})`).join(', ')}` : '',
    };
  },
  /** An entity's name, email and payment terms. */
  entityContact: async (_c, key) => {
    const e = (await getEntityTree()).find((x) => String(x.id) === key);
    if (!e) return { name: '', email: '', paymentTerms: '' };
    const contact = await getContact(e.name).catch(() => null);
    return { name: e.name, email: contact?.email ?? '', paymentTerms: contact?.payment_terms_days != null ? String(contact.payment_terms_days) : '' };
  },
};

export const rowActions: Record<string, (c: Context, v: Values, key: string, input?: string) => Promise<string | void>> = {
  /** Deletes an entity (key: its id), after asking. */
  deleteEntity: async (_c, _v, key) => {
    const e = (await getEntityTree()).find((x) => String(x.id) === key);
    if (!e || !confirmed(`${t('Delete this entity? This cannot be undone.')}\n\n${t(e.name)}`)) return;
    await revokeEntity(e.id);
    return `${t(e.name)} ${t('deleted.')}`;
  },
  /** Lets an inactive user sign in again. */
  reactivateUser: async (_c, _v, key) => {
    await setUserActiveApi(Number(key), true);
  },
  /** Stops a user signing in; nothing of theirs is removed. */
  deactivateUser: async (_c, _v, key) => {
    await setUserActiveApi(Number(key), false);
  },
  /** A user's new password: at least 8 characters. */
  resetPassword: async (_c, _v, key, input) => {
    if ((input ?? '').length < 8) throw new Error('Password must be at least 8 characters.');
    await changeUserPassword(Number(key), input ?? '');
    return 'Password changed.';
  },
};

/** A card's items: a text and a note beside it. */
export type Card = { text: string; note?: string }[];

/** Groups of items a list screen shows as cards. */
export const cards: Record<string, (c: Context) => Promise<Card[]>> = {
  /** Each product shape: its dimensions in order, each with its
   * hierarchy. */
  productShapes: async (c) =>
    (await getProductShapes(c.business)).map((shape) => shape.map(([dimension, hierarchy]) => ({ text: dimension, note: `\u2192 ${hierarchy}` }))),
};

/** Saving a list screen's growable rows together. */
export const lineActions: Record<string, (c: Context, lines: Values[]) => Promise<void>> = {
  /** A product shape from the rows with both a dimension and a hierarchy,
   * in order. */
  defineProductShape: async (c, lines) => {
    const dimensions: [string, string][] = lines.filter((l) => (l.dimension ?? '').trim() && (l.hierarchy ?? '').trim()).map((l) => [l.dimension.trim(), l.hierarchy.trim()]);
    if (dimensions.length === 0) return;
    await defineProductShape(c.business, dimensions);
  },
};

/** The tables a list screen shows above its list. */
export const tables: Record<string, (c: Context, v?: Values) => Promise<Table>> = {
  /** The further currencies the location chosen (location) trades in. */
  locationCurrencies: async (_c, v) => ({
    columns: [{ name: 'code', label: t('Currency') }],
    rows: (v?.location ? await getLocationCurrencies(v.location).catch(() => [] as string[]) : []).map((code) => ({ cells: { code } })),
    empty: t('Only the home currency.'),
  }),
  /** The accounts of the Chart of Accounts prototype of a language
   * (prototype), which a new business reuses. */
  prototypeAccounts: async (_c, v) => ({
    columns: [{ name: 'account', label: t('Account') }],
    rows: (await getCoaPrototypeAccounts(v?.prototype || 'English')).map((a) => ({ cells: { account: a } })),
    empty: t('No accounts posted under this ledger yet \u2014 nothing to preview.'),
  }),
  /** The invoice chosen (invoice): its reference; counterparty, dates,
   * status and description; its lines and their totals. */
  invoiceLines: async (_c, v) => {
    const columns = [
      { name: 'description', label: t('Description') },
      { name: 'quantity', label: t('Qty'), numeric: true },
      { name: 'unitPrice', label: t('Unit price'), numeric: true },
      { name: 'amount', label: t('Amount'), numeric: true },
      { name: 'tax', label: t('Tax'), numeric: true },
    ];
    if (!v?.invoice) return { columns, rows: [] };
    const i = await getInvoiceById(Number(v.invoice));
    return {
      title: i.reference,
      caption: [`${i.counterparty} \u00b7 ${i.invoice_date}${i.due_date ? ` \u00b7 due ${i.due_date}` : ''} \u00b7 ${i.status}`, ...(i.description ? [i.description] : [])],
      columns,
      rows: i.lines.map((l) => ({ cells: { description: l.description, quantity: l.quantity == null ? '' : String(l.quantity), unitPrice: l.unitPriceMinor == null ? '' : money(l.unitPriceMinor), amount: money(l.amountMinor), tax: money(l.taxMinor ?? 0) } })),
      footer: { description: t('Total'), amount: money(i.total_amount_minor), tax: money(i.total_tax_minor) },
    };
  },
  /** The contact's (contact) invoices, credit notes and debit memos. */
  counterpartyHistory: async (c, v) => ({
    columns: [
      { name: 'date', label: t('Date') },
      { name: 'reference', label: t('Reference') },
      { name: 'item', label: t('Item') },
      { name: 'quantity', label: t('Qty'), numeric: true },
      { name: 'amount', label: t('Amount'), numeric: true },
    ],
    rows: !v?.contact
      ? []
      : (await getCounterpartyHistory(asBusinessName(c.business), asLedgerName(c.ledger), v.contact)).map((h) => ({
          cells: {
            date: h.invoice_date,
            reference: `${h.invoice_reference}${h.document_type !== 'invoice' ? ` (${h.document_type})` : ''}`,
            item: h.description,
            quantity: h.quantity == null ? '' : String(h.quantity),
            amount: money(h.amount_minor),
          },
        })),
    empty: t('No activity yet.'),
  }),
  /** The lots expiring within a number of days (withinDays, 30 when
   * blank) or already expired (overdue). */
  expiringStock: async (_c, v) => {
    const days = Number(v?.withinDays) > 0 ? Number(v?.withinDays) : 30;
    return {
      columns: [
        { name: 'item', label: t('Item') },
        { name: 'lot', label: t('Lot') },
        { name: 'expires', label: t('Expires') },
        { name: 'quantity', label: t('Quantity'), numeric: true },
        { name: 'days', label: t('Days'), numeric: true },
      ],
      rows: (await getExpiringStock(undefined, days)).map((lot) => {
        const overdue = lot.days_until_expiration < 0 ? 'overdue' : '';
        return {
          cells: { item: lot.item, lot: lot.lot_number, expires: lot.expiration_date, quantity: String(lot.quantity_on_hand), days: String(lot.days_until_expiration) },
          classes: { item: overdue, lot: overdue, expires: overdue, quantity: overdue, days: overdue },
        };
      }),
      empty: `Nothing expiring within ${days} days.`,
    };
  },
  /** Cash by currency: balance, overdraft limit, and headroom (warn when
   * below zero). */
  cashPosition: async (c) => ({
    columns: [
      { name: 'currency', label: t('Currency') },
      { name: 'balance', label: t('Balance'), numeric: true },
      { name: 'overdraft', label: t('Overdraft limit'), numeric: true },
      { name: 'headroom', label: t('Headroom'), numeric: true },
    ],
    rows: (await getCashPosition(asBusinessName(c.business), asLedgerName(c.ledger))).map((r) => ({
      cells: {
        currency: r.currency ?? c.business,
        balance: amount(r.total_balance_minor),
        overdraft: r.total_overdraft_limit_minor === null ? '\u2014' : amount(r.total_overdraft_limit_minor),
        headroom: r.headroom_minor === null ? t('unknown') : amount(r.headroom_minor),
      },
      classes: (r.headroom_minor !== null && r.headroom_minor < 0 ? { headroom: 'warn' } : {}) as Record<string, string>,
    })),
  }),
};

/** A record a forms Section with Each shows as its own form. */
export interface FormRecord {
  key: string;
  title: string;
  note?: string;
  values: Values;
  /** Each select's options. */
  options: Record<string, string[]>;
  /** Its inputs' text direction. */
  dir?: 'ltr' | 'rtl';
  /** Shown beside its inputs, by column (an Each table). */
  cells?: Row;
  /** Shown in its empty inputs, by field. */
  placeholders?: Record<string, string>;
  /** Shown, not changed. */
  readonly?: boolean;
  /** Its row's class. */
  mark?: string;
}

/** The records of a forms Section with Each. */
export const formRecords: Record<string, (c: Context, parent?: Row, v?: Values) => Promise<FormRecord[]>> = {
  /** The provider's (party) posted purchases with something outstanding,
   * an amount to allocate to each. */
  outstandingPurchases: (c, _p, v) => outstandingInvoices(c, 'AP', v?.party ?? ''),
  /** The customer's (party) posted sales with something outstanding. */
  outstandingSales: (c, _p, v) => outstandingInvoices(c, 'AR', v?.party ?? ''),
  /** The business's other location hierarchies (but the one shown,
   * hierarchy), each with the value of it the location picked (picked) is
   * tagged with. */
  locationOtherTags: async (c, _p, v) => {
    if (v?.pickedKind !== 'member' || !v.picked) return [];
    const others = hierarchiesOf(await getHierarchy(c.business), 'Locations').filter((h) => h.hierarchy !== v.hierarchy);
    return Promise.all(
      others.map(async (h) => ({ key: h.hierarchy, title: t(h.hierarchy), values: { value: (await getHierarchyTag(v.picked, h.hierarchy)).parentName ?? '' }, options: { value: ['', ...h.values] } }))
    );
  },
  /** The sources of the item picked (picked): provider, manufacturer,
   * price and pack, SKU, whether preferred and why. */
  itemSources: async (_c, _p, v) =>
    !v?.picked || v.pickedKind !== 'member'
      ? []
      : (await listItemSources(asItemName(v.picked))).map((x) => ({
          key: String(x.id),
          title: x.vendor_name,
          values: {},
          options: {},
          mark: x.is_preferred ? 'preferred' : '',
          cells: {
            provider: t(x.vendor_name),
            manufacturer: x.manufacturer_name ? t(x.manufacturer_name) : '',
            price: x.price_minor != null ? `${amount(x.price_minor)}${x.currency ? ` (${x.currency})` : ''}` : '',
            pack: x.package_quantity != null ? String(x.package_quantity) : '',
            sku: x.vendor_sku ?? '',
            preferred: x.is_preferred ? t('Preferred source') : '',
            notes: x.preference_notes ?? '',
          },
        })),
  /** The Bill of Materials of the item picked (picked). */
  bomComponents: async (_c, _p, v) =>
    !v?.picked || v.pickedKind !== 'member'
      ? []
      : (await getBomComponents(v.picked)).components.map((x) => ({ key: x.component, title: x.component, values: {}, options: {}, cells: { component: t(x.component), quantity: `${x.quantity}${x.unit}` } })),
  /** The customer registrations awaiting verification: name, email,
   * phone and the card on file. */
  /** The entries staged in the session's ledger, awaiting approval. */
  stagedEntries: async (c) =>
    (await listStagedEntries(asBusinessName(c.business), asLedgerName(c.ledger))).map((e) => ({
      key: e.reference, title: e.reference, values: {}, options: {}, readonly: false,
      cells: { reference: e.reference, date: e.transdate, description: e.description, lines: String(e.lines), debit: amount(e.debit_minor), credit: amount(e.credit_minor), balanced: e.balanced ? t('Yes') : t('No') },
    })),
  /** The currencies the business transacts in, the home currency first. */
  businessCurrencies: async (c) =>
    (await listBusinessCurrencies(asBusinessName(c.business))).map((x) => {
      const rate = (r: number | null) => (r === null ? '' : (r / 10000).toFixed(4));
      return { key: x.currency, title: x.currency, values: {}, options: {}, readonly: true, cells: { currency: x.currency, role: x.home ? t('Home currency') : t('Foreign currency'), bank: x.bank_accounts.join(', '), buy: rate(x.buy_rate), sell: rate(x.sell_rate) } };
    }),
  /** The business's jobs and their cost so far. */
  /** The business's catalog of goods and services, grouped by the item
   * hierarchy chosen (groupedBy). */
  catalog: async (c, _parent, v) =>
    (await listCatalog(asBusinessName(c.business), v?.groupedBy ?? '')).map((e) => ({
      key: e.name, title: e.name, values: {}, options: {}, readonly: true,
      cells: { name: e.name, kind: e.kind === 'service' ? t('Service') : t('Goods'), group: e.group, unit: e.unit, barcode: e.barcode, price: e.price_minor === null ? '' : amount(e.price_minor) },
    })),
  jobs: async (c) =>
    (await listJobs(asBusinessName(c.business))).map((j) => ({
      key: j.name, title: j.name, values: {}, options: {}, readonly: true,
      cells: { name: j.name, customer: j.customer, status: j.status === 'closed' ? t('Closed') : t('Open'), materials: amount(j.materials_minor), labour: amount(j.labour_minor), cost: amount(j.cost_minor) },
    })),
  /** The job chosen's (job) stores and time cards. */
  jobCards: async (c, _parent, v) =>
    v?.job
      ? (await getJobCards(asBusinessName(c.business), v.job)).map((x) => ({
          key: x.reference, title: x.reference, values: {}, options: {}, readonly: true,
          cells: { card: x.kind === 'stores' ? t('Stores card') : t('Time card'), reference: x.reference, date: x.date, what: x.what, quantity: String(x.quantity), cost: amount(x.cost_minor) },
        }))
      : [],
  /** The business's shipments; one not delivered yet can be marked so. */
  shipments: async (c) =>
    (await listShipments(asBusinessName(c.business), asLedgerName(c.ledger))).map((x) => ({
      key: x.dispatch, title: x.dispatch, values: {}, options: {}, readonly: x.status === 'delivered',
      cells: { dispatch: x.dispatch, customer: x.customer, carrier: x.carrier, tracking: x.tracking, shipped: x.shipped, status: x.status === 'delivered' ? `${t('Delivered')} ${x.delivered}` : t('Shipped'), freight: x.freight_minor ? amount(x.freight_minor) : '' },
    })),
  /** The business's tax rates. */
  taxRates: async (c) =>
    (await listTaxRates(asBusinessName(c.business))).map((r) => ({
      key: r.name, title: r.name, values: {}, options: {}, readonly: false,
      cells: { name: r.name, rate: `${(r.rate / 100).toFixed(2)}%`, jurisdiction: r.jurisdiction, account: r.account },
    })),
  /** The payments to providers staged in the session's ledger, awaiting
   * approval. */
  stagedPayments: async (c) =>
    (await listStagedPayments(asBusinessName(c.business), asLedgerName(c.ledger))).map((e) => ({
      key: e.reference, title: e.reference, values: {}, options: {}, readonly: false,
      cells: { reference: e.reference, date: e.transdate, description: e.description, amount: amount(e.debit_minor) },
    })),
  /** The draft purchase invoices in the session's ledger, awaiting
   * approval. */
  draftPayables: async (c) =>
    (await listDraftInvoices(asBusinessName(c.business), asLedgerName(c.ledger), 'AP')).map((i) => ({
      key: String(i.id), title: i.reference, values: {}, options: {}, readonly: false,
      cells: { reference: i.reference, date: i.invoice_date, provider: i.counterparty, amount: amount(i.total_amount_minor), tax: amount(i.total_tax_minor) },
    })),
  pendingCustomers: async () =>
    (await listPendingCustomers()).map((p) => ({ key: p.name, title: p.name, values: {}, options: {}, readonly: false, cells: { name: t(p.name), email: p.email ?? '', phone: p.phone ?? '', card: p.card_label ?? t('(none given)') } })),
  /** The questions the business type chosen (businessType) asks, each
   * with an answer to give. */
  businessTypeQuestions: async (_c, _p, v) =>
    ((await getBusinessTypes()).find((b) => b.name === v?.businessType)?.questions ?? []).map((q) => ({ key: q, title: q, values: { answer: '' }, options: {}, cells: { question: t(q) } })),
  /** Every bank account of the business just created (created), in its
   * home currency (homeCurrency) and each further one (currencies,
   * separated by spaces or commas): a combination to tick. */
  bankCurrencyPairs: async (_c, _p, v) => {
    if (!v?.created) return [];
    const banks = (await getBusinessConfigurationReport(v.created)).bankAccounts;
    const currencies = [...new Set([v.homeCurrency ?? '', ...(v.currencies ?? '').split(/[\s,]+/)].map((x) => x.trim().toUpperCase()).filter(Boolean))];
    return banks.flatMap((b) => currencies.map((cur) => ({ key: `${b.name}\u0000${cur}`, title: b.name, values: { include: '' }, options: {}, cells: { bank: b.name, currency: cur } })));
  },
  /** The restocking run's (runReference) picking list in shelf order, a
   * line read-only once ticked off as picked. */
  restockPicking: async (_c, _p, v) => {
    if (!v?.runReference) return [];
    return (await getRestockPickingList(v.runReference, v.warehouse, restockLines(v))).map((l) => ({
      key: l.item,
      title: l.item,
      cells: {
        item: l.item,
        quantity: String(l.quantity),
        shelf: l.rack || l.level !== null || l.shelfSide ? `${l.rack ?? ''}${l.level !== null ? `-${l.level}` : ''} ${l.shelfSide ?? ''}` : '\u2014',
        picked: l.picked ? '\u2713' : '',
      },
      values: {},
      options: {},
      readonly: l.picked,
      mark: l.picked ? 'picked' : '',
    }));
  },
  /** The stock take's (takeId) lines in walking order: shelf side, rack,
   * level, item and the quantity expected, with the count (count) to
   * enter while it is a draft; a line counted differently is a variance. */
  stockTakeLines: async (_c, _p, v) => {
    if (!v?.takeId) return [];
    const take = await getStockTake(Number(v.takeId));
    return take.lines.map((l) => ({
      key: l.item,
      title: l.item,
      cells: { side: l.shelf_side ?? '', rack: l.rack ?? '', level: l.level === null ? '' : String(l.level), item: l.item, expected: String(l.expected_quantity) },
      values: { count: l.counted_quantity === null ? '' : String(l.counted_quantity) },
      placeholders: { count: String(l.expected_quantity) },
      options: {},
      readonly: take.status !== 'draft',
      mark: l.counted_quantity !== null && l.counted_quantity !== l.expected_quantity ? 'variance' : '',
    }));
  },
  /** The stock take's (takeId) lines counted differently from what was
   * expected, by how much, each with a unit cost (unitCost) to value it. */
  stockTakeVariances: async (_c, _p, v) => {
    if (!v?.takeId) return [];
    const take = await getStockTake(Number(v.takeId));
    return take.lines
      .filter((l) => l.counted_quantity !== null && l.counted_quantity !== l.expected_quantity)
      .map((l) => {
        const difference = l.counted_quantity! - l.expected_quantity;
        return { key: l.item, title: l.item, cells: { item: l.item, difference: `${difference > 0 ? '+' : ''}${difference}` }, values: { unitCost: '' }, placeholders: { unitCost: t('Unit cost') }, options: {} };
      });
  },
  /** The selected word's (parent.word) text in each language. */
  wordTranslations: async (_c, parent) => {
    const word = (await allWords()).find((w) => w.name === parent?.word);
    if (!word) return [];
    return Promise.all(
      (await getLanguages()).map(async (l) => ({ key: l.name, title: t(l.name), values: { text: word.translations[l.name] ?? '' }, options: {}, dir: await directionOf(l.name) }))
    );
  },
  /** The first 200 words found (search), each with its text in the
   * reference language (referenceLanguage) and, to change, in the target
   * language (targetLanguage); none until a target is chosen. */
  wordsToTranslate: async (_c, _parent, v) => {
    if (!v?.targetLanguage) return [];
    const wanted = (v.search ?? '').trim().toLowerCase();
    const reference = (w: VocabularyWord) => w.translations[v.referenceLanguage] ?? w.translations['English'] ?? w.name;
    const dir = await directionOf(v.targetLanguage);
    return (await allWords())
      .filter((w) => !wanted || w.name.toLowerCase().includes(wanted))
      .slice(0, 200)
      .map((w) => ({ key: w.name, title: reference(w), values: { text: w.translations[v.targetLanguage] ?? reference(w) }, options: {}, dir }));
  },
  /** Each concept with more than one name, on the name the business sees
   * now: the alternate whose translation is what its default shows. */
  vocabularyConcepts: async () =>
    (await getConceptsWithAlternates()).map((concept) => {
      const shown = t(concept.defaultAlternate);
      return {
        key: concept.defaultAlternate,
        title: concept.headerAccountName,
        note: `${t('Known, real, alternate words for this concept:')} ${concept.alternates.join(', ')}`,
        values: { preferred: concept.alternates.find((a) => t(a) === shown) ?? concept.defaultAlternate },
        options: { preferred: concept.alternates },
      };
    }),
};

/** A file to save: its name, type and content (base64). */
export interface Download {
  name: string;
  type: string;
  base64: string;
}

/** What a screen offers to download once saved (its last values). */
export const downloads: Record<string, (c: Context, v: Values) => Promise<Download>> = {
  /** The invoice for the dispatch just recorded, as a PDF. */
  dispatchInvoice: async (c, v) => ({
    name: `invoice-${v.reference}.pdf`,
    type: 'application/pdf',
    base64: await exportInvoicePdf({ invoiceReference: v.reference, customerName: v.customer, date: v.transdate, business: c.business, ledger: c.ledger, lineReferences: [v.reference] }),
  }),
};

/** A node of a tree screen: its dot-separated path, its name (as shown)
 * and small tags beside it, each with its class. */
export interface TreeNode {
  path: string;
  /** What choosing it sets (a Tree section's Sets parameter). */
  id?: string;
  name: string;
  tags: { text: string; class: string }[];
}

/** What a tree screen shows. */
export const trees: Record<string, (c: Context, v?: Values) => Promise<TreeNode[]>> = {
  /** The session business's chart of accounts: every account under it,
   * with its account number and any balance. */
  chartOfAccounts: async (c) => {
    const all = await getEntityTree();
    const business = all.find((e) => e.name === c.business);
    if (!business) throw new Error('No real business selected.');
    const root = all.find((e) => e.name === 'Chart of Accounts' && e.parent_id === business.id);
    if (!root) throw new Error('No real "Chart of Accounts" entity found for this business.');
    const included = new Set<number>([root.id]);
    for (let grew = true; grew; ) {
      grew = false;
      for (const e of all) if (e.parent_id != null && included.has(e.parent_id) && !included.has(e.id)) {
        included.add(e.id);
        grew = true;
      }
    }
    const subset = all.filter((e) => included.has(e.id)).map((e) => (e.id === root.id ? { ...e, parent_id: null } : e));
    return toTreePaths(subset).map((n) => ({
      path: n.path,
      id: String(n.id),
      name: t(n.name),
      tags: [
        ...(n.accountnumber ? [{ text: n.accountnumber, class: 'mono account-tag' }] : []),
        ...(n.balance_minor ? [{ text: money(n.balance_minor), class: `mono balance-tag ${n.balance_minor > 0 ? 'amount-debit' : 'amount-credit'}` }] : []),
      ],
    }));
  },
  /** Every entity, under its parent: its account number and any balance
   * (a debit or a credit). */
  entityTree: async () =>
    toTreePaths(await getEntityTree()).map((n) => ({
      path: n.path,
      name: t(n.name),
      tags: [
        ...(n.accountnumber ? [{ text: n.accountnumber, class: 'mono account-tag' }] : []),
        ...(n.balance_minor ? [{ text: money(n.balance_minor), class: `mono balance-tag ${n.balance_minor > 0 ? 'amount-debit' : 'amount-credit'}` }] : []),
      ],
    })),
};

/** A line shown under a form, from its values. */
export const previews: Record<string, (v: Values) => string> = {
  /** An amount and a date in the chosen formats. */
  formats: (v) => `Preview: ${formatAmount(123456789, v.numberFormat ?? '')} \u00b7 ${formatDate('2027-08-03', v.dateFormat ?? '')}`,
};

// --- proposals -----------------------------------------------------------------
//
// A review screen's sections each propose a journal entry from the
// screen's values (proposals), shown for review; accepting it posts it
// (accepts) and shows what was done. An Error's message is shown in the
// section.

/** A line of a proposed entry, its amounts written out. */
export interface ProposalRow {
  account: string;
  debit: string;
  credit: string;
}
/** A heading and the items under it. */
export interface Listing {
  heading: string;
  items: string[];
}
/** A proposed entry: its lines, figures under them, listings, and what
 * accepting it needs (data). */
export interface Proposal {
  rows: ProposalRow[];
  summary?: { label: string; value: string }[];
  lists?: Listing[];
  data?: unknown;
}
/** What accepting a proposal did. */
export interface Outcome {
  title: string;
  lines: { label: string; value: string }[];
  lists?: Listing[];
  note?: string;
  /** Parameters it sets (a forms screen's). */
  set?: Values;
}

const amount = (minor: number) => formatAmount(minor, auth.current?.user.number_format ?? '1 000.00');
const proposalRows = (lines: { account: string; amount_minor: number }[]): ProposalRow[] =>
  lines.map((l) => ({ account: l.account, debit: l.amount_minor > 0 ? amount(l.amount_minor) : '', credit: l.amount_minor < 0 ? amount(-l.amount_minor) : '' }));
const breakdown = (heading: string, groups: { group: string | null; netIncomeMinor: number }[]): Listing[] =>
  groups.length > 0 ? [{ heading, items: groups.map((d) => `${d.group ?? t('(no division)')}: ${amount(d.netIncomeMinor)}`) }] : [];
// The ledger a rollover goes into: the one chosen, or the new one named.
const rolloverTarget = (v: Values) => v.newLedger || (v.newLedgerName ?? '').trim();

// A reconciliation's figures, and its outstanding items, for its proposals.
const parseSignedMinor = (text?: string) => {
  const s = (text ?? '').trim();
  return s.startsWith('-') ? -parseMinorUnits(s.slice(1)) : parseMinorUnits(s);
};
const reconciliationSummary = (p: ReconciliationPreview) => [
  { label: t('Matched'), value: String(p.matched) },
  { label: t('Ledger balance'), value: amount(p.ledger_balance_minor) },
  { label: t('Statement balance'), value: amount(p.statement_balance_minor) },
  { label: t('Difference'), value: amount(p.difference_minor) },
];
const reconciliationLists = (p: ReconciliationPreview): Listing[] => {
  const item = (l: { date: string; reference: string; description: string; amount_minor: number }) => `${l.date} ${l.reference || l.description}: ${amount(l.amount_minor)}`;
  return [
    ...(p.bankItems.length > 0 ? [{ heading: `${t("The bank's own items")}:`, items: p.bankItems.map((b) => `${item(b)} \u2192 ${t(b.account)}`) }] : []),
    ...(p.unpresented.length > 0 ? [{ heading: `${t('Unpresented cheques and payments')}:`, items: p.unpresented.map((l) => `${item(l)} (${l.age_days} ${t('Days').toLowerCase()})`) }] : []),
    ...(p.uncredited.length > 0 ? [{ heading: `${t('Deposits not yet credited')}:`, items: p.uncredited.map((l) => `${item(l)} (${l.age_days} ${t('Days').toLowerCase()})`) }] : []),
  ];
};

/** An entry to review before it is posted. */
export const proposals: Record<string, (c: Context, v: Values) => Promise<Proposal>> = {
  /** Closing the books as of a date: every income and expense account
   * zeroed into the retained earnings account, with the net income by
   * location and the business's location hierarchies. */
  closeBooks: async (c, v) => {
    if (!v.retainedEarnings) throw new Error(t('Retained earnings account'));
    let hierarchyPath = ['Location'];
    try {
      const ofLocations = hierarchiesOf(await getHierarchy(asBusinessName(c.business)), 'Locations');
      if (ofLocations.length > 0) hierarchyPath = ['Location', ...ofLocations.map((h) => h.hierarchy)];
    } catch {
      // the close still works with just a Location breakdown
    }
    const preview = await previewCloseBooks({ business: asBusinessName(c.business), ledger: asLedgerName(c.ledger), asOfDate: v.asOfDate, retainedEarningsAccount: asAccountName(v.retainedEarnings), hierarchyPath });
    return {
      rows: proposalRows(preview.lines),
      summary: [{ label: t('Net income'), value: amount(preview.netIncomeMinor) }],
      lists: breakdown(`${t('Summary by division/location (informational — every division rolls into the one, combined Retained Earnings line above)')}:`, preview.groupBreakdown),
      data: preview,
    };
  },
  /** A purchase order for each item at or below its reorder level, up
   * to its maximum, from its preferred source. */
  generatePo: async (c) => {
    const orders = await proposePurchaseOrders(asBusinessName(c.business));
    if (orders.length === 0) throw new Error(t('Nothing to order: no stock is at or below its reorder level.'));
    return {
      rows: [],
      summary: [{ label: t('Purchase orders'), value: String(orders.length) }, { label: t('Total'), value: amount(orders.reduce((s, o) => s + o.quantity * o.unit_price_minor, 0)) }],
      lists: [{ heading: `${t('Proposed purchase orders')}:`, items: orders.map((o) => `${o.quantity} \u00d7 ${o.item} \u2014 ${o.location} \u2014 ${o.provider} \u2014 ${amount(o.unit_price_minor)}`) }],
      data: orders,
    };
  },
  /** What assembling the quantity of the item chosen would use. */
  assemble: async (c, v) => {
    const quantity = Number(v.quantity);
    if (!v.assembly || !(quantity > 0)) throw new Error(t('Choose the item and a quantity to assemble.'));
    if (!v.fromLocation || !v.toLocation) throw new Error(t('Choose where the components are and where the assemblies go.'));
    const uses = await previewAssembly(asBusinessName(c.business), asLedgerName(c.ledger), v.assembly, quantity);
    return {
      rows: [],
      summary: [{ label: t('Cost'), value: amount(uses.reduce((s, u) => s + u.cost_minor, 0)) }],
      lists: [{ heading: `${t('Components used')}:`, items: uses.map((u) => `${u.quantity} \u00d7 ${u.component} \u2014 ${amount(u.cost_minor)}`) }],
      data: uses,
    };
  },
  /** A sales invoice for each customer's dispatches not yet invoiced. */
  generateInvoices: async (c) => {
    const invoices = await proposeSalesInvoices(asBusinessName(c.business), asLedgerName(c.ledger));
    if (invoices.length === 0) throw new Error(t('Nothing to invoice: every dispatch is on an invoice.'));
    return {
      rows: [],
      summary: [{ label: t('Invoices'), value: String(invoices.length) }, { label: t('Total'), value: amount(invoices.reduce((s, i) => s + i.amount_minor + i.tax_minor, 0)) }],
      lists: [{ heading: `${t('Proposed invoices')}:`, items: invoices.map((i) => `${i.customer} \u2014 ${i.dispatches.join(', ')} \u2014 ${amount(i.amount_minor + i.tax_minor)}`) }],
      data: invoices,
    };
  },
  /** A bank statement imported (pasted in, CSV) and matched to the
   * ledger: the bank's own items, to post, and what is outstanding. */
  reconcile: async (c, v) => {
    if (!v.account) throw new Error(t('Choose the bank account.'));
    if ((v.statement ?? '').trim()) await importStatement(asBusinessName(c.business), v.account, v.statement);
    const p = await previewReconciliation(asBusinessName(c.business), asLedgerName(c.ledger), v.account, v.statementDate, parseSignedMinor(v.statementBalance));
    return { rows: proposalRows(p.postings), summary: reconciliationSummary(p), lists: reconciliationLists(p), data: p };
  },
  /** Whether the reconciliation agrees, before it is closed. */
  reconcileClose: async (c, v) => {
    if (!v.account) throw new Error(t('Choose the bank account.'));
    const p = await previewReconciliation(asBusinessName(c.business), asLedgerName(c.ledger), v.account, v.statementDate, parseSignedMinor(v.statementBalance));
    return { rows: [], summary: reconciliationSummary(p), lists: reconciliationLists(p), data: p };
  },
  /** The whole position as at the year end stated in the home currency:
   * each foreign currency's net assets at its rate, against the
   * translation reserve (docs/pm-reports-reference.md). */
  translate: async (c, v) => {
    const p = await previewTranslation(asBusinessName(c.business), asLedgerName(c.ledger), v.asOfDate);
    if (p.postings.length === 0) throw new Error(t('Nothing to translate: the position in the home currency is already as at this date.'));
    return {
      rows: proposalRows(p.postings),
      summary: p.lines.map((l) => ({ label: `${l.currency} ${t('net assets')}`, value: `${money(l.net_assets_minor)} \u00d7 ${(l.rate / 10000).toFixed(4)} = ${amount(l.translated_minor)}` })),
      data: p,
    };
  },
  /** Rolling the balance-sheet accounts over into a ledger (created when
   * new) as its opening balances, as of a date. */
  rollover: async (c, v) => {
    const target = rolloverTarget(v);
    if (!target) throw new Error(t('Name the new ledger first.'));
    if (!v.newLedger) {
      try {
        await createLedger(asBusinessName(c.business), asLedgerName(target));
      } catch (e) {
        // rolling into a ledger made by a half-finished attempt is fine
        if (!(e instanceof ApiError)) throw e;
      }
    }
    const resolved = await resolveRolloverLines({ business: asBusinessName(c.business), oldLedger: asLedgerName(c.ledger), newLedger: asLedgerName(target), asOfDate: v.asOfDate });
    return { rows: proposalRows(resolved.lines), data: resolved };
  },
};

/** Posting an accepted proposal. */
export const accepts: Record<string, (c: Context, v: Values, p: Proposal) => Promise<Outcome>> = {
  /** Posts the proposed close as one entry, CLOSE-<ledger>-<date>. */
  closeBooks: async (c, v, p) => {
    const preview = p.data as CloseBooksPreview;
    const reference = `CLOSE-${c.ledger}-${v.asOfDate}`;
    for (const line of preview.lines) {
      await stageLine({
        reference,
        business: asBusinessName(c.business),
        ledger: asLedgerName(c.ledger),
        transdate: v.asOfDate,
        account: asAccountName(line.account),
        accountId: line.accountId,
        amount_minor: line.amount_minor,
        memo: line.account === v.retainedEarnings ? 'Year-end close — net income retained' : 'Year-end close',
      });
    }
    await postJournalEntry(reference, asBusinessName(c.business), asLedgerName(c.ledger));
    return {
      title: `${t('Closed')}: ${reference}`,
      lines: [
        { label: t('Net income'), value: amount(preview.netIncomeMinor) },
        { label: t('Accounts zeroed'), value: String(preview.accountsZeroed) },
      ],
      lists: breakdown(`${t('By division/location profit center')}:`, preview.groupBreakdown),
      note: t("Every real balance-sheet account — Inventory, Cash, Accounts Receivable/Payable — is unchanged and needs no further action: its real, current balance is already the new period's opening balance."),
    };
  },
  /** Assembles the quantity: components out, assemblies in, their cost
   * moved into the assembly. */
  assemble: async (c, v) => {
    const made = await assembleFromBom(asBusinessName(c.business), asLedgerName(c.ledger), (v.reference ?? '').trim(), v.assembly, Number(v.quantity), v.fromLocation, v.toLocation, v.assemblyDate);
    return { title: `${t('Assembled')}: ${v.quantity} \u00d7 ${v.assembly}`, lines: [{ label: t('Reference'), value: made.reference }, { label: t('Cost'), value: amount(made.cost_minor) }] };
  },
  /** Writes the proposed sales invoices, INV-AUTO-<date>-<n>. */
  generateInvoices: async (c, v) => {
    const written = await generateSalesInvoices(asBusinessName(c.business), asLedgerName(c.ledger), v.invoiceDate);
    return { title: `${t('Invoices')}: ${written.length}`, lines: written.map((r) => ({ label: t('Invoice'), value: r })), note: t('The dispatches already posted the sales: each invoice is outstanding until a receipt is allocated to it.') };
  },
  /** Places the proposed purchase orders, PO-AUTO-<date>-<n>. */
  generatePo: async (c, v) => {
    const placed = await generatePurchaseOrders(asBusinessName(c.business), asLedgerName(c.ledger), v.orderDate);
    return { title: `${t('Purchase orders')}: ${placed.length}`, lines: placed.map((r) => ({ label: t('Purchase Order'), value: r })), note: t('Each is an ordinary purchase order: a Stock Receipt fulfils it.') };
  },
  /** Posts the bank's own items from the statement, BANK-<date>-<n>. */
  postBankItems: async (c, v) => {
    const r = await postBankItems(asBusinessName(c.business), asLedgerName(c.ledger), v.account, v.statementDate);
    return { title: r.reference ? `${t('Posted')}: ${r.reference}` : t("Nothing to post: every statement line is matched."), lines: [{ label: t("The bank's own items"), value: String(r.posted) }] };
  },
  /** Closes the reconciliation; what is outstanding is carried forward. */
  reconcileClose: async (c, v) => {
    const r = await closeReconciliation(asBusinessName(c.business), asLedgerName(c.ledger), v.account, v.statementDate, parseSignedMinor(v.statementBalance));
    return {
      title: `${t('Reconciled')}: ${v.account}, ${v.statementDate}`,
      lines: [
        { label: t('Ledger balance'), value: amount(r.ledgerBalanceMinor) },
        { label: t('Unpresented'), value: String(r.unpresented) },
        { label: t('Not yet credited'), value: String(r.uncredited) },
      ],
      note: t('What is outstanding is carried forward to the next statement.'),
    };
  },
  /** Posts the year-end translation, TRANSLATE-<ledger>-<date>-<n>. */
  translate: async (c, v) => {
    const reference = await translateToReportingCurrency(asBusinessName(c.business), asLedgerName(c.ledger), v.asOfDate);
    return {
      title: `${t('Translated')}: ${reference}`,
      lines: [],
      note: t('Subject to revision: translating this date again (revised rates, late entries) posts only the difference.'),
    };
  },
  /** Posts the opening balances into the new ledger. */
  rollover: async (c, v, p) => {
    const resolved = p.data as ResolvedRollover;
    const target = asLedgerName(rolloverTarget(v));
    for (const line of resolved.lines) {
      await stageLine({
        reference: resolved.reference,
        business: asBusinessName(c.business),
        ledger: target,
        transdate: v.asOfDate,
        account: asAccountName(line.account),
        amount_minor: line.amount_minor,
        memo: `Opening balance carried forward from ${c.ledger}`,
      });
    }
    await postJournalEntry(resolved.reference, asBusinessName(c.business), target);
    return {
      title: `${t('Rolled over')}: ${resolved.reference}`,
      lines: [
        { label: t('New ledger'), value: target },
        { label: t('Accounts carried forward'), value: String(resolved.accountsCarriedForward) },
      ],
    };
  },
};

/** A form whose saving says what was done (an Outcome shown under it). */
export const formOutcomes: Record<string, (c: Context, v: Values) => Promise<Outcome>> = {
  /** Creates a business (businessName) with its Actual and Budget
   * ledgers (financialYear), from the Chart of Accounts prototype of a
   * language (prototype), as a business type (businessType: its legal
   * structure, its partners, its questions' answers in questions), its
   * financial year's start and reporting frequency, and any further
   * currencies taken as cash (currencies); and its own admin user. */
  createBusiness: async (_c, v) => {
    const name = v.businessName?.trim() ?? '';
    if (!name || !v.financialYear?.trim()) throw new Error(t('Enter a business name and a financial year.'));
    const structures: Record<string, 'sole_trader' | 'partnership' | 'llc' | 'publicly_traded'> = { 'Sole Trader': 'sole_trader', Partnership: 'partnership', 'Pty Ltd Company': 'llc', 'Incorporated Company': 'publicly_traded' };
    const structure = structures[v.businessType ?? ''] ?? 'sole_trader';
    const list = (x: string | undefined) => (x ?? '').split(',').map((y) => y.trim()).filter(Boolean);
    const currencies = list(v.cashCurrencies?.replace(/\s+/g, ',')).map((x) => x.toUpperCase());
    const partners = list(v.partners);
    const made = await createBusiness(
      name,
      v.financialYear.trim(),
      `${v.prototype || 'English'} CoA`,
      currencies.length > 0 ? currencies : undefined,
      structure,
      (structure === 'partnership' || structure === 'llc') && partners.length > 0 ? partners : undefined,
      v.financialYearStart || undefined,
      (v.reportingFrequency || 'annual') as 'annual' | 'biannual' | 'quarterly' | 'monthly',
      (v.homeCurrency || '').trim().toUpperCase() || undefined
    );
    const answers = Object.fromEntries(
      (JSON.parse(v.questions || '[]') as { key: string; values: Values }[]).filter((q) => q.values.answer?.trim()).map((q) => [q.key, q.values.answer.trim()])
    );
    if (Object.keys(answers).length > 0) await saveBusinessTypeAnswers(name, answers);
    return {
      title: `${t('Business created')}: ${made.business}`,
      lines: [
        { label: t('Ledgers'), value: `${made.actualLedger}, ${made.budgetLedger}` },
        { label: t('Username'), value: made.businessAdmin.username },
        { label: t('Password'), value: made.businessAdmin.password },
      ],
      note: t('A dedicated admin user was also created for this business, with full access within it (but not the ability to create another business). Copy this password now \u2014 it is shown only once.'),
      set: { created: made.business },
    };
  },
  /** An incoming UBL 2.1 e-invoice (xml) from a provider, as a draft
   * purchase invoice; with a PO reference, checked against that order
   * (three-way match), any discrepancy listed. */
  importEInvoice: async (c, v) => {
    if (!v.xml || !v.provider) throw new Error(t('Provider'));
    const result = await importEInvoice(v.xml, asBusinessName(c.business), asLedgerName(c.ledger), asProviderName(v.provider), v.poReference || undefined);
    return result.discrepancies.length === 0
      ? { title: t('Imported successfully'), lines: [], note: 'A real, new draft invoice was created, no discrepancies found.' }
      : { title: t('Imported with discrepancies'), lines: result.discrepancies.map((d) => ({ label: d.field, value: `PO says ${d.poValue}, invoice says ${d.invoiceValue}` })), note: 'Review before posting.' };
  },
  /** A customer registering themselves: name, email and password (twice)
   * needed; a card only by its type and last 4 digits. */
  registerCustomer: async (_c, v) => {
    const name = (v.name ?? '').trim();
    const email = (v.email ?? '').trim();
    if (!name || !email || !v.password) throw new Error('Name, email, and password are required.');
    if (v.password !== v.confirmPassword) throw new Error('Passwords do not match.');
    if (v.cardLast4 && !/^\d{4}$/.test(v.cardLast4)) throw new Error('Card: enter just the last 4 digits.');
    try {
      await registerCustomer({
        name,
        email,
        phone: v.phone || null,
        address_line1: v.addressLine1 || null,
        city: v.city || null,
        region: v.region || null,
        postal_code: v.postalCode || null,
        country: v.country || null,
        preferred_language: v.preferredLanguage || null,
        password: v.password,
        card_label: v.cardType && v.cardLast4 ? `${v.cardType} ending ${v.cardLast4}` : null,
      });
    } catch (e) {
      throw e instanceof ApiError ? new Error(e.message) : new Error('Could not register \u2014 please ask staff for help.');
    }
    return { title: `Thanks, ${name}!`, lines: [], note: "Your registration is complete. Please hand this screen to a staff member \u2014 they'll verify your card and activate your account." };
  },
  /** Pays the employee chosen (employee) on a date (transdate): an hourly
   * employee for the hours worked (hours), a salaried one a month of the
   * yearly salary; on account, or paid at once (paymentMethod cash or
   * eft). Gross, the Medicare levy withheld, the superannuation accrued
   * on top, and the net paid. */
  payWages: async (c, v) => {
    const contact = v.employee ? await getContact(v.employee) : null;
    if (!contact) throw new Error(t('Select employee\u2026'));
    const hourly = !!contact.wage_minor_per_hour;
    if (hourly && !(Number(v.hours) > 0)) throw new Error('Enter real hours worked first.');
    const paid = await payEmployeeWages({
      business: asBusinessName(c.business),
      ledger: asLedgerName(c.ledger),
      employeeName: asEmployeeName(v.employee),
      hours: hourly ? Number(v.hours) : undefined,
      paymentMethod: !v.paymentMethod || v.paymentMethod === 'onaccount' ? undefined : v.paymentMethod,
      transdate: v.transdate || todayIsoDate(),
    });
    return {
      title: `${t('Paid')}: ${paid.reference}`,
      lines: [
        { label: t('Gross'), value: amount(paid.grossMinor) },
        { label: t('Medicare levy withheld'), value: amount(paid.medicareLevyMinor) },
        { label: t('Superannuation (employer cost)'), value: amount(paid.superannuationMinor) },
        { label: t('Net paid to employee'), value: amount(paid.netMinor) },
      ],
    };
  },
};

/** Headings, and lists or further headings with lists under them. */
export interface OutlinePart {
  heading: string;
  items?: string[];
  parts?: OutlinePart[];
}

/** What a forms screen shows as an outline. */
export const outlines: Record<string, (c: Context) => Promise<OutlinePart[]>> = {
  /** The business's staff: those company-wide, then each group of its
   * locations, each location and who works there. */
  orgChart: async (c) => {
    const chart = await getOrganizationChart(c.business);
    return [
      ...(chart.companyWideEmployees.length > 0 ? [{ heading: t('Company-wide staff'), items: chart.companyWideEmployees }] : []),
      ...chart.groups.map((g) => ({ heading: g.group, parts: g.locations.map((l) => ({ heading: l.location, items: l.employees })) })),
    ];
  },
};

const DISPLAY_LANGUAGE_KEY = 'display-language';
const storedLanguage = () => (typeof localStorage !== 'undefined' ? localStorage.getItem(DISPLAY_LANGUAGE_KEY) : null);

/** A Lines section's first rows, from the screen's parameters. */
export const lineLoads: Record<string, (c: Context, v: Values) => Promise<Values[]>> = {
  /** An empty cart. */
  emptyCart: async () => [],
  /** The General Journal's first, empty line. */
  journalStart: async () => [emptyRow() as unknown as Values],
  /** One empty invoice line to start from. */
  blankInvoiceLine: async () => [{ description: '', quantity: '', unitPrice: '', amount: '', tax: '' }],
  /** What the outlet chosen (outlet) has below its reorder level, each
   * topped up to its max level (or twice its reorder level). */
  restockSuggestions: async (_c, v) =>
    !v.outlet
      ? []
      : (await getBelowReorderStock())
          .filter((r) => r.location === v.outlet)
          .map((r) => ({ item: r.item, quantity: String(Math.max(1, (r.max_level ?? r.reorder_level * 2) - r.quantity_on_hand)) })),
};

// A restocking run's lines (the rows of its restockLines section).
const restockLines = (v: Values): RestockLineInput[] =>
  (JSON.parse(v.restockLines || '[]') as Values[]).filter((l) => l.item && Number(l.quantity) > 0).map((l) => ({ item: l.item, quantity: Number(l.quantity) }));

/** A page of a Pick section's entries (given the parameters, with limit
 * and offset) and how many there are in all. */
export const pickLists: Record<string, (c: Context, v: Values) => Promise<{ entries: (Choice & { note?: string })[]; total: number }>> = {
  /** The other locations the employee picked (picked) has a schedule at. */
  employeeOtherLocations: async (_c, v) => {
    if (v.pickedKind !== 'sub' || !v.picked) return { entries: [], total: 0 };
    const at = [...new Set((await getEmployeeSchedule(asEmployeeName(v.picked))).map((x) => x.location).filter((l) => l && l !== v.pickedMember))];
    return { entries: at.map((l) => ({ value: l, label: l })), total: at.length };
  },
  /** The sales (type AR, the default) or purchase (AP) invoices from a
   * source (source: manual, the default; pos; or all): reference, and
   * counterparty, status and document type beside it. */
  invoices: async (c, v) => {
    const page = await listInvoices(asBusinessName(c.business), asLedgerName(c.ledger), v.type === 'AP' ? 'AP' : 'AR', (v.source || 'manual') as 'manual' | 'pos' | 'all', Number(v.limit || 50), Number(v.offset || 0));
    return {
      total: page.totalCount,
      entries: page.rows.map((i) => ({ value: String(i.id), label: i.reference, note: `${i.counterparty} \u00b7 ${i.status}${i.document_type !== 'invoice' ? ` \u00b7 ${i.document_type}` : ''}` })),
    };
  },
};

// Accounts the Balance Sheet and P&L rest on: never renamed or deleted
// from the Chart of Accounts screen. Departments is the container of the
// department subtrees; the departments in it stay deletable.
const STRUCTURAL_ACCOUNTS = new Set(['Chart of Accounts', 'Asset', 'Liability', 'Equity', 'Income', 'Expense', 'Sales Revenue', 'Cost of Goods Sold', 'Inventory', 'Departments']);
const entityById = async (id: string) => (id ? (await getEntityTree()).find((e) => String(e.id) === id) ?? null : null);

/** A forms section's values, loaded again whenever the parameters change. */
export const sectionLoads: Record<string, (c: Context, v: Values) => Promise<Values>> = {
  /** The org chart's box picked (picked, pickedKind) and the location
   * hierarchy shown, for the move form's choices; where it is now. */
  orgMoveFrom: async (c, v) => {
    const moveBox = `${v.pickedKind ?? ''}\u0000${v.picked ?? ''}\u0000${v.hierarchy ?? ''}`;
    if (!v.picked) return { moveBox, destination: '' };
    if (v.pickedKind === 'employee') {
      const chart = await getOrgChartStructure(c.business);
      return { moveBox, destination: chart.departments.find((d) => d.employees.some((e) => e.name === v.picked))?.name ?? '' };
    }
    return { moveBox, destination: v.hierarchy ? ((await getHierarchyTag(v.picked, v.hierarchy)).parentName ?? '') : '' };
  },
  /** The employee picked (picked), for the manager's choices, and whom
   * they report to now. */
  orgManagerFrom: async (c, v) => {
    if (v.pickedKind !== 'employee' || !v.picked) return { managerOf: '', manager: '' };
    const chart = await getOrgChartStructure(c.business);
    const all = [...chart.departments.flatMap((d) => d.employees), ...chart.unassignedEmployees];
    return { managerOf: v.picked, manager: all.find((e) => e.name === v.picked)?.managerName ?? '' };
  },
  /** The item hierarchy shown (itemHierarchy), for the move form's
   * choices, and where the value picked (pickedValue) sits now. */
  itemMoveFrom: async (_c, v) => {
    if (!v.pickedValue || !v.itemHierarchy) return { itemMoveHierarchy: v.itemHierarchy ?? '', itemMoveTarget: '' };
    return { itemMoveHierarchy: v.itemHierarchy, itemMoveTarget: (await getHierarchyTag(v.pickedValue, v.itemHierarchy)).parentName ?? '' };
  },
  /** The location picked (picked): its city, type and open hours. */
  orgLocation: async (_c, v) => {
    if (v.pickedKind !== 'member' || !v.picked) return { city: '', locationType: 'Retail', openHours: '[]' };
    const [loc, hours] = await Promise.all([getLocationByName(v.picked), getLocationOpenHours(asLocationName(v.picked))]);
    return { city: loc.city, locationType: loc.location_type, openHours: weeklyJson(hours.map((h) => ({ day: h.day, from: h.opens_at, to: h.closes_at }))) };
  },
  /** The employee picked (picked): wage, salary, and the weekly schedule
   * at the location filed under (pickedMember). */
  orgEmployee: async (_c, v) => {
    if (v.pickedKind !== 'sub' || !v.picked) return { wage: '', salary: '', schedule: '[]' };
    const [contact, schedule] = await Promise.all([getContact(asEmployeeName(v.picked)), getEmployeeSchedule(asEmployeeName(v.picked))]);
    const money = (x: number | null | undefined) => (x == null ? '' : (x / 100).toFixed(2));
    return {
      wage: money(contact?.wage_minor_per_hour),
      salary: money(contact?.salary_minor_per_year),
      schedule: weeklyJson(schedule.filter((x) => x.location === v.pickedMember).map((x) => ({ day: x.day, from: x.starts_at, to: x.ends_at }))),
    };
  },
  /** The employee's (picked) weekly schedule at another location
   * (otherLocation), empty for a new one; the employee, for its choices. */
  otherSchedule: async (_c, v) => {
    if (v.pickedKind !== 'sub' || !v.picked || !v.otherLocation) return { employee: v.picked ?? '', newLocation: '', schedule: '[]' };
    const schedule = v.otherLocation === '+' ? [] : (await getEmployeeSchedule(asEmployeeName(v.picked))).filter((x) => x.location === v.otherLocation);
    return { employee: v.picked, newLocation: '', schedule: weeklyJson(schedule.map((x) => ({ day: x.day, from: x.starts_at, to: x.ends_at }))) };
  },
  /** Where the value or location picked (picked) sits now, and the
   * hierarchy shown, for the move form's choices. */
  moveFrom: async (_c, v) => {
    if (!v.picked || !v.hierarchy) return { moveHierarchy: v.hierarchy ?? '', moveTarget: '' };
    return { moveHierarchy: v.hierarchy, moveTarget: (await getHierarchyTag(v.picked, v.hierarchy)).parentName ?? '' };
  },
  /** The item picked (picked): its description, unit and UPC. */
  itemDetails: async (_c, v) => {
    if (v.pickedKind !== 'member' || !v.picked) return { description: '', unit: '', upc: '' };
    const it = await getItem(asItemName(v.picked)).catch(() => null);
    return { description: it?.description ?? '', unit: it?.unit_of_measure ?? '', upc: it?.upc ?? '' };
  },
  /** The location chosen (location): its type, time zone, city and
   * capacities, and its refrigerated section's. */
  locationDetails: async (c, v) => {
    const all = await ownLocations(c.business);
    const loc = all.find((l) => l.name === v.location);
    const cold = all.find((l) => l.name === `${v.location}${COLD_SUFFIX}`);
    const n = (x: number | null | undefined) => (x == null ? '' : String(x));
    return {
      locationType: loc?.location_type ?? '',
      timezone: loc?.timezone ?? 'UTC',
      city: loc?.city ?? '',
      bottleCapacity: n(loc?.bottle_capacity),
      cartonCapacity: n(loc?.carton_capacity),
      coldBottleCapacity: n(cold?.bottle_capacity),
      coldCartonCapacity: n(cold?.carton_capacity),
    };
  },
  /** The account chosen's (account) name, to rename it. */
  accountName: async (_c, v) => ({ name: (await entityById(v.account))?.name ?? '' }),
  /** The contact chosen's (contact) details: email, payment terms, credit
   * limit, wage or salary (as amounts), and preferred language. */
  contactDetails: async (_c, v) => {
    const found = v.contact ? await getContact(v.contact) : null;
    const amountOf = (minor: number | null | undefined) => (minor == null ? '' : (minor / 100).toFixed(2));
    return {
      email: found?.email ?? '',
      paymentTerms: found?.payment_terms_days == null ? '' : String(found.payment_terms_days),
      creditLimit: amountOf(found?.credit_limit_minor),
      wage: amountOf(found?.wage_minor_per_hour),
      salary: amountOf(found?.salary_minor_per_year),
      language: found?.preferred_language ?? '',
    };
  },
};

/** A forms screen's parameters' first values. */
export const paramLoads: Record<string, (c: Context) => Promise<Values>> = {
  /** The language this browser chose last, else the system default, else
   * English. */
  loginLanguage: async () => {
    const names = (await getLanguages()).map((l) => l.name);
    const stored = storedLanguage();
    const preferred = stored ?? (await getDefaultLanguage()).language;
    return { language: preferred && names.includes(preferred) ? preferred : names.includes('English') ? 'English' : names[0] ?? '' };
  },
  /** The session's business (else the first) and language (else this
   * browser's, else English). */
  sessionChoice: async () => {
    const [businesses, languages] = await Promise.all([getBusinesses(), getLanguages()]);
    const current = session.current;
    const names = languages.map((l) => l.name);
    const stored = storedLanguage();
    return {
      business: (current && businesses.some((b) => b.name === current.businessName) ? current.businessName : businesses[0]?.name) ?? '',
      language: (current && names.includes(current.languageName) ? current.languageName : stored && names.includes(stored) ? stored : names.includes('English') ? 'English' : names[0]) ?? '',
    };
  },
  /** The language the login screen starts in for a new visitor. */
  defaultLanguage: async () => ({ defaultLanguage: (await getDefaultLanguage()).language ?? '' }),
};

/** A forms screen's state, from its parameters: a name its sections'
 * When State matches, and lines to show. */
export const states: Record<string, (c: Context, v: Values) => Promise<{ state: string; lines?: { label: string; value: string }[]; note?: string }>> = {
  /** What is picked on Business Setup (pickedKind): a value of the
   * hierarchy shown (group, with what it is), a location, an employee
   * filed under one, or company-wide staff (staff). */
  orgPicked: async (_c, v) => {
    if (v.pickedKind === 'group')
      return { state: 'group', note: t('\u201c{value}\u201d is a value of the {hierarchy} reporting hierarchy \u2014 press Insert to add a location within it, \u201c+ Value within\u201d to add a value within it, or Delete to remove it.').replace('{value}', t(v.picked)).replace('{hierarchy}', t(v.hierarchy)) };
    if (v.pickedKind === 'member') return { state: 'location' };
    if (v.pickedKind === 'sub') return { state: v.pickedMember ? 'employee' : 'staff' };
    return { state: '' };
  },
  /** What is picked on the Items page (pickedKind): an item, with the
   * value of the hierarchy shown (hierarchy) it is in, or a group. */
  itemPicked: async (_c, v) =>
    v.pickedKind === 'member'
      ? { state: 'item', lines: v.hierarchy ? [{ label: t(v.hierarchy), value: v.pickedGroup ? t(v.pickedGroup) : t('Unassigned') }] : [] }
      : { state: v.pickedKind === 'group' ? 'group' : '' },
  /** The location chosen (location): retail, or warehouse (any other type). */
  locationKind: async (c, v) => {
    if (!v.location) return { state: '' };
    const loc = (await ownLocations(c.business)).find((l) => l.name === v.location);
    return { state: loc?.location_type === 'Retail' ? 'retail' : 'warehouse' };
  },
  /** A POS sale (its cart as JSON in cart): the subtotal, tax and
   * total, and the change due on cash tendered (cashTendered) for a cash
   * sale; ready once the cart has a line. */
  posSale: async (_c, v) => {
    const rows = JSON.parse(v.cart || '[]') as Values[];
    const minor = (x: string | undefined) => (x ? parseMinorUnits(x) : 0);
    const subtotal = rows.reduce((sum, r) => sum + Number(r.quantity || 0) * minor(r.unitPrice), 0);
    const tax = rows.reduce((sum, r) => sum + minor(r.tax), 0);
    const total = subtotal + tax;
    const lines = [
      { label: t('Subtotal'), value: amount(subtotal) },
      { label: t('Tax'), value: amount(tax) },
      { label: t('Total'), value: amount(total) },
    ];
    if (v.sale !== 'account' && (v.paymentMethod || 'cash') === 'cash') lines.push({ label: t('Change due:').replace(/:$/, ''), value: amount(Math.max(0, minor(v.cashTendered) - total)) });
    return { state: rows.length > 0 ? 'ready' : '', lines };
  },
  /** A new business: created once it has been (created), new before. */
  newBusiness: async (_c, v) => ({ state: v.created ? 'created' : 'new' }),
  /** A General Journal entry (its lines as JSON in lines): balanced
   * when it can be saved; the ledger's period status and the balance,
   * and a warning when its date (date) is in a closed period. */
  journalEntry: async (c, v) => {
    const rows = asJournal(JSON.parse(v.lines || '[]'));
    const period = await getPeriodStatus(asBusinessName(c.business), asLedgerName(c.ledger)).catch(() => null);
    const closedThrough = period?.locked_through_date ?? '';
    const difference = differenceMinor(rows);
    const balance =
      activeRows(rows).length === 0
        ? t('Add at least two lines to begin.')
        : canSave(rows)
          ? `\u2713 ${t('Balanced')}`
          : difference === 0
            ? t('Pick an account for every line to finish.')
            : `${t('Out of balance by')} ${amount(Math.abs(difference))}`;
    return {
      state: canSave(rows) ? 'balanced' : '',
      lines: [
        { label: t('Period'), value: closedThrough ? `${t('Closed through')} ${closedThrough}` : t('Period open') },
        { label: t('Balance'), value: balance },
      ],
      note:
        closedThrough && v.date && v.date <= closedThrough
          ? `${v.date} ${t('falls within a closed period (through')} ${closedThrough}) \u2014 ${t('this will be rejected unless the period is reopened first.')}`
          : '',
    };
  },
  /** A restocking run: lines to choose once an outlet is (lines, with what
   * it has below its reorder level), then its picking list (picking) until
   * every line is ticked off (picked). */
  restock: async (_c, v) => {
    if (!v.outlet) return { state: '' };
    if (!v.runReference) {
      const below = (await getBelowReorderStock()).filter((r) => r.location === v.outlet).length;
      return {
        state: 'lines',
        note:
          below > 0
            ? `${below} real product${below > 1 ? 's are' : ' is'} genuinely below its own reorder level at ${v.outlet} \u2014 pre-filled below, topped up to its own real max level. Adjust or remove any line, or add more.`
            : `Nothing at ${v.outlet} is currently below its own reorder level \u2014 add lines manually if you still want to restock ahead of demand.`,
      };
    }
    const picking = await getRestockPickingList(v.runReference, v.warehouse, restockLines(v));
    const left = picking.filter((l) => !l.picked).length;
    return left === 0
      ? { state: 'picked' }
      : { state: 'picking', note: `${left} line${left > 1 ? 's' : ''} still need${left === 1 ? 's' : ''} to be ticked off before this run can dispatch.` };
  },
  /** The contact chosen (contact): an employee (wage or salary) or any
   * other contact; its credit standing as a note. */
  contactKind: async (_c, v) => {
    if (!v.contact) return { state: '' };
    const entities = await getEntityTree();
    const employees = entities.find((e) => e.name === 'Employees');
    const employee = entities.some((e) => e.name === v.contact && e.parent_id === employees?.id);
    const credit = await getCreditStatus(v.contact).catch(() => null);
    const note = !credit
      ? ''
      : credit.limitMinor === null
        ? `Current balance: ${money(credit.balanceMinor)} \u2014 no credit limit set.`
        : credit.overLimit
          ? `${t('Over limit')} \u2014 current balance ${money(credit.balanceMinor)} exceeds the ${money(credit.limitMinor)} limit by ${money(-(credit.remainingMinor ?? 0))}.`
          : `Current balance ${money(credit.balanceMinor)} of ${money(credit.limitMinor)} limit \u2014 ${money(credit.remainingMinor ?? 0)} remaining.`;
    return { state: employee ? 'employee' : 'other', note };
  },
  /** The invoice chosen (invoice): a draft (draft; draft-note for a credit
   * note or debit memo) or posted (posted; posted-open while some is still
   * outstanding, shown). */
  invoiceState: async (_c, v) => {
    if (!v.invoice) return { state: '' };
    const invoice = await getInvoiceById(Number(v.invoice));
    if (invoice.status === 'draft') return { state: invoice.document_type === 'invoice' ? 'draft' : 'draft-note' };
    if (invoice.status !== 'posted') return { state: invoice.status };
    const { outstanding_minor } = await getInvoiceOutstanding(invoice.id);
    return { state: outstanding_minor > 0 ? 'posted-open' : 'posted', lines: [{ label: t('Outstanding:').replace(/:$/, ''), value: money(outstanding_minor) }] };
  },
  /** The account chosen (account): structural (never renamed or deleted
   * here) or editable; its name, account number and balance. */
  accountChosen: async (_c, v) => {
    const account = await entityById(v.account);
    if (!account) return { state: '' };
    const structural = STRUCTURAL_ACCOUNTS.has(account.name);
    return {
      state: structural ? 'structural' : 'editable',
      lines: [
        { label: t('Account'), value: t(account.name) },
        ...(account.accountnumber ? [{ label: t('Account Number'), value: account.accountnumber }] : []),
        ...(account.balance_minor != null ? [{ label: t('Balance'), value: money(account.balance_minor) }] : []),
      ],
      note: structural ? t("This account is structural to the Balance Sheet/P&L's own shape and can't be renamed or deleted here.") : '',
    };
  },
  /** Whether there is a business to choose (choose) or none yet (none). */
  businessesExist: async () => ({ state: (await getBusinesses()).length > 0 ? 'choose' : 'none' }),
  /** The stock take open (takeId): none, or draft or completed, with its
   * location, date and status. */
  stockTake: async (_c, v) => {
    if (!v.takeId) return { state: 'none' };
    const take = await getStockTake(Number(v.takeId));
    return { state: take.status, lines: [{ label: t('Stock Take'), value: `${take.location} \u2014 ${take.take_date} (${take.status})` }] };
  },
  /** How the employee chosen (employee) is paid: hourly (the wage), salaried
   * (the salary, and the month a payment covers), or norate (neither set
   * yet); nothing until one is chosen. */
  employeePay: async (_c, v) => {
    if (!v.employee) return { state: '' };
    const contact = await getContact(v.employee);
    if (!contact) return { state: '' };
    if (contact.wage_minor_per_hour) return { state: 'hourly', lines: [{ label: t('Hourly wage'), value: `${amount(contact.wage_minor_per_hour)}/hour` }] };
    if (contact.salary_minor_per_year) {
      const year = contact.salary_minor_per_year;
      return { state: 'salaried', lines: [{ label: t('Annual salary'), value: `${amount(year)}/year \u2014 ${t('this pays one real month')}: ${amount(Math.round(year / 12))}` }] };
    }
    return { state: 'norate', note: t('No real wage or salary configured for this employee yet \u2014 set one on the Contacts page first.') };
  },
  /** Whether the employee chosen (employee) is clocked in (in: against
   * which project, since when) or not (out); nothing until one is. */
  projectClock: async (_c, v) => {
    if (!v.employee) return { state: '' };
    const open = await getOpenProjectClock(asEmployeeName(v.employee)).catch(() => null);
    if (!open) return { state: 'out' };
    return {
      state: 'in',
      lines: [
        { label: t('Currently clocked in against'), value: open.project_expense_account },
        { label: t('Since'), value: new Date(open.clocked_in_at).toLocaleString() },
      ],
    };
  },
};

/** A forms screen's status line, reloaded after each form is saved. */
export const statuses: Record<string, (c: Context) => Promise<string>> = {
  /** Whether the session's ledger is closed, through when, and since when. */
  periodStatus: async (c) => {
    const status = await getPeriodStatus(asBusinessName(c.business), asLedgerName(c.ledger));
    const where = `${c.business} \u2014 ${c.ledger}: `;
    return status.locked_through_date
      ? `${where}${t('Closed')} through ${status.locked_through_date}${status.changed_at ? ` \u2014 set ${status.changed_at}` : ''}`
      : `${where}${t('Open')} \u2014 normal posting is allowed on any date${status.changed_at ? ` \u2014 last changed ${status.changed_at}` : ''}`;
  },
};

/** How a Lines section's rows change as they are edited: a change to a
 * row's field, a row added (Insert), a row removed (Delete). */
export type LineEdit = {
  change: (rows: Values[], index: number, field: string) => Values[];
  add: (rows: Values[]) => Values[];
  remove: (rows: Values[], index: number) => Values[];
};
const asJournal = (rows: Values[]) => rows as unknown as JournalRow[];
const fromJournal = (rows: JournalRow[]) => rows as unknown as Values[];
export const lineEdits: Record<string, LineEdit> = {
  /** A POS cart: edited in place; rows are added by scanning. */
  cart: {
    change: (rows) => rows,
    add: (rows) => rows,
    remove: (rows, index) => rows.filter((_, i) => i !== index),
  },
  /** The General Journal grid (journalGrid): one side per line, the
   * last line balancing the others, a line added when the last is
   * complete and the entry does not balance. */
  journal: {
    change: (rows, index, field) => {
      const next = asJournal(rows).map((r) => ({ ...r }));
      if (field === 'debit' && next[index].debit) next[index].credit = '';
      if (field === 'credit' && next[index].credit) next[index].debit = '';
      return fromJournal(autoBalanceTrailingRow(autoExpandIfTrailingRowFilled(next), index));
    },
    add: (rows) => fromJournal(addRow(asJournal(rows))),
    remove: (rows, index) => fromJournal(removeRowAt(asJournal(rows), index)),
  },
};

/** A Lines section's footer: a total per field. */
export const lineTotals: Record<string, (rows: Values[]) => Values> = {
  /** The General Journal's debit and credit totals. */
  journal: (rows) => ({ debit: amount(debitTotalMinor(asJournal(rows))), credit: amount(creditTotalMinor(asJournal(rows))) }),
};

/** What a scanned or typed code adds to a Lines section's rows. */
export const lineScans: Record<string, (c: Context, code: string, rows: Values[]) => Promise<Values[]>> = {
  /** An item by its UPC, or else the item whose name matches (exactly,
   * or else the first that contains it): one more of it in the cart, at
   * its retail price (none for an item of combinations, priced by the
   * server). */
  posItem: async (c, code, rows) => {
    const wanted = code.trim();
    if (!wanted) return rows;
    let item = await lookupItemByUpc(wanted).catch(() => null);
    if (!item) {
      const all = (await listItems(c.business)).rows;
      item = all.find((x) => x.name.toLowerCase() === wanted.toLowerCase()) ?? all.find((x) => x.name.toLowerCase().includes(wanted.toLowerCase())) ?? null;
    }
    if (!item) throw new Error(`${t('No item matches')} \u201c${wanted}\u201d.`);
    const name = item.name;
    const existing = rows.find((r) => r.item === name);
    if (existing) return rows.map((r) => (r === existing ? { ...r, quantity: String(Number(r.quantity || 0) + 1) } : r));
    const price = item.combinationValues ? '' : ((item.retail_price_minor ?? 0) / 100).toFixed(2);
    return [...rows, { item: name, quantity: '1', unitPrice: price, tax: '0.00' }];
  },
};

/** The trees of a Group Tree section, given the parameters. */
export const groupTrees: Record<string, (c: Context, v: Values) => Promise<GroupTree>> = {
  /** The values of one of the business's item hierarchies
   * (itemHierarchy), nested as they are. */
  itemValues: async (c, v) => {
    if (!v.itemHierarchy) return { groups: [], loose: [] };
    const values = hierarchiesOf(await getHierarchy(c.business), 'Items').find((h) => h.hierarchy === v.itemHierarchy)?.values ?? [];
    const tags = await getHierarchyAssignments(v.itemHierarchy);
    const build = (name: string): GroupNode => ({ name, label: t(name), members: [], children: values.filter((x) => tags[x] === name).sort((a, b) => a.localeCompare(b)).map(build) });
    return { groups: values.filter((x) => !(tags[x] && values.includes(tags[x]))).sort((a, b) => a.localeCompare(b)).map(build), loose: [] };
  },
  /** Every hierarchy of the business, saying what it is of, with its values. */
  allHierarchies: async (c) => ({
    groups: (await getHierarchy(c.business))
      .filter((h) => h.of)
      .sort((a, b) => a.hierarchy.localeCompare(b.hierarchy))
      .map((h) => ({
        name: h.hierarchy,
        label: `${t(h.hierarchy)} (${t(h.of ?? '')})`,
        members: h.values.slice().sort((a, b) => a.localeCompare(b)).map((x) => ({ name: x, label: t(x) })),
        children: [],
      })),
    loose: [],
  }),
  /** The business's items in the values of one of its item hierarchies
   * (hierarchy), nested as the values are; items in no value are loose.
   * Each item notes how many sources it has. */
  itemCatalog: async (c, v) => {
    const items = (await listItems(c.business)).rows;
    const values = v.hierarchy ? hierarchiesOf(await getHierarchy(c.business), 'Items').find((h) => h.hierarchy === v.hierarchy)?.values ?? [] : [];
    const tags = v.hierarchy ? await getHierarchyAssignments(v.hierarchy) : {};
    const member = (it: (typeof items)[number]): GroupMember => ({ name: it.name, label: t(it.name), note: it.source_count > 0 ? `${it.source_count} ${t(it.source_count === 1 ? 'source' : 'sources')}` : undefined });
    const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
    const build = (name: string): GroupNode => ({
      name,
      label: t(name),
      members: items.filter((it) => tags[it.name] === name).sort(byName).map(member),
      children: values.filter((x) => tags[x] === name).sort((a, b) => a.localeCompare(b)).map(build),
    });
    return {
      groups: values.filter((x) => !(tags[x] && values.includes(tags[x]))).sort((a, b) => a.localeCompare(b)).map(build),
      loose: items.filter((it) => !tags[it.name]).sort(byName).map(member),
    };
  },
};

groupTrees.orgChart = async (c, v) => {
  /** The business's organisation by one of its location hierarchies
   * (hierarchy): values within values, the locations in each with their
   * employees, locations in none, and the company-wide staff. */
  const chart = await getOrganizationChart(c.business);
  const hierarchy = v.hierarchy ?? '';
  const tree = hierarchy ? await getHierarchyTree(c.business, hierarchy) : [];
  const employeesAt = new Map(chart.groups.flatMap((g) => g.locations.map((l): [string, string[]] => [l.location, l.employees])));
  const location = (name: string): GroupMember => ({ name, label: t(name), members: (employeesAt.get(name) ?? []).map((e) => ({ name: e, label: e })) });
  const build = (name: string): GroupNode => ({
    name,
    label: t(name),
    members: tree.filter((x) => x.kind === 'location' && x.parent === name).map((x) => x.name).sort().map(location),
    children: tree.filter((x) => x.kind === 'value' && x.parent === name).map((x) => x.name).sort().map(build),
  });
  const placed = new Set(tree.filter((x) => x.kind === 'location').map((x) => x.name));
  return {
    groups: tree.filter((x) => x.kind === 'value' && !x.parent).map((x) => x.name).sort().map(build),
    loose: [...employeesAt.keys()].filter((l) => !placed.has(l)).sort().map(location),
    looseTitle: hierarchy ? t('Unassigned') : t('Locations'),
    top: chart.companyWideEmployees.map((e) => ({ name: e, label: e })),
    topTitle: t('Company-wide staff'),
    legend: hierarchy ? `${chart.business} \u2014 ${t(hierarchy)} ${t('for Locations')}` : `${chart.business} \u2014 ${t('Locations')}`,
  };
};

/** What a forms screen draws as an org chart: its boxes. */
export const orgCharts: Record<string, (c: Context, v: Values) => Promise<OrgChartBox[]>> = {
  /** The business's locations in the values of one of its location
   * hierarchies (hierarchy), values within values and the locations in
   * none unassigned; and its departments with their employees, the
   * employees in none unassigned, each employee's manager drawn. */
  businessOrgChart: async (c, v) => {
    const [locations, departments, chart] = await Promise.all([listLocations(asBusinessName(c.business)), listDepartments(c.business), getOrgChartStructure(c.business)]);
    const tree = v.hierarchy ? await getHierarchyTree(c.business, v.hierarchy) : [];
    const values = tree.filter((n) => n.kind === 'value');
    const byName = (a: string, b: string) => a.localeCompare(b);
    const boxes: OrgChartBox[] = [];
    for (const x of values.map((n) => n.name).sort(byName)) {
      const parent = values.find((n) => n.name === x)?.parent ?? null;
      boxes.push({ key: `div:${x}`, parentId: parent ? `div:${parent}` : null, label: x, kind: 'division' });
    }
    boxes.push({ key: 'unassigned:locations', parentId: null, label: 'Unassigned', kind: 'unassigned' });
    for (const l of locations.map((l) => l.name).sort(byName)) {
      const at = tree.find((n) => n.kind === 'location' && n.name === l)?.parent ?? null;
      boxes.push({ key: `loc:${l}`, parentId: at ? `div:${at}` : 'unassigned:locations', label: l, kind: 'location' });
    }
    for (const d of departments.map((d) => d.name).sort(byName)) boxes.push({ key: `dept:${d}`, parentId: null, label: d, kind: 'department' });
    boxes.push({ key: 'unassigned:departments', parentId: null, label: 'Unassigned (no department)', kind: 'unassigned' });
    const employee = (e: { name: string; managerName?: string | null }, department: string | null): OrgChartBox => ({
      key: `emp:${e.name}`,
      parentId: department ? `dept:${department}` : 'unassigned:departments',
      label: e.name,
      kind: 'employee',
      managerId: e.managerName ? `emp:${e.managerName}` : null,
    });
    for (const d of chart.departments) for (const e of d.employees) boxes.push(employee(e, d.name));
    for (const e of chart.unassignedEmployees) boxes.push(employee(e, null));
    return boxes;
  },
};

/** A menu's section, its links those the user's roles may open. */
export interface MenuSection {
  key: string;
  label: string;
  links: { href: string; label: string; notImplemented: boolean; isSubheading: boolean }[];
}

/** What a forms screen's Menu section lists. */
export const menus: Record<string, (c: Context) => Promise<MenuSection[]>> = {
  /** The live menu of the business (getMenuTree), as the web's sidebar
   * shows it: each section's links the user's roles may open, a section
   * left with none not shown. */
  serverMenu: async (c) =>
    (await getMenuTree(c.business))
      .map((s) => ({
        key: s.key,
        label: s.label,
        links: s.links
          .filter((l) => !l.requiredRoles || hasRole(auth.current, ...l.requiredRoles))
          .map((l) => ({ href: l.href, label: l.label, notImplemented: l.notImplemented, isSubheading: l.isSubheading })),
      }))
      .filter((s) => s.links.length > 0),
};
