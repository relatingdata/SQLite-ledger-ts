// What a section's Uses components are (AddressList, PhoneList,
// ContactList): an entity's typed sub-list — one entry per type
// (Billing, Shipping, Mobile, Help Desk, …) — each saved and removed by
// type. The web's components (frontend/src/lib/components) draw them with
// TypedList; the TUI's TypedLists draws the same lists from these same
// descriptions, so the two cannot differ in what they load or save.
import {
  getTypedAddresses,
  setTypedAddress,
  deleteTypedAddress,
  listAddressTypes,
  getTypedPhones,
  setTypedPhone,
  deleteTypedPhone,
  listPhoneTypes,
  listContactPersonTypes,
  getTypedContactPersons,
  setTypedContactPerson,
  deleteTypedContactPerson,
} from '$lib/api';

export interface TypedListField {
  name: string;
  /** What the field is called, or (with none) the placeholder that says it. */
  label?: string;
  placeholder: string;
}

export interface TypedListKind {
  kindLabel: string;
  typeField: string;
  emptyText: string;
  newTypePlaceholder: string;
  listTypes: () => Promise<string[]>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getItems: (entityName: string) => Promise<any[]>;
  save: (entityName: string, type: string, values: Record<string, unknown>) => Promise<void>;
  remove: (entityName: string, type: string) => Promise<void>;
  canSave: (values: Record<string, unknown>) => boolean;
  initialValues: () => Record<string, unknown>;
  /** The fields of a new entry, in order. */
  fields: TypedListField[];
  /** An entry as lines of text. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  lines: (item: any) => string[];
}

export const typedLists: Record<string, TypedListKind> = {
  AddressList: {
    kindLabel: 'Addresses',
    typeField: 'address_type',
    emptyText: 'No addresses yet — click here and press Insert to add one.',
    newTypePlaceholder: 'e.g. Head Office, Warehouse, Site Office',
    listTypes: listAddressTypes,
    getItems: getTypedAddresses,
    // The address box is split across address_line1/2: its first line,
    // then the rest (docs/pm-frontend-reference.md).
    save: (name, type, values) => {
      const lines = String(values.lines ?? '').split('\n');
      return setTypedAddress(name, {
        address_type: type,
        business_name: (values.businessName as string) || null,
        address_line1: lines[0] || null,
        address_line2: lines.slice(1).join('\n') || null,
        city: (values.city as string) || null,
        region: (values.region as string) || null,
        postal_code: (values.postal as string) || null,
        country: (values.country as string) || null,
      });
    },
    remove: deleteTypedAddress,
    canSave: (values) => !!String(values.lines ?? '').trim(),
    initialValues: () => ({ businessName: '', lines: '', city: '', region: '', postal: '', country: '' }),
    fields: [
      { name: 'businessName', label: 'Business / company name', placeholder: 'e.g. Acme Pty Ltd — leave blank if this is a personal address' },
      { name: 'lines', label: 'Building & Street Address', placeholder: 'e.g. Unit 4, 42 Market Street' },
      { name: 'city', placeholder: 'City' },
      { name: 'region', placeholder: 'Region / State' },
      { name: 'postal', placeholder: 'Postal code' },
      { name: 'country', placeholder: 'Country' },
    ],
    lines: (a) => [
      ...(a.business_name ? [a.business_name] : []),
      ...[a.address_line1, a.address_line2].filter(Boolean).join('\n').split('\n'),
      [a.city, a.region, a.postal_code].filter(Boolean).join(', '),
      ...(a.country ? [a.country] : []),
    ],
  },
  PhoneList: {
    kindLabel: 'Phone numbers',
    typeField: 'phone_type',
    emptyText: 'No phone numbers yet — click here and press Insert to add one.',
    newTypePlaceholder: 'e.g. Direct Line, After Hours',
    listTypes: listPhoneTypes,
    getItems: getTypedPhones,
    save: (name, type, values) => setTypedPhone(name, type, String(values.number ?? ''), (values.businessName as string) || null),
    remove: deleteTypedPhone,
    canSave: (values) => !!String(values.number ?? '').trim(),
    initialValues: () => ({ number: '', businessName: '' }),
    fields: [
      { name: 'number', placeholder: 'Number' },
      { name: 'businessName', placeholder: 'Business / company name (optional)' },
    ],
    lines: (p) => [`${p.business_name ? `${p.business_name} — ` : ''}${p.phone}`],
  },
  ContactList: {
    kindLabel: 'Contacts',
    typeField: 'contact_type',
    emptyText: 'No contacts yet — click here and press Insert to add one.',
    newTypePlaceholder: 'e.g. Store Man, Dispatch, Help Desk',
    listTypes: listContactPersonTypes,
    getItems: getTypedContactPersons,
    save: (name, type, values) =>
      setTypedContactPerson(name, type, {
        name: String(values.name ?? '').trim(),
        phone: (values.phone as string) || null,
        email: (values.email as string) || null,
      }),
    remove: deleteTypedContactPerson,
    canSave: (values) => !!String(values.name ?? '').trim(),
    initialValues: () => ({ name: '', phone: '', email: '' }),
    fields: [
      { name: 'name', label: 'Name', placeholder: 'e.g. Jordan Reyes, or Help Desk' },
      { name: 'phone', placeholder: 'Phone' },
      { name: 'email', placeholder: 'Email (optional)' },
    ],
    lines: (p) => [p.name ?? '', ...(p.phone ? [p.phone] : []), ...(p.email ? [p.email] : [])],
  },
};
