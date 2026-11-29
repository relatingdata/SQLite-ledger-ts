<!--
  The TUI's form for the forms template: what the web's forms template
  (generator/src/app-svelte.lfe) writes as a page, drawn from the
  screen's own description, which the TUI template (app-sveltui.lfe)
  writes as the spec: every attribute of the screen and of its things,
  camel-cased (docs/pm-application-config.md, "The TUI"). Its behaviour
  is the web's: sources, states, loads, actions, outcomes, line edits,
  lists and trees come from frontend/src/lib/screen-runtime.ts.

  The screen is a column of stops, in the description's order: its
  parameters, then each section shown: a form's fields and its button, a
  list to choose from (a Pick, an Each table with an action, a Group
  Tree, a Tree), a Lines section's rows. Enter moves to the next stop (on
  a list: chooses the highlighted entry; on a button: runs it), Up to the
  previous one, Escape goes back. I (the web's Insert) adds: a line (its
  fields, after any parameters the section Asks, Enter on the last adding
  it), a member or group in a tree, or what a Pick's Insert opens. Delete
  on a list runs its Delete. Enter on a Lines section's rows runs its
  action. A screen with a Lines section, a Pick or a tree opens on it.
  Lists are drawn as one block of text (docs/tui-design.md).
-->
<script lang="ts" module>
  export type Desc = Record<string, string> & { things?: Desc[] };
</script>

