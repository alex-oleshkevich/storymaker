import { hold, tap, UP, type Host, type Play } from '../../../src/api.ts';
import { clamp, mix } from '../../../src/math.ts';

type Item = [x: number, y: number, r: number, name: string, pic?: string, turn?: number];
export default (h: Host, given: { items: Item[]; sec: number; zoom: number; miss: number; help: number; dark: boolean; sound: string }): Play => {
  const spots = given.items.map(i => ({ i, luck: h.random() })), o = { ...given, items: spots.filter(({ i, luck }) => !i[4] || !spots.some(s => s.i[3] === i[3] && s.luck > luck)).map(s => s.i) };
  const pad = h.el('div', 'pad'), cross = h.el('i', 'cross'), hud = h.el('div', 'search'), clock = o.sec ? h.el('b', 'time', '', hud) : null, found = new Set<number>();
  const things = o.items.map(([, , , , pic, turn = 0]) => { if (!pic) return null; const i = h.img(pic, 'stash'); i.style.setProperty('--turn', `${turn}deg`); return i });
  const chips = o.items.map(([, , , name, pic]) => { const c = h.el('span', `lost${pic ? ' drawn' : ''}`, undefined, hud); if (pic) h.img(pic, '', c); h.el('span', '', h.t(name), c); return c });
  hud.setAttribute('role', 'status'); if (o.dark) h.touch('light');
  let grip: { x: number; y: number; cx: number; cy: number; t: number; at: number; far: boolean } | null = null, cx = -1, cy = .5, vx = 0, vy = 0, wx = .5, wy = .5, left = o.sec, quiet = 0, lastTick = 0, end = false, from: [number, number, number, number] | null = null, turnAt = 0;
  const zoom = (): number => h.W > h.H ? o.zoom : 1 + (o.zoom - 1) * .35;
  const size = (r: number): number => Math.max(20, r * h.W / h.lens().width);
  const keepIn = (): void => { const { width, height } = h.lens(); cx = clamp(cx, width / 2, 1 - width / 2); cy = clamp(cy, height / 2, 1 - height / 2) };
  function look(x: number, y: number): void {
    const bar = hud.getBoundingClientRect(), all = pad.getBoundingClientRect();
    if (end || x > bar.left - all.left && x < bar.right - all.left && y > bar.top - all.top && y < bar.bottom - all.top) return;
    const near = o.items.map(([a, b, r], i) => { const [p, q] = h.place([a, b]); return [i, Math.hypot(p - x, q - y) / Math.max(30, size(r) * 1.15)] as const }).filter(([i, d]) => d < 1 && !found.has(i)).sort((a, b) => a[1] - b[1])[0];
    if (!near) { h.sound('thud', .25); const no = h.el('b', 'miss', o.sec && o.miss ? `−${o.miss}` : '×'); no.style.left = `${x}px`; no.style.top = `${y}px`; h.after(.8, () => no.remove()); if (o.sec && o.miss) { left -= o.miss; clock?.classList.remove('hit'); void clock?.offsetWidth; clock?.classList.add('hit') } return }
    const [i] = near, chip = chips[i], thing = things[i];
    found.add(i); quiet = 0; chip?.classList.add('got'); h.sound(o.sound, .75); h.burst('star', x, y, 14); h.progress(found.size / o.items.length);
    if (thing && chip) { const a = thing.getBoundingClientRect(), b = chip.getBoundingClientRect(); thing.classList.add('got'); if (h.still) thing.hidden = true; else thing.animate([{}, { scale: 1.5, offset: .3 }, { translate: `calc(-50% + ${b.left + b.width / 2 - a.left - a.width / 2}px) calc(-50% + ${b.top + b.height / 2 - a.top - a.height / 2}px)`, scale: .2, opacity: 0 }], { duration: 850, easing: 'ease-in-out', fill: 'forwards' }) }
    if (found.size === o.items.length) { end = true; h.after(1.6, () => h.done('win')) }
  }
  pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); vx = vy = 0; cross.classList.remove('on'); grip = { x: e.clientX, y: e.clientY, cx, cy, t: h.time, at: e.timeStamp, far: false } };
  pad.onpointermove = e => {
    if (!grip || o.dark) return;
    const { width, height } = h.lens(), dx = e.clientX - grip.x, dy = e.clientY - grip.y;
    if (Math.hypot(dx, dy) > 12) grip.far = true;
    if (!grip.far) return;
    const was = [cx, cy] as const, sec = Math.max(.004, (e.timeStamp - grip.at) / 1000);
    grip.at = e.timeStamp;
    cx = grip.cx - dx / h.W * width; cy = grip.cy - dy / h.H * height; keepIn(); vx = mix(vx, (cx - was[0]) / sec, .5); vy = mix(vy, (cy - was[1]) / sec, .5);
  };
  pad.onpointerup = e => { const g = grip; grip = null; if (g && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 14 && h.time - g.t < .7) { vx = vy = 0; look(h.P.x, h.P.y) } };
  pad.onpointercancel = () => { grip = null };
  return {
    key(name) {
      const on = cross.classList.contains('on');
      if (name.startsWith('Arrow') && !on) { cross.classList.add('on'); wx = cx; wy = cy }
      if ((name === 'Enter' || name === ' ') && on) { const [x, y] = h.place([wx, wy]); look(x, y) }
    },
    tick(dt) {
      const l = h.lens();
      if (cx < 0) { cx = l.left + l.width / 2; cy = l.top + l.height / 2 }
      const kx = Number(!!h.keys['ArrowRight']) - Number(!!h.keys['ArrowLeft']), ky = Number(!!h.keys['ArrowDown']) - Number(!!h.keys['ArrowUp']);
      const keys = cross.classList.contains('on'), lamp = keys ? h.place([wx, wy]) : [h.P.x, h.P.y];
      if (keys) {
        wx = clamp(wx + kx * dt * .4); wy = clamp(wy + ky * dt * .5); cx = mix(cx, wx, Math.min(1, dt * 8)); cy = mix(cy, wy, Math.min(1, dt * 8)); vx = vy = 0;
        cross.style.left = `${lamp[0]}px`; cross.style.top = `${lamp[1]}px`; if (o.dark) h.rub(lamp[0] ?? 0, lamp[1] ?? 0);
      } else if (o.dark && (h.P.x || h.P.y)) {
        const edge = (v: number): number => Math.max(0, v - .8) * 5 - Math.max(0, .2 - v) * 5;
        cx += edge(h.P.x / h.W) * dt * .3; cy += edge(h.P.y / h.H) * dt * .3;
      } else if (!grip) { const drag = .9 ** (dt * 60); cx += vx * dt; cy += vy * dt; vx *= drag; vy *= drag }
      keepIn(); h.camera({ x: cx, y: cy, zoom: zoom() });
      if (cy + l.height / 2 > .99 && l.top > .01) hud.classList.add('up'); else if (cy - l.height / 2 < .01) hud.classList.remove('up');
      o.items.forEach(([x, y, r], i) => {
        const e = things[i];
        if (!e || found.has(i)) return;
        const [p, q] = h.place([x, y]), s = size(r) * 2;
        e.style.left = `${p}px`; e.style.top = `${q}px`; e.style.width = e.style.height = `${s}px`;
        if (o.dark) e.style.filter = `brightness(${(.3 + .85 * Math.exp(-(((p - (lamp[0] ?? 0)) / h.H) ** 2 + ((q - (lamp[1] ?? 0)) / h.H) ** 2) * 9 * Math.max(1.2, 1.6 * h.H / h.W))).toFixed(2)})`;
      });
      if (end) return;
      quiet += dt;
      if (o.help && quiet > o.help) {
        quiet = o.help - 3.5;
        const next = o.items.find((_, i) => !found.has(i));
        if (next) { const [p, q] = h.place([next[0], next[1]]); h.burst('spark', clamp(p, 26, h.W - 26), clamp(q, 60, h.H - 90), 7) }
      }
      if (!clock) return;
      left -= dt;
      const s = Math.max(0, Math.ceil(left)); clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; clock.classList.toggle('few', s <= 10);
      if (s <= 10 && s !== lastTick) { lastTick = s; h.sound('tick', .5) }
      if (left <= 0) { end = true; if (h.outs.includes('lose')) h.done('lose'); else h.fail() }
    },
    want(goal) {
      const next = goal === 'lose' ? undefined : o.items.find((_, i) => !found.has(i));
      if (!next || end) return UP;
      const [p, q] = h.place([next[0], next[1]]), up = hud.classList.contains('up'), wall = hud.offsetHeight + 24, seen = p > 8 && p < h.W - 8 && q > (up ? wall + 48 : 56) && q < h.H - (up ? 8 : wall);
      if (seen) { if (from) { from = null; turnAt = h.time } return h.time - turnAt < .5 ? UP : tap(h, p, q) }
      if (o.dark) return { x: clamp(p, 4, h.W - 4), y: clamp(q, 4, h.H - 4), down: false };
      if (!from || h.time - turnAt > 1.2) { turnAt = h.time; const dx = clamp(h.W / 2 - p, -h.W * .8, h.W * .8), dy = clamp(h.H / 2 - q, -h.H * .6, h.H * .6); from = [h.W / 2 - dx / 2, h.H / 2 - dy / 2, dx, dy] }
      const t = h.time - turnAt, k = clamp((t - .15) / .5);
      return t < .08 || t > .8 ? UP : hold(from[0] + from[2] * k, from[1] + from[3] * k);
    },
  };
};
