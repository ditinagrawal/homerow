/* Meteor Shield — type the letters or words on falling meteors to blast them before they hit the city. */
import { clamp, rand, randInt } from '../lib/util';
import { sound } from '../lib/sound';
import { PAL as P } from './meta';
import { travelTime, type Engine, type Scene, type Target } from './types';

const MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';

interface Meteor extends Target { vx: number; vy: number; r: number; shape: number[]; rot: number; vr: number; trail: { x: number; y: number }[] }

let stars: { x: number; y: number; z: number }[] = [];
let city: { x: number; w: number; h: number; lit: [number, number][] }[] = [];
let beams: { x1: number; y1: number; x2: number; y2: number; life: number; max: number; big: boolean }[] = [];
let aim = -Math.PI / 2;

function build(E: Engine) {
  stars = [];
  for (let i = 0; i < 140; i++) stars.push({ x: Math.random() * E.W, y: Math.random() * E.H, z: rand(0.2, 1) });
  city = [];
  let x = 0;
  while (x < E.W) {
    const w = randInt(34, 70);
    const h = randInt(30, 90);
    const lit: [number, number][] = [];
    for (let wy = 10; wy < h - 8; wy += 14) for (let wx = 8; wx < w - 8; wx += 12) if (Math.random() < 0.45) lit.push([wx, wy]);
    city.push({ x, w, h, lit });
    x += w + randInt(2, 8);
  }
  beams = [];
}

const groundY = (E: Engine) => E.H - 46;
const cannon = (E: Engine) => ({ x: E.W / 2, y: groundY(E) - 8 });

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
}

