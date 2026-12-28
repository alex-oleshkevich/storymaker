export function side(tag: HTMLElement, wanted: string, x: number, width: number): void {
  const label = tag.querySelector('b')?.offsetWidth ?? 0, now = wanted === 'l' && x - label < 24 ? 'r' : wanted === 'r' && x + label > width - 24 ? 'l' : wanted;
  for (const s of ['l', 'r', 'u', 'd']) tag.classList.toggle(s, s === now);
}
