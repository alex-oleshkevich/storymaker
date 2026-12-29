import { clamp } from './math.ts';
import { el } from './text.ts';

export interface Dial { label: string; max: number; now: number; text?(v: number): string; set(v: number): void }

export function row(parent: Element, o: Dial): HTMLButtonElement {
  const b = el('button', parent, 'word row'), { text } = o;
  let now = o.now;
  el('span', b, 'label', o.label);
  const box = el('span', b, text ? 'val' : 'ticks'), ticks = text ? [] : Array.from({ length: o.max }, () => el('i', box));
  if (text) { el('i', box, 'less'); el('b', box); el('i', box, 'more') }
  for (const [k, v] of Object.entries({ role: 'slider', 'aria-label': o.label, 'aria-valuemin': '0', 'aria-valuemax': String(o.max) })) b.setAttribute(k, v);
  const paint = (): void => {
    b.setAttribute('aria-valuenow', String(now));
    if (text) { b.setAttribute('aria-valuetext', text(now)); const value = box.querySelector('b'); if (value) value.textContent = text(now) }
    ticks.forEach((t, i) => t.classList.toggle('on', i < now));
  };
  const put = (v: number): void => { v = text ? (v + o.max + 1) % (o.max + 1) : clamp(v, 0, o.max); if (v === now) return; now = v; paint(); o.set(v) };
  const aim = (x: number): void => { const r = box.getBoundingClientRect(); put(Math.round((x - r.left) / r.width * o.max + .3)) };
  b.onclick = e => {
    if (!text) { if (e.detail && box.contains(e.target as Node)) aim(e.clientX); return }
    const less = box.querySelector('.less')?.getBoundingClientRect();
    put(now + (e.detail && less && e.clientX > less.left - 16 && e.clientX < less.right + 10 ? -1 : 1));
  };
  b.onkeydown = e => {
    const d = ({ ArrowLeft: -1, ArrowRight: 1, Home: -o.max, End: o.max } as Record<string, number>)[e.key];
    if (!d) return;
    e.preventDefault(); e.stopPropagation(); put(now + d);
  };
  if (!text) { box.onpointerdown = e => { box.setPointerCapture(e.pointerId); aim(e.clientX) }; box.onpointermove = e => { if (e.buttons) aim(e.clientX) } }
  paint();
  return b;
}
