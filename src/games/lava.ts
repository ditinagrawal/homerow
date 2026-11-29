/* Lava Row — the home row is lava. Rocks carrying top- (or bottom-) row letters fall toward the lava, each one
   above its own key's column. Type the letter to freeze and shatter the rock. Press any home-row key, even by
   accident while reaching, and that key erupts: a whole heart gone. It trains reaching without pushing off home. */
import { clamp, rand } from '../lib/util';
import { sound } from '../lib/sound';
import { HOME_ROW } from '../lib/curriculum';
import { PAL as P } from './meta';
import { travelTime, type Engine, type Scene, type Target } from './types';

const MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';

interface Rock extends Target { vy: number; w: number; h: number; tilt: number; cracks: number[] }

// Rows of a US keyboard as (offset in key widths, keys), to drop each rock above its own key.
const ROWS: [number, string][] = [[1, '1234567890-'], [1.5, 'qwertyuiop'], [1.75, "asdfghjkl;'"], [2.25, 'zxcvbnm,./']];
const KB_UNITS = 15;

let embers: { x: number; y: number; v: number; s: number; a: number }[] = [];
let flash: number[] = new Array(HOME_ROW.length).fill(0); // eruption glow per home key, 1 → 0
let peaks: number[] = [];

const lavaY = (E: Engine) => Math.round(E.H * 0.8);
const margin = (E: Engine) => Math.max(24, E.W * 0.05);
function colX(E: Engine, ch: string) {
  const c = ch.toLowerCase();
  for (const [off, keys] of ROWS) {
    const i = keys.indexOf(c);
    if (i >= 0) return margin(E) + ((off + i + 0.5) / KB_UNITS) * (E.W - 2 * margin(E));
  }
  return rand(margin(E) + 40, E.W - margin(E) - 40);
}
const capSize = (E: Engine) => clamp((E.W - 2 * margin(E)) / KB_UNITS - 8, 26, 58);

function build(E: Engine) {
  embers = [];
  for (let i = 0; i < 60; i++) embers.push({ x: Math.random() * E.W, y: Math.random() * E.H, v: rand(12, 40), s: rand(1, 2.6), a: rand(0.3, 0.9) });
  peaks = [];
  for (let i = 0; i <= 8; i++) peaks.push(rand(0.35, 0.62));
  flash = new Array(HOME_ROW.length).fill(0);
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
}

