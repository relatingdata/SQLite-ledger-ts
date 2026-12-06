// Currency trading: a foreign currency bought and sold like any other item.
// Docs: docs/pm-reports-reference.md, "Currency trading (`buyCurrency`,
// `sellCurrency`)"; docs/multicurrency-design.md.
import { db, createItem, getBusinessHomeCurrency, getCurrencyExchangeRate, nominateBankAccount, getNominatedBankAccounts, resolveBusinessCoaAccountId, ValidationError, stageLine, postJournalEntry, asAccountName, asItemName, type BusinessName, type LedgerName, type UserId } from './db.js';
import { resolveCashAtBankAccount, setAccountCurrency } from './db-reports.js';
import { receiveLot, consumeFromLots } from './db-stock.js';
import { Entity } from './primitives.js';

/** The item a currency is held as: its lots are what was bought. */
export function currencyItemName(currency: string): string {
  return `Currency — ${currency}`;
}

function homeCurrencyOf(business: BusinessName): string {
  const home = getBusinessHomeCurrency(business);
  if (!home) throw new ValidationError(`"${business}" has no home currency to trade against.`);
  return home;
}

/** An account under one of the business's top-level categories, created
 * when first needed, in `currency` (none: the home currency). */
function accountIn(business: BusinessName, category: string, name: string, currency: string | null, userId: UserId): string {
  const root = resolveBusinessCoaAccountId(business, category);
  if (!Entity.getUnder(name, root)) {
    const created = Entity.create(name, root, userId);
    if (currency) setAccountCurrency(name, currency, created.id);
  }
  return name;
}

const clearing = (business: BusinessName, currency: string, home: string, userId: UserId) =>
  accountIn(business, 'Asset', `FX Conversion Clearing (${currency})`, currency === home ? null : currency, userId);

/** The next free reference for a trade: <prefix>-<n>. */
function nextReference(prefix: string): string {
  const n = (db.prepare(`SELECT COUNT(DISTINCT reference) AS n FROM journal WHERE reference LIKE ?`).get(`${prefix}-%`) as { n: number }).n;
  return `${prefix}-${n + 1}`;
}

function check(currency: string, home: string, quantityMinor: number, totalMinor: number): void {
  if (currency === home) throw new ValidationError(`${currency} is the home currency: there is nothing to exchange it for.`);
  if (!(quantityMinor > 0) || !(totalMinor > 0)) throw new ValidationError('A currency trade needs a quantity and a total, both more than nothing.');
}

/** Buys `quantityMinor` of `currency` for `totalMinor` of the home currency. */
export function buyCurrency(business: BusinessName, ledger: LedgerName, currency: string, quantityMinor: number, totalMinor: number, date: string, userId: UserId): { reference: string } {
  const home = homeCurrencyOf(business);
  check(currency, home, quantityMinor, totalMinor);
  const item = currencyItemName(currency);
  if (!Entity.get(item)) createItem(item, 'Items', userId, business, false);
  const reference = nextReference(`FX-BUY-${currency}-${date}`);
  const description = `Bought ${currency}`;
  const line = (account: string, amount: number) => stageLine({ reference, business, ledger, description, transdate: date, account: asAccountName(account), amount_minor: amount });
  line(resolveCashAtBankAccount(business, undefined, userId).name, -totalMinor);
  line(clearing(business, home, home, userId), totalMinor);
  line(resolveCashAtBankAccount(business, currency, userId).name, quantityMinor);
  line(clearing(business, currency, home, userId), -quantityMinor);
  postJournalEntry(reference, business, ledger, userId);
  // Its quantity is tracked, not money (a -QTY reference: docs/pm-reports-reference.md)
  receiveLot(business, ledger, `${reference}-QTY`, asItemName(item), reference, date, null, quantityMinor, userId, totalMinor);
  return { reference };
}

/** Sells `quantityMinor` of `currency` for `totalMinor` of the home
 * currency, from its lots first in, first out: the difference from what
 * they cost is the realized gain (a loss when negative). */
