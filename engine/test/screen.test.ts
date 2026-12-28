import assert from 'node:assert/strict';
import test from 'node:test';
import { fit, screenOf } from '../src/screen.ts';
import type { Look } from '../src/types.ts';
import { lens } from '../src/view.ts';

const SCREENS: Array<[number, number, string, string]> = [[390, 844, 'phone', 'tall'], [844, 390, 'phone', 'wide'], [820, 1180, 'tablet', 'tall'], [1180, 820, 'tablet', 'wide'], [1600, 900, 'monitor', 'wide'], [2100, 880, 'monitor', 'ultra']];

test('экран узнаётся по размеру и способу ввода', () => {
  for (const [w, h, form, shape] of SCREENS) { const s = screenOf(w, h, form !== 'monitor'); assert.deepEqual([s.form, s.shape], [form, shape]) }
});

test('главное на картинке видно целиком на любом экране', () => {
  const boxes: Array<[number, number, number, number]> = [[.1, .05, .95, .95], [.55, .05, .97, .7], [.3, .02, .6, .98], [.05, .4, .95, .6]];
  for (const [w, h] of SCREENS) for (const keep of boxes) {
    const look = { keep, x: .1, y: .9, z: 1.6 } as Look, f = fit(look, [w, h], 1.41), l = lens(f.cam(1.6, .1, .9), f.win, 1.41, w, h);
    const [x0, y0] = l.out([keep[0], keep[1]]), [x1, y1] = l.out([keep[2], keep[3]]);
    for (const v of [x0, y0, x1, y1]) assert.ok(v > -.02 && v < 1.02, `${w}×${h} ${keep}: ${[x0, y0, x1, y1].map(v => v.toFixed(2))}`);
  }
});
