import { explain, finalShader, rgb, sceneShader, values, VERT, type ShaderPart } from './glsl.ts';
import { clamp, mix } from './math.ts';
import type { Asset, Hero, Look, Use } from './types.ts';

export interface HeroState { id: string; from: string; to: string; t: number; hero: Hero; alpha: number; light: number }
export interface Side {
  look: Look;
  cam: [z: number, x: number, y: number];
  win: number[];
  fx: Use[];
  heroes: HeroState[];
  scroll: number;
}
export interface Frame { a: Side; b: Side | null; t: number; enter: Use | null; slide: number; touch: Use | null; hold: number }
export interface Shaders { fx: Record<string, ShaderPart>; touch: Record<string, ShaderPart>; transition: Record<string, ShaderPart> }

interface Program { p: WebGLProgram; ok?: boolean; u: Map<string, WebGLUniformLocation | null>; files: Record<number, string> }
interface Picture { x?: WebGLTexture; v?: WebGLTexture; d?: WebGLTexture; ratio: number; used: number; bytes: number; fails: number }
interface Buffer { f: WebGLFramebuffer; x: WebGLTexture }

const TOY: Record<string, number> = { hop: 1, shake: 2, puff: 3, spin: 4, stretch: 5, glow: 6 };
const MAX_PIXELS = Number(Reflect.get(globalThis, '__smPixels') ?? 2.6e6), MIN_PIXELS = Math.min(1.3e6, MAX_PIXELS), MEMORY = 160e6;