export function sellCurrency(business: BusinessName, ledger: LedgerName, currency: string, quantityMinor: number, totalMinor: number, date: string, userId: UserId): { reference: string; costMinor: number; gainMinor: number } {
  const home = homeCurrencyOf(business);
  check(currency, home, quantityMinor, totalMinor);
  const item = currencyItemName(currency);
  if (!Entity.get(item)) throw new ValidationError(`No ${currency} has been bought, so none can be sold.`);
  const reference = nextReference(`FX-SELL-${currency}-${date}`);
  const consumed = consumeFromLots(business, ledger, `${reference}-LOT`, asItemName(item), quantityMinor, userId, date);
  const costMinor = consumed.reduce((t, l) => t + (l.cost_basis_minor ?? 0), 0);
  const gainMinor = totalMinor - costMinor;
  const description = `Sold ${currency}`;
  const line = (account: string, amount: number) => stageLine({ reference, business, ledger, description, transdate: date, account: asAccountName(account), amount_minor: amount });
  line(resolveCashAtBankAccount(business, currency, userId).name, -quantityMinor);
  line(clearing(business, currency, home, userId), quantityMinor);
  line(resolveCashAtBankAccount(business, undefined, userId).name, totalMinor);
  line(clearing(business, home, home, userId), -costMinor);
  if (gainMinor !== 0) line(accountIn(business, 'Income', 'FX Gain/Loss', null, userId), -gainMinor);
  postJournalEntry(reference, business, ledger, userId);
  return { reference, costMinor, gainMinor };
}

export interface BusinessCurrency {
  currency: string;
  home: boolean;
  /** The bank and cash accounts holding it, any number of them. */
  bank_accounts: string[];
  /** Its rates against the home currency, to four decimal places as
   * integers (13600 = 1.3600), or null when none is set. */
  buy_rate: number | null;
  sell_rate: number | null;
}

/** The foreign currencies recorded as traded by the business (its
 * `Secondary Currencies` attribute), apart from any bank account. */
function tradedCurrencies(business: BusinessName): string[] {
  const id = Entity.get(business, 'Businesses')?.id;
  if (id === undefined) return [];
  return (Entity.getAttr(id, 'Secondary Currencies') ?? '').split(/[|,\s]+/).filter(Boolean);
}

/** Every bank and cash account under the business's Asset category, with
 * its currency (the home currency when it has none of its own): Cash and
 * Bank, and Cash at Bank and the accounts under it. */
function cashAccounts(business: BusinessName): { name: string; currency: string }[] {
  const home = getBusinessHomeCurrency(business) ?? '';
  const asset = resolveBusinessCoaAccountId(business, 'Asset');
  const out: { name: string; currency: string }[] = [];
  const currencyOf = (id: number) => (db.prepare(`SELECT currency FROM account WHERE entity_id = ?`).get(id) as { currency: string | null } | undefined)?.currency || home;
  const walk = (node: { id: number; name: string }) => {
    const children = Entity.children(node.id);
    if (children.length === 0) out.push({ name: node.name, currency: currencyOf(node.id) });
    for (const c of children) walk(c);
  };
  for (const top of Entity.children(asset)) if (top.name === 'Cash and Bank' || top.name.startsWith('Cash at Bank')) walk(top);
  return out;
}

/** The currencies a business transacts in, home and native first, then
 * each foreign currency: those recorded as traded, held in a bank or cash
 * account, or named by an exchange rate. Each lists the accounts holding
 * it, any number of them, and its rates against the home currency. */
export function listBusinessCurrencies(business: BusinessName): BusinessCurrency[] {
  const home = getBusinessHomeCurrency(business) ?? '';
  const accounts = cashAccounts(business);
  const found = new Set<string>([...tradedCurrencies(business), ...accounts.map((a) => a.currency)]);
  const businessId = Entity.get(business, 'Businesses')?.id;
  const hierarchy = businessId !== undefined ? Entity.getUnder('Hierarchy', businessId) : undefined;
  const currencyValues = hierarchy ? Entity.getUnder('Currency', hierarchy.id) : undefined;
  for (const v of currencyValues ? Entity.children(currencyValues.id) : []) found.add(v.name);
  found.delete(home);
  found.delete('');
  const held = (currency: string) => accounts.filter((a) => a.currency === currency).map((a) => a.name);
  return [
    ...(home ? [{ currency: home, home: true, bank_accounts: held(home), buy_rate: null, sell_rate: null }] : []),
    ...[...found].sort().map((currency) => ({
      currency,
      home: false,
      bank_accounts: held(currency),
      buy_rate: home ? getCurrencyExchangeRate(business, currency, home, 'buy') : null,
      sell_rate: home ? getCurrencyExchangeRate(business, currency, home, 'sell') : null,
    })),
  ];
}

