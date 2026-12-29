import { UP, type Aim, type CodePart, type Host, type MakePlay, type Play } from './api.ts';
import { clamp, hash, randomFrom } from './math.ts';
import { el } from './text.ts';
import type { HeroCard, Vars } from './types.ts';
import type { Lens, Point } from './view.ts';

export interface World {
  shake(): void;
  root: HTMLElement;
  size(): [number, number];
  still(): boolean;
  lens(): Lens;
  eye(move: { x?: number; y?: number; zoom?: number; dy?: number; tilt?: number }): void;
  touch(id: string | null): void;
  rub(x: number, y: number): void;
  clear(x: number, y: number): number;
  burst: Host['burst'];
  sound: Host['sound'];
  pluck: Host['pluck'];
  hint(text: string): void;
  t(key: string): string;
  has(key: string): boolean;
  src(asset: string): string;
  vars: Vars;
  heroes: Record<string, HeroCard>;
  warn(text: string): void;
  nested(): string;
  sleep(on: boolean): void;
}
export interface Job { id: string; part: CodePart<MakePlay>; params: Record<string, unknown>; outs: string[]; game: boolean; seed: number; done(out: string): void }
export interface Run {
  tick(dt: number): void;
  key(name: string, down: boolean): boolean;
  aim(x: number, y: number, down: boolean): void;
  want(goal: string): Aim;
  nudge(): void;
  demo(): void;
  off(): void;
  readonly wide: boolean;
  readonly crowd: boolean;
  readonly tries: number;
}

