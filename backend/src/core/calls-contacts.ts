// The core's frontend API: contacts — customers, providers, employees and
// manufacturers — with their details, typed addresses, phones and contact
// people. The replies are in the shape the frontend's API module reads
// (frontend/src/lib/api.ts). Docs: docs/pm-core-middleware.md, "The
// frontend API".

import { GLOBAL_BUSINESS, INSTALL_USER, NotFound, Refused, type Instance } from './core.js';
import { hashPassword } from '../password.js';
import type { Node } from './store.js';
import * as ops from './ops.js';
import { type CoreCall, inst, openCore } from './context.js';

/** A contact's details, in the order the frontend reads and writes them,
 * each a relation of the contact. */
const DETAILS: [string, string][] = [
  ['business_name', 'Business Name'],
  ['phone', 'Phone'],
  ['email', 'Email'],
  ['address_line1', 'Address Line 1'],
  ['address_line2', 'Address Line 2'],
  ['city', 'City'],
  ['region', 'Region'],
  ['postal_code', 'Postal Code'],
  ['country', 'Country'],
  ['payment_terms_days', 'Payment Terms Days'],
  ['credit_limit_minor', 'Credit Limit'],
  ['wage_minor_per_hour', 'Wage Per Hour'],
  ['salary_minor_per_year', 'Salary Per Year'],
  ['preferred_language', 'Preferred Language'],
];

/** The kinds of typed detail a contact holds: its addresses, phones and
 * contact people, each under its own folder, one record per type. */
const TYPED = {
  address: { folder: 'Addresses', types: 'Address Types', kind: 'Address Type', fields: ['business_name', 'address_line1', 'address_line2', 'city', 'region', 'postal_code', 'country'] },
  phone: { folder: 'Phones', types: 'Phone Types', kind: 'Phone Type', fields: ['phone', 'business_name'] },
  person: { folder: 'Contact People', types: 'Contact Person Types', kind: 'Contact Person Type', fields: ['name', 'phone', 'email'] },
} as const;

function typeNames(branch: string, kind: string): string[] {
  const core = openCore();
  return core.things(core.at(['Application', branch]).id, kind).map((t) => t.name);
}

/** What holds typed addresses, phones and contact people: a contact or a location. */
function contactOf(i: Instance, name: string): Node {
  const holder = i.existing('Contacts', name) ?? i.existing('Locations', name);
  if (!holder) throw new NotFound(`No contact or location named "${name}".`);
  return holder;
}

function typedRows(i: Instance, name: string, which: keyof typeof TYPED, typeColumn: string) {
  const spec = TYPED[which];
  const folder = i.store.child(contactOf(i, name).id, spec.folder);
  return {
    header: [typeColumn, 'record_name', ...spec.fields],
    rows: (folder ? i.store.children(folder.id) : []).filter((r) => !i.core.is(r.id, 'Retired')).map((r) => [r.name, `${name} — ${r.name}`, ...spec.fields.map((f) => i.core.value(r.id, f) ?? '')]),
  };
}

function setTyped(i: Instance, name: string, which: keyof typeof TYPED, type: string, values: string[]): void {
  const spec = TYPED[which];
  if (!typeNames(spec.types, spec.kind).includes(type)) throw new Refused(`"${type}" is not one of the ${spec.types.toLowerCase()}.`);
  i.store.tx(() => {
    const record = i.core.ensure(type, i.core.ensure(spec.folder, contactOf(i, name).id, i.id).id, i.id);
    i.core.relate(record.id, 'Retired', null, i.id);
    spec.fields.forEach((f, n) => i.core.relate(record.id, f, values[n]?.trim() || null, i.id));
  });
}

function deleteTyped(i: Instance, name: string, which: keyof typeof TYPED, type: string): void {
  const folder = i.store.child(contactOf(i, name).id, TYPED[which].folder);
  const record = folder && i.store.child(folder.id, type);
  if (!record) throw new NotFound(`"${name}" has no ${type}.`);
  i.store.tx(() => i.core.relate(record.id, 'Retired', true, i.id));
}

/** The contacts of a type, by name. */
function contactsOf(i: Instance, type: string): string[] {
  const root = i.existingBranch('Contacts');
  return (root ? i.core.things(root.id, 'Contact') : [])
    .filter((c) => {
      const t = i.core.related(c.id, 'Contact Type');
      return !type || (t && (i.core.related(t.id, 'Instance Of')?.name ?? t.name) === type);
    })
    .map((c) => c.name)
    .sort();
}

const created = (n: Node) => ({ row: [n.id] });

