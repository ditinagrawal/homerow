/* Balloon Pop — letters or words float up on balloons; type them before they drift away. */
import { pick, rand } from '../lib/util';
import { sound } from '../lib/sound';
import { PAL as P } from './meta';
import { travelTime, type Engine, type Scene, type Target } from './types';

const COLORS = [P.coral, P.cyan, P.pear, P.mint, P.lavender, P.orange];
const MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';

interface Balloon extends Target { bx: number; vy: number; rx: number; ry: number; phase: number; color: string; wobble: number }

let clouds: { x: number; y: number; s: number; v: number }[] = [];
let hills: number[] | null = null;

function makeClouds(E: Engine) {
  clouds = [];
  for (let i = 0; i < 6; i++) clouds.push({ x: Math.random() * E.W, y: 40 + Math.random() * E.H * 0.5, s: rand(0.6, 1.3), v: rand(6, 16) });
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.arc(x, y, 26 * s, 0, Math.PI * 2);
  ctx.arc(x + 28 * s, y - 12 * s, 32 * s, 0, Math.PI * 2);
  ctx.arc(x + 62 * s, y, 24 * s, 0, Math.PI * 2);
  ctx.rect(x, y - 2 * s, 62 * s, 26 * s);
  ctx.fill();
}

export const balloon: Scene<Balloon> = {
  title: 'Balloon Pop',
  music: 'bright',
  howText: (what) => `Type the ${what} on a balloon to pop it. Lowest balloons pop first.`,
  loseText: () => 'Each balloon that floats away costs a whole heart. Lose all 5 and the game ends.',
  goalText: (n) => `Pop ${n} balloons`,

  init(E) { makeClouds(E); hills = null; },
  reset(E) { makeClouds(E); },
  resize(E) { hills = null; if (!clouds.length) makeClouds(E); },

  maxTargets: (E) => (E.cfg.mode === 'words' ? Math.min(2 + Math.floor(E.level / 2), 6) : Math.min(3 + E.level, 10)),
  spawnEvery: (E) => (E.cfg.mode === 'words' ? Math.max(1.0, 2.6 - E.level * 0.16) : Math.max(0.42, 1.45 - E.level * 0.1)),

  make(E, text) {
    const ctx = E.ctx;
    const words = E.cfg.mode === 'words';
    ctx.font = `700 ${words ? 22 : 30}px ${MONO}`;
    const tw = ctx.measureText(text).width;
    const rx = words ? Math.max(34, tw / 2 + 18) : 32;
    const ry = words ? Math.max(40, rx * 0.75) : 38;
    const bx = rand(rx + 16, Math.max(rx + 17, E.W - rx - 16));
    const y0 = E.H + ry + 50;
    const dist = y0 + ry + 60;
    const speed = (dist / travelTime(E, text)) * rand(0.9, 1.1);
    return { x: bx, bx, y: y0, vy: -speed, rx, ry, phase: Math.random() * 6.28, color: pick(COLORS), wobble: 0 };
  },
  move(E, t, dt) {
    t.y += t.vy * dt;
    t.x = t.bx + Math.sin(E.time * 1.3 + t.phase) * 12;
    t.wobble = Math.max(0, t.wobble - dt * 4);
  },
  escaped: (_E, t) => t.y < -t.ry - 60,
  urgency: (_E, t) => -t.y,

  shoot(_E, t, done) { if (!done) t.wobble = 1; },
  hit(E, t) {
    E.burst(t.x, t.y, { n: 16, colors: [t.color, P.white], speed: [120, 320], gravity: 420, size: [4, 8] });
    E.burst(t.x, t.y, { n: 8, colors: COLORS, speed: [60, 180], gravity: 200, size: [2, 4], round: true });
    sound.pop(1 + Math.min(E.combo, 14) * 0.04);
  },
  escape(E) { sound.whoosh(); E.shake = 5; },

  background(E, dt) {
    const ctx = E.ctx, W = E.W, H = E.H;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#9fd8f7');
    g.addColorStop(0.65, '#d9f0fb');
    g.addColorStop(1, '#fdf7e3');
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    // sun
    ctx.fillStyle = 'rgba(242, 212, 61, 0.35)';
    ctx.beginPath(); ctx.arc(W - 110, 110, 70, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.pear;
    ctx.beginPath(); ctx.arc(W - 110, 110, 46, 0, Math.PI * 2); ctx.fill();
    // clouds
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const c of clouds) {
      c.x += c.v * dt;
      if (c.x > W + 40) { c.x = -120; c.y = 40 + Math.random() * H * 0.5; }
      drawCloud(ctx, c.x, c.y, c.s);
    }
    // hills
    if (!hills) {
      hills = [];
      for (let x = -40; x <= W + 80; x += 80) hills.push(H - 70 - Math.sin(x / 140) * 26 - Math.random() * 10);
    }
    ctx.fillStyle = '#a8e0bb';
    ctx.beginPath(); ctx.moveTo(-40, H);
    hills.forEach((y, i) => ctx.lineTo(-40 + i * 80, y));
    ctx.lineTo(W + 80, H); ctx.fill();
    ctx.fillStyle = '#7fcf9c';
    ctx.beginPath(); ctx.moveTo(-40, H);
    for (let x = -40; x <= W + 80; x += 60) ctx.lineTo(x, H - 30 - Math.cos(x / 110) * 14);
    ctx.lineTo(W + 80, H); ctx.fill();
  },

  draw(E, t, locked) {
    const ctx = E.ctx;
    const sway = Math.sin(E.time * 1.3 + t.phase) * 0.06 + Math.sin(E.time * 30) * 0.05 * t.wobble;
    // string
    ctx.strokeStyle = 'rgba(27,31,39,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y + t.ry + 6);
    ctx.quadraticCurveTo(t.x + Math.sin(E.time * 2 + t.phase) * 10, t.y + t.ry + 30, t.x - 4, t.y + t.ry + 56);
    ctx.stroke();

    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(sway);
    // knot
    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.moveTo(-6, t.ry + 8); ctx.lineTo(6, t.ry + 8); ctx.lineTo(0, t.ry - 2); ctx.fill();
    // body
    if (locked) {
      ctx.fillStyle = P.ink;
      ctx.beginPath(); ctx.ellipse(0, 0, t.rx + 5, t.ry + 5, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = t.color;
    ctx.beginPath(); ctx.ellipse(0, 0, t.rx, t.ry, 0, 0, Math.PI * 2); ctx.fill();
    // shine
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(-t.rx * 0.42, -t.ry * 0.42, t.rx * 0.18, t.ry * 0.24, -0.6, 0, Math.PI * 2); ctx.fill();

    // label
    const words = E.cfg.mode === 'words';
    ctx.font = `700 ${words ? 22 : 30}px ${MONO}`;
    ctx.textBaseline = 'middle';
    const full = ctx.measureText(t.text).width;
    const done = t.text.slice(0, t.typed);
    const rest = t.text.slice(t.typed);
    const dw = ctx.measureText(done).width;
    const x0 = -full / 2;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(27,31,39,0.35)';
    ctx.fillText(done, x0, 2);
    ctx.fillStyle = P.ink;
    ctx.fillText(rest, x0 + dw, 2);
    ctx.restore();
  },
};
