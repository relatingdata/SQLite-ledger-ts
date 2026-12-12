// Foreign currency in the core: tills in a currency, exchange rates,
// currency bought and sold like any item, and the year-end translation.
// An account in a foreign currency is one whose Unit is the currency, so
// each entry adds up to zero in it on its own, as for any quantity.
// Docs: docs/pm-core-middleware.md, "Foreign currency".

import { Refused, type Instance } from './core.js';
import type { Node } from './store.js';
import * as reports from './reports.js';

export function homeCurrency(inst: Instance): string {
  return inst.core.value(inst.business.id, 'Home Currency') ?? '';
}

/** The foreign currencies the business uses: its secondary currencies,
 * the currencies of its exchange rates and tills, and the unit of any
 * account under Cash at Bank. */
export function currencies(inst: Instance): string[] {
  const home = homeCurrency(inst);
  const found = new Set(secondaryCurrencies(inst));
  const rates = inst.existingBranch('Exchange Rates');
  for (const pair of rates ? inst.core.things(rates.id, 'Exchange Rate') : []) found.add(pair.name.split(' in ')[0]);
  const cash = cashAtBank(inst);
  for (const account of inst.core.things(cash.id, 'Account')) if (inst.unitOf(account.id)) found.add(inst.unitOf(account.id));
  found.delete(home);
  found.delete('');
  return [...found].sort();
}

function cashAtBank(inst: Instance): Node {
  return inst.core.thing('Cash at Bank', inst.chartAccount('Asset').id, 'Account', inst.id);
}

/** An account's sibling in a currency, `<name> (<currency>)`, created when
 * first needed with the account's item and location; the account itself
 * in the home currency. */
export function inCurrency(inst: Instance, account: Node, currency: string | undefined): Node {
  if (!currency || currency === homeCurrency(inst)) return account;
  if (account.parent === null) throw new Refused(`${account.name} has no parent to hold its ${currency} account.`);
  const name = `${account.name} (${currency})`;
  const existing = inst.store.child(account.parent, name);
  if (existing) return existing;
  const sibling = inst.core.thing(name, account.parent, 'Account', inst.id);
  inst.core.relate(sibling.id, 'Unit', currency, inst.id);
  for (const relation of ['Item', 'Location']) {
    const target = inst.core.related(account.id, relation);
    if (target) inst.core.relate(sibling.id, relation, target.id, inst.id);
  }
  return sibling;
}

/** The bank account money in a currency goes into: Cash and Bank for the
 * home currency, the account under Cash at Bank in that currency for a
 * foreign one (`Cash at Bank (<currency>)` when there is none). */
export function cashIn(inst: Instance, currency: string | undefined): Node {
  if (!currency || currency === homeCurrency(inst)) return inst.accountNamed('Cash and Bank');
  const cash = cashAtBank(inst);
  const existing = inst.core.things(cash.id, 'Account').find((a) => inst.unitOf(a.id) === currency);
  if (existing) return existing;
  const account = inst.core.thing(`Cash at Bank (${currency})`, cash.id, 'Account', inst.id);
  inst.core.relate(account.id, 'Unit', currency, inst.id);
  return account;
}

function currencyCode(currency: string): string {
  const code = currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) throw new Refused(`"${currency}" is not a currency code (three letters, such as USD).`);
  return code;
}

function secondaryCurrencies(inst: Instance): string[] {
  return (inst.core.value(inst.business.id, 'Secondary Currencies') ?? '').split(/[|,\s]+/).filter(Boolean);
}

/** Records a foreign currency the business trades in (its `Secondary
 * Currencies`). It opens no bank account: a business holds a currency in
 * as many bank accounts as it opens, or in none. */
export function addCurrency(inst: Instance, currency: string): string {
  const code = currencyCode(currency);
  if (code === homeCurrency(inst)) throw new Refused(`${code} is the home currency.`);
  const traded = secondaryCurrencies(inst);
  if (traded.includes(code)) throw new Refused(`${code} is already one of the business's currencies.`);
  inst.store.tx(() => inst.core.relate(inst.business.id, 'Secondary Currencies', [...traded, code].join(' '), inst.id));
  return code;
}

