/* Shared typing-game engine (port of games/engine.js). Scenes (balloon, meteor, mole) supply look and movement;
   the engine runs the canvas loop, input, scoring and health. The React <GameScreen> owns the flow
   (intro → countdown → play → pause / over) and renders the HUD and cards from the callbacks below.
   Health is counted in half hearts: a target that gets away costs a whole heart, a wrong key costs half. */
import { pick, rand, randInt, clamp, reducedMotion } from '../lib/util';
import { sound } from '../lib/sound';
import { store, type RecordOutcome } from '../lib/store';
import { words as W } from '../lib/words';
import * as C from '../lib/curriculum';
import type { GameConfig, Lesson } from '../lib/curriculum';
import { FREE_SETS, PAL } from './meta';
import { balloon } from './balloon';
import { meteor } from './meteor';
import { mole } from './mole';
import { lava } from './lava';
import type { BurstOpts, Engine, Scene, Target } from './types';

export const SCENES: Record<string, Scene> = {
  balloon: balloon as unknown as Scene,
  meteor: meteor as unknown as Scene,
  mole: mole as unknown as Scene,
  lava: lava as unknown as Scene,
};

const GAME_IDS = ['balloon', 'meteor', 'mole', 'lava', 'race'];
/* Lava Row needs keys off the home row. */
export const LAVA_SETS = ['toprow', 'reach', 'bottomrow'];

/* /play/<lesson-id | game>?mode=&set=&wpm= → what to play. */
export function resolveConfig(target: string | undefined, q: Record<string, string>): GameConfig {
  const L = C.byId(target);
  if (L && L.kind === 'game') return Object.assign(C.gameConfig(L), { lesson: L, key: L.id });
  const game = target && GAME_IDS.includes(target) ? target : 'balloon';
  const isLava = game === 'lava';
  const setId = isLava ? (LAVA_SETS.includes(q.set) ? q.set : 'toprow') : FREE_SETS[q.set] && !LAVA_SETS.includes(q.set) ? q.set : 'home';
  const set = FREE_SETS[setId];
  const allowed = new Set(set.chars.split('').filter((c) => /[a-z]/.test(c)));
  const words = W.pool(allowed);
  const mode = q.mode === 'words' && !set.lettersOnly && words.length >= 8 ? 'words' : 'letters';
  const cfg: GameConfig = { game, mode, chars: set.chars.split(''), words, goal: 0, key: `${game}:${mode}:${setId}`, setId, setLabel: set.label, text: null };
  if (game === 'race') {
    const rival = clamp(parseInt(q.wpm, 10) || 20, 5, 150);
    cfg.rival = rival;
    cfg.key = `race:${mode}:${setId}:${rival}`;
    cfg.text = () => {
      if (mode === 'words' && words.length >= 8) {
        const out: string[] = [];
        for (let i = 0; i < 26; i++) out.push(pick(words));
        return out.join(' ');
      }
      const out: string[] = [];
      for (let i = 0; i < 24; i++) { let g = ''; const n = randInt(3, 5); for (let j = 0; j < n; j++) g += pick(cfg.chars); out.push(g); }
      return out.join(' ');
    };
  }
  return cfg;
}

export type GameState = 'intro' | 'countdown' | 'play' | 'paused' | 'over';
export interface Hud { score: number; level: number; hits: number; acc: number; combo: number; hp: number }
export interface GameResult {
  reachedGoal: boolean; won: boolean; acc: number; accOk: boolean; stars: number; burns: number;
  rec: RecordOutcome | null; best: boolean; score: number; hits: number; lives: number; next: Lesson | null;
}
export interface EngineUI {
  hud(h: Hud): void;
  hurt(): void;
  banner(text: string): void;
  over(r: GameResult): void;
}

export const MAX_LIVES = 5;
const MAX_HP = MAX_LIVES * 2; // half hearts

