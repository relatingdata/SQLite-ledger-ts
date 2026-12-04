<script lang="ts">
  // The web front end, as SvelteKit puts it together: its layout
  // (frontend/src/routes/+layout.svelte) around the page the URL names
  // (frontend/src/routes/**/+page.svelte).
  import { Layout, pages } from 'virtual:routes';
  import { location } from './router.svelte.ts';

  type Page = typeof Layout;
  const all = pages as Record<string, Page>;

  // The page for a path: by its exact path, else a route with parameters.
  function match(pathname: string): { page: Page; params: Record<string, string> } | null {
    const path = pathname.replace(/\/$/, '') || '/';
    if (all[path]) return { page: all[path], params: {} };
    for (const [pattern, page] of Object.entries(all)) {
      if (!pattern.includes('[')) continue;
      const names: string[] = [];
      const re = new RegExp('^' + pattern.replace(/\[([^\]]+)\]/g, (_, n) => (names.push(n), '([^/]+)')) + '$');
      const m = path.match(re);
      if (m) return { page, params: Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])])) };
    }
    return null;
  }
  const found = $derived(match(location.url.pathname));
  $effect(() => location.setParams(found?.params ?? {}));
</script>

<Layout>
  {#key location.url.pathname + location.url.search}
    {#if found}
      <found.page />
    {/if}
  {/key}
</Layout>