/** Opens a bank account under Cash at Bank, `Cash at Bank — <bank>
 * (<currency>)`, in the currency (the home currency when none is given).
 * Any number may be opened, several in one currency; a foreign currency
 * not yet traded is recorded as traded. */
export function addBankAccount(inst: Instance, bankName: string, currency?: string): Node {
  const name = bankName.trim();
  if (!name) throw new Refused('The bank account needs a name.');
  const home = homeCurrency(inst);
  const code = currency?.trim() ? currencyCode(currency) : home;
  return inst.store.tx(() => {
    const leafName = `Cash at Bank \u2014 ${name} (${code})`;
    if (inst.store.child(cashAtBank(inst).id, leafName)) throw new Refused(`${leafName} is already open.`);
    if (code !== home && !secondaryCurrencies(inst).includes(code)) addCurrency(inst, code);
    const account = inst.core.thing(leafName, cashAtBank(inst).id, 'Account', inst.id);
    if (code !== home) inst.core.relate(account.id, 'Unit', code, inst.id);
    return account;
  });
}

/** A contact's currency: its account's Unit, or the home currency. */
export function contactCurrency(inst: Instance, contactName: string): string {
  return inst.unitOf(inst.contactAccount(inst.contact(contactName)).id) || homeCurrency(inst);
}

/** Puts a customer's or provider's account in a currency (its Unit), the
 * home currency when none is given. Refused once the account has
 * postings; a foreign currency not yet traded is recorded as traded. */
export function setContactCurrency(inst: Instance, contactName: string, currency?: string): void {
  const home = homeCurrency(inst);
  const code = currency?.trim() ? currencyCode(currency) : home;
  inst.store.tx(() => {
    const account = inst.contactAccount(inst.contact(contactName));
    const current = inst.unitOf(account.id) || home;
    if (current === code) return;
    if (inst.store.accountLines([account.id]).length > 0) throw new Refused(`${contactName} already has postings in ${current}: its currency cannot change.`);
    if (code !== home && !secondaryCurrencies(inst).includes(code)) addCurrency(inst, code);
    inst.core.relate(account.id, 'Unit', code === home ? null : code, inst.id);
  });
}

/** The bank and cash accounts holding a currency: for the home currency,
 * Cash and Bank and the accounts under Cash at Bank with no unit of their
 * own; for a foreign one, those under Cash at Bank in it. */
export function bankAccountsIn(inst: Instance, currency: string): string[] {
  const home = homeCurrency(inst);
  const under = inst.core.things(cashAtBank(inst).id, 'Account').filter((a) => (inst.unitOf(a.id) || home) === currency).map((a) => a.name);
  return currency === home ? ['Cash and Bank', ...under] : under;
}

// --- tills -------------------------------------------------------------------

/** A till at a location, taking a currency (none: the home currency). */
export function createPosTerminal(inst: Instance, locationName: string, name: string, currency?: string): Node {
  // Several currencies (space- or comma-separated) give the till a cash
  // drawer for each (`Drawers`); the first is its default.
  const codes = (currency ?? '').split(/[\s,]+/).map((c) => c.trim().toUpperCase()).filter(Boolean);
  return inst.store.tx(() => {
    const location = inst.location(locationName);
    const terminal = inst.core.thing(name, inst.core.ensure('Terminals', location.id, inst.id).id, 'Terminal', inst.id);
    if (codes[0] && codes[0] !== homeCurrency(inst)) inst.core.relate(terminal.id, 'Unit', codes[0], inst.id);
    if (codes.length > 1) inst.core.relate(terminal.id, 'Drawers', [...new Set(codes)].join(' '), inst.id);
    return terminal;
  });
}

function terminalNode(inst: Instance, locationName: string, name: string): Node {
  const terminals = inst.store.child(inst.location(locationName).id, 'Terminals');
  const terminal = terminals ? inst.store.child(terminals.id, name) : undefined;
  if (!terminal) throw new Refused(`No till named "${name}" at ${locationName}.`);
  return terminal;
}

/** A till's cash drawers, one per currency; none for a till with one. */
export function terminalDrawers(inst: Instance, locationName: string, name: string): string[] {
  return (inst.core.value(terminalNode(inst, locationName, name).id, 'Drawers') ?? '').split(/\s+/).filter(Boolean);
}

/** The currency a sale at a till is in: the drawer it is paid into, for a
 * till with drawers (refused when it has none in that currency), else the
 * till's own; undefined for the home currency. */
