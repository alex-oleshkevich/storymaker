export type Kind = 'transition' | 'fx' | 'touch' | 'form' | 'play' | 'panel' | 'theme';
export type ParamType = 'number' | 'bool' | 'enum' | 'color' | 'point' | 'points' | 'text' | 'asset' | 'list';

export interface Param {
  type: ParamType;
  default?: unknown;
  min?: number;
  max?: number;
  options?: string[];
  slider?: string;
  optional?: boolean;
}

export interface Passport {
  id: string;
  kind: Kind;
  name?: string;
  api: 1;
  about: string;
  params: Record<string, Param>;
  example: Record<string, unknown>;
  still: 'static' | 'fade' | 'same' | 'off';
  from?: string;
  ghost?: boolean;
  nested?: boolean;
  particles?: boolean;
  wide?: boolean;
  crowd?: boolean;
}

export type Vars = Record<string, unknown>;
export interface Bind { var: string; from: [number, number]; to: [number, number] }
export type Num = number | Bind;
export type Use = { id: string } & Record<string, unknown>;
export type Driver = 'swipe' | 'click' | 'scroll';
export type Win = string | [string, number, number, number, number];
export type Hit = [sound: string, gain: number];
export type Toy = [x: number, y: number, r: number, kind: string, sound?: string, burst?: string, word?: string];

export interface CastSpec { x?: Num; height?: Num; y?: Num; mood?: string }
export type SoundSpec = Record<string, unknown>;
export type Camera = { x?: number; y?: number; z?: number };

export interface LookSpec {
  driver?: Driver;
  enter?: string | Use;
  bg?: string;
  x?: Num; y?: Num; z?: Num; par?: number;
  win?: Win;
  on?: Record<string, [x: number, y: number]>;
  keep?: [left: number, top: number, right: number, bottom: number];
  frame?: [color: string, width: number];
  cast?: Record<string, CastSpec | null>;
  fx?: Array<string | Use>;
  touch?: string | Use | null;
  form?: string | Use | null;
  act?: Use | null;
  play?: Record<string, unknown>;
  sound?: SoundSpec;
  toys?: Toy[];
  burst?: string;
  tap?: string;
  at?: string;
  look?: string;
  sec?: number;
  keys?: Array<[at: number, cam: Camera]>;
  cues?: Array<[at: number, sound: string, gain: number]>;
  hint?: string;
  type?: string;
}

export interface SceneFile extends LookSpec {
  format: 1;
  id: string;
  tall?: LookSpec;
  variants?: Record<string, LookSpec & { tall?: LookSpec }>;
  beats?: Record<string, LookSpec & { tall?: LookSpec }>;
}

export interface Hero { x: number; y: number; height: number; mood: string }
export interface Look extends Omit<LookSpec, 'x' | 'y' | 'z' | 'cast' | 'fx' | 'touch' | 'form' | 'enter' | 'play'> {
  scene: string;
  key: string;
  x: number; y: number; z: number; par: number;
  driver: Driver;
  bg: string;
  cast: Record<string, Hero>;
  fx: Use[];
  touch: Use | null;
  form: Use | null;
  enter: Use;
  play: Record<string, unknown>;
  sound: SoundSpec;
  mood: { color: string; power: number };
}

export interface Choice { id: string; text: string; index: number }
export type Gate =
  | { kind: 'choice'; id: string; options: Choice[]; done?: string }
  | { kind: 'game'; id: string; game: string; outs: Choice[]; done?: string }
  | { kind: 'ending'; id: string; mood: 'good' | 'bad' }
  | { kind: 'end' };

export interface Beat {
  id: string;
  scene: string;
  variant: string;
  who: string;
  mood: string;
  off: boolean;
  text: string;
  stub: string;
  vars: Vars;
  facts: string[];
  gate?: Gate;
}

export type Decision = [id: string, out?: string];
export interface Save { v: 1; story: string; build: string; seed: number; gates: Decision[]; beat: string; at?: number }

export interface HeroCard { name: string; color: string; moods: Record<string, string>; mood: string; height?: number }
export interface Asset { src: string; depth?: string; alpha?: boolean; video?: string }
export interface Mood { var: string; from: [number, number]; frame?: string; fx?: Record<string, number>; sound?: Record<string, number> }

export interface MenuLook { cursor?: string; tick?: 'bar' | 'flame' | 'star' | 'drop'; slot?: 'photo' | 'frame' | 'nest'; sound?: { move?: string; pick?: string } }

export interface Theme {
  colors: Record<string, string>;
  fonts: Record<string, string>;
  edge?: 'torn' | 'saw' | 'wave' | 'cut' | '';
  enter?: string | Use;
  sound?: SoundSpec;
  tap?: string;
  burst?: string;
  css?: string;
  moods?: Record<string, Mood>;
  menu?: MenuLook;
}

export interface PanelUse { id: string; [key: string]: unknown }

export interface Bundle {
  id: string;
  build: string;
  language: string;
  languages: string[];
  shell: 'menu' | 'cover';
  driver?: Driver;
  voices: Record<string, Record<string, string>>;
  title: { scene: string; sound?: SoundSpec; look?: Camera; tall?: Camera };
  ink: string;
  scenes: Record<string, SceneFile>;
  strings: Record<string, Record<string, string>>;
  lines: Record<string, Record<string, string>>;
  heroes: Record<string, HeroCard>;
  assets: Record<string, Asset>;
  sounds: Record<string, { bed?: number; slot?: number; n?: number; music?: 1; send?: number }>;
  theme: Theme;
  panels: PanelUse[];
  chapters: Array<{ id: string; scene: string }>;
  endings: Array<{ id: string; mood: 'good' | 'bad' }>;
  credits: string[];
}
