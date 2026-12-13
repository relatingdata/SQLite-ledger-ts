// The entities as Lisp, and back. This is the form the application's
// configuration is kept in git (application/application.entities); the
// format is specified in the Programmer's Manual, "Application
// Configuration as Entities", "The Lisp form":
//
//   (NAME :KIND (> PATH) (KEY . VALUE) (KEY > PATH) CHILD ...)
//
//   NAME            the entity's name, or - for an ordered child (its
//                   order key is assigned on load)
//   :KIND           its Kind relation, to /Root/Application/Kinds/KIND
//   (> PATH)        what the entity itself points at
//   (KEY . VALUE)   a relation to a value of its own
//   (KEY > PATH)    a relation to another entity, by absolute path
//   CHILD           an entity under it, written the same way
//
// An entity's things are ordered when it, or its kind, has the relation
// (Ordered > /Root/Active). Names, keys, values and path segments are bare
// symbols (a letter or _, then [A-Za-z0-9_.+$@-]) or JSON strings with
// everything outside printable ASCII escaped, so LFE's own reader reads
// the file. A value may be code, an LFE lambda, (KEY . (lambda ...)), or
// a posting rule, (KEY . (posting ...)), kept as its text. A ; starts a comment to the end of the line.
// Only the current state is written: no history, nothing hidden.

import { generateKeyBetween } from 'fractional-indexing';
import type { Store, Node } from './store.js';

// --- writing ---------------------------------------------------------------

// Bare when LFE reads it back as the same symbol: a letter or _ first.
const BARE = /^[A-Za-z_][A-Za-z0-9_.+$@-]*$/;
/** The widest line an entity's relations are kept on before each goes on its own. */
const WIDTH = 100;