export function saleCurrency(inst: Instance, locationName: string, name: string, paidIn?: string): string | undefined {
  if (!paidIn) return terminalCurrency(inst, locationName, name);
  const code = paidIn.trim().toUpperCase();
  if (!terminalDrawers(inst, locationName, name).includes(code)) throw new Refused(`${name} has no ${code} drawer.`);
  return code === homeCurrency(inst) ? undefined : code;
}

/** The currency a till takes, or undefined for the home currency. */
export function terminalCurrency(inst: Instance, locationName: string, name: string): string | undefined {
  return inst.core.value(terminalNode(inst, locationName, name).id, 'Unit');
}

// --- exchange rates ------------------------------------------------------------

/** A currency's buy and sell rates in another, to four decimal places as
 * integers (13600 is 1.3600); a side left out keeps its rate. */
export function setExchangeRate(inst: Instance, from: string, to: string, buyRate?: number, sellRate?: number): void {
  if (from === to) throw new Refused(`${from} against itself is always 1.`);
  inst.store.tx(() => {
    const pair = inst.thingIn('Exchange Rates', `${from} in ${to}`, 'Exchange Rate');
    if (buyRate !== undefined) inst.core.relate(pair.id, 'Buy Rate', String(buyRate), inst.id);
    if (sellRate !== undefined) inst.core.relate(pair.id, 'Sell Rate', String(sellRate), inst.id);
  });
}

export function exchangeRate(inst: Instance, from: string, to: string, side: 'buy' | 'sell'): number | undefined {
  const pair = inst.existing('Exchange Rates', `${from} in ${to}`);
  return pair ? inst.core.number(pair.id, side === 'buy' ? 'Buy Rate' : 'Sell Rate') : undefined;
}

// --- currency trades -------------------------------------------------------------

const clearing = (inst: Instance, currency: string): Node =>
  inCurrency(inst, inst.core.thing('FX Conversion Clearing', inst.chartAccount('Asset').id, 'Account', inst.id), currency);

/** A quantity of a currency held, and what it cost in the home currency
 * (undefined when that is not known). */
interface Lot {
  quantity: number;
  cost: number | undefined;
}

/** What is held of a currency: every amount into its bank accounts (the
 * accounts under Cash at Bank in it), oldest first, a lot at its cost (a
 * purchase's Trade Cost, else its entry's Home Value, else unknown); every
 * amount out takes from the oldest lots. */
export function currencyLots(inst: Instance, currency: string): Lot[] {
  const accounts = inst.core.things(cashAtBank(inst).id, 'Account').filter((a) => inst.unitOf(a.id) === currency).map((a) => a.id);
  const held: Lot[] = [];
  for (const line of inst.store.accountLines(accounts)) {
    if (line.amount > 0) {
      const bought = inst.core.value(line.entry, 'Trade Side') === 'Bought';
      held.push({ quantity: line.amount, cost: inst.core.number(line.entry, bought ? 'Trade Cost' : 'Home Value') });
    } else take(held, -line.amount);
  }
  return held;
}

const heldOf = (held: Lot[]) => held.reduce((t, l) => t + l.quantity, 0);

/** Takes a quantity from the lots, oldest first: what it cost, a lot of
 * unknown cost at `price` (home minor units per unit, when given). */
function take(held: Lot[], quantity: number, price?: number): number {
  let left = quantity;
  let cost = 0;
  while (left > 0 && held.length > 0) {
    const lot = held[0];
    const n = Math.min(left, lot.quantity);
    if (lot.cost === undefined) cost += price === undefined ? 0 : Math.round(n * price);
    else {
      const share = Math.round((lot.cost * n) / lot.quantity);
      cost += share;
      lot.cost -= share;
    }
    lot.quantity -= n;
    left -= n;
    if (lot.quantity === 0) held.shift();
  }
  return cost;
}

/** A receipt of a currency's amount in the home currency, at its buy
 * rate, rounded half up; undefined for the home currency or no rate. */
export function homeValue(inst: Instance, currency: string | undefined, amount: number): number | undefined {
  const home = homeCurrency(inst);
  if (!currency || currency === home) return undefined;
  const rate = exchangeRate(inst, currency, home, 'buy');
  return rate === undefined ? undefined : Math.round((amount * rate) / 10000);
}

