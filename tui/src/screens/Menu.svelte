<script lang="ts">
  import { Text } from 'sveltui';
  import { generatedScreens } from '../generated/screens.ts';
  import { keyboard } from 'sveltui';
  import { onDestroy } from 'svelte';
  import { ApiError, getMenuTree, type MenuSectionRow } from '../api.ts';
  import Panel from '../components/Panel.svelte';
  import SelectList from '../components/SelectList.svelte';
  import { inkSoft } from '../theme.ts';

  // A link whose route has a generated screen (tui/src/generated, from
  // application/application.entities) opens it.
  let { businessName, onOpenGenerated }: { businessName: string; onOpenGenerated: (route: string) => void } = $props();

  // The session page, as the web's header link to it: another business,
  // ledger or language.
  const SWITCH = '\u0000session';
  const SWITCH_LABEL = 'Switch business, ledger or language';
  let sections: MenuSectionRow[] | null = $state(null);
  let error: string | null = $state(null);
  let activeSection: MenuSectionRow | null = $state(null);
  let notice: string | null = $state(null);

  getMenuTree(businessName)
    .then((rows) => (sections = rows))
    .catch((err) => (error = err instanceof ApiError ? err.message : 'Could not load the menu.'));

  const unsubscribeBack = keyboard.onKey('Escape', () => {
    if (activeSection) activeSection = null;
  });
  onDestroy(unsubscribeBack);

  const selectableLinks = $derived(activeSection ? activeSection.links.filter((l) => !l.isSubheading) : []);
</script>

{#if error}
  <Panel title="Menu"><Text text={error} color="red" /></Panel>
{:else if !sections}
  <Panel title="Menu"><Text text="Loading…" color={inkSoft} /></Panel>
{:else if !activeSection}
  <Panel title={`Menu — ${businessName}`} focused>
    <SelectList
      items={[...sections.map((s) => ({ label: s.label, value: s.key })), { label: SWITCH_LABEL, value: SWITCH }]}
      onSelect={(item) => {
        notice = null;
        if (item.value === SWITCH) onOpenGenerated('/session');
        else activeSection = sections!.find((s) => s.key === item.value) ?? null;
      }}
    />
    {#if notice}<Text text={notice} color={inkSoft} />{/if}
    <Text text="↑/↓ move · Enter open a section · q quit" color={inkSoft} dim />
  </Panel>
{:else}
  <Panel title={`Menu — ${businessName} — ${activeSection.label}`} focused>
    <SelectList
      items={selectableLinks.map((l) => ({ label: l.notImplemented ? `${l.label} (not in the web app yet)` : l.label, value: l.key }))}
      onSelect={(item) => {
        const link = selectableLinks.find((l) => l.key === item.value);
        if (link && generatedScreens[link.href.split('?')[0]]) {
          onOpenGenerated(link.href);
        } else {
          notice = `"${link?.label}" is a real, live menu entry — this TUI just doesn't have that screen built yet.`;
        }
      }}
    />
    {#if notice}<Text text={notice} color={inkSoft} />{/if}
    <Text text="↑/↓ move · Enter open · Escape back to sections" color={inkSoft} dim />
  </Panel>
{/if}
