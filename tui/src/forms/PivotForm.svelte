<!--
  The TUI's form for the pivot template (generator/src/app-svelte.lfe's
  `pivot`): the screen's date fields, the axis of its rows and of its
  columns (any of the business's axes, or Consolidated for the columns),
  then the pivot itself from the web's own `cube` and `measureValues`
  (frontend/src/lib/screen-runtime.ts): each row's value, under it each
  column's value with every measure, the row's total, and the grand
  total of the summary measures. The spec is the screen's description.

  Stops: each date field (blank keeps all time), Rows, Columns. Enter
  moves to the next (on a list: chooses the highlighted axis), Up to
  the previous, Escape goes back.
-->
<script lang="ts">
  import { Box, Text } from 'sveltui';
  import { keyboard } from 'sveltui';
  import { onDestroy } from 'svelte';
  import { auth, translations } from '$lib/state.svelte';
  import { formatAmount, todayIsoDate } from '$lib/format';
  import { cube, loadAxes, measureValues, type Axes, type Measure, type MeasureDef, type PivotCell } from '$lib/screen-runtime';
  import Panel from '../components/Panel.svelte';
  import TextInput from '../components/TextInput.svelte';
  import { brass, ink, inkSoft } from '../theme.ts';

  type Desc = Record<string, string> & { things?: Desc[] };
  let { spec, businessName, ledgerName, onBack }: { spec: Desc; businessName: string; ledgerName: string; onBack: () => void } = $props();

  const t = (word: string) => translations.current[word] ?? word;
  // svelte-ignore state_referenced_locally
  const things = spec.things ?? [];
  const fields = things.filter((d) => d.kind === 'Field');
  const entries = things.filter((d) => d.kind === 'Entry');
  const defs: MeasureDef[] = entries.map((e) => ({ name: e.name, ...(e.source ? { source: e.source } : {}), ...(e.formula ? { formula: e.formula } : {}) }));
  const measures: Measure[] = entries.map((e) => ({ name: e.name, label: e.label ?? '', format: (e.control ?? 'amount') as Measure['format'], summary: e.summary === 'yes' }));
  const context = () => ({ business: businessName, ledger: ledgerName, party: '' });

  let values: Record<string, string> = $state(Object.fromEntries(fields.map((f) => [f.name, f.default === 'today' ? todayIsoDate() : (f.default ?? '')])));
  let typed: Record<string, string> = $state(Object.fromEntries(fields.map((f) => [f.name, ''])));
  // svelte-ignore state_referenced_locally
  let rowAxis = $state(spec.rowAxis ?? 'Item');
  // svelte-ignore state_referenced_locally
  let colAxis = $state(spec.columnAxis ?? 'Consolidated');
  let axes: Axes | null = $state(null);
  let cells: PivotCell[] = $state([]);
  let loading = $state(true);
  let error = $state('');
  let latest = 0;
  loadAxes(context()).then((a) => (axes = a)).catch(() => (axes = { groups: [['Item'], ['Location']], values: {} }));
  $effect(() => {
    const v = { ...values };
    const rows = rowAxis;
    const cols = colAxis;
    if (!axes) return;
    const request = ++latest;
    loading = true;
    cube(context(), v, rows, cols, defs)
      .then((result) => { if (request === latest) { cells = result; error = ''; } })
      .catch((e) => { if (request === latest) error = e instanceof Error ? e.message : 'Failed to load.'; })
      .finally(() => { if (request === latest) loading = false; });
  });

  const allAxes = $derived((axes?.groups ?? []).flat());
  const rowChoices = $derived(allAxes.filter((a) => a !== colAxis));
  const colChoices = $derived(['Consolidated', ...allAxes.filter((a) => a !== rowAxis)]);

  // --- the pivot as text --------------------------------------------------------
  function show(value: number | null | undefined, format: Measure['format']): string {
    if (value == null) return '—';
    if (format === 'percent') return `${value.toFixed(1)}%`;
    if (format === 'quantity') return (Math.round(value * 100) / 100).toLocaleString();
    return formatAmount(Math.round(value), auth.current?.user.number_format ?? '1 000.00');
  }
  const sum = (of: PivotCell[]) => {
    const total: Record<string, number> = {};
    for (const c of of) for (const [k, v] of Object.entries(c.base)) total[k] = (total[k] ?? 0) + v;
    return total;
  };
  const figures = (base: Record<string, number>, only?: (m: Measure) => boolean) => {
    const d = measureValues(defs, base);
    return measures.filter(only ?? (() => true)).map((m) => `${t(m.label)} ${show(d[m.name], m.format)}`).join('   ');
  };
  const pivotText = $derived.by(() => {
    if (error) return '';
    if (loading && cells.length === 0) return `${t('Loading')}…`;
    if (cells.length === 0) return t(spec.emptyText ?? 'No activity for this combination.');
    const rowKeys = [...new Set(cells.map((c) => c.row))].sort();
    const colKeys = [...new Set(cells.map((c) => c.col))].sort();
    const out = [`${t('Total')}   ${figures(sum(cells), (m) => !!m.summary)}`, ''];
    for (const r of rowKeys) {
      const mine = cells.filter((c) => c.row === r);
      out.push(r);
      if (colKeys.length > 1) for (const c of colKeys) { const cell = mine.find((x) => x.col === c); if (cell) out.push(`  ${c.padEnd(24)} ${figures(cell.base)}`); }
      out.push(`  ${(colKeys.length > 1 ? t('Total') : '').padEnd(24)} ${figures(sum(mine))}`);
    }
    return out.join('\n');
  });

  // --- stops ---------------------------------------------------------------------
  type Stop = { kind: 'field'; f: Desc } | { kind: 'rows' } | { kind: 'cols' };
  const stops: Stop[] = [...fields.map((f) => ({ kind: 'field' as const, f })), { kind: 'rows' }, { kind: 'cols' }];
  let at = $state(0);
  let highlighted = $state(0);
  const stop = $derived(stops[at]);
  const listOf = (s: Stop) => (s.kind === 'rows' ? rowChoices : s.kind === 'cols' ? colChoices : []);
  function moveTo(next: number) {
    at = Math.max(0, Math.min(next, stops.length - 1));
    const s = stops[at];
    highlighted = Math.max(0, listOf(s).indexOf(s.kind === 'rows' ? rowAxis : colAxis));
  }
  moveTo(fields.length);
  function typedDone(f: Desc) {
    if (typed[f.name] !== '') values[f.name] = typed[f.name];
    typed[f.name] = '';
    moveTo(at + 1);
  }

  const unsubscribe = keyboard.on((event) => {
    if (event.key === 'Escape') {
      onBack();
      return true;
    }
    const s = stop;
    const list = listOf(s);
    if (event.key === 'ArrowUp') {
      if (s.kind !== 'field' && highlighted > 0) highlighted--;
      else moveTo(at - 1);
      return true;
    }
    if (event.key === 'ArrowDown') {
      if (s.kind !== 'field' && highlighted < list.length - 1) highlighted++;
      else if (s.kind === 'field') moveTo(at + 1);
      return true;
    }
    if (event.key === 'Enter' && s.kind !== 'field') {
      const axis = list[highlighted];
      if (axis) {
        if (s.kind === 'rows') rowAxis = axis;
        else colAxis = axis;
      }
      moveTo(at + 1);
      return true;
    }
    return false;
  });
  onDestroy(unsubscribe);
  const axisText = (s: Stop, value: string) =>
    stop === s ? listOf(s).map((a, i) => `${i === highlighted ? '❯ ' : '  '}${t(a)}`).join('\n') : t(value);
</script>

<Panel title={t(spec.title ?? '')} focused>
  {#if spec.intro}<Text text={t(spec.intro)} color={inkSoft} />{/if}
  {#each stops as s, i (i)}
    <Box flexDirection="row">
      <Box width={20}><Text text={s.kind === 'field' ? t(s.f.label ?? s.f.name) : t(s.kind === 'rows' ? 'Rows' : 'Columns')} color={stop === s ? brass : inkSoft} /></Box>
      {#if s.kind === 'field'}
        <Box width={24}><TextInput bind:value={typed[s.f.name]} focused={stop === s} onSubmit={() => typedDone(s.f)} /></Box>
        <Text text={values[s.f.name] ? `${t('blank keeps')} ${values[s.f.name]}` : t('blank: all time')} color={inkSoft} dim />
      {:else}
        <Text text={axisText(s, s.kind === 'rows' ? rowAxis : colAxis)} color={ink} />
      {/if}
    </Box>
  {/each}
  <Text text={pivotText} color={ink} />
  <Text text={error} color="red" />
  <Text text="Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu" color={inkSoft} dim />
</Panel>
