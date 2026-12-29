import { clamp } from './math.ts';
import type { Bundle, Look, SoundSpec } from './types.ts';

type Pan = { pan?: number; rate?: number; cut?: number; ui?: boolean };
interface Layer { e: number; top: number }
interface Mix { bed: Record<string, Layer>; pulse: Record<string, Layer>; spots: Record<string, number>; rate: number }
interface Bed { g: GainNode; f: BiquadFilterNode; next: number; till: number; live?: AudioBufferSourceNode | undefined; t0?: number | undefined }
interface Wind { out: GainNode; b: BiquadFilterNode; r: BiquadFilterNode; f: number; next: number; gust: number }
export interface Volumes { music: number; sfx: number; voice: number }
export interface SoundState { looks: Look[]; u: number; t: number; enter: string; volumes: Volumes; base?: SoundSpec | undefined }

const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
const BEAT: Record<string, number[]> = { drum: [1, 0, .3, 0, .8, 0, .4, .45], hoof: [1, .55, .8, .6, .95, .5, .85, .6], gallop: [1, .7, .9, 0, 1, .7, .9, 0], heart: [1, .6, 0, 0, 1, .6, 0, 0], tick: [1, 0, .8, 0, 1, 0, .8, 0], bell: [1, 0, 0, 0, .9, 0, 0, 0], axe: [1, 0, 0, 0, .8, 0, 0, 0], hammer: [1, 0, 0, .5, .9, 0, 0, 0] }, WALK = [1, 0, .85, 0, .95, 0, .8, 0];
const LOUD: Record<string, number> = { drum: 1.5, hoof: 1.3, axe: .8, bell: .6 };
const GESTURE: Record<string, number[]> = { burn: [220, 1400, .5, .7], fire: [220, 1400, .5, .7], steam: [2200, 5200, .5, .5], turn: [900, 3800, .35, .8], push: [500, 1500, .22, 1], layers: [1200, 4200, .3, .8], shut: [2400, 500, .4, .8], sand: [3200, 6500, .3, .6], gold: [3800, 7500, .28, .8], through: [700, 5000, .25, .8], diag: [800, 2600, .25, 1], hatch: [2600, 5200, .22, 2], rub: [1500, 3400, .3, 1.4], tear: [1800, 5200, .5, .6], snip: [2400, 6000, .35, .9], ripple: [260, 1200, .4, .8], shatter: [3000, 7500, .35, .6], whip: [400, 3200, .6, .7], petals: [1600, 4200, .25, .7], glow: [600, 3600, .28, .8], blot: [300, 900, .3, .8], stitch: [2800, 4600, .16, 2.4], gate: [160, 420, .5, 1], bricks: [200, 700, .45, .8], crumble: [300, 1600, .4, .6], bog: [180, 600, .4, .9], mist: [500, 1500, .25, .6], branches: [900, 2600, .3, 1] };
const TICKS: Record<string, [string, number, number]> = { snip: ['snip', 4, .5], press: ['thud', 1, .6], shatter: ['clink', 2, .8], stitch: ['tick', 9, .2], shut: ['page', 2, .3], turn: ['page', 1, .5], ripple: ['splash', 1, .25], gate: ['creak', 1, .5], clockhand: ['tick', 8, .3], hooves: ['hoof', 5, .5], bricks: ['stone', 3, .4], bolt: ['thunder', 1, .6] };
const RESERVED = new Set(['music', 'spots', 'pulse', 'hit']);
const WINDOW = Array.from({ length: 9 }, (_, i) => ({ d: -.4 + .8 * i / 8, w: Math.sin(Math.PI * (i + 1) / 10) ** 2 }));
const ROOM = 64e6;
const TOTAL = WINDOW.reduce((a, k) => a + k.w, 0);