/** An employee's department, location and manager. */
function placed(i: Instance, employee: Node) {
  return {
    department: i.core.related(employee.id, 'Department')?.name ?? '',
    location: i.core.related(employee.id, 'Place of Employment')?.name ?? '',
    manager: i.core.related(employee.id, 'Manager')?.name ?? '',
  };
}

function employeesOf(i: Instance): Node[] {
  return contactsOf(i, 'Employee').map((n) => i.existing('Contacts', n)!);
}

/** The department values, by name. */
function departments(i: Instance): string[] {
  const node = i.existing('Hierarchy', 'Department');
  return (node ? i.core.things(node.id, 'Value') : []).map((v) => v.name).sort();
}

/** The location hierarchy value a location is in, if any. */
function locationGroup(i: Instance, location: Node): string {
  const root = i.existingBranch('Hierarchy');
  for (const h of root ? i.core.things(root.id, 'Hierarchy') : []) {
    if (i.hierarchyKind(h.name) !== 'Locations') continue;
    const v = i.core.related(location.id, h.name);
    if (v) return v.name;
  }
  return '';
}

export const CONTACT_CALLS: Record<string, CoreCall> = {
  // A contact of any of the application data's contact types.
  createContact: { params: ['name', 'contactType'], run: (a, s) => created(ops.createContact(inst({}, s), a.name.trim(), a.contactType)) },
  listContactTypes: { params: [], run: () => ({ header: ['name'], rows: typeNames('Contact Types', 'Contact Type').map((n) => [n]) }) },
  createCustomer: { params: ['name'], run: (a, s) => created(ops.createContact(inst({}, s), a.name.trim(), 'Customer')) },
  createProvider: { params: ['name'], run: (a, s) => created(ops.createContact(inst({}, s), a.name.trim(), 'Provider')) },
  createManufacturer: { params: ['name'], run: (a, s) => created(ops.createContact(inst({}, s), a.name.trim(), 'Manufacturer')) },
  createEmployeeContact: { params: ['name', 'placeOfEmployment'], run: (a, s) => created(ops.createEmployee(inst({}, s), a.name.trim(), a.placeOfEmployment || undefined)) },
  listContacts: { params: ['businessName', 'contactType'], run: (a, s) => ({ header: ['name'], rows: contactsOf(inst(a, s), a.contactType).map((n) => [n]) }) },
  getContact: {
    params: ['name'],
    run: (a, s) => {
      const i = inst({}, s);
      const contact = i.existing('Contacts', a.name);
      if (!contact) return { row: ['0'] };
      const value = (r: string) => i.core.value(contact.id, r) ?? '';
      const details = DETAILS.map(([, r]) => value(r));
      return { row: ['1', ...details.slice(0, 13), value('Reminder Level') || '0', details[13]] };
    },
  },
  setContact: {
    params: ['name', ...DETAILS.map(([f]) => f)],
    run: (a, s) => {
      const i = inst({}, s);
      const contact = contactOf(i, a.name);
      i.store.tx(() => {
        for (const [field, relation] of DETAILS) if (a[field] !== '') i.core.relate(contact.id, relation, a[field], i.id);
      });
    },
  },
  // An employee paid: by the hour or a month of salary, the levy withheld
  // and superannuation accrued; paid now unless on account.
  payEmployeeWages: {
    params: ['businessName', 'ledger', 'employeeName', 'hours', 'wagesExpenseAccount', 'paymentMethod', 'transdate'],
    run: (a, s) => {
      const p = ops.payWages(inst(a, s), a.employeeName, a.hours ? Number(a.hours) : undefined, a.paymentMethod !== 'onaccount');
      return { row: [0, '', p.grossMinor, p.medicareLevyMinor, p.superannuationMinor, p.netMinor] };
    },
  },
  // --- departments and the organisation chart ------------------------------
  listDepartments: { params: ['businessName'], run: (a, s) => ({ header: ['id', 'name'], rows: departments(inst(a, s)).map((n, k) => [k + 1, n]) }) },
  createDepartment: {
    params: ['businessName', 'name'],
    run: (a, s) => {
      const name = a.name.trim();
      if (!name) throw new Refused('A department needs a name.');
      const v = ops.createDepartment(inst(a, s), name);
      return { row: [v.id, v.name] };
    },
  },
  deleteDepartment: { params: ['name', 'businessName'], run: (a, s) => ops.deleteDepartment(inst(a, s), a.name) },
  setEmployeeDepartment: { params: ['employeeName', 'departmentName'], run: (a, s) => ops.setEmployeeDepartment(inst({}, s), a.employeeName, a.departmentName) },
  deleteEmployeeDepartment: {
    params: ['employeeName'],
    run: (a, s) => {
      const i = inst({}, s);
      i.store.tx(() => i.core.relate(i.contact(a.employeeName).id, 'Department', null, i.id));
    },
  },
  setEmployeeManager: { params: ['employeeName', 'managerName'], run: (a, s) => ops.setEmployeeManager(inst({}, s), a.employeeName, a.managerName) },
  deleteEmployeeManager: {
    params: ['employeeName'],
    run: (a, s) => {
      const i = inst({}, s);
      i.store.tx(() => i.core.relate(i.contact(a.employeeName).id, 'Manager', null, i.id));
    },
  },
  // Each department with its employees (one row per employee, a
  // department with none as one row), then the employees in none.
  getOrgChartStructure: {
    params: ['businessName'],
    run: (a, s) => {
      const i = inst(a, s);
      const staff = employeesOf(i).map((e) => ({ name: e.name, ...placed(i, e) }));
      const rows: string[][] = [];
      for (const d of departments(i)) {
        const inDept = staff.filter((e) => e.department === d);
        if (inDept.length === 0) rows.push(['department', d, '', '', '']);
        for (const e of inDept) rows.push(['department', d, e.name, e.location, e.manager]);
      }
      for (const e of staff.filter((x) => !x.department)) rows.push(['unassigned', '', e.name, e.location, e.manager]);
      return { header: ['section', 'department', 'employeeName', 'location', 'managerName'], rows };
    },
  },
  // The employees by where they work: company-wide (no location), then by
  // each location's group and the location.
  getOrganizationChart: {
    params: ['businessName'],
    run: (a, s) => {
      const i = inst(a, s);
      const rows: string[][] = [];
      const staff = employeesOf(i);
      for (const e of staff.filter((x) => !placed(i, x).location)) rows.push(['company', '', '', e.name]);
      const root = i.existingBranch('Locations');
      for (const l of root ? i.core.things(root.id, 'Location') : []) {
        const here = staff.filter((e) => placed(i, e).location === l.name);
        const group = locationGroup(i, l) || l.name;
        if (here.length === 0) rows.push(['group', group, l.name, '']);
        for (const e of here) rows.push(['group', group, l.name, e.name]);
      }
      return { header: ['section', 'group', 'location', 'employee'], rows };
    },
  },
  listAddressTypes: { params: [], run: () => ({ header: ['name'], rows: typeNames('Address Types', 'Address Type').map((n) => [n]) }) },
  listPhoneTypes: { params: [], run: () => ({ header: ['name'], rows: typeNames('Phone Types', 'Phone Type').map((n) => [n]) }) },
  listContactPersonTypes: { params: [], run: () => ({ header: ['name'], rows: typeNames('Contact Person Types', 'Contact Person Type').map((n) => [n]) }) },
  getTypedAddresses: { params: ['name'], run: (a, s) => typedRows(inst({}, s), a.name, 'address', 'address_type') },
  setTypedAddress: {
    params: ['name', 'addressType', ...TYPED.address.fields],
    run: (a, s) => setTyped(inst({}, s), a.name, 'address', a.addressType, TYPED.address.fields.map((f) => a[f])),
  },
  deleteTypedAddress: { params: ['name', 'addressType'], run: (a, s) => deleteTyped(inst({}, s), a.name, 'address', a.addressType) },
  getTypedPhones: { params: ['name'], run: (a, s) => typedRows(inst({}, s), a.name, 'phone', 'phone_type') },
  setTypedPhone: { params: ['name', 'phoneType', 'phone', 'business_name'], run: (a, s) => setTyped(inst({}, s), a.name, 'phone', a.phoneType, [a.phone, a.business_name]) },
  deleteTypedPhone: { params: ['name', 'phoneType'], run: (a, s) => deleteTyped(inst({}, s), a.name, 'phone', a.phoneType) },
  getTypedContactPersons: { params: ['name'], run: (a, s) => typedRows(inst({}, s), a.name, 'person', 'contact_type') },
  setTypedContactPerson: { params: ['name', 'contactType', 'person', 'phone', 'email'], run: (a, s) => setTyped(inst({}, s), a.name, 'person', a.contactType, [a.person, a.phone, a.email]) },
  deleteTypedContactPerson: { params: ['name', 'contactType'], run: (a, s) => deleteTyped(inst({}, s), a.name, 'person', a.contactType) },
};

