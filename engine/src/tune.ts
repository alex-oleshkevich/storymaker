import { rise } from './frame.ts';
import { use, value } from './scene.ts';
import type { Beat, Bundle, Look, LookSpec, Num, Param, SceneFile, SoundSpec, Use } from './types.ts';
import type { Parts } from './api.ts';
import type { Lens } from './view.ts';

export interface Knob { path: string; name: string; label: string; min: number; max: number; value: number }
export interface Entry { u: number; path: string; value: Use; min: number; max: number; kinds: Array<{ id: string; name: string }> }
export interface Item { kind: 'text' | 'hero' | 'toy' | 'act' | 'fx' | 'background'; id: string; path: string; x?: number; y?: number; height?: number }
type Tree = Record<string, unknown>;
type Layer = [path: string, spec: LookSpec | undefined];
const SEC = [.3, 5] as const;
const GAIN: Record<string, number> = { music: 1, hit: 1, pulse: 2 };

export function layers(scene: SceneFile, variant: string, beat: string, tall: boolean): Layer[] {
  const v = scene.variants?.[variant], b = scene.beats?.[beat], out: Layer[] = [];
  if (b) out.push(...tall ? [[`/beats/${beat}/tall`, b.tall] as Layer] : [], [`/beats/${beat}`, b]);
  if (v) out.push(...tall ? [[`/variants/${variant}/tall`, v.tall] as Layer] : [], [`/variants/${variant}`, v]);
  return [...out, ...tall ? [['/tall', scene.tall] as Layer] : [], ['', scene]];
}

