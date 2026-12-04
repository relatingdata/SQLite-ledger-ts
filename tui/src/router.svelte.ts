// The terminal's router: the URL of the page shown, as a browser's
// location is, and the parameters of a route with them (/journal/[id]/[date]).
const listeners = new Set<() => void>();
let current = $state(new URL('http://localhost/login'));
let params = $state<Record<string, string>>({});

export const location = {
  get url() {
    return current;
  },
  get params() {
    return params;
  },
  /** Open a page: an absolute path, or one relative to the current URL. */
  go(href: string) {
    current = new URL(href, current);
    listeners.forEach((l) => l());
  },
  setParams(p: Record<string, string>) {
    if (JSON.stringify(p) !== JSON.stringify(params)) params = p;
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};
