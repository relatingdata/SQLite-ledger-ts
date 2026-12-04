// $app/stores in the terminal: the page store follows the router's URL
// and the route's parameters, as SvelteKit's does.
import { readable, type Readable } from 'svelte/store';
import { location } from '../router.svelte.ts';

export const page: Readable<{ url: URL; params: Record<string, string> }> = readable(
  { url: location.url, params: location.params },
  (set) => {
    const now = () => set({ url: location.url, params: location.params });
    now();
    return location.subscribe(now);
  },
);
