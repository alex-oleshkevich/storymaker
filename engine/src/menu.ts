import type { Parts } from './api.ts';
import type { Cursor } from './cursor.ts';
import type { I18n } from './i18n.ts';
import { NAMES } from './i18n.ts';
import type { Player, Settings, Slot } from './player.ts';
import { row } from './row.ts';
import type { Store } from './store.ts';
import { Tape } from './tape.ts';
import { el } from './text.ts';
import type { Tuner } from './tune.ts';
import type { Bundle, Gate } from './types.ts';

const SIZES = [1, 1.15, 1.3, 1.5];

export function menu(root: HTMLElement, bundle: Bundle, parts: Parts, words: I18n, settings: Settings, store: Store, game: Player, mark: Cursor, tune: Tuner, change: (what: string) => void, seed: () => number, inside = false) {
  const cover = bundle.shell === 'cover', slide = (bundle.driver ?? bundle.scenes[bundle.title.scene]?.driver) === 'scroll';
  const canFull = document.fullscreenEnabled && !(slide && /iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const { t, has } = words;
  const stop = el('button', root, 'sm-pause'), home = el('div', root, 'sm-title solid words'), sheet = el('div', root, 'sm-sheet solid words'), toast = el('div', root, 'sm-toast');
  toast.setAttribute('role', 'status'); sheet.hidden = true; el('i', stop);
  let open = '', toastAt: ReturnType<typeof setTimeout> | undefined, sleepAt: ReturnType<typeof setTimeout> | undefined, idleAt: ReturnType<typeof setTimeout> | undefined, trail: Array<{ screen: () => void; at: string }> = [];
  const word = (parent: Element, text: string, f: () => void, cls = 'word'): HTMLButtonElement => { const b = el('button', parent, cls); el('span', b, 'label', text); b.onclick = f; return b };
  const say = (text: string): void => { toast.textContent = text; toast.classList.add('on'); clearTimeout(toastAt); toastAt = setTimeout(() => toast.classList.remove('on'), 3200) };

  function wake(ms: number): void { root.classList.add('awake'); clearTimeout(sleepAt); if (ms) sleepAt = setTimeout(() => root.classList.remove('awake'), ms) }
  function stir(): void { clearTimeout(idleAt); idleAt = setTimeout(() => wake(0), 30000) }
  for (const kind of ['pointerdown', 'keydown', 'wheel']) addEventListener(kind, () => { if (root.classList.contains('awake')) wake(2000); stir() }, { passive: true });
  root.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && e.clientY < 72) wake(2000) });
  const edge = (): void => { if (root.classList.contains('awake')) pause(); else wake(2000) };
  stop.onclick = e => { if (!e.detail || root.classList.contains('playing')) pause(); else edge() };

  function show(cls: string, heading: string): HTMLElement {
    game.pause(true, !/^(ending |settings|panel)/.test(cls)); open = cls;
    sheet.hidden = false; sheet.className = `sm-sheet solid words ${cls}`; sheet.replaceChildren(); sheet.scrollTop = 0;
    sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', heading || t('story.title'));
    if (heading) el('h2', sheet, '', heading);
    return sheet;
  }
  const label = (e: Element | null): string => e?.getAttribute('aria-label') ?? e?.textContent ?? '';
  function light(at = ''): void {
    const all = [...(sheet.hidden ? home : sheet).querySelectorAll<HTMLElement>('.word:not(:disabled)')];
    (all.find(e => at && label(e) === at) ?? all[0])?.focus({ preventScroll: !at });
  }
  function enter(screen: () => void): void {
    const top = trail.at(-1);
    if (top) top.at = label(mark.now);
    trail.push({ screen, at: '' }); screen(); light();
  }
  function again(): void { const at = label(mark.now); trail.at(-1)?.screen(); light(at) }
  function back(): void {
    if (open.startsWith('ending ')) return;
    trail.pop();
    const top = trail.at(-1);
    if (top) { top.screen(); light(top.at) } else hide();
  }
  function hide(): void {
    if (sheet.hidden) return;
    trail = []; sheet.hidden = true; sheet.replaceChildren(); open = ''; game.pause(false);
    if (!home.hidden) light(homeAt);
  }
  let homeAt = '';
  const sub = (screen: () => void) => (): void => { if (sheet.hidden) homeAt = label(mark.now); enter(screen) };
  const leaveWord = (nav: Element = el('nav', sheet)): void => { word(nav, t('back'), back) };

  addEventListener('keydown', e => {
    const box = !sheet.hidden ? sheet : !home.hidden ? home : null;
    if (!box || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); if (box === sheet) back() }
    else if (e.key.startsWith('Arrow') && mark.steer(e.key, box)) e.preventDefault();
    else if (e.key === 'Tab' && box === sheet) {
      const f = [...sheet.querySelectorAll<HTMLElement>('button:not(:disabled), input')].filter(x => x.offsetParent), a = document.activeElement;
      if (f.length && (!sheet.contains(a) || a === (e.shiftKey ? f[0] : f.at(-1)))) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0])?.focus() }
    }
  });
  const hold = (): void => { try { if (!inside && history.state !== 'sm') history.pushState('sm', '') } catch { return } };
  addEventListener('popstate', () => { if (!sheet.hidden) back(); else if (game.tape) pause(); else return; hold() });

  const start = (): void => { hide(); store.drop('auto'); game.open(new Tape(bundle.ink, seed()), 0); leave() };
  function load(s: Slot, cut = false): void {
    const { tape, beat, changed } = Tape.load(bundle.ink, s);
    hide(); game.open(tape, beat, cut); leave();
    if (changed) say(t('changed'));
  }
  const leave = (): void => { home.hidden = true; stop.hidden = false; mark.show(null); if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); wake(3500); stir(); hold(); game.sound.start() };
  const wantFull = (): void => { if (store.get('full', false) && document.fullscreenEnabled && !document.fullscreenElement) void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined) };
  const full = (): void => { if (document.fullscreenElement) { store.set('full', false); void document.exitFullscreen() } else { store.set('full', true); wantFull() } };
  const wide = (): number => Object.keys(store.get<Record<string, Slot>>('chapters', {})).length;

  function fit(): void {
    const h = home.querySelector('h1'), nav = home.querySelector('nav'), box = home.getBoundingClientRect();
    if (!h || !nav || !box.height) return;
    const fits = (): boolean => h.getBoundingClientRect().top >= box.top + 8 && nav.getBoundingClientRect().bottom <= box.bottom - 8 && h.scrollWidth <= h.clientWidth + 1;
    for (const tight of [false, true]) {
      home.classList.toggle('tight', tight);
      for (let k = 1; k > .36; k *= .92) { home.style.setProperty('--fit', k.toFixed(3)); if (fits()) return mark.place() }
    }
    mark.place();
  }
  const sized = new ResizeObserver(fit);
  function title(): void {
    hide(); game.title();
    home.hidden = false; stop.hidden = true; home.replaceChildren(); home.classList.toggle('cover', cover); homeAt = '';
    el('h1', home, '', t('story.title'));
    if (has('story.sub')) el('p', home, 'sub', t('story.sub'));
    const nav = el('nav', home), saved = store.get<Slot | null>('auto', null);
    sized.disconnect(); for (const e of [home, ...home.children]) sized.observe(e);
    if (cover) {
      const go = (sound: boolean) => (): void => {
        if (settings.sound !== sound) change('sound');
        const saved = store.get<Slot | null>('auto', null);
        if (saved) load(saved); else { game.open(new Tape(bundle.ink, seed()), 0); leave() }
      };
      word(nav, t('loud'), go(true)); word(nav, t('mute'), go(false));
      if (bundle.languages.length > 1) word(nav, t('settings'), sub(options));
      let from: number | null = null;
      home.onwheel = e => { if (e.deltaY > 12 && sheet.hidden) go(settings.sound)() };
      home.onpointerdown = e => { from = e.clientX + e.clientY }; home.onpointermove = e => { if (from !== null && from - e.clientX - e.clientY > 40) { from = null; go(settings.sound)() } }; home.onpointerup = () => { from = null };
      return light();
    }
    if (saved) word(nav, t('resume'), () => { wantFull(); load(saved) });
    word(nav, t('start'), () => { wantFull(); if (saved) sub(() => ask(t('lost'), [[t('yes'), start], [t('no'), back]]))(); else start() });
    if (bundle.chapters.length > 1 && wide()) word(nav, t('chapters'), sub(chapterList));
    if (slots().some(Boolean)) word(nav, t('saves'), sub(saves));
    if (bundle.endings.length) word(nav, t('endings'), sub(endings));
    word(nav, t('settings'), sub(options));
    if (bundle.credits.length) word(nav, t('credits'), sub(credits));
    light();
  }
  function ask(text: string, ways: Array<[string, () => void]>): void { const nav = el('nav', show('ask', text)); for (const [name, f] of ways) word(nav, name, f) }

  const spot = (place = ''): string => { const c = bundle.chapters.find(c => c.scene === place); return has(`scene.${place}`) ? t(`scene.${place}`) : c ? t(`chapter.${c.id}`) : '' };
  function pause(): void { trail = []; enter(pauseScreen) }
  function pauseScreen(): void {
    const box = show('pause', ''), nav = el('nav', box);
    word(nav, t('resume'), hide);
    for (const p of bundle.panels) word(nav, t(`panel.${p.id}`), sub(() => panel(p.id)));
    if (!cover) { word(nav, t('saves'), sub(saves)); word(nav, t('log'), sub(log)) }
    else if (bundle.chapters.length > 1) word(nav, t('chapters'), sub(chapterList));
    word(nav, t('settings'), sub(options));
    if (game.beats.some(b => b.facts.length)) word(nav, t('sources'), sub(sources));
    if (inside) exit(nav); else word(nav, t(cover ? 'cover' : 'title'), () => { game.autosave(); title() });
    const place = spot(game.beats[game.at]?.scene);
    if (place) el('p', box, 'where', place);
  }
  const exit = (nav: Element, ending = ''): void => { if (inside) word(nav, t('leave'), () => parent.postMessage({ storymaker: 'back', ending }, '*')) };
  function log(): void {
    const box = show('log', t('log')), list = el('ol', box);
    game.beats.slice(0, game.at + 1).forEach((b, n) => {
      const text = game.line(b);
      if (text) {
        const line = el('button', el('li', list), 'word line'), who = bundle.heroes[b.who];
        if (who) { const name = el('b', line, '', has(`hero.${b.who}`) ? t(`hero.${b.who}`) : who.name); name.style.setProperty('--who', who.color) }
        el('span', line, 'label', text.replaceAll(' / ', ' '));
        line.onclick = () => { hide(); game.jump(n) };
      }
      const gate = b.gate, taken = gate?.kind === 'choice' && gate.options.find(o => o.id === gate.done);
      if (taken) el('p', el('li', list), 'taken', words.line(taken.id, taken.text));
    });
    const nav = el('nav', box);
    if (game.ahead > 0) word(nav, t('skip'), () => { hide(); game.skip() });
    leaveWord(nav);
    setTimeout(() => list.querySelector<HTMLElement>('li:last-child button, li:nth-last-child(2) button')?.focus());
  }
  const slots = (): Array<Slot | null> => [1, 2, 3].map(i => store.get<Slot | null>(`save.${i}`, null));
  function when(at = 0): string {
    const day = (ms: number): number => new Date(ms).setHours(0, 0, 0, 0), ago = Math.round((day(at) - day(Date.now())) / 864e5), time = new Date(at).toLocaleTimeString(words.lang, { hour: '2-digit', minute: '2-digit' });
    return `${ago > -2 ? new Intl.RelativeTimeFormat(words.lang, { numeric: 'auto' }).format(ago, 'day') : new Date(at).toLocaleDateString(words.lang, { day: 'numeric', month: 'long' })}, ${time}`;
  }
  function tile(parent: Element, bg: string | undefined, name: string, note: string, f: (() => void) | null): HTMLElement {
    const b = el('button', parent, `word tile${bg ? '' : ' bare'}`), pic = el('i', b, 'pic'), plate = el('span', b, 'plate');
    if (bg) el('i', pic).style.backgroundImage = `url("${bundle.assets[bg]?.src ?? ''}")`;
    el('b', plate, '', name); if (note) el('small', plate, '', note);
    if (f) b.onclick = f; else b.setAttribute('aria-disabled', 'true');
    return b;
  }
  function saves(): void {
    const box = show('saves', t('saves')), wall = el('div', box, 'wall'), auto = store.get<Slot | null>('auto', null), now = game.slot();
    const put = (i: number): void => { store.set(`save.${i}`, now) }, hang = (s: Slot, name: string): string => spot(s.place) || name;
    if (auto) tile(wall, auto.bg, hang(auto, t('autosave')), spot(auto.place) ? t('autosave') : when(auto.at), () => load(auto)).setAttribute('aria-label', t('autosave'));
    slots().forEach((s, k) => {
      const i = k + 1, name = `${t('slot')} ${i}`, over: Array<[string, () => void]> = now ? [[t('over'), () => { put(i); back() }]] : [];
      const b = tile(wall, s?.bg, s ? hang(s, name) : t('empty'), s ? when(s.at) : now ? t('here') : '', s ? sub(() => ask(hang(s, name), [[t('load'), () => load(s)], ...over, [t('back'), back]])) : now && (() => { put(i); again() }));
      b.setAttribute('aria-label', `${name}: ${s ? `${hang(s, name)}, ${when(s.at)}` : t('empty')}`);
    });
    leaveWord();
  }
  function chapterList(): void {
    const box = show('chapters', t('chapters')), wall = el('div', box, 'wall'), seen = store.get<Record<string, Slot>>('chapters', {});
    bundle.chapters.forEach((c, i) => { const s = seen[c.id]; tile(wall, s?.bg, s ? t(`chapter.${c.id}`) : '···', String(i + 1), s ? () => load(s) : null) });
    leaveWord();
  }
  function endings(): void {
    const seen = store.get<string[]>('endings', []), pics = store.get<Record<string, string>>('ends', {}), box = show('endings', t('endings')), wall = el('div', box, 'wall');
    for (const e of bundle.endings) { const on = seen.includes(e.id); tile(wall, on ? pics[e.id] ?? bundle.scenes[bundle.title.scene]?.bg : undefined, on ? t(`ending.${e.id}`) : '···', on ? t(e.mood) : t('unknown'), null) }
    leaveWord();
  }
  function prose(name: string, lines: Iterable<string>): void { const box = show('prose', t(name)); for (const line of lines) el('p', box, '', line); leaveWord() }
  const credits = (): void => prose('credits', bundle.credits.map(line => has(line) ? t(line) : line));
  const sources = (): void => prose('sources', new Set(game.beats.flatMap(b => b.facts.map(f => t(`fact.${f}`)))));
  function options(): void {
    const box = show('settings', t('settings')), form = el('div', box, 'rows');
    const loud = (key: 'music' | 'sfx' | 'voice'): void => { row(form, { label: t(key), max: 10, now: Math.round(settings[key] * 10), set(v) { settings[key] = v / 10; change(key); if (key === 'sfx') game.sound.play(bundle.theme.tap ?? 'tick', .6, { ui: true }) } }) };
    const flip = (name: string, now: boolean, set: (v: boolean) => void): void => { row(form, { label: t(name), max: 1, now: Number(now), text: v => t(v ? 'on' : 'off'), set: v => set(!!v) }) };
    flip('sound', settings.sound, () => change('sound')); loud('music'); if (Object.keys(bundle.voices).length) loud('voice'); loud('sfx');
    const { languages: all } = bundle;
    if (all.length > 1) row(form, { label: t('language'), max: all.length - 1, now: all.indexOf(words.lang), text: v => NAMES[all[v] ?? ''] ?? all[v] ?? '', set(v) { const was = trail; change(`lang:${all[v]}`); trail = was; trail.at(-1)?.screen(); light(t('language')) } });
    row(form, { label: t('size'), max: SIZES.length - 1, now: Math.max(0, SIZES.findIndex(s => s >= settings.size)), text: v => t(`size.${v}`), set(v) { settings.size = SIZES[v] ?? 1; change('size') } });
    for (const key of cover ? ['still'] as const : ['auto', 'captions', 'still'] as const) flip(key, settings[key], v => { settings[key] = v; change(key) });
    if (canFull) flip('full', !!document.fullscreenElement, full);
    leaveWord();
  }
  function ending(gate: Extract<Gate, { kind: 'ending' | 'end' }>): void {
    const id = gate.kind === 'ending' ? gate.id : '', bg = game.looks[game.at]?.bg;
    if (id) { store.set('endings', [...new Set([...store.get<string[]>('endings', []), id])]); if (bg) store.set('ends', { ...store.get<Record<string, string>>('ends', {}), [id]: bg }) }
    trail = []; enter(() => endScreen(gate));
  }
  function endScreen(gate: Extract<Gate, { kind: 'ending' | 'end' }>): void {
    const id = gate.kind === 'ending' ? gate.id : '', mood = gate.kind === 'ending' ? gate.mood : 'good', tape = game.tape;
    const box = show(`ending ${mood}`, ''), seen = new Set(store.get<string[]>('endings', []));
    el('small', box, 'kind', t(id && !cover ? mood : 'end')); el('h2', box, '', id ? t(`ending.${id}`) : t('story.title'));
    if (has(`ending.${id}.note`)) el('p', box, 'about', t(`ending.${id}.note`));
    const nav = el('nav', box);
    const k = tape ? tape.beats.findLastIndex(({ gate }) => gate?.kind === 'choice' && gate.done || gate?.kind === 'game' && gate.done && gate.outs.length > 1) : -1;
    if (mood === 'bad' && k >= 0) word(nav, t('undo'), () => { hide(); tape?.rewind(tape.gateAt(k)); game.refresh(); game.jump(k); game.autosave() });
    if (bundle.endings.length > 1) word(nav, `${t('endings')}: ${bundle.endings.filter(e => seen.has(e.id)).length} / ${bundle.endings.length}`, sub(endings));
    if (mood === 'good') { if (bundle.credits.length) word(nav, t('credits'), sub(credits)); if (bundle.chapters.length > 1) word(nav, t('chapters'), sub(chapterList)) }
    if (inside) exit(nav, id); else word(nav, t(cover ? 'cover' : 'title'), () => { if (mood === 'good') store.drop('auto'); title() });
  }
  function panel(id: string): void {
    const use = bundle.panels.find(p => p.id === id), part = parts.panel[id];
    if (!use || !part) return;
    const box = el('div', show(`panel p-${id}`, t(`panel.${id}`)), 'in');
    part.make({ box, vars: game.beats[game.at]?.vars ?? {}, beats: game.beats, now: game.at, bundle, t, has, src: a => bundle.assets[a]?.src ?? '', go: n => { hide(); game.jump(n) }, close: hide, knobs: () => { const b = game.beats[game.at]; return b ? tune.knobs(b, game.tall) : [] }, tune(path, value) { tune.set(path, value); game.refresh() }, ...(game.acting ? { demo() { hide(); game.demo() } } : {}) }, { ...Object.fromEntries(Object.entries(part.passport.params).map(([k, p]) => [k, p.default])), ...use });
    leaveWord();
  }
  const dress = (): void => stop.setAttribute('aria-label', t('menu'));
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && game.tape && sheet.hidden) pause() });
  dress();
  return { title, pause, edge, ending, dress, say, start, load, hide, panel: (id: string): void => { trail = []; enter(() => panel(id)) }, get open() { return open } };
}
export type Menu = ReturnType<typeof menu>;
