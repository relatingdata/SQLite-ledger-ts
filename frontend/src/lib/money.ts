import { decimalPlacesFor } from './format';

// Currency and quantity parsing — see docs/pm-frontend-reference.md.
/** A typed amount in a currency's minor units, at that currency's own
 * precision (none given: two decimals): 1234 yen is 1234, 12.345 dinars
 * is 12345. */
export function parseMinorUnits(text: string, unitCode?: string): number {
  const n = Number(text);
  if (!text || !Number.isFinite(n)) return 0;
  return Math.round(Math.abs(n) * 10 ** decimalPlacesFor(unitCode));
}

// See docs/pm-frontend-reference.md.
export function parseQuantity(text: string): number {
  const n = Number(text);
  if (!text || !Number.isFinite(n)) return 0;
  return Math.round(Math.abs(n));
}
