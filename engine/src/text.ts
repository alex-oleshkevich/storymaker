export function el<K extends keyof HTMLElementTagNameMap>(tag: K, parent: Element | null, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.append(e);
  return e;
}

export function say(box: Element, text: string, quotes = true): void {
  for (const line of text.split(/ \/ |\n/)) {
    const p = el('p', box);
    for (const part of line.split(/(«[^»]+»|“[^”]+”)/)) if (part) { if (quotes && /^[«“]/.test(part)) el('q', p, '', part); else p.append(part) }
  }
}

export function letters(box: HTMLElement, how: string): number {
  let i = 0;
  const label = box.textContent ?? '';
  const walk = (node: Node): void => {
    for (const c of [...node.childNodes]) {
      if (c.nodeType !== Node.TEXT_NODE) { walk(c); continue }
      const f = document.createDocumentFragment();
      for (const word of (c.textContent ?? '').split(/(\s+)/)) {
        if (!word.trim()) { f.append(word); continue }
        const w = el('i', null, 'wd');
        for (const x of how === 'word' ? [word] : [...word]) { const l = el('i', w, 'lt', x); l.style.setProperty('--n', String(i++)) }
        f.append(w);
      }
      (c as ChildNode).replaceWith(f);
    }
  };
  walk(box);
  box.style.setProperty('--all', String(i));
  box.setAttribute('aria-label', label);
  return i;
}

export function edge(kind: string | undefined): [clip: string, size: number] {
  if (!kind) return ['none', 0];
  const A = ({ torn: 7, saw: 11, wave: 10, cut: 5 } as Record<string, number>)[kind] ?? 6, N = ({ torn: 34, saw: 30, wave: 60, cut: 5 } as Record<string, number>)[kind] ?? 30;
  const o = (i: number): string => (kind === 'saw' ? (i % 2 ? A : 0) : kind === 'wave' ? A * (.5 + .5 * Math.cos(i * Math.PI / 3)) : Math.random() * A).toFixed(1), P: string[] = [];
  for (let i = 0; i <= N; i++) P.push(`${i / N * 100}% ${o(i)}px`);
  for (let i = 0; i <= N / 2; i++) P.push(`calc(100% - ${o(i)}px) ${i / N * 200}%`);
  for (let i = N; i >= 0; i--) P.push(`${i / N * 100}% calc(100% - ${o(i)}px)`);
  for (let i = N / 2; i >= 0; i--) P.push(`${o(i)}px ${i / N * 200}%`);
  return [`polygon(${P.join()})`, A];
}
