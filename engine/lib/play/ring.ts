import type { Host } from '../../src/api.ts';

export function ring(h: Host, word: string): HTMLButtonElement {
  const b = h.el('button', 'ring');
  b.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle class="go" cx="50" cy="50" r="46" pathLength="100"/></svg>';
  h.el('span', '', h.t(word), b);
  return b;
}
export function put(h: Host, e: HTMLElement, p: [number, number]): void {
  const [x, y] = h.place(p);
  e.style.left = `${x}px`; e.style.top = `${y}px`;
}