/** What paying an amount in a currency would need bought first: what is
 * held, the shortfall, the sell rate and the shortfall's cost at it. */
export function currencyShortfall(inst: Instance, currency: string, amount: number): { held: number; short: number; rate: number | undefined; cost: number } {
  const home = homeCurrency(inst);
  if (!currency || currency === home) return { held: 0, short: 0, rate: undefined, cost: 0 };
  const held = heldOf(currencyLots(inst, currency));
  const short = Math.max(0, amount - held);
  const rate = exchangeRate(inst, currency, home, 'sell');
  return { held, short, rate, cost: rate === undefined ? 0 : Math.round((short * rate) / 10000) };
}

/** What an entry's lines pay out of each foreign currency's bank
 * accounts would need bought first: each currency short, with its
 * shortfall. */
export function entryShortfalls(inst: Instance, lines: { account: number; amount: number }[]): ({ currency: string } & ReturnType<typeof currencyShortfall>)[] {
  const cash = cashAtBank(inst).id;
  const out = new Map<string, number>();
  for (const l of lines) {
    const unit = inst.unitOf(l.account);
    if (l.amount < 0 && unit && inst.store.get(l.account).parent === cash) out.set(unit, (out.get(unit) ?? 0) - l.amount);
  }
  return [...out].map(([currency, paid]) => ({ currency, ...currencyShortfall(inst, currency, paid) })).filter((s) => s.short > 0);
}

/** Buys what a payment is short of in each currency (entryShortfalls), at
 * the approved cost, all of them together (refused when that is not their
 * cost now, or a currency has no rate), as <reference>-FX. */
export function coverShortfalls(inst: Instance, lines: { account: number; amount: number }[], approved: number | undefined, reference: string, date?: string): void {
  const short = entryShortfalls(inst, lines);
  if (short.length === 0) return;
  const home = homeCurrency(inst);
  const unrated = short.find((s) => s.rate === undefined);
  if (unrated) throw new Refused(`Only ${unrated.held} of ${unrated.currency} is held and there is no rate to buy the ${unrated.short} short: set the ${unrated.currency} rate first.`);
  const cost = short.reduce((t, s) => t + s.cost, 0);
  if (approved !== cost)
    throw new Refused(`${short.map((s) => `Only ${s.held} of ${s.currency} is held: the ${s.short} short costs ${s.cost} ${home} at ${s.rate}`).join('; ')}; approve that price to pay.`);
  for (const s of short) buyCurrency(inst, s.currency, s.short, s.cost, date, short.length === 1 ? `${reference}-FX` : `${reference}-FX-${s.currency}`);
}

function checkTrade(inst: Instance, currency: string, quantity: number, total: number): string {
  const home = homeCurrency(inst);
  if (!home) throw new Refused(`${inst.business.name} has no home currency to trade against.`);
  if (currency === home) throw new Refused(`${currency} is the home currency: there is nothing to exchange it for.`);
  if (!(quantity > 0) || !(total > 0)) throw new Refused('A currency trade needs a quantity and a total, both more than nothing.');
  return home;
}

/** Buys a quantity of a currency for a total in the home currency. */
export function buyCurrency(inst: Instance, currency: string, quantity: number, total: number, date?: string, reference?: string): Node {
  return inst.store.tx(() => {
    const home = checkTrade(inst, currency, quantity, total);
    return inst.post(
      inst.freeReference(reference ?? `FX-BUY-${currency}-${date ?? ''}`.replace(/-$/, '')),
      [
        { account: cashIn(inst, home).id, amount: -total },
        { account: clearing(inst, home).id, amount: total },
        { account: cashIn(inst, currency).id, amount: quantity },
        { account: clearing(inst, currency).id, amount: -quantity },
      ],
      { date, relations: { 'Currency Traded': currency, 'Trade Side': 'Bought', 'Trade Quantity': String(quantity), 'Trade Cost': String(total) } }
    );
  });
}

/** Sells a quantity of a currency for a total in the home currency, from
 * what was bought first; the difference from its cost is FX Gain/Loss. */