export function createEngine(canvas: HTMLCanvasElement, cfg: GameConfig, scene: Scene, ui: EngineUI) {
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  let W = 0, H = 0, raf = 0, last = 0;
  let state: GameState = 'intro';

  const E: Engine = {
    cfg, ctx, MAX_LIVES,
    targets: [], particles: [], floaters: [],
    score: 0, hp: MAX_HP, level: 1, hits: 0, combo: 0, maxCombo: 0, keys: 0, misses: 0, escaped: 0, burns: 0,
    get lives() { return this.hp / 2; },
    lock: null, spawnT: 0, time: 0, shake: 0, startedAt: 0,
    get W() { return W; }, get H() { return H; },
    /* ---------- Particles + floating text (scenes call these) ---------- */
    burst(x, y, { n = 14, colors = [PAL.pear], speed = [80, 260], life = [0.4, 0.9], size = [3, 6], gravity = 320, round = false }: BurstOpts = {}) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = rand(speed[0], speed[1]);
        const l = rand(life[0], life[1]);
        E.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: l, max: l, color: pick(colors), size: rand(size[0], size[1]), rot: Math.random() * 6, vr: rand(-8, 8), gravity, round });
      }
    },
    float(x, y, text, color = PAL.white) { E.floaters.push({ x, y, text, color, life: 0.9, max: 0.9 }); },
  };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (scene.resize) scene.resize(E);
  }

  /* ---------- HUD ---------- */
  const accNow = () => (E.keys ? Math.round(100 * (E.keys - E.misses) / E.keys) : 100);
  const hud = () => ui.hud({ score: E.score, level: E.level, hits: E.hits, acc: accNow(), combo: E.combo, hp: E.hp });

  /* ---------- Spawning ---------- */
  function pickWord() {
    const lvl = E.level;
    const maxLen = Math.min(3 + lvl, 9);
    const minLen = lvl < 3 ? 2 : 3;
    let pool = cfg.words.filter((w) => w.length >= minLen && w.length <= maxLen);
    if (pool.length < 5) pool = cfg.words;
    return pick(pool);
  }
  function spawn() {
    const words = cfg.mode === 'words';
    for (let i = 0; i < 14; i++) {
      const text = words ? pickWord() : pick(cfg.chars);
      if (!text) continue;
      // words: first letters must differ so the lock is unambiguous; letters: at most two of the same on screen
      const same = E.targets.filter((t) => (words ? t.text[0] === text[0] : t.text === text)).length;
      if (words ? same > 0 : same > 1) continue;
      const made = scene.make(E, text);
      if (!made) return; // scene has no room (e.g. every mole hole is busy)
      // keep the very same object: scenes may hold references to it (a mole's hole)
      const t = Object.assign(made, { text, typed: 0 }) as Target;
      E.targets.push(t);
      return;
    }
  }

  /* ---------- Input ---------- */
  /* Lose health. amount is in half hearts. */
  function hurt(amount: number) {
    E.hp = Math.max(0, E.hp - amount);
    E.combo = 0;
    ui.hurt();
    hud();
    if (E.hp <= 0) { gameOver(false); return true; }
    return false;
  }
  function miss(ch: string) {
    E.misses++;
    sound.error();
    E.shake = Math.max(E.shake, 5);
    E.float(E.W / 2 + rand(-140, 140), E.H - rand(80, 150), `${ch} ✗ −½ ♥`, PAL.coral);
    hurt(1);
  }
  function destroy(t: Target) {
    t.dead = true;
    E.targets = E.targets.filter((x) => x !== t);
    if (E.lock === t) E.lock = null;
    E.hits++;
    E.combo++;
    E.maxCombo = Math.max(E.maxCombo, E.combo);
    const mult = 1 + Math.floor(E.combo / 10);
    const pts = (cfg.mode === 'words' ? t.text.length * 10 : 10) * mult;
    E.score += pts;
    scene.hit(E, t);
    E.float(t.x, t.y, `+${pts}`);
    const perLevel = cfg.mode === 'words' ? 6 : 12;
    if (E.hits % perLevel === 0) {
      E.level++;
      sound.levelUp();
      sound.music.faster(E.level);
      ui.banner(`Level ${E.level}`);
    }
    if (E.combo > 0 && E.combo % 10 === 0) ui.banner(`Combo ×${E.combo}!`);
    hud();
    if (cfg.goal && E.hits >= cfg.goal) gameOver(true);
  }
  function typeChar(ch: string) {
    E.keys++;
    if (scene.burns?.(E, ch)) {
      // Lava Row: a forbidden key costs a whole heart, wherever you were in a word
      E.misses++;
      E.burns++;
      scene.burn?.(E, ch);
      hurt(2);
      return;
    }
    if (cfg.mode === 'letters') {
      const cands = E.targets.filter((t) => t.text === ch);
      if (!cands.length) return miss(ch);
      cands.sort((a, b) => scene.urgency(E, b) - scene.urgency(E, a));
      if (scene.shoot) scene.shoot(E, cands[0], true);
      return destroy(cands[0]);
    }
    let t = E.lock;
    if (!t || t.dead) {
      const cands = E.targets.filter((x) => x.text[0] === ch);
      if (!cands.length) return miss(ch);
      cands.sort((a, b) => scene.urgency(E, b) - scene.urgency(E, a));
      t = E.lock = cands[0];
    } else if (t.text[t.typed] !== ch) {
      return miss(ch);
    }
    t.typed++;
    const done = t.typed >= t.text.length;
    if (scene.shoot) scene.shoot(E, t, done);
    if (done) destroy(t);
    else { sound.tick(); hud(); }
  }

  /* ---------- Loop ---------- */
  function update(dt: number) {
    E.time += dt;
    E.spawnT -= dt;
    if (E.spawnT <= 0) {
      if (E.targets.length < scene.maxTargets(E)) spawn();
      E.spawnT = scene.spawnEvery(E);
    }
    for (const t of E.targets.slice()) {
      scene.move(E, t, dt);
      if (scene.escaped(E, t)) {
        E.targets = E.targets.filter((x) => x !== t);
        if (E.lock === t) E.lock = null;
        E.escaped++;
        scene.escape(E, t);
        if (hurt(2)) return;
      }
    }
  }
  function stepFx(dt: number) {
    E.particles = E.particles.filter((p) => {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      return p.life > 0;
    });
    E.floaters = E.floaters.filter((f) => { f.life -= dt; f.y -= 40 * dt; return f.life > 0; });
    E.shake = Math.max(0, E.shake - dt * 30);
  }
  function draw(dt: number) {
    ctx.save();
    if (E.shake > 0 && !reducedMotion()) ctx.translate(rand(-E.shake, E.shake), rand(-E.shake, E.shake));
    scene.background(E, dt);
    for (const t of E.targets) scene.draw(E, t, t === E.lock);
    if (scene.foreground) scene.foreground(E, dt);
    for (const p of E.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      if (p.round) { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }
      else { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6); ctx.restore(); }
    }
    ctx.globalAlpha = 1;
    ctx.font = '800 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of E.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      ctx.lineWidth = 4;
      ctx.strokeStyle = PAL.ink;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    if (state === 'play') update(dt);
    if (state !== 'paused') stepFx(dt);
    draw(state === 'paused' ? 0 : dt);
  }

  /* ---------- Flow ---------- */
  function gameOver(reachedGoal: boolean) {
    if (state === 'over') return;
    state = 'over';
    sound.music.stop();
    const acc = accNow();
    const best = store.recordGame(cfg.key, E.score);
    const seconds = (performance.now() - E.startedAt) / 1000;
    const L = cfg.lesson;
    const accOk = !L || acc >= (cfg.req as C.Req).acc;
    const won = reachedGoal && accOk;
    let stars = 0;
    let rec: RecordOutcome | null = null;
    if (L) {
      if (won) stars = Math.min(5, 1 + Number(acc >= 95) + Number(acc >= 98) + Number(E.hp === MAX_HP) + Number(E.escaped === 0 && E.burns === 0));
      rec = store.recordLesson(L.id, { stars, wpm: null, acc, ms: seconds * 1000, met: won, reps: L.req.reps });
    } else {
      store.addSeconds(seconds);
      if (E.hits > 0) rec = { xp: store.addXP(Math.min(10, 2 + Math.floor(E.hits / 10))) };
    }
    store.logGame({ game: cfg.game, mode: cfg.mode, set: cfg.setId || null, lesson: L ? L.id : null, score: E.score, hits: E.hits, acc, result: L ? (won ? 'passed' : 'failed') : 'over' });
    if (won || (!L && E.score > 0)) sound.success(); else sound.fail();
    ui.over({ reachedGoal, won, acc, accOk, stars, burns: E.burns, rec, best, score: E.score, hits: E.hits, lives: E.lives, next: L ? C.next(L) : null });
  }

  window.addEventListener('resize', resize);
  resize();
  scene.init(E);
  hud();
  raf = requestAnimationFrame(frame);

  return {
    E,
    get state() { return state; },
    countdown() { state = 'countdown'; },
    play() {
      if (state !== 'countdown') return false;
      state = 'play';
      E.spawnT = 0.2;
      E.startedAt = performance.now();
      sound.music.start(scene.music);
      return true;
    },
    pause() {
      if (state !== 'play') return false;
      state = 'paused';
      sound.music.stop();
      return true;
    },
    resume() {
      if (state !== 'paused') return false;
      state = 'play';
      last = 0;
      sound.music.start(scene.music);
      sound.music.faster(E.level);
      return true;
    },
    reset() {
      Object.assign(E, { targets: [], particles: [], floaters: [], score: 0, hp: MAX_HP, level: 1, hits: 0, combo: 0, maxCombo: 0, keys: 0, misses: 0, escaped: 0, burns: 0, lock: null, time: 0, shake: 0, spawnT: 0 });
      hud();
      if (scene.reset) scene.reset(E);
    },
    typeChar,
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      sound.music.stop();
      // Quitting mid-game still counts: keep the score (free play) and log the run.
      if ((state === 'play' || state === 'paused') && E.hits > 0) {
        if (!cfg.lesson) store.recordGame(cfg.key, E.score);
        store.addSeconds((performance.now() - E.startedAt) / 1000);
        store.logGame({ game: cfg.game, mode: cfg.mode, set: cfg.setId || null, lesson: cfg.lesson ? cfg.lesson.id : null, score: E.score, hits: E.hits, acc: accNow(), result: 'quit' });
      }
      state = 'over';
    },
  };
}

export type GameEngine = ReturnType<typeof createEngine>;
