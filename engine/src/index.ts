import type { Parts } from './api.ts';
import { channel, type Channel } from './channel.ts';
import { cursor } from './cursor.ts';
import { i18n } from './i18n.ts';
import { menu, type Menu } from './menu.ts';
import { pad } from './pad.ts';
import { player, type Player, type Settings } from './player.ts';
import { store } from './store.ts';
import { Tape } from './tape.ts';
import { tuner } from './tune.ts';
import type { Bundle, Decision } from './types.ts';

export type { Bundle } from './types.ts';
export type { Parts } from './api.ts';

export function mount(root: HTMLElement, bundle: Bundle, parts: Parts) {
  const keep = store(bundle.id), shared = store('shared'), warnings: string[] = [], inside = window.name.startsWith('sm:'), outer = inside ? JSON.parse(window.name.slice(3)) as Partial<Settings> & { lang?: string } : {};
  const settings: Settings = { music: .8, sfx: .9, voice: .95, sound: true, captions: false, size: 1, auto: false, still: matchMedia('(prefers-reduced-motion: reduce)').matches, ...keep.get<Partial<Settings>>('settings', {}), ...shared.get<Partial<Settings>>('settings', {}), ...outer };
  const words = i18n(bundle, outer.lang ?? shared.get('lang', keep.get('lang', navigator.language.slice(0, 2))));
  root.classList.add('sm');
  for (const [k, v] of Object.entries(bundle.theme.colors)) root.style.setProperty(`--${k}`, v);
  for (const [k, v] of Object.entries(bundle.theme.fonts)) root.style.setProperty(`--font-${k}`, v);
  const [r = 0, g = 0, b = 0] = (bundle.theme.colors['paper'] ?? '#000000').match(/[\da-f]{2}/gi)?.map(x => parseInt(x, 16)) ?? [];
  root.classList.toggle('day', r * .3 + g * .59 + b * .11 > 140);
  if (bundle.theme.css) document.head.append(Object.assign(document.createElement('style'), { textContent: bundle.theme.css }));
  let seed = 0;
  const pick = (): number => seed || crypto.getRandomValues(new Uint32Array(1))[0]!;
  let screens: Menu, link: Channel | undefined;
  const mark = cursor(root, bundle, (name, gain) => game.sound.play(name, gain, { ui: true }));
  const game: Player = player(root, bundle, parts, words, settings, keep, mark, {
    ending: gate => { screens.ending(gate); link?.send('ended', gate) }, at: (beat, u) => link?.send('at', { scene: beat.variant ? `${beat.scene}.${beat.variant}` : beat.scene, beat: beat.id, u, language: words.lang }), save: slot => link?.send('save', slot), slow: fps => link?.send('slow', fps), back: () => { const now = shared.get('lang', words.lang); Object.assign(settings, shared.get<Partial<Settings>>('settings', {})); game.sound.set(settings.sound); apply(); if (now !== words.lang) setTimeout(() => change(`lang:${now}`), 600) }, stalled: ms => link?.send('stalled', ms),
    menu: () => screens.pause(), edge: () => screens.edge(), live: on => root.classList.toggle('sounding', on),
    warn(text) { if (warnings.includes(text)) return; warnings.push(text); console.warn(text) },
  });
  const apply = (): void => { root.style.setProperty('--size', String(settings.size)); root.classList.toggle('still', settings.still); document.documentElement.lang = words.lang; document.title = words.t('story.title') };
  const change = (what: string): void => {
    if (what.startsWith('lang:')) {
      const playing = !!game.tape, was = game.paused;
      words.set(what.slice(5)); keep.set('lang', words.lang); shared.set('lang', words.lang); apply(); screens.dress(); game.refresh();
      if (playing) { if (was) game.pause(true) } else screens.title();
    } else {
      if (what === 'sound') { settings.sound = !settings.sound; game.sound.set(settings.sound) }
      keep.set('settings', settings); shared.set('settings', { sound: settings.sound, size: settings.size, still: settings.still }); apply();
    }
  };
  const tune = tuner(bundle, parts);
  screens = menu(root, bundle, parts, words, settings, keep, game, mark, tune, change, pick, inside);
  pad(root);
  if (!settings.sound) game.sound.set(false);
  addEventListener('pointerdown', () => { if (settings.sound && !game.sound.live) game.sound.start() }, { capture: true });
  apply(); screens.title();
  const debug = {
    game, screens, warnings, words, tune,
    open(gates: Decision[] = [], beat?: string | number, s = 1): void {
      seed = s;
      const { tape, beat: at } = Tape.load(bundle.ink, { v: 1, story: bundle.id, build: bundle.build, seed: s, gates, beat: typeof beat === 'string' ? beat : '' });
      screens.hide(); screens.load({ ...tape.save(bundle.id, bundle.build, typeof beat === 'number' ? beat : typeof beat === 'string' ? at : 0), bg: '', text: '' }, true);
    },
    state: game.debug, want: game.want, jump: game.jump,
  };
  link = channel({ game, screens, tune, open: debug.open, change, settings });
  Object.assign(window, { __sm: debug });
  return debug;
}
