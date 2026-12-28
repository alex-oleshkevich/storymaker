import { clamp } from './math.ts';
import type { Look } from './types.ts';
import { FULL, windowOf } from './view.ts';

export interface Screen { form: 'phone' | 'tablet' | 'monitor'; shape: 'tall' | 'wide' | 'ultra'; short: boolean; touch: boolean }

export function screenOf(w: number, h: number, touch: boolean): Screen {
  const side = Math.min(w, h);
  return { form: side < 600 ? 'phone' : touch && side < 1100 || w < 1100 ? 'tablet' : 'monitor', shape: w <= h ? 'tall' : w / h > 2 && h >= 600 ? 'ultra' : 'wide', short: h < 480, touch };
}

export type Box = [left: number, top: number, right: number, bottom: number];
const isPoint = (p: unknown): p is [number, number] => Array.isArray(p) && typeof p[0] === 'number' && typeof p[1] === 'number';

export function keepOf(look: Look): Box | null {
  if (look.keep) return look.keep;
  const act = look.act;
  if (!act) return null;
  const points = [act['p'], act['from'], act['to'], ...['spots', 'points'].flatMap(k => Array.isArray(act[k]) ? act[k] as unknown[] : [])].filter(isPoint);
  if (!points.length) return null;
  const x = points.map(p => p[0]), y = points.map(p => p[1]);
  return [clamp(Math.min(...x) - .09), clamp(Math.min(...y) - .1), clamp(Math.max(...x) + .09), clamp(Math.max(...y) + .1)];
}

export interface Fit { win: number[]; free: number; cam(z: number, x: number, y: number): [z: number, x: number, y: number] }
export function fit(look: Look, [w, h]: readonly [number, number], ratio: number): Fit {
  const base = windowOf(look.win, w, h), keep = keepOf(look);
  if (!keep) return { win: base, free: 0, cam: (z, x, y) => [z, x, y] };
  const [l, t, r, b] = keep, bw = r - l, bh = b - t;
  let win = base;
  const seen = (win: number[]): [number, number] => { const q = w * (win[2] ?? .5) / (h * (win[3] ?? .5)); return [Math.min(1, q / ratio), Math.min(1, ratio / q)] };
  const [sx, sy] = seen(win);
  if (win === FULL && bw > sx + .01) { const half = clamp(w / (ratio * bw * h) / 2, .1, .5); win = [.5, Math.min(half, .5) + (h > w ? .07 : 0), .5, half, 0, 0, 0, .008] }
  else if (win === FULL && bh > sy + .01) { const half = clamp(h * ratio / (bh * w) / 2, .1, .5); win = [1 - half, .5, half, .5, 0, 0, 0, .008] }
  const [vx, vy] = seen(win);
  return {
    win, free: win === base || w <= h ? 0 : (win[0] ?? .5) - (win[2] ?? .5),
    cam(z, x, y) {
      const zoom = Math.max(1, Math.min(z, vx / bw, vy / bh)), hw = vx / zoom / 2, hh = vy / zoom / 2;
      return [zoom, r - hw < l + hw ? clamp(x, r - hw, l + hw) : (l + r) / 2, b - hh < t + hh ? clamp(y, b - hh, t + hh) : (t + b) / 2];
    },
  };
}
