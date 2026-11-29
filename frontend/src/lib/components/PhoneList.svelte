<script lang="ts">
  import { typedLists } from '$lib/typed-lists';
  import { translations } from '$lib/state.svelte';
  import TypedList from '$lib/components/TypedList.svelte';

  let { entityName }: { entityName: string } = $props();
  const kind = typedLists.PhoneList;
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
    <input
      {@attach (el) => setFirstField(el)}
      value={String(values.number ?? '')}
      oninput={(e) => (values.number = e.currentTarget.value)}
      type="tel"
      placeholder={translations.current['Number'] ?? 'Number'}
    />
    <input
      value={String(values.businessName ?? '')}
      oninput={(e) => (values.businessName = e.currentTarget.value)}
      placeholder="Business / company name (optional)"
    />
  {/snippet}
  {#snippet display(p)}
    {#if p.business_name}<strong>{p.business_name}</strong> — {/if}{p.phone}
  {/snippet}
</TypedList>
