<!--
  The TUI's form for the report template: what the web's report
  template (generator/src/app-svelte.lfe) writes as a page, drawn from
  the spec the TUI template (app-sveltui.lfe) writes for the same
  screen. The report itself comes from the web's
  frontend/src/lib/screen-runtime.ts (`reports`), reloaded whenever a
  parameter changes.

  The parameters are stops, in the description's order (Control=ledger
  chooses the ledger); Enter moves to the next (on a list: chooses the
  highlighted entry), Up to the previous; Escape goes back. A typed
  parameter left blank keeps its default. The report is drawn as text,
  every line of a tree shown, its columns stacked one above the other.
  A report with Commands lists each row's commands after it (those the
  row's status is offered for); Enter runs the one highlighted and the
  report loads again. A drillable report's input cells (Inventory
  Listing's levels) are listed after that: Enter edits the one
  highlighted, Enter again saves it (blank keeps it), Escape stops.
-->
<script lang="ts" module>
  import type { FieldSpec } from './TransactionForm.svelte';
  export interface EntrySpec {
    name: string;
    label: string;
    control: string;
    table?: string;
  }
  export interface ReportSpec {
    title: string;
    intro?: string;
    introName?: string;
    report: string;
    emptyText?: string;
    commandFailText?: string;
    fields: FieldSpec[];
    entries: EntrySpec[];
    /** What can be done to a row: the command, its label, and the row
     * statuses it is offered for (any, when empty). */
    commands: { command: string; label: string; when: string }[];
  }
</script>