export const lava: Scene<Rock> = {
  title: 'Lava Row',
  music: 'dark',
  howText: (what) => `Type the ${what} on a rock to freeze it before it drops into the lava. Each rock falls above its own key.`,
  loseText: () => 'Each rock that sinks costs a whole heart. Lose all 5 and you are toast.',
  goalText: (n) => `Freeze ${n} rocks`,
  rules: [
    'The home row is lava. Pressing any home-row key, even by accident while you reach, burns a whole heart.',
    'Hover, lift, reach, tap, come back. Never rest your weight on A S D F J K L ;.',
  ],

  init(E) { build(E); },
  reset(E) { build(E); },
  resize(E) { build(E); },

  maxTargets: (E) => (E.cfg.mode === 'words' ? Math.min(2 + Math.floor(E.level / 2), 5) : Math.min(2 + E.level, 8)),
  spawnEvery: (E) => (E.cfg.mode === 'words' ? Math.max(1.2, 2.9 - E.level * 0.17) : Math.max(0.5, 1.55 - E.level * 0.1)),

  make(E, text) {
    const words = E.cfg.mode === 'words';
    E.ctx.font = `700 ${words ? 20 : 26}px ${MONO}`;
    const w = Math.max(46, E.ctx.measureText(text).width + 26);
    const h = words ? 40 : 46;
    const x = words ? rand(margin(E) + w / 2, E.W - margin(E) - w / 2) : colX(E, text) + rand(-8, 8);
    // keep words from stacking on top of each other
    if (words && E.targets.some((t) => Math.abs(t.x - x) < (t as Rock).w / 2 + w / 2 && t.y < 90)) return null;
    const fall = lavaY(E) + h;
    const time = travelTime(E, text) * rand(0.92, 1.08);
    const cracks: number[] = [];
    for (let i = 0; i < 3; i++) cracks.push(rand(0.15, 0.85));
    return { x, y: -h, vy: fall / time, w, h, tilt: rand(-0.06, 0.06), cracks };
  },
  move(_E, t, dt) { t.y += t.vy * dt; },
  escaped: (E, t) => t.y + t.h / 2 >= lavaY(E),
  urgency: (_E, t) => t.y,

  shoot(E, t, done) {
    if (done) return;
    sound.zap();
    E.burst(t.x, t.y, { n: 5, colors: ['#bdf3ff', P.white], speed: [40, 120], gravity: 0, size: [2, 4], life: [0.2, 0.4] });
  },
  hit(E, t) {
    sound.pop(1.3);
    E.burst(t.x, t.y, { n: 22, colors: ['#bdf3ff', '#6ff0ff', P.white, P.cyan], speed: [90, 320], gravity: 420, size: [3, 7], life: [0.4, 0.9] });
  },
  escape(E, t) {
    sound.hurt();
    E.shake = 10;
    E.burst(t.x, lavaY(E), { n: 26, colors: [P.orange, P.pear, P.coral], speed: [100, 300], gravity: 520, size: [3, 7], round: true });
  },

  burns: (_E, ch) => HOME_ROW.includes(ch.toLowerCase()),
  burn(E, ch) {
    const i = HOME_ROW.indexOf(ch.toLowerCase());
    if (i >= 0) flash[i] = 1;
    const x = colX(E, ch);
    E.shake = 14;
    sound.boom();
    E.burst(x, lavaY(E) + 6, { n: 34, colors: [P.orange, P.pear, P.coral, '#fff4c2'], speed: [160, 420], gravity: 620, size: [3, 8], round: true, life: [0.5, 1.1] });
    E.float(x, lavaY(E) - 50, `${ch === ';' ? ';' : ch.toUpperCase()} burned! −1 ♥`, P.coral);
  },

  background(E, dt) {
    const ctx = E.ctx, W = E.W, H = E.H, ly = lavaY(E);
    const g = ctx.createLinearGradient(0, 0, 0, ly);
    g.addColorStop(0, '#160b12');
    g.addColorStop(0.7, '#3a1418');
    g.addColorStop(1, '#6b1f14');
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    // volcano ridge
    ctx.fillStyle = '#231016';
    ctx.beginPath();
    ctx.moveTo(-20, ly);
    peaks.forEach((p, i) => ctx.lineTo((i / (peaks.length - 1)) * (W + 40) - 20, ly - p * ly * 0.5));
    ctx.lineTo(W + 20, ly);
    ctx.closePath();
    ctx.fill();
    // embers drift up
    for (const e of embers) {
      e.y -= e.v * dt;
      e.x += Math.sin((e.y + e.v * 10) / 40) * 0.3;
      if (e.y < -10) { e.y = ly + rand(0, 30); e.x = Math.random() * W; }
      ctx.globalAlpha = e.a * (0.4 + 0.6 * (e.y / ly));
      ctx.fillStyle = e.s > 2 ? P.pear : P.orange;
      ctx.fillRect(e.x, e.y, e.s, e.s);
    }
    ctx.globalAlpha = 1;
    // faint guides: each column a rock can fall in
    ctx.strokeStyle = 'rgba(255, 159, 69, 0.06)';
    ctx.lineWidth = 1;
    const cols = new Set(E.cfg.chars.map((c) => Math.round(colX(E, c))));
    cols.forEach((x) => { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ly); ctx.stroke(); });
  },

  draw(E, t, locked) {
    const ctx = E.ctx;
    const words = E.cfg.mode === 'words';
    const heat = clamp(t.y / lavaY(E), 0, 1); // rocks glow hotter as they near the lava
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.tilt);
    ctx.shadowColor = `rgba(255, 120, 40, ${0.25 + heat * 0.5})`;
    ctx.shadowBlur = 10 + heat * 18;
    ctx.fillStyle = '#3a2a2c';
    ctx.beginPath();
    rr(ctx, -t.w / 2, -t.h / 2, t.w, t.h, 12);
    ctx.fill();
    ctx.shadowBlur = 0;
    // glowing cracks
    ctx.strokeStyle = `rgba(255, ${Math.round(160 - heat * 80)}, 60, ${0.35 + heat * 0.5})`;
    ctx.lineWidth = 2;
    t.cracks.forEach((c, i) => {
      const x = -t.w / 2 + c * t.w;
      ctx.beginPath();
      ctx.moveTo(x, i % 2 ? -t.h / 2 : t.h / 2);
      ctx.lineTo(x + (i % 2 ? 6 : -6), 0);
      ctx.stroke();
    });
    if (locked) {
      ctx.strokeStyle = '#6ff0ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      rr(ctx, -t.w / 2, -t.h / 2, t.w, t.h, 12);
      ctx.stroke();
    }
    ctx.font = `700 ${words ? 20 : 26}px ${MONO}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const full = ctx.measureText(t.text).width;
    const done = t.text.slice(0, t.typed);
    const dw = ctx.measureText(done).width;
    ctx.fillStyle = '#6ff0ff';
    ctx.fillText(done, -full / 2, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(t.text.slice(t.typed), -full / 2 + dw, 1);
    ctx.restore();
  },

  foreground(E, dt) {
    const ctx = E.ctx, W = E.W, H = E.H, ly = lavaY(E);
    const time = E.time;
    // lava surface
    const g = ctx.createLinearGradient(0, ly - 10, 0, H);
    g.addColorStop(0, '#ffb627');
    g.addColorStop(0.18, '#f2601c');
    g.addColorStop(1, '#7a160c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-20, H + 20);
    for (let x = -20; x <= W + 20; x += 16) ctx.lineTo(x, ly + Math.sin(x / 46 + time * 2.2) * 4 + Math.sin(x / 19 - time * 3.1) * 2);
    ctx.lineTo(W + 20, H + 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 230, 140, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 16) {
      const y = ly + Math.sin(x / 46 + time * 2.2) * 4 + Math.sin(x / 19 - time * 3.1) * 2;
      if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // the home row, sunk in the lava
    const s = capSize(E);
    ctx.font = `800 ${Math.round(s * 0.42)}px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < HOME_ROW.length; i++) {
      const ch = HOME_ROW[i];
      const x = colX(E, ch);
      const bob = Math.sin(time * 1.6 + i) * 2;
      const y = ly + s * 0.35 + bob;
      flash[i] = Math.max(0, flash[i] - dt * 1.4);
      const f = flash[i];
      ctx.fillStyle = f > 0 ? `rgb(255, ${Math.round(200 + 55 * f)}, ${Math.round(120 + 120 * f)})` : '#2a1210';
      ctx.strokeStyle = f > 0 ? '#ffffff' : 'rgba(255, 170, 60, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      rr(ctx, x - s / 2, y - s / 2, s, s, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = f > 0 ? '#7a160c' : '#ffb35a';
      ctx.fillText(ch === ';' ? ';' : ch.toUpperCase(), x, y + 1);
    }
    ctx.fillStyle = 'rgba(255, 220, 160, 0.75)';
    ctx.font = `700 12px ${MONO}`;
    ctx.fillText('the floor is lava · do not touch the home row', W / 2, Math.min(H - 12, ly + s + 18));
    // heat creeps in as hearts run out
    const danger = 1 - E.lives / E.MAX_LIVES;
    if (danger > 0.3) {
      const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
      v.addColorStop(0, 'rgba(255, 60, 20, 0)');
      v.addColorStop(1, `rgba(255, 60, 20, ${(danger - 0.3) * 0.5})`);
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, W, H);
    }
  },
};
