// Tax rates in the core: the business's own list of taxes, each with its
// rate, its jurisdiction and its liability account. The same rules as the
// original middleware's (docs/pm-core-middleware.md, "Tax rates"), in the
// core's own terms. Docs: docs/pm-core-middleware.md, "Tax rates".
import { Instance, NotFound, Refused } from './core.js';
import type { Node } from './store.js';

export interface CoreTaxRate {
  name: string;
  /** Hundredths of a percent: 1000 is 10.00%. */
  rate: number;
  jurisdiction: string;
  account: string;
}

/** Adds or changes a tax rate (kind `Tax Rate`, under the business's Tax
 * Rates): its Rate, its Jurisdiction, and its account `<name> Payable`
 * under Liability, opened when it is first added. */
export function setTaxRate(inst: Instance, name: string, rate: number, jurisdiction = ''): CoreTaxRate {
  const taxName = name.trim();
  if (!taxName) throw new Refused('A tax rate needs a name.');
  if (!Number.isInteger(rate) || rate < 0 || rate > 10000) throw new Refused('A tax rate is between 0% and 100%.');
  return inst.store.tx(() => {
    const node = inst.thingIn('Tax Rates', taxName, 'Tax Rate');
    const account = `${taxName} Payable`;
    inst.core.thing(account, inst.chartAccount('Liability').id, 'Account', inst.id);
    inst.core.relate(node.id, 'Rate', String(rate), inst.id);
    inst.core.relate(node.id, 'Jurisdiction', jurisdiction.trim() || null, inst.id);
    inst.core.relate(node.id, 'Removed', null, inst.id);
    return { name: taxName, rate, jurisdiction: jurisdiction.trim(), account };
  });
}

function read(inst: Instance, n: Node): CoreTaxRate {
  return { name: n.name, rate: inst.core.number(n.id, 'Rate') ?? 0, jurisdiction: inst.core.value(n.id, 'Jurisdiction') ?? '', account: `${n.name} Payable` };
}

/** The business's tax rates, by name. */
export function taxRates(inst: Instance): CoreTaxRate[] {
  const root = inst.existingBranch('Tax Rates');
  if (!root) return [];
  return inst.core.things(root.id, 'Tax Rate').filter((n) => !inst.core.value(n.id, 'Removed')).map((n) => read(inst, n)).sort((a, b) => a.name.localeCompare(b.name));
}

export function taxRate(inst: Instance, name: string): CoreTaxRate {
  const rate = taxRates(inst).find((r) => r.name === name);
  if (!rate) throw new NotFound(`No tax rate named "${name}".`);
  return rate;
}

/** Removes a tax rate from the list (`Removed`); its account stays. */
export function removeTaxRate(inst: Instance, name: string): void {
  taxRate(inst, name);
  inst.store.tx(() => inst.core.relate(inst.existing('Tax Rates', name)!.id, 'Removed', 'yes', inst.id));
}

/** The tax on an amount at a rate, to the nearest minor unit. */
export function taxOn(amount: number, rate: number): number {
  return Math.sign(amount) * Math.round((Math.abs(amount) * rate) / 10000);
}