<script lang="ts">
  import { Box, Text } from 'sveltui';
  import { keyboard } from 'sveltui';
  import { onDestroy } from 'svelte';
  import { translations, auth, hasRole } from '$lib/state.svelte';
  import { todayIsoDate } from '$lib/format';
  import {
    sources,
    states,
    reactions,
    formActions,
    formOutcomes,
    formInitials,
    formRecords,
    sectionLoads,
    lineLoads,
    lineEdits,
    lineTotals,
    lineScans,
    pickLists,
    paramLoads,
    tables,
    trees,
    groupTrees,
    orgCharts,
    menus,
    type MenuSection,
    type Choice,
    type FormRecord,
    type GroupTree,
    type Outcome,
    type Table,
    type TreeNode,
    type Values,
  } from '$lib/screen-runtime';
  import type { OrgChartBox } from '$lib/org-chart-layout';
  import Panel from '../components/Panel.svelte';
  import TypedLists from '../components/TypedLists.svelte';
  import TextInput from '../components/TextInput.svelte';
  import { brass, ink, inkSoft } from '../theme.ts';

  let {
    spec,
    businessName,
    ledgerName,
    onBack,
    onGo = () => {},
    query = '',
  }: { spec: Desc; businessName: string; ledgerName: string; onBack: () => void; onGo?: (route: string) => void; query?: string } = $props();

  const t = (word: string) => translations.current[word] ?? word;
  const words = (x: string | undefined) => (x ?? '').split(' ').filter(Boolean);
  const context = () => ({ business: businessName, ledger: ledgerName, party: '' });
  const message = (e: unknown) => (e instanceof Error ? e.message : t('Could not complete.'));
  const kindOf = (d: Desc) => d.kind;
  const things = spec.things ?? [];
  const params = things.filter((d) => kindOf(d) === 'Field');
  const sections = things.filter((d) => kindOf(d) === 'Section');
  const tiles = things.filter((d) => kindOf(d) === 'Tile');
  const fieldsOf = (sec: Desc) => (sec.things ?? []).filter((d) => kindOf(d) === 'Field');
  const typedControls = new Set(['text', 'date', 'password', 'number', 'amount', 'money', 'textarea']);
  const control = (f: Desc) => f.control ?? (f.choices || f.options ? 'select' : 'text');
  const isTyped = (f: Desc) => typedControls.has(control(f)) && !f.choices && !f.options;
  const optionsOf = (f: Desc): Choice[] =>
    words(f.options).map((o) => {
      const [value, label] = o.split('=');
      return { value, label: (label ?? value).replace(/_/g, ' ') };
    });

  // --- the parameters --------------------------------------------------------
  const defaultOf = (f: Desc) => (f.default === 'today' || (control(f) === 'date' && f.default === undefined) ? todayIsoDate() : f.default === 'first' ? '' : (f.default ?? ''));
  // A parameter with Query starts from that parameter of the route's
  // query, as the web's follows the page's address.
  // svelte-ignore state_referenced_locally
  const fromQuery = new URLSearchParams(query);
  let values: Values = $state(Object.fromEntries(params.map((f) => [f.name, (f.query && fromQuery.get(f.query)) || defaultOf(f)])));
  let paramChoices: Record<string, Choice[]> = $state({});
  let screenState = $state('');
  let stateLines: { label: string; value: string }[] = $state([]);
  let stateNote = $state('');
  let done = $state('');
  let error = $state('');

  // --- the sections' own state --------------------------------------------------
  const blank = (sec: Desc): Values => {
    const initial = sec.initial ? formInitials[sec.initial]() : {};
    return Object.fromEntries(fieldsOf(sec).map((f) => [f.name, initial[f.name] ?? defaultOf(f)]));
  };
  let forms: Record<string, Values> = $state(Object.fromEntries(sections.map((s) => [s.name, blank(s)])));
  let fieldChoices: Record<string, Choice[]> = $state({});
  let outcomes: Record<string, Outcome | null> = $state({});
  let lines: Record<string, Values[]> = $state({});
  let records: Record<string, FormRecord[]> = $state({});
  let picks: Record<string, Choice[]> = $state({});
  let shownTables: Record<string, Table> = $state({});
  let treeNodes: Record<string, TreeNode[]> = $state({});
  let groups: Record<string, GroupTree> = $state({});
  let charts: Record<string, OrgChartBox[]> = $state({});
  // A Menu section's sections, and the one open (its links listed).
  let menuOf: Record<string, MenuSection[]> = $state({});
  let menuOpen = $state('');

  // --- when a part is shown -------------------------------------------------------
  // The screen's Tabs (value=Label ...): one shown at a time.
  const tabs = words(spec.tabs).map((w) => w.split('='));
  let tab = $state(tabs[0]?.[0] ?? '');
  function shown(d: Desc): boolean {
    if (d.tab && tabs.length > 0 && d.tab !== tab) return false;
    if (d.needsRole && !hasRole(auth.current, d.needsRole)) return false;
    if (d.unlessRole && hasRole(auth.current, d.unlessRole)) return false;
    if (d.whenState && !words(d.whenState).includes(screenState)) return false;
    if (d.whenChoices && kindOf(d) === 'Field' && (paramChoices[d.name] ?? []).length === 0) return false;
    if (d.whenParam) {
      const v = values[d.whenParam] ?? '';
      if (d.in) {
        const allowed = words(d.in);
        if (!(allowed.includes(v) || (allowed.includes('-') && !v))) return false;
      } else if (d.notIn) {
        if (!v || words(d.notIn).includes(v)) return false;
      } else if (!v) return false;
    }
    if (d.control === 'hidden') return false;
    return true;
  }

  // --- loading ----------------------------------------------------------------------
  const linesJson = () => Object.fromEntries(Object.entries(lines).map(([k, rows]) => [k, JSON.stringify(rows)]));
  const eachRows = () => Object.fromEntries(Object.entries(records).map(([k, rs]) => [k, JSON.stringify(rs.map((r) => ({ key: r.key, values: r.values })))]));
  let latest = 0;
  // Whether the screen's data has loaded once: the first stop is chosen then.
  let loaded = $state(false);
  async function refresh() {
    const request = ++latest;
    const c = context();
    const v = { ...values, ...eachRows(), ...linesJson() };
    try {
      if (spec.state) {
        const s = await states[spec.state](c, v);
        if (request !== latest) return;
        screenState = s.state;
        stateLines = s.lines ?? [];
        stateNote = s.note ?? '';
      }
      for (const sec of sections) {
        if (sec.load) forms[sec.name] = { ...forms[sec.name], ...(await sectionLoads[sec.load](c, { ...values })) };
        if (sec.each) records[sec.name] = await formRecords[sec.each](c, undefined, { ...values });
        if (sec.pick) picks[sec.name] = sec.paged ? (await pickLists[sec.pick](c, { ...values })).entries : await sources[sec.pick](businessName, ledgerName);
        if (sec.table) shownTables[sec.name] = await tables[sec.table](c, { ...values });
        if (sec.tree) treeNodes[sec.name] = await trees[sec.tree](c);
        if (sec.groupTree) groups[sec.name] = await groupTrees[sec.groupTree](c, { ...values });
        if (sec.orgChart) charts[sec.name] = await orgCharts[sec.orgChart](c, { ...values });
        if (sec.menu) menuOf[sec.name] = await menus[sec.menu](c);
      }
      await loadFieldChoices();
    } catch (e) {
      if (request === latest) error = message(e);
    } finally {
      loaded = true;
    }
  }
  async function loadFieldChoices() {
    for (const sec of sections) {
      for (const f of fieldsOf(sec).filter((f) => f.choices)) {
        const from = f.choicesFrom ? String(forms[sec.name]?.[f.choicesFrom] ?? '') : businessName;
        fieldChoices[`${sec.name}.${f.name}`] = await sources[f.choices](from, ledgerName).catch(() => []);
      }
    }
  }
  async function loadParamChoices() {
    for (const f of params.filter((f) => f.choices)) {
      const from = f.choicesFrom ? String(values[f.choicesFrom] ?? '') : businessName;
      paramChoices[f.name] = await sources[f.choices](from, ledgerName).catch(() => []);
      if (f.default === 'first' && !values[f.name]) values[f.name] = paramChoices[f.name][0]?.value ?? '';
    }
  }
  async function loadLines(sec: Desc) {
    lines[sec.name] = await lineLoads[sec.lines](context(), { ...values }).catch(() => []);
  }

  // A parameter that Reacts runs its reaction when it changes; every
  // change shows the screen again.
  let last = '';
  $effect(() => {
    const now = JSON.stringify(values);
    if (now === last) return;
    const before = last ? (JSON.parse(last) as Values) : {};
    last = now;
    for (const f of params.filter((f) => f.reacts && before[f.name] !== values[f.name]))
      reactions[f.reacts](context(), { ...values })
        .then((patch) => {
          for (const [k, x] of Object.entries(patch.values ?? {})) values[k] = x;
        })
        .catch(() => {});
    if (params.some((f) => f.choicesFrom && before[f.choicesFrom] !== values[f.choicesFrom])) void loadParamChoices();
    void refresh();
  });
  // The screen's own Load sets its parameters first.
  if (spec.load) paramLoads[spec.load](context()).then((v) => Object.assign(values, v)).catch(() => {});
  void loadParamChoices();
  for (const sec of sections.filter((s) => s.lines)) void loadLines(sec);

  // --- what an action gives back ----------------------------------------------------
  function settle(next: Values | void, into: (v: Values) => void) {
    if (!next) return;
    if (next.go) {
      onGo(next.go);
      return;
    }
    if (next.message) done = t(next.message);
    const named = Object.keys(next).filter((k) => k in values);
    for (const k of named) values[k] = next[k];
    if (!next.message && named.length === 0) into(next);
  }
  let busy = $state(false);
  async function run(sec: Desc, extra: Values = {}) {
    if (busy) return;
    if (sec.confirm && confirmFor !== sec.name) {
      confirmFor = sec.name;
      return;
    }
    confirmFor = '';
    busy = true;
    error = '';
    done = '';
    try {
      const v = { ...values, ...eachRows(), ...linesJson(), ...forms[sec.name], ...extra };
      if (sec.outcome) {
        const o = await formOutcomes[sec.outcome](context(), v);
        outcomes[sec.name] = o;
        for (const [k, x] of Object.entries(o.set ?? {})) values[k] = x;
      } else if (sec.action) {
        const next = await formActions[sec.action](context(), v);
        settle(next, (x) => {
          const targets = sec.into ? words(sec.into) : [sec.name];
          for (const name of targets) forms[name] = { ...forms[name], ...x };
        });
        for (const f of fieldsOf(sec).filter((f) => f.reset)) forms[sec.name][f.name] = '';
        if (sec.lines && sec.reset) await loadLines(sec);
      }
      await loadParamChoices();
      await refresh();
    } catch (e) {
      error = message(e);
    } finally {
      busy = false;
    }
  }
  let confirmFor = $state('');

  // --- the stops ------------------------------------------------------------------------
  type Row = { value: string; label: string; kind?: string; group?: string; member?: string };
  type Stop =
    | { kind: 'param'; f: Desc }
    | { kind: 'field'; sec: Desc; f: Desc }
    | { kind: 'button'; sec: Desc }
    | { kind: 'uses'; sec: Desc }
    | { kind: 'list'; sec: Desc }
    | { kind: 'lines'; sec: Desc }
    | { kind: 'adding'; sec: Desc; second: boolean }
    | { kind: 'record'; sec: Desc; f: Desc; key: string }
    | { kind: 'tiles' }
    | { kind: 'tabs' };
  // The line being added (its section, and its values), or the member
  // or group being added in a tree.
  let lineFor = $state('');
  let line: Values = $state({});
  let adding: { sec: string; mode: string; under: string } | null = $state(null);
  let addingText = $state('');
  let addingExtra = $state('');

  const isForm = (sec: Desc) => !sec.lines && !sec.each && !sec.pick && !sec.table && !sec.tree && !sec.groupTree && !sec.outline && !sec.text;
  const stops = $derived.by<Stop[]>(() => {
    if (lineFor) {
      const sec = sections.find((s) => s.name === lineFor)!;
      return [
        ...words(sec.asks).map((name) => ({ kind: 'param' as const, f: params.find((p) => p.name === name)! })).filter((s) => s.f),
        ...fieldsOf(sec).map((f) => ({ kind: 'field' as const, sec, f })),
      ];
    }
    const out: Stop[] = tabs.length > 0 ? [{ kind: 'tabs' }] : [];
    out.push(...params.filter((f) => shown(f) && !(f.choices && (paramChoices[f.name] ?? []).length === 0)).map((f) => ({ kind: 'param' as const, f })));
    for (const sec of sections.filter(shown)) {
      if (sec.lines) out.push({ kind: 'lines', sec });
      else if (sec.groupTree) {
        out.push({ kind: 'list', sec });
        if (adding?.sec === sec.name) {
          out.push({ kind: 'adding', sec, second: false });
          if (sec.memberExtraPlaceholder && adding.mode !== 'group' && adding.mode !== 'sub') out.push({ kind: 'adding', sec, second: true });
        }
      } else if (sec.pick || sec.tree || sec.orgChart || sec.menu || (sec.each && sec.action)) {
        if (rowsOf(sec).length > 0) out.push({ kind: 'list', sec });
      } else if (sec.each) {
        // An Each table with no action: each record's fields, filled in
        // for another section's action.
        for (const r of records[sec.name] ?? []) for (const f of fieldsOf(sec).filter(shown)) out.push({ kind: 'record', sec, f, key: r.key });
      } else if (isForm(sec) && !(sec.once && outcomes[sec.name])) {
        for (const f of fieldsOf(sec).filter(shown)) out.push({ kind: 'field', sec, f });
        if (sec.action || sec.outcome) out.push({ kind: 'button', sec });
        // Its Uses components: the typed lists of the entity it is about.
        if (sec.uses && usesEntity(sec)) out.push({ kind: 'uses', sec });
      }
    }
    if (tiles.length > 0) out.push({ kind: 'tiles' });
    return out;
  });
  let at = $state(-1);
  let highlighted = $state(0);
  // A screen with a Lines section, a Pick or a tree opens on it; else on
  // its first typed parameter or field (not an Each table's); else on
  // its first stop.
  // A screen with nothing of those until its data has loaded (a list
  // still empty) opens on its first stop for now, and on its list once
  // loaded.
  const firstStop = () => {
    const list = stops.findIndex((s) => s.kind === 'lines' || s.kind === 'list');
    return list >= 0 ? list : stops.findIndex((s) => typedStop(s) && s.kind !== 'record');
  };
  let provisional = false;
  $effect(() => {
    if (at >= 0 || stops.length === 0) return;
    const first = firstStop();
    provisional = first < 0;
    at = Math.max(0, first);
    moveTo(at);
  });
  $effect(() => {
    if (!loaded || !provisional) return;
    provisional = false;
    const first = firstStop();
    if (first >= 0) moveTo(first);
  });
  const stop = $derived(stops[Math.max(0, Math.min(at, stops.length - 1))]);
  // The entity a section's Uses components are about: its Entity Param's
  // value, or its Entity Field's.
  function usesEntity(sec: Desc): string {
    return String(sec.entityParam ? (values[sec.entityParam] ?? '') : (forms[sec.name]?.[sec.entityField ?? 'name'] ?? ''));
  }

  // A list's rows: a parameter's or a field's choices, a section's
  // entries, a tree flattened in order.
  function flatGroups(sec: Desc): Row[] {
    const g = groups[sec.name];
    if (!g) return [];
    const out: Row[] = [];
    const pad = (n: number) => '  '.repeat(n);
    for (const e of g.top ?? []) out.push({ value: e.name, label: e.label, kind: 'sub', group: '', member: '' });
    const memberRows = (m: { name: string; label: string; note?: string; members?: { name: string; label: string }[] }, group: string, depth: number) => {
      out.push({ value: m.name, label: `${pad(depth)}${m.label}${m.note ? `  (${m.note})` : ''}`, kind: 'member', group });
      for (const e of m.members ?? []) out.push({ value: e.name, label: `${pad(depth + 1)}${e.label}`, kind: 'sub', group, member: m.name });
    };
    const node = (n: GroupTree['groups'][number], depth: number) => {
      out.push({ value: n.name, label: `${pad(depth)}[${n.label}]`, kind: 'group', group: '' });
      for (const c of n.children) node(c, depth + 1);
      for (const m of n.members) memberRows(m, n.name, depth + 1);
    };
    if (sec.looseFirst) for (const m of g.loose) memberRows(m, '', 0);
    for (const n of g.groups) node(n, 0);
    if (!sec.looseFirst) for (const m of g.loose) memberRows(m, '', 0);
    return out;
  }
  // An org chart's boxes as a tree: each under its containing box, with
  // its kind; an employee's manager beside them.
  function flatChart(sec: Desc): Row[] {
    const boxes = charts[sec.name] ?? [];
    const keys = new Set(boxes.map((b) => b.key));
    const labelOf = (key: string | null | undefined) => boxes.find((b) => b.key === key)?.label;
    const kindName = (b: OrgChartBox) => t(b.kind === 'division' ? String(values[sec.groupParam] || 'Group') : b.kind === 'location' ? 'Location' : b.kind === 'department' ? 'Department' : b.kind === 'employee' ? 'Employee' : '');
    const out: Row[] = [];
    const visit = (b: OrgChartBox, depth: number) => {
      const manager = labelOf(b.managerId);
      const label = b.kind === 'unassigned' ? `${'  '.repeat(depth)}${t(b.label)}` : `${'  '.repeat(depth)}${t(b.label)}  (${kindName(b)}${manager ? ` \u2192 ${t(manager)}` : ''})`;
      out.push({ value: b.key, label, kind: b.kind, member: b.label });
      for (const c of boxes.filter((x) => x.parentId === b.key)) visit(c, depth + 1);
    };
    for (const b of boxes.filter((x) => !x.parentId || !keys.has(x.parentId))) visit(b, 0);
    return out;
  }
  // A Menu section's rows: its sections, or the links of the one open
  // (a link the web app has no page for yet saying so).
  function menuRows(sec: Desc): Row[] {
    const sections = menuOf[sec.name] ?? [];
    const open = sections.find((m) => m.key === menuOpen);
    if (!open) return sections.map((m) => ({ value: m.key, label: t(m.label) }));
    return open.links.filter((l) => !l.isSubheading).map((l) => ({ value: l.href, label: l.notImplemented ? `${t(l.label)} (${t('not in the web app yet')})` : t(l.label) }));
  }
  function rowsOf(sec: Desc): Row[] {
    if (sec.menu) return menuRows(sec);
    if (sec.groupTree) return flatGroups(sec);
    if (sec.orgChart) return flatChart(sec);
    if (sec.pick) return (picks[sec.name] ?? []).map((c) => ({ value: c.value, label: t(c.label) }));
    if (sec.tree) return (treeNodes[sec.name] ?? []).map((n) => ({ value: n.id ?? n.path, label: `${'  '.repeat(n.path.split('.').length - 1)}${t(n.name)}${n.tags.map((g) => `  ${g.text}`).join('')}` }));
    if (sec.each) return (records[sec.name] ?? []).map((r) => ({ value: r.key, label: [r.title, ...Object.values(r.cells ?? {})].filter(Boolean).join('  ') }));
    return [];
  }
  function choicesOfParam(f: Desc): Choice[] {
    const all = f.choices ? (paramChoices[f.name] ?? []) : optionsOf(f);
    return f.empty !== undefined ? [{ value: '', label: f.empty }, ...all] : all;
  }
  function choicesOfField(sec: Desc, f: Desc): Choice[] {
    const all = f.choices ? (fieldChoices[`${sec.name}.${f.name}`] ?? []) : control(f) === 'checkbox' ? [{ value: '', label: 'No' }, { value: 'yes', label: 'Yes' }] : optionsOf(f);
    return f.empty !== undefined ? [{ value: '', label: f.empty }, ...all] : all;
  }
  const valueOf = (s: Stop) =>
    s.kind === 'param' ? values[s.f.name] : s.kind === 'field' ? (lineFor ? line[s.f.name] : forms[s.sec.name]?.[s.f.name]) : s.kind === 'record' ? recordOf(s)?.values[s.f.name] : s.kind === 'tabs' ? tab : undefined;
  function listOf(s: Stop): Row[] {
    if (s.kind === 'param' && !isTyped(s.f)) return choicesOfParam(s.f).map((c) => ({ value: c.value, label: t(c.label) }));
    if (s.kind === 'field' && !isTyped(s.f)) return choicesOfField(s.sec, s.f).map((c) => ({ value: c.value, label: t(c.label) }));
    if (s.kind === 'record' && !isTyped(s.f)) return recordChoices(s).map((c) => ({ value: c.value, label: t(c.label) }));
    if (s.kind === 'button') return [{ value: 'run', label: t(s.sec.submitLabel ?? 'Save') }];
    if (s.kind === 'list') return rowsOf(s.sec);
    if (s.kind === 'lines') return [{ value: 'run', label: t(s.sec.submitLabel ?? 'Save') }];
    if (s.kind === 'tiles') return tiles.map((x) => ({ value: x.href, label: t(x.title) }));
    if (s.kind === 'tabs') return tabs.map(([v, l]) => ({ value: v, label: t((l ?? v).replace(/_/g, ' ')) }));
    return [];
  }
  const typedStop = (s: Stop) => s.kind === 'adding' || ((s.kind === 'param' || s.kind === 'field' || s.kind === 'record') && isTyped(s.f));
  // A record's stop: the record, and its field's choices.
  const recordOf = (s: Extract<Stop, { kind: 'record' }>) => (records[s.sec.name] ?? []).find((r) => r.key === s.key);
  const recordChoices = (s: Extract<Stop, { kind: 'record' }>): Choice[] =>
    control(s.f) === 'checkbox' ? [{ value: '', label: 'No' }, { value: 'yes', label: 'Yes' }] : (recordOf(s)?.options?.[s.f.name] ?? []).map((o) => ({ value: o, label: o }));

  // The stop with focus keeps it when rows come or go around it.
  let focusedId = '';
  $effect(() => {
    const i = stops.findIndex((x) => stopId(x) === focusedId);
    if (i >= 0 && i !== at) at = i;
  });
  // A typed field that holds a value (its default, or one loaded) is
  // cleared when reached, so what is typed replaces it; left blank, it
  // keeps that value.
  let kept: Record<string, string> = $state({});
  const getTyped = (x: Stop) => String(valueOf(x) ?? '');
  const setTyped = (x: Stop, v: string) => {
    if (x.kind === 'param') values[x.f.name] = v;
    else if (x.kind === 'field') {
      if (lineFor) line[x.f.name] = v;
      else forms[x.sec.name][x.f.name] = v;
    } else if (x.kind === 'record') {
      const r = recordOf(x);
      if (r) r.values[x.f.name] = v;
    }
  };
  function moveTo(next: number) {
    const leaving = stops[at];
    if (leaving && (leaving.kind === 'param' || leaving.kind === 'field') && isTyped(leaving.f) && getTyped(leaving) === '' && kept[stopId(leaving)]) setTyped(leaving, kept[stopId(leaving)]);
    at = Math.max(0, Math.min(next, stops.length - 1));
    const s = stops[at];
    if (s) focusedId = stopId(s);
    if (s && (s.kind === 'param' || s.kind === 'field') && isTyped(s.f) && getTyped(s) !== '') {
      kept[stopId(s)] = getTyped(s);
      setTyped(s, '');
    }
    const list = listOf(s);
    const v = valueOf(s);
    highlighted = Math.max(0, list.findIndex((c) => c.value === v));
  }

  // --- adding ------------------------------------------------------------------------------
  function openLine(sec: Desc) {
    lineFor = sec.name;
    line = Object.fromEntries(fieldsOf(sec).map((f) => [f.name, '']));
    at = -1;
    moveTo(0);
  }
  function addLine() {
    const sec = sections.find((s) => s.name === lineFor)!;
    const rows = (lines[sec.name] ?? []).filter((r) => Object.values(r).some((x) => x));
    lines[sec.name] = [...rows, { ...line }];
    lineFor = '';
    at = -1;
    moveTo(stops.findIndex((s) => s.kind === 'lines' && s.sec === sec));
    void refresh();
  }
  function insert() {
    // The first section that adds: a Lines section, a tree, a Pick with Insert.
    for (const sec of sections.filter(shown)) {
      if (sec.lines) return openLine(sec);
      if (sec.groupTree) {
        const p = sec.sets;
        const kind = values[`${p}Kind`];
        const mode =
          kind === 'group' ? 'member' : kind === 'member' && sec.subAction ? 'sub' : kind === 'member' && !values[`${p}Group`] ? 'loose' : sec.groupParam && values[sec.groupParam] ? 'group' : 'loose';
        adding = { sec: sec.name, mode, under: mode === 'member' || mode === 'sub' ? values[p] : '' };
        addingText = '';
        addingExtra = '';
        queueMicrotask(() => moveTo(stops.findIndex((s) => s.kind === 'adding')));
        return;
      }
      if (sec.pick && sec.insert) {
        values[sec.insert] = 'yes';
        moveTo(stops.findIndex((s) => s.kind === 'field'));
        return;
      }
    }
  }
  async function saveAdding(sec: Desc) {
    const a = adding!;
    error = '';
    try {
      const next =
        a.mode === 'group'
          ? await formActions[sec.groupAction](context(), { ...values, name: addingText, parent: a.under })
          : a.mode === 'sub'
            ? await formActions[sec.subAction](context(), { ...values, name: addingText, member: a.under })
            : await formActions[sec.memberAction](context(), { ...values, name: addingText, extra: addingExtra, group: a.mode === 'member' ? a.under : '' });
      adding = null;
      settle(next, () => {});
      await refresh();
      moveTo(stops.findIndex((s) => s.kind === 'list' && s.sec === sec));
    } catch (e) {
      error = message(e);
    }
  }
  async function deleteFrom(sec: Desc) {
    const action = sec.deleteAction ?? sec.delete;
    if (!action) return;
    error = '';
    try {
      settle(await formActions[action](context(), { ...values }), () => {});
      await refresh();
    } catch (e) {
      error = message(e);
    }
  }

  // --- choosing -------------------------------------------------------------------------------
  function choose(s: Stop, row: Row | undefined) {
    if (s.kind === 'param') {
      values[s.f.name] = row?.value ?? '';
      moveTo(at + 1);
    } else if (s.kind === 'field') {
      if (lineFor) line[s.f.name] = row?.value ?? '';
      else forms[s.sec.name][s.f.name] = row?.value ?? '';
      if (s.f.sets) values[s.f.sets] = row?.value ?? '';
      if (lineFor && at === stops.length - 1) addLine();
      else moveTo(at + 1);
    } else if (s.kind === 'record') {
      setTyped(s, row?.value ?? '');
      moveTo(at + 1);
    } else if (s.kind === 'button') void run(s.sec);
    else if (s.kind === 'lines') void run(s.sec);
    else if (s.kind === 'tiles') onGo(row?.value ?? '/');
    else if (s.kind === 'tabs') tab = row?.value ?? tab;
    else if (s.kind === 'list' && row) {
      const sec = s.sec;
      if (sec.groupTree) {
        values[sec.sets] = row.value;
        values[`${sec.sets}Kind`] = row.kind ?? '';
        values[`${sec.sets}Group`] = row.group ?? '';
        if (`${sec.sets}Member` in values) values[`${sec.sets}Member`] = row.member ?? '';
        adding = null;
      } else if (sec.menu) {
        if (menuOpen) onGo(row.value);
        else {
          menuOpen = row.value;
          highlighted = 0;
        }
      } else if (sec.orgChart) {
        if (row.kind === 'unassigned') return;
        values[sec.sets] = row.member ?? '';
        values[`${sec.sets}Kind`] = row.kind ?? '';
      } else if (sec.each && sec.action) void run(sec, { key: row.value, ...(records[sec.name]?.find((r) => r.key === row.value)?.values ?? {}) });
      else if (sec.sets) values[sec.sets] = row.value;
    }
  }
  function typedDone(s: Stop) {
    if (s.kind === 'adding') {
      const last = stops.filter((x) => x.kind === 'adding').at(-1);
      if (s === last) void saveAdding(s.sec);
      else moveTo(at + 1);
      return;
    }
    if (lineFor && at === stops.length - 1) addLine();
    else moveTo(at + 1);
  }

  const unsubscribe = keyboard.on((event) => {
    const s = stop;
    // The typed lists take the keys while they have the focus.
    if (s?.kind === 'uses') return false;
    if (!s) {
      if (event.key === 'Escape') {
        onBack();
        return true;
      }
      // Nothing to move between yet (an empty list): Insert still adds.
      if (event.key === 'i' || event.key === 'Insert') {
        queueMicrotask(insert);
        return true;
      }
      return false;
    }
    if (event.key === 'Escape') {
      if (lineFor) {
        lineFor = '';
        at = -1;
      } else if (adding) {
        adding = null;
        moveTo(stops.findIndex((x) => x.kind === 'list'));
      } else if (confirmFor) confirmFor = '';
      else if (menuOpen) {
        // Back to the menu's sections, at the one just left.
        const menuSec = sections.find((x) => x.menu);
        const left = (menuOf[menuSec?.name ?? ''] ?? []).findIndex((m) => m.key === menuOpen);
        menuOpen = '';
        moveTo(stops.findIndex((x) => x.kind === 'list' && x.sec === menuSec));
        highlighted = Math.max(0, left);
      } else onBack();
      return true;
    }
    if (typedStop(s)) {
      if (event.key === 'ArrowUp') {
        moveTo(at - 1);
        return true;
      }
      if (event.key === 'ArrowDown') {
        moveTo(at + 1);
        return true;
      }
      if (event.key === 'Enter' && s.kind !== 'adding' && s.kind === 'param' && s.f.scan) {
        const code = String(values[s.f.name] ?? '');
        lineScans[s.f.scan](context(), code, lines[s.f.scanInto] ?? [])
          .then((rows) => {
            lines[s.f.scanInto] = rows;
            values[s.f.name] = '';
            void refresh();
          })
          .catch((e) => (error = message(e)));
        return true;
      }
      return false; // the field's own input takes it
    }
    const list = listOf(s);
    if (event.key === 'ArrowUp') {
      if (highlighted > 0) highlighted--;
      else moveTo(at - 1);
      return true;
    }
    if (event.key === 'ArrowDown') {
      if (highlighted < list.length - 1) highlighted++;
      else moveTo(at + 1);
      return true;
    }
    if (event.key === 'Enter') {
      const row = list[highlighted];
      queueMicrotask(() => choose(s, row));
      return true;
    }
    if (event.key === 'i' || event.key === 'Insert') {
      queueMicrotask(insert);
      return true;
    }
    if (event.key === 'Delete' && s.kind === 'list') {
      const row = list[highlighted];
      if (row && (s.sec.groupTree || s.sec.orgChart)) choose(s, row);
      if (row && s.sec.sets && !s.sec.groupTree && !s.sec.orgChart) values[s.sec.sets] = row.value;
      queueMicrotask(() => void deleteFrom(s.sec));
      return true;
    }
    return false;
  });
  onDestroy(unsubscribe);

  // --- drawing -----------------------------------------------------------------------------------
  const isStop = (s: Stop | undefined) => s !== undefined && stop === s;
  const stopFor = (pred: (s: Stop) => boolean) => stops.find(pred);
  const windowed = (rows: Row[], focused: boolean) => {
    const size = 12;
    const first = focused && highlighted >= size ? highlighted - size + 1 : 0;
    return rows.slice(first, first + size).map((r, i) => ({ r, i: first + i }));
  };
  // A list longer than its window says how many rows are above and below it.
  const withMore = (rows: Row[], shown: { r: Row; i: number }[], line: (x: { r: Row; i: number }) => string) => {
    const above = shown[0]?.i ?? 0;
    const below = rows.length - above - shown.length;
    return [...(above > 0 ? [`  \u2026 ${above} ${t('more')}`] : []), ...shown.map(line), ...(below > 0 ? [`  \u2026 ${below} ${t('more')}`] : [])].join('\n');
  };
  const listText = (rows: Row[], focused: boolean, value?: string) =>
    focused
      ? withMore(rows, windowed(rows, true), ({ r, i }) => `${i === highlighted ? '❯ ' : '  '}${r.label}`) || t('None yet.')
      : value !== undefined
        ? (rows.find((r) => r.value === value)?.label ?? value)
        : withMore(rows, windowed(rows, false), ({ r }) => `  ${r.label}`);
  const hintOf = (f: Desc, s?: Stop) => {
    const k = s && isStop(s) ? kept[stopId(s)] : '';
    return k ? `${t('blank keeps')} ${k}` : f.placeholder ? t(f.placeholder) : '';
  };
  const linesText = (sec: Desc) => {
    const rows = (lines[sec.name] ?? []).filter((r) => Object.values(r).some((x) => x));
    const fs = fieldsOf(sec);
    return rows.map((r) => '  ' + fs.map((f) => String(r[f.name] ?? '').padEnd(f.control === 'amount' ? 10 : 22)).join(' ')).join('\n') || `  ${t('No lines yet — press I to add one.')}`;
  };
  const totalsText = (sec: Desc) => {
    if (!sec.lineTotals) return '';
    const totals = lineTotals[sec.lineTotals](lines[sec.name] ?? []);
    return fieldsOf(sec).filter((f) => totals[f.name]).map((f) => `${t(f.label ?? f.name)}: ${totals[f.name]}`).join('   ');
  };
  // A table shows its first rows, and how many more there are.
  const TABLE_ROWS = 5;
  const tableText = (tb: Table | undefined) =>
    !tb
      ? ''
      : tb.rows.length === 0
        ? (tb.empty ?? '')
        : [
            ...tb.rows.slice(0, TABLE_ROWS).map((r) => '  ' + tb.columns.map((c) => String(r.cells[c.name] ?? '').padEnd(18)).join(' ')),
            ...(tb.rows.length > TABLE_ROWS ? [`  \u2026 ${tb.rows.length - TABLE_ROWS} ${t('more')}`] : []),
          ].join('\n');
  const outcomeText = (o: Outcome) => [o.title, ...o.lines.map((l) => `${l.label}: ${l.value}`), ...(o.lists ?? []).flatMap((l) => [l.heading, ...l.items.map((x) => `  ${x}`)]), o.note ?? ''].filter(Boolean).join('\n');
  // sveltui draws a row added inside a Panel that stays mounted as a blank
  // row (docs/tui-design.md, "Running on Svelte 5.56"): the Panel is made
  // again, whole, whenever the rows it holds change, never only their text.
  const stopId = (x: Stop) => `${x.kind}:${'sec' in x ? x.sec.name : ''}:${'f' in x ? x.f.name : ''}${x.kind === 'adding' && x.second ? ':2' : ''}${x.kind === 'record' ? `:${x.key}` : ''}`;
  const layout = $derived(
    JSON.stringify([
      lineFor,
      tab,
      menuOpen,
      sections.filter((x) => x.uses).map(usesEntity),
      stops.map(stopId),
      stateLines.length,
      !!stateNote,
      confirmFor,
      sections.filter(shown).map((sec) => [
        sec.name,
        !!(sec.headingParam && values[sec.headingParam]),
        !!outcomes[sec.name],
        !!totalsText(sec),
        (sec.pick || sec.each) && rowsOf(sec).length === 0,
        sec.each && !sec.action && fieldsOf(sec).length === 0 ? rowsOf(sec).length : 0,
      ]),
    ])
  );
  // The title, or the one of its Titles (value=Label) its Title Param picks.
  // A screen with a Menu section names the business, and the menu's
  // section open.
  const screenTitle = () => {
    const picked = spec.titleParam ? words(spec.titles).map((w) => w.split('=')).find(([v]) => v === values[spec.titleParam])?.[1] : undefined;
    const title = t(picked ? picked.replace(/_/g, ' ') : (spec.title ?? ''));
    const menuSec = sections.find((x) => x.menu);
    if (!menuSec) return title;
    const open = (menuOf[menuSec.name] ?? []).find((m) => m.key === menuOpen);
    return `${title} \u2014 ${businessName}${open ? ` \u2014 ${t(open.label)}` : ''}`;
  };
  const addingPlaceholder = (sec: Desc, second: boolean) => {
    const raw = second ? sec.memberExtraPlaceholder : adding?.mode === 'group' ? (adding.under ? (sec.subPlaceholder ?? sec.groupPlaceholder) : sec.groupPlaceholder) : adding?.mode === 'sub' ? sec.subMemberPlaceholder : sec.memberPlaceholder;
    return (raw ?? 'New name').replace(/\{(\w+)\}/g, (_, p) => t(String(values[p] ?? '')));
  };
