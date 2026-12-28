import type { FormHost } from './api.ts';
import { clamp } from './math.ts';
import { el } from './text.ts';

interface Bit { i: number; f: number; w: number; a: number; b: number; c: number; x: number; y: number }
interface Pose { x?: number; y?: number; vw?: number; vh?: number; r?: number; rx?: number; s?: number; sx?: number; sy?: number; skew?: number; o?: number; blur?: number }
interface Act { by?: 'line'; cut?: 'shard' | 'half' | 'tile'; sec: number; lag: number; ease(t: number): number; origin?: string; glyph?: true; glow?: true; hit?: true; pose(k: number, b: Bit, side: number): Pose }

const soft = (t: number): number => 1 - (1 - t) ** 3, back = (t: number): number => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2, step = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) };
const hop = (t: number): number => { const n = 7.5625; if (t < .3636) return n * t * t; if (t < .7273) return n * (t - .5455) ** 2 + .75; if (t < .9091) return n * (t - .8182) ** 2 + .9375; return n * (t - .9545) ** 2 + .9844 };
const rnd = (i: number, j: number): number => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v) };

export const ACTS: Record<string, Act> = {
  fly: { sec: .7, lag: .06, ease: back, pose: (k, b, side) => ({ vw: side * 115 * k, y: Math.sin(k * 3) * (b.a - .5) * 2, skew: side * -28 * Math.min(1, Math.abs(k) * 4), sx: 1 + Math.min(.8, Math.abs(k) * 3), blur: Math.abs(k) * .05 }) },
  bounce: { sec: 1.1, lag: .08, ease: hop, pose: (k, b, side) => side > 0 ? { vh: -85 * k, r: (b.a - .5) * 50 * k } : { vh: 120 * k * k - 38 * k, vw: (b.a - .5) * 22 * k, r: (b.b - .5) * 260 * k } },
  roll: { sec: 1.2, lag: .1, ease: soft, pose: (k, _, side) => ({ vw: side * 100 * k, r: side * 1080 * k, y: -Math.abs(Math.sin(k * 12)) * .12 }) },
  slam: { by: 'line', hit: true, sec: .45, lag: .12, ease: back, pose: (k, b, side) => side > 0 ? { s: 1 + 6 * k, r: -9 * k, o: 1 - step(.35, 1, k), blur: Math.max(0, k) * .06 } : { s: 1 - .95 * k, r: (b.a - .5) * 30 * k, o: 1 - step(.6, 1, k) } },
  flip: { sec: .6, lag: .09, ease: hop, origin: '50% 100%', pose: k => ({ rx: 96 * k, o: 1 - step(.85, 1, k) }) },
  swirl: { sec: 1.3, lag: .02, ease: soft, pose: (k, b, side) => { const a = k * 11 * side, d = (b.f - .5) * b.w; return { x: d * Math.cos(a) * (1 - k) - d, y: d * Math.sin(a) * (1 - k) * .8, r: a * 57.3, s: Math.max(.02, 1 - k), o: 1 - step(.85, 1, k) } } },
  shatter: { cut: 'shard', sec: 1, lag: .03, ease: soft, pose: (k, b) => ({ x: b.x * k * 3.4 + (b.a - .5) * k * 2, y: b.y * k * 1.6 - 1.3 * k + 7.5 * k * k, r: (b.b - .5) * 640 * k, s: 1 - .3 * k, o: 1 - step(.72, 1, k) }) },
  burst: { sec: .75, lag: .01, ease: soft, pose: (k, b) => ({ vw: (b.f - .5) * 130 * k + (b.a - .5) * 30 * k, vh: (b.b - .5) * 130 * k, s: 1 + 4 * k, r: (b.c - .5) * 420 * k, blur: k * .08, o: 1 - step(.55, 1, k) }) },
  cut: { by: 'line', cut: 'half', sec: .9, lag: .1, ease: soft, pose: (k, b) => { const slip = step(0, .3, k), drop = Math.max(0, k - .25); return b.y < 0 ? { x: slip * .5 + drop * 1.4, y: -slip * .1 - drop * .5, r: drop * 7, o: 1 - step(.65, 1, k) } : { x: -slip * .5 - drop, y: slip * .1 + drop * drop * 9, r: -drop * 16, o: 1 - step(.65, 1, k) } } },
  dust: { cut: 'tile', sec: 1.5, lag: .05, ease: t => t, pose: (k, b, side) => { const t = clamp(k * 1.7 - .7 * b.c), w = t * t; return { x: -side * w * (3 + 6 * b.a), y: -w * (3.2 * b.b - .4) + Math.sin(t * 7 + b.c * 9) * .14 * t, r: (b.a - .5) * 200 * t, s: 1 - .75 * t, o: 1 - step(.45, 1, t) } } },
  melt: { sec: 1.2, lag: .06, ease: soft, origin: '50% 0%', pose: (k, b) => { const t = k * (.8 + .4 * b.a); return { sy: 1 + 2.6 * t * t, sx: 1 - .45 * t, y: 1.3 * t * t, blur: t * .05, o: 1 - step(.6, 1, k) } } },
  float: { sec: 1.6, lag: .09, ease: soft, pose: (k, b, side) => ({ vh: side * 95 * k * (.8 + .4 * b.b), x: Math.sin(k * 7 + b.a * 6) * .5 * Math.min(1, k * 4), r: Math.sin(k * 6 + b.c * 6) * 20 * Math.min(1, k * 4) }) },
  neon: { sec: 1.2, lag: .05, ease: t => t, glow: true, pose: (k, b) => ({ o: k <= 0 ? 1 : k >= 1 ? 0 : rnd(Math.floor(k * 11), b.i) > k ? 1 : .1 }) },
  cipher: { sec: .9, lag: .07, ease: t => t, glyph: true, pose: k => ({ o: 1 - step(.8, 1, k), y: k > 0 ? -.03 : 0 }) },
};