export function sellCurrency(inst: Instance, currency: string, quantity: number, total: number, date?: string): { entry: Node; costMinor: number; gainMinor: number } {
  return inst.store.tx(() => {
    const home = checkTrade(inst, currency, quantity, total);
    const held = currencyLots(inst, currency);
    const available = heldOf(held);
    if (quantity > available) throw new Refused(`Only ${available} of ${currency} is held: ${quantity} cannot be sold.`);
    const cost = take(held, quantity, total / quantity);
    const gain = total - cost;
    const entry = inst.post(
      inst.freeReference(`FX-SELL-${currency}-${date ?? ''}`.replace(/-$/, '')),
      [
        { account: cashIn(inst, currency).id, amount: -quantity },
        { account: clearing(inst, currency).id, amount: quantity },
        { account: cashIn(inst, home).id, amount: total },
        { account: clearing(inst, home).id, amount: -cost },
        { account: inst.core.thing('FX Gain/Loss', inst.chartAccount('Income').id, 'Account', inst.id).id, amount: -gain },
      ],
      { date, relations: { 'Currency Traded': currency, 'Trade Side': 'Sold', 'Trade Quantity': String(quantity), 'Trade Cost': String(cost) } }
    );
    return { entry, costMinor: cost, gainMinor: gain };
  });
}

// --- the year-end translation ------------------------------------------------------

export interface TranslationLine {
  currency: string;
  net_assets_minor: number;
  rate: number;
  translated_minor: number;
  posted_minor: number;
}

const RESERVE = 'Foreign Currency Translation Reserve';

/** What the translation as at a date would post (docs/pm-core-middleware.md,
 * "Year-end translation"): each foreign currency's net assets, its
 * clearing half left out, at its sell rate (its buy rate when it has
 * none), less what Foreign Net Assets already holds; the home clearing
 * balance into the reserve. */
export function previewTranslation(inst: Instance, date: string): { lines: TranslationLine[]; postings: { account: Node; amount: number }[] } {
  const home = homeCurrency(inst);
  if (!home) throw new Refused(`${inst.business.name} has no home currency to translate into.`);
  const held = inst.sums({ to: date });
  const balance = (account: Node) => held.get(account.id) ?? 0;
  const asset = inst.chartAccount('Asset');
  const lines: TranslationLine[] = [];
  const postings: { account: Node; amount: number }[] = [];
  for (const currency of currencies(inst)) {
    const sheet = reports.balanceSheet(inst, date, currency);
    if (sheet.total_assets_minor === 0 && sheet.total_liabilities_minor === 0) continue;
    const rate = exchangeRate(inst, currency, home, 'sell') ?? exchangeRate(inst, currency, home, 'buy');
    if (rate === undefined) throw new Refused(`There is no exchange rate from ${currency} to ${home} to translate ${currency} at.`);
    const net = sheet.total_assets_minor - sheet.total_liabilities_minor - balance(clearing(inst, currency));
    const translated = Math.round((net * rate) / 10000);
    const account = inst.core.thing(`Foreign Net Assets (${currency})`, asset.id, 'Account', inst.id);
    const posted = translated - balance(account);
    lines.push({ currency, net_assets_minor: net, rate, translated_minor: translated, posted_minor: posted });
    if (posted !== 0) postings.push({ account, amount: posted });
  }
  const homeClearing = clearing(inst, home);
  if (balance(homeClearing) !== 0) postings.push({ account: homeClearing, amount: -balance(homeClearing) });
  const reserve = postings.reduce((t, p) => t + p.amount, 0);
  if (reserve !== 0) postings.push({ account: inst.core.thing(RESERVE, inst.chartAccount('Equity').id, 'Account', inst.id), amount: -reserve });
  return { lines, postings: postings.length > 1 ? postings : [] };
}

/** Posts the translation, TRANSLATE-<ledger>-<date>-<n>; nothing when nothing changed. */
export function translate(inst: Instance, date: string): Node | undefined {
  return inst.store.tx(() => {
    const preview = previewTranslation(inst, date);
    if (preview.postings.length === 0) return undefined;
    let n = 1;
    while (inst.entry(`TRANSLATE-${inst.ledger.name}-${date}-${n}`)) n += 1;
    return inst.post(`TRANSLATE-${inst.ledger.name}-${date}-${n}`, preview.postings.map((p) => ({ account: p.account.id, amount: p.amount })), { date });
  });
}