function currencyCode(currency: string): string {
  const code = currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) throw new ValidationError(`"${currency}" is not a currency code (three letters, such as USD).`);
  return code;
}

/** Records a foreign currency the business trades in. It opens no bank
 * account: a business holds a currency in as many bank accounts as it
 * opens (addBankAccount), or in none. */
export function addBusinessCurrency(business: BusinessName, currency: string, userId: UserId): string {
  const code = currencyCode(currency);
  if (code === homeCurrencyOf(business)) throw new ValidationError(`${code} is the home currency.`);
  const traded = tradedCurrencies(business);
  if (traded.includes(code)) throw new ValidationError(`${code} is already one of the business's currencies.`);
  Entity.setAttr(Entity.get(business, 'Businesses')!.id, 'Secondary Currencies', [...traded, code].join(' '), userId);
  return code;
}

/** Opens a bank account: the bank account nominated (its routing detail
 * and number), and its account under Cash at Bank, `Cash at Bank —
 * <bank> (<currency>)`, in the currency (the home currency when none is
 * given). A business may open any number, several in one currency; a
 * foreign currency not yet traded is recorded as traded. */
export function addBankAccount(business: BusinessName, bankName: string, currency: string | undefined, routingDetail: string, accountNumber: string, userId: UserId): string {
  const name = bankName.trim();
  if (!name) throw new ValidationError('The bank account needs a name.');
  const home = homeCurrencyOf(business);
  const code = currency?.trim() ? currencyCode(currency) : home;
  const leafName = `Cash at Bank \u2014 ${name} (${code})`;
  if (cashAccounts(business).some((a) => a.name === leafName)) throw new ValidationError(`${leafName} is already open.`);
  return db.transaction(() => {
    if (code !== home && !tradedCurrencies(business).includes(code)) addBusinessCurrency(business, code, userId);
    if (!getNominatedBankAccounts(business).some((b) => b.name === name)) nominateBankAccount(business, name, routingDetail, accountNumber, userId);
    const header = Entity.ensureUnder('Cash at Bank', resolveBusinessCoaAccountId(business, 'Asset'), userId);
    const leaf = Entity.ensureUnder(leafName, header.id, userId);
    if (code !== home) setAccountCurrency(leafName, code, leaf.id);
    return leafName;
  })();
}

/** Puts a customer's or provider's account in a currency: its invoices,
 * receipts and payments are then in that currency, through bank accounts
 * in it. The home currency (or none) puts it back in the home currency.
 * Refused once the account has postings, which are in its old currency;
 * a foreign currency not yet traded is recorded as traded. */
export function setContactCurrency(business: BusinessName, contact: string, currency: string | undefined, userId: UserId): void {
  const id = Entity.get(contact)?.id;
  if (id === undefined) throw new ValidationError(`No contact named "${contact}".`);
  const home = homeCurrencyOf(business);
  const code = currency?.trim() ? currencyCode(currency) : home;
  const posted = db.prepare(`SELECT 1 FROM journal_line WHERE account_id = ? LIMIT 1`).get(id);
  const current = (db.prepare(`SELECT currency FROM account WHERE entity_id = ?`).get(id) as { currency: string | null } | undefined)?.currency || home;
  if (current === code) return;
  if (posted) throw new ValidationError(`${contact} already has postings in ${current}: its currency cannot change.`);
  db.transaction(() => {
    if (code !== home && !tradedCurrencies(business).includes(code)) addBusinessCurrency(business, code, userId);
    setAccountCurrency(contact, code === home ? null : code, id);
  })();
}
