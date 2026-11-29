<!--
  The TUI's form for the list template (generator/src/app-svelte.lfe's
  `list-screen`), given the screen's description (app-sveltui.lfe): the
  same lists of records, tables, small forms, grids and forms, from the
  same runtime (frontend/src/lib/screen-runtime.ts: records, commands,
  formActions, formRecords, grids, gridToggles, rowActions, rowLoads,
  tables, cards, lineActions, sources, filters).

  A screen is a column of stops, in the description's order:
  - Modes: a list choosing the mode; a section with Mode is shown in it.
  - A list of records (Records, the screen's own or a section's): its
    rows; Enter selects one (a list Of it then lists that row's
    records), I opens its insert form (its fields, saved by its Insert
    on the last field's Enter; Escape closes it), Delete runs its Delete
    (Confirm: Delete again). Search: a typed stop filtering it.
  - An Each table: each record's fields, then its Save.
  - A Button section: its button, opening its fields and its Submit.
  - A form always open (a Card with an Action): its fields and Submit.
  - Pickers: their fields.
  - A Grid: its fields (its parameters), then its rows; Enter on a row
    opens its checks and actions, Enter on one ticks it or runs it.
    I opens the form whose Form Of names it, Delete runs its Delete on
    the row selected.
  - Edit Of: a form of the row selected in that grid, loaded by its
    Load, saved by its Action.
  - Lines: each line's fields, then Add and the Submit.
  Tables and Cards are text. Enter moves to the next stop (on a list or
  a button, chooses or presses it), Up to the previous, Escape goes
  back (out of an insert form first).
-->
<script lang="ts">
  import { Box, Text } from 'sveltui';
  import { keyboard } from 'sveltui';
  import { onDestroy } from 'svelte';
  import { auth, hasRole, translations } from '$lib/state.svelte';
  import {
    cards,
    commands,
    filters,
    formActions,
    formRecords,
    gridToggles,
    grids,
    lineActions,
    records,
    rowActions,
    rowLoads,
    sources,
    tables,
    type Card,
    type Choice,
    type FormRecord,
    type Grid,
    type GridRow,
    type Row,
    type Table,
    type Values,
  } from '$lib/screen-runtime';
  import Panel from '../components/Panel.svelte';
  import TextInput from '../components/TextInput.svelte';
  import TypedLists from '../components/TypedLists.svelte';
  import { brass, ink, inkSoft } from '../theme.ts';

  type Desc = Record<string, string> & { things?: Desc[] };
  let { spec, businessName, ledgerName, onBack }: { spec: Desc; businessName: string; ledgerName: string; onBack: () => void } = $props();

  const t = (word: string) => translations.current[word] ?? word;
  const context = () => ({ business: businessName, ledger: ledgerName, party: '' });
  const message = (e: unknown) => (e instanceof Error ? e.message : t('Could not complete.'));
  const words = (x: string | undefined) => (x ?? '').split(' ').filter(Boolean);
  const spaced = (x: string) => x.replace(/_/g, ' ');
  // svelte-ignore state_referenced_locally
  const top = spec;
  const things = top.things ?? [];
  const sections = things.filter((d) => d.kind === 'Section');
  const fieldsOf = (d: Desc) => (d.things ?? []).filter((x) => x.kind === 'Field');
  const entriesOf = (d: Desc) => (d.things ?? []).filter((x) => x.kind === 'Entry');
  // The screen itself is a list when it has Records ('main').
  const nameOf = (d: Desc) => (d === top ? 'main' : d.name);
  const lists = [...(top.records ? [top] : []), ...sections.filter((s) => s.records)];
  const listNamed = (n: string) => lists.find((l) => nameOf(l) === n);
  const modes = words(top.modes).map((m) => m.split('='));
  const formSections = sections.filter((s) => s.button || s.pickers || s.grid || s.formOf || s.editOf || (s.action && s.card && !s.button && !s.lines && !s.each && !s.records && !s.formOf));

  // --- state ---------------------------------------------------------------------
  let mode = $state(modes[0]?.[0] ?? '');
  let rows: Record<string, Row[]> = $state({});
  let selected: Record<string, string> = $state({});
  let inserting: Record<string, boolean> = $state({});
  let open: Record<string, boolean> = $state({});
  let notes: Record<string, string> = $state({});
  let shownTables: Record<string, Table> = $state({});
  let cardSets: Record<string, Card[]> = $state({});
  let eachRecords: Record<string, FormRecord[]> = $state({});
  let gridData: Record<string, Grid> = $state({});
  let choices: Record<string, Choice[]> = $state({});
  let error = $state('');
  let done = $state('');
  let search = $state('');
  let confirming = $state('');
  // A grid row's action that asks for something (a new password) first.
  let asking: { grid: string; action: string; input: string; placeholder: string } | null = $state(null);
  let answer = $state('');
  const blankOf = (d: Desc): Values => Object.fromEntries(fieldsOf(d).map((f) => [f.name, f.default && f.default !== 'first' ? f.default : '']));
  let values: Record<string, Values> = $state(Object.fromEntries([...lists, ...formSections].map((d) => [nameOf(d), blankOf(d)])));
  let lines: Record<string, Values[]> = $state(Object.fromEntries(sections.filter((s) => s.lines).map((s) => [s.name, [blankOf(s)]])));

  const keyOf = (l: Desc) => l.key ?? 'name';
  const rowOf = (n: string) => {
    const l = listNamed(n);
    return l ? (rows[n] ?? []).find((r) => String(r[keyOf(l)]) === selected[n]) : undefined;
  };
  const found = (l: Desc) => {
    const wanted = search.trim().toLowerCase();
    const all = rows[nameOf(l)] ?? [];
    const on = l.searchOn ?? keyOf(l);
    const hits = l.search && wanted ? all.filter((r) => (r[on] ?? '').toLowerCase().includes(wanted)) : all;
    return l.limit ? hits.slice(0, Number(l.limit)) : hits;
  };
  const pickerValues = (): Values => Object.assign({}, ...sections.filter((s) => s.pickers).map((s) => values[s.name]), { search });

  // --- loading -------------------------------------------------------------------
  async function loadList(l: Desc) {
    const n = nameOf(l);
    if (l.of) {
      const parent = rowOf(l.of);
      rows[n] = parent ? await records[l.records](context(), parent) : [];
    } else rows[n] = await records[l.records](context());
  }
  async function loadEach(e: Desc) {
    if (e.of) {
      const parent = rowOf(e.of);
      eachRecords[e.name] = parent ? await formRecords[e.each](context(), parent, pickerValues()) : [];
    } else eachRecords[e.name] = await formRecords[e.each](context(), undefined, pickerValues());
  }
  async function loadGrid(g: Desc) {
    gridData[g.name] = await grids[g.grid](context(), { ...values[g.name] });
  }
  async function loadEdit(f: Desc) {
    const key = selected[f.editOf];
    if (key) values[f.name] = { ...(await rowLoads[f.load](context(), key)) };
  }
  let latest = 0;
  async function load() {
    const request = ++latest;
    error = error && request > 1 ? error : '';
    try {
      for (const l of lists) await loadList(l);
      for (const s of sections) {
        if (s.table) shownTables[s.table] = await tables[s.table](context());
        if (s.cards) cardSets[s.cards] = await cards[s.cards](context());
      }
      const chosen = [...lists, ...formSections].flatMap((d) => fieldsOf(d)).filter((f) => f.choices);
      for (const f of chosen) choices[f.name] = await sources[f.choices](businessName, ledgerName).catch(() => []);
      for (const d of [...lists, ...formSections])
        for (const f of fieldsOf(d).filter((f) => f.default === 'first' && f.choices && !values[nameOf(d)][f.name])) values[nameOf(d)][f.name] = offered(d, f)[0]?.value ?? '';
      for (const e of sections.filter((s) => s.each)) await loadEach(e);
      for (const g of sections.filter((s) => s.grid)) await loadGrid(g);
    } catch (e) {
      if (request === latest) error = message(e);
    } finally {
      loaded = true;
    }
  }
  // Whether the screen has loaded once: it opens on its first list then.
  let loaded = $state(false);
  void load();
  // An Each table not Of a list follows the pickers and the search; a
  // grid its own fields.
  let pickersSeen = '';
  $effect(() => {
    const now = JSON.stringify(pickerValues());
    if (now === pickersSeen) return;
    pickersSeen = now;
    for (const e of sections.filter((s) => s.each && !s.of)) void loadEach(e).catch((err) => (error = message(err)));
  });
  for (const g of sections.filter((s) => s.grid && fieldsOf(s).length > 0)) {
    let seen = '';
    $effect(() => {
      const now = JSON.stringify(values[g.name]);
      if (now === seen) return;
      seen = now;
      void loadGrid(g).catch((err) => (error = message(err)));
    });
  }

  // --- what is shown ---------------------------------------------------------------
  const inMode = (d: Desc) => !d.mode || d.mode === mode;
  const allowed = () => !top.needsRole || hasRole(auth.current, top.needsRole);
  const buttonOffered = (b: Desc) => {
    if (b.whenChoices) return (choices[b.whenChoices] ?? []).length > 0;
    if (b.whenSelected) {
      const r = rowOf(b.whenSelected);
      return !!r && (!b.selectedHas || !!r[b.selectedHas]);
    }
    return true;
  };
  const offered = (d: Desc, f: Desc): Choice[] => {
    if (f.options) return words(f.options).map((o) => o.split('=')).map(([v, l]) => ({ value: v, label: spaced(l ?? v) }));
    const all = choices[f.name] ?? [];
    return f.filter ? filters[f.filter](all, { ...values[nameOf(d)] }) : all;
  };
  const isTyped = (f: Desc) => !['select', 'multiselect'].includes(f.control ?? 'text');

  // --- stops -----------------------------------------------------------------------
  type Stop =
    | { kind: 'mode' }
    | { kind: 'search'; d: Desc }
    | { kind: 'list'; d: Desc }
    | { kind: 'field'; d: Desc; f: Desc }
    | { kind: 'submit'; d: Desc }
    | { kind: 'button'; d: Desc }
    | { kind: 'record'; d: Desc; r: FormRecord; f: Desc }
    | { kind: 'save'; d: Desc; r: FormRecord }
    | { kind: 'grid'; d: Desc }
    | { kind: 'gridRow'; d: Desc }
    | { kind: 'answer'; d: Desc }
    | { kind: 'uses'; d: Desc }
    | { kind: 'line'; d: Desc; i: number; f: Desc }
    | { kind: 'addLine'; d: Desc };
  const fieldStops = (d: Desc): Stop[] => fieldsOf(d).map((f) => ({ kind: 'field' as const, d, f }));
  const stops = $derived.by<Stop[]>(() => {
    if (!allowed()) return [];
    const out: Stop[] = modes.length > 0 ? [{ kind: 'mode' }] : [];
    for (const d of [...(top.records ? [top] : []), ...sections]) {
      if (!inMode(d)) continue;
      const n = nameOf(d);
      if (d.records) {
        if (d.search) out.push({ kind: 'search', d });
        out.push({ kind: 'list', d });
        if (inserting[n]) out.push(...fieldStops(d));
      } else if (d.search) out.push({ kind: 'search', d });
      else if (d.each) {
        for (const r of eachRecords[d.name] ?? []) {
          out.push(...fieldsOf(d).map((f) => ({ kind: 'record' as const, d, r, f })));
          out.push({ kind: 'save', d, r });
        }
      } else if (d.button) {
        if (open[d.name]) out.push(...fieldStops(d), { kind: 'submit', d });
        else if (buttonOffered(d)) out.push({ kind: 'button', d });
      } else if (d.pickers) out.push(...fieldStops(d));
      else if (d.grid) {
        out.push(...fieldStops(d));
        if ((gridData[d.name]?.rows ?? []).length > 0) out.push({ kind: 'grid', d });
        if (selected[d.name] && gridRowOf(d)) out.push({ kind: 'gridRow', d });
        if (asking?.grid === d.name) out.push({ kind: 'answer', d });
      } else if (d.formOf) {
        if (inserting[d.formOf]) out.push(...fieldStops(d), { kind: 'submit', d });
      } else if (d.editOf) {
        if (selected[d.editOf] && fieldsOf(d).length > 0) out.push(...fieldStops(d), { kind: 'submit', d });
        if (selected[d.editOf] && d.uses && usesEntity(d)) out.push({ kind: 'uses', d });
      } else if (d.lines) {
        (lines[d.name] ?? []).forEach((_, i) => out.push(...fieldsOf(d).map((f) => ({ kind: 'line' as const, d, i, f }))));
        out.push({ kind: 'addLine', d }, { kind: 'submit', d });
      } else if (formSections.includes(d)) out.push(...fieldStops(d), { kind: 'submit', d });
    }
    return out;
  });
  // The entity an Edit Of's Uses components are about: its Entity Field's value.
  const usesEntity = (d: Desc) => String(values[d.name]?.[d.entityField ?? 'name'] ?? '');
  const stopId = (s: Stop): string => {
    const base = `${s.kind}:${'d' in s ? nameOf(s.d) : ''}:${'f' in s ? s.f.name : ''}`;
    return s.kind === 'record' || s.kind === 'save' ? `${base}:${s.r.key}` : s.kind === 'line' ? `${base}:${s.i}` : base;
  };
  let focusedId = $state('');
  const at = $derived(Math.max(0, stops.findIndex((s) => stopId(s) === focusedId)));
  const stop = $derived(stops[at]);
  const isStop = (s: Stop) => !!stop && stopId(stop) === stopId(s);
  let highlighted = $state(0);
  $effect(() => {
    if (loaded && !focusedId && stops.length > 0) moveTo(Math.max(0, stops.findIndex((s) => s.kind === 'list' || s.kind === 'grid')));
  });

  // A grid's selected row; a list's or a grid row's rows as choices.
  const gridRowOf = (g: Desc) => (gridData[g.name]?.rows ?? []).find((r) => r.key === selected[g.name]);
  type Item = { value: string; label: string };
  const rowLabel = (l: Desc, r: Row) => entriesOf(l).map((e) => r[e.name] ?? '').filter(Boolean).join('  ') || (r[keyOf(l)] ?? '');
  function itemsOf(s: Stop): Item[] {
    if (s.kind === 'mode') return modes.map(([v, l]) => ({ value: v, label: t(spaced(l ?? v)) }));
    if (s.kind === 'list') return found(s.d).map((r) => ({ value: String(r[keyOf(s.d)]), label: t(rowLabel(s.d, r)) }));
    if (s.kind === 'grid') {
      const g = gridData[s.d.name];
      return (g?.rows ?? []).map((r) => ({ value: r.key, label: (g?.columns ?? []).map((c) => r.cells[c.name] ?? '').join('  ') }));
    }
    if (s.kind === 'gridRow') {
      const g = gridData[s.d.name];
      const r = gridRowOf(s.d);
      if (!g || !r) return [];
      return [
        ...g.checks.map((c) => ({ value: `check:${c.name}`, label: `[${r.checked[c.name] ? 'x' : ' '}] ${c.label}` })),
        ...r.actions.map((a) => ({ value: `action:${a.name}`, label: a.label })),
      ];
    }
    if (s.kind === 'field' && !isTyped(s.f)) {
      const list = offered(s.d, s.f);
      if (s.f.control === 'multiselect') {
        const on = String(values[nameOf(s.d)][s.f.name] ?? '').split(',').filter(Boolean);
        return list.map((c) => ({ value: c.value, label: `[${on.includes(c.value) ? 'x' : ' '}] ${t(c.label)}` }));
      }
      return list.map((c) => ({ value: c.value, label: t(c.label) }));
    }
    if (s.kind === 'record' && !isTyped(s.f)) return (s.r.options[s.f.name] ?? []).map((o) => ({ value: o, label: t(o) }));
    return [];
  }
  const valueOf = (s: Stop): string | undefined => {
    if (s.kind === 'mode') return mode;
    if (s.kind === 'list' || s.kind === 'grid') return selected[nameOf(s.d)];
    if (s.kind === 'field') return values[nameOf(s.d)][s.f.name];
    if (s.kind === 'record') return s.r.values[s.f.name];
    if (s.kind === 'line') return lines[s.d.name][s.i]?.[s.f.name];
    return undefined;
  };
  async function answered(g: Desc) {
    const row = gridRowOf(g);
    const ask = asking;
    if (!row || !ask) return;
    await attempt(async () => {
      const said = await rowActions[ask.action](context(), { ...values[g.name] }, row.key, answer);
      if (said) done = t(said);
      asking = null;
      answer = '';
      await loadGrid(g);
    });
  }
  const typedStop = (s: Stop) => s.kind === 'answer' || s.kind === 'search' || s.kind === 'line' || ((s.kind === 'field' || s.kind === 'record') && isTyped(s.f));
  function moveTo(next: number) {
    const s = stops[Math.max(0, Math.min(next, stops.length - 1))];
    if (!s) return;
    focusedId = stopId(s);
    confirming = '';
    highlighted = Math.max(0, itemsOf(s).findIndex((c) => c.value === valueOf(s)));
  }

  // --- what a stop does --------------------------------------------------------------
  function selectRow(l: Desc, key: string) {
    const n = nameOf(l);
    selected[n] = key;
    for (const c of lists.filter((x) => x.of === n)) {
      selected[nameOf(c)] = '';
      inserting[nameOf(c)] = false;
      void loadList(c);
    }
    for (const e of sections.filter((x) => x.each && x.of === n)) void loadEach(e);
  }
  async function attempt(work: () => Promise<void>) {
    error = '';
    done = '';
    try {
      await work();
    } catch (e) {
      error = message(e);
    }
  }
  const asStrings = (v: Values) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, String(x ?? '')]));
  async function submit(d: Desc) {
    const n = nameOf(d);
    await attempt(async () => {
      if (d.records) {
        await formActions[d.insert](context(), { ...asStrings(values[n]), ...(d.of ? { parent: selected[d.of] ?? '' } : {}) });
        inserting[n] = false;
        values[n] = blankOf(d);
      } else if (d.button || (!d.formOf && !d.editOf && !d.lines)) {
        const result = await formActions[d.action](context(), { ...asStrings(values[n]), ...(d.whenSelected ? { selected: selected[d.whenSelected] ?? '' } : {}) });
        open[n] = false;
        values[n] = blankOf(d);
        if (result?.message) notes[n] = t(result.message);
        if (d.selects && result?.select) {
          const l = listNamed(d.selects);
          await load();
          if (l) selectRow(l, result.select);
          return;
        }
      } else if (d.formOf) {
        await formActions[d.action](context(), asStrings(values[n]));
        inserting[d.formOf] = false;
        values[n] = blankOf(d);
      } else if (d.editOf) {
        const next = await formActions[d.action](context(), { ...asStrings(values[n]), key: selected[d.editOf] ?? '' });
        if (next?.message) done = t(next.message);
      } else if (d.lines) {
        await lineActions[d.action](context(), lines[n]);
        lines[n] = [blankOf(d)];
      }
      await load();
      for (const f of sections.filter((x) => x.editOf)) await loadEdit(f);
    });
  }
  async function remove(l: Desc) {
    const n = nameOf(l);
    const row = rowOf(n);
    if (!row || !l.delete) return;
    await attempt(async () => {
      await commands[l.delete](context(), row);
      selected[n] = '';
      await load();
    });
  }
  async function saveRecord(e: Desc, r: FormRecord) {
    await attempt(async () => {
      await formActions[e.action](context(), { ...r.values, key: r.key, ...(e.of ? { parent: selected[e.of] ?? '' } : {}) });
      await load();
    });
  }
  async function gridChoose(g: Desc, item: Item) {
    const row = gridRowOf(g);
    if (!row) return;
    await attempt(async () => {
      if (item.value.startsWith('check:')) {
        const check = item.value.slice(6);
        await gridToggles[g.toggle](context(), { ...values[g.name] }, row.key, check, !row.checked[check]);
      } else {
        const action = row.actions.find((a) => a.name === item.value.slice(7));
        if (action?.input) {
          asking = { grid: g.name, action: action.name, input: action.input, placeholder: action.placeholder ?? '' };
          answer = '';
          queueMicrotask(() => moveTo(at + 1));
          return;
        }
        const said = await rowActions[item.value.slice(7)](context(), { ...values[g.name] }, row.key);
        if (said) done = t(said);
      }
      await loadGrid(g);
    });
  }
  // A grid's selection opens its Edit Of form, loaded.
  for (const f of sections.filter((x) => x.editOf)) {
    let seen = '';
    $effect(() => {
      const key = selected[f.editOf] ?? '';
      if (key === seen) return;
      seen = key;
      if (key) void loadEdit(f).catch((e) => (error = message(e)));
    });
  }

  function choose(s: Stop, item: Item | undefined) {
    if (s.kind === 'mode') {
      if (item) mode = item.value;
      return;
    }
    if (s.kind === 'list') {
      if (item) selectRow(s.d, item.value);
      return;
    }
    if (s.kind === 'grid') {
      if (item) selected[s.d.name] = item.value;
      moveTo(at + 1);
      return;
    }
    if (s.kind === 'gridRow') {
      if (item) void gridChoose(s.d, item);
      return;
    }
    if (s.kind === 'field') {
      const form = values[nameOf(s.d)];
      if (s.f.control === 'multiselect' && item) {
        const on = String(form[s.f.name] ?? '').split(',').filter(Boolean);
        form[s.f.name] = (on.includes(item.value) ? on.filter((x) => x !== item.value) : [...on, item.value]).join(',');
        return;
      }
      if (item) form[s.f.name] = item.value;
      return fieldDone(s);
    }
    if (s.kind === 'record') {
      if (item) s.r.values[s.f.name] = item.value;
      moveTo(at + 1);
      return;
    }
    if (s.kind === 'submit') void submit(s.d);
    else if (s.kind === 'button') {
      open[s.d.name] = true;
      notes[s.d.name] = '';
      queueMicrotask(() => moveTo(at));
    } else if (s.kind === 'save') void saveRecord(s.d, s.r);
    else if (s.kind === 'addLine') lines[s.d.name] = [...lines[s.d.name], blankOf(s.d)];
  }
  // A list's insert form submits on its last field's Enter.
  function fieldDone(s: Stop) {
    if (s.kind === 'field' && s.d.records && fieldsOf(s.d).at(-1) === s.f) void submit(s.d);
    else moveTo(at + 1);
  }

  const unsubscribe = keyboard.on((event) => {
    const s = stop;
    // The typed lists take the keys while they have the focus.
    if (s?.kind === 'uses') return false;
    if (event.key === 'Escape') {
      const insertingIn = Object.keys(inserting).find((k) => inserting[k]);
      const openIn = Object.keys(open).find((k) => open[k]);
      if (asking) asking = null;
      else if (insertingIn) inserting[insertingIn] = false;
      else if (openIn) open[openIn] = false;
      else onBack();
      return true;
    }
    if (!s) return false;
    if (typedStop(s)) {
      if (event.key === 'ArrowUp') moveTo(at - 1);
      else if (event.key === 'ArrowDown') moveTo(at + 1);
      else return false;
      return true;
    }
    const items = itemsOf(s);
    if (event.key === 'ArrowUp') {
      if (items.length > 0 && highlighted > 0) highlighted--;
      else moveTo(at - 1);
      return true;
    }
    if (event.key === 'ArrowDown') {
      if (items.length > 0 && highlighted < items.length - 1) highlighted++;
      else moveTo(at + 1);
      return true;
    }
    if (event.key === 'Enter') {
      const item = items[highlighted];
      queueMicrotask(() => choose(s, item));
      return true;
    }
    if (event.key === 'i' || event.key === 'Insert') {
      const target = s.kind === 'list' ? nameOf(s.d) : s.kind === 'grid' && s.d.insert ? s.d.name : '';
      if (!target) return false;
      if (s.kind === 'list') selectRow(s.d, items[highlighted]?.value ?? '');
      inserting[target] = true;
      queueMicrotask(() => {
        const first = stops.findIndex((x) => x.kind === 'field' && (nameOf(x.d) === target || x.d.formOf === target));
        if (first >= 0) moveTo(first);
      });
      return true;
    }
    if (event.key === 'Delete') {
      if (s.kind === 'list' && s.d.delete) {
        const key = items[highlighted]?.value ?? '';
        selectRow(s.d, key);
        if (s.d.confirm && confirming !== key) {
          confirming = key;
          return true;
        }
        confirming = '';
        void remove(s.d);
        return true;
      }
      if (s.kind === 'grid' && s.d.delete) {
        const row = (gridData[s.d.name]?.rows ?? [])[highlighted];
        if (row?.deletable) void attempt(async () => {
          const said = await rowActions[s.d.delete](context(), { ...values[s.d.name] }, row.key);
          if (said) done = t(said);
          await loadGrid(s.d);
        });
        return true;
      }
      if (s.kind === 'line' && lines[s.d.name].length > 1) {
        lines[s.d.name] = lines[s.d.name].filter((_, j) => j !== s.i);
        return true;
      }
    }
    return false;
  });
  onDestroy(unsubscribe);

  // --- drawing ---------------------------------------------------------------------------
  const WINDOW = 12;
  // A row is one line: a long one (a whole sentence of the vocabulary) is cut short.
  const oneLine = (x: string) => (x.length > 90 ? `${x.slice(0, 89)}\u2026` : x);
  const listText = (s: Stop, focused: boolean) => {
    const items = itemsOf(s).map((c) => ({ ...c, label: oneLine(c.label) }));
    if (items.length === 0) return '';
    if (!focused) {
      if (s.kind === 'field' || s.kind === 'record' || s.kind === 'mode') return items.find((c) => c.value === valueOf(s))?.label ?? String(valueOf(s) ?? '');
      return items.slice(0, WINDOW).map((c) => `${c.value === valueOf(s) ? '› ' : '  '}${c.label}`).join('\n') + (items.length > WINDOW ? `\n  … ${items.length - WINDOW} ${t('more')}` : '');
    }
    const first = highlighted >= WINDOW ? highlighted - WINDOW + 1 : 0;
    const shown = items.slice(first, first + WINDOW);
    return [...(first > 0 ? [`  … ${first} ${t('more')}`] : []), ...shown.map((c, i) => `${first + i === highlighted ? '❯ ' : '  '}${c.label}`), ...(items.length > first + WINDOW ? [`  … ${items.length - first - WINDOW} ${t('more')}`] : [])].join('\n');
  };
  const tableText = (tb: Table | undefined) => {
    if (!tb || tb.rows.length === 0) return '';
    const head = tb.columns.map((c) => c.label);
    const body = tb.rows.map((r) => tb.columns.map((c) => r.cells[c.name] ?? ''));
    const widths = tb.columns.map((_, i) => Math.max(...[head, ...body].map((r) => r[i].length)));
    const line = (r: string[]) => r.map((x, i) => (tb.columns[i].numeric ? x.padStart(widths[i]) : x.padEnd(widths[i]))).join('  ').trimEnd();
    return [line(head), ...body.map(line)].join('\n');
  };
  const cardsText = (set: Card[] | undefined, empty: string) =>
    (set ?? []).length === 0 ? t(empty) : (set ?? []).map((card) => card.map((item, i) => `${i + 1}. ${item.text} ${item.note ?? ''}`).join('\n')).join('\n\n');
  const legendOf = (l: Desc) => {
    const title = t(l.listTitle ?? l.title ?? '');
    return l.of ? `${title} "${rowOf(l.of)?.[l.show ?? 'name'] ?? ''}"` : title;
  };
  // Rows come and go (a form opening, a list loading): the Panel is drawn
  // again whole whenever they do (docs/tui-design.md, "Running on Svelte 5.56").
  const layout = $derived(JSON.stringify([stops.map(stopId), sections.filter((x) => x.uses).map(usesEntity), asking, mode, error, done, notes, confirming, Object.keys(shownTables), Object.keys(cardSets)]));
