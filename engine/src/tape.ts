import { Story } from 'inkjs';
import type { Beat, Choice, Decision, Gate, Save, Vars } from './types.ts';

const SPEAK = /^([a-z][\w-]*)(?:\.([\w-]+))?(~)?:\s+([\s\S]*)$/;

interface Tags { [key: string]: string }
function readTags(tags: string[] | null): Tags {
  const out: Tags = {};
  for (const tag of tags ?? []) {
    const i = tag.indexOf(':');
    if (i < 0) out[tag.trim()] = '1';
    else out[tag.slice(0, i).trim()] = tag.slice(i + 1).trim();
  }
  return out;
}

export class Tape {
  readonly beats: Beat[] = [];
  readonly decisions: Decision[] = [];
  private readonly shots: Array<{ state: string; beats: number; scene: string; variant: string; about: string }> = [];
  private readonly story: InstanceType<typeof Story>;
  private readonly start: string;
  private scene = '';
  private variant = '';
  private about = '';
  readonly seed: number;

  constructor(ink: string, seed: number) {
    this.story = new Story(ink);
    this.seed = seed;
    this.story.state.storySeed = seed;
    this.start = this.story.state.toJson();
    this.run();
  }

  get gate(): Gate | undefined { return this.beats.at(-1)?.gate }

  private vars(): Vars {
    const state = this.story.variablesState as unknown as { _globalVariables: Map<string, unknown>; [name: string]: unknown };
    const out: Vars = {};
    for (const name of state._globalVariables.keys()) out[name] = state[name];
    return out;
  }

  private run(): void {
    const story = this.story;
    let ending: Gate | undefined;
    while (story.canContinue) {
      const line = (story.Continue() ?? '').trim(), tags = readTags(story.currentTags);
      if (tags['scene']) {
        const [scene = '', variant = ''] = tags['scene'].split('.');
        this.scene = scene; this.variant = variant; this.about = '';
      }
      if (tags['about']) this.about = tags['about'];
      if (tags['ending']) {
        const [id = '', mood] = tags['ending'].split('.');
        ending = { kind: 'ending', id, mood: mood === 'bad' ? 'bad' : 'good' };
      }
      const game = line.match(/^>>>\s*game\s+([\w-]+)/);
      if (!line && !tags['id']) continue;
      const said = line.match(SPEAK);
      const beat: Beat = {
        id: tags['id'] ?? `auto-${this.beats.length}`, scene: this.scene, variant: this.variant,
        who: said?.[1] ?? '', mood: said?.[2] ?? '', off: !!said?.[3], text: game ? '' : said?.[4] ?? line,
        stub: tags['stub'] ? this.about || '…' : '', vars: this.vars(), facts: tags['fact'] ? tags['fact'].split(/[ ,]+/) : [],
      };
      if (beat.stub) beat.text = '';
      this.beats.push(beat);
      if (game) {
        beat.gate = { kind: 'game', id: beat.id, game: game[1] ?? '', outs: this.options('out') };
        break;
      }
    }
    const last = this.beats.at(-1);
    if (!last || last.gate) return;
    if (story.currentChoices.length) last.gate = { kind: 'choice', id: last.id, options: this.options('id') };
    else last.gate = ending ?? { kind: 'end' };
  }

  private options(key: 'id' | 'out'): Choice[] {
    return this.story.currentChoices.map((choice, index) => {
      const tags = readTags(choice.tags);
      return { id: tags[key] ?? String(index), text: choice.text.trim(), index };
    });
  }

  choose(id: string): boolean {
    const gate = this.gate;
    if (gate?.kind !== 'choice') return false;
    const option = gate.options.find(o => o.id === id);
    return !!option && this.take(gate, option, [id]);
  }

  finish(out: string): boolean {
    const gate = this.gate;
    if (gate?.kind !== 'game') return false;
    const option = gate.outs.find(o => o.id === out) ?? gate.outs[0];
    return !!option && this.take(gate, option, [gate.id, option.id]);
  }

  private take(gate: Extract<Gate, { kind: 'choice' | 'game' }>, option: Choice, decision: Decision): boolean {
    this.shots.push({ state: this.story.state.toJson(), beats: this.beats.length, scene: this.scene, variant: this.variant, about: this.about });
    gate.done = option.id;
    this.decisions.push(decision);
    this.story.ChooseChoiceIndex(option.index);
    this.run();
    return true;
  }

  peek(limit = 2): Beat[] {
    const gate = this.gate, story = this.story;
    if (gate?.kind !== 'choice' && gate?.kind !== 'game' || gate.done) return [];
    const was = story.state.toJson(), out: Beat[] = [];
    for (const { index } of (gate.kind === 'choice' ? gate.options : gate.outs).slice(0, limit)) {
      story.ChooseChoiceIndex(index);
      let [scene, variant] = [this.scene, this.variant];
      while (story.canContinue) {
        const line = (story.Continue() ?? '').trim(), tags = readTags(story.currentTags);
        if (tags['scene']) [scene = '', variant = ''] = tags['scene'].split('.');
        if (line || tags['id']) { out.push({ id: tags['id'] ?? '', scene, variant, who: '', mood: '', off: false, text: '', stub: '', vars: this.vars(), facts: [] }); break }
      }
      story.state.LoadJson(was);
    }
    return out;
  }

  rewind(count: number): void {
    const shot = this.shots[count];
    if (!shot) return;
    this.story.state.LoadJson(shot.state);
    this.beats.length = shot.beats;
    this.decisions.length = this.shots.length = count;
    this.scene = shot.scene; this.variant = shot.variant; this.about = shot.about;
    const gate = this.gate;
    if (gate?.kind === 'choice' || gate?.kind === 'game') delete gate.done;
  }

  restart(): void {
    this.story.state.LoadJson(this.start);
    this.beats.length = this.decisions.length = this.shots.length = 0;
    this.scene = this.variant = this.about = '';
    this.run();
  }

  gateAt(beat: number): number { return this.shots.findIndex(shot => shot.beats === beat + 1) }

  save(story: string, build: string, beat: number): Save {
    return { v: 1, story, build, seed: this.seed, gates: this.decisions.map(d => [...d] as Decision), beat: this.beats[beat]?.id ?? '' };
  }

  static load(ink: string, save: Save): { tape: Tape; beat: number; changed: boolean } {
    const tape = new Tape(ink, save.seed);
    let changed = false;
    for (const [id, out] of save.gates) {
      const gate = tape.gate;
      const ok = gate?.kind === 'game' ? gate.id === id && gate.outs.some(o => o.id === out) && tape.finish(out ?? '') : tape.choose(id);
      if (!ok) { changed = true; break }
    }
    const at = tape.beats.findLastIndex(b => b.id === save.beat);
    return { tape, beat: at < 0 ? tape.beats.length - 1 : at, changed: changed || at < 0 };
  }
}
