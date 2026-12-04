// $app/navigation in the terminal: goto opens a page by moving the router.
import { location } from '../router.svelte.ts';

export async function goto(href: string | URL): Promise<void> {
  location.go(String(href));
}