export function perform(world: World, job: Job): Run {
  const { passport } = job.part, wide = job.game || !!passport.wide;
  const box = el('div', world.root, `sm-play p-${passport.id}${job.game ? ' game' : ''}${wide ? ' wide' : ''}`), canvas = el('canvas', box), field = el('div', box, 'field');
  const c = canvas.getContext('2d') as CanvasRenderingContext2D, bar = job.game ? el('i', box, 'progress') : null, finger = el('i', box, 'finger');
  const skip = el('button', box, 'word skip', world.t('pass'));
  skip.hidden = true;
  const P: Aim = { x: 0, y: 0, down: false }, keys: Record<string, boolean> = {};
  let time = 0, idle = 0, demo = false, tries = 0, over = false, held = false, framed = false, wasTouched = false, look: Point[] = [], timers: Array<{ at: number; f: () => void }> = [], random = randomFrom(job.seed), play: Play;
  const params = { ...Object.fromEntries(Object.entries(passport.params).map(([k, p]) => [k, p.default])), ...job.params };

  const finish = (out?: string): void => {
    if (over) return;
    over = true;
    skip.hidden = true;
    world.touch(null);
    job.done(out && job.outs.includes(out) ? out : job.outs[0] ?? 'done');
  };
  const guard = <T>(f: () => T, fallback: T): T => {
    try { return f() } catch (error) {
      world.warn(`lib/play/${passport.id}: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
      finish();
      return fallback;
    }
  };
  const host: Host = {
    get W() { return world.size()[0] }, get H() { return world.size()[1] }, P, keys, get time() { return time }, get still() { return world.still() }, vars: world.vars, heroes: world.heroes, outs: job.outs,
    el: (tag, cls, text, parent) => el(tag, parent ?? field, cls, text),
    img(asset, cls, parent) { const i = el('img', parent ?? field, cls); i.src = world.src(asset); i.alt = ''; i.draggable = false; return i },
    t: world.t, has: world.has, lens: world.lens,
    place(p) { const [x, y] = world.lens().out(p), [w, h] = world.size(); return [x * w, y * h] },
    see(...p) { look = p },
    camera: world.eye,
    shake: world.shake,
    touch: world.touch, rub: (x, y) => world.rub(x / host.W, y / host.H), clear: (x, y) => world.clear(x / host.W, y / host.H),
    burst: world.burst, sound: world.sound, pluck: world.pluck,
    hint: key => world.hint(world.has(key) ? world.t(key) : ''),
    progress: v => bar?.style.setProperty('--v', String(clamp(v))),
    random: () => random(),
    after(seconds, f) { timers.push({ at: time + seconds, f }) },
    frame(src, end) {
      const f = el('iframe', null, 'tale'), back = (e: MessageEvent): void => {
        const data = e.data as { storymaker?: string; ending?: string } | null;
        if (!f.isConnected) return removeEventListener('message', back);
        if (e.source !== f.contentWindow || data?.storymaker !== 'back') return;
        removeEventListener('message', back); f.remove(); framed = false; world.sleep(false); guard(() => end(data.ending ?? ''), undefined);
      };
      f.name = world.nested(); f.allow = 'autoplay; fullscreen'; f.title = document.title; f.src = src;
      f.onload = () => { framed = true; skip.hidden = true; world.sleep(true); f.contentWindow?.focus() };
      addEventListener('message', back); box.append(f);
    },
    pass() { skip.hidden = false },
    fail() {
      if (over || held) return;
      held = true; tries++; P.down = false;
      world.sound('thud', .7);
      const f = el('div', box, 'again words');
      el('p', f, '', world.t('failed'));
      const again = el('button', f, 'word', world.t('again'));
      again.onclick = () => { f.remove(); make() };
      const pass = el('button', f, 'word', world.t('pass'));
      pass.onclick = () => finish();
      again.focus({ preventScroll: true });
    },
    done: finish,
  };
  function make(): void {
    field.replaceChildren(); c.reset(); held = false; time = idle = 0; timers = []; look = [];
    random = randomFrom(job.seed + tries * 7919);
    world.eye({}); bar?.style.setProperty('--v', '0');
    const hint = `hint.${job.id}`, common = `hint.${passport.id}`;
    host.after(1.3, () => host.hint(world.has(hint) ? hint : typeof params['hint'] === 'string' ? params['hint'] : common));
    guard(() => { play = job.part.make(host, params) }, undefined);
  }
  skip.onclick = () => finish();
  make();

  function pan(dt: number): void {
    if (!look.length) return;
    const l = world.lens(), out = (v: number, a: number, s: number, lo: number, hi: number): number => Math.min(0, v - a - s * lo) + Math.max(0, v - a - s * hi);
    let dx = 0, dy = 0;
    for (const [x, y] of look) { dx += out(x, l.left, l.width, .16, .84); dy += out(y, l.top, l.height, .14, .7) }
    if (Math.abs(dx) + Math.abs(dy) < .002) return;
    const k = world.still() ? 1 : 1 - .93 ** (dt * 60);
    world.eye({ x: clamp(l.left + l.width / 2 + dx * k, l.width / 2, 1 - l.width / 2), y: clamp(l.top + l.height / 2 + dy * k, l.height / 2, 1 - l.height / 2) });
  }
  const want = (goal: string): Aim => over ? UP : held ? { ...button(box.querySelector('.again .word')), down: time % .36 < .13 } : guard(() => play.want(goal), UP);
  const button = (e: Element | null): { x: number; y: number } => { const r = e?.getBoundingClientRect(), o = world.root.getBoundingClientRect(); return r ? { x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top } : { x: 0, y: 0 } };

  return {
    wide, crowd: !!passport.crowd,
    get tries() { return tries },
    tick(dt) {
      if (over) return;
      time += dt;
      if (held) return;
      idle += dt;
      if (time > 15 && !framed) skip.hidden = false;
      const [w, h] = world.size(), q = Math.min(devicePixelRatio, 1.5), W = Math.floor(w * q), H = Math.floor(h * q);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H }
      c.setTransform(q, 0, 0, q, 0, 0); c.clearRect(0, 0, w, h);
      pan(dt);
      for (const t of timers.filter(t => t.at <= time)) { timers.splice(timers.indexOf(t), 1); if (!over && !held) guard(t.f, undefined) }
      if (!over && !held) guard(() => play.tick(dt, c), undefined);
      const ghost = (demo || !!passport.ghost && !wasTouched && idle > 10) && !over && !held;
      finger.classList.toggle('on', ghost);
      if (ghost) { const a = want(job.outs[0] ?? 'win'); if (a.x || a.y) { finger.style.transform = `translate(${a.x}px,${a.y}px)`; finger.classList.toggle('down', a.down) } }
    },
    key(name, down) {
      if (over || held) return false;
      keys[name] = down; idle = 0; wasTouched ||= down;
      if (down) guard(() => play.key?.(name), undefined);
      return true;
    },
    aim(x, y, down) { P.x = x; P.y = y; P.down = down && !held; if (down) { idle = 0; wasTouched = true; demo = false } },
    want,
    demo() { demo = true },
    nudge() { box.classList.remove('nudge'); void box.offsetWidth; box.classList.add('nudge') },
    off() { if (framed) world.sleep(false); over = true; box.remove(); world.touch(null); world.eye({}) },
  };
}
export const seedOf = (seed: number, id: string): number => hash(`${seed}:${id}`);
