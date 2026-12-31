/** Finds `[data-name]`, or says plainly which one is missing. */
export function element<T extends HTMLElement>(name: string): T {
  const found = document.querySelector<T>(`[data-${name}]`);
  if (!found) throw new Error(`index.html is missing [data-${name}]`);
  return found;
}
