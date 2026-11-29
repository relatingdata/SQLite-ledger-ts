<script lang="ts">
  import { typedLists } from '$lib/typed-lists';
  import { translations } from '$lib/state.svelte';
  import TypedList from '$lib/components/TypedList.svelte';

  let { entityName }: { entityName: string } = $props();
  const kind = typedLists.ContactList;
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
    <label class="field-label" for="cp-name-{entityName}">{translations.current['Name'] ?? 'Name'}</label>
    <input
      id="cp-name-{entityName}"
      {@attach (el) => setFirstField(el)}
      value={String(values.name ?? '')}
      oninput={(e) => (values.name = e.currentTarget.value)}
      placeholder="e.g. Jordan Reyes, or Help Desk"
    />
    <div class="row-2">
      <input value={String(values.phone ?? '')} oninput={(e) => (values.phone = e.currentTarget.value)} placeholder={translations.current['Phone'] ?? 'Phone'} />
      <input value={String(values.email ?? '')} oninput={(e) => (values.email = e.currentTarget.value)} placeholder={translations.current['Email (optional)'] ?? 'Email (optional)'} />
    </div>
  {/snippet}
  {#snippet display(p)}
    <div>{p.name ? (translations.current[p.name] ?? p.name) : ''}</div>
    {#if p.phone}<div>{p.phone}</div>{/if}
    {#if p.email}<div>{p.email}</div>{/if}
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
</style>