const poly = (p: [number, number][]): string => `polygon(${p.map(([x, y]) => `${(x * 100).toFixed(1)}% ${(y * 100).toFixed(1)}%`).join()})`;
function cuts(kind: Act['cut'], i: number, many: boolean): { clip: string; x: number; y: number }[] {
  if (kind === 'half') return [{ clip: poly([[-.2, -.6], [1.2, -.6], [1.2, .3], [-.2, .7]]), x: 0, y: -1 }, { clip: poly([[-.2, .7], [1.2, .3], [1.2, 1.6], [-.2, 1.6]]), x: 0, y: 1 }];
  if (kind === 'tile') { const [w, h] = many ? [3, 4] : [4, 6]; return Array.from({ length: w * h }, (_, n) => { const x = n % w / w, y = Math.floor(n / w) / h, a = (v: number): number => v <= 0 ? -.3 : v > .99 ? 1.3 : v; return { clip: poly([[a(x), a(y)], [a(x + 1 / w), a(y)], [a(x + 1 / w), a(y + 1 / h)], [a(x), a(y + 1 / h)]]), x: x - .5, y: y - .5 } }) }
  const n = many ? 5 : 8, c: [number, number] = [.35 + .3 * rnd(i, 1), .35 + .3 * rnd(i, 2)], rim = Array.from({ length: n }, (_, j): [number, number] => { const a = (j + .7 * rnd(i, j + 3)) / n * 6.283; return [.5 + Math.cos(a) * 1.3, .5 + Math.sin(a) * 1.3] });
  return rim.map((p, j) => { const q = rim[(j + 1) % n] ?? p; return { clip: poly([c, p, q]), x: (p[0] + q[0]) / 2 - .5, y: (p[1] + q[1]) / 2 - .5 } });
}