const quote = (s: string) => JSON.stringify(s).replace(/[\u007f-￿]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

/** A name or value as the reader takes it back; one that runs over lines
 * (code kept in a string) has its later lines indented to `column`, the
 * column just after its opening quote. */
function token(s: string, column = 0): string {
  if (BARE.test(s)) return s;
  if (!s.includes('\n')) return quote(s);
  return s
    .split('\n')
    .map((l, n) => {
      const q = quote(l);
      return (n === 0 ? '"' : (l ? ' '.repeat(column) : '')) + q.slice(1, -1);
    })
    .join('\n') + '"';
}

/** The store's entities as Lisp; with `from`, only that entity and what is under it. */
export function dumpEntitiesText(store: Store, from?: Node): string {
  const kids = (id: number) => store.children(id);
  const childNamed = (id: number, name: string) => store.child(id, name);
  const target = (n: Node) => (n.relation === null ? undefined : store.get(n.relation));
  const root = store.child(null, 'Root');
  if (!root) return '';
  const active = store.child(root.id, 'Active');
  const kinds = (() => {
    const app = store.child(root.id, 'Application');
    return app && store.child(app.id, 'Kinds');
  })();
  const isActive = (n: Node | undefined) => !!n && !!active && n.id === active.id;
  const rel = (id: number, name: string) => {
    const c = childNamed(id, name);
    return c ? target(c) : undefined;
  };
  const hidden = (id: number) => isActive(rel(id, 'Hidden'));
  const kindOf = (id: number) => rel(id, 'Kind');
  const thing = (id: number) => !!childNamed(id, 'Kind');
  const ordered = (id: number) => isActive(rel(id, 'Ordered')) || (!!kindOf(id) && isActive(rel(kindOf(id)!.id, 'Ordered')));
  const path = (n: Node): string => (n.parent === null ? '' : path(store.get(n.parent))) + '/' + token(n.name);
  const byName = (a: Node, b: Node) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

  const inline = (c: Node): boolean => {
    if (thing(c.id) || hidden(c.id) || c.relation === null) return false;
    const cs = kids(c.id);
    if (cs.length === 0) return true;
    return cs.length === 1 && cs[0].id === c.relation && kids(cs[0].id).length === 0 && cs[0].relation === null;
  };

  const write = (n: Node, depth: number, inOrdered: boolean): string[] => {
    if (hidden(n.id)) return [];
    const pad = '  '.repeat(depth);
    const children = [...kids(n.id)].sort(byName);
    const inl = children.filter(inline);
    const rest = children.filter((c) => !inl.includes(c));
    let head = '(' + (inOrdered && thing(n.id) ? '-' : token(n.name));
    const kindRel = inl.find((c) => c.name === 'Kind' && kinds && target(c)!.parent === kinds.id);
    if (kindRel) head += ' :' + token(target(kindRel)!.name);
    const rels: string[] = [];
    if (n.relation !== null) rels.push('(> ' + path(store.get(n.relation)) + ')');
    for (const c of inl) {
      if (c === kindRel) continue;
      const t = target(c)!;
      if (t.parent === c.id && isCode(t.name)) {
        // Code is written as it was read, its later lines under its first.
        const open = '(' + token(c.name) + ' . ';
        const indent = ' '.repeat(pad.length + 2 + open.length);
        rels.push(open + t.name.split('\n').join('\n' + indent) + ')');
      } else if (t.parent === c.id) {
        const open = '(' + token(c.name) + ' . ';
        rels.push(open + token(t.name, pad.length + 2 + open.length + 1) + ')');
      } else rels.push('(' + token(c.name) + ' > ' + path(t) + ')');
    }
    const inner = ordered(n.id);
    const under = rest.flatMap((c) => write(c, depth + 1, inner));
    const oneLine = pad + [head, ...rels].join(' ');
    const lines =
      (oneLine.length + 1 <= WIDTH && !oneLine.includes('\n')) || rels.length === 0 ? [oneLine] : [pad + head, ...rels.map((r) => pad + '  ' + r)];
    lines.push(...under);
    lines[lines.length - 1] += ')';
    return lines;
  };
  const start = from ?? root;
  const parentOrdered = start.parent !== null && ordered(start.parent);
  return write(start, 0, parentOrdered).join('\n') + '\n';
}

// --- reading ---------------------------------------------------------------

type Atom = { sym: string } | { str: string } | { kind: string } | { path: string[] } | { code: string };

/** A value that is code: an LFE lambda, kept as its text. */
const isCode = (value: string) => value.startsWith('(lambda') || value.startsWith('(posting');

/** The end of the LFE form starting at `from` (an open paren): strings,
 * comments, character literals (#\x) and |quoted symbols| are skipped. */
function formEnd(text: string, from: number): number {
  let depth = 0;
  let i = from;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"' || ch === '|') {
      i += 1;
      while (i < text.length && text[i] !== ch) i += text[i] === '\\' ? 2 : 1;
    } else if (ch === ';') while (i < text.length && text[i] !== '\n') i += 1;
    else if (ch === '#' && text[i + 1] === '\\') i += 2;
    else if (ch === '(' || ch === '[') depth += 1;
    else if (ch === ')' || ch === ']') {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
    i += 1;
  }
  throw new Error('application entities: a lambda is not closed');
}
type Form = Atom | Form[];

