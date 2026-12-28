import type { Parts } from './api.ts';
import type { I18n } from './i18n.ts';
import { NAMES } from './i18n.ts';
import type { Player, Settings, Slot } from './player.ts';
import type { Store } from './store.ts';
import { Tape } from './tape.ts';
import { el } from './text.ts';
import type { Tuner } from './tune.ts';
import type { Bundle, Gate } from './types.ts';

const ICON: Record<string, string> = {
  menu: 'M4 7h16M4 12h16M4 17h16', next: 'm8 5 8 7-8 7', prev: 'm16 5-8 7 8 7', close: 'M6 6l12 12M18 6 6 18',
  book: 'M6 3h11a2 2 0 0 1 2 2v16H8a2 2 0 0 1-2-2zM6 17a2 2 0 0 0-2 2M10 8h5M10 12h5', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  sound: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 8.5a5 5 0 0 1 0 7M18 6a9 9 0 0 1 0 12', mute: 'M4 9.5v5h3.5L12 19V5L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5', down: 'm5 8 7 8 7-8', tune: 'M5 4v16M12 4v16M19 4v16M3 9h4M10 15h4M17 7h4', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
};
export const icon = (name: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[name] ?? ICON['book']}"/></svg>`;
type Close = 'x' | 'no';

export function menu(root: HTMLElement, bundle: Bundle, parts: Parts, words: I18n, settings: Settings, store: Store, game: Player, tune: Tuner, change: (what: string) => void, seed: () => number, inside = false) {
  const cover = bundle.shell === 'cover', slide = (bundle.driver ?? bundle.scenes[bundle.title.scene]?.driver) === 'scroll';
  const canFull = document.fullscreenEnabled && !(slide && /iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const { t, has } = words;
  const bar = el('div', root, 'sm-bar solid'), prev = el('button', root, 'sm-prev'), next = el('button', root, 'sm-next'), home = el('div', root, 'sm-title solid'), sheet = el('div', root, 'sm-sheet solid'), toast = el('div', root, 'sm-toast');
  toast.setAttribute('role', 'status'); sheet.hidden = true;
  let back: Element | null = null, open = '', toastAt: ReturnType<typeof setTimeout> | undefined;
  prev.innerHTML = icon('prev'); next.innerHTML = icon('next');
  prev.onclick = () => game.move(-1); next.onclick = () => game.forward();
  const button = (parent: Element, text: string, f: () => void, cls = 'btn'): HTMLButtonElement => { const b = el('button', parent, cls, text); b.onclick = f; return b };
  const round = (parent: Element, name: string, label: string, f: () => void): HTMLButtonElement => { const b = el('button', parent, 'round'); b.innerHTML = icon(name); b.setAttribute('aria-label', label); b.title = label; b.onclick = f; return b };
  const say = (text: string): void => { toast.textContent = text; toast.classList.add('on'); clearTimeout(toastAt); toastAt = setTimeout(() => toast.classList.remove('on'), 3200) };

  function show(cls: string, heading: string, close: Close = 'x'): HTMLElement {
    if (sheet.hidden) back = document.activeElement;
    game.pause(true, !/^(ending |settings|panel)/.test(cls)); open = cls;
    sheet.hidden = false; sheet.className = `sm-sheet solid ${cls}`; sheet.replaceChildren();
    sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', heading);
    const box = el('div', sheet, 'in');
    box.tabIndex = -1;
    if (close === 'x') { const x = round(box, 'close', t('close'), hide); x.classList.add('x') }
    if (heading) el('h2', box, '', heading);
    setTimeout(() => { if (!box.contains(document.activeElement)) box.focus({ preventScroll: true }) });
    return box;
  }
  function hide(): void {
    if (sheet.hidden) return;
    sheet.hidden = true; sheet.replaceChildren(); open = ''; game.pause(false);
    if (back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true });
  }
  sheet.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); if (!open.startsWith('ending')) hide(); return }
    if (e.key !== 'Tab') return;
    const f = [...sheet.querySelectorAll<HTMLElement>('button:not(:disabled), input, select')].filter(x => x.offsetParent), a = document.activeElement;
    if (f.length && (e.shiftKey ? a === f[0] || a === sheet.firstElementChild : a === f.at(-1))) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0])?.focus() }
  });

  const start = (): void => { hide(); store.drop('auto'); game.open(new Tape(bundle.ink, seed()), 0); leave() };
  function load(s: Slot): void {
    const { tape, beat, changed } = Tape.load(bundle.ink, s);
    hide(); game.open(tape, beat); leave();
    if (changed) say(t('changed'));
  }
  const leave = (): void => { home.hidden = true; bar.hidden = false; game.sound.start() };
  const wantFull = (): void => { if (store.get('full', false) && document.fullscreenEnabled && !document.fullscreenElement) void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined) };

  function front(): void {
    const box = el('div', home, 'in');
    el('h1', box, '', t('story.title'));
    if (has('story.sub')) el('p', box, 'sub', t('story.sub'));
    const nav = el('nav', box), go = (sound: boolean) => (): void => {
      if (settings.sound !== sound) change('sound');
      const saved = store.get<Slot | null>('auto', null);
      if (saved) load(saved); else { game.open(new Tape(bundle.ink, seed()), 0); leave() }
      dress();
    };
    button(nav, t('loud'), go(true), 'btn main'); button(nav, t('mute'), go(false));
    if (bundle.languages.length > 1) { const foot = el('div', box, 'foot'); for (const l of bundle.languages) { const b = button(foot, NAMES[l] ?? l, () => change(`lang:${l}`), 'chip'); b.setAttribute('aria-pressed', String(l === words.lang)); b.lang = l } }
    el('i', home, 'down').innerHTML = icon('down');
    let from: number | null = null;
    home.onwheel = e => { if (e.deltaY > 12) go(false)() };
    home.onpointerdown = e => { from = e.clientX + e.clientY }; home.onpointermove = e => { if (from !== null && from - e.clientX - e.clientY > 40) { from = null; go(false)() } }; home.onpointerup = () => { from = null };
  }
  function title(): void {
    hide(); game.title();
    home.hidden = false; bar.hidden = true; home.replaceChildren(); home.classList.toggle('cover', cover);
    if (cover) return front();
    const box = el('div', home, 'in');
    el('h1', box, '', t('story.title'));
    if (has('story.sub')) el('p', box, 'sub', t('story.sub'));
    const nav = el('nav', box), saved = store.get<Slot | null>('auto', null), chapters = store.get<Record<string, Slot>>('chapters', {});
    if (saved) button(nav, t('resume'), () => { wantFull(); load(saved) }, 'btn main');
    button(nav, t('start'), () => {
      wantFull();
      if (!saved) return start();
      const ask = show('ask', t('lost'), 'no'), row = el('nav', ask);
      button(row, t('yes'), start, 'btn main'); button(row, t('no'), hide);
    }, saved ? 'btn' : 'btn main');
    if (bundle.chapters.length > 1 && Object.keys(chapters).length) button(nav, t('chapters'), chapterList);
    if (slots().some(Boolean)) button(nav, t('saves'), saves);
    if (bundle.endings.length) button(nav, t('endings'), endings);
    button(nav, t('settings'), options);
    if (bundle.credits.length) button(nav, t('credits'), credits);
    const foot = el('div', box, 'foot');
    if (bundle.languages.length > 1) for (const l of bundle.languages) { const b = button(foot, NAMES[l] ?? l, () => change(`lang:${l}`), 'chip'); b.setAttribute('aria-pressed', String(l === words.lang)); b.lang = l }
    const s = round(foot, settings.sound ? 'sound' : 'mute', t('sound'), () => { change('sound'); title() });
    s.setAttribute('aria-pressed', String(settings.sound));
    if (canFull) round(foot, 'full', t('full'), full);
  }
  const full = (): void => { if (document.fullscreenElement) { store.set('full', false); void document.exitFullscreen() } else { store.set('full', true); wantFull() } };

  function pause(): void {
    const box = show('pause', t('story.title')), nav = el('nav', box, 'col');
    if (cover) {
      button(nav, t('resume'), hide, 'btn main');
      if (bundle.chapters.length > 1) button(nav, t('chapters'), chapterList);
      button(nav, t('settings'), options);
      if (game.beats.some(b => b.facts.length)) button(nav, t('sources'), sources);
      if (bundle.credits.length) button(nav, t('credits'), credits);
      if (!inside) button(nav, t('cover'), () => { game.autosave(); title() });
      return exit(nav);
    }
    button(nav, t('resume'), hide, 'btn main'); button(nav, t('log'), log); button(nav, t('saves'), saves);
    if (bundle.chapters.length > 1) button(nav, t('chapters'), chapterList);
    if (bundle.endings.length) button(nav, t('endings'), endings);
    button(nav, t('settings'), options);
    if (game.beats.some(b => b.facts.length)) button(nav, t('sources'), sources);
    if (bundle.credits.length) button(nav, t('credits'), credits);
    button(nav, t('title'), () => { game.autosave(); title() });
    exit(nav);
  }
  const exit = (nav: Element, ending = ''): void => { if (inside) button(nav, t('leave'), () => parent.postMessage({ storymaker: 'back', ending }, '*')) };
  function log(): void {
    const box = show('log', t('log')), list = el('ol', box);
    game.beats.slice(0, game.at + 1).forEach((b, n) => {
      const text = game.line(b);
      if (text) {
        const row = el('button', el('li', list), 'row'), who = bundle.heroes[b.who];
        if (who) { const name = el('b', row, '', has(`hero.${b.who}`) ? t(`hero.${b.who}`) : who.name); name.style.setProperty('--who', who.color) }
        el('span', row, '', text.replaceAll(' / ', ' '));
        row.onclick = () => { hide(); game.jump(n) };
      }
      const gate = b.gate, taken = gate?.kind === 'choice' && gate.options.find(o => o.id === gate.done);
      if (taken) el('p', el('li', list), 'taken', `${t('you')}: ${words.line(taken.id, taken.text)}`);
    });
    if (game.ahead > 0) button(box, t('skip'), () => { hide(); game.skip() }, 'btn');
    list.scrollTop = list.scrollHeight; (list.lastElementChild?.querySelector('button') ?? box).focus();
  }
  const slots = (): Array<Slot | null> => [1, 2, 3].map(i => store.get<Slot | null>(`save.${i}`, null));
  const when = (s: Slot): string => new Date(s.at ?? 0).toLocaleString(words.lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  function tile(parent: Element, s: Slot | null, name: string, f: (() => void) | null): HTMLElement {
    const b = el('button', parent, 'tile');
    if (s?.bg) el('i', b, 'pic').style.backgroundImage = `url("${bundle.assets[s.bg]?.src ?? ''}")`; else el('i', b, 'pic');
    el('b', b, '', name); el('small', b, '', s ? s.at ? when(s) : s.text : t('empty'));
    b.disabled = !f;
    if (f) b.onclick = f;
    return b;
  }
  function saves(): void {
    const box = show('saves', t('saves')), grid = el('div', box, 'tiles'), auto = store.get<Slot | null>('auto', null), now = game.slot();
    tile(grid, auto, t('autosave'), auto && (() => load(auto)));
    slots().forEach((s, i) => {
      const cell = el('div', grid, 'cell');
      tile(cell, s, `${t('slot')} ${i + 1}`, s && (() => load(s)));
      if (now) button(cell, t('save'), () => { store.set(`save.${i + 1}`, now); saves() }, 'chip');
    });
  }
  function chapterList(): void {
    const box = show('chapters', t('chapters')), grid = el('div', box, 'tiles'), seen = store.get<Record<string, Slot>>('chapters', {});
    bundle.chapters.forEach((c, i) => { const s = seen[c.id]; tile(grid, s ? { ...s, at: 0, text: s.text } : null, `${i + 1}. ${s ? t(`chapter.${c.id}`) : '···'}`, s ? () => load(s) : null) });
  }
  function endings(): void {
    const seen = new Set(store.get<string[]>('endings', [])), box = show('endings', t('endings')), list = el('ul', box);
    el('p', box, 'about', `${t('found')}: ${bundle.endings.filter(e => seen.has(e.id)).length} / ${bundle.endings.length}`);
    for (const e of bundle.endings) { const li = el('li', list, seen.has(e.id) ? e.mood : 'dark'); el('b', li, '', seen.has(e.id) ? t(`ending.${e.id}`) : '···'); el('small', li, '', seen.has(e.id) ? t(e.mood) : t('unknown')) }
  }
  function credits(): void { const box = show('credits', t('credits')); for (const line of bundle.credits) el('p', box, '', has(line) ? t(line) : line) }
  function sources(): void { const box = show('credits', t('sources')); for (const f of new Set(game.beats.flatMap(b => b.facts))) el('p', box, '', t(`fact.${f}`)) }
  function options(): void {
    const box = show('settings', t('settings')), form = el('div', box, 'rows');
    const row = (label: string): HTMLElement => { const r = el('label', form, 'row'); el('span', r, '', t(label)); return r };
    if (bundle.languages.length > 1) {
      const s = el('select', row('language'));
      for (const l of bundle.languages) { const o = el('option', s, '', NAMES[l] ?? l); o.value = l; o.selected = l === words.lang }
      s.onchange = () => { change(`lang:${s.value}`); options() };
    }
    const range = (key: 'music' | 'sfx' | 'voice' | 'size', min: number, max: number): void => {
      const i = el('input', row(key));
      Object.assign(i, { type: 'range', min: String(min), max: String(max), step: '.05' }); i.value = String(settings[key]);
      i.oninput = () => { settings[key] = Number(i.value); change(key) };
    };
    const flip = (key: 'captions' | 'auto' | 'still' | 'sound'): void => {
      const b = el('button', row(key), 'switch', t(settings[key] ? 'on' : 'off'));
      b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(settings[key]));
      b.onclick = () => { if (key === 'sound') change('sound'); else { settings[key] = !settings[key]; change(key) } b.textContent = t(settings[key] ? 'on' : 'off'); b.setAttribute('aria-checked', String(settings[key])) };
    };
    flip('sound'); range('music', 0, 1); range('sfx', 0, 1); if (Object.keys(bundle.voices).length) range('voice', 0, 1); if (!cover) flip('captions'); range('size', 1, 1.5); if (!cover) flip('auto'); flip('still');
    if (canFull) { const b = el('button', row('full'), 'switch', t(document.fullscreenElement ? 'on' : 'off')); b.onclick = () => { full(); setTimeout(() => { b.textContent = t(document.fullscreenElement ? 'on' : 'off') }, 300) } }
  }
  function ending(gate: Extract<Gate, { kind: 'ending' | 'end' }>): void {
    const id = gate.kind === 'ending' ? gate.id : '', mood = gate.kind === 'ending' ? gate.mood : 'good', tape = game.tape;
    if (id) store.set('endings', [...new Set([...store.get<string[]>('endings', []), id])]);
    const box = show(`ending ${mood}`, '', 'no'), seen = new Set(store.get<string[]>('endings', []));
    el('small', box, 'kind', t(id && !cover ? mood : 'end')); el('h2', box, '', id ? t(`ending.${id}`) : t('story.title'));
    if (has(`ending.${id}.note`)) el('p', box, 'about', t(`ending.${id}.note`));
    if (bundle.endings.length > 1) { const dots = el('p', box, 'dots'); for (const e of bundle.endings) el('i', dots, seen.has(e.id) ? e.mood : ''); dots.append(` ${t('found')}: ${bundle.endings.filter(e => seen.has(e.id)).length} / ${bundle.endings.length}`) }
    const nav = el('nav', box);
    const k = tape ? tape.beats.findLastIndex(({ gate }) => gate?.kind === 'choice' && gate.done || gate?.kind === 'game' && gate.done && gate.outs.length > 1) : -1;
    if (mood === 'bad' && k >= 0) button(nav, t('undo'), () => { hide(); tape?.rewind(tape.gateAt(k)); game.refresh(); game.jump(k); game.autosave() }, 'btn main').focus();
    if (mood === 'good') { if (bundle.credits.length) button(nav, t('credits'), credits); if (bundle.chapters.length > 1) button(nav, t('chapters'), chapterList) }
    button(nav, t('title'), () => { if (mood === 'good') store.drop('auto'); title() }, k >= 0 && mood === 'bad' ? 'btn' : 'btn main');
    exit(nav, id);
  }
  function panel(id: string): void {
    const use = bundle.panels.find(p => p.id === id), part = parts.panel[id];
    if (!use || !part) return;
    const box = show(`panel p-${id}`, t(`panel.${id}`));
    part.make({ box, vars: game.beats[game.at]?.vars ?? {}, beats: game.beats, now: game.at, bundle, t, has, src: a => bundle.assets[a]?.src ?? '', go: n => { hide(); game.jump(n) }, close: hide, knobs: () => { const b = game.beats[game.at]; return b ? tune.knobs(b, game.tall) : [] }, tune(path, value) { tune.set(path, value); game.refresh() }, ...(game.acting ? { demo() { hide(); game.demo() } } : {}) }, { ...Object.fromEntries(Object.entries(part.passport.params).map(([k, p]) => [k, p.default])), ...use });
  }
  function dress(): void {
    bar.replaceChildren();
    round(bar, 'menu', t('menu'), pause);
    for (const p of bundle.panels) round(bar, p.icon ?? 'book', t(`panel.${p.id}`), () => panel(p.id));
    if (!cover) round(bar, settings.sound ? 'sound' : 'mute', t('sound'), () => { change('sound'); dress() });
    prev.setAttribute('aria-label', t('back')); next.setAttribute('aria-label', t('next'));
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && game.tape && sheet.hidden) pause() });
  dress();
  return { title, pause, ending, dress, say, start, load, hide, panel, get open() { return open } };
}
export type Menu = ReturnType<typeof menu>;
