// Jobs: work done for a customer whose cost is gathered as it is spent:
// materials issued from the stores (stores cards) and labour booked by the
// hour (time cards), each into the job's own work-in-progress account,
// until the job is closed. Docs: docs/pm-project-builder.md, "Jobs".
import {
  db,
  resolveBusinessCoaAccountId,
  stageLine,
  postJournalEntry,
  asAccountName,
  asItemName,
  asLocationName,
  getContact,
  ensureItemLocationInventoryAccount,
  ValidationError,
  NotFoundError,
  type BusinessName,
  type LedgerName,
  type UserId,
} from './db.js';
import { averageUnitCost, dispatchItems, getItemLocation } from './db-stock.js';
import { Entity } from './primitives.js';

export interface JobCard {
  kind: 'stores' | 'time';
  reference: string;
  date: string;
  /** The item issued, or the employee who worked. */
  what: string;
  /** Units issued, or hours worked. */
  quantity: number;
  cost_minor: number;
}

export interface Job {
  name: string;
  customer: string;
  status: 'open' | 'closed';
  cards: JobCard[];
  materials_minor: number;
  labour_minor: number;
  cost_minor: number;
}

function jobsNode(business: BusinessName, userId?: UserId): { id: number } | undefined {
  const id = Entity.get(business, 'Businesses')?.id;
  if (id === undefined) throw new NotFoundError(`No business named "${business}".`);
  return userId === undefined ? Entity.getUnder('Jobs', id) : Entity.ensureUnder('Jobs', id, userId);
}

function jobNode(business: BusinessName, name: string): { id: number } {
  const node = jobsNode(business);
  const job = node ? Entity.getUnder(name, node.id) : undefined;
  if (!job) throw new NotFoundError(`No job named "${name}".`);
  return job;
}

/** The job's own account, `Work in Progress — <job>`, under Work in
 * Progress (an asset). */
function wipAccount(business: BusinessName, name: string, userId: UserId): { name: string; id: number } {
  const header = Entity.ensureUnder('Work in Progress', resolveBusinessCoaAccountId(business, 'Asset'), userId);
  const accountName = `Work in Progress — ${name}`;
  return { name: accountName, id: Entity.ensureUnder(accountName, header.id, userId).id };
}

/** Opens a job, for a customer or none. */
export function createJob(business: BusinessName, name: string, customer: string | undefined, userId: UserId): void {
  const jobName = name.trim();
  if (!jobName) throw new ValidationError('A job needs a name.');
  const node = jobsNode(business, userId)!;
  if (Entity.getUnder(jobName, node.id)) throw new ValidationError(`A job named "${jobName}" already exists.`);
  db.transaction(() => {
    const job = Entity.create(jobName, node.id, userId);
    Entity.setAttr(job.id, 'Status', 'open', userId);
    if (customer?.trim()) Entity.setAttr(job.id, 'Customer', customer.trim(), userId);
    wipAccount(business, jobName, userId);
  })();
}

function requireOpen(business: BusinessName, name: string): { id: number } {
  const job = jobNode(business, name);
  if (Entity.getAttr(job.id, 'Status') === 'closed') throw new ValidationError(`Job ${name} is closed.`);
  return job;
}

function recordCard(jobId: number, card: JobCard, userId: UserId): void {
  const node = Entity.create(card.reference, jobId, userId);
  Entity.setAttr(node.id, 'Card', card.kind, userId);
  Entity.setAttr(node.id, 'Date', card.date, userId);
  Entity.setAttr(node.id, 'What', card.what, userId);
  Entity.setAttr(node.id, 'Quantity', String(card.quantity), userId);
  Entity.setAttr(node.id, 'Cost', String(card.cost_minor), userId);
}

/** A stores card: items issued from a location to a job. The items leave
 * the location (`<reference>-OUT`), and their average cost moves from
 * the item's inventory account there into the job's (`<reference>`). */
export function issueToJob(
  input: { business: BusinessName; ledger: LedgerName; job: string; reference: string; item: string; location: string; quantity: number; date: string },
  userId: UserId
): JobCard {
  const { business, ledger, job, reference, item, location, quantity, date } = input;
  if (!reference.trim()) throw new ValidationError('A stores card needs a reference.');
  if (!(quantity > 0)) throw new ValidationError('The quantity issued must be positive.');
  return db.transaction((): JobCard => {
    const node = requireOpen(business, job);
    const held = getItemLocation(asItemName(item), asLocationName(location)).quantity_on_hand;
    if (held < quantity) throw new ValidationError(`Only ${held} of "${item}" at "${location}".`);
    const cost = Math.round(averageUnitCost(business, ledger, item) * quantity);
    dispatchItems(business, ledger, `${reference}-OUT`, asItemName(item), asLocationName(location), quantity, userId, date);
    if (cost > 0) {
      const wip = wipAccount(business, job, userId);
      const inventory = ensureItemLocationInventoryAccount(asItemName(item), asLocationName(location), userId, undefined, business);
      const common = { reference, business, ledger, description: `Stores card: ${quantity} ${item} to ${job}`, transdate: date };
      stageLine({ ...common, account: asAccountName(wip.name), accountId: wip.id, amount_minor: cost });
      stageLine({ ...common, account: asAccountName(inventory.inventoryAccount), accountId: inventory.inventoryAccountId, amount_minor: -cost });
      postJournalEntry(reference, business, ledger, userId);
    }
    const card: JobCard = { kind: 'stores', reference, date, what: item, quantity, cost_minor: cost };
    recordCard(node.id, card, userId);
    return card;
  })();
}