<script lang="ts">
  import { Box, Text } from 'sveltui';
  import { keyboard } from 'sveltui';
  import { onDestroy } from 'svelte';
  import { translations } from '$lib/state.svelte';
  import { ApiError, getLedgers, asBusinessName } from '$lib/api';
  import { todayIsoDate } from '$lib/format';
  import { reports, sources, filters, reactions, commands, type Choice, type Patch, type Report, type ReportGroup, type ReportSection, type ReportRow } from '$lib/screen-runtime';
  import Panel from '../components/Panel.svelte';
  import TextInput from '../components/TextInput.svelte';
  import { brass, ink, inkSoft } from '../theme.ts';

  let { spec, businessName, ledgerName, onBack }: { spec: ReportSpec; businessName: string; ledgerName: string; onBack: () => void } = $props();

  const t = (word: string) => translations.current[word] ?? word;
  const typedControls = new Set(['text', 'date', 'percent', 'number', 'quantity', 'amount']);
  const isTyped = (control: string) => typedControls.has(control);

  const defaultOf = (f: FieldSpec): string => {
    if (f.control === 'date') return f.default === 'today' ? todayIsoDate() : '';
    if (f.default === undefined || f.default === 'first') return '';
    return f.default;
  };
  let ledger = $state(ledgerName);
  let ledgers: Choice[] = $state([{ value: ledgerName, label: ledgerName }]);
  let typed: Record<string, string> = $state(Object.fromEntries(spec.fields.filter((f) => isTyped(f.control)).map((f) => [f.name, ''])));
  let chosen: Record<string, string> = $state(Object.fromEntries(spec.fields.filter((f) => !isTyped(f.control) && f.control !== 'ledger').map((f) => [f.name, defaultOf(f)])));
  let loaded: Record<string, Choice[]> = $state({});
  const values = $derived(
    Object.fromEntries(
      spec.fields.filter((f) => f.control !== 'ledger').map((f) => [f.name, isTyped(f.control) ? typed[f.name] || defaultOf(f) : chosen[f.name] ?? ''])
    ) as Record<string, string>
  );

  getLedgers(asBusinessName(businessName))
    .then((rows) => (ledgers = rows.map((l) => ({ value: l.name, label: l.name }))))
    .catch(() => {});
  for (const f of spec.fields.filter((f) => f.choices)) {
    sources[f.choices!](businessName, ledgerName)
      .then((rows) => {
        loaded[f.name] = rows;
        if (f.default === 'first' && !chosen[f.name] && rows.length > 0) chosen[f.name] = rows[0].value;
      })
      .catch(() => {});
  }
  const choicesOf = (f: FieldSpec): Choice[] => {
    if (f.control === 'ledger') return ledgers;
    const all = f.options ? f.options.map(([value, label]) => ({ value, label })) : loaded[f.name] ?? [];
    const shown = f.filter ? filters[f.filter](all, values) : all;
    return f.empty !== undefined && f.empty !== '' ? [{ value: '', label: f.empty }, ...shown] : shown;
  };
  const valueOf = (f: FieldSpec) => (f.control === 'ledger' ? ledger : values[f.name]);
  // A choice in a group shows its group ("Division › South Australia").
  const labelOf = (c: Choice) => (c.group && c.value !== c.group ? `${t(c.group)} › ${t(c.label)}` : t(c.label));

  // A field that Reacts runs its reaction whenever its value changes.
  const apply = (patch: Patch) => {
    for (const [name, value] of Object.entries(patch.values ?? {})) {
      if (name in typed) typed[name] = value;
      else chosen[name] = value;
    }
  };
  for (const f of spec.fields.filter((f) => f.reacts)) {
    let last = '';
    $effect(() => {
      const now = values[f.name] ?? '';
      if (now === last) return;
      last = now;
      reactions[f.reacts!]({ business: businessName, ledger, party: '' }, { ...values }).then(apply).catch(() => {});
    });
  }

  // --- the report -----------------------------------------------------------
  let report: Report | null = $state(null);
  let loading = $state(true);
  let error = $state('');
  let message = $state('');
  let latest = 0;
  // A command run reloads the report.
  let reloads = $state(0);
  $effect(() => {
    void reloads;
    const parameters = { ...values };
    const forLedger = ledger;
    const request = ++latest;
    loading = true;
    reports[spec.report]({ business: businessName, ledger: forLedger, party: '' }, parameters)
      .then((result) => { if (request === latest) { report = result; error = ''; } })
      .catch((e) => { if (request === latest) error = e instanceof ApiError ? e.message : 'Failed to load.'; })
      .finally(() => { if (request === latest) loading = false; });
  });

  const tableOf = (group: ReportGroup) => spec.entries.filter((e) => (e.table ?? '') === (group.table ?? ''));
  function groupText(group: ReportGroup, entries: EntrySpec[] = tableOf(group)): string {
    const cellOf = (row: { depth: number; cells: Record<string, string> }, e: EntrySpec) =>
      e.control === 'tree' ? `${'  '.repeat(row.depth)}${row.cells[e.name] ?? ''}` : row.cells[e.name] ?? '';
    const head = entries.map((e) => t(group.labels?.[e.name] ?? e.label));
    const body = group.rows.map((r) => entries.map((e) => cellOf(r, e)));
    const foot = group.footer ? entries.map((e) => group.footer![e.name] ?? '') : null;
    const all = [head, ...body, ...(foot ? [foot] : [])];
    const widths = entries.map((_, i) => Math.max(...all.map((r) => r[i].length)));
    const line = (r: string[]) => r.map((c, i) => (entries[i].control === 'amount' ? c.padStart(widths[i]) : c.padEnd(widths[i]))).join('  ').trimEnd();
    return [
      ...(group.title ? [`${group.title}${group.warn ? ` ⚠ ${group.warn}` : ''}`] : []),
      ...(group.meta ?? []).map((m) => `${m.label}: ${m.value}`),
      ...(head.some((h) => h) ? [line(head)] : []),
      ...(body.length > 0 ? body.map(line) : [t(spec.emptyText ?? 'None')]),
      ...(foot ? [line(foot)] : []),
    ].join('\n');
  }
  // A drillable report's sections, every one shown open, indented; each
  // table has an account (a tree), its debit and its credit.
  const STATEMENT: EntrySpec[] = [
    { name: 'name', label: '', control: 'tree' },
    { name: 'debit', label: 'Debit', control: 'amount' },
    { name: 'credit', label: 'Credit', control: 'amount' },
  ];
  function sectionText(section: ReportSection, depth = 0): string {
    const pad = '  '.repeat(depth);
    const table = section.rows.length > 0 ? groupText({ title: '', rows: section.rows }, section.columns ? section.columns.map((c, i) => ({ name: c.name, label: c.label, control: i === 0 ? 'tree' : c.numeric ? 'amount' : 'text' })) : STATEMENT).split('\n').map((l) => pad + '  ' + l) : [];
    const head = [section.name, section.detail, ...(section.tags ?? []).map((tag) => tag.text)].filter(Boolean).join('  ');
    return [`${pad}${head.padEnd(40 - pad.length)}${[section.figure, ...(section.figures ?? [])].map((f) => f.padStart(14)).join('')}`, ...table, ...section.children.map((c) => sectionText(c, depth + 1))].join('\n');
  }
  const reportText = $derived(
    error
      ? ''
      : !report
        ? t('Loading') + '…'
        : report.sections
          ? report.sections.length === 0
            ? t(spec.emptyText ?? 'None')
            : [businessName, ...report.sections.map((sec) => sectionText(sec)), ...(report.grandTotal ? [`${report.grandTotal.label}  ${report.grandTotal.value}`] : [])].join('\n')
        : report.columns.every((c) => c.groups.length === 0)
          ? t(spec.emptyText ?? 'None')
          : report.columns
              .map((c) => [...c.groups.map((g) => groupText(g)), ...(c.summary ? [`${c.summary.label}  ${c.summary.value}`] : [])].join('\n\n'))
              .join('\n\n')
  );
  const statusText = $derived([report?.status?.text, report?.note].filter(Boolean).join('\n'));
  const introText = $derived(
    (report?.intro ?? t(spec.intro ?? '')).replace('{NAME}', spec.introName === 'ledger' ? ledger : businessName)
  );

  // A report with Commands: each row's commands (those its status is
  // offered for), a list after the parameters; Enter runs one.
  const commandRows = $derived(
    (report?.columns ?? []).flatMap((c) => c.groups).flatMap((g) =>
      g.rows.flatMap((row) =>
        spec.commands
          .filter((cmd) => !cmd.when || cmd.when.split(' ').includes(row.cells.status ?? ''))
          .map((cmd) => ({ row, cmd, label: `${spec.entries.slice(0, 2).map((e) => row.cells[e.name] ?? '').join('  ')} \u2014 ${t(cmd.label)}` })),
      ),
    ),
  );
  async function runCommand(i: number) {
    const chosenRow = commandRows[i];
    if (!chosenRow) return;
    error = '';
    message = '';
    try {
      message = await commands[chosenRow.cmd.command]({ business: businessName, ledger, party: '' }, chosenRow.row.cells);
      reloads++;
    } catch (e) {
      error = e instanceof ApiError ? e.message : t(spec.commandFailText ?? 'Could not update this record.');
    }
  }

  // --- stops ------------------------------------------------------------------
  // The parameters, then (with Commands) the rows' commands.
  // A drillable report's input cells (an `input` column of a section that
  // saves): each row's, a list after the report; Enter edits one, typed
  // keys change it, Enter saves it (blank keeps it), Escape stops.
  const editCells = $derived.by(() => {
    const out: { section: ReportSection; row: ReportRow; column: string; label: string }[] = [];
    const walk = (sec: ReportSection) => {
      const inputs = sec.save ? (sec.columns ?? []).filter((c) => c.input) : [];
      for (const row of sec.rows) for (const c of inputs) out.push({ section: sec, row, column: c.name, label: `${sec.name} / ${row.cells[sec.columns![0].name] ?? ''} \u2014 ${c.label}` });
      sec.children.forEach(walk);
    };
    (report?.sections ?? []).forEach(walk);
    return out;
  });
  let editing: { i: number; text: string } | null = $state(null);
  async function saveCell(i: number, text: string) {
    const cell = editCells[i];
    if (!cell || text === '') return;
    error = '';
    message = '';
    try {
      await cell.section.save!(cell.row, { ...cell.row.cells, [cell.column]: text });
      reloads++;
    } catch (e) {
      error = e instanceof Error ? e.message : t('Could not save.');
    }
  }

  // --- stops ------------------------------------------------------------------
  // The parameters, then (with Commands) the rows' commands, then (with
  // input cells) the cells.
  const commandStop = $derived(spec.commands.length > 0 ? spec.fields.length : -1);
  const editStop = $derived(editCells.length > 0 ? spec.fields.length + (spec.commands.length > 0 ? 1 : 0) : -1);
  const stopCount = $derived(spec.fields.length + (spec.commands.length > 0 ? 1 : 0) + (editCells.length > 0 ? 1 : 0));
  let at = $state(0);
  let highlighted = $state(0);
  const onCommands = $derived(at === commandStop);
  const onEdits = $derived(at === editStop);
  const stop = $derived(at >= spec.fields.length ? undefined : spec.fields[Math.min(at, spec.fields.length - 1)]);
  function moveTo(next: number) {
    at = Math.max(0, Math.min(next, stopCount - 1));
    editing = null;
    const f = spec.fields[at];
    if (!f) {
      highlighted = 0;
      return; // the commands, the cells, or a report with no parameters
    }
    highlighted = Math.max(0, choicesOf(f).findIndex((c) => c.value === valueOf(f)));
  }
  moveTo(0);

  const unsubscribe = keyboard.on((event) => {
    if (editing) {
      const e = editing;
      if (event.key === 'Escape') editing = null;
      else if (event.key === 'Enter') {
        editing = null;
        queueMicrotask(() => void saveCell(e.i, e.text.trim()));
      } else if (event.key === 'Backspace') e.text = e.text.slice(0, -1);
      else if (event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) e.text += event.key;
      else return false;
      return true;
    }
    if (event.key === 'Escape') { onBack(); return true; }
    if (onCommands || onEdits) {
      const count = onCommands ? commandRows.length : editCells.length;
      if (event.key === 'ArrowUp') {
        if (highlighted > 0) highlighted--;
        else moveTo(at - 1);
        return true;
      }
      if (event.key === 'ArrowDown') {
        if (highlighted < count - 1) highlighted++;
        else if (at < stopCount - 1) moveTo(at + 1);
        return true;
      }
      if (event.key === 'Enter') {
        const i = highlighted;
        if (onCommands) queueMicrotask(() => void runCommand(i));
        else editing = { i, text: '' };
        return true;
      }
      return false;
    }
    if (!stop) return false;
    const onList = !isTyped(stop.control);
    const list = onList ? choicesOf(stop) : [];
    if (event.key === 'ArrowUp') {
      if (onList && highlighted > 0) highlighted--;
      else moveTo(at - 1);
      return true;
    }
    if (event.key === 'ArrowDown') {
      if (onList && highlighted < list.length - 1) highlighted++;
      else if (!onList) moveTo(at + 1);
      return true;
    }
    if (onList && event.key === 'Enter') {
      const choice = list[highlighted];
      if (choice) {
        if (stop.control === 'ledger') ledger = choice.value;
        else chosen[stop.name] = choice.value;
      }
      moveTo(at + 1);
      return true;
    }
    return false;
  });
  onDestroy(unsubscribe);

  const listText = (f: FieldSpec) =>
    stop === f
      ? choicesOf(f).map((c, i) => `${i === highlighted ? '❯ ' : '  '}${labelOf(c)}`).join('\n')
      : (() => { const c = choicesOf(f).find((c) => c.value === valueOf(f)); return c ? labelOf(c) : t(valueOf(f) ?? ''); })();
  const hint = (f: FieldSpec) => (defaultOf(f) ? `${t('blank keeps')} ${defaultOf(f)}` : f.control === 'date' ? t('blank: all time') : '');
