import { glyph } from './burst.ts';
import { el } from './text.ts';
import type { Bundle } from './types.ts';

const SIDE: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

export function cursor(root: HTMLElement, bundle: Bundle, play: (name: string, gain: number) => void) {
  const { cursor: kind = 'glow', tick = 'bar', slot = 'photo', sound = {} } = bundle.theme.menu ?? {}, light = kind === 'glow' || kind === 'lamp', art = bundle.assets[kind]?.src;
  const mark = el('i', null, `sm-cursor ${light ? kind : 'sign'}`);
  mark.setAttribute('aria-hidden', 'true');
  if (art) el('img', mark).src = art; else if (!light) mark.append(glyph(kind, 72));
  Object.assign(root.dataset, { tick, slot, cursor: light ? 'light' : 'sign' });
  let now: HTMLElement | null = null;

  function place(): void {
    const box = now?.isConnected ? now.closest<HTMLElement>('.words') : null;
    if (!now || !box) { mark.remove(); return }
    const fresh = mark.parentElement !== box, a = (now.querySelector('.label') ?? (light ? now : now.querySelector('.plate b') ?? now)).getBoundingClientRect(), b = box.getBoundingClientRect();
    if (fresh) { mark.style.transition = 'none'; box.prepend(mark) }
    for (const [k, v] of [['x', a.left - b.left + box.scrollLeft], ['y', a.top - b.top + box.scrollTop + a.height / 2], ['w', a.width], ['h', a.height]] as const) mark.style.setProperty(`--${k}`, `${v.toFixed(1)}px`);
    if (fresh) { void mark.offsetWidth; mark.style.transition = '' }
  }
  function show(e: HTMLElement | null, loud = true): void {
    if (e === now) return place();
    now?.classList.remove('lit'); now = e; now?.classList.add('lit'); place();
    if (e && loud && sound.move) play(sound.move, .25);
  }
  const word = (e: Event): HTMLElement | null => (e.target as Element).closest?.<HTMLElement>('.word:not(:disabled)') ?? null;
  root.addEventListener('pointerover', e => { const w = word(e); if (w && e.pointerType === 'mouse') show(w) });
  root.addEventListener('pointerdown', e => { const w = word(e); if (w) show(w) });
  root.addEventListener('focusin', e => { const w = word(e); if (w) show(w) });
  root.addEventListener('click', e => { if (word(e) && sound.pick) play(sound.pick, .5) });
  new ResizeObserver(place).observe(root);

  function steer(key: string, box: Element): boolean {
    const side = SIDE[key], list = [...box.querySelectorAll<HTMLElement>('.word:not(:disabled)')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden');
    if (!side || !list.length) return false;
    const from = now && list.includes(now) ? now : null, [sx, sy] = side;
    if (!from) { list[0]?.focus(); return true }
    const a = from.getBoundingClientRect(), gap = (a0: number, a1: number, b0: number, b1: number): number => Math.max(0, b0 - a1, a0 - b1);
    const ways = list.filter(e => e !== from).map(e => {
      const b = e.getBoundingClientRect(), along = (b.left + b.width / 2 - a.left - a.width / 2) * sx + (b.top + b.height / 2 - a.top - a.height / 2) * sy;
      return { e, along, far: along + 3 * (sx ? gap(a.top, a.bottom, b.top, b.bottom) : gap(a.left, a.right, b.left, b.right)) };
    });
    const next = ways.filter(w => w.along > 8).sort((p, q) => p.far - q.far)[0] ?? (sy ? ways.sort((p, q) => p.along - q.along)[0] : undefined);
    next?.e.focus();
    return true;
  }
  return { show, place, steer, get now() { return now } };
}
export type Cursor = ReturnType<typeof cursor>;
