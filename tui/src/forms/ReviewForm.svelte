<!--
  The TUI's form for the review template (generator/src/app-svelte.lfe's
  `review`): the screen's shared fields, then each section's fields and
  its button proposing what it would post (the runtime's `proposals`),
  then that proposal, Rejected or Accepted (`accepts`), and what
  accepting did. The spec is the screen's description (app-sveltui.lfe).

  Stops: each field, each section's button; on a proposal, Reject and
  the Accept button. Enter moves to the next (on a list or a button,
  chooses or presses it), Up to the previous, Escape goes back. A typed
  field left blank keeps its default. A field with When Empty is shown
  while that field is empty. Changing a field drops the proposals.
-->
<script lang="ts">
  import { Box, Text } from 'sveltui';
  import { keyboard } from 'sveltui';
  import { onDestroy } from 'svelte';
  import { translations } from '$lib/state.svelte';
  import { todayIsoDate } from '$lib/format';
  import { accepts, proposals, reactions, sources, type Choice, type Outcome, type Proposal, type Values } from '$lib/screen-runtime';
  import Panel from '../components/Panel.svelte';
  import TextInput from '../components/TextInput.svelte';
  import { brass, ink, inkSoft } from '../theme.ts';

  type Desc = Record<string, string> & { things?: Desc[] };
  let { spec, businessName, ledgerName, onBack }: { spec: Desc; businessName: string; ledgerName: string; onBack: () => void } = $props();

  const t = (word: string) => translations.current[word] ?? word;
  const context = () => ({ business: businessName, ledger: ledgerName, party: '' });
  const message = (e: unknown) => (e instanceof Error ? e.message : t('Could not complete.'));
  // svelte-ignore state_referenced_locally
  const things = spec.things ?? [];
  const shared = things.filter((d) => d.kind === 'Field');
  const sections = things.filter((d) => d.kind === 'Section');
  const fieldsOf = (sec: Desc) => (sec.things ?? []).filter((d) => d.kind === 'Field');
  const all = [...shared, ...sections.flatMap(fieldsOf)];
  const isTyped = (f: Desc) => (f.control ?? 'text') !== 'select';

  let values: Values = $state(Object.fromEntries(all.map((f) => [f.name, f.control === 'date' && f.default === 'today' ? todayIsoDate() : (f.default ?? '')])));
  let choices: Record<string, Choice[]> = $state({});
  let proposed: Record<string, Proposal | null> = $state({});
  let outcome: Record<string, Outcome | null> = $state({});
  let failed: Record<string, string> = $state({});
  let busy = $state(false);

  // The choices, again after anything is posted; a select with no empty
  // choice always holds one of its choices.
  async function load() {
    for (const f of all.filter((f) => f.choices)) {
      try {
        choices[f.name] = await sources[f.choices](businessName, ledgerName);
      } catch {
        choices[f.name] = [];
      }
      const list = choices[f.name];
      if (f.empty === undefined && list.length > 0 && !list.some((c) => c.value === values[f.name])) values[f.name] = list[0].value;
    }
  }
  void load();

  function changed() {
    proposed = {};
    outcome = {};
    failed = {};
  }
  async function set(f: Desc, v: string) {
    values[f.name] = v;
    changed();
    if (f.reacts) {
      try {
        const patch = await reactions[f.reacts](context(), { ...values });
        for (const [name, value] of Object.entries(patch.values ?? {})) values[name] = value;
      } catch {
        /* nothing changes */
      }
    }
  }
  async function propose(sec: Desc) {
    changed();
    busy = true;
    try {
      proposed[sec.name] = await proposals[sec.propose](context(), { ...values });
    } catch (e) {
      failed[sec.name] = message(e);
    } finally {
      busy = false;
    }
    await load();
  }
  async function accept(sec: Desc) {
    const proposal = proposed[sec.name];
    if (!proposal) return;
    busy = true;
    failed[sec.name] = '';
    try {
      outcome[sec.name] = await accepts[sec.accept](context(), { ...values }, proposal);
      proposed[sec.name] = null;
    } catch (e) {
      failed[sec.name] = message(e);
    } finally {
      busy = false;
    }
    await load();
  }

  // --- stops -----------------------------------------------------------------
  type Stop = { kind: 'field'; f: Desc } | { kind: 'propose'; sec: Desc } | { kind: 'reject'; sec: Desc } | { kind: 'accept'; sec: Desc };
  const shown = (f: Desc) => !f.whenEmpty || !values[f.whenEmpty];
  const sectionStops = (sec: Desc): Stop[] => [
    ...fieldsOf(sec).filter(shown).map((f) => ({ kind: 'field' as const, f })),
    ...(proposed[sec.name] ? [{ kind: 'reject' as const, sec }, { kind: 'accept' as const, sec }] : [{ kind: 'propose' as const, sec }]),
  ];
  const stops = $derived<Stop[]>([...shared.filter(shown).map((f) => ({ kind: 'field' as const, f })), ...sections.flatMap(sectionStops)]);
  const stopId = (s: Stop) => `${s.kind}:${s.kind === 'field' ? s.f.name : s.sec.name}`;
  let focusedId = $state('');
  const at = $derived(Math.max(0, stops.findIndex((s) => stopId(s) === focusedId)));
  const stop = $derived(stops[at]);
  const isStop = (s: Stop) => stop !== undefined && stopId(stop) === stopId(s);
  let highlighted = $state(0);
  const listOf = (f: Desc): Choice[] => [...(f.empty !== undefined ? [{ value: '', label: f.empty }] : []), ...(choices[f.name] ?? [])];
  function moveTo(next: number) {
    const s = stops[Math.max(0, Math.min(next, stops.length - 1))];
    if (!s) return;
    focusedId = stopId(s);
    highlighted = s.kind === 'field' && !isTyped(s.f) ? Math.max(0, listOf(s.f).findIndex((c) => c.value === values[s.f.name])) : 0;
  }
  moveTo(0);

  // A typed field: what is typed, its value when left blank.
  let typed: Record<string, string> = $state(Object.fromEntries(all.filter(isTyped).map((f) => [f.name, ''])));
  function typedDone(f: Desc) {
    const v = typed[f.name] ?? '';
    if (v !== '') void set(f, v);
    typed[f.name] = '';
    moveTo(at + 1);
  }

  const unsubscribe = keyboard.on((event) => {
    if (event.key === 'Escape') {
      onBack();
      return true;
    }
    const s = stop;
    if (!s || busy) return false;
    const onList = s.kind === 'field' && !isTyped(s.f);
    if (event.key === 'ArrowUp') {
      if (onList && highlighted > 0) highlighted--;
      else moveTo(at - 1);
      return true;
    }
    if (event.key === 'ArrowDown') {
      if (onList && highlighted < listOf(s.f).length - 1) highlighted++;
      else moveTo(at + 1);
      return true;
    }
    if (event.key !== 'Enter' || (s.kind === 'field' && isTyped(s.f))) return false;
    queueMicrotask(async () => {
      if (s.kind === 'field') {
        const c = listOf(s.f)[highlighted];
        if (c) await set(s.f, c.value);
        moveTo(at + 1);
      } else if (s.kind === 'propose') await propose(s.sec);
      else if (s.kind === 'reject') {
        proposed[s.sec.name] = null;
        failed[s.sec.name] = '';
      } else await accept(s.sec);
    });
    return true;
  });
  onDestroy(unsubscribe);

  const proposalText = (p: Proposal) => {
    const width = Math.max(t('Account').length, ...p.rows.map((r) => r.account.length));
    const num = Math.max(t('Debit').length, t('Credit').length, ...p.rows.flatMap((r) => [r.debit.length, r.credit.length]));
    const line = (a: string, d: string, c: string) => `  ${a.padEnd(width)}  ${d.padStart(num)}  ${c.padStart(num)}`.trimEnd();
    return [
      line(t('Account'), t('Debit'), t('Credit')),
      ...p.rows.map((r) => line(r.account, r.debit, r.credit)),
      ...(p.summary ?? []).map((l) => `${l.label}: ${l.value}`),
      ...(p.lists ?? []).flatMap((l) => [l.heading, ...l.items.map((i) => `  ${i}`)]),
    ].join('\n');
  };
  const outcomeText = (o: Outcome) =>
    [o.title, ...o.lines.map((l) => `${l.label}: ${l.value}`), ...(o.lists ?? []).flatMap((l) => [l.heading, ...l.items.map((i) => `  ${i}`)]), ...(o.note ? [o.note] : [])].join('\n');
  const listText = (f: Desc) =>
    stop?.kind === 'field' && stop.f === f
      ? listOf(f).map((c, i) => `${i === highlighted ? '❯ ' : '  '}${t(c.label)}`).join('\n')
      : t(listOf(f).find((c) => c.value === values[f.name])?.label ?? values[f.name] ?? '');
  // Rows come and go with the proposals: the Panel is drawn again whole
  // whenever they do (docs/tui-design.md, "Running on Svelte 5.56").
  const layout = $derived(JSON.stringify([stops.map(stopId), Object.keys(proposed).filter((k) => proposed[k]), Object.keys(outcome).filter((k) => outcome[k]), failed, busy]));
</script>

{#snippet fieldRow(f: Desc)}
  {@const s = stops.find((x) => x.kind === 'field' && x.f === f)}
  <Box flexDirection="row">
    <Box width={28}><Text text={t(f.label ?? f.name)} color={s && isStop(s) ? brass : inkSoft} /></Box>
    {#if isTyped(f)}
      <Box width={24}><TextInput bind:value={typed[f.name]} focused={!!s && isStop(s)} onSubmit={() => typedDone(f)} /></Box>
      <Text text={values[f.name] ? `${t('blank keeps')} ${values[f.name]}` : t(f.placeholder ?? '')} color={inkSoft} dim />
    {:else}
      <Text text={listText(f)} color={ink} />
    {/if}
  </Box>
{/snippet}

{#key layout}
  <Panel title={t(spec.title ?? '')} focused>
    {#if spec.intro}<Text text={t(spec.intro)} color={inkSoft} />{/if}
    {#if spec.introNote}<Text text={t(spec.introNote)} color={inkSoft} />{/if}
    <Text text={`${businessName} — ${ledgerName}`} color={ink} bold />
    {#each shared.filter(shown) as f (f.name)}{@render fieldRow(f)}{/each}
    {#each sections as sec (sec.name)}
      <Text text={t(sec.title ?? '')} color={brass} bold />
      {#if sec.intro}<Text text={t(sec.intro)} color={inkSoft} />{/if}
      {#each fieldsOf(sec).filter(shown) as f (f.name)}{@render fieldRow(f)}{/each}
      {#if proposed[sec.name]}
        <Text text={t(sec.proposalTitle ?? '')} color={ink} bold />
        <Text text={proposalText(proposed[sec.name]!)} color={ink} />
        <Text text={`${stops.some((s) => s.kind === 'reject' && s.sec === sec && isStop(s)) ? '❯ ' : '  '}${t('Reject')}`} color={ink} />
        <Text text={`${stops.some((s) => s.kind === 'accept' && s.sec === sec && isStop(s)) ? '❯ ' : '  '}${t(sec.acceptLabel ?? '')}`} color={ink} />
      {:else}
        {#if sec.hint && !outcome[sec.name]}<Text text={t(sec.hint)} color={inkSoft} />{/if}
        <Text text={`${stops.some((s) => s.kind === 'propose' && s.sec === sec && isStop(s)) ? '❯ ' : '  '}${busy ? t('Loading') + '…' : t(sec.proposeLabel ?? '')}`} color={ink} />
      {/if}
      {#if outcome[sec.name]}<Text text={outcomeText(outcome[sec.name]!)} color={brass} />{/if}
      {#if failed[sec.name]}<Text text={failed[sec.name]} color="red" />{/if}
    {/each}
    <Text text="Enter next / choose · ↑ previous · a blank field keeps its default · Escape back to menu" color={inkSoft} dim />
  </Panel>
{/key}