/** The text's forms: lists, symbols, strings, :kinds and /paths. */
function read(text: string): Form[] {
  let i = 0;
  let line = 1;
  const fail = (why: string): never => {
    throw new Error(`application entities, line ${line}: ${why}`);
  };
  // A string may run over lines: each later line is indented to the
  // column just after its opening quote, which is not part of it.
  const quoted = (): string => {
    let j = i + 1;
    while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
    if (j >= text.length) fail('a string is not closed');
    const column = i + 1 - (text.lastIndexOf('\n', i - 1) + 1);
    const lines = text.slice(i, j + 1).split('\n');
    line += lines.length - 1;
    const body = lines.map((l, n) => (n === 0 ? l : l.slice(Math.min(column, l.length - l.trimStart().length)))).join('\\n');
    const s = JSON.parse(body) as string;
    i = j + 1;
    return s;
  };
  const bare = (): string => {
    let j = i;
    while (j < text.length && !' \t\r\n()";/:'.includes(text[j])) j += 1;
    const s = text.slice(i, j);
    i = j;
    return s;
  };
  const word = (): string => (text[i] === '"' ? quoted() : bare());
  const top: Form[] = [];
  const stack: Form[][] = [top];
  while (i < text.length) {
    const ch = text[i];
    if (ch === '\n') (line += 1), (i += 1);
    else if (ch === ' ' || ch === '\t' || ch === '\r') i += 1;
    else if (ch === ';') while (i < text.length && text[i] !== '\n') i += 1;
    else if (ch === '(') {
      const list: Form[] = [];
      stack.at(-1)!.push(list);
      stack.push(list);
      i += 1;
    } else if (ch === ')') {
      if (stack.length === 1) fail('a ) closes nothing');
      stack.pop();
      i += 1;
    } else if (ch === ':') {
      i += 1;
      stack.at(-1)!.push({ kind: word() });
    } else if (ch === '/') {
      const segments: string[] = [];
      while (text[i] === '/') (i += 1), segments.push(word());
      stack.at(-1)!.push({ path: segments });
    } else if (ch === '"') stack.at(-1)!.push({ str: quoted() });
    else {
      const s = bare();
      if (!s) fail(`unexpected ${JSON.stringify(ch)}`);
      stack.at(-1)!.push({ sym: s });
      let j = i;
      while (text[j] === ' ' || text[j] === '\n') j += 1;
      if (s === '.' && (text.startsWith('(lambda', j) || text.startsWith('(posting', j))) {
        // (KEY . (lambda ...)): the code as written, its later lines
        // without the indentation of its first.
        const end = formEnd(text, j);
        const column = j - (text.lastIndexOf('\n', j - 1) + 1);
        const code = text
          .slice(j, end)
          .split('\n')
          .map((l, n) => (n === 0 ? l : l.slice(Math.min(column, l.length - l.trimStart().length))))
          .join('\n');
        line += text.slice(i, end).split('\n').length - 1;
        stack.at(-1)!.push({ code });
        i = end;
      }
    }
  }
  if (stack.length > 1) fail('a ( is not closed');
  return top;
}

const isSym = (f: Form | undefined, s: string) => !!f && !Array.isArray(f) && 'sym' in f && f.sym === s;
function text(f: Form | undefined): string {
  if (f && !Array.isArray(f) && 'sym' in f) return f.sym;
  if (f && !Array.isArray(f) && 'str' in f) return f.str;
  if (f && !Array.isArray(f) && 'code' in f) return f.code;
  throw new Error(`application entities: expected a name, got ${JSON.stringify(f)}`);
}
function pathOf(f: Form | undefined): string[] {
  if (f && !Array.isArray(f) && 'path' in f) return f.path;
  throw new Error(`application entities: expected a /path, got ${JSON.stringify(f)}`);
}

/** Writes the entities described by `text` into an empty store. */
export function loadEntitiesText(store: Store, source: string, by = 0): number {
  if (store.child(null, 'Root')) throw new Error('The store is not empty.');
  const forms = read(source);
  if (forms.length !== 1 || !Array.isArray(forms[0])) throw new Error('application entities: the text is one form, (Root ...).');
  const links: [number, string[]][] = [];
  let made = 0;
  const entity = (form: Form[], parent: { id: number; lastKey: string | null } | null) => {
    let name = text(form[0]);
    if (isSym(form[0], '-') && parent) name = parent.lastKey = generateKeyBetween(parent.lastKey, null);
    const node = store.create(name, parent ? parent.id : null, by);
    made += 1;
    const here = { id: node.id, lastKey: null as string | null };
    for (const part of form.slice(1)) {
      if (!Array.isArray(part)) {
        if (!('kind' in part)) throw new Error(`application entities: ${name} has a stray ${JSON.stringify(part)}.`);
        links.push([store.create('Kind', node.id, by).id, ['Root', 'Application', 'Kinds', part.kind]]);
        made += 1;
      } else if (isSym(part[0], '>')) {
        links.push([node.id, pathOf(part[1])]);
      } else if (isSym(part[1], '.')) {
        const relation = store.create(text(part[0]), node.id, by);
        const value = store.create(text(part[2]), relation.id, by);
        store.point(relation.id, value.id, by);
        made += 2;
      } else if (isSym(part[1], '>')) {
        links.push([store.create(text(part[0]), node.id, by).id, pathOf(part[2])]);
        made += 1;
      } else {
        entity(part, here);
      }
    }
  };
  store.tx(() => {
    entity(forms[0] as Form[], null);
    for (const [id, path] of links) {
      let at = store.child(null, path[0]);
      for (const n of path.slice(1)) at = at && store.child(at.id, n);
      if (!at) throw new Error(`No entity at /${path.join('/')}.`);
      store.point(id, at.id, by);
    }
  });
  return made;
}
