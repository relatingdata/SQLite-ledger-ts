// The core's frontend API: creating a business. The replies are in the
// shape the frontend's API module reads (frontend/src/lib/api.ts).
// Docs: docs/pm-core-middleware.md, "The frontend API".

import { randomBytes } from 'crypto';
import { GLOBAL_BUSINESS, Refused } from './core.js';
import type { Node } from './store.js';
import * as ops from './ops.js';
import { type CoreCall, openCore, instance } from './context.js';

/** A business type's accounts, every level, in the order a chart lists
 * them. */
function typeAccounts(businessType: string): string[] {
  const core = openCore();
  const types = core.at(['Application', 'Business Types']);
  const type = core.things(types.id, 'Business Type').find((t) => t.name === businessType);
  if (!type) throw new Refused(`No business type "${businessType}".`);
  const out: string[] = [];
  const walk = (n: Node) => {
    for (const a of core.things(n.id, 'Account')) {
      out.push(a.name);
      walk(a);
    }
  };
  walk(type);
  return out;
}

export const BUSINESS_CALLS: Record<string, CoreCall> = {
  // A new business of a business type (its chart of accounts), with its
  // Actual and Budget ledgers, and its own administrator, whose password
  // is shown once.
  'Create Business': {
    params: ['businessName', 'financialYearLabel', 'businessType', 'secondaryCurrencies', 'partnerNames', 'financialYearStart', 'reportingFrequency', 'homeCurrency'],
    run: (a, s) => {
      const global = instance(s.user, GLOBAL_BUSINESS, 'Actual');
      const name = a.businessName.trim();
      if (!name || !a.financialYearLabel.trim()) throw new Refused('A business needs a name and a financial year.');
      const admin = `${name} Admin`;
      const password = randomBytes(24).toString('base64').replace(/[/+=]/g, '').slice(0, 16);
      global.store.tx(() => {
        const business = ops.createBusiness(global, {
          name,
          financialYear: a.financialYearLabel.trim(),
          businessType: a.businessType || undefined,
          homeCurrency: a.homeCurrency || undefined,
          secondaryCurrencies: a.secondaryCurrencies ? a.secondaryCurrencies.split('|').join(' ') : undefined,
        });
        const core = global.core;
        const facts: Record<string, string> = { 'Financial Year Start': a.financialYearStart, 'Reporting Frequency': a.reportingFrequency || 'annual', Partners: a.partnerNames };
        for (const [relation, value] of Object.entries(facts)) if (value) core.relate(business.id, relation, value, global.id);
        core.thing('Budget', core.ensure('Ledgers', business.id, global.id).id, 'Ledger', global.id);
        ops.createUser(global, admin, password, []);
        ops.createUser(instance(s.user, name, 'Actual'), admin, password, ['Administrator']);
      });
      return { row: [name, 'Actual', 'Budget', admin, password] };
    },
  },
  getBusinessTypeAccounts: { params: ['businessType'], run: (a) => ({ header: ['name'], rows: typeAccounts(a.businessType).map((n) => [n]) }) },
};
