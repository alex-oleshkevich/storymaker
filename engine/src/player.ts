import type { Aim, Form, Parts } from './api.ts';
import { UP } from './api.ts';
import { bursts } from './burst.ts';
import type { Cursor } from './cursor.ts';
import { camera, frameAt, type Scene } from './frame.ts';
import { renderer, type Side } from './gl.ts';
import { perform, seedOf, type Run, type World } from './host.ts';
import type { I18n } from './i18n.ts';
import { clamp, mix, smooth } from './math.ts';
import { looksOf, segmentsOf, use } from './scene.ts';
import { sound, type SoundState } from './sound.ts';
import type { Store } from './store.ts';
import { Tape } from './tape.ts';
import { edge, el, letters, say } from './text.ts';
import type { Beat, Bundle, Gate, Look, Save, Toy } from './types.ts';
import { fit, screenOf } from './screen.ts';
import { FULL, lens, type Lens } from './view.ts';

export interface Settings { music: number; sfx: number; voice: number; sound: boolean; captions: boolean; size: number; auto: boolean; still: boolean }
export type Slot = Save & { bg: string; text: string; place?: string };
export interface Events { ending(gate: Extract<Gate, { kind: 'ending' | 'end' }>, beat: number): void; menu(): void; live(on: boolean): void; warn(text: string): void; back?(): void; edge?(): void; at?(beat: Beat, u: number): void; save?(slot: Slot): void; slow?(fps: number): void; stalled?(ms: number): void }
interface Ride { n: number; from: number; sec: number; t0: number; late: number; d: number }
interface Down { x: number; y: number; t: number; px: number; py: number; n: number; rub: boolean; axis?: 'x' | 'y'; bx: number; by: number; id: number }
interface Group { a: number; b: number; form?: Form; layer?: HTMLElement }

const RUB = new Set(['dark', 'fog', 'blur', 'paper']);
const LETTER = .022;
const EMPTY: Scene = { looks: [], beats: [], segments: [], size: [1, 1], ratio: () => 1.41, local: () => 1, eye: {}, eyeAt: -1, lift: 0, crowd: 1, touch: null };