export function mixAt(looks: Look[], v: number, base: SoundSpec = {}): Mix {
  const M: Mix = { bed: {}, pulse: {}, spots: {}, rate: 0 };
  let beats = 0;
  const add = (box: Record<string, Layer>, k: string, a: number, w: number): void => { const e = box[k] ??= { e: 0, top: 0 }; e.e += w * a * a; e.top = Math.max(e.top, a) };
  for (const { d, w: raw } of WINDOW) {
    const w = raw / TOTAL, s = looks[clamp(Math.round(v + d), 0, looks.length - 1)]?.sound ?? base;
    for (const [k, g] of Object.entries(s)) if (!RESERVED.has(k) && typeof g === 'number') add(M.bed, k, g, w);
    const howl = s['howl'], music = s['music'] as [string, number] | null | undefined, spots = s['spots'] as Record<string, number> | null | undefined, pulse = s['pulse'] as [string, number, number] | null | undefined;
    if (typeof howl === 'number') add(M.bed, 'gust', howl, w);
    if (music) add(M.bed, music[0], music[1], w);
    for (const [k, g] of Object.entries(spots ?? {})) M.spots[k] = (M.spots[k] ?? 0) + w * g;
    if (pulse) { const [k, r, g] = pulse; add(M.pulse, k, g, w); beats += w * g; M.rate += w * g * Math.log(r) }
  }
  M.rate = beats ? Math.exp(M.rate / beats) : 0;
  return M;
}

