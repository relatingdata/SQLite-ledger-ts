<script lang="ts" module>
  export type MenuScreenKey = 'business-structure' | 'payment' | 'customers';

  // Which real menu-link hrefs this TUI actually knows how to open —
  // matched on href (the real, stable, hand-authored route path),
  // never on `key` (a generated identifier with no stability
  // guarantee). Every other real, live link is still shown; it just
  // reports it isn't wired up yet rather than vanishing.
  const KNOWN_SCREENS: Record<string, MenuScreenKey> = {
    '/setup/business-structure': 'business-structure',
    '/arap/ap-payment': 'payment',
    '/contacts?focus=customers': 'customers',
  };
</script>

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
  // application/application.entities) opens it; KNOWN_SCREENS are the
  // hand-written ones still to be described there (docs/tui-design.md).
  let {
    businessName,
    onOpenScreen,
    onOpenGenerated,
  }: { businessName: string; onOpenScreen: (screen: MenuScreenKey) => void; onOpenGenerated: (route: string) => void } = $props();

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
        const known = link ? KNOWN_SCREENS[link.href] : undefined;
        if (link && generatedScreens[link.href]) {
          onOpenGenerated(link.href);
        } else if (known) {
          onOpenScreen(known);
        } else {
          notice = `"${link?.label}" is a real, live menu entry — this TUI just doesn't have that screen built yet.`;
        }
      }}
    />
    {#if notice}<Text text={notice} color={inkSoft} />{/if}
    <Text text="↑/↓ move · Enter open · Escape back to sections" color={inkSoft} dim />
  </Panel>
{/if}
