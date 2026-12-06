// Jobs in the core: work done for a customer whose cost is gathered as it
// is spent, materials on stores cards and labour on time cards, each into
// the job's own work-in-progress account, until the job is closed. The
// same rules as the original middleware's (docs/pm-project-builder.md,
// "Jobs"). Docs: docs/pm-core-middleware.md, "Jobs".
import { Instance, NotFound, Refused } from './core.js';
import type { Node } from './store.js';
import { issueStock } from './ops.js';

export interface CoreJobCard {
  kind: 'stores' | 'time';
  reference: string;
  date: string;
  what: string;
  quantity: number;
  cost: number;
}

export interface CoreJob {
  name: string;
  customer: string;
  status: 'open' | 'closed';
  cards: CoreJobCard[];
  materials: number;
  labour: number;
  cost: number;
}

function jobNode(inst: Instance, name: string): Node {
  const job = inst.existing('Jobs', name);
  if (!job) throw new NotFound(`No job named "${name}".`);
  return job;
}

function requireOpen(inst: Instance, name: string): Node {
  const job = jobNode(inst, name);
  if (inst.core.value(job.id, 'Status') === 'closed') throw new Refused(`Job ${name} is closed.`);
  return job;
}

/** The job's own account, `Work in Progress — <job>`, under Work in
 * Progress (an asset). */
function wipAccount(inst: Instance, name: string): Node {
  const header = inst.core.thing('Work in Progress', inst.chartAccount('Asset').id, 'Account', inst.id);
  return inst.core.thing(`Work in Progress — ${name}`, header.id, 'Account', inst.id);
}

function recordCard(inst: Instance, job: Node, card: CoreJobCard): void {
  const node = inst.core.thing(card.reference, job.id, 'Job Card', inst.id);
  inst.core.relate(node.id, 'Card', card.kind, inst.id);
  inst.core.relate(node.id, 'Date', card.date, inst.id);
  inst.core.relate(node.id, 'What', card.what, inst.id);
  inst.core.relate(node.id, 'Quantity', String(card.quantity), inst.id);
  inst.core.relate(node.id, 'Cost', String(card.cost), inst.id);
}

function requireNewCard(inst: Instance, job: Node, reference: string, what: string): void {
  if (!reference.trim()) throw new Refused(`A ${what} needs a reference.`);
  if (inst.core.things(job.id, 'Job Card').some((c) => c.name === reference)) throw new Refused(`Card ${reference} is already booked.`);
}

/** Opens a job, for a customer or none. */
export function openJob(inst: Instance, name: string, customer?: string): void {
  const jobName = name.trim();
  if (!jobName) throw new Refused('A job needs a name.');
  if (inst.existing('Jobs', jobName)) throw new Refused(`A job named "${jobName}" already exists.`);
  inst.store.tx(() => {
    const job = inst.thingIn('Jobs', jobName, 'Job');
    inst.core.relate(job.id, 'Status', 'open', inst.id);
    if (customer?.trim()) inst.core.relate(job.id, 'Customer', customer.trim(), inst.id);
    wipAccount(inst, jobName);
  });
}

/** A stores card: items issued from a location into the job's account at
 * their first-in, first-out cost (`<reference>`). */
export function issueToJob(inst: Instance, job: string, reference: string, item: string, location: string, quantity: number, date: string): CoreJobCard {
  return inst.store.tx(() => {
    const node = requireOpen(inst, job);
    requireNewCard(inst, node, reference, 'stores card');
    const cost = issueStock(inst, reference, item, location, quantity, wipAccount(inst, job), date);
    const card: CoreJobCard = { kind: 'stores', reference, date, what: item, quantity, cost };
    recordCard(inst, node, card);
    return card;
  });
}

/** A time card: hours an employee worked on the job, at their hourly
 * wage, into the job's account against Wages Payable (`<reference>`). */
export function bookTime(inst: Instance, job: string, reference: string, employee: string, hours: number, date: string): CoreJobCard {
  if (!(hours > 0)) throw new Refused('The hours worked must be positive.');
  const wage = inst.core.number(inst.contact(employee).id, 'Wage Per Hour');
  if (!wage) throw new Refused(`${employee} has no hourly wage.`);
  return inst.store.tx(() => {
    const node = requireOpen(inst, job);
    requireNewCard(inst, node, reference, 'time card');
    const cost = Math.round(hours * wage);
    const payable = inst.core.thing('Wages Payable', inst.chartAccount('Liability').id, 'Account', inst.id);
    inst.post(reference, [{ account: wipAccount(inst, job).id, amount: cost }, { account: payable.id, amount: -cost }], { date });
    const card: CoreJobCard = { kind: 'time', reference, date, what: employee, quantity: hours, cost };
    recordCard(inst, node, card);
    return card;
  });
}

/** A job with its cards and its cost so far. */
export function job(inst: Instance, name: string): CoreJob {
  const node = jobNode(inst, name);
  const value = (id: number, r: string) => inst.core.value(id, r) ?? '';
  const cards = inst.core
    .things(node.id, 'Job Card')
    .map((c) => ({ kind: value(c.id, 'Card') as CoreJobCard['kind'], reference: c.name, date: value(c.id, 'Date'), what: value(c.id, 'What'), quantity: Number(value(c.id, 'Quantity') || 0), cost: Number(value(c.id, 'Cost') || 0) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.reference.localeCompare(b.reference));
  const materials = cards.filter((c) => c.kind === 'stores').reduce((s, c) => s + c.cost, 0);
  const labour = cards.filter((c) => c.kind === 'time').reduce((s, c) => s + c.cost, 0);
  return { name, customer: value(node.id, 'Customer'), status: (value(node.id, 'Status') || 'open') as CoreJob['status'], cards, materials, labour, cost: materials + labour };
}

/** The business's jobs, by name. */
export function jobs(inst: Instance): CoreJob[] {
  const root = inst.existingBranch('Jobs');
  if (!root) return [];
  return inst.core.things(root.id, 'Job').map((j) => job(inst, j.name)).sort((a, b) => a.name.localeCompare(b.name));
}

/** Closes a job: its cost moves from its account to Job Costs (an
 * expense), `JOB-<job>-CLOSE`, and no more cards are taken. */
export function closeJob(inst: Instance, name: string, date: string): CoreJob {
  return inst.store.tx(() => {
    const node = requireOpen(inst, name);
    const { cost } = job(inst, name);
    if (cost > 0) {
      const expense = inst.core.thing('Job Costs', inst.chartAccount('Expense').id, 'Account', inst.id);
      inst.post(`JOB-${name}-CLOSE`, [{ account: expense.id, amount: cost }, { account: wipAccount(inst, name).id, amount: -cost }], { date });
    }
    inst.core.relate(node.id, 'Status', 'closed', inst.id);
    return job(inst, name);
  });
}
