import { clamp, mix } from './math.ts';
import type { Beat, Bind, Bundle, CastSpec, Hero, Look, LookSpec, Num, SceneFile, SoundSpec, Use, Vars } from './types.ts';

const isBind = (v: unknown): v is Bind => typeof v === 'object' && v !== null && 'var' in v && 'from' in v && 'to' in v;

export function value(v: Num, vars: Vars): number {
  if (!isBind(v)) return v;
  const x = Number(vars[v.var] ?? 0), [a, b] = v.from;
  return mix(v.to[0], v.to[1], a === b ? +(x >= b) : clamp((x - a) / (b - a)));
}

export function bound<T>(v: T, vars: Vars): T {
  if (isBind(v)) return value(v, vars) as T;
  if (Array.isArray(v)) return v.map(x => bound<unknown>(x, vars)) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, bound<unknown>(x, vars)])) as T;
  return v;
}

const DEEP = new Set(['cast', 'sound', 'play']);
export function merge(base: LookSpec, over: LookSpec | undefined): LookSpec {
  if (!over) return base;
  const out: Record<string, unknown> = { ...base };
  for (const [key, v] of Object.entries(over)) {
    const was = out[key];
    out[key] = DEEP.has(key) && was && v ? join(was as Record<string, unknown>, v as Record<string, unknown>) : v;
  }
  return out as LookSpec;
}
function join(a: Record<string, unknown>, b: Record<string, unknown>): Record<string, unknown> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const was = out[k];
    out[k] = v && was && typeof v === 'object' && typeof was === 'object' && !Array.isArray(v) && !isBind(v) ? { ...was, ...v } : v;
  }
  return out;
}

export const use = (v: string | Use): Use => typeof v === 'string' ? { id: v } : v;
const SLOTS: number[][] = [[], [.62], [.3, .72], [.2, .5, .8]], TALL_SLOTS: number[][] = [[], [.5], [.3, .72], [.2, .5, .8]];

export function specAt(scene: SceneFile, variant: string, beat: string, tall: boolean): LookSpec {
  const { tall: t, variants, beats, format: _format, id: _id, ...base } = scene;
  let spec: LookSpec = base;
  if (tall) spec = merge(spec, t);
  for (const layer of [variants?.[variant], beats?.[beat]]) {
    if (!layer) continue;
    const { tall: high, ...rest } = layer;
    spec = merge(spec, rest);
    if (tall) spec = merge(spec, high);
  }
  return spec;
}

export function moodOf(theme: Bundle['theme'], vars: Vars): { color: string; power: number; fx: Record<string, number>; sound: Record<string, number> } {
  const out = { color: '#000000', power: 0, fx: {} as Record<string, number>, sound: {} as Record<string, number> };
  for (const m of Object.values(theme.moods ?? {})) {
    const p = value({ var: m.var, from: m.from, to: [0, 1] }, vars);
    if (!p) continue;
    if (m.frame && p > out.power) { out.power = p; out.color = m.frame }
    for (const key of ['fx', 'sound'] as const) for (const [k, v] of Object.entries(m[key] ?? {})) out[key][k] = Math.max(out[key][k] ?? 0, v * p);
  }
  return out;
}

export function looksOf(bundle: Bundle, beats: Beat[], tall: boolean, from = 0, before: Look[] = []): Look[] {
  const out = before.slice(0, from);
  const { theme, heroes } = bundle;
  for (let i = from; i < beats.length; i++) {
    const beat = beats[i];
    if (!beat) break;
    const scene = bundle.scenes[beat.scene] ?? { format: 1, id: beat.scene };
    const spec = bound(specAt(scene, beat.variant, beat.id, tall), beat.vars);
    const key = beat.variant ? `${beat.scene}.${beat.variant}` : beat.scene, prev = out[i - 1], same = prev?.key === key;
    const listed: Record<string, CastSpec | null> = { ...spec.cast };
    if (same) for (const id of Object.keys(prev.cast)) listed[id] ??= id in listed ? null : {};
    if (beat.who && !beat.off && Object.keys(heroes[beat.who]?.moods ?? {}).length && listed[beat.who] === undefined) listed[beat.who] = {};
    const here = Object.entries(listed).filter((e): e is [string, CastSpec] => e[1] !== null).slice(-3);
    const slots = (tall ? TALL_SLOTS : SLOTS)[here.length] ?? [];
    const cast: Record<string, Hero> = {};
    here.forEach(([id, c], k) => {
      const mood = beat.who === id && beat.mood || (c.mood ?? '') || (same && prev.cast[id]?.mood) || heroes[id]?.mood || '';
      cast[id] = { x: Number(c.x ?? slots[k] ?? .5), y: Number(c.y ?? 0), height: Number(c.height ?? (heroes[id]?.height ?? 1) * (tall ? .56 : .86)), mood };
    });
    const fx = (spec.fx ?? []).map(use), tense = moodOf(theme, beat.vars), extra = Object.entries(tense.fx).filter(([id]) => !fx.some(f => f.id === id)).map(([id, power]) => ({ id, power }));
    out.push({
      ...spec, scene: beat.scene, key, bg: spec.bg ?? '', x: Number(spec.x ?? .5), y: Number(spec.y ?? .5), z: Number(spec.z ?? 1), par: spec.par ?? 1,
      driver: spec.driver ?? bundle.driver ?? 'swipe', cast, fx: [...fx, ...extra].slice(0, 3), touch: spec.touch ? use(spec.touch) : null, form: spec.form ? use(spec.form) : null,
      enter: use(spec.enter ?? theme.enter ?? 'soft'), play: spec.play ?? {}, sound: { ...theme.sound, ...spec.sound, ...tense.sound } as SoundSpec, mood: { color: tense.color, power: tense.power },
    });
  }
  return out;
}

export interface Segment { key: string; a: number; b: number }
export function segmentsOf(looks: Look[]): Segment[] {
  const out: Segment[] = [];
  looks.forEach((look, i) => { const last = out.at(-1); if (last?.key === look.key) last.b = i; else out.push({ key: look.key, a: i, b: i }) });
  return out;
}