export function player(root: HTMLElement, bundle: Bundle, parts: Parts, words: I18n, settings: Settings, store: Store, mark: Cursor, on: Events) {
  const plain = el('div', root, 'sm-plain'), stage = el('canvas', root, 'sm-stage'), bits = el('canvas', root, 'sm-bits');
  const shade = el('div', root, 'sm-mood'), formsBox = el('div', root, 'sm-forms'), cardsBox = el('div', root, 'sm-cards'), acts = el('div', root, 'sm-acts'), hintBox = el('div', root, 'sm-hint'), captionBox = el('div', root, 'sm-caption'), live = el('div', root, 'sm-live');
  live.setAttribute('aria-live', 'polite'); hintBox.setAttribute('role', 'status'); stage.setAttribute('aria-hidden', 'true');
  const measure = (): [number, number] => [root.clientWidth || 1, root.clientHeight || 1];
  let area = measure();
  const size = (): [number, number] => area, tall = (): boolean => { const [w, h] = size(); return w <= h };
  const still = (): boolean => settings.still;
  const gl = renderer(stage, parts, bundle.assets, still, on.warn), fx = bursts(bits);
  root.classList.toggle('nogl', !gl);
  const ratio = (asset: string): number => gl?.ratio(asset) ?? 1.41, coarse = matchMedia('(pointer: coarse)');
  const dress = (): void => { const s = screenOf(...size(), coarse.matches); Object.assign(root.dataset, { form: s.form, shape: s.shape }); root.classList.toggle('short', s.short); root.classList.toggle('touch', s.touch) };
  dress(); coarse.addEventListener('change', dress);
  const heard: SoundState = { looks: [], u: 0, t: 0, enter: '', volumes: settings, base: bundle.theme.sound };
  let captionAt: ReturnType<typeof setTimeout> | undefined, hintAt: ReturnType<typeof setTimeout> | undefined, idleAt: ReturnType<typeof setTimeout> | undefined;
  const snd = sound(bundle.sounds, heard, {
    live: on.live,
    hit(name) {
      if (!settings.captions || !words.has(`sound.${name}`)) return;
      captionBox.textContent = `[${words.t(`sound.${name}`)}]`; captionBox.classList.add('on');
      clearTimeout(captionAt); captionAt = setTimeout(() => captionBox.classList.remove('on'), 1800);
    },
  });

  let tape: Tape | null = null, scene: Scene = { ...EMPTY, size: size(), ratio, local }, groups: Group[] = [], pos = 0, u = 0, cur = -1, ride: Ride | null = null, down: Down | null = null, paused = false, wasTall = tall();
  let run: Run | null = null, runGame = false, settled = false, clock = 0, played = 0, entered = 0, first = true, tilt = 0, asleep = false, shown = '', lastWheel = 0, autoAt = 0, typedUntil = 0, keyboard = false, voiceAt = 0, lag = 0, axis: 'x' | 'y' = 'y', wheel = { at: 0, began: 0, last: 0, sum: 0, n: 0, done: true };
  let veil: { side: Side; t0: number; late: number } | null = null, shownSide: Side | null = null, frozen = false, age = 0, flow = 1, drawn = false, painted = { at: 0, key: '', looks: scene.looks }, picking = false, turned = store.get('turned', false);
  const cards = new Map<number, HTMLElement>(), picks = new Map<number, HTMLElement>(), held = new Map<number, number>(), cleared = new Set<string>(), found = new Set<Toy>(), fired = new Set<number>(), read = new Set(store.get<string[]>('read', []));

  function local(n: number): number {
    const look = scene.looks[n];
    if (still() || !look?.keys && !look?.cues) return 1;
    return n === cur ? clamp((clock - entered) / (look.sec ?? 4)) : held.get(n) ?? (n < cur ? 1 : 0);
  }
  const look = (n = cur): Look | undefined => scene.looks[n];
  const beat = (n = cur): Beat | undefined => scene.beats[n];
  const last = (): number => scene.beats.length - 1;
  const lensAt = (n: number): Lens => { const [w, h] = size(), l = look(n); return lens(camera(scene, n), l ? fit(l, [w, h], ratio(l.bg)).win : FULL, ratio(l?.bg ?? ''), w, h) };
  const top = (n: number): number => { const i = scene.looks.findIndex((l, i) => i >= n && l.act && !cleared.has(scene.beats[i]?.id ?? '')); return i < 0 ? last() : i };
  const src = (asset: string): string => bundle.assets[asset]?.src ?? '';
  const shake = (): void => { if (!still()) stage.animate([{ transform: 'none' }, { transform: 'translate(9px,5px)' }, { transform: 'translate(-7px,-3px)' }, { transform: 'none' }], 260) };
  const hint = (text: string): void => { hintBox.textContent = text; hintBox.classList.toggle('on', !!text) };
  const words1 = (b: Beat): string => b.stub || words.line(b.id, b.text);

  const world: World = {
    root: acts, size, still, lens: () => lensAt(cur),
    eye(move) {
      if (!Object.keys(move).length) { scene.eye = {}; tilt = 0; return }
      const { tilt: t, ...eye } = move;
      scene.eye = { ...scene.eye, ...eye }; scene.eyeAt = cur;
      if (t !== undefined) tilt = still() ? 0 : t;
    },
    touch(id) { scene.touch = id; scene.eyeAt = cur; if (id) gl?.wipe() },
    rub: (x, y) => gl?.touch(x, y, false), clear: (x, y) => gl?.clear(x, y) ?? 1,
    burst: (kind, x, y, n) => fx.add(kind, x, y, n), sound: (name, gain, o) => snd.play(name, gain, o), pluck: (f, g) => snd.pluck(f, g),
    hint, shake, t: words.t, has: words.has, src, get vars() { return beat()?.vars ?? {} }, heroes: bundle.heroes, warn: on.warn,
    nested: () => `sm:${JSON.stringify({ ...settings, lang: words.lang })}`, sleep(v) { asleep = v; snd.hush(v); if (!v) on.back?.() },
  };

  function rebuild(from = 0): void {
    if (!tape) return;
    scene.size = size(); scene.beats = tape.beats;
    scene.looks = looksOf(bundle, tape.beats, tall(), from, scene.looks);
    scene.segments = segmentsOf(scene.looks); heard.looks = scene.looks;
    for (const all of [cards, picks]) for (const [n, c] of all) if (n >= from - 1) { c.remove(); all.delete(n) }
    const was = groups;
    groups = [];
    scene.looks.forEach((l, i) => {
      if (!l.form) return;
      const prev = groups.at(-1), before = scene.looks[i - 1];
      if (prev && prev.b === i - 1 && before?.key === l.key && JSON.stringify(before.form) === JSON.stringify(l.form)) prev.b = i;
      else groups.push({ a: i, b: i });
    });
    for (const g of was) { const same = from && groups.find(x => x.a === g.a && x.b === g.b && x.b < from); if (same) Object.assign(same, g); else g.layer?.remove() }
    if (!from && cur >= 0 && cur < scene.looks.length) card(cur)?.classList.add('shown');
  }

  const asks = (n: number): Extract<Gate, { kind: 'choice' }> | null => { const g = beat(n)?.gate; return g?.kind === 'choice' ? g : null };
  function card(n: number): HTMLElement | null {
    const have = cards.get(n), b = beat(n), l = look(n);
    if (!b || !l) return null;
    const choice = asks(n);
    if (choice && !picks.has(n)) options(n, choice);
    if (have) return have;
    const text = words1(b), own = groups.some(g => n >= g.a && n <= g.b && g.form?.own);
    if (!text || own) return null;
    const c = el('div', cardsBox, `sm-card off by-${l.driver} ${choice ? `asks${l.on ? ' high' : ''}` : `at-${l.at ?? (l.driver === 'click' ? 'b' : 'lb')}${l.look ? ` as-${l.look}` : ''}`}${b.off ? ' voice' : ''}${b.stub ? ' stub' : ''}`);
    const [clip, e] = choice || l.driver === 'click' || l.look ? edge('') : edge(bundle.theme.edge);
    c.style.setProperty('--edge', clip); c.style.setProperty('--e', `${e}px`);
    const hero = bundle.heroes[b.who];
    if (hero) { const name = el('div', c, 'name', words.has(`hero.${b.who}`) ? words.t(`hero.${b.who}`) : hero.name); name.style.setProperty('--who', hero.color) }
    const box = el('div', c, 'text'), type = l.type ?? (l.driver === 'click' ? 'char' : '');
    say(box, text);
    if (type && type !== 'none' && !still()) { c.classList.add('type'); c.dataset['type'] = String(letters(box, type) * (type === 'word' ? 4 : 1)) }
    cards.set(n, c);
    return c;
  }
  function options(n: number, gate: Extract<Gate, { kind: 'choice' }>): void {
    const l = look(n), at = Object.values(l?.cast ?? {}).map(h => h.x), x = at[0] ?? .5;
    const where = l?.on ? 'pins' : gate.options.length > 6 ? 'many' : at.length !== 1 ? 'mid' : x < .4 ? 'right' : x > .6 ? 'left' : 'sides';
    const box = el('div', cardsBox, `sm-choice words off ${where}`);
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', words1(beat(n) as Beat));
    for (const o of gate.options) {
      const b = el('button', box, `word opt${gate.done === o.id ? ' taken' : ''}${l?.on?.[o.id] ? ' pin' : ''}`, words.line(o.id, o.text));
      b.dataset['id'] = o.id;
      if (gate.done) { b.disabled = gate.done === o.id; b.hidden = gate.done !== o.id }
      b.onclick = () => choose(n, o.id);
    }
    if (gate.done && gate.options.length > 1) {
      const other = el('button', box, 'word other', words.t('other'));
      other.onclick = () => { const all = [...box.querySelectorAll<HTMLButtonElement>('.opt')]; for (const b of all) b.hidden = false; other.remove(); all.find(b => !b.disabled)?.focus({ preventScroll: true }) };
    }
    picks.set(n, box);
  }
  function choose(n: number, id: string): void {
    const box = picks.get(n), was = tape;
    if (!tape || !asks(n) || picking) return;
    picking = true; if (box) box.inert = true;
    box?.classList.add('chosen'); box?.querySelector(`[data-id="${CSS.escape(id)}"]`)?.classList.add('picked');
    if (!bundle.theme.menu?.sound?.pick) snd.play(bundle.theme.tap ?? 'page', .4);
    setTimeout(() => {
      picking = false; if (box) box.inert = false;
      const gate = asks(n);
      if (!tape || tape !== was || cur !== n || !gate) return;
      if (gate.done) tape.rewind(tape.gateAt(n));
      if (!tape.choose(id)) return;
      rebuild(n + 1); preload(n); autosave();
      go(n + 1);
    }, still() ? 0 : 420);
  }

  const forks = new Map<Gate, Look[]>();
  function preload(n: number): void {
    const near = [look(n), veil?.side.look, look(n - 1), look(n + 1), look(n + 2), look(n + 3)].filter(l => l !== undefined), gate = tape?.gate;
    if (tape && gate && n + 3 > last()) { let next = forks.get(gate); if (!next) forks.set(gate, next = looksOf(bundle, tape.peek(), tall())); near.push(...next) }
    gl?.warm(near);
    gl?.keep([...new Set(near.flatMap(l => [l.bg, ...Object.entries(l.cast).map(([id, h]) => `hero/${id}.${h.mood}`)]))].filter(Boolean));
  }
  function go(n: number, sec?: number): void {
    n = clamp(n, 0, last());
    if (!settings || still()) { pos = u = n; ride = null; return }
    const a = look(Math.round(pos)), b = look(n), same = a?.key === b?.key;
    ride = { n, from: pos, sec: sec ?? (same ? .5 : Number(b?.enter['sec'] ?? 1.5)), t0: 0, late: performance.now() + 3500, d: Math.sign(n - pos) };
  }
  const isPlayed = (n: number): boolean => { const b = beat(n); return b?.gate?.kind === 'game' && !!b.gate.done && !b.text };
  function move(d: number): void {
    if (!tape || paused || still() && Math.round(pos) !== cur) return;
    const here = Math.round(ride?.n ?? u);
    if (d > 0 && here >= top(here)) return block();
    let n = here + d;
    while (n > 0 && n < last() && isPlayed(n)) n += d;
    if (n < 0) return;
    const hurry = ride?.d === d && ride.t0 > 0;
    go(hurry ? here : n, hurry ? .3 : undefined);
  }
  function block(): void {
    const gate = beat()?.gate;
    if (run) { run.nudge(); snd.play('thud', .3); return }
    if (gate?.kind === 'ending' || gate?.kind === 'end') { if (settled) on.ending(gate, cur); return }
    const c = picks.get(cur);
    if (gate?.kind === 'choice' && c) { c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge') }
  }
  function forward(): void {
    const c = cards.get(cur);
    if (c?.classList.contains('type') && !c.classList.contains('shown') && clock < typedUntil) { c.classList.add('shown'); typedUntil = 0; return }
    move(1);
  }

  function stopRun(): void { run?.off(); run = null; runGame = false; tilt = 0; root.classList.remove('playing'); hint('') }
  function startAct(n: number): void {
    const act = look(n)?.act, b = beat(n);
    if (!act || !b || cleared.has(b.id)) return;
    const part = parts.play[act.id];
    if (!part) { on.warn(`нет касания ${act.id}`); cleared.add(b.id); return }
    run = perform(world, {
      id: b.id, part, params: act, outs: ['done'], game: false, seed: seedOf(tape?.seed ?? 1, b.id),
      done() {
        cleared.add(b.id); hint('');
        const mine = run, wait = Number(act['wait'] ?? 900);
        setTimeout(() => { if (run !== mine || cur !== n) return; if (act['stay']) return; if (n < last()) move(1) }, wait);
      },
    });
  }
  function startGame(n: number): void {
    const gate = beat(n)?.gate, l = look(n);
    if (gate?.kind !== 'game' || gate.done || !l || !tape) return;
    const b = beat(n), part = parts.play[gate.game], params = l.play[gate.game] as Record<string, unknown> | undefined;
    const end = (out: string): void => {
      const outs = gate.outs;
      if (!tape || cur !== n) return;
      setTimeout(() => {
        if (!tape || cur !== n || gate.done) return;
        stopRun();
        if (!tape.finish(out || outs[0]?.id || '')) { on.warn(`у игры ${gate.id} нет исходов`); return }
        rebuild(n + 1); preload(n); autosave(); go(n + 1);
      }, 350);
    };
    if (!part) { on.warn(`нет игры ${gate.game}`); return end('') }
    root.classList.add('playing'); runGame = true;
    run = perform(world, { id: gate.id, part, params: params ?? {}, outs: gate.outs.map(o => o.id), game: true, seed: seedOf(tape.seed, b?.id ?? ''), done: end });
  }

  function arrive(n: number): void {
    const from = cur;
    if (from >= 0) held.set(from, local(from));
    stopRun(); snd.speak(undefined); voiceAt = 0;
    cur = n; settled = false; first = from < n && !held.has(n); entered = clock - (held.get(n) ?? (from > n ? 1 : 0)) * (look(n)?.sec ?? 4);
    fired.clear(); scene.eye = {}; scene.eyeAt = n; scene.touch = null;
    const l = look(n), b = beat(n), moved = look(from)?.key !== l?.key;
    if (moved) found.clear();
    preload(n);
    const c = card(n);
    typedUntil = c?.dataset['type'] && !c.classList.contains('shown') ? clock + Number(c.dataset['type']) * LETTER + .5 : 0;
    autoAt = 0;
    root.dataset['driver'] = l?.driver ?? '';
    if (b && tape) {
      live.textContent = (bundle.heroes[b.who] ? `${words.has(`hero.${b.who}`) ? words.t(`hero.${b.who}`) : bundle.heroes[b.who]?.name}: ` : '') + words1(b);
      if (!read.has(b.id)) { read.add(b.id); if (moved) store.set('read', [...read]) }
      if (moved) { autosave(); unlock(l?.scene ?? '') }
      startAct(n);
      on.at?.(b, u);
    }
    clearTimeout(hintAt);
    const tip = moved && !l?.act && l?.hint;
    if (from >= 0 && !turned && tape) store.set('turned', turned = true);
    const turn = !turned && tape && !l?.act && !b?.gate ? `turn.${l?.driver === 'click' ? 'tap' : coarse.matches ? 'touch' : 'mouse'}` : '';
    if (tip || turn) hintAt = setTimeout(() => { if (cur === n) hint(words.t(tip || turn)) }, tip ? 1300 : 2200);
    if (keyboard) setTimeout(() => (acts.querySelector<HTMLElement>('.field button:not(:disabled)'))?.focus({ preventScroll: true }), 300);
  }
  const slot = (): Slot | null => { const b = beat(); return tape && b ? { ...tape.save(bundle.id, bundle.build, cur), at: Date.now(), bg: look()?.bg ?? '', text: words1(b).slice(0, 90), place: b.scene } : null };
  const autosave = (): void => { const s = slot(); if (s) { store.set('auto', s); on.save?.(s) } };
  const known = new Set(read);
  const ahead = (): number => { let n = cur; const limit = top(cur); while (n < limit && known.has(beat(n + 1)?.id ?? '')) n++; return n };
  function seek(to: number): void { for (let i = 0; i < Math.floor(to); i++) cleared.add(scene.beats[i]?.id ?? ''); ride = null; pos = u = clamp(to, 0, last()) }
  function unlock(name: string): void {
    const chapter = bundle.chapters.find(c => c.scene === name), s = slot();
    if (chapter && s) store.set('chapters', { ...store.get<Record<string, Slot>>('chapters', {}), [chapter.id]: s });
  }

  const at = (e: PointerEvent): [number, number] => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] };
  const ui = (e: Event): boolean => !!(e.target as Element).closest?.('button, input, select, a, .sm-sheet, .solid');
  root.addEventListener('pointerdown', e => {
    keyboard = false;
    if (!e.isPrimary || paused || !tape) return;
    const [x, y] = at(e), [w, h] = size();
    run?.aim(x, y, run.wide ? !(e.target as Element).closest('.word, .sm-pause') : !ui(e));
    if (ui(e)) return;
    gl?.touch(x / w, y / h, true); hintBox.classList.remove('on');
    if (run?.wide) return;
    const l = look();
    down = { x, y, t: performance.now(), px: x / w, py: y / h, n: Math.round(ride?.n ?? pos), rub: RUB.has(scene.touch ?? l?.touch?.id ?? ''), bx: x, by: y, id: e.pointerId };
    if (l?.driver !== 'click') ride = null;
  });
  root.addEventListener('pointermove', e => {
    if (!e.isPrimary || paused || !tape) return;
    const [x, y] = at(e), [w, h] = size();
    if (run) run.aim(x, y, e.buttons > 0 && (run.wide || !ui(e) || !!down));
    if (e.pointerType === 'mouse' || down || run?.wide) gl?.touch(x / w, y / h, false);
    if (!down || e.pointerId !== down.id) return;
    const kind = look()?.burst ?? bundle.theme.burst;
    if (kind && Math.hypot(x - down.bx, y - down.by) > 70) { down.bx = x; down.by = y; fx.add(kind, x, y, 3) }
    const d = turn(x, y);
    if (down.axis && !down.rub && !still() && look()?.driver !== 'click') pos = clamp(down.n + clamp(d * 1.15, -.92, .92), 0, top(down.n) + .06);
  });
  function turn(x: number, y: number): number {
    if (!down) return 0;
    const dx = x - down.x, dy = y - down.y, [w, h] = size();
    if (!down.axis && Math.hypot(dx, dy) > 10) axis = down.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    return !down.axis ? 0 : down.axis === 'x' ? -dx / w : -dy / h;
  }
  addEventListener('pointerup', e => {
    if (!e.isPrimary) return;
    const [x, y] = at(e);
    run?.aim(x, y, false);
    if (!down || e.pointerId !== down.id) return;
    const d = turn(x, y), was = down, ms = performance.now() - was.t, tap = Math.hypot(x - was.x, y - was.y) < 14 && ms < 450, l = look();
    down = null;
    if (!tape || paused || !l) return;
    if (l.driver !== 'click') {
      const flick = Math.abs(d) > .035 && ms < 420, far = Math.abs(d) > .2 && !was.rub, to = d && (flick || far) ? was.n + Math.sign(d) : was.n, limit = top(was.n);
      if (to > limit) block();
      go(clamp(to, 0, limit), d ? .85 : .3);
    } else if (l.driver === 'click' && !tap && was.axis === 'x' && Math.abs(d) > .06 && ms < 600 && !was.rub) return move(Math.sign(d));
    if (!tap) return;
    if (was.y < 64) return on.edge?.();
    const hit = toy(was.px, was.py);
    fx.add(hit?.[5] ?? l.burst ?? bundle.theme.burst, was.x, was.y, hit ? 14 : 8);
    if (hit || l.driver !== 'click') snd.play(hit?.[4] ?? l.tap ?? bundle.theme.tap ?? '', .75);
    if (!hit && l.driver === 'click') forward();
  });
  addEventListener('pointercancel', e => { run?.aim(0, 0, false); if (down?.id !== e.pointerId) return; if (look()?.driver !== 'click') go(down.n, .4); down = null });
  addEventListener('blur', () => run?.aim(0, 0, false));
  root.addEventListener('contextmenu', e => e.preventDefault());
  root.addEventListener('wheel', e => {
    if (!tape || paused || e.ctrlKey || run?.wide) return;
    const w = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 30 : 1), l = look();
    if (l?.driver === 'click') return wheelStep(Math.sign(w));
    const now = e.timeStamp, gap = now - wheel.at, fading = gap < 700 && w * wheel.last > 0 && Math.abs(w) < Math.abs(wheel.last), again = now - wheel.began > 700 && Math.abs(w) > Math.abs(wheel.last) * 1.3 + 20;
    if (wheel.done && (gap > 140 && !fading || again)) wheel = { at: now, began: now, last: 0, sum: 0, n: Math.round(ride?.n ?? pos), done: false };
    wheel.at = now; wheel.last = w;
    if (wheel.done) return;
    axis = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? 'x' : 'y'; wheel.sum += clamp(w, -160, 160) / 500;
    const { n, sum } = wheel, limit = top(n), settle = (): void => { const small = Math.abs(sum) < .08, to = small ? n : n + Math.sign(sum); wheel.done = true; if (small) wheel.at = 0; if (to > limit) block(); go(clamp(to, 0, limit), .7) };
    ride = null; pos = clamp(n + sum, 0, limit + .06);
    clearTimeout(idleAt);
    if (Math.abs(sum) >= .5) settle(); else idleAt = setTimeout(settle, 130);
  }, { passive: true });
  function wheelStep(d: number): void { const now = performance.now(); if (now - lastWheel < 420) return; lastWheel = now; if (d > 0) forward(); else move(-1) }
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || !tape || paused) return;
    keyboard = true;
    const button = (e.target as Element | null)?.matches?.('button, input, select');
    if (e.key === 'Escape') { e.preventDefault(); return on.menu() }
    if ((e.target as Element | null)?.matches?.('input[type=range]') && /^(Arrow|Page|Home|End)/.test(e.key)) return;
    const choice = /^[1-9]$/.test(e.key) ? picks.get(cur)?.querySelectorAll<HTMLElement>('.opt')[Number(e.key) - 1] : undefined;
    if (choice && !choice.hidden) return choice.click();
    const box = acts.querySelector('.again, .field .words') ?? (run ? null : picks.get(cur));
    if (box && e.key.startsWith('Arrow') && (run || !asks(cur)?.done)) { e.preventDefault(); mark.steer(e.key, box); return }
    if (run && (runGame || !['ArrowUp', 'PageUp', 'Backspace'].includes(e.key))) {
      if (button && (e.key === ' ' || e.key === 'Enter')) return;
      if (run.key(e.key, true) && (runGame || run.wide)) { if (e.key !== 'Tab') e.preventDefault(); return }
    }
    const fwd = ['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key) || (e.key === ' ' || e.key === 'Enter') && !e.shiftKey && !button, back = ['ArrowUp', 'ArrowLeft', 'PageUp', 'Backspace'].includes(e.key);
    if (!fwd && !back) return;
    e.preventDefault();
    if (e.repeat) return;
    if (fwd) forward(); else move(-1);
  });
  addEventListener('keyup', e => run?.key(e.key, false));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { autosave(); store.set('read', [...read]) } });
  new ResizeObserver(() => {
    area = measure(); scene.size = size(); dress();
    if (tall() !== wasTall) { wasTall = tall(); if (tape) rebuild(); else if (scene.looks.length) title() }
  }).observe(root);

  function toy(px: number, py: number): Toy | undefined {
    const toys = look()?.toys;
    if (!toys || Math.abs(u - cur) > .05) return;
    const l = lensAt(cur), [x, y] = l.in([px, py]), [w, h] = size(), wide = ratio(look()?.bg ?? '');
    const t = toys.map(t => [t, Math.hypot((t[0] - x) * wide, t[1] - y) / t[2]] as const).filter(t => t[1] < 1).sort((a, b) => a[1] - b[1])[0]?.[0];
    if (!t) return;
    gl?.toy(t[0], t[1], t[2], t[3]);
    if (t[6]) {
      const word = el('b', cardsBox, 'sm-pop', words.t(t[6])), [a, b] = l.out([t[0], t[1] - t[2]]);
      word.style.left = `${clamp(a, .12, .88) * w}px`; word.style.top = `${clamp(b, .1, .8) * h}px`;
      word.onanimationend = () => word.remove(); setTimeout(() => word.remove(), 1600);
    }
    found.add(t);
    if (toys.every(x => found.has(x))) { found.clear(); setTimeout(() => { for (const x of [.2, .5, .8]) fx.add('star', x * w, h * .3, 14); snd.play('chime', .8) }, 500) }
    return t;
  }
  setInterval(() => {
    const toys = look()?.toys, t = toys?.find(t => !found.has(t));
    if (!t || down || paused || document.hidden || Math.abs(u - cur) > .01) return;
    const [x, y] = lensAt(cur).out([t[0], t[1]]), [w, h] = size();
    if (x > .04 && x < .96) { fx.add('spark', x * w, y * h, 3); gl?.toy(t[0], t[1], t[2], 'glow') }
  }, 4200);

  function drawForms(n: number, off: number, dt: number): void {
    for (const g of groups) {
      if (n < g.a - 1 || n > g.b + 1) { if (g.layer) { g.layer.remove(); delete g.layer; delete g.form } continue }
      const use = look(g.a)?.form, part = use && parts.form[use.id];
      if (!use || !part) { if (use) on.warn(`нет формы ${use.id}`); g.form ??= { draw() {} }; continue }
      if (!g.form) {
        g.layer = el('div', formsBox, `sm-form f-${use.id}`);
        const defaults = Object.fromEntries(Object.entries(part.passport.params).map(([k, p]) => [k, p.default]));
        g.form = part.make({
          layer: g.layer, beats: scene.beats.slice(g.a, g.b + 1).map((b, i) => ({ id: b.id, n: g.a + i, text: words1(b), who: b.who })),
          get still() { return still() }, get size() { return size() }, lens: () => lensAt(clamp(cur, g.a, g.b)), place(p) { const [x, y] = lensAt(clamp(cur, g.a, g.b)).out(p), [w, h] = size(); return [x * w, y * h] },
          src, t: words.t, shake, sound: (name, gain) => snd.play(name, gain),
        }, { ...defaults, ...use });
        if (g.form.own) for (let i = g.a; i <= g.b; i++) { cards.get(i)?.remove(); cards.delete(i) }
      }
      const here = n >= g.a && n <= g.b;
      g.layer?.classList.toggle('off', !here || off > (g.form.own ? .46 : .3) && (u < g.a || u > g.b));
      g.form.draw({ u, n, on: here, dt });
    }
  }

  let was = 0;
  function frame(ms: number): void {
    const gap = ms - was, dt = Math.min(.1, gap / 1000);
    was = ms;
    requestAnimationFrame(frame);
    if (!scene.looks.length || asleep) return;
    if (!paused) { clock += dt; played += Math.min(dt, .05) }
    const asking = !!tape && !!asks(cur) && !asks(cur)?.done && !ride;
    flow = mix(flow, frozen ? 0 : asking ? .25 : 1, 1 - Math.exp(-dt * 6)); age += dt * flow;
    root.classList.toggle('choosing', asking && !look()?.on);
    if (gap > 1000 && gap < 6e4 && !document.hidden) on.stalled?.(gap);
    lag = mix(lag, dt, .02);
    if (lag > .045 && clock > 5) { on.slow?.(Math.round(1 / lag)); lag = 0 }
    if (ride) {
      const r = ride, want = look(r.n);
      if (paused && r.t0) r.t0 += gap;
      if (!r.t0) { if (!gl || !want?.bg || gl.ready(want.bg) || look(cur)?.bg === want.bg || ms > r.late) r.t0 = ms }
      else {
        const t = clamp((ms - r.t0) / r.sec / 1000), e = t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
        pos = mix(r.from, r.n, e);
        if (t >= 1) { ride = null }
      }
    }
    u = still() || Math.abs(pos - u) > 2.5 ? pos : u + (pos - u) * (1 - Math.exp(-dt * 14));
    if (Math.abs(pos - u) < 5e-4) u = pos;
    const n = clamp(Math.round(u), 0, scene.looks.length - 1), off = Math.abs(u - n);
    let f = frameAt(scene, u);
    if (veil) {
      if (!veil.t0 && (gl?.ready(look(n)?.bg ?? '') || ms > veil.late)) veil.t0 = ms;
      const t = veil.t0 ? clamp((ms - veil.t0) / 1500) : 0;
      if (t < 1) f = { ...f, a: veil.side, b: f.a, t: smooth(t), enter: use(bundle.theme.enter ?? 'soft') };
      if (t >= .6 && cur < 0) arrive(n);
      if (t >= 1) veil = null;
    } else if (n !== cur) arrive(n);
    const here = cur === n;
    const c = cards.get(n), near = look(n), free = near ? fit(near, size(), ratio(near.bg)).free : 0;
    if (c) { c.classList.toggle('aside', free > .18); c.style.setProperty('--free', `${(free * size()[0]).toFixed(0)}px`) }
    const room = c?.classList.contains('by-click') && !c.classList.contains('asks') && !runGame ? Math.max(0, c.offsetHeight / size()[1] - (tall() ? .1 : .2)) : 0;
    scene.lift = mix(scene.lift, room, 1 - Math.exp(-dt * 7));
    scene.crowd = mix(scene.crowd, runGame && !run?.crowd ? 0 : 1, 1 - Math.exp(-dt * 6));
    heard.u = u; heard.t = f.t; heard.enter = f.enter?.id ?? '';
    const key = [u, ...size(), scene.lift.toFixed(3), scene.crowd.toFixed(2)].join();
    if (!frozen || flow > .01 || ms - painted.at > 500 || key !== painted.key || scene.looks !== painted.looks) {
      drawn = gl?.draw(f, age, dt * flow, dt, size(), bundle.theme.colors['paper'] ?? '#000') ?? false;
      painted = { at: ms, key, looks: scene.looks };
    }
    shownSide = f.b && f.t > .5 ? f.b : f.a;
    const pic = drawn ? '' : src(look(n)?.bg ?? '');
    if (pic !== shown) { shown = pic; stage.classList.toggle('out', !!pic); plain.style.backgroundImage = pic ? `url("${pic}")` : ''; plain.style.backgroundPosition = `${(look(n)?.x ?? .5) * 100}% 50%` }
    stage.style.transform = tilt ? `rotate(${tilt.toFixed(2)}deg) scale(${(1 + Math.abs(tilt) * .022).toFixed(3)})` : '';
    const mood = mix(f.a.look.mood.power, f.b?.look.mood.power ?? f.a.look.mood.power, f.t), tense = f.b && f.t > .5 ? f.b.look : f.a.look;
    shade.style.opacity = mood.toFixed(3); if (mood) shade.style.setProperty('--mood', tense.mood.power ? tense.mood.color : f.a.look.mood.color);
    fx.draw(dt);
    drawForms(n, here ? off : 1, dt);
    if (c) { const g = beat(n)?.gate; c.classList.toggle('done', here && settled && clock > typedUntil && (!g || ['ending', 'end'].includes(g.kind) || 'done' in g && !!g.done)) }
    for (const all of [cards, picks]) for (const [i, c] of all) {
      if (Math.abs(i - n) > 2) { c.remove(); all.delete(i); continue }
      const scrolls = look(i)?.driver === 'scroll', was = c.classList.contains('off');
      c.classList.toggle('off', i !== n || !here || off > (scrolls ? .45 : .24) || runGame || all === picks && (!settled || clock < typedUntil));
      if (was && all === picks && !c.classList.contains('off') && keyboard) c.querySelector<HTMLElement>('.opt:not(:disabled)')?.focus({ preventScroll: true });
      const map = i === n && look(i)?.on;
      if (map) for (const o of all === picks ? c.querySelectorAll<HTMLElement>('.pin') : []) { const p = map[o.dataset['id'] ?? '']; if (p) { const [x, y] = lensAt(i).out(p), [w, h] = size(); o.style.left = `${clamp(x, .1, .9) * w}px`; o.style.top = `${clamp(y, .12, .9) * h}px` } }
      if (scrolls) { const far = (i - u) * .9, [w, h] = size(); c.style.translate = axis === 'x' ? `${(far * w).toFixed(1)}px 0` : `0 ${(far * h).toFixed(1)}px` }
    }
    if (!tape || paused) return;
    if (n + 1 <= last()) card(n + 1);
    if (!settled && here && off < .02 && !ride) { settled = true; if (bundle.voices[words.lang]?.[beat(n)?.id ?? '']) voiceAt = clock + .3; startGame(n) }
    if (voiceAt && clock > voiceAt) { voiceAt = 0; snd.speak(bundle.voices[words.lang]?.[beat(n)?.id ?? '']) }
    run?.tick(Math.min(dt, .05));
    const l = look(n), now = local(n);
    l?.cues?.forEach(([when, name, gain], i) => { if (first && !fired.has(i) && now >= when) { fired.add(i); snd.play(name, gain) } });
    if (!settled || run || beat(n)?.gate || down || voiceAt || snd.speaking) { autoAt = 0; return }
    const text = beat(n)?.text ?? '', need = l?.driver === 'click' && l.sec ? l.sec : settings.auto ? Math.max(l?.sec ?? 0, 1.6 + text.length * .062) : 0;
    if (need) { autoAt ||= clock + need; if (clock > autoAt) { autoAt = 0; move(1) } }
  }
  requestAnimationFrame(frame);

  function cover(cut: boolean): void { veil = !cut && !still() && gl && shownSide?.look.bg ? { side: shownSide, t0: 0, late: performance.now() + 3500 } : null; settled = picking = false }
  function open(next: Tape, n: number, cut = false): void {
    cover(cut || !scene.looks.length); stopRun(); tape = next; ride = null; paused = frozen = false; forks.clear(); held.clear(); cleared.clear(); found.clear();
    for (const all of [cards, picks]) { for (const c of all.values()) c.remove(); all.clear() }
    for (const g of groups) g.layer?.remove();
    groups = []; scene = { ...EMPTY, lift: scene.lift, size: size(), ratio, local }; rebuild(); preload(n);
    for (let i = 0; i < n; i++) cleared.add(scene.beats[i]?.id ?? '');
    snd.reset(); pos = u = n; cur = -1; root.classList.remove('at-title');
  }
  function title(): void {
    cover(!tape); stopRun(); tape = null; ride = null; paused = frozen = false;
    for (const all of [cards, picks]) { for (const c of all.values()) c.remove(); all.clear() }
    for (const g of groups) g.layer?.remove();
    groups = []; hint('');
    const [name = '', variant = ''] = bundle.title.scene.split('.'), b: Beat = { id: 'title', scene: name, variant, who: '', mood: '', off: false, text: '', stub: '', vars: {}, facts: [] };
    const looks = looksOf(bundle, [b], tall()).map(l => ({ ...l, ...bundle.title.look, ...tall() && bundle.title.tall, sound: { ...l.sound, ...bundle.title.sound }, act: null, form: null, cast: bundle.scenes[name]?.cast ? l.cast : {} }));
    scene = { ...EMPTY, size: size(), ratio, local, beats: [b], looks, segments: segmentsOf(looks) };
    heard.looks = looks; pos = u = 0; cur = -1; snd.reset(); root.classList.add('at-title');
  }

  return {
    open, title, move, forward, choose, slot, autosave, sound: snd, hint,
    get tape() { return tape }, get at() { return cur }, get beats() { return scene.beats }, get looks() { return scene.looks }, line: words1,
    get paused() { return paused },
    pause(v: boolean, quiet = v): void { paused = v; frozen = quiet && !!tape; if (v && down && look()?.driver !== 'click') go(down.n, .3); down = null; run?.aim(0, 0, false); snd.muffle(frozen) },
    jump(n: number): void { if (tape) seek(Math.round(n)) },
    seek(to: number): void { if (tape) seek(to) },
    get ahead() { return tape ? ahead() - cur : 0 },
    skip(): void { if (tape) seek(ahead()) },
    lens: () => lensAt(cur), get lift() { return scene.lift }, get tall() { return tall() },
    refresh(): void { if (tape) { const n = ride?.n ?? (paused ? u : cur); rebuild(); ride = null; cur = -1; pos = u = n } else title() },
    stop(): void { stopRun() }, demo(): void { run?.demo() }, get acting() { return !!run && (runGame || !cleared.has(beat()?.id ?? '')) },
    want(goal: string): Aim & { kind: string } {
      if (paused) return { ...UP, kind: 'menu' };
      if (run && (runGame || !cleared.has(beat()?.id ?? ''))) return { ...run.want(goal), kind: runGame ? 'game' : 'act' };
      return { ...UP, kind: ride || veil || picking || !settled || Math.round(pos) !== cur ? 'wait' : beat()?.gate && !('done' in (beat()?.gate ?? {})) ? beat()?.gate?.kind ?? '' : 'next' };
    },
    debug: () => ({ u, pos, cur, played, last: last(), beat: beat()?.id, scene: look()?.key, driver: look()?.driver, gate: beat()?.gate, run: run ? { game: runGame, tries: run.tries } : null, ride: !!ride, settled, picture: gl ? gl.ready(look()?.bg ?? '') : false, size: size(), screen: { ...root.dataset }, memory: gl?.memory }),
    gl,
  };
}
export type Player = ReturnType<typeof player>;
