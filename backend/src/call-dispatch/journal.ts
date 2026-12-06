// Converted from routes/journal.ts. Mounted (old route) with requireAuth
// for the whole router; POST/DELETE further require Administrator or
// Bookkeeper, replicated per-function here. canPostToLedger (the one,
// real enforcement point for "one active ledger per business, but the
// old one stays postable for real corrections") is replicated exactly
// as the old route's own local helper did it.
import {
  stageLine,
  getStagedLines,
  removeStagedLine,
  postJournalEntry,
  createRecurringJournal,
  reverseJournalEntry,
  closeBooks,
  createLedger,
  rolloverToNewPeriod,
  resolveRolloverLines,
  previewCloseBooks,
  setCurrencyExchangeRate,
  listBusinessCurrencies,
  addBusinessCurrency,
  addBankAccount,
  listShipments,
  listJobs,
  getJob,
  createJob,
  issueToJob,
  bookTimeToJob,
  closeJob,
  listUnshippedDispatches,
  recordShipment,
  markDelivered,
  setContactCurrency,
  buyCurrency,
  sellCurrency,
  previewTranslation,
  getReconcilableAccounts,
  importStatement,
  previewReconciliation,
  postBankItems,
  closeReconciliation,
  translateToReportingCurrency,
  listJournalEntries,
  listRecurringJournals,
  listStagedEntries,
  listStagedPayments,
  proposePurchaseOrders,
  generatePurchaseOrders,
  discardStagedEntry,
  countJournalEntries,
  getJournalEntry,
  PostingError,
  ValidationError,
  NotFoundError,
  asBusinessName,
  asLedgerName,
  asAccountName,
  asUserId,
} from '../db.js';
import { canUserPostToLedger, type AuthenticatedUser } from '../auth.js';
import { CallError, encodeStringList, decodeStringList, encodeRecordList, requireAuth, requireRole, row, table, type BackendCall } from '../call-dispatch.js';

const NOT_ACTIVE_LEDGER_ERROR = (ledger: string) =>
  `"${ledger}" is not this business's current active ledger — posting there requires Administrator, Accountant, or this business's own Business Admin.`;

function requirePostableLedger(user: AuthenticatedUser, business: string, ledger: string): void {
  if (!canUserPostToLedger(asBusinessName(business), asLedgerName(ledger), user)) {
    throw new CallError(403, NOT_ACTIVE_LEDGER_ERROR(ledger));
  }
}

