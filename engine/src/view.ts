import { clamp } from './math.ts';
import type { Win } from './types.ts';

export type Point = [x: number, y: number];
const SHAPE: Record<string, number[]> = { full: [0, 0, 0, 0], oval: [1, 1, 1, 0], arch: [1, 0, 0, 0], round: [1, 1, 0, 0], plate: [0, 0, 0, 0], torn: [.05, .05, 0, .03], band: [0, 0, 0, .012] };
const PLACE: Record<string, [number, number, number, number]> = { full: [.5, .5, .5, .5], oval: [.7, .5, .24, .43], arch: [.7, .55, .24, .42], round: [.68, .5, .28, .43], plate: [.69, .5, .27, .43], torn: [.69, .5, .28, .45], band: [.5, .42, .5, .3] };
export const FULL = [.5, .5, .5, .5, 0, 0, 0, 0];

export function windowOf(win: Win | undefined, w: number, h: number): number[] {
  if (!win || win === 'full') return FULL;
  const [name, ...at] = typeof win === 'string' ? [win] : win, tall = w <= h;
  let [x, y, a, b] = (at.length ? at : PLACE[name] ?? PLACE['full']) as [number, number, number, number];
  if (tall) [x, y, a, b] = name === 'band' ? [.5, .4, .5, .34] : [.5, .36, Math.min(.46, a * 1.65), Math.min(.34, b * 1.08)];
  if (name === 'round') { const r = Math.min(a * w, b * h); a = r / w; b = r / h }
  return [x, y, a, b, ...(SHAPE[name] ?? SHAPE['full']!)];
}

export interface Lens { in(p: Point): Point; out(p: Point): Point; left: number; top: number; width: number; height: number }
export function lens([z, x, y]: readonly number[] | [number, number, number], win: number[], ratio: number, w: number, h: number): Lens {
  const [cx = .5, cy = .5, a = .5, b = .5] = win, r = w * a / (h * b), sx = (r > ratio ? 1 : r / ratio) / (z ?? 1), sy = (r > ratio ? ratio / r : 1) / (z ?? 1);
  const ox = clamp((x ?? .5) - sx / 2, 0, 1 - sx), oy = clamp((y ?? .5) - sy / 2, 0, 1 - sy), l = cx - a, t = cy - b;
  return {
    left: ox, top: oy, width: sx, height: sy,
    in: ([u, v]) => [ox + (u - l) / (2 * a) * sx, oy + (v - t) / (2 * b) * sy],
    out: ([p, q]) => [l + (p - ox) / sx * 2 * a, t + (q - oy) / sy * 2 * b],
  };
}