</script>

{#snippet inputRow(label: string, s: Stop, get: () => string, set: (v: string) => void, hint: string, onDone: () => void)}
  <Box flexDirection="row">
    <Box width={28}><Text text={label} color={isStop(s) ? brass : inkSoft} /></Box>
    <Box width={28}><TextInput bind:value={get, set} focused={isStop(s)} mask={(s.kind === 'field' && s.f.control === 'password') || (s.kind === 'answer' && asking?.input === 'password') ? '*' : undefined} onSubmit={onDone} /></Box>
    <Text text={hint} color={inkSoft} dim />
  </Box>
{/snippet}

{#snippet stopRow(s: Stop)}
  {#if s.kind === 'mode'}
    <Box flexDirection="row"><Box width={28}><Text text={t('Mode')} color={isStop(s) ? brass : inkSoft} /></Box><Text text={listText(s, isStop(s))} color={ink} /></Box>
  {:else if s.kind === 'uses'}
    <TypedLists uses={words(s.d.uses)} entityName={usesEntity(s.d)} focused={isStop(s)} onExit={(d) => moveTo(at + d)} onEscape={onBack} />
  {:else if s.kind === 'answer'}
    {@render inputRow(t(asking?.placeholder || 'Answer'), s, () => answer, (v) => (answer = v), '', () => void answered(s.d))}
  {:else if s.kind === 'search'}
    {@render inputRow(t('Search'), s, () => search, (v) => (search = v), `${t(s.d.search)} · ${found(s.d.records ? s.d : (listNamed(s.d.counts) ?? s.d)).length}`, () => moveTo(at + 1))}
  {:else if s.kind === 'list' || s.kind === 'grid' || s.kind === 'gridRow'}
    <Text text={listText(s, isStop(s)) || t(s.d.emptyText ?? 'None')} color={isStop(s) ? ink : inkSoft} />
    {#if s.kind === 'list' && confirming && isStop(s)}<Text text={t('Delete again to confirm, Escape to cancel.')} color="red" />{/if}
  {:else if s.kind === 'field'}
    {@const form = values[nameOf(s.d)]}
    {#if isTyped(s.f)}
      {@render inputRow(t(s.f.label ?? s.f.placeholder ?? s.f.name), s, () => String(form[s.f.name] ?? ''), (v) => (form[s.f.name] = v), s.f.label ? t(s.f.placeholder ?? s.f.hint ?? '') : '', () => fieldDone(s))}
    {:else}
      <Box flexDirection="row"><Box width={28}><Text text={t(s.f.label ?? s.f.name)} color={isStop(s) ? brass : inkSoft} /></Box><Text text={listText(s, isStop(s))} color={ink} /></Box>
    {/if}
  {:else if s.kind === 'record'}
    {#if isTyped(s.f)}
      {@render inputRow(s.r.title, s, () => String(s.r.values[s.f.name] ?? ''), (v) => (s.r.values[s.f.name] = v), t(s.f.label ?? ''), () => moveTo(at + 1))}
    {:else}
      <Box flexDirection="row"><Box width={28}><Text text={`${s.r.title} ${t(s.f.label ?? '')}`} color={isStop(s) ? brass : inkSoft} /></Box><Text text={listText(s, isStop(s))} color={ink} /></Box>
    {/if}
  {:else if s.kind === 'line'}
    {@render inputRow(`${s.i + 1}. ${t(s.f.placeholder ?? s.f.name)}`, s, () => String(lines[s.d.name][s.i]?.[s.f.name] ?? ''), (v) => (lines[s.d.name][s.i][s.f.name] = v), '', () => moveTo(at + 1))}
  {:else}
    {@const label = s.kind === 'button' ? s.d.button : s.kind === 'save' ? 'Save' : s.kind === 'addLine' ? (s.d.addLabel ?? 'Add') : s.d.records ? 'Save' : (s.d.submitLabel ?? 'Save')}
    <Text text={`${isStop(s) ? '❯ ' : '  '}${t(label)}`} color={ink} />
  {/if}
{/snippet}

{#key layout}
  <Panel title={t(top.title ?? '')} focused>
    {#if top.intro}<Text text={t(top.intro)} color={inkSoft} />{/if}
    <Text text={`${businessName} — ${ledgerName}`} color={ink} bold />
    {#if !allowed()}
      <Text text={t(top.needsRoleText ?? '')} color="red" />
    {:else}
      {#if error}<Text text={error} color="red" />{/if}
      {#if done}<Text text={done} color={brass} />{/if}
      {#each stops.filter((s) => s.kind === 'mode') as s (stopId(s))}{@render stopRow(s)}{/each}
      {#each [...(top.records ? [top] : []), ...sections].filter(inMode) as d (nameOf(d))}
        {#if d.table && tableText(shownTables[d.table])}
          <Text text={t(d.title ?? '')} color={brass} bold />
          <Text text={tableText(shownTables[d.table])} color={ink} />
        {:else if d.cards}
          <Text text={t(d.title ?? '')} color={brass} bold />
          {#if d.hint}<Text text={t(d.hint)} color={inkSoft} />{/if}
          <Text text={cardsText(cardSets[d.cards], d.emptyText ?? 'None')} color={ink} />
        {:else}
          {@const mine = stops.filter((s) => 'd' in s && s.d === d)}
          {#if mine.length > 0 || (d.each && d.emptyText)}
            {#if d.records}<Text text={legendOf(d)} color={brass} bold />
            {:else if d.each && d.of}<Text text={rowOf(d.of)?.[d.show ?? 'name'] ?? ''} color={brass} bold />
            {:else if d.title || d.cardTitle}<Text text={t(d.title ?? d.cardTitle ?? '')} color={brass} bold />{/if}
            {#if d.intro && d !== top}<Text text={t(d.intro)} color={inkSoft} />{/if}
            {#if d.each && mine.length === 0}<Text text={t(d.emptyText ?? 'None')} color={inkSoft} />{/if}
            {#each mine as s (stopId(s))}{@render stopRow(s)}{/each}
            {#if d.editOf && values[d.name]?.note}<Text text={values[d.name].note} color={inkSoft} />{/if}
            {#if notes[d.name]}<Text text={notes[d.name]} color={brass} />{/if}
            {#if d.hint && !d.cards}<Text text={t(d.hint)} color={inkSoft} dim />{/if}
          {/if}
        {/if}
      {/each}
    {/if}
    <Text text="Enter next / choose · ↑ previous · I add · Delete remove · Escape back" color={inkSoft} dim />
  </Panel>
{/key}
