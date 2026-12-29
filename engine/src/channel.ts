import type { Item, Tuner } from './tune.ts';
import type { Player } from './player.ts';
import type { Menu } from './menu.ts';
import type { Beat, Decision } from './types.ts';

export type Event = 'ready' | 'at' | 'save' | 'ended' | 'soundBlocked' | 'error' | 'slow' | 'stalled';
interface Call { id?: number; cmd?: string; [key: string]: unknown }
interface Links { game: Player; screens: Menu; tune: Tuner; open(gates: Decision[], beat?: string | number, seed?: number): void; change(what: string): void; settings: { sound: boolean } }

export function channel({ game, screens, tune, open, change, settings }: Links) {
  let port: MessagePort | null = null, blocked = false;
  const send = (event: Event, data: unknown = null): void => port?.postMessage({ event, data });
  const beat = (): Beat | undefined => game.beats[game.at];

  function pick(c: Call): Item[] {
    const b = beat(), look = game.looks[game.at], root = document.querySelector('.sm')?.getBoundingClientRect();
    if (!b || !look || !root) return [];
    const [x0, y0, x1, y1] = Array.isArray(c['rect']) ? c['rect'].map(Number) as [number, number, number, number] : [Number(c['x']), Number(c['y']), Number(c['x']), Number(c['y'])];
    const box = (e: HTMLElement): DOMRect => { if (!e.matches('.sm-card')) return e.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(e); return range.getBoundingClientRect() };
    const cards = [...document.querySelectorAll<HTMLElement>('.sm-card:not(.off), .sm-choice:not(.off) .opt, .sm-form:not(.off) > *')].filter(e => { const r = box(e); return r.width && r.left <= x1 + root.left && r.right >= x0 + root.left && r.top <= y1 + root.top && r.bottom >= y0 + root.top });
    const text: Item[] = cards.length ? [{ kind: 'text', id: b.id, path: `main.ink#${b.id}` }] : [];
    return [...text, ...tune.pick(b, look, game.lens(), game.lift, a => game.gl?.ratio(a) ?? .74, [root.width, root.height], [x0 / root.width, y0 / root.height, x1 / root.width, y1 / root.height])];
  }
  const state = (): Record<string, unknown> => { const b = beat(), s = game.debug(); return { scene: s.scene, beat: b?.id, u: s.u, gate: b?.gate, gates: game.tape?.decisions ?? [], seed: game.tape?.seed, vars: b?.vars, sounds: game.sound.playing(), screen: s.screen, language: document.documentElement.lang, paused: game.paused, tune: tune.touched } };

  const COMMANDS: Record<string, (c: Call) => unknown> = {
    open(c) { open((c['gates'] ?? []) as Decision[], c['beat'] as string | number | undefined, Number(c['seed'] ?? 1)); return state() },
    title() { screens.title() },
    freeze() { game.pause(true) }, resume() { game.pause(false) },
    seek(c) { game.seek(Number(c['u'] ?? 0)); return state() },
    set(c) {
      if (typeof c['language'] === 'string') change(`lang:${c['language']}`);
      if (typeof c['muted'] === 'boolean' && settings.sound === c['muted']) change('sound');
    },
    pick,
    knobs() { const b = beat(); return b ? tune.knobs(b, game.tall) : [] },
    enter(c) {
      let n = Math.min(Math.ceil(Number(c['u'] ?? game.debug().u) - 1e-6), game.looks.length - 1);
      while (n > 0 && game.looks[n - 1]?.key === game.looks[n]?.key) n--;
      const b = game.beats[n];
      if (n < 1 || !b) return null;
      const entry = tune.entry(b, game.tall, n, { kind: c['kind'], sec: c['sec'] });
      if (c['kind'] !== undefined || c['sec'] !== undefined) game.refresh();
      return entry;
    },
    tune(c) { if (c['reset']) tune.reset(); else tune.set(String(c['param']), c['value']); game.refresh(); return tune.touched },
    state,
  };
  function call(c: Call): void {
    const run = COMMANDS[c.cmd ?? ''];
    try { if (!run) throw Error(`нет команды ${c.cmd}`); port?.postMessage({ id: c.id, ok: true, result: run(c) ?? null }) } catch (error) { port?.postMessage({ id: c.id, ok: false, error: error instanceof Error ? error.message : String(error) }) }
  }
  if (parent !== window) {
    addEventListener('message', e => {
      if (e.source !== parent || (e.data as { storymaker?: string } | null)?.storymaker !== 'connect' || !e.ports[0]) return;
      port?.close(); port = e.ports[0]; port.onmessage = m => call(m.data as Call); send('ready', { language: document.documentElement.lang });
    });
    addEventListener('error', e => send('error', e.message)); addEventListener('unhandledrejection', e => send('error', String(e.reason)));
    setInterval(() => { const now = game.sound.blocked; if (now && !blocked) send('soundBlocked'); blocked = now }, 1000);
  }
  return { send, get on() { return !!port } };
}
export type Channel = ReturnType<typeof channel>;