</script>

<Panel title={report?.title ?? t(spec.title)} focused>
  <Text text={introText} color={inkSoft} />
  {#each spec.fields as f (f.name)}
    <Box flexDirection="row">
      <Box width={20}><Text text={t(f.label)} color={stop === f ? brass : inkSoft} /></Box>
      {#if isTyped(f.control)}
        <Box width={24}><TextInput bind:value={typed[f.name]} focused={stop === f} onSubmit={() => moveTo(at + 1)} /></Box>
        <Text text={hint(f)} color={inkSoft} dim />
      {:else}
        <Text text={listText(f)} color={ink} />
      {/if}
    </Box>
  {/each}
  <Text text={reportText} color={ink} />
  <!-- Always drawn (empty when nothing to show): an element added inside
       the mounted Panel would draw blank (docs/tui-design.md). -->
  <Text text={commandRows.map((r, i) => `${onCommands && i === highlighted ? '❯ ' : '  '}${r.label}`).join('\n')} color={onCommands ? brass : ink} />
  <Text text={editCells.map((c, i) => `${onEdits && i === highlighted ? '❯ ' : '  '}${c.label}: ${editing && editing.i === i ? `${editing.text}▌` : (c.row.cells[c.column] ?? '')}`).join('\n')} color={onEdits ? brass : ink} />
  <Text text={message} color={brass} />
  <Text text={error || statusText || (loading && report ? t('Loading') + '…' : '')} color={error ? 'red' : brass} bold />
  <Text text="Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu" color={inkSoft} dim />
</Panel>