export const meteor: Scene<Meteor> = {
  title: 'Meteor Shield',
  music: 'dark',
  howText: (what) => `Type the ${what} on a meteor to fire your laser at it. Closest meteors are hit first.`,
  loseText: () => 'Each meteor that lands costs a whole heart. Lose all 5 and the city goes dark.',
  goalText: (n) => `Destroy ${n} meteors`,

  init(E) { build(E); },
  reset(E) { build(E); },
  resize(E) { build(E); },

  maxTargets: (E) => (E.cfg.mode === 'words' ? Math.min(2 + Math.floor(E.level / 2), 6) : Math.min(3 + E.level, 9)),
  spawnEvery: (E) => (E.cfg.mode === 'words' ? Math.max(1.1, 2.8 - E.level * 0.17) : Math.max(0.45, 1.5 - E.level * 0.1)),

  make(E, text) {
    const words = E.cfg.mode === 'words';
    const r = rand(20, 28) + (words ? 4 : 0);
    const x = rand(60, Math.max(61, E.W - 60));
    const tx = clamp(x + rand(-160, 160), 40, E.W - 40);
    const fall = groundY(E) + 40;
    const time = travelTime(E, text) * rand(0.9, 1.1);
    const speed = fall / time;
    const shape: number[] = [];
    for (let i = 0; i < 10; i++) shape.push(rand(0.78, 1.08));
    return { x, y: -r - 10, vx: (tx - x) / time, vy: speed, r, shape, rot: Math.random() * 6, vr: rand(-1.2, 1.2), trail: [] };
  },
  move(_E, t, dt) {
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    t.rot += t.vr * dt;
    t.trail.push({ x: t.x, y: t.y });
    if (t.trail.length > 14) t.trail.shift();
  },
  escaped: (E, t) => t.y + t.r * 0.6 >= groundY(E),
  urgency: (_E, t) => t.y,

  shoot(E, t, done) {
    const c = cannon(E);
    aim = Math.atan2(t.y - c.y, t.x - c.x);
    beams.push({ x1: c.x + Math.cos(aim) * 30, y1: c.y + Math.sin(aim) * 30, x2: t.x, y2: t.y, life: done ? 0.16 : 0.09, max: done ? 0.16 : 0.09, big: done });
    if (done) sound.laser(); else sound.zap();
    if (!done) E.burst(t.x, t.y, { n: 4, colors: ['#8a7a6b', P.pear], speed: [40, 120], gravity: 0, size: [2, 4], life: [0.2, 0.4] });
  },
  hit(E, t) {
    E.burst(t.x, t.y, { n: 22, colors: [P.orange, P.pear, P.coral, '#ffffff'], speed: [80, 340], gravity: 60, size: [3, 6], round: true, life: [0.35, 0.8] });
    E.burst(t.x, t.y, { n: 10, colors: ['#8a7a6b', '#5e5249'], speed: [60, 200], gravity: 260, size: [4, 8] });
    setTimeout(() => sound.boom(), 40);
  },
  escape(E, t) {
    E.burst(t.x, groundY(E), { n: 26, colors: [P.coral, P.orange, P.pear], speed: [100, 320], gravity: 500, size: [3, 7], round: true });
    E.shake = 12;
    sound.hurt();
    // knock out some city lights where it landed
    city.forEach((b) => { if (Math.abs(b.x + b.w / 2 - t.x) < 90) b.lit = b.lit.filter(() => Math.random() < 0.4); });
  },

  background(E, dt) {
    const ctx = E.ctx, W = E.W, H = E.H;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b0f24');
    g.addColorStop(1, '#232a5c');
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    for (const s of stars) {
      s.y += s.z * 14 * dt;
      if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
      ctx.globalAlpha = 0.35 + s.z * 0.6;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(s.x, s.y, s.z * 2, s.z * 2);
    }
    ctx.globalAlpha = 1;
    // planet glow on the horizon
    ctx.fillStyle = 'rgba(177, 140, 240, 0.18)';
    ctx.beginPath(); ctx.ellipse(W * 0.2, 120, 60, 60, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b18cf0';
    ctx.beginPath(); ctx.arc(W * 0.2, 120, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(11,15,36,0.35)';
    ctx.beginPath(); ctx.arc(W * 0.2 + 10, 112, 30, 0, Math.PI * 2); ctx.fill();
    // city sits behind the meteors so labels stay readable
    const gy = groundY(E);
    for (const b of city) {
      ctx.fillStyle = '#2e3672';
      ctx.fillRect(b.x, gy - b.h, b.w, b.h);
      ctx.fillStyle = P.pear;
      for (const [wx, wy] of b.lit) ctx.fillRect(b.x + wx, gy - b.h + wy, 5, 6);
    }
  },

  draw(E, t, locked) {
    const ctx = E.ctx;
    // trail
    t.trail.forEach((p, i) => {
      const a = i / t.trail.length;
      ctx.globalAlpha = a * 0.5;
      ctx.fillStyle = i % 2 ? P.orange : P.pear;
      ctx.beginPath(); ctx.arc(p.x, p.y - 4, t.r * a * 0.8, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    // rock
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.rot);
    ctx.fillStyle = '#8a7a6b';
    ctx.beginPath();
    t.shape.forEach((k, i) => {
      const a = (i / t.shape.length) * Math.PI * 2;
      const px = Math.cos(a) * t.r * k, py = Math.sin(a) * t.r * k;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5e5249';
    ctx.beginPath(); ctx.arc(t.r * 0.3, -t.r * 0.2, t.r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-t.r * 0.35, t.r * 0.3, t.r * 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // label pill below the rock, always upright and readable
    const words = E.cfg.mode === 'words';
    ctx.font = `700 ${words ? 20 : 26}px ${MONO}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const full = ctx.measureText(t.text).width;
    const done = t.text.slice(0, t.typed);
    const dw = ctx.measureText(done).width;
    const pw = full + 20, ph = words ? 32 : 38;
    const px = t.x - pw / 2, py = t.y + t.r + 6;
    ctx.fillStyle = locked ? P.coral : 'rgba(11, 14, 34, 0.85)';
    ctx.beginPath();
    roundRect(ctx, px, py, pw, ph, ph / 2);
    ctx.fill();
    ctx.fillStyle = locked ? 'rgba(255,255,255,0.55)' : P.pear;
    ctx.fillText(done, px + 10, py + ph / 2 + 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(t.text.slice(t.typed), px + 10 + dw, py + ph / 2 + 1);
  },

  foreground(E, dt) {
    const ctx = E.ctx, W = E.W, H = E.H;
    const gy = groundY(E);
    // shield dome tint by lives
    const strength = E.lives / E.MAX_LIVES;
    if (strength > 0) {
      ctx.strokeStyle = `rgba(111, 240, 255, ${0.12 + strength * 0.25})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(W / 2, gy, W * 0.62, 150, 0, Math.PI, Math.PI * 2); ctx.stroke();
    }
    // ground
    ctx.fillStyle = '#151a3d';
    ctx.fillRect(-20, gy, W + 40, H - gy + 20);
    // beams
    beams = beams.filter((b) => { b.life -= dt; return b.life > 0; });
    for (const b of beams) {
      const a = b.life / b.max;
      ctx.strokeStyle = `rgba(111, 240, 255, ${a})`;
      ctx.lineWidth = b.big ? 6 : 3;
      ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
      ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
      ctx.lineWidth = b.big ? 2 : 1;
      ctx.stroke();
    }
    // cannon
    const c = cannon(E);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(aim + Math.PI / 2);
    ctx.fillStyle = P.cyan;
    ctx.fillRect(-7, -34, 14, 34);
    ctx.fillStyle = '#6ff0ff';
    ctx.fillRect(-4, -38, 8, 6);
    ctx.restore();
    ctx.fillStyle = '#3a4390';
    ctx.beginPath(); ctx.arc(c.x, c.y + 4, 22, Math.PI, 0); ctx.fill();
    ctx.fillStyle = P.cyan;
    ctx.beginPath(); ctx.arc(c.x, c.y + 4, 9, 0, Math.PI * 2); ctx.fill();
  },
};
