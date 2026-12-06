// Recurring journal entries in the core: an entry that repeats weekly,
// monthly or yearly from a start date, a set number of times or until it
// is ended. The entry is kept as a template in the ledger (`Recurring
// Journals`, kind `Recurring Journal`, its lines kind `Recurring Line`,
// named by account); each occurrence is posted once its date has come,
// as an entry related to the template (`Recurring Journal`).
// Docs: docs/pm-core-middleware.md, "Recurring journal entries".

import { Refused, today, type Instance } from './core.js';
import type { Node } from './store.js';

export type Recurrence = 'weekly' | 'monthly' | 'yearly';
const RECURRENCES: Recurrence[] = ['weekly', 'monthly', 'yearly'];

export interface RecurringLine {
  account: string;
  amount: number;
  memo: string;
}

export interface CoreRecurringJournal {
  id: number;
  reference: string;
  description: string;
  start: string;
  recurrence: Recurrence;
  /** How many times it occurs; undefined until it is ended. */
  occurrences: number | undefined;
  lines: RecurringLine[];
}

function root(inst: Instance): Node {
  return inst.core.ensure('Recurring Journals', inst.ledger.id, inst.id);
}

function read(inst: Instance, node: Node): CoreRecurringJournal {
  return {
    id: node.id,
    reference: node.name,
    description: inst.core.value(node.id, 'Description') ?? '',
    start: inst.core.value(node.id, 'Start Date') ?? '',
    recurrence: (inst.core.value(node.id, 'Recurrence') ?? 'monthly') as Recurrence,
    occurrences: inst.core.number(node.id, 'Occurrences'),
    lines: inst.core.things(node.id, 'Recurring Line').map((l) => ({ account: l.name, amount: inst.core.number(l.id, 'Amount') ?? 0, memo: inst.core.value(l.id, 'Memo') ?? '' })),
  };
}

/** The ledger's recurring journal entries, by start date. */
export function recurringJournals(inst: Instance): CoreRecurringJournal[] {
  return inst.core.things(root(inst).id, 'Recurring Journal').map((n) => read(inst, n)).sort((a, b) => a.start.localeCompare(b.start) || a.reference.localeCompare(b.reference));
}

/** The nth occurrence's date (the first is n = 0). A monthly entry on the
 * 31st falls on the last day of a shorter month. */
export function occurrenceDate(start: string, recurrence: Recurrence, n: number): string {
  const d = new Date(`${start}T00:00:00Z`);
  if (recurrence === 'weekly') return new Date(d.getTime() + n * 7 * 86_400_000).toISOString().slice(0, 10);
  const months = recurrence === 'monthly' ? n : n * 12;
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(d.getUTCDate(), last))).toISOString().slice(0, 10);
}

/** Its occurrences' dates from one date through another. */
export function occurrencesBetween(r: CoreRecurringJournal, from: string, through: string): string[] {
  const out: string[] = [];
  for (let n = 0; r.occurrences === undefined || n < r.occurrences; n++) {
    const date = occurrenceDate(r.start, r.recurrence, n);
    if (date > through) break;
    if (date >= from) out.push(date);
  }
  return out;
}

/** A recurring entry: its lines must balance; its occurrences due by
 * today are posted at once. */
export function createRecurring(inst: Instance, input: { reference: string; start: string; recurrence: string; description?: string; occurrences?: number; lines: RecurringLine[] }): CoreRecurringJournal {
  const reference = input.reference.trim();
  if (!reference) throw new Refused('A recurring entry needs a reference.');
  if (!RECURRENCES.includes(input.recurrence as Recurrence)) throw new Refused(`It repeats weekly, monthly or yearly, not "${input.recurrence}".`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.start)) throw new Refused('It needs a start date.');
  if (input.occurrences !== undefined && !(Number.isInteger(input.occurrences) && input.occurrences > 0)) throw new Refused('It occurs a whole number of times, at least once.');
  if (input.lines.length < 2) throw new Refused('An entry has at least two lines.');
  if (input.lines.reduce((t, l) => t + l.amount, 0) !== 0) throw new Refused('Its debits and credits must be equal.');
  inst.store.tx(() => {
    if (inst.store.child(root(inst).id, reference) || inst.entry(reference)) throw new Refused(`"${reference}" is already used.`);
    const node = inst.core.thing(reference, root(inst).id, 'Recurring Journal', inst.id);
    inst.core.relate(node.id, 'Start Date', input.start, inst.id);
    inst.core.relate(node.id, 'Recurrence', input.recurrence, inst.id);
    if (input.occurrences !== undefined) inst.core.relate(node.id, 'Occurrences', String(input.occurrences), inst.id);
    if (input.description) inst.core.relate(node.id, 'Description', input.description, inst.id);
    for (const l of input.lines) {
      inst.accountNamed(l.account);
      const line = inst.core.thing(l.account, node.id, 'Recurring Line', inst.id);
      inst.core.relate(line.id, 'Amount', String(l.amount), inst.id);
      if (l.memo) inst.core.relate(line.id, 'Memo', l.memo, inst.id);
    }
    postDue(inst);
  });
  return read(inst, inst.store.child(root(inst).id, reference)!);
}

/** The reference of an occurrence: the entry's own for the first, then
 * `<reference>-<date>`. */
const occurrenceReference = (r: CoreRecurringJournal, date: string) => (date === r.start ? r.reference : `${r.reference}-${date}`);

/** Posts every occurrence due by a date (today) not yet posted. */
export function postDue(inst: Instance, through = today()): number {
  let posted = 0;
  inst.store.tx(() => {
    for (const r of recurringJournals(inst)) {
      for (const date of occurrencesBetween(r, r.start, through)) {
        const reference = occurrenceReference(r, date);
        if (inst.entry(reference)) continue;
        const relations: Record<string, string | number> = { 'Recurring Journal': r.id };
        if (r.description) relations.Description = r.description;
        inst.post(reference, r.lines.map((l) => ({ account: inst.accountNamed(l.account).id, amount: l.amount })), { date, relations });
        posted++;
      }
    }
  });
  return posted;
}

/** The recurring entry an entry is an occurrence of, if any. */
export function templateOf(inst: Instance, entry: Node): CoreRecurringJournal | undefined {
  const template = inst.core.related(entry.id, 'Recurring Journal');
  return template ? read(inst, template) : undefined;
}

/** The next occurrence after a date, or undefined when it has finished. */
export function nextOccurrence(r: CoreRecurringJournal, after = today()): string | undefined {
  for (let n = 0; r.occurrences === undefined || n < r.occurrences; n++) {
    const date = occurrenceDate(r.start, r.recurrence, n);
    if (date > after) return date;
  }
  return undefined;
}
