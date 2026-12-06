// A fresh reference for an action that needs one — see
// docs/pm-frontend-reference.md.

export function freshReference(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}