export const journalFunctions: Record<string, BackendCall> = {
  // Positional args: [0] business, [1] ledger, [2] limit, [3] offset.
  // {rows, totalCount} uses the denormalized-totals+sentinel-row pattern
  // (reference is never empty) — same technique as items.ts's listItems.
  listJournalEntries: (v, user) => {
    requireAuth(user);
    const [business, ledger, limitRaw, offsetRaw] = v;
    if (!business || !ledger) throw new CallError(400, 'business and ledger are required.');
    const limit = limitRaw ? Number(limitRaw) : 100;
    const offset = offsetRaw ? Number(offsetRaw) : 0;
    const rows = listJournalEntries(asBusinessName(business), asLedgerName(ledger), limit, offset);
    const totalCount = String(countJournalEntries(asBusinessName(business), asLedgerName(ledger)));
    interface JournalEntryRow {
      journal_id: string;
      occurrence_date: string;
      reference: string;
      description: string;
      business: string;
      ledger: string;
      recurrence: string;
      posted_by: string;
      total_debit_minor: string;
      total_credit_minor: string;
      currency: string;
      totalCount: string;
    }
    const header: (keyof JournalEntryRow)[] = ['journal_id', 'occurrence_date', 'reference', 'description', 'business', 'ledger', 'recurrence', 'posted_by', 'total_debit_minor', 'total_credit_minor', 'currency', 'totalCount'];
    if (rows.length === 0) {
      return table<JournalEntryRow>(header, [{ journal_id: '', occurrence_date: '', reference: '', description: '', business: '', ledger: '', recurrence: '', posted_by: '', total_debit_minor: '', total_credit_minor: '', currency: '', totalCount }]);
    }
    return table<JournalEntryRow>(
      header,
      rows.map((r) => ({
        journal_id: String(r.journal_id),
        occurrence_date: r.occurrence_date ?? '',
        reference: r.reference,
        description: r.description,
        business: r.business,
        ledger: r.ledger,
        recurrence: r.recurrence,
        posted_by: r.posted_by,
        total_debit_minor: String(r.total_debit_minor),
        total_credit_minor: String(r.total_credit_minor),
        currency: r.currency ?? '',
        totalCount,
      }))
    );
  },
  // Positional args: [0] business, [1] ledger, [2] journalId, [3] date.
  // Row: header fields, then lines encoded via encodeRecordList.
  getJournalEntry: (v, user) => {
    requireAuth(user);
    const [business, ledger, journalIdRaw, date] = v;
    if (!business || !ledger || !journalIdRaw || !date) throw new CallError(400, 'business, ledger, journalId and date are all required.');
    const entry = getJournalEntry(asBusinessName(business), asLedgerName(ledger), Number(journalIdRaw), date);
    if (!entry) throw new CallError(404, 'Not found.');
    return row(
      entry.journal_id,
      entry.occurrence_date,
      entry.reference,
      entry.description,
      entry.business,
      entry.ledger,
      entry.recurrence,
      entry.posted_by,
      entry.total_debit_minor,
      entry.total_credit_minor,
      entry.currency,
      encodeRecordList(['account', 'accountnumber', 'amount_minor', 'memo'], entry.lines)
    );
  },
  // Positional args: [0] reference, [1] business, [2] ledger, [3] description,
  // [4] transdate, [5] account, [6] accountId, [7] amount_minor, [8] memo.
  stageLine: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [reference, business, ledger, description, transdate, account, accountIdRaw, amountMinorRaw, memo] = v;
    if (!reference || !business || !ledger || !account || !amountMinorRaw) {
      throw new CallError(400, 'reference, business, ledger, account and amount_minor are all required.');
    }
    requirePostableLedger(u, business, ledger);
    try {
      stageLine({
        reference,
        business: asBusinessName(business),
        ledger: asLedgerName(ledger),
        description: description || undefined,
        transdate: transdate || undefined,
        account: asAccountName(account),
        accountId: accountIdRaw ? Number(accountIdRaw) : undefined,
        amount_minor: Number(amountMinorRaw),
        memo: memo || undefined,
      });
      return row();
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: [0] reference, [1] business, [2] ledger. No live
  // frontend caller (already commented out as unused in api.ts) — built
  // anyway for a complete backend surface.
  getStagedLines: (v, user) => {
    requireAuth(user);
    const [reference, business, ledger] = v;
    if (!reference || !business || !ledger) throw new CallError(400, 'reference, business and ledger are all required.');
    return table(['reference', 'business', 'ledger', 'description', 'transdate', 'account', 'amount_minor', 'memo', 'bankReference'], getStagedLines(reference, asBusinessName(business), asLedgerName(ledger)));
  },
  // Positional args: [0] reference, [1] business, [2] ledger, [3] account.
  // No live frontend caller.
  removeStagedLine: (v, user) => {
    requireRole(user, 'Administrator', 'Bookkeeper');
    const [reference, business, ledger, account] = v;
    if (!reference || !business || !ledger || !account) throw new CallError(400, 'reference, business, ledger and account are all required.');
    removeStagedLine(reference, asBusinessName(business), asLedgerName(ledger), asAccountName(account));
    return row();
  },
  // Positional args: [0] reference, [1] business, [2] ledger.
  postJournalEntry: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [reference, business, ledger] = v;
    if (!reference || !business || !ledger) throw new CallError(400, 'reference, business and ledger are all required.');
    requirePostableLedger(u, business, ledger);
    try {
      postJournalEntry(reference, asBusinessName(business), asLedgerName(ledger), asUserId(u.id));
      return row();
    } catch (err) {
      if (err instanceof PostingError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional scalar args: [0] business, [1] ledger, [2] reference,
  // [3] startDate, [4] recurrence, [5] description, [6] recurrenceCount.
  // lineItems: each row is one real journal line — [account, amount_minor,
  // memo, effective_date] — the genuine, caller-variable-length array
  // this function's real input has (an entry needs at least two lines),
  // same lineItems protocol extension as pos.ts's completePosSale.
  createRecurringJournal: (v, user, lineItems) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, reference, startDate, recurrence, description, recurrenceCountRaw] = v;
    if (!business || !ledger || !reference || !startDate) throw new CallError(400, 'business, ledger, reference and startDate are all required.');
    if (recurrence !== 'once' && recurrence !== 'weekly' && recurrence !== 'monthly' && recurrence !== 'yearly') {
      throw new CallError(400, 'recurrence must be once, weekly, monthly or yearly.');
    }
    if (lineItems.length < 2) throw new CallError(400, 'An entry needs at least two lines.');
    const lines = lineItems.map(([account, amountMinorRaw, memo, effective_date]) => {
      if (!account || !amountMinorRaw) throw new CallError(400, 'Every line needs an account and an amount_minor.');
      return { account, amount_minor: Number(amountMinorRaw), memo: memo || undefined, effective_date: effective_date || undefined };
    });
    try {
      createRecurringJournal(
        asBusinessName(business),
        asLedgerName(ledger),
        reference,
        startDate,
        recurrence,
        lines,
        asUserId(u.id),
        description || undefined,
        recurrenceCountRaw ? Number(recurrenceCountRaw) : undefined
      );
      return row();
    } catch (err) {
      if (err instanceof PostingError || err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] ledger, [2] journalId, [3] date,
  // [4] reversalDate.
  reverseJournalEntry: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, journalIdRaw, date, reversalDate] = v;
    if (!business || !ledger || !journalIdRaw || !date) throw new CallError(400, 'business, ledger, journalId and date are all required.');
    try {
      reverseJournalEntry(asBusinessName(business), asLedgerName(ledger), Number(journalIdRaw), date, asUserId(u.id), reversalDate || undefined);
      return row();
    } catch (err) {
      if (err instanceof NotFoundError) throw new CallError(404, err.message);
      if (err instanceof PostingError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] ledger, [2] asOfDate,
  // [3] retainedEarningsAccount, [4] hierarchyPath (encodeStringList-encoded).
  // Row: lines (encodeRecordList), netIncomeMinor, accountsZeroed,
  // groupBreakdown (encodeRecordList), profitCenterBreakdown (encodeRecordList).
  previewCloseBooks: (v, user) => {
    requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, asOfDate, retainedEarningsAccount, hierarchyPathEncoded] = v;
    if (!business || !ledger || !asOfDate || !retainedEarningsAccount) throw new CallError(400, 'business, ledger, asOfDate and retainedEarningsAccount are all required.');
    try {
      const preview = previewCloseBooks(asBusinessName(business), asLedgerName(ledger), asOfDate, retainedEarningsAccount, hierarchyPathEncoded ? decodeStringList(hierarchyPathEncoded) : []);
      return row(
        encodeRecordList(['account', 'accountId', 'amount_minor'], preview.lines),
        preview.netIncomeMinor,
        preview.accountsZeroed,
        encodeRecordList(['group', 'netIncomeMinor'], preview.groupBreakdown),
        encodeRecordList(['profitCenter', 'netIncomeMinor'], preview.profitCenterBreakdown)
      );
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: same as previewCloseBooks. Row: reference,
  // netIncomeMinor, accountsZeroed, groupBreakdown, profitCenterBreakdown.
  // Positional args: [0] business, [1] fromCurrency, [2] toCurrency, [3]
  // buyRate, [4] sellRate (each to four decimal places as an integer,
  // 13600 for 1.3600; blank leaves that side as it is).
  // Positional args: [0] business. One row per currency the business
  // transacts in, the home currency first.
  listBusinessCurrencies: (v, user) => {
    requireAuth(user);
    const [business] = v;
    if (!business) throw new CallError(400, 'business is required.');
    return table(['currency', 'home', 'bank_accounts', 'buy_rate', 'sell_rate'], listBusinessCurrencies(asBusinessName(business)).map((c) => ({ ...c, bank_accounts: encodeStringList(c.bank_accounts), buy_rate: c.buy_rate ?? '', sell_rate: c.sell_rate ?? '' })));
  },
  // Positional args: [0] business, [1] bank name, [2] currency ('' for
  // the home currency), [3] routing detail, [4] account number. Row: its
  // account under Cash at Bank.
  addBankAccount: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, bankName, currency, routingDetail, accountNumber] = v;
    if (!business || !bankName) throw new CallError(400, 'business and bank name are both required.');
    try {
      return row(addBankAccount(asBusinessName(business), bankName, currency || undefined, routingDetail ?? '', accountNumber ?? '', asUserId(u.id)));
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: [0] business. One row per job: name, customer,
  // status, materials, labour and cost.
  listJobs: (v, user) => {
    requireAuth(user);
    const [business] = v;
    if (!business) throw new CallError(400, 'business is required.');
    return table(['name', 'customer', 'status', 'materials_minor', 'labour_minor', 'cost_minor'], listJobs(asBusinessName(business)).map(({ cards: _cards, ...j }) => j));
  },
  // Positional args: [0] business, [1] job. One row per card: kind,
  // reference, date, what, quantity, cost.
  getJobCards: (v, user) => {
    requireAuth(user);
    const [business, job] = v;
    if (!business || !job) throw new CallError(400, 'business and job are both required.');
    try {
      return table(['kind', 'reference', 'date', 'what', 'quantity', 'cost_minor'], getJob(asBusinessName(business), job).cards);
    } catch (err) {
      if (err instanceof NotFoundError) throw new CallError(404, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] job, [2] customer (optional).
  createJob: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, job, customer] = v;
    if (!business || !job) throw new CallError(400, 'business and job are both required.');
    try {
      createJob(asBusinessName(business), job, customer || undefined, asUserId(u.id));
      return row();
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] ledger, [2] job, [3] reference,
  // [4] item, [5] location, [6] quantity, [7] date. Row: the cost.
  issueToJob: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, job, reference, item, location, quantity, date] = v;
    if (!business || !ledger || !job || !reference || !item || !location || !quantity || !date) throw new CallError(400, 'business, ledger, job, reference, item, location, quantity and date are all required.');
    try {
      return row(issueToJob({ business: asBusinessName(business), ledger: asLedgerName(ledger), job, reference, item, location, quantity: Number(quantity), date }, asUserId(u.id)).cost_minor);
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      if (err instanceof NotFoundError) throw new CallError(404, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] ledger, [2] job, [3] reference,
  // [4] employee, [5] hours, [6] date. Row: the cost.
  bookTimeToJob: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, job, reference, employee, hours, date] = v;
    if (!business || !ledger || !job || !reference || !employee || !hours || !date) throw new CallError(400, 'business, ledger, job, reference, employee, hours and date are all required.');
    try {
      return row(bookTimeToJob({ business: asBusinessName(business), ledger: asLedgerName(ledger), job, reference, employee, hours: Number(hours), date }, asUserId(u.id)).cost_minor);
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      if (err instanceof NotFoundError) throw new CallError(404, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] ledger, [2] job, [3] date. Row: its
  // cost.
  closeJob: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, job, date] = v;
    if (!business || !ledger || !job || !date) throw new CallError(400, 'business, ledger, job and date are all required.');
    try {
      return row(closeJob(asBusinessName(business), asLedgerName(ledger), job, date, asUserId(u.id)).cost_minor);
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      if (err instanceof NotFoundError) throw new CallError(404, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] ledger. One row per shipment.
  listShipments: (v, user) => {
    requireAuth(user);
    const [business, ledger] = v;
    if (!business || !ledger) throw new CallError(400, 'business and ledger are both required.');
    return table(['dispatch', 'customer', 'carrier', 'tracking', 'shipped', 'status', 'delivered', 'freight_minor'], listShipments(asBusinessName(business), asLedgerName(ledger)));
  },
  // Positional args: [0] business, [1] ledger. One row per dispatch not
  // shipped yet.
  listUnshippedDispatches: (v, user) => {
    requireAuth(user);
    const [business, ledger] = v;
    if (!business || !ledger) throw new CallError(400, 'business and ledger are both required.');
    return table(['reference', 'customer', 'transdate'], listUnshippedDispatches(asBusinessName(business), asLedgerName(ledger)));
  },
  // Positional args: [0] business, [1] ledger, [2] dispatch, [3] carrier,
  // [4] tracking, [5] shipped date, [6] freight (minor units, optional).
  recordShipment: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, dispatch, carrier, tracking, shipped, freight] = v;
    if (!business || !ledger || !dispatch || !shipped) throw new CallError(400, 'business, ledger, dispatch and date are all required.');
    try {
      recordShipment({ business: asBusinessName(business), ledger: asLedgerName(ledger), dispatch, carrier: carrier ?? '', tracking: tracking ?? '', shipped, freightMinor: freight ? Number(freight) : undefined }, asUserId(u.id));
      return row();
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      if (err instanceof NotFoundError) throw new CallError(404, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] dispatch, [2] date.
  markDelivered: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, dispatch, date] = v;
    if (!business || !dispatch || !date) throw new CallError(400, 'business, dispatch and date are all required.');
    try {
      markDelivered(asBusinessName(business), dispatch, date, asUserId(u.id));
      return row();
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      if (err instanceof NotFoundError) throw new CallError(404, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] contact, [2] currency ('' for the
  // home currency).
  setContactCurrency: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, contact, currency] = v;
    if (!business || !contact) throw new CallError(400, 'business and contact are both required.');
    try {
      setContactCurrency(asBusinessName(business), contact, currency || undefined, asUserId(u.id));
      return row();
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] currency. Row: the currency.
  addBusinessCurrency: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, currency] = v;
    if (!business || !currency) throw new CallError(400, 'business and currency are both required.');
    try {
      return row(addBusinessCurrency(asBusinessName(business), currency, asUserId(u.id)));
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
  setCurrencyExchangeRate: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, from, to, buy, sell] = v;
    if (!business || !from || !to) throw new CallError(400, 'business, fromCurrency and toCurrency are all required.');
    try {
      setCurrencyExchangeRate(asBusinessName(business), from, to, asUserId(u.id), buy ? Number(buy) : undefined, sell ? Number(sell) : undefined);
      return row();
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] ledger, [2] currency, [3]
  // quantityMinor, [4] totalMinor, [5] date. Row: reference.
  buyCurrency: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, currency, quantity, total, date] = v;
    if (!business || !ledger || !currency || !quantity || !total || !date) throw new CallError(400, 'business, ledger, currency, quantity, total and date are all required.');
    try {
      return row(buyCurrency(asBusinessName(business), asLedgerName(ledger), currency, Number(quantity), Number(total), date, asUserId(u.id)).reference);
    } catch (err) {
      if (err instanceof ValidationError || err instanceof PostingError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: as buyCurrency. Row: reference, costMinor, gainMinor.
  sellCurrency: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, currency, quantity, total, date] = v;
    if (!business || !ledger || !currency || !quantity || !total || !date) throw new CallError(400, 'business, ledger, currency, quantity, total and date are all required.');
    try {
      const sold = sellCurrency(asBusinessName(business), asLedgerName(ledger), currency, Number(quantity), Number(total), date, asUserId(u.id));
      return row(sold.reference, sold.costMinor, sold.gainMinor);
    } catch (err) {
      if (err instanceof ValidationError || err instanceof PostingError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] ledger, [2] date. Row: postings
  // (account, amount_minor), lines (currency, net_assets_minor, rate,
  // translated_minor, posted_minor), clearing_moved_minor.
  previewTranslation: (v, user) => {
    requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, date] = v;
    if (!business || !ledger || !date) throw new CallError(400, 'business, ledger and date are all required.');
    try {
      const p = previewTranslation(asBusinessName(business), asLedgerName(ledger), date);
      return row(
        encodeRecordList(['account', 'amount_minor'], p.postings),
        encodeRecordList(['currency', 'net_assets_minor', 'rate', 'translated_minor', 'posted_minor'], p.lines),
        p.clearing_moved_minor
      );
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: as previewTranslation. Row: reference (blank when
  // nothing changed).
  translateToReportingCurrency: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, date] = v;
    if (!business || !ledger || !date) throw new CallError(400, 'business, ledger and date are all required.');
    try {
      return row(translateToReportingCurrency(asBusinessName(business), asLedgerName(ledger), date, asUserId(u.id)).reference ?? '');
    } catch (err) {
      if (err instanceof ValidationError || err instanceof PostingError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: [0] business. One row per purchase order proposed
  // for stock at or below its reorder level.
  proposePurchaseOrders: (v, user) => {
    requireAuth(user);
    const [business] = v;
    if (!business) throw new CallError(400, 'business is required.');
    return table(['item', 'location', 'provider', 'quantity', 'unit_price_minor', 'on_hand', 'on_order', 'reorder_level', 'target'], proposePurchaseOrders(asBusinessName(business)));
  },
  // Positional args: [0] business, [1] ledger, [2] date. One row per
  // purchase order placed.
  generatePurchaseOrders: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, date] = v;
    if (!business || !ledger || !date) throw new CallError(400, 'business, ledger and date are all required.');
    try {
      return table(['reference'], generatePurchaseOrders(asBusinessName(business), asLedgerName(ledger), date, asUserId(u.id)).map((reference) => ({ reference })));
    } catch (err) {
      if (err instanceof ValidationError || err instanceof PostingError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] ledger. One row per staged entry.
  listStagedEntries: (v, user) => {
    requireAuth(user);
    const [business, ledger] = v;
    if (!business || !ledger) throw new CallError(400, 'business and ledger are both required.');
    return table(['reference', 'transdate', 'description', 'lines', 'debit_minor', 'credit_minor', 'balanced'], listStagedEntries(asBusinessName(business), asLedgerName(ledger)));
  },
  // Positional args: [0] business, [1] ledger. The staged entries that
  // pay a provider.
  listStagedPayments: (v, user) => {
    requireAuth(user);
    const [business, ledger] = v;
    if (!business || !ledger) throw new CallError(400, 'business and ledger are both required.');
    return table(['reference', 'transdate', 'description', 'lines', 'debit_minor', 'credit_minor', 'balanced'], listStagedPayments(asBusinessName(business), asLedgerName(ledger)));
  },
  // Positional args: [0] reference, [1] business, [2] ledger.
  discardStagedEntry: (v, user) => {
    requireRole(user, 'Administrator', 'Bookkeeper');
    const [reference, business, ledger] = v;
    if (!reference || !business || !ledger) throw new CallError(400, 'reference, business and ledger are all required.');
    discardStagedEntry(reference, asBusinessName(business), asLedgerName(ledger));
    return row();
  },
  // Positional args: [0] business, [1] ledger, [2] from (optional). One
  // row per recurring journal entry.
  listRecurringJournals: (v, user) => {
    requireAuth(user);
    const [business, ledger, from] = v;
    if (!business || !ledger) throw new CallError(400, 'business and ledger are both required.');
    return table(
      ['journal_id', 'reference', 'description', 'start_date', 'recurrence', 'occurrences', 'next_date', 'amount_minor'],
      listRecurringJournals(asBusinessName(business), asLedgerName(ledger), from || undefined).map((r) => ({ ...r, occurrences: r.occurrences ?? '' }))
    );
  },
  // Positional args: [0] business. One row per account a statement can
  // be reconciled against.
  getReconcilableAccounts: (v, user) => {
    requireAuth(user);
    const [business] = v;
    if (!business) throw new CallError(400, 'business is required.');
    return table(['account'], getReconcilableAccounts(asBusinessName(business)).map((account) => ({ account })));
  },
  // Positional args: [0] business, [1] account, [2] the statement as CSV.
  // Row: imported, skipped.
  importStatement: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, account, csv] = v;
    if (!business || !account || !csv) throw new CallError(400, 'business, account and the statement are all required.');
    try {
      const r = importStatement(asBusinessName(business), account, csv, asUserId(u.id));
      return row(r.imported, r.skipped);
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] ledger, [2] account, [3]
  // statementDate, [4] statementBalanceMinor. Row: bankItems, postings,
  // unpresented, uncredited (record lists), matched, ledger balance,
  // statement balance, difference.
  previewReconciliation: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, account, date, balance] = v;
    if (!business || !ledger || !account || !date) throw new CallError(400, 'business, ledger, account and statementDate are all required.');
    try {
      const p = previewReconciliation(asBusinessName(business), asLedgerName(ledger), account, date, Number(balance || 0), asUserId(u.id));
      const lineFields: ('date' | 'reference' | 'description' | 'amount_minor' | 'age_days')[] = ['date', 'reference', 'description', 'amount_minor', 'age_days'];
      return row(
        encodeRecordList(['date', 'reference', 'description', 'amount_minor', 'account'], p.bankItems),
        encodeRecordList(['account', 'amount_minor'], p.postings),
        encodeRecordList(lineFields, p.unpresented),
        encodeRecordList(lineFields, p.uncredited),
        p.matched,
        p.ledger_balance_minor,
        p.statement_balance_minor,
        p.difference_minor
      );
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] ledger, [2] account, [3]
  // statementDate. Row: reference (blank when nothing to post), posted.
  postBankItems: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, account, date] = v;
    if (!business || !ledger || !account || !date) throw new CallError(400, 'business, ledger, account and statementDate are all required.');
    try {
      const r = postBankItems(asBusinessName(business), asLedgerName(ledger), account, date, asUserId(u.id));
      return row(r.reference ?? '', r.posted);
    } catch (err) {
      if (err instanceof ValidationError || err instanceof PostingError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: as previewReconciliation. Row: ledger balance,
  // unpresented count, uncredited count.
  closeReconciliation: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, account, date, balance] = v;
    if (!business || !ledger || !account || !date) throw new CallError(400, 'business, ledger, account and statementDate are all required.');
    try {
      const r = closeReconciliation(asBusinessName(business), asLedgerName(ledger), account, date, Number(balance || 0), asUserId(u.id));
      return row(r.ledger_balance_minor, r.unpresented.length, r.uncredited.length);
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
  closeBooks: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger, asOfDate, retainedEarningsAccount, hierarchyPathEncoded] = v;
    if (!business || !ledger || !asOfDate || !retainedEarningsAccount) throw new CallError(400, 'business, ledger, asOfDate and retainedEarningsAccount are all required.');
    try {
      const result = closeBooks(asBusinessName(business), asLedgerName(ledger), asOfDate, retainedEarningsAccount, asUserId(u.id), hierarchyPathEncoded ? decodeStringList(hierarchyPathEncoded) : []);
      return row(
        result.reference,
        result.netIncomeMinor,
        result.accountsZeroed,
        encodeRecordList(['group', 'netIncomeMinor'], result.groupBreakdown),
        encodeRecordList(['profitCenter', 'netIncomeMinor'], result.profitCenterBreakdown)
      );
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] ledger.
  createLedger: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, ledger] = v;
    if (!business || !ledger) throw new CallError(400, 'business and ledger are both required.');
    try {
      createLedger(asBusinessName(business), asLedgerName(ledger), asUserId(u.id));
      return row(ledger);
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] oldLedger, [2] newLedger,
  // [3] asOfDate. No live frontend caller — superseded by
  // resolveRolloverLines + the generic stageLine/postJournalEntry pair
  // (see the canned-journal-to-frontend Phase 2 comment in the old
  // route), but built anyway for a complete backend surface.
  rolloverToNewPeriod: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, oldLedger, newLedger, asOfDate] = v;
    if (!business || !oldLedger || !newLedger || !asOfDate) throw new CallError(400, 'business, oldLedger, newLedger and asOfDate are all required.');
    try {
      const result = rolloverToNewPeriod(asBusinessName(business), asLedgerName(oldLedger), asLedgerName(newLedger), asOfDate, asUserId(u.id));
      return row(result.newLedger, result.accountsCarriedForward, result.openingBalanceReference);
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
  // Positional args: [0] business, [1] oldLedger, [2] newLedger,
  // [3] asOfDate. Row: reference, lines (encodeRecordList), accountsCarriedForward.
  resolveRolloverLines: (v, user) => {
    const u = requireRole(user, 'Administrator', 'Bookkeeper');
    const [business, oldLedger, newLedger, asOfDate] = v;
    if (!business || !oldLedger || !newLedger || !asOfDate) throw new CallError(400, 'business, oldLedger, newLedger and asOfDate are all required.');
    try {
      const resolved = resolveRolloverLines(asBusinessName(business), asLedgerName(oldLedger), asLedgerName(newLedger), asOfDate, asUserId(u.id));
      return row(resolved.reference, encodeRecordList(['account', 'amount_minor'], resolved.lines), resolved.accountsCarriedForward);
    } catch (err) {
      if (err instanceof ValidationError) throw new CallError(409, err.message);
      throw err;
    }
  },
};

