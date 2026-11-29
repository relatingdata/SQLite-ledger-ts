<!--
  A section's Uses components (the web's AddressList, PhoneList and
  ContactList), drawn from the same descriptions ($lib/typed-lists): an
  entity's typed sub-lists, each entry a type (Billing, Mobile, Help
  Desk) and what it holds. One stop of its form: while it has the focus
  it takes the keys. ↑/↓ move through the entries (out of the lists at
  either end, onExit), I adds an entry to the list the highlight is in
  (its type, chosen from those not used yet or typed as a new one, then
  its fields; Enter on the last saves it), Delete removes the entry
  highlighted, Escape stops adding (else onEscape).

  Drawn as a fixed set of Text elements whose text changes, never rows
  added or removed: an element added inside the form's mounted Panel
  would draw blank (docs/tui-design.md, "Running on Svelte 5.56").
-->
<script lang="ts">
  import { Text } from 'sveltui';
  import { keyboard } from 'sveltui';
  import { onDestroy } from 'svelte';
  import { translations } from '$lib/state.svelte';
  import { typedLists, type TypedListKind } from '$lib/typed-lists';
  import { brass, ink, inkSoft } from '../theme.ts';

  let {
    uses,
    entityName,
    focused = false,
    onExit,
    onEscape,
  }: { uses: string[]; entityName: string; focused?: boolean; onExit: (direction: -1 | 1) => void; onEscape: () => void } = $props();

  const t = (word: string) => translations.current[word] ?? word;
  // svelte-ignore state_referenced_locally
  const kinds: [string, TypedListKind][] = uses.filter((u) => typedLists[u]).map((u) => [u, typedLists[u]]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let items: Record<string, any[]> = $state({});
  let types: Record<string, string[]> = $state({});
  let error = $state('');
  async function load() {
    for (const [name, kind] of kinds) {
      try {
        [items[name], types[name]] = await Promise.all([kind.getItems(entityName), kind.listTypes()]);
      } catch {
        items[name] = [];
      }
    }
  }
  $effect(() => {
    if (entityName) void load();
  });

  // Adding an entry: to which list, its type (one not used yet, or a new
  // one typed), its fields.
  let adding: { kind: string; type: string; newType: boolean; values: Record<string, string> } | null = $state(null);
  const freeTypes = (name: string) => (types[name] ?? []).filter((x) => !(items[name] ?? []).some((i) => i[typedLists[name].typeField] === x));

  // Every line the highlight can be on, in order.
  type Line = { kind: string; what: 'entry'; type: string } | { kind: string; what: 'type' } | { kind: string; what: 'newType' } | { kind: string; what: 'field'; field: string } | { kind: string; what: 'save' };
  const lines = $derived<Line[]>(
    kinds.flatMap(([name, kind]) => [
      ...(items[name] ?? []).map((i) => ({ kind: name, what: 'entry' as const, type: String(i[kind.typeField]) })),
      ...(adding?.kind === name
        ? [
            { kind: name, what: 'type' as const },
            ...(adding.newType ? [{ kind: name, what: 'newType' as const }] : []),
            ...kind.fields.map((f) => ({ kind: name, what: 'field' as const, field: f.name })),
            { kind: name, what: 'save' as const },
          ]
        : []),
    ]),
  );
  let at = $state(0);
  const line = $derived(lines[Math.min(at, lines.length - 1)]);
  // The list the highlight is in: the first, with no entries at all.
  const currentKind = $derived(line?.kind ?? kinds[0]?.[0] ?? '');

  function startAdding(name: string) {
    const free = freeTypes(name);
    adding = { kind: name, type: free[0] ?? '', newType: free.length === 0, values: Object.fromEntries(Object.entries(typedLists[name].initialValues()).map(([k, v]) => [k, String(v ?? '')])) };
    queueMicrotask(() => (at = Math.max(0, lines.findIndex((l) => l.kind === name && l.what === 'type'))));
  }
  async function save() {
    const a = adding;
    if (!a) return;
    const kind = typedLists[a.kind];
    if (!a.type.trim() || !kind.canSave(a.values)) {
      error = t('Fill in the type and the entry first.');
      return;
    }
    error = '';
    try {
      await kind.save(entityName, a.type.trim(), a.values);
      adding = null;
      await load();
      at = Math.max(0, lines.findIndex((l) => l.kind === a.kind && l.what === 'entry' && l.type === a.type.trim()));
    } catch (e) {
      error = e instanceof Error ? e.message : t('Could not save.');
    }
  }
  async function remove(l: Line) {
    if (l.what !== 'entry') return;
    error = '';
    try {
      await typedLists[l.kind].remove(entityName, l.type);
      await load();
      at = Math.min(at, Math.max(0, lines.length - 1));
    } catch (e) {
      error = e instanceof Error ? e.message : t('Could not delete.');
    }
  }
  // A type's choices: those not used yet, then a new one.
  const typeChoices = (name: string) => [...freeTypes(name), '\u0000new'];

  const typing = (l: Line | undefined) => !!l && (l.what === 'newType' || l.what === 'field');
  const textOf = (l: Line): string => (l.what === 'newType' ? (adding?.type ?? '') : l.what === 'field' ? (adding?.values[l.field] ?? '') : '');
  const setText = (l: Line, v: string) => {
    if (!adding) return;
    if (l.what === 'newType') adding.type = v;
    else if (l.what === 'field') adding.values[l.field] = v;
  };

  const unsubscribe = keyboard.on((event) => {
    if (!focused) return false;
    const l = line;
    if (event.key === 'Escape') {
      if (adding) adding = null;
      else onEscape();
      return true;
    }
    if (event.key === 'ArrowUp') {
      if (at > 0) at--;
      else onExit(-1);
      return true;
    }
    if (event.key === 'ArrowDown') {
      if (at < lines.length - 1) at++;
      else onExit(1);
      return true;
    }
    if (typing(l)) {
      if (event.key === 'Enter') {
        at++;
        return true;
      }
      if (event.key === 'Backspace') {
        setText(l, textOf(l).slice(0, -1));
        return true;
      }
      if (event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
        setText(l, textOf(l) + event.key);
        return true;
      }
      return false;
    }
    if (event.key === 'i' || event.key === 'Insert') {
      if (!adding) startAdding(currentKind);
      return true;
    }
    if (event.key === 'Delete') {
      if (l) void remove(l);
      return true;
    }
    if (event.key === 'Enter' && l && adding) {
      if (l.what === 'type') {
        // Each Enter on the type steps to the next free type, then a new one.
        const choices = typeChoices(l.kind);
        const now = adding.newType ? '\u0000new' : adding.type;
        const next = choices[(choices.indexOf(now) + 1) % choices.length];
        adding.newType = next === '\u0000new';
        adding.type = adding.newType ? '' : next;
        return true;
      }
      if (l.what === 'save') void save();
      return true;
    }
    if (event.key === 'Enter' && lines.length === 0) {
      onExit(1);
      return true;
    }
    return false;
  });
  onDestroy(unsubscribe);

  const marker = (l: Line) => (focused && line === l ? '❯ ' : '  ');
  const bodyOf = (name: string, kind: TypedListKind) => {
    const mine = lines.filter((l) => l.kind === name);
    if (mine.length === 0) return `  ${t(kind.emptyText).replace(/click here and press Insert/i, 'press I')}`;
    return mine
      .map((l) => {
        if (l.what === 'entry') {
          const item = (items[name] ?? []).find((i) => String(i[kind.typeField]) === l.type);
          return `${marker(l)}${l.type}: ${item ? kind.lines(item).filter(Boolean).join(' · ') : ''}`;
        }
        if (l.what === 'type') return `${marker(l)}${t('Type')}: ${adding?.newType ? t('+ New type…') : adding?.type}  (${t('Enter for another')})`;
        if (l.what === 'newType') return `${marker(l)}${t('New type')}: ${adding?.type || t(kind.newTypePlaceholder)}`;
        if (l.what === 'field') {
          const f = kind.fields.find((x) => x.name === l.field)!;
          return `${marker(l)}${t(f.label ?? f.placeholder)}: ${adding?.values[l.field] || (f.label ? t(f.placeholder) : '')}`;
        }
        return `${marker(l)}${t('Save')}`;
      })
      .join('\n');
  };
</script>

{#each kinds as [name, kind] (name)}
  <Text text={t(kind.kindLabel)} color={focused && currentKind === name ? brass : inkSoft} bold />
  <Text text={bodyOf(name, kind)} color={ink} />
{/each}
<Text text={error || (focused ? t('I add · Delete remove · Escape stop adding') : '')} color={error ? 'red' : inkSoft} dim={!error} />