export function renderer(canvas: HTMLCanvasElement, parts: Shaders, assets: Record<string, Asset>, still: () => boolean, warn: (text: string) => void) {
  const context = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
  if (!context) return null;
  const gl = context;
  const programs = new Map<string, Program>(), pictures = new Map<string, Picture>();
  const toys = Array.from({ length: 4 }, () => [0, 0, 0, 0]), ages = [9, 9, 9, 9], pokes = Array.from({ length: 6 }, () => [0, 0, 9, 0]);
  const mask = Object.assign(document.createElement('canvas'), { width: 192, height: 144 });
  const mc = mask.getContext('2d', { willReadFrequently: true });
  const light = [.5, .45, 0, 9], par = [0, 0, 0, 0];
  let lost = false, dirty = true, toyAt = 0, poke = 0, slideWas = -1, aim: [number, number] | null = null, budget = MAX_PIXELS, slow = 0;
  let parallel: { COMPLETION_STATUS_KHR: number } | null = null, blank: WebGLTexture, maskTex: WebGLTexture, buffers: Buffer[] = [];

  const texture = (source: TexImageSource | null, w = 1, h = 1, grey = false): WebGLTexture => {
    const x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    if (source) { gl.texImage2D(gl.TEXTURE_2D, 0, grey ? gl.R8 : gl.RGBA, grey ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D) }
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, source ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
    return x;
  };
  let film: { id: string; el: HTMLVideoElement; at: number } | null = null;
  function roll(id: string): void {
    const src = still() ? undefined : assets[id]?.video, item = pictures.get(id);
    if (film && (film.id !== id || !src)) { film.el.pause(); film.el.removeAttribute('src'); film.el.load(); const old = pictures.get(film.id); if (old?.v) { gl.deleteTexture(old.v); delete old.v } film = null }
    if (!src || !item?.x) return;
    if (!film) { const el = Object.assign(document.createElement('video'), { src, muted: true, loop: true, playsInline: true }); film = { id, el, at: -1 }; void el.play().catch(() => undefined) }
    const { el } = film;
    if (el.readyState < 2 || el.currentTime === film.at) return;
    film.at = el.currentTime;
    gl.activeTexture(gl.TEXTURE15);
    if (item.v) { gl.bindTexture(gl.TEXTURE_2D, item.v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el); gl.generateMipmap(gl.TEXTURE_2D) } else item.v = texture(el);
  }
  const setup = (): void => {
    parallel = gl.getExtension('KHR_parallel_shader_compile') as typeof parallel;
    gl.activeTexture(gl.TEXTURE15);
    blank = texture(new ImageData(1, 1));
    maskTex = texture(mask);
    buffers = [];
  };
  setup();
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true });
  canvas.addEventListener('webglcontextrestored', () => { const ids = [...pictures.keys()]; film = null; programs.clear(); pictures.clear(); dirty = true; setup(); lost = false; for (const id of ids) load(id) });

  function program(key: string, source: () => string, files: Record<number, string>): Program {
    const was = programs.get(key);
    if (was) return was;
    const p = gl.createProgram(), item: Program = { p, u: new Map(), files };
    programs.set(key, item);
    for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, source()]] as const) {
      const shader = gl.createShader(type);
      if (!shader) continue;
      gl.shaderSource(shader, text); gl.compileShader(shader); gl.attachShader(p, shader);
    }
    gl.linkProgram(p);
    return item;
  }
  function linked(item: Program, wait = false): boolean {
    if (item.ok !== undefined) return item.ok;
    if (!wait && parallel && !gl.getProgramParameter(item.p, parallel.COMPLETION_STATUS_KHR)) return false;
    item.ok = !!gl.getProgramParameter(item.p, gl.LINK_STATUS);
    if (!item.ok) warn(explain((gl.getAttachedShaders(item.p) ?? []).map(s => gl.getShaderInfoLog(s) ?? '').join('\n') || (gl.getProgramInfoLog(item.p) ?? ''), item.files));
    return item.ok;
  }
  const file = (kind: string, id: string): string => `lib/${kind}/${id}/part.glsl`;
  const shownFx = (fx: Use[]): Use[] => still() ? fx.filter(f => parts.fx[f.id]?.passport.still !== 'off') : fx;
  const sceneProgram = (all: Use[], touch: Use | null): Program => {
    const fx = shownFx(all), list = fx.map(f => parts.fx[f.id]).filter(p => p !== undefined), t = touch ? parts.touch[touch.id] : undefined;
    return program(`s:${fx.map(f => f.id).join('+')}|${touch?.id ?? ''}`, () => sceneShader(list, t), { ...Object.fromEntries(fx.map((f, i) => [i + 1, file('fx', f.id)])), 9: file('touch', touch?.id ?? '') });
  };
  const finalProgram = (enter: Use | null, touch: Use | null): Program =>
    program(`f:${enter?.id ?? ''}|${touch?.id ?? ''}`, () => finalShader(enter ? parts.transition[enter.id] : undefined, touch ? parts.touch[touch.id] : undefined), { 1: file('transition', enter?.id ?? ''), 9: file('touch', touch?.id ?? '') });

  let now: Program;
  const at = (name: string): WebGLUniformLocation | null => {
    let l = now.u.get(name);
    if (l === undefined) { l = gl.getUniformLocation(now.p, name); now.u.set(name, l) }
    return l;
  };
  const set = (name: string, ...v: number[]): void => { const l = at(name); if (l) (v.length === 1 ? gl.uniform1fv : v.length === 2 ? gl.uniform2fv : v.length === 3 ? gl.uniform3fv : gl.uniform4fv).call(gl, l, v) };
  const bind = (name: string, unit: number, x: WebGLTexture): void => { const l = at(name); if (!l) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(l, unit) };
  const params = (slot: string, part: ShaderPart | undefined, use: Use): void => { if (part) for (const [k, v] of values(part, use)) set(`${slot}_${k}`, ...v) };

  async function bitmap(src: string, alpha = false): Promise<ImageBitmap> {
    const r = await fetch(src);
    if (!r.ok) throw Error(`${src}: ${r.status}`);
    return createImageBitmap(await r.blob(), { premultiplyAlpha: alpha ? 'premultiply' : 'default' });
  }
  function load(id: string): Picture | undefined {
    const asset = assets[id];
    if (!asset) return;
    let e = pictures.get(id);
    if (e) { e.used = performance.now(); return e }
    e = { ratio: 1.41, used: performance.now(), bytes: 0, fails: 0 };
    const item = e;
    pictures.set(id, item);
    const get = async (): Promise<void> => {
      try {
        const [im, depth] = await Promise.all([bitmap(asset.src, asset.alpha), asset.depth ? bitmap(asset.depth) : null]);
        if (pictures.get(id) !== item || lost) return;
        gl.activeTexture(gl.TEXTURE15);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!asset.alpha);
        item.ratio = im.width / im.height; item.x = texture(im); item.bytes = im.width * im.height * 5.3;
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        if (depth) { item.d = texture(depth, 1, 1, true); item.bytes += depth.width * depth.height * 1.33; depth.close() }
        im.close();
      } catch (error) {
        warn(String(error));
        setTimeout(() => { if (pictures.get(id) === item) void get() }, 1500 * Math.min(4, ++item.fails));
      }
    };
    void get();
    return item;
  }
  const weight = (id: string): number => pictures.get(id)?.bytes || (assets[id]?.alpha ? 6e6 : 15e6);
  function trim(keep: Set<string>): void {
    let total = 0;
    for (const id of pictures.keys()) total += weight(id);
    const old = [...pictures].filter(([id, p]) => !keep.has(id) && (p.x || p.fails)).sort((a, b) => a[1].used - b[1].used);
    for (const [id, p] of old) {
      if (total < MEMORY * .75 && performance.now() - p.used < 30000) break;
      if (film?.id === id) continue;
      gl.deleteTexture(p.x ?? null); gl.deleteTexture(p.d ?? null);
      total -= weight(id); pictures.delete(id);
    }
  }
  const paint = (x: number, y: number, r: number): void => {
    if (!mc) return;
    const g = mc.createRadialGradient(x * 192, y * 144, 0, x * 192, y * 144, r);
    g.addColorStop(0, '#fff'); g.addColorStop(.55, '#fffc'); g.addColorStop(1, '#fff0');
    mc.globalCompositeOperation = 'lighter'; mc.fillStyle = g; mc.fillRect(0, 0, 192, 144); dirty = true;
  };
  function wipe(): void {
    if (!mc) return;
    mc.globalCompositeOperation = 'source-over'; mc.fillStyle = '#000'; mc.fillRect(0, 0, 192, 144); dirty = true;
  }
  function resize(w: number, h: number): void {
    if (canvas.width === w && canvas.height === h && buffers.length) return;
    canvas.width = w; canvas.height = h;
    gl.activeTexture(gl.TEXTURE15);
    for (const b of buffers) { gl.deleteFramebuffer(b.f); gl.deleteTexture(b.x) }
    buffers = [0, 1].map(() => {
      const x = texture(null, w, h), f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0);
      return { f, x };
    });
  }
  const common = (time: number, hold: number, paper: number[]): void => {
    set('R', canvas.width, canvas.height); { const t = still() ? 0 : time % 3600; set('T', t); set('T0', t) } set('tw', hold); set('L', ...light); set('paper', ...paper);
    const l = at('P'); if (l) gl.uniform4fv(l, pokes.flat());
    bind('H', 14, maskTex);
  };

  function scene(side: Side, frame: Frame, target: Buffer, time: number, paper: number[]): void {
    const wanted = sceneProgram(side.fx, frame.touch), ready = linked(wanted);
    now = ready ? wanted : sceneProgram([], null);
    if (!ready && !linked(now, true)) return;
    gl.useProgram(now.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.f);
    common(time, frame.hold, paper);
    const { look } = side, e = load(look.bg), drift = still() ? 0 : 1;
    bind('M', 0, e?.v ?? e?.x ?? blank); bind('D', 1, e?.d ?? blank);
    set('cam', e?.ratio ?? 1.41, ...side.cam); set('par', still() ? 0 : look.par); set('scroll', side.scroll); set('shown', e?.x ? 1 : 0);
    set('W', ...side.win.slice(0, 4)); set('V', ...side.win.slice(4)); set('Z', ...rgb(look.frame?.[0] ?? '#000000'), look.frame?.[1] ?? 0);
    set('ms', drift * (par[0]! + .5 * Math.sin(time * .23)), drift * (par[1]! + .4 * Math.sin(time * .31)));
    const j = at('J'); if (j) gl.uniform4fv(j, toys.flat());
    set('I', ...ages);
    const box: number[] = [], face: number[] = [], screen = canvas.width / canvas.height;
    for (let i = 0; i < 3; i++) {
      const s = side.heroes[i], a = s && load(s.from), b = s && load(s.to), any = b?.x ?? a?.x;
      bind(`S${i * 2}`, 2 + i * 2, a?.x ?? any ?? blank); bind(`S${i * 2 + 1}`, 3 + i * 2, any ?? blank);
      if (!s || !any) { box.push(0, 0, 1, 1); face.push(1, 0, 0, 1); continue }
      box.push(s.hero.x, 1 + s.hero.y, s.hero.height * (b?.ratio ?? .74) / screen / 2, s.hero.height);
      face.push(1, b?.x ? s.t : 0, s.alpha, s.light);
    }
    const hb = at('HB'), hf = at('HF');
    if (hb) gl.uniform4fv(hb, box);
    if (hf) gl.uniform4fv(hf, face);
    if (ready) { shownFx(side.fx).forEach((f, i) => params(`F${i}`, parts.fx[f.id], f)); if (frame.touch) params('TT', parts.touch[frame.touch.id], frame.touch) }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return {
    light,
    get lost() { return lost },
    get size() { return [canvas.width, canvas.height] },
    get memory() { let sum = 0; for (const p of pictures.values()) sum += p.bytes; return sum },
    ready: (id: string): boolean => !!pictures.get(id)?.x,
    ratio: (id: string): number => pictures.get(id)?.ratio ?? 1.41,
    warm(looks: Look[]): void { if (!lost) for (const l of looks) { sceneProgram(l.fx, l.touch); finalProgram(null, l.touch); finalProgram(l.enter, l.touch) } },
    keep(ids: string[]): void {
      if (lost) return;
      let sum = 0;
      const near = ids.filter(id => (sum += weight(id)) <= MEMORY);
      for (const id of near) load(id);
      trim(new Set(near));
    },
    clear: (x: number, y: number): number => mc ? (mc.getImageData(clamp(Math.floor(x * 192), 0, 191), clamp(Math.floor(y * 144), 0, 143), 1, 1).data[0] ?? 0) / 255 : 1,
    wipe,
    toy(x: number, y: number, r: number, kind: string): void { toyAt = (toyAt + 1) % 4; toys[toyAt] = [x, y, r, TOY[kind] ?? 1]; ages[toyAt] = 0 },
    touch(x: number, y: number, start: boolean): void {
      aim = [x, y]; par[2] = x * 2 - 1; par[3] = y * 2 - 1;
      const last = pokes[poke];
      if (start || !last || Math.hypot(x - (last[0] || 9), y - (last[1] ?? 0)) > .07) { poke = (poke + 1) % 6; pokes[poke] = [x, y, 0, start ? 1 : .55] }
      paint(x, y, 34);
    },
    draw(frame: Frame, time: number, dt: number, real: number, [cw, ch]: readonly [number, number], paper: string): boolean {
      if (lost || !linked(sceneProgram([], null), true)) return false;
      const pic = pictures.get(frame.a.look.bg);
      if (frame.a.look.bg && !pic?.x && !frame.b) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return false }
      const q = Math.min(devicePixelRatio, 2, Math.sqrt(budget / (cw * ch)));
      slow = mix(slow, Math.min(real, .05), .02);
      if (slow > .024 && budget > MIN_PIXELS && time > 6) { budget = Math.max(MIN_PIXELS, budget * .75); slow = .016 }
      resize(Math.round(cw * q), Math.round(ch * q));
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (frame.slide !== slideWas) { slideWas = frame.slide; ages.fill(9); wipe(); aim = null }
      for (const p of pokes) p[2]! += dt;
      for (let i = 0; i < 4; i++) ages[i]! += dt;
      const lit = frame.a.heroes.filter(h => h.light > .85), who = lit.length === 1 && frame.a.heroes.length > 1 ? lit[0] : null;
      const go = aim ?? [(who?.hero.x ?? .5) + (who ? .04 : .2) * Math.sin(time * .4), .45 + .1 * Math.sin(time * .63)], ease = 1 - Math.exp(-dt * (aim ? 9 : 2));
      light[0] = mix(light[0]!, go[0]!, ease); light[1] = mix(light[1]!, go[1]!, ease); light[2] = mix(light[2]!, frame.touch?.id === 'glint' && !aim ? .5 : 1, ease);
      par[0]! += (par[2]! - par[0]!) * dt * 3; par[1]! += (par[3]! - par[1]!) * dt * 3;
      if (dirty) { gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask); gl.generateMipmap(gl.TEXTURE_2D); dirty = false }
      const ink = rgb(paper), [A, B] = buffers;
      if (!A || !B) return false;
      roll((frame.b && frame.t > .5 ? frame.b : frame.a).look.bg);
      scene(frame.a, frame, A, time, ink);
      if (frame.b) scene(frame.b, frame, B, time, ink);
      const enter = frame.b ? still() ? { id: 'fade' } : frame.enter : null;
      let final = finalProgram(enter, frame.touch), use = enter;
      if (!linked(final)) { use = enter ? { id: 'fade' } : null; final = finalProgram(use, null); if (!linked(final, true)) return false }
      now = final;
      gl.useProgram(now.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      common(time, frame.hold, ink);
      bind('SA', 0, A.x); bind('SB', 1, frame.b ? B.x : A.x); set('t', frame.t);
      if (use) params('TR', parts.transition[use.id], use);
      if (frame.touch) params('TT', parts.touch[frame.touch.id], frame.touch);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
    compile(kind: 'fx' | 'touch' | 'transition', id: string): boolean {
      const p = kind === 'fx' ? [sceneProgram([{ id }], null)] : kind === 'touch' ? [sceneProgram([], { id }), finalProgram(null, { id })] : [finalProgram({ id }, null)];
      return p.every(x => linked(x, true));
    },
  };
}
export type Renderer = NonNullable<ReturnType<typeof renderer>>;