export function tuner(bundle: Bundle, parts: Parts) {
  const first = new Map<string, unknown>();
  const root = (path: string): [tree: Tree, keys: string[]] => {
    const [file = '', pointer = ''] = path.split('#'), tree = file === 'theme.json' ? bundle.theme : bundle.scenes[file.replace(/^scenes\/|\.json$/g, '')];
    if (!tree) throw Error(`нет файла ${file}`);
    return [tree as unknown as Tree, pointer.split('/').slice(1)];
  };
  const reach = (path: string): [box: Tree, key: string] => {
    const [tree, keys] = root(path), key = keys.pop() ?? '';
    let box = tree;
    for (const k of keys) { const next = box[k]; if (typeof next !== 'object' || next === null) throw Error(`${path}: нет ${k}`); box = next as Tree }
    return [box, key];
  };
  function set(path: string, next: unknown): void {
    const [box, key] = reach(path), was = box[key];
    if (!first.has(path)) first.set(path, structuredClone(was));
    if (was && typeof was === 'object' && 'to' in was && typeof next === 'number') (was as { to: number[] }).to = [(was as { to: number[] }).to[0] ?? 0, next];
    else box[key] = next;
  }
  function reset(): void { for (const [path, was] of [...first].reverse()) { const [box, key] = reach(path); if (was === undefined) delete box[key]; else box[key] = was } first.clear() }

  function knobs(beat: Beat, tall: boolean): Knob[] {
    const scene = bundle.scenes[beat.scene], out: Knob[] = [];
    if (!scene) return out;
    const all = layers(scene, beat.variant, beat.id, tall), add = (path: string, id: string, params: Record<string, Param>, now: Tree): void => {
      for (const [name, p] of Object.entries(params)) if (p.slider) out.push({ path: `${path}/${name}`, name: `${id}.${name}`, label: p.slider, min: p.min ?? 0, max: p.max ?? 1, value: Number(value((now[name] ?? p.default ?? 0) as Num, beat.vars)) });
    };
    for (const [key, kind] of [['enter', 'transition'], ['touch', 'touch'], ['form', 'form'], ['act', 'play']] as const) {
      const hit = all.find(([, spec]) => spec?.[key] !== undefined), use = hit?.[1]?.[key];
      if (!hit || !use || typeof use === 'string') continue;
      const part = parts[kind][use.id];
      if (part) add(`scenes/${beat.scene}.json#${hit[0]}/${key}`, use.id, part.passport.params, use);
    }
    const fx = all.find(([, spec]) => spec?.fx);
    fx?.[1]?.fx?.forEach((use, i) => { if (typeof use === 'object') { const part = parts.fx[use.id]; if (part) add(`scenes/${beat.scene}.json#${fx[0]}/fx/${i}`, use.id, part.passport.params, use) } });
    const game = beat.gate?.kind === 'game' ? beat.gate.game : '', play = game && all.find(([, spec]) => spec?.play?.[game]), part = parts.play[game];
    if (play && part) add(`scenes/${beat.scene}.json#${play[0]}/play/${game}`, game, part.passport.params, play[1]?.play?.[game] as Tree);
    const sounds: Array<[string, SoundSpec | undefined]> = [...all.map(([at, spec]): [string, SoundSpec | undefined] => [`scenes/${beat.scene}.json#${at}/sound`, spec?.sound]), ['theme.json#/sound', bundle.theme.sound]];
    for (const key of new Set(sounds.flatMap(([, s]) => Object.keys(s ?? {})))) {
      const [path, spec] = sounds.find(([, s]) => s?.[key] !== undefined) ?? [], v = spec?.[key], i = GAIN[key];
      if (key === 'spots' || v === null || v === undefined) continue;
      const [name, gain, at] = i && Array.isArray(v) ? [String(v[0]), v[i], `/${i}`] : [key, v, ''];
      out.push({ path: `${path}/${key}${at}`, name: `${name}.power`, label: 'sound.power', min: 0, max: 1, value: Number(value(gain as Num, beat.vars)) });
    }
    return out;
  }

  function entry(beat: Beat, tall: boolean, u: number, next: { kind?: unknown; sec?: unknown }): Entry {
    const scene = bundle.scenes[beat.scene] ?? { format: 1, id: beat.scene }, hit = layers(scene, beat.variant, beat.id, tall).find(([, spec]) => spec?.enter !== undefined);
    const path = `scenes/${beat.scene}.json#${hit?.[0] ?? ''}/enter`, now = use(hit?.[1]?.enter ?? bundle.theme.enter ?? 'soft');
    let is: Use = { ...now, sec: value((now['sec'] ?? 1.5) as Num, beat.vars) };
    if (next.kind !== undefined || next.sec !== undefined) {
      const id = String(next.kind ?? now.id), part = parts.transition[id], sec = Number(next.sec ?? is['sec']);
      if (!part) throw Error(`нет перехода ${id}`);
      if (!(sec >= SEC[0] && sec <= SEC[1])) throw Error(`длительность от ${SEC[0]} до ${SEC[1]} секунд`);
      is = { ...Object.fromEntries(Object.entries(now).filter(([k]) => id === now.id || k in part.passport.params)), id, sec };
      set(path, is);
    }
    return { u, path, value: is, min: SEC[0], max: SEC[1], kinds: Object.values(parts.transition).map(({ passport: p }) => ({ id: p.id, name: p.name ?? p.id })).sort((a, b) => a.name.localeCompare(b.name, 'ru')) };
  }

  function pick(beat: Beat, look: Look, lens: Lens, lift: number, ratio: (asset: string) => number, [w, h]: [number, number], [l, t, r, b]: [number, number, number, number]): Item[] {
    const scene = bundle.scenes[beat.scene];
    if (!scene) return [];
    const all = layers(scene, beat.variant, beat.id, w <= h), out: Item[] = [], where = (test: (spec: LookSpec) => unknown, tail: string): string => `scenes/${beat.scene}.json#${all.find(([, s]) => s && test(s) !== undefined)?.[0] ?? ''}${tail}`;
    const meets = (x0: number, y0: number, x1: number, y1: number): boolean => x0 <= r && x1 >= l && y0 <= b && y1 >= t;
    for (const [i, toy] of (look.toys ?? []).entries()) { const [x, y] = lens.out([toy[0], toy[1]]), q = toy[2] / lens.height; if (meets(x - q * h / w, y - q, x + q * h / w, y + q)) out.push({ kind: 'toy', id: toy[3], path: where(s => s.toys, `/toys/${i}`) }) }
    const at = look.act?.['p'];
    if (look.act && (!Array.isArray(at) || (([x, y]) => meets(x - .06, y - .08, x + .06, y + .08))(lens.out(at as [number, number])))) out.push({ kind: 'act', id: look.act.id, path: where(s => s.act, '/act') });
    for (const [id, hero] of Object.entries(look.cast).reverse()) { const half = hero.height * ratio(`hero/${id}.${hero.mood}`) * h / w / 2, foot = 1 + hero.y - rise(hero, lift); if (meets(hero.x - half, foot - hero.height, hero.x + half, foot)) out.push({ kind: 'hero', id, path: where(s => s.cast?.[id], `/cast/${id}`), x: hero.x, y: hero.y, height: hero.height }) }
    for (const [i, fx] of look.fx.entries()) out.push({ kind: 'fx', id: fx.id, path: where(s => s.fx, `/fx/${i}`) });
    out.push({ kind: 'background', id: look.bg, path: where(s => s.bg, '/bg') });
    return out;
  }
  return { set, reset, knobs, entry, pick, get touched() { return Object.fromEntries([...first.keys()].map(path => { const [box, key] = reach(path); return [path, box[key]] })) } };
}
export type Tuner = ReturnType<typeof tuner>;
