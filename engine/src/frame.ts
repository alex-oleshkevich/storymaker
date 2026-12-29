import type { Frame, HeroState, Side } from './gl.ts';
import { clamp, mix, smooth } from './math.ts';
import type { Segment } from './scene.ts';
import type { Beat, Camera, Hero, Look, Use } from './types.ts';
import { fit } from './screen.ts';

export interface Eye { x?: number; y?: number; zoom?: number; dy?: number }
export interface Scene { looks: Look[]; beats: Beat[]; segments: Segment[]; size: [number, number]; ratio(asset: string): number; local(n: number): number; eye: Eye; eyeAt: number; lift: number; crowd: number; touch: string | null }

export function keyed(look: Look, f: number): Required<Camera> {
  const base = { x: look.x, y: look.y, z: look.z }, keys = look.keys;
  if (!keys?.length) return base;
  const i = keys.findLastIndex(k => k[0] <= f), a = keys[Math.max(0, i)], b = keys[Math.min(keys.length - 1, i + 1)];
  if (!a || !b) return base;
  const t = b[0] > a[0] ? smooth((f - a[0]) / (b[0] - a[0])) : 1, from = { ...base, ...a[1] }, to = { ...base, ...b[1] };
  return { x: mix(from.x, to.x, t), y: mix(from.y, to.y, t), z: mix(from.z, to.z, t) };
}

export function camera(s: Scene, n: number): [number, number, number] {
  const look = s.looks[n];
  if (!look) return [1, .5, .5];
  const k = keyed(look, s.local(n)), e = s.eyeAt === n ? s.eye : {}, [z, x, y] = fit(look, s.size, s.ratio(look.bg)).cam(k.z * 1.05, k.x, k.y);
  return [z * (e.zoom ?? 1), e.x ?? x, (e.y ?? y) + (e.dy ?? 0) / 1000];
}

function blendFx(a: Use[], b: Use[], t: number): Use[] {
  if (!t) return a;
  if (t === 1) return b;
  return [...new Set([...a, ...b].map(f => f.id))].slice(0, 3).map(id => {
    const x = a.find(f => f.id === id), y = b.find(f => f.id === id), from = x ?? { ...y, id, power: 0 }, to = y ?? { ...x, id, power: 0 }, out: Use = { ...to };
    for (const [k, v] of Object.entries(from)) if (typeof v === 'number' && typeof to[k] === 'number') out[k] = mix(v, to[k], t);
    if (!x && y) out['power'] = mix(0, Number(y['power'] ?? .5), t);
    if (!y && x) out['power'] = mix(Number(x['power'] ?? .5), 0, t);
    return out;
  });
}

export const rise = (hero: Hero, lift: number): number => Math.min(lift, Math.max(0, .97 - hero.height));

function heroes(a: Look, b: Look, t: number, whoA: string, whoB: string, lift: number): HeroState[] {
  const lit = (look: Look, who: string, id: string): number => !who || !look.cast[who] || who === id ? 1 : .7;
  return [...new Set([...Object.keys(a.cast), ...Object.keys(b.cast)])].slice(0, 3).map(id => {
    const x = a.cast[id], y = b.cast[id], from = (x ?? y) as Hero, to = (y ?? x) as Hero;
    return {
      id, from: `hero/${id}.${from.mood}`, to: `hero/${id}.${to.mood}`, t: from.mood === to.mood ? 1 : smooth(t * 1.6 - .3),
      hero: { x: mix(from.x, to.x, t), y: mix(from.y, to.y, t) - rise(to, lift), height: mix(from.height, to.height, t), mood: to.mood },
      alpha: x && y ? 1 : x ? 1 - smooth(t * 2) : smooth(t * 2 - 1), light: mix(lit(a, whoA, id), lit(b, whoB, id), t),
    };
  });
}

function side(s: Scene, i: number, j: number, t: number, u: number): Side {
  const a = s.looks[i] as Look, b = s.looks[j] ?? a, ca = camera(s, i), cb = j === i ? ca : camera(s, j), wa = fit(a, s.size, s.ratio(a.bg)).win, wb = j === i ? wa : fit(b, s.size, s.ratio(b.bg)).win;
  const g = s.segments.find(x => i >= x.a && i <= x.b) ?? { a: i, b: i };
  return {
    look: a, cam: [mix(ca[0], cb[0], t), mix(ca[1], cb[1], t), mix(ca[2], cb[2], t)], win: wa.map((x, k) => mix(x, wb[k] ?? x, t)),
    fx: blendFx(a.fx, b.fx, t), heroes: s.crowd < .01 ? [] : heroes(a, b, t, s.beats[i]?.off ? '' : s.beats[i]?.who ?? '', s.beats[j]?.off ? '' : s.beats[j]?.who ?? '', s.lift).map(h => ({ ...h, alpha: h.alpha * s.crowd })),
    scroll: clamp((u - g.a + 1.1) / (g.b - g.a + 2.2)) - .5,
  };
}

export function frameAt(s: Scene, u: number): Frame {
  const last = s.looks.length - 1, n = clamp(Math.round(u), 0, last), i = clamp(Math.floor(u), 0, last), f = u - i, a = s.looks[i] as Look, b = s.looks[i + 1], look = s.looks[n] as Look;
  const touch = s.touch && s.eyeAt === n ? { id: s.touch } : look.touch, rest = { slide: n, touch, enter: null, t: 0, b: null, hold: clamp(1 - (Math.abs(u - n) - .06) * 6) };
  if (!b || f === 0) return { ...rest, a: side(s, i, i, 0, u) };
  if (a.key === b.key) return { ...rest, a: side(s, i, i + 1, smooth((f - .1) / .8), u), hold: touch && a.touch?.id === b.touch?.id ? 1 : rest.hold };
  if (f < .16) return { ...rest, a: side(s, i, i, 0, u) };
  if (f > .84) return { ...rest, a: side(s, i + 1, i + 1, 0, u) };
  return { ...rest, a: side(s, i, i, 0, u), b: side(s, i + 1, i + 1, 0, u), t: (f - .16) / .68, enter: b.enter };
}
