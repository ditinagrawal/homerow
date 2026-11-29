import type { GameConfig } from '../lib/curriculum';

export interface Target { x: number; y: number; text: string; typed: number; dead?: boolean }

export interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; rot: number; vr: number; gravity: number; round: boolean }
export interface Floater { x: number; y: number; text: string; color: string; life: number; max: number }
export interface BurstOpts { n?: number; colors?: string[]; speed?: [number, number]; life?: [number, number]; size?: [number, number]; gravity?: number; round?: boolean }

/* The live game state scenes read and draw from. */
export interface Engine {
  cfg: GameConfig;
  ctx: CanvasRenderingContext2D;
  MAX_LIVES: number;
  targets: Target[];
  particles: Particle[];
  floaters: Floater[];
  score: number; hp: number; level: number; hits: number; combo: number; maxCombo: number;
  keys: number; misses: number; escaped: number; burns: number;
  readonly lives: number;
  lock: Target | null;
  spawnT: number; time: number; shake: number; startedAt: number;
  readonly W: number; readonly H: number;
  burst(x: number, y: number, opts?: BurstOpts): void;
  float(x: number, y: number, text: string, color?: string): void;
}

/* A game's look and movement. The engine handles input, scoring, health and flow. */
export interface Scene<T extends Target = Target> {
  title: string;
  music: string;
  howText(what: string): string;
  loseText(): string;
  goalText(n: number): string;
  init(E: Engine): void;
  reset?(E: Engine): void;
  resize?(E: Engine): void;
  maxTargets(E: Engine): number;
  spawnEvery(E: Engine): number;
  /* A new target carrying `text`, or null if there's no room. */
  make(E: Engine, text: string): Omit<T, 'text' | 'typed'> | null;
  move(E: Engine, t: T, dt: number): void;
  escaped(E: Engine, t: T): boolean;
  urgency(E: Engine, t: T): number;
  shoot?(E: Engine, t: T, done: boolean): void;
  hit(E: Engine, t: T): void;
  escape(E: Engine, t: T): void;
  background(E: Engine, dt: number): void;
  draw(E: Engine, t: T, locked: boolean): void;
  foreground?(E: Engine, dt: number): void;
  /* Extra rules shown on the intro card. */
  rules?: string[];
  /* Lava Row: keys that must never be pressed. A press burns a whole heart instead of half. */
  burns?(E: Engine, ch: string): boolean;
  burn?(E: Engine, ch: string): void;
}

/* Seconds a target takes to cross the screen. Time-based (not pixels per second) so a big window
   isn't easier than a small one. Gets shorter every level. */
export const travelTime = (E: Engine, text: string) => (E.cfg.mode === 'words'
  ? Math.max(4.5, 9.5 - (E.level - 1) * 0.6) + text.length * 0.3
  : Math.max(2.8, 6.5 - (E.level - 1) * 0.45));
