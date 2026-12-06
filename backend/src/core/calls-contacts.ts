// The core's frontend API: contacts — customers, providers, employees and
// manufacturers — with their details, typed addresses, phones and contact
// people. The replies are in the shape the frontend's API module reads
// (frontend/src/lib/api.ts). Docs: docs/pm-core-middleware.md, "The
// frontend API".

import { NotFound, Refused, type Instance } from './core.js';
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

function contactOf(i: Instance, name: string): Node {
  const contact = i.existing('Contacts', name);
  if (!contact) throw new NotFound(`No contact named "${name}".`);
  return contact;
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

export const CONTACT_CALLS: Record<string, CoreCall> = {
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