// --- customers registering themselves ------------------------------------------------
// A customer registers at the self-service terminal, with no one signed
// in: a contact of the Global Business, of type Customer, awaiting
// verification until staff approve or reject it.

const VERIFICATION = 'Verification Status';

function terminalContacts(): Node {
  const core = openCore();
  return core.ensure('Contacts', core.business(GLOBAL_BUSINESS).id, INSTALL_USER);
}

export const CUSTOMER_TERMINAL_CALLS: Record<string, CoreCall> = {
  registerCustomer: {
    open: true,
    params: ['name', 'email', 'phone', 'address_line1', 'address_line2', 'city', 'region', 'postal_code', 'country', 'preferred_language', 'password', 'card_label'],
    run: (a) => {
      const core = openCore();
      const name = (a.name ?? '').trim();
      if (!name || !a.email || !a.password) throw new Refused('A name, an email and a password are all needed.');
      core.store.tx(() => {
        const contacts = terminalContacts();
        if (core.store.child(contacts.id, name)) throw new Refused(`"${name}" already exists \u2014 choose a different name, or ask staff to look up the existing account.`);
        const contact = core.thing(name, contacts.id, 'Contact', INSTALL_USER);
        core.relate(contact.id, 'Contact Type', core.at(['Application', 'Contact Types', 'Customer']).id, INSTALL_USER);
        for (const [field, relation] of DETAILS) if (a[field]) core.relate(contact.id, relation, a[field], INSTALL_USER);
        if (a.card_label) core.relate(contact.id, 'Card Label', a.card_label, INSTALL_USER);
        core.relate(contact.id, 'Password Hash', hashPassword(a.password), INSTALL_USER);
        core.relate(contact.id, VERIFICATION, 'pending', INSTALL_USER);
      });
      return { row: ['pending'] };
    },
  },
  listPendingCustomers: {
    params: [],
    run: () => {
      const core = openCore();
      const pending = core.things(terminalContacts().id, 'Contact').filter((c) => core.value(c.id, VERIFICATION) === 'pending');
      return { header: ['name', 'email', 'phone', 'card_label'], rows: pending.map((c) => [c.name, core.value(c.id, 'Email') ?? '', core.value(c.id, 'Phone') ?? '', core.value(c.id, 'Card Label') ?? '']) };
    },
  },
  // Staff approve (active) or reject a customer awaiting verification.
  verifyCustomer: {
    params: ['name', 'approve'],
    run: (a, s) => {
      const core = openCore();
      const contact = core.store.child(terminalContacts().id, a.name);
      if (!contact || core.value(contact.id, VERIFICATION) !== 'pending') throw new Refused(`"${a.name}" is not awaiting verification.`);
      core.store.tx(() => core.relate(contact.id, VERIFICATION, a.approve === 'true' ? 'active' : 'rejected', inst({}, s).id));
    },
  },
};