</script>

{#snippet typedRow(label: string, focused: boolean, hint: string, mask: boolean, get: () => string, set: (v: string) => void, s: Stop)}
  <Box flexDirection="row">
    <Box width={28}><Text text={t(label)} color={focused ? brass : inkSoft} /></Box>
    <Box width={34}><TextInput bind:value={get, set} focused={focused} mask={mask ? '*' : undefined} onSubmit={() => typedDone(s)} /></Box>
    <Text text={hint} color={inkSoft} dim />
  </Box>
{/snippet}

{#snippet stopRow(s: Stop)}
  {#if s.kind === 'param' || s.kind === 'field'}
    {@const f = s.f}
    {#if isTyped(f)}
      {@render typedRow(
        f.label ?? f.name,
        isStop(s),
        hintOf(f, s),
        control(f) === 'password',
        () => String((s.kind === 'param' ? values[f.name] : lineFor ? line[f.name] : forms[s.sec.name]?.[f.name]) ?? ''),
        (v) => {
          if (s.kind === 'param') values[f.name] = v;
          else if (lineFor) line[f.name] = v;
          else forms[s.sec.name][f.name] = v;
        },
        s
      )}
    {:else}
      <Box flexDirection="row">
        <Box width={28}><Text text={t(f.label ?? f.name)} color={isStop(s) ? brass : inkSoft} /></Box>
        <Text text={listText(listOf(s), isStop(s), String(valueOf(s) ?? ''))} color={ink} />
      </Box>
    {/if}
  {:else if s.kind === 'record'}
    {@const r = recordOf(s)}
    {@const label = r?.title ?? s.key}
    {@const note = Object.values(r?.cells ?? {}).filter((c) => c && c !== r?.title).join('  ')}
    {#if isTyped(s.f)}
      {@render typedRow(label, isStop(s), `${note} · ${t(s.f.label ?? s.f.name)}`, false, () => String(valueOf(s) ?? ''), (v) => setTyped(s, v), s)}
    {:else}
      <Box flexDirection="row">
        <Box width={28}><Text text={label} color={isStop(s) ? brass : inkSoft} /></Box>
        <Text text={`${listText(listOf(s), isStop(s), String(valueOf(s) ?? ''))}  ${note}`} color={ink} />
      </Box>
    {/if}
  {:else if s.kind === 'uses'}
    {#key usesEntity(s.sec)}
      <TypedLists uses={words(s.sec.uses)} entityName={usesEntity(s.sec)} focused={isStop(s)} onExit={(d) => moveTo(at + d)} onEscape={onBack} />
    {/key}
  {:else if s.kind === 'adding'}
    {@render typedRow(addingPlaceholder(s.sec, s.second), isStop(s), '', false, () => (s.second ? addingExtra : addingText), (v) => (s.second ? (addingExtra = v) : (addingText = v)), s)}
  {:else}
    <Text text={listText(listOf(s), isStop(s))} color={s.kind === 'button' || s.kind === 'lines' || s.kind === 'tiles' ? brass : ink} />
  {/if}
{/snippet}

{#key layout}
<Panel title={screenTitle()} focused>
  <!-- An Intro Html's markup is the web's: its text is shown. -->
  {#if spec.intro}<Text text={spec.introHtml ? t(spec.intro).replace(/<[^>]+>/g, '') : t(spec.intro)} color={inkSoft} />{/if}
  {#if spec.template === 'not-implemented'}
    <!-- A screen not built yet, as the web's NotImplemented shows it. -->
    <Text text={t('NOT IMPLEMENTED CURRENTLY')} color="red" />
    {#if spec.description}<Text text={t(spec.description)} color={ink} />{/if}
    <Text text={t("This screen exists in the original SQL-Ledger. It's shown here as a placeholder in the menu so the full shape of the application is visible — nothing on this page is functional yet.")} color={inkSoft} />
  {/if}
  <Text text={`${businessName}${ledgerName ? ` — ${ledgerName}` : ''}`} color={ink} bold />
  {#if lineFor}
    {@const sec = sections.find((x) => x.name === lineFor)}
    <Text text={`${t('New line')} — ${t(sec?.title ?? spec.title ?? '')}`} color={brass} bold />
    {#each stops as s (stopId(s))}{@render stopRow(s)}{/each}
  {:else}
    {#each stops.filter((x) => x.kind === 'tabs') as s (stopId(s))}<Text text={listText(listOf(s), isStop(s), isStop(s) ? undefined : tab)} color={brass} />{/each}
    {#each params.filter((f) => shown(f)) as f (f.name)}
      {@const s = stopFor((x) => x.kind === 'param' && x.f === f)}
      {#if s}{@render stopRow(s)}{/if}
    {/each}
    {#each stateLines as l (l.label)}<Text text={`${l.label}: ${l.value}`} color={ink} />{/each}
    {#if stateNote}<Text text={stateNote} color={inkSoft} />{/if}
    {#each sections.filter(shown) as sec (sec.name)}
      {#if sec.title}<Text text={t(sec.title)} color={ink} bold />{/if}
      {#if sec.headingParam && values[sec.headingParam]}<Text text={`${sec.headingPrefix ? `${t(sec.headingPrefix)} — ` : ''}${t(String(values[sec.headingParam]))}`} color={ink} bold />{/if}
      {#if sec.intro}<Text text={t(sec.intro)} color={inkSoft} />{/if}
      {#if sec.text}<Text text={t(sec.text)} color={inkSoft} />{/if}
      {#if sec.table}<Text text={tableText(shownTables[sec.name])} color={ink} />{/if}
      {#if outcomes[sec.name]}<Text text={outcomeText(outcomes[sec.name]!)} color={brass} />{/if}
      {#if sec.lines}
        <Text text={linesText(sec)} color={ink} />
        {#if totalsText(sec)}<Text text={totalsText(sec)} color={ink} bold />{/if}
      {/if}
      {#if sec.each && !sec.action && fieldsOf(sec).length === 0 && rowsOf(sec).length > 0}<Text text={rowsOf(sec).map((r) => `  ${r.label}`).join('\n')} color={ink} />{/if}
      {#if (sec.pick || sec.each) && rowsOf(sec).length === 0 && sec.emptyText}<Text text={t(sec.emptyText)} color={inkSoft} dim />{/if}
      {#each stops.filter((x) => x.kind !== 'param' && x.kind !== 'tiles' && 'sec' in x && x.sec === sec) as s (stopId(s))}{@render stopRow(s)}{/each}
      {#if confirmFor === sec.name}<Text text={`${t(sec.confirm)} — ${t('Enter again to confirm, Escape to cancel.')}`} color="red" />{/if}
    {/each}
    {#each stops.filter((x) => x.kind === 'tiles') as s (stopId(s))}{@render stopRow(s)}{/each}
  {/if}
  <Text text={error || done || (busy ? t('Saving') + '…' : '')} color={error ? 'red' : brass} />
  <Text text="Enter next / choose · ↑ previous · I add · Delete remove · Escape back" color={inkSoft} dim />
</Panel>
{/key}
