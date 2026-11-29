<script lang="ts">
  import { typedLists } from '$lib/typed-lists';
  import { translations } from '$lib/state.svelte';
  import TypedList from '$lib/components/TypedList.svelte';

  let { entityName }: { entityName: string } = $props();
  const kind = typedLists.AddressList;

  // Combined address box, split across address_line1/2 — see docs/pm-frontend-reference.md.
  function combinedLines(a: { address_line1?: string | null; address_line2?: string | null }): string {
    return [a.address_line1, a.address_line2].filter(Boolean).join('\n');
  }
</script>

<!-- What the list loads and saves: $lib/typed-lists (the TUI draws the same list from it). -->
<TypedList
  {entityName}
  kindLabel={kind.kindLabel}
  typeField={kind.typeField}
  emptyText={kind.emptyText}
  newTypePlaceholder={kind.newTypePlaceholder}
  listTypes={kind.listTypes}
  getItems={kind.getItems}
  save={kind.save}
  remove={kind.remove}
  canSave={kind.canSave}
  initialValues={kind.initialValues}
>
  {#snippet form({ values, setFirstField })}
    <label class="field-label" for="addr-business-{entityName}">Business / company name</label>
    <input
      id="addr-business-{entityName}"
      {@attach (el) => setFirstField(el)}
      value={String(values.businessName ?? '')}
      oninput={(e) => (values.businessName = e.currentTarget.value)}
      placeholder="e.g. Acme Pty Ltd — leave blank if this is a personal address"
    />
    <label class="field-label" for="addr-lines-{entityName}">Building &amp; Street Address</label>
    <textarea
      id="addr-lines-{entityName}"
      value={String(values.lines ?? '')}
      oninput={(e) => (values.lines = e.currentTarget.value)}
      rows="2"
      placeholder="e.g. Unit 4, 42 Market Street"
    ></textarea>
    <div class="row-2">
      <input value={String(values.city ?? '')} oninput={(e) => (values.city = e.currentTarget.value)} placeholder={translations.current['City'] ?? 'City'} />
      <input value={String(values.region ?? '')} oninput={(e) => (values.region = e.currentTarget.value)} placeholder="Region / State" />
    </div>
    <div class="row-2">
      <input value={String(values.postal ?? '')} oninput={(e) => (values.postal = e.currentTarget.value)} placeholder={translations.current['Postal code'] ?? 'Postal code'} />
      <input value={String(values.country ?? '')} oninput={(e) => (values.country = e.currentTarget.value)} placeholder={translations.current['Country'] ?? 'Country'} />
    </div>
  {/snippet}
  {#snippet display(a)}
    {#if a.business_name}<div><strong>{a.business_name}</strong></div>{/if}
    {#each combinedLines(a).split('\n') as line}<div>{line}</div>{/each}
    <div>{[a.city, a.region, a.postal_code].filter(Boolean).join(', ')}</div>
    {#if a.country}<div>{a.country}</div>{/if}
  {/snippet}
</TypedList>

<style>
  .field-label {
    font-size: var(--font-size-small);
    color: var(--ink-soft);
    margin-bottom: -0.2rem;
    display: block;
  }
  .row-2 {
    display: flex;
    gap: 0.6rem;
    margin-top: 0.4rem;
  }
  .row-2 > * {
    flex: 1;
  }
  textarea {
    font-family: inherit;
    font-size: var(--font-size-medium);
    padding: 0.3rem 0.4rem;
    border: 1px solid var(--rule);
    border-radius: 4px;
    resize: vertical;
    width: 100%;
  }
</style>
