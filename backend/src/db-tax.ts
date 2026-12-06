// Tax rates: a business's own maintained list of taxes (GST, VAT, a state
// sales tax), each with its rate, its jurisdiction and the liability
// account its tax goes to. Docs: docs/pm-journal-api.md, "Tax rates".
import { db, resolveBusinessCoaAccountId, ValidationError, NotFoundError, type BusinessName, type UserId } from './db.js';
import { Entity } from './primitives.js';

export interface TaxRate {
  name: string;
  /** Hundredths of a percent: 1000 is 10.00%. */
  rate: number;
  jurisdiction: string;
  /** The liability account its tax goes to, `<name> Payable`. */
  account: string;
}

function businessId(business: BusinessName): number {
  const id = Entity.get(business, 'Businesses')?.id;
  if (id === undefined) throw new NotFoundError(`No business named "${business}".`);
  return id;
}

/** The node under the business holding its tax rates, `Tax Rates`. */
function ratesNode(business: BusinessName, userId?: UserId): { id: number } | undefined {
  const id = businessId(business);
  return userId === undefined ? Entity.getUnder('Tax Rates', id) : Entity.ensureUnder('Tax Rates', id, userId);
}

/** Adds a tax rate, or changes one of that name: its rate (hundredths of
 * a percent, 0 to 10000), its jurisdiction, and its account, `<name>
 * Payable` under Liability, opened when it is first added. */
export function setTaxRate(business: BusinessName, name: string, rate: number, jurisdiction: string, userId: UserId): TaxRate {
  const taxName = name.trim();
  if (!taxName) throw new ValidationError('A tax rate needs a name.');
  if (!Number.isInteger(rate) || rate < 0 || rate > 10000) throw new ValidationError('A tax rate is between 0% and 100%.');
  return db.transaction((): TaxRate => {
    const node = Entity.ensureUnder(taxName, ratesNode(business, userId)!.id, userId);
    const account = `${taxName} Payable`;
    Entity.ensureUnder(account, resolveBusinessCoaAccountId(business, 'Liability'), userId);
    Entity.setAttr(node.id, 'Rate', String(rate), userId);
    Entity.setAttr(node.id, 'Jurisdiction', jurisdiction.trim(), userId);
    Entity.setAttr(node.id, 'Account', account, userId);
    if (Entity.getAttr(node.id, 'Removed')) Entity.clearAttr(node.id, 'Removed', userId);
    return { name: taxName, rate, jurisdiction: jurisdiction.trim(), account };
  })();
}

/** The business's tax rates, by name. */
export function listTaxRates(business: BusinessName): TaxRate[] {
  const node = ratesNode(business);
  if (!node) return [];
  return Entity.children(node.id)
    .filter((n) => !Entity.getAttr(n.id, 'Removed'))
    .map((n) => ({ name: n.name, rate: Number(Entity.getAttr(n.id, 'Rate') ?? 0), jurisdiction: Entity.getAttr(n.id, 'Jurisdiction') ?? '', account: Entity.getAttr(n.id, 'Account') ?? `${n.name} Payable` }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** One tax rate by name. */
export function getTaxRate(business: BusinessName, name: string): TaxRate {
  const rate = listTaxRates(business).find((r) => r.name === name);
  if (!rate) throw new NotFoundError(`No tax rate named "${name}".`);
  return rate;
}

/** Removes a tax rate from the list (marks it `Removed`; adding it again
 * restores it). Its account and what was posted to it stay. */
export function removeTaxRate(business: BusinessName, name: string, userId: UserId): void {
  const node = ratesNode(business);
  const rate = node ? Entity.getUnder(name, node.id) : undefined;
  if (!rate || Entity.getAttr(rate.id, 'Removed')) throw new NotFoundError(`No tax rate named "${name}".`);
  Entity.setAttr(rate.id, 'Removed', 'yes', userId);
}

/** The tax on an amount at a rate, rounded to the nearest minor unit
 * (half away from zero). */
export function taxOn(amountMinor: number, rate: number): number {
  return Math.sign(amountMinor) * Math.round((Math.abs(amountMinor) * rate) / 10000);
}