/** A time card: hours an employee worked on a job, at their hourly wage,
 * into the job's account against Wages Payable (`<reference>`). */
export function bookTimeToJob(
  input: { business: BusinessName; ledger: LedgerName; job: string; reference: string; employee: string; hours: number; date: string },
  userId: UserId
): JobCard {
  const { business, ledger, job, reference, employee, hours, date } = input;
  if (!reference.trim()) throw new ValidationError('A time card needs a reference.');
  if (!(hours > 0)) throw new ValidationError('The hours worked must be positive.');
  const wage = getContact(employee)?.wage_minor_per_hour;
  if (!wage) throw new ValidationError(`${employee} has no hourly wage.`);
  return db.transaction((): JobCard => {
    const node = requireOpen(business, job);
    const cost = Math.round(hours * wage);
    const wip = wipAccount(business, job, userId);
    const payable = Entity.ensureUnder('Wages Payable', resolveBusinessCoaAccountId(business, 'Liability'), userId);
    const common = { reference, business, ledger, description: `Time card: ${hours} hours by ${employee} on ${job}`, transdate: date };
    stageLine({ ...common, account: asAccountName(wip.name), accountId: wip.id, amount_minor: cost });
    stageLine({ ...common, account: asAccountName('Wages Payable'), accountId: payable.id, amount_minor: -cost });
    postJournalEntry(reference, business, ledger, userId);
    const card: JobCard = { kind: 'time', reference, date, what: employee, quantity: hours, cost_minor: cost };
    recordCard(node.id, card, userId);
    return card;
  })();
}

/** A job with its cards and its cost so far. */
export function getJob(business: BusinessName, name: string): Job {
  const job = jobNode(business, name);
  const cards = Entity.children(job.id)
    .filter((c) => Entity.getAttr(c.id, 'Card'))
    .map((c) => ({
      kind: Entity.getAttr(c.id, 'Card') as JobCard['kind'],
      reference: c.name,
      date: Entity.getAttr(c.id, 'Date') ?? '',
      what: Entity.getAttr(c.id, 'What') ?? '',
      quantity: Number(Entity.getAttr(c.id, 'Quantity') ?? 0),
      cost_minor: Number(Entity.getAttr(c.id, 'Cost') ?? 0),
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.reference.localeCompare(b.reference));
  const materials = cards.filter((c) => c.kind === 'stores').reduce((s, c) => s + c.cost_minor, 0);
  const labour = cards.filter((c) => c.kind === 'time').reduce((s, c) => s + c.cost_minor, 0);
  return { name, customer: Entity.getAttr(job.id, 'Customer') ?? '', status: (Entity.getAttr(job.id, 'Status') ?? 'open') as Job['status'], cards, materials_minor: materials, labour_minor: labour, cost_minor: materials + labour };
}

/** The business's jobs, by name. */
export function listJobs(business: BusinessName): Job[] {
  const node = jobsNode(business);
  if (!node) return [];
  return Entity.children(node.id).map((j) => getJob(business, j.name)).sort((a, b) => a.name.localeCompare(b.name));
}

/** Closes a job: its cost moves from its account to Job Costs (an
 * expense), `JOB-<job>-CLOSE`, and no more cards are taken. */
export function closeJob(business: BusinessName, ledger: LedgerName, name: string, date: string, userId: UserId): Job {
  return db.transaction((): Job => {
    const node = requireOpen(business, name);
    const job = getJob(business, name);
    if (job.cost_minor > 0) {
      const wip = wipAccount(business, name, userId);
      const expense = Entity.ensureUnder('Job Costs', resolveBusinessCoaAccountId(business, 'Expense'), userId);
      const reference = `JOB-${name}-CLOSE`;
      const common = { reference, business, ledger, description: `Job ${name} closed`, transdate: date };
      stageLine({ ...common, account: asAccountName('Job Costs'), accountId: expense.id, amount_minor: job.cost_minor });
      stageLine({ ...common, account: asAccountName(wip.name), accountId: wip.id, amount_minor: -job.cost_minor });
      postJournalEntry(reference, business, ledger, userId);
    }
    Entity.setAttr(node.id, 'Status', 'closed', userId);
    return getJob(business, name);
  })();
}