export interface Wording { anim: string; out: string; hold: number; sound?: string }
export function act(h: FormHost, box: HTMLElement, o: Wording): (on: boolean, away: number, dt: number) => void {
  const letters = [...box.querySelectorAll<HTMLElement>('.lt')], lines = [...box.querySelectorAll<HTMLElement>('p')], text = letters.map(l => l.textContent ?? ''), abc = /[а-яёўі]/i.test(text.join('')) ? 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const sets = new Map<Act, { e: HTMLElement; b: Bit }[]>(), wholes = new Map<HTMLElement, HTMLElement>();
  let t = 0, last = '', used: Act | undefined, rang = false, landed = false, struck = false;
  const bit = (i: number, all: number, x = 0, y = 0, j = 0): Bit => ({ i, f: all > 1 ? i / (all - 1) : .5, w: all * .6, a: rnd(i, j + 11), b: rnd(i, j + 41), c: rnd(i, j + 71), x, y });
  function setOf(a: Act): { e: HTMLElement; b: Bit }[] {
    const old = sets.get(a);
    if (old) return old;
    const units = a.by === 'line' ? lines : letters;
    const made = units.flatMap((e, i) => a.cut ? cuts(a.cut, i, units.length > 14).map((c, j) => {
      let whole = wholes.get(e);
      if (!whole) { whole = el('span', null, 'whole'); whole.append(...e.childNodes); e.append(whole); e.classList.add('cuts'); wholes.set(e, whole) }
      const s = el('span', e, 'bit'); s.append(...[...whole.childNodes].map(n => n.cloneNode(true))); s.setAttribute('aria-hidden', 'true'); s.style.clipPath = c.clip;
      return { e: s, b: bit(i, units.length, c.x, c.y, j * 3) };
    }) : [{ e, b: bit(i, units.length) }]);
    sets.set(a, made);
    return made;
  }
  function rest(a: Act): void { for (const { e } of setOf(a)) { e.style.transform = e.style.opacity = e.style.filter = e.style.transformOrigin = ''; if (a.cut) e.classList.remove('go') } if (a.cut) for (const w of wholes.values()) w.style.visibility = ''; if (a.glyph) letters.forEach((l, i) => { if (l.textContent !== text[i]) l.textContent = text[i] ?? '' }) }
  function show(a: Act, k: (b: Bit) => number, side: number): void {
    if (a.glyph && letters[0] && !letters[0].style.width) { const px = parseFloat(getComputedStyle(box).fontSize); for (const [l, w] of letters.map(l => [l, l.offsetWidth] as const)) if (w) l.style.width = `${(w / px).toFixed(3)}em` }
    if (a.cut) for (const w of wholes.values()) w.style.visibility = 'hidden';
    for (const { e, b } of setOf(a)) {
      const v = k(b), p = a.pose(v, b, side), s = p.s ?? 1;
      if (a.cut) e.classList.add('go');
      if (a.glyph) e.textContent = (v > .02 ? abc[Math.floor(rnd(b.i, Math.floor(v * 16)) * abc.length)] : text[b.i]) ?? '';
      if (a.origin) e.style.transformOrigin = a.origin;
      e.style.transform = `translate(calc(${(p.x ?? 0).toFixed(3)}em + ${(p.vw ?? 0).toFixed(2)}vw), calc(${(p.y ?? 0).toFixed(3)}em + ${(p.vh ?? 0).toFixed(2)}vh))${p.rx ? ` perspective(3em) rotateX(${p.rx.toFixed(1)}deg)` : ''} rotate(${(p.r ?? 0).toFixed(1)}deg) skewX(${(p.skew ?? 0).toFixed(1)}deg) scale(${(s * (p.sx ?? 1)).toFixed(3)}, ${(s * (p.sy ?? 1)).toFixed(3)})`;
      e.style.opacity = clamp(p.o ?? 1).toFixed(3); e.style.filter = p.blur && p.blur > .004 ? `blur(${p.blur.toFixed(3)}em)` : '';
    }
  }
  if (ACTS[o.anim]?.glow || ACTS[o.out]?.glow) box.classList.add('neon');
  return (on, away, dt) => {
    const enter = h.still ? undefined : ACTS[o.anim], leave = h.still ? undefined : ACTS[o.out];
    if (!on) { t = 0; rang = landed = struck = false; if (used) { rest(used); used = undefined; last = '' } box.classList.remove('gone'); return }
    if (Math.abs(away) < .04) landed = true;
    if (landed || Math.abs(away) < .3) t += dt;
    const count = (a: Act): number => a.by === 'line' ? lines.length : letters.length, long = (a: Act): number => a.sec + Math.min(a.lag * (count(a) - 1), .9);
    const whole = enter ? long(enter) : .6, self = leave && o.hold ? clamp((t - whole - o.hold) / (long(leave) * .9)) : 0, byHand = leave && landed ? clamp((Math.abs(away) - .04) / .38) : 0, K = Math.max(self, byHand), side = away < 0 ? -1 : 1;
    if (K > 0 && !rang) { rang = true; if (o.sound && t > whole * .6) h.sound(o.sound, .45) } else if (!K) rang = false;
    const now = K > 0 ? leave : t < whole ? enter : undefined, key = `${o.out}${K.toFixed(4)}`;
    if (enter?.hit && !struck && t > enter.sec * .4) { struck = true; h.shake() }
    if (used && used !== now) { rest(used); last = '' }
    used = now; box.classList.toggle('gone', K >= 1);
    if (!now || K > 0 && last === key) return;
    last = key;
    const lag = Math.min(now.lag, .9 / Math.max(1, count(now) - 1)), spread = lag * (count(now) - 1) / long(now);
    if (K > 0) show(now, b => clamp((K - spread * (side > 0 ? b.f : 1 - b.f)) / (1 - spread)) ** 1.3, -side);
    else show(now, b => 1 - now.ease(clamp((t - b.i * lag) / now.sec)), away > .5 ? -1 : 1);
  };
}