// --- employees' weekly schedules -------------------------------------------------------
// An employee works a weekly schedule at each location they work at:
// under the employee's `Schedules`, a node per location holding a node
// per day with its `Starts` and `Ends`.

export const SCHEDULE_CALLS: Record<string, CoreCall> = {
  getEmployeeSchedule: {
    params: ['employeeName'],
    run: (a, s) => {
      const i = inst({}, s);
      const schedules = i.store.child(i.contact(a.employeeName).id, 'Schedules');
      const rows: string[][] = [];
      for (const at of schedules ? i.store.children(schedules.id) : []) {
        for (const day of i.store.children(at.id)) {
          const starts = i.core.value(day.id, 'Starts');
          if (starts) rows.push([at.name, day.name, starts, i.core.value(day.id, 'Ends') ?? '']);
        }
      }
      return { header: ['location', 'day', 'starts_at', 'ends_at'], rows };
    },
  },
  // Each line: day, starts, ends. The lines replace the schedule held at the location.
  setEmployeeSchedule: {
    params: ['employeeName', 'locationName'],
    run: (a, s, _t, lines) => {
      const i = inst({}, s);
      i.store.tx(() => {
        const employee = i.contact(a.employeeName);
        const location = i.location(a.locationName);
        const at = i.core.ensure(location.name, i.core.ensure('Schedules', employee.id, i.id).id, i.id);
        for (const day of i.store.children(at.id)) {
          i.core.relate(day.id, 'Starts', null, i.id);
          i.core.relate(day.id, 'Ends', null, i.id);
        }
        for (const [day, starts, ends] of lines) {
          if (!day || !starts) continue;
          const node = i.core.ensure(day, at.id, i.id);
          i.core.relate(node.id, 'Starts', starts, i.id);
          i.core.relate(node.id, 'Ends', ends || null, i.id);
        }
      });
    },
  },
};
