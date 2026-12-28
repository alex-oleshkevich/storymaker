import type { ShaderPart } from './glsl.ts';
import type { Beat, Bundle, HeroCard, Passport, Vars } from './types.ts';
import type { Knob } from './tune.ts';
import type { Lens, Point } from './view.ts';

export type { Lens, Point } from './view.ts';
export interface Aim { x: number; y: number; down: boolean }

export interface Play {
  tick(dt: number, c: CanvasRenderingContext2D): void;
  key?(name: string): void;
  want(goal: string): Aim;
}

export interface Host {
  readonly W: number;
  readonly H: number;
  readonly P: Aim;
  readonly keys: Record<string, boolean>;
  readonly time: number;
  readonly still: boolean;
  readonly vars: Vars;
  readonly heroes: Record<string, HeroCard>;
  readonly outs: string[];
  el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string, parent?: Element): HTMLElementTagNameMap[K];
  img(asset: string, cls?: string, parent?: Element): HTMLImageElement;
  t(key: string): string;
  has(key: string): boolean;
  place(p: Point): Point;
  lens(): Lens;
  see(...points: Point[]): void;
  camera(move: { x?: number; y?: number; zoom?: number; dy?: number; tilt?: number }): void;
  shake(): void;
  touch(id: string): void;
  rub(x: number, y: number): void;
  clear(x: number, y: number): number;
  burst(kind: string, x: number, y: number, n?: number): void;
  sound(name: string, gain?: number, o?: { pan?: number; rate?: number }): void;
  pluck(frequency: number, gain?: number): void;
  hint(key: string): void;
  progress(v: number): void;
  random(): number;
  after(seconds: number, f: () => void): void;
  frame(src: string, end: (ending: string) => void): void;
  pass(): void;
  fail(): void;
  done(out?: string): void;
}
export type MakePlay<P = Record<string, unknown>> = (host: Host, params: P) => Play;

export interface FormBeat { id: string; n: number; text: string; who: string }
export interface FormHost {
  layer: HTMLElement;
  beats: FormBeat[];
  readonly still: boolean;
  readonly size: [w: number, h: number];
  lens(): Lens;
  place(p: Point): Point;
  src(asset: string): string;
  t(key: string): string;
  sound(name: string, gain?: number): void;
  shake(): void;
}
export interface Form { own?: boolean; draw(at: { u: number; n: number; on: boolean; dt: number }): void }
export type MakeForm<P = Record<string, unknown>> = (host: FormHost, params: P) => Form;

export interface PanelHost {
  box: HTMLElement;
  vars: Vars;
  beats: Beat[];
  now: number;
  bundle: Bundle;
  t(key: string): string;
  has(key: string): boolean;
  src(asset: string): string;
  go(beat: number): void;
  knobs(): Knob[];
  tune(path: string, value: unknown): void;
  demo?(): void;
  close(): void;
}
export type MakePanel<P = Record<string, unknown>> = (host: PanelHost, params: P) => void;

export interface CodePart<T> { passport: Passport; make: T }
export interface Parts {
  fx: Record<string, ShaderPart>;
  touch: Record<string, ShaderPart>;
  transition: Record<string, ShaderPart>;
  form: Record<string, CodePart<MakeForm>>;
  play: Record<string, CodePart<MakePlay>>;
  panel: Record<string, CodePart<MakePanel>>;
}

export const UP: Aim = { x: 0, y: 0, down: false };
export const hold = (x: number, y: number): Aim => ({ x, y, down: true });
export const tap = (host: Host, x: number, y: number): Aim => ({ x, y, down: host.time % .36 < .13 });
export function tapOn(host: Host, e: Element | undefined): Aim {
  if (!e) return UP;
  const r = e.getBoundingClientRect(), root = e.closest('.sm')?.getBoundingClientRect();
  return tap(host, r.left + r.width / 2 - (root?.left ?? 0), r.top + r.height / 2 - (root?.top ?? 0));
}
export function middle(e: Element): Point {
  const r = e.getBoundingClientRect(), root = e.closest('.sm')?.getBoundingClientRect();
  return [r.left + r.width / 2 - (root?.left ?? 0), r.top + r.height / 2 - (root?.top ?? 0)];
}
export function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, 'transparent');
  c.globalAlpha = alpha; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
}
