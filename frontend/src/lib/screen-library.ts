// What the generated screens' behaviours share: their types, the
// helpers their entries use, and the shapes they give back. The
// behaviours themselves are made from the entities (Application /
// Behaviours) into screen-runtime.ts, which re-exports all of this. See
// docs/pm-frontend-reference.md.
//
// An action takes the context (business, ledger, the screen's fixed
// contact), the field values and the filled lines, makes the backend
// calls, and returns the message to show. A validation failure throws
// Invalid, whose message is shown as is.

import { auth, hasRole, session, translations } from '$lib/state.svelte';
import { formatAmount, formatDate, todayIsoDate } from '$lib/format';
import {
  getEntityTree,
  getAccounts,
  openAccount,
  renameAccount,
  closeAccount,
  listContacts,
  placePurchaseOrder,
  placeSalesOrder,
  receiveOrder,
  dispatchOrder,
  listContactTypes,
  createContact,
  createItem,
  deleteItem,
  listItems,
  listLocations,
  addLocationRule,
  allowedLocations,
  bindAddressLine,
  listAddressBindings,
  listLocationRules,
  removeLocationRule,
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
  setStorageCapacity,
  getHierarchyAssignments,
  setItem,
  getItem,
  addOrUpdateItemSource,
  deleteItemSource,
  getBomComponents,
  setBomComponent,
  deleteBomComponent,
  receiveIntoStorageStock,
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
  setItemPlace,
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
  getLocationCurrencies,
  nominateLocationCurrency,
  convertStorageSpace,
  openStorageContainer,
  hierarchiesOf,
  getCashFlowForecast,
  getBusinessConfigurationReport,
  createBusiness,
  getBusinessTypes,
  saveBusinessTypeAnswers,
  nominateBankAccount,
  buildBankCurrencyStructure,
  getBusinessTypeAccounts,
  sendReminder,
  resetReminder,
  getStorageSpaceReport,
  getBalanceSheet,
  getReportCurrencies,
  type CategoryTreeNode,
  type ProfitAndLoss,
  type ProfitAndLossComparisonLine,
  type ReconciliationPreview,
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
  closeBooks,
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
  rolloverToNewPeriod,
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
  setProfitCenterCategory,
  setItemProfitCenter,
  createProfitCenter,
  registerCustomer,
  authenticateCustomer,
  getStagedLines,
  removeStagedLine,
  getEntityHistory,
  getMenuItems,
  setMenuOverride,
  deleteMenuOverride,
  reorderEntities,
  consumeFromLots,
  getPickingList,
  confirmPickedLine,
  dispatchOrderFromPickingList,
  listLiveProjects,
  getMilestones,
  getProjectCostReport,
  listPrototypes,
  listPlant,
  listSkills,
  untagSkill,
  addQuotationLine,
  getRestockPickingList,
  confirmRestockPickedLine,
  dispatchRestockRun,
  type RestockLineInput,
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
  getMenuTree,
  getOrgChartStructure,
  setPayItem,
  removePayItem,
  listPayItems,
  setPayPeriods,
  getPayPeriods,
  listPayrollPrototypes,
  applyPayrollPrototype,
  savePayrollPrototype,
  setEmployeeManager,
  setTaxCode,
  listTaxCodes,
  setTaxAuthority,
  setTaxReturnBox,
  listTaxJurisdictions,
  getTaxReturn,
  settleTaxReturn,
  listTaxPrototypes,
  applyTaxPrototype,
  acquireFixedAsset,
  applyDepreciationPrototype,
  disposeFixedAsset,
  getTaxDepreciation,
  getTaxPool,
  borrowLoan,
  listLoans,
  getLoanSchedule,
  repayLoan,
  accrueLoanInterest,
  setDoubtfulDebtRule,
  listDoubtfulDebtRules,
  setDoubtfulPercent,
  getDoubtfulDebts,
  provideDoubtfulDebts,
  writeOffDebt,
  recoverDebt,
  prepayExpense,
  accrueAmount,
  listAccruals,
  getGrossProfit,
  createPriceList,
  getPriceLists,
  getPriceListPrices,
  setListPrice,
  setContactPriceList,
  getPrice,
  addLandedCost,
  listLandedCosts,
  getCashFlowStatement,
  setCashFlowActivity,
  shopCatalog,
  shopPickupLocations,
  placeShopOrder,
  shopOrders,
  setOnlineShop,
  shopProfile,
  shopShippingMethods,
  setShippingMethod,
  setShopSettings,
  setItemTaxCode,
  addCreditCard,
  addPettyCash,
  spendFromAccount,
  topUpPettyCash,
  payCreditCard,
  listSpendingAccounts,
  submitExpenseClaim,
  decideExpenseClaim,
  reimburseEmployee,
  listExpenseClaims,
  attachDocument,
  listAttachments,
  getAttachment,
  exportBankFile,
  setBankFileDetails,
  setPayeeBankDetails,
  setDatedExchangeRate,
  listDatedExchangeRates,
  setTranslationTreatment,
  setQuarantineLocation,
  createChecklist,
  addCheck,
  listChecklists,
  getChecklist,
  startInspection,
  recordInspectionResult,
  finishInspection,
  listInspections,
  getInspection,
  holdStock,
  disposeNonconformance,
  listNonconformances,
  addInstrument,
  calibrateInstrument,
  listInstruments,
  useInInspection,
  startControlInspection,
  getBatchRecord,
  instrumentImpact,
  qualityReview,
  listPrepayments,
  listFbtPrototypes,
  applyFbtPrototype,
  listBenefitCategories,
  recordFringeBenefit,
  listFringeBenefits,
  getFbtReturn,
  lodgeFbtReturn,
  listIncomeTaxPrototypes,
  applyIncomeTaxPrototype,
  listProfitShares,
  setProfitShare,
  getIncomeTax,
  provideIncomeTax,
  addContactDetailType,
  retireContactDetailType,
  listContactPersonTypes,
  listAddressTypes,
  listPhoneTypes,
  listAssetClasses,
  listDepreciationPrototypes,
  listFixedAssets,
  getDepreciationSchedule,
  setAssetClass,
  deleteEmployeeManager,
  stageAPPayment,
  getInvoiceOutstanding,
  proposeAllocation,
  currencyShortfall,
  stagedShortfalls,
  recordSettlement as postSettlement,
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
import { freshReference } from '$lib/canned-journal';

/** A group tree's member (an item in a group) or a group (a value of a
 * hierarchy), with the members and groups within it. */
export interface GroupMember { name: string; label: string; note?: string; members?: GroupMember[] }
export interface GroupNode { name: string; label: string; members: GroupMember[]; children: GroupNode[] }
/** A group tree: its groups, the members in none (loose, under its
 * looseTitle), any sub-members in no member (top, under its topTitle),
 * and its legend. */
export interface GroupTree { groups: GroupNode[]; loose: GroupMember[]; looseTitle?: string; top?: GroupMember[]; topTitle?: string; legend?: string }
/** The business's own Items root's id. *//** A weekly grid's lines, as JSON, from open hours or a schedule. */
export const weeklyJson = (lines: { day: string; from: string; to: string }[]) => JSON.stringify(lines.map((l) => ({ day: l.day, from_time: l.from, to_time: l.to })));
export const weeklyLines = (json: string | undefined) => {
  try {
    return (JSON.parse(json || '[]') as { day: string; from_time: string; to_time: string }[]);
  } catch {
    return [];
  }
};
/** The business's own Locations root's id. */
export const locationsRootId = async (business: string) => {
  const tree = await getEntityTree();
  const biz = tree.find((e) => e.name === business);
  return tree.find((e) => e.name === 'Locations' && e.parent_id === biz?.id)?.id;
};

export const itemsRootId = async (business: string) => {
  const tree = await getEntityTree(business);
  const biz = tree.find((e) => e.name === business);
  return tree.find((e) => e.name === 'Items' && e.parent_id === biz?.id)?.id;
};

export const ownLocations = async (business: string) => (await listLocations(asBusinessName(business)));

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

export const t = (word: string) => translations.current[word] ?? word;

// --- choice sources -----------------------------------------------------------

export const named = (es: { name: string }[]): Choice[] => es.map((e) => ({ value: e.name, label: e.name }));
export const under = (es: EntityNode[], parentName: string) => es.filter((e) => es.find((p) => p.id === e.parent_id)?.name === parentName);

export const STOCK_BY_LOCATION = '\u0000location';
export const STOCK_BY_PROVIDER = '\u0000provider';

/** Report axes as choices: Consolidated, then each axis that can group a
 * report (Item, Location and the business's hierarchies) under its own
 * heading, the whole axis first and then each of its values
 * ("Division::South Australia"). */
export async function axisChoices(business: string, ledger: string): Promise<Choice[]> {
  let values: Record<string, string[]> = { Item: [], Location: [] };
  let groups: Record<string, string> = {};
  try {
    ({ values, groups } = await getAxes(business, ledger));
  } catch {
    // the whole axes still work without their values
  }
  const sideOf = (axis: string) => (axis === 'Item' ? 'item' : axis === 'Location' ? 'location' : groups[axis]);
  const axes = ['Item', ...Object.keys(values).filter((k) => !['Item', 'Location'].includes(k) && groups[k] === 'item'), 'Location', ...Object.keys(values).filter((k) => !['Item', 'Location'].includes(k) && groups[k] === 'location'), ...Object.keys(values).filter((k) => groups[k] === 'account')];
  return [
    { value: 'Consolidated', label: 'Consolidated' },
    ...axes.flatMap((axis) => [
      { value: axis, label: axis, group: axis, side: sideOf(axis) },
      ...(values[axis] ?? []).map((v) => ({ value: `${axis}::${v}`, label: v, group: axis, side: sideOf(axis) })),
    ]),
  ];
}
export const axisOf = (selection: string) => selection.split('::')[0];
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
export const againstAxis = (choices: Choice[], other: string): Choice[] => {
  const side = choices.find((c) => c.value === axisOf(other))?.side;
  return choices.filter((c) => c.value === 'Consolidated' || !side || c.side !== side);
};

// --- reactions: run when a field marked Reacts changes ---------------------------

export async function onHandAtFrom(v: Values): Promise<string> {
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
export async function keepAxesApart(c: Context, v: Values, changed: 'outerAxis' | 'innerAxis'): Promise<Patch> {
  const other = changed === 'outerAxis' ? 'innerAxis' : 'outerAxis';
  if (!v[other] || v[other] === 'Consolidated') return {};
  const choices = await axisChoices(c.business, c.ledger);
  const sideOf = (sel: string) => choices.find((ch) => ch.value === axisOf(sel))?.side;
  return sideOf(v[changed]) && sideOf(v[changed]) === sideOf(v[other]) ? { values: { [other]: 'Consolidated' } } : {};
}

// --- totals ------------------------------------------------------------------

export const subtotal = (lines: Line[]) => lines.reduce((sum, l) => sum + (l.itemName.trim() ? l.quantity * l.unitPriceMinor : 0), 0);

// --- actions -----------------------------------------------------------------

export const lineTaxAt = (values: Values) => (l: Line) =>
  values.taxRate ? Math.round(l.quantity * l.unitPriceMinor * (Number(values.taxRate) / 100)) : 0;

/** The lines that are real catalogue items, which move stock. */
export async function stockLines(business: string, lines: Line[]): Promise<Line[]> {
  const items = new Set((await listItems(business)).rows.map((i) => i.name));
  return lines.filter((l) => items.has(l.itemName));
}

/** An on-account invoice (AP or AR) with its stock movement, posted in one
 * backend transaction (postOnAccountInvoice). */
export async function onAccount(kind: 'AP' | 'AR', c: Context, v: Values, lines: Line[], counterparty: string, location: string, account: string, taxAccount: string): Promise<void> {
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

export const itemLines = (lines: Line[]) => lines.map((l) => ({ ...l, itemName: asItemName(l.itemName), taxMinor: l.taxMinor ?? 0 }));

// --- records -------------------------------------------------------------------

/** The records a screen lists below its form, refreshed after each action. */
// Every vocabulary word with its translations, kept until something
// changes one (forgetWords), since searching filters it as each letter is
// typed; and each language's text direction.
export let wordsKept: Promise<VocabularyWord[]> | null = null;
export const allWords = () => (wordsKept ??= getVocabularyWords().catch((e) => { wordsKept = null; throw e; }));
export const forgetWords = () => { wordsKept = null; };
export const directions: Record<string, Promise<'ltr' | 'rtl'>> = {};
export const directionOf = (language: string) =>
  (directions[language] ??= getLanguageDirection(language).then((d): 'ltr' | 'rtl' => (d.direction === 'RTL' ? 'rtl' : 'ltr'), (): 'ltr' | 'rtl' => 'ltr'));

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

export const money = (minor: number) => formatAmount(minor, auth.current?.user.number_format ?? '1 000.00');

/** A tree of categories as rows, each under its ancestors. */
export function treeRows(section: string, nodes: CategoryTreeNode[], cellOf: (n: CategoryTreeNode) => Record<string, string>, ancestors: string[] = []): ReportRow[] {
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
export function statementRows(key: string, pl: ProfitAndLoss): ReportRow[] {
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
export function totalCells(amountMinor: number, normal: 'debit' | 'credit'): { cells: Record<string, string>; contra: string[] } {
  const isNormal = amountMinor >= 0;
  const side = (normal === 'debit') === isNormal ? 'debit' : 'credit';
  const shown = amountMinor === 0 ? '' : isNormal ? money(Math.abs(amountMinor)) : `(${money(Math.abs(amountMinor))})`;
  return { cells: { [side]: shown }, contra: isNormal ? [] : [side] };
}

export const line = (key: string, cells: Record<string, string>, more: Partial<ReportRow> = {}): ReportRow => ({ key, depth: 0, ancestors: [], parent: false, cells, ...more });
/** A count in the user's number format (no decimals). */
export const units = (n: number) => n.toLocaleString(auth.current?.user.number_format?.includes(',') ? 'de-DE' : 'en-US');
export const count = (n: number | null | undefined) => (n == null ? '' : String(n));

export const reminderLevel = (l: number) => t(l === 0 ? 'None sent' : l === 1 ? 'Level 1 (polite)' : l === 2 ? 'Level 2' : 'Level 3 (firm)');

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
/** A party's posted invoices on one side with something outstanding,
 * the oldest first, with the allocation proposed for the amount being paid
 * (amount): the credit notes used on each (credit) and the amount to
 * allocate, for confirmation; then, if the amount is more than they owe, a
 * row for the credit note it leaves. None when they cannot be read: the
 * payment can still be recorded, and is then allocated as proposed. */
export async function outstandingInvoices(c: Context, side: 'AP' | 'AR', party: string, amount: string): Promise<FormRecord[]> {
  if (!party) return [];
  try {
    const minor = amount.trim() ? parseMinorUnits(amount) || 0 : 0;
    const proposal = await proposeAllocation(asBusinessName(c.business), asLedgerName(c.ledger), side, party, minor);
    const money = (m: number) => (m / 100).toFixed(2);
    const rows: FormRecord[] = proposal.map((p) => ({
      key: String(p.invoice_id),
      title: p.reference,
      values: { allocate: p.allocate_minor > 0 ? money(p.allocate_minor) : '', proposedFor: amount },
      options: {},
      cells: { reference: p.reference, date: p.invoice_date, outstanding: money(p.outstanding_minor), credit: p.credit_minor > 0 ? money(p.credit_minor) : '' },
    }));
    // A payment in a foreign currency with less of it held: the shortfall
    // bought first, its price shown for approval (saving approves it).
    if (side === 'AP' && minor > 0) {
      const fx = await currencyShortfall(asBusinessName(c.business), asLedgerName(c.ledger), party, minor);
      if (fx.short_minor > 0)
        rows.push({ key: 'fx', title: t('Currency to buy'), values: { allocate: fx.rate === undefined ? '' : money(fx.cost_minor), fxCost: String(fx.cost_minor), proposedFor: amount }, options: {}, readonly: true, mark: 'fx',
          cells: { reference: t('Currency to buy'), date: '', outstanding: `${fx.currency} ${money(fx.short_minor)}`, credit: fx.rate === undefined ? '' : `@ ${(fx.rate / 10000).toFixed(4)}` } });
    }
    const left = minor - proposal.reduce((t, p) => t + p.allocate_minor, 0);
    if (left > 0)
      rows.push({ key: 'credit-note', title: t('Credit note'), values: { allocate: money(left), proposedFor: amount }, options: {}, readonly: true, mark: 'credit-note', cells: { reference: t('Left over: a credit note'), date: '', outstanding: '', credit: '' } });
    return rows;
  } catch {
    return [];
  }
}

/** A payment to a provider (AP) or a receipt from a customer (AR), posted
 * and allocated in one transaction as the allocations table says (as
 * JSON). If the table was proposed for another amount than the one being
 * saved, none is sent and the backend allocates as it proposes. */
export async function recordSettlement(c: Context, v: Values, side: 'AP' | 'AR'): Promise<Values> {
  const isPayment = side === 'AP';
  const reference = (v.reference ?? '').trim();
  const party = v.party ?? '';
  if (!reference || !party || !v.amount) throw new Invalid(t(isPayment ? 'Reference, provider, and amount are all required.' : 'Reference, customer, and amount are all required.'));
  const amount_minor = parseMinorUnits(v.amount);
  const table = JSON.parse(v.allocations || '[]') as { key: string; values: Values }[];
  const rows = table.filter((r) => /^\d+$/.test(r.key));
  const current = table.every((r) => (r.values.proposedFor ?? '') === v.amount);
  // The price shown for currency to buy, approved by saving.
  const fx = table.find((r) => r.key === 'fx');
  const approvedFx = current && fx ? Number(fx.values.fxCost) : undefined;
  const allocations = current ? rows.map((r) => ({ invoiceId: Number(r.key), minor: parseMinorUnits(r.values.allocate || '0') || 0 })) : [];
  const allocated = allocations.reduce((sum, a) => sum + a.minor, 0);
  if (allocated > amount_minor) throw new Invalid(t(isPayment ? 'More is allocated to invoices than is being paid.' : 'More is allocated to invoices than is being received.'));
  const done = await postSettlement(
    { side, business: asBusinessName(c.business), ledger: asLedgerName(c.ledger), counterparty: party, reference, amount_minor, transdate: v.transdate || todayIsoDate(), description: v.description || undefined },
    allocations,
    approvedFx
  );
  const note = done.credit_note ? ` ${t('Credit note')} ${done.credit_note}.` : '';
  return { message: `${t(isPayment ? 'Payment recorded.' : 'Receipt recorded.')} ${reference}${note}` };
}

/** A form's saving. */
/** Asks before something that cannot be undone: a confirm dialog (the
 * terminal UI shows the same dialog, docs/tui-design.md). */
export const confirmed = (question: string) => window.confirm(question);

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

/** A card's items: a text and a note beside it. */
export type Card = { text: string; note?: string }[];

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

/** A file to save: its name, type and content (base64). */
export interface Download {
  name: string;
  type: string;
  base64: string;
}

/** A node of a tree screen: its dot-separated path, its name (as shown)
 * and small tags beside it, each with its class. */
export interface TreeNode {
  path: string;
  /** What choosing it sets (a Tree section's Sets parameter). */
  id?: string;
  name: string;
  tags: { text: string; class: string }[];
}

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
/** What a public page tells search engines and link previews. */
export interface Head {
  title?: string;
  description?: string;
  keywords?: string;
  canonical?: string;
  type?: string;
  jsonLd?: unknown;
}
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
  /** Files it offers to download, each its content in base64. */
  files?: { label: string; name: string; type: string; base64: string }[];
  note?: string;
  /** Parameters it sets (a forms screen's). */
  set?: Values;
}

export const amount = (minor: number) => formatAmount(minor, auth.current?.user.number_format ?? '1 000.00');
export const proposalRows = (lines: { account: string; amount_minor: number }[]): ProposalRow[] =>
  lines.map((l) => ({ account: l.account, debit: l.amount_minor > 0 ? amount(l.amount_minor) : '', credit: l.amount_minor < 0 ? amount(-l.amount_minor) : '' }));
export const breakdown = (heading: string, groups: { group: string | null; netIncomeMinor: number }[]): Listing[] =>
  groups.length > 0 ? [{ heading, items: groups.map((d) => `${d.group ?? t('(no division)')}: ${amount(d.netIncomeMinor)}`) }] : [];
// The ledger a rollover goes into: the one chosen, or the new one named.
export const rolloverTarget = (v: Values) => v.newLedger || (v.newLedgerName ?? '').trim();

// A reconciliation's figures, and its outstanding items, for its proposals.
export const parseSignedMinor = (text?: string) => {
  const s = (text ?? '').trim();
  return s.startsWith('-') ? -parseMinorUnits(s.slice(1)) : parseMinorUnits(s);
};
export const reconciliationSummary = (p: ReconciliationPreview) => [
  { label: t('Matched'), value: String(p.matched) },
  { label: t('Ledger balance'), value: amount(p.ledger_balance_minor) },
  { label: t('Statement balance'), value: amount(p.statement_balance_minor) },
  { label: t('Difference'), value: amount(p.difference_minor) },
];
export const reconciliationLists = (p: ReconciliationPreview): Listing[] => {
  const item = (l: { date: string; reference: string; description: string; amount_minor: number }) => `${l.date} ${l.reference || l.description}: ${amount(l.amount_minor)}`;
  return [
    ...(p.bankItems.length > 0 ? [{ heading: `${t("The bank's own items")}:`, items: p.bankItems.map((b) => `${item(b)} \u2192 ${t(b.account)}`) }] : []),
    ...(p.unpresented.length > 0 ? [{ heading: `${t('Unpresented cheques and payments')}:`, items: p.unpresented.map((l) => `${item(l)} (${l.age_days} ${t('Days').toLowerCase()})`) }] : []),
    ...(p.uncredited.length > 0 ? [{ heading: `${t('Deposits not yet credited')}:`, items: p.uncredited.map((l) => `${item(l)} (${l.age_days} ${t('Days').toLowerCase()})`) }] : []),
  ];
};

/** Headings, and lists or further headings with lists under them. */
export interface OutlinePart {
  heading: string;
  items?: string[];
  parts?: OutlinePart[];
}

export const DISPLAY_LANGUAGE_KEY = 'display-language';
export const storedLanguage = () => (typeof localStorage !== 'undefined' ? localStorage.getItem(DISPLAY_LANGUAGE_KEY) : null);

// A restocking run's lines (the rows of its restockLines section).
export const restockLines = (v: Values): RestockLineInput[] =>
  (JSON.parse(v.restockLines || '[]') as Values[]).filter((l) => l.item && Number(l.quantity) > 0).map((l) => ({ item: l.item, quantity: Number(l.quantity) }));

// Accounts the Balance Sheet and P&L rest on: never renamed or deleted
// from the Chart of Accounts screen.
export const STRUCTURAL_ACCOUNTS = new Set(['Chart of Accounts', 'Asset', 'Liability', 'Equity', 'Income', 'Expense', 'Sales Revenue', 'Cost of Goods Sold', 'Inventory']);
export const entityById = async (id: string) => (id ? (await getEntityTree()).find((e) => String(e.id) === id) ?? null : null);

/** How a Lines section's rows change as they are edited: a change to a
 * row's field, a row added (Insert), a row removed (Delete). */
export type LineEdit = {
  change: (rows: Values[], index: number, field: string) => Values[];
  add: (rows: Values[]) => Values[];
  remove: (rows: Values[], index: number) => Values[];
};
export const asJournal = (rows: Values[]) => rows as unknown as JournalRow[];
export const fromJournal = (rows: JournalRow[]) => rows as unknown as Values[];

/** A menu's section, its links those the user's roles may open. */
export interface MenuSection {
  key: string;
  label: string;
  links: { href: string; label: string; notImplemented: boolean; isSubheading: boolean }[];
}