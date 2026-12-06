// Journal entries staged, not posted: typed a line at a time, or held for
// a second person to approve (the batches). A staged entry is kept in the
// ledger (`Staged`, kind `Staged Entry`, its lines kind `Staged Line`,
// named by account), so it survives until it is posted or discarded.
// Docs: docs/pm-core-middleware.md, "Staged entries".

import { NotFound, Refused, type Instance } from './core.js';
import type { Node } from './store.js';

export interface CoreStagedLine {
  account: string;
  amount: number;
  memo: string;
}

export interface CoreStagedEntry {
  reference: string;
  date: string;
  description: string;
  lines: CoreStagedLine[];
  debit: number;
  credit: number;
  balanced: boolean;
}

function stagedRoot(inst: Instance): Node {
  return inst.core.ensure('Staged', inst.ledger.id, inst.id);
}

function entryNode(inst: Instance, reference: string): Node | undefined {
  const node = inst.store.child(stagedRoot(inst).id, reference);
  return node && !inst.core.is(node.id, 'Retired') ? node : undefined;
}

/** Stages a line of an entry; a line for an account already staged is
 * replaced. The entry's date and description are kept when given. */
export function stageLine(inst: Instance, reference: string, line: CoreStagedLine, about: { date?: string; description?: string } = {}): void {
  if (!reference.trim()) throw new Refused('A staged entry needs a reference.');
  inst.store.tx(() => {
    inst.accountNamed(line.account);
    const root = stagedRoot(inst);
    let entry = inst.store.child(root.id, reference);
    if (entry && inst.core.is(entry.id, 'Retired')) {
      inst.core.relate(entry.id, 'Retired', null, inst.id);
      for (const old of inst.core.things(entry.id, 'Staged Line')) inst.core.relate(old.id, 'Retired', true, inst.id);
    }
    entry ??= inst.core.thing(reference, root.id, 'Staged Entry', inst.id);
    if (about.date) inst.core.relate(entry.id, 'Date', about.date, inst.id);
    if (about.description) inst.core.relate(entry.id, 'Description', about.description, inst.id);
    const node = inst.core.thing(line.account, entry.id, 'Staged Line', inst.id);
    inst.core.relate(node.id, 'Retired', null, inst.id);
    inst.core.relate(node.id, 'Amount', String(line.amount), inst.id);
    inst.core.relate(node.id, 'Memo', line.memo || null, inst.id);
  });
}

/** The ledger's staged entries, by reference. */
export function stagedEntries(inst: Instance): CoreStagedEntry[] {
  return inst.core
    .things(stagedRoot(inst).id, 'Staged Entry')
    .map((entry) => {
      const lines = inst.core.things(entry.id, 'Staged Line').map((l) => ({ account: l.name, amount: Number(inst.core.value(l.id, 'Amount') ?? 0), memo: inst.core.value(l.id, 'Memo') ?? '' }));
      const debit = lines.filter((l) => l.amount > 0).reduce((s, l) => s + l.amount, 0);
      const credit = -lines.filter((l) => l.amount < 0).reduce((s, l) => s + l.amount, 0);
      return { reference: entry.name, date: inst.core.value(entry.id, 'Date') ?? '', description: inst.core.value(entry.id, 'Description') ?? '', lines, debit, credit, balanced: debit === credit };
    })
    .sort((a, b) => a.reference.localeCompare(b.reference));
}

/** Posts a staged entry as it stands, then it is no longer staged. */
export function postStaged(inst: Instance, reference: string): Node {
  return inst.store.tx(() => {
    const entry = entryNode(inst, reference);
    const staged = stagedEntries(inst).find((e) => e.reference === reference);
    if (!entry || !staged || staged.lines.length === 0) throw new NotFound(`Nothing staged for "${reference}".`);
    const posted = inst.post(reference, staged.lines.map((l) => ({ account: inst.accountNamed(l.account).id, amount: l.amount })), {
      date: staged.date || undefined,
      relations: staged.description ? { Description: staged.description } : {},
    });
    inst.core.relate(entry.id, 'Retired', true, inst.id);
    return posted;
  });
}

/** Throws a staged entry away, posting nothing. */
export function discardStaged(inst: Instance, reference: string): void {
  const entry = entryNode(inst, reference);
  if (!entry) throw new NotFound(`Nothing staged for "${reference}".`);
  inst.store.tx(() => inst.core.relate(entry.id, 'Retired', true, inst.id));
}