export function sound(catalog: Bundle['sounds'], state: SoundState, events: { live(on: boolean): void; hit(name: string): void }) {
  let ctx: AudioContext | undefined, master: GainNode, world: GainNode, veil: BiquadFilterNode, dry: GainNode, wet: GainNode, noise: AudioBuffer, winds: Wind[] = [], roar: { g: GainNode; next: number; k: number }, sweep: { g: GainNode; f: BiquadFilterNode };
  let on = true, step = 0, next = 0, seen: { enter: string; n: number } | undefined, slideWas = -1, last: { u?: number; now?: number } = {}, timer: ReturnType<typeof setInterval> | undefined;
  let due: Array<{ k: string; g: number; till: number; o?: Pan | undefined }> = [];
  const beds: Record<string, Bed> = {}, buf: Record<string, { x?: AudioBuffer; used: number }> = {}, strings: Record<number, AudioBuffer> = {};
  let quiet = false, muffled = false, said: { s: AudioBufferSourceNode; g: GainNode } | undefined, sayId = 0, speaking = false;
  const loud = (k: string): number => catalog[k]?.music ? state.volumes.music * (said ? .4 : 1) : state.volumes.sfx;
  const amp = (e: Layer | undefined): number => e ? Math.sqrt(e.e) : 0;

  function graph(): AudioContext {
    const c = new AudioContext();
    ctx = c;
    // iPad: without this the silent switch also mutes Web Audio
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
    const sr = c.sampleRate, lim = new DynamicsCompressorNode(c, { threshold: -10, knee: 8, ratio: 8, attack: .004, release: .25 });
    lim.connect(c.destination);
    master = gain(0, lim); world = gain(muffled ? .4 : 1, master); veil = filter('lowpass', muffled ? 340 : 20000, .4, world); dry = gain(1, veil); wet = gain(1);
    noise = c.createBuffer(1, sr * 7, sr);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const room = c.createBuffer(2, sr * 2.6, sr);
    for (const ch of [0, 1]) { const r = room.getChannelData(ch); let y = 0; for (let i = 0; i < r.length; i++) { const t = i / r.length; y += (Math.random() * 2 - 1 - y) * (.5 - .4 * t); r[i] = y * (1 - t) ** 3.2 } }
    const conv = new ConvolverNode(c, { buffer: room });
    wet.connect(conv); conv.connect(gain(1.1, veil));
    const hiss = (rate: number, to: AudioNode): void => { const s = new AudioBufferSourceNode(c, { buffer: noise, loop: true, playbackRate: rate }); s.connect(to); s.start(0, rnd(0, 6)) };
    winds = ([[380, .9, -.5], [620, 1.3, .5]] as const).map(([f, q, pan]) => {
      const p = new StereoPannerNode(c, { pan }); p.connect(dry); p.connect(gain(.2, wet));
      const out = gain(0, p), b = filter('bandpass', f, q, out), r = filter('bandpass', f * 1.7, 14, gain(2.4, out));
      hiss(rnd(.8, 1.1), b); hiss(rnd(.8, 1.1), r);
      return { out, b, r, f, next: 0, gust: 1 };
    });
    roar = { g: gain(0, dry), next: 0, k: 1 };
    hiss(.6, filter('lowpass', 130, .8, roar.g));
    const sg = gain(0, dry); sg.connect(gain(.4, wet));
    sweep = { g: sg, f: filter('bandpass', 1000, .8, sg) };
    hiss(1, sweep.f);
    return c;
  }
  const gain = (v: number, to?: AudioNode): GainNode => { const g = new GainNode(ctx!, { gain: v }); if (to) g.connect(to); return g };
  const filter = (type: BiquadFilterType, frequency: number, Q: number, to: AudioNode): BiquadFilterNode => { const f = new BiquadFilterNode(ctx!, { type, frequency, Q }); f.connect(to); return f };
  const glide = (p: AudioParam, v: number, tau = .15): void => { if (ctx && Number.isFinite(v)) p.setTargetAtTime(v, ctx.currentTime, tau) };
  const bed = (k: string): Bed => beds[k] ??= (() => { const g = gain(0, dry); g.connect(gain(catalog[k]?.send ?? .2, wet)); return { g, f: filter('lowpass', 16000, .4, g), next: 0, till: 0 } })();

  function need(k: string): AudioBuffer | undefined {
    if (!catalog[k]) return;
    const was = buf[k];
    if (was) { was.used = performance.now(); return was.x }
    const e: { x?: AudioBuffer; used: number } = buf[k] = { used: performance.now() };
    fetch(`snd/${k}.mp3`).then(r => { if (!r.ok) throw Error(k); return r.arrayBuffer() }).then(b => new OfflineAudioContext(1, 1, 32000).decodeAudioData(b)).then(x => { e.x = x }).catch(() => { setTimeout(() => { delete buf[k] }, 5000) });
    return;
  }
  function hit(k: string, t: number, g: number, { pan = 0, rate = 1, cut = 16000, ui = false }: Pan = {}): void {
    const b = need(k), c = catalog[k];
    if (!ctx || !b || !c?.slot) return;
    const p = new StereoPannerNode(ctx, { pan }), send = gain(c.send ?? .35, wet), out = gain(g * state.volumes.sfx, p), s = new AudioBufferSourceNode(ctx, { buffer: b, playbackRate: rate });
    p.connect(ui ? master : dry); if (!ui) p.connect(send);
    s.connect(filter('lowpass', cut, .4, out));
    s.start(t, c.slot * Math.floor(Math.random() * (c.n ?? 1)), c.slot);
    s.onended = () => { out.disconnect(); p.disconnect(); send.disconnect() };
  }
  function grain(k: string, d: Bed, now: number): void {
    const b = need(k);
    if (!ctx || !b || now < d.next - .3) return;
    const len = catalog[k]?.bed, s = new AudioBufferSourceNode(ctx, { buffer: b }), p = new StereoPannerNode(ctx, { pan: len ? rnd(-.5, .5) : 0 }), g = gain(0, p), t = Math.max(now + .02, d.next);
    p.connect(d.f); s.connect(g);
    s.onended = () => { g.disconnect(); p.disconnect() };
    if (!len) {
      const w = performance.now() / 1000, from = (w - (d.t0 ??= w)) % b.duration;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 1.2);
      s.start(t, from); d.next = t + b.duration - from; d.live = s;
      return;
    }
    const l = Math.min(len * rnd(.8, 1.2), b.duration - .1), x = Math.min(3.2, l / 3);
    const up = d.next < now - 1 ? Math.min(.8, x) : x, n = Math.ceil(l / up * 32);
    // Two curves would overlap and throw when t is already past: the browser moves the first one to the present.
    g.gain.setValueCurveAtTime(Float32Array.from({ length: n + 1 }, (_, i) => Math.sin(Math.min(1, i / n * l / up, (1 - i / n) * l / x) * Math.PI / 2)), t, l);
    s.start(t, rnd(0, b.duration - l), l); d.next = t + l - x;
  }
  function ahead(u: number): void {
    for (const x of [u, u + 1, u + 2]) {
      const look = state.looks[Math.round(x)];
      if (!look) continue;
      const s = look.sound;
      for (const k in s) if (s[k]) need(k);
      if (s['howl']) need('gust');
      for (const k of ['music', 'pulse', 'hit']) { const v = s[k] as [string] | null | undefined; if (v) need(v[0]) }
      for (const k in (s['spots'] ?? {}) as object) need(k);
      const T = TICKS[look.enter.id]; if (T) need(T[0]);
      if (look.tap) need(look.tap);
      for (const c of look.cues ?? []) need(c[1]);
      for (const toy of look.toys ?? []) if (toy[4]) need(toy[4]);
    }
  }
  function tick(): void {
    if (!ctx || ctx.state !== 'running') return;
    const { u, t: part, enter } = state, now = ctx.currentTime;
    ahead(u);
    const M = mixAt(state.looks, u, state.base), jump = Math.abs(u - (last.u ?? u)) > 2, tau = jump ? .5 : .16;
    for (const k in catalog) {
      if (catalog[k]?.slot) continue;
      const e = M.bed[k];
      if (!e && !beds[k]) continue;
      const d = bed(k), a = e ? (catalog[k]?.bed ? amp(e) : e.e / (e.top || 1)) : 0;
      glide(d.g.gain, a * loud(k), tau);
      if (a && e) glide(d.f.frequency, 320 * 50 ** Math.min(1, a / e.top), tau);
      if (a > .004) { d.till = now + 5; grain(k, d, now) }
      else if (d.live && now > d.till) { d.live.stop(); d.live = undefined; d.next = 0; d.t0 = undefined }
    }
    const howl = amp(M.bed['howl']) * state.volumes.sfx;
    for (const v of winds) {
      if (now > v.next) { v.next = now + rnd(1.5, 4); v.gust = rnd(.55, 1.25); glide(v.b.frequency, v.f * rnd(.7, 1.5), 1.2); glide(v.r.frequency, v.f * rnd(1.2, 2.4), 1.5) }
      glide(v.out.gain, howl * v.gust * .3, .7);
    }
    if (now > roar.next) { roar.next = now + rnd(.3, 1.1); roar.k = rnd(.7, 1.2) }
    glide(roar.g.gain, amp(M.bed['roar']) * roar.k * .8 * state.volumes.sfx, .25);
    if (!M.rate) next = 0;
    else {
      if (next < now) next = now + .05;
      while (next < now + .2) {
        for (const k in M.pulse) { const a = amp(M.pulse[k]) * ((BEAT[k] ?? WALK)[step % 8] ?? 0) * (LOUD[k] ?? 1); if (a > .01) hit(k, next + rnd(0, .012), a * rnd(.85, 1.1), { pan: rnd(-.25, .25), rate: k === 'drum' ? rnd(.68, .74) : rnd(.95, 1.05), cut: 700 * 25 ** Math.min(1, a * 1.8) }) }
        step++; next += 60 / M.rate;
      }
    }
    const dt = Math.min(.2, now - (last.now ?? now));
    for (const k in M.spots) if (Math.random() < (M.spots[k] ?? 0) / 60 * dt) hit(k, now + .05, rnd(.15, .35), { pan: rnd(-.9, .9), rate: rnd(.94, 1.04), cut: rnd(1800, 6500) });
    const G = part > 0 ? GESTURE[enter] : undefined, speed = dt ? Math.min(1, Math.abs(u - (last.u ?? u)) / dt / .5) : 0;
    if (G) { glide(sweep.f.frequency, G[0]! * (G[1]! / G[0]!) ** part, .04); sweep.f.Q.value = G[3]! }
    glide(sweep.g.gain, G && !jump ? G[2]! * Math.sin(Math.PI * part) * speed * state.volumes.sfx : 0, .07);
    const T = part > 0 ? TICKS[enter] : undefined, n = T ? Math.floor(part * T[1] + .5) : 0;
    if (T && seen?.enter === enter && seen.n !== n && !jump) hit(T[0], now + .01, T[2], { pan: rnd(-.4, .4), rate: rnd(.95, 1.1) });
    seen = { enter, n };
    const slide = Math.round(u), look = state.looks[slide];
    if (look && slide !== slideWas) {
      const was = state.looks[slideWas]?.sound['hit'] as [string, number] | undefined, x = look.sound['hit'] as [string, number] | null | undefined;
      if (x && (state.looks[slideWas]?.key !== look.key || was?.[0] !== x[0])) play(x[0], x[1]);
      slideWas = slide;
    }
    due = due.filter(d => {
      if (!buf[d.k]?.x) { need(d.k); return now < d.till && !!catalog[d.k] }
      hit(d.k, now + .02, d.g, d.o); events.hit(d.k);
      return false;
    });
    let bytes = 0;
    for (const [k, e] of Object.entries(buf).filter(([, e]) => e.x).sort((a, b) => b[1].used - a[1].used)) {
      const idle = performance.now() - e.used;
      bytes += (e.x?.length ?? 0) * (e.x?.numberOfChannels ?? 1) * 4;
      if (idle > 40000 || bytes > ROOM && idle > 3000) delete buf[k];
    }
    last = { u, now };
  }
  const live = (): boolean => on && ctx?.state === 'running';
  function start(): void {
    if (!on) return;
    const c = ctx ?? graph();
    c.onstatechange = () => events.live(live());
    if (!quiet) void c.resume();
    clearInterval(timer); timer = setInterval(tick, 50);
    glide(master.gain, 1.25, .4);
  }
  function play(k: string, g = .7, o?: Pan): void { if (live() && ctx) due.push({ k, g, till: ctx.currentTime + 1.5, o: { rate: rnd(.95, 1.05), ...o } }) }
  document.addEventListener('visibilitychange', () => { if (ctx && on) void (document.hidden || quiet ? ctx.suspend() : ctx.resume()) });
  function speak(src: string | undefined): void {
    const id = ++sayId;
    if (said && ctx) { said.g.gain.setTargetAtTime(0, ctx.currentTime, .03); said.s.stop(ctx.currentTime + .15) }
    said = undefined; speaking = false;
    if (!src || !live()) return;
    speaking = true;
    const end = (): void => { if (id === sayId) { said = undefined; speaking = false } };
    fetch(src).then(r => { if (!r.ok) throw Error(src); return r.arrayBuffer() }).then(b => new OfflineAudioContext(1, 1, 32000).decodeAudioData(b)).then(buffer => {
      if (id !== sayId || !ctx) return;
      const g = gain(state.volumes.voice, dry), s = new AudioBufferSourceNode(ctx, { buffer });
      s.connect(g); s.onended = () => { g.disconnect(); end() }; s.start(); said = { s, g };
    }).catch(end);
  }
  return {
    start, play, speak,
    get speaking() { return speaking },
    get blocked() { return on && !quiet && !!ctx && ctx.state !== 'running' },
    playing: (): Record<string, number> => Object.fromEntries(Object.entries(mixAt(state.looks, state.u, state.base).bed).map(([k, e]) => [k, +amp(e).toFixed(3)])),
    get on() { return on },
    get live() { return live() },
    set(value: boolean): void { on = value; if (on) start(); else if (ctx) { glide(master.gain, 0, .1); setTimeout(() => { if (!on) void ctx?.suspend() }, 600) } events.live(live()) },
    hush(value: boolean): void {
      if (quiet === value) return;
      quiet = value;
      if (!ctx || !on) return;
      if (!value) void ctx.resume();
      glide(master.gain, value ? 0 : 1.25, .08);
      if (value) setTimeout(() => { if (quiet) void ctx?.suspend() }, 350);
    },
    muffle(value: boolean): void {
      muffled = value;
      if (!ctx) return;
      glide(veil.frequency, value ? 340 : 20000, .12); glide(world.gain, value ? .4 : 1, .12);
      if (said) said.s.playbackRate.value = value ? 0 : 1;
    },
    reset(): void { slideWas = -1; last = {}; due = []; speak(undefined) },
    pluck(f: number, g = .5): void {
      if (!live() || !ctx) return;
      const c = ctx, sr = c.sampleRate;
      const b = strings[f] ??= (() => { const b = c.createBuffer(1, sr * 2.6, sr), d = b.getChannelData(0), N = Math.round(sr / f); for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1; for (let i = N; i < d.length; i++) d[i] = ((d[i - N] ?? 0) * .5 + (d[i - N + (i > N ? -1 : 0)] ?? 0) * .5) * .9965; return b })();
      const s = new AudioBufferSourceNode(c, { buffer: b }), out = gain(g * state.volumes.sfx, dry);
      s.connect(filter('lowpass', 4200, .5, out)); s.start();
    },
  };
}
export type Sound = ReturnType<typeof sound>;
