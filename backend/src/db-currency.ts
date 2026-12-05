// Currency trading: a foreign currency bought and sold like any other item.
// Docs: docs/pm-reports-reference.md, "Currency trading (`buyCurrency`,
// `sellCurrency`)"; docs/multicurrency-design.md.
import { db, createItem, getBusinessHomeCurrency, resolveBusinessCoaAccountId, ValidationError, stageLine, postJournalEntry, asAccountName, asItemName, type BusinessName, type LedgerName, type UserId } from './db.js';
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
