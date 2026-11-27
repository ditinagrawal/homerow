/* Mole Patrol — moles pop out of holes holding a letter or word. Type it before they duck back down. */
import { clamp, pick, rand } from '../lib/util';
import { sound } from '../lib/sound';
import { PAL as P } from './meta';
import type { Engine, Scene, Target } from './types';

const MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';
const FUR = ['#9a6b4f', '#8a5d44', '#a87957'];

interface Hole { x: number; y: number; busy: Mole | null }
interface Mole extends Target { hole: Hole; age: number; stay: number; fur: string; bonk: number }

let holes: Hole[] = [];
let flowers: { x: number; y: number; c: string }[] = [];

function layout(E: Engine) {
  const cols = E.W > 1000 ? 4 : 3;
  const rows = 3;
  const top = Math.max(150, E.H * 0.28);
  const bottom = E.H - 70;
  const gapY = (bottom - top) / (rows - 1 || 1);
  holes = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const off = r % 2 ? 0.5 : 0;
      const x = E.W * ((c + 0.5 + (cols === 4 ? off * 0.5 - 0.125 : off * 0.4 - 0.2)) / cols);
      holes.push({ x: clamp(x, 70, E.W - 70), y: top + r * gapY, busy: null });
    }
  }
  flowers = [];
  for (let i = 0; i < 26; i++) flowers.push({ x: Math.random() * E.W, y: E.H * 0.22 + Math.random() * E.H * 0.78, c: pick([P.pear, P.white, P.coral, P.lavender]) });
}

// How long a mole stays up. Shorter every level; longer words get a little more time.
function stayTime(E: Engine, text: string) {
  return E.cfg.mode === 'words'
    ? Math.max(3.2, 6.8 - (E.level - 1) * 0.45) + text.length * 0.35
    : Math.max(1.5, 3.4 - (E.level - 1) * 0.22);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number | number[]) {
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
}

export const mole: Scene<Mole> = {
  title: 'Mole Patrol',
  music: 'bright',
  howText: (what) => `A mole pops up holding a ${what}. Type it to bonk the mole before it ducks back down.`,
  loseText: () => 'Each mole that escapes costs a whole heart. Lose all 5 and the garden is lost.',
  goalText: (n) => `Bonk ${n} moles`,

  init(E) { layout(E); },
  reset(E) { layout(E); },
  resize(E) { layout(E); },

  maxTargets: (E) => Math.min(holes.length - 1, E.cfg.mode === 'words' ? 2 + Math.floor(E.level / 2) : 2 + E.level),
  spawnEvery: (E) => (E.cfg.mode === 'words' ? Math.max(0.9, 2.2 - E.level * 0.15) : Math.max(0.38, 1.05 - E.level * 0.08)),

  make(E, text) {
    const free = holes.filter((h) => !h.busy);
    if (!free.length) return null;
    const h = pick(free);
    const t = { hole: h, x: h.x, y: h.y - 40, age: 0, stay: stayTime(E, text) * rand(0.92, 1.08), fur: pick(FUR), bonk: 0 };
    h.busy = t as Mole; // the engine adds text + typed to this same object
    return t;
  },
  move(_E, t, dt) {
    t.age += dt;
    t.bonk = Math.max(0, t.bonk - dt * 5);
  },
  escaped: (_E, t) => t.age >= t.stay,
  urgency: (_E, t) => t.age / t.stay,

  shoot(_E, t, done) { if (!done) { t.bonk = 1; sound.tick(); } },
  hit(E, t) {
    t.hole.busy = null;
    E.burst(t.x, t.hole.y - 30, { n: 14, colors: [P.pear, P.white, P.orange], speed: [100, 280], gravity: 500, size: [3, 6], round: true });
    E.burst(t.x, t.hole.y, { n: 8, colors: ['#7a5236', '#5b3b26'], speed: [60, 180], gravity: 600, size: [3, 6] });
    sound.pop(1 + Math.min(E.combo, 14) * 0.04);
  },
  escape(E, t) {
    t.hole.busy = null;
    E.float(t.x, t.hole.y - 70, 'escaped!', P.coral);
    E.shake = 6;
    sound.hurt();
  },

  background(E) {
    const ctx = E.ctx, W = E.W, H = E.H;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#bfe9f7');
    g.addColorStop(0.2, '#d6f1e0');
    g.addColorStop(0.21, '#8fd6a4');
    g.addColorStop(1, '#5fb97d');
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    // fence
    ctx.fillStyle = '#f4e7c8';
    const fy = H * 0.2;
    for (let x = 10; x < W; x += 34) {
      ctx.beginPath();
      roundRect(ctx, x, fy - 46, 18, 50, [9, 9, 2, 2]);
      ctx.fill();
    }
    ctx.fillRect(0, fy - 34, W, 7);
    ctx.fillRect(0, fy - 16, W, 7);
    for (const f of flowers) {
      ctx.fillStyle = f.c;
      ctx.beginPath(); ctx.arc(f.x, f.y, 3, 0, Math.PI * 2); ctx.fill();
    }
    // holes (back half)
    for (const h of holes) {
      ctx.fillStyle = '#4a3324';
      ctx.beginPath(); ctx.ellipse(h.x, h.y, 58, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2c1d14';
      ctx.beginPath(); ctx.ellipse(h.x, h.y + 2, 48, 14, 0, 0, Math.PI * 2); ctx.fill();
    }
  },

  draw(E, t, locked) {
    const ctx = E.ctx;
    const h = t.hole;
    // pop up quickly, duck down at the end
    const upT = Math.min(1, t.age / 0.16);
    const downT = Math.min(1, Math.max(0, (t.stay - t.age) / 0.2));
    const rise = Math.min(upT, downT);
    const bodyH = 70 * rise;
    const left = 1 - t.age / t.stay;

    ctx.save();
    // clip to above the hole's front lip so the mole comes out of the ground
    ctx.beginPath();
    ctx.rect(h.x - 70, h.y - 200, 140, 200);
    ctx.ellipse(h.x, h.y, 48, 14, 0, 0, Math.PI);
    ctx.clip();
    const by = h.y - bodyH + 8 + t.bonk * 6;
    ctx.fillStyle = t.fur;
    ctx.beginPath();
    roundRect(ctx, h.x - 32, by, 64, 90, [32, 32, 8, 8]);
    ctx.fill();
    // face
    ctx.fillStyle = '#e9c8a8';
    ctx.beginPath(); ctx.ellipse(h.x, by + 34, 20, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = P.ink;
    const blink = t.bonk > 0.2;
    if (blink) {
      ctx.fillRect(h.x - 16, by + 18, 9, 3); ctx.fillRect(h.x + 7, by + 18, 9, 3);
    } else {
      ctx.beginPath(); ctx.arc(h.x - 11, by + 19, 4, 0, Math.PI * 2); ctx.arc(h.x + 11, by + 19, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = P.coral;
    ctx.beginPath(); ctx.ellipse(h.x, by + 29, 6, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // front lip of the hole
    ctx.fillStyle = '#6b4a33';
    ctx.beginPath(); ctx.ellipse(h.x, h.y + 4, 60, 12, 0, 0, Math.PI); ctx.fill();

    if (rise < 0.35) return;
    // label sign above the mole + a timer ring so you can see it's about to go
    const words = E.cfg.mode === 'words';
    ctx.font = `700 ${words ? 22 : 28}px ${MONO}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const full = ctx.measureText(t.text).width;
    const done = t.text.slice(0, t.typed);
    const dw = ctx.measureText(done).width;
    const pw = Math.max(46, full + 22), ph = words ? 36 : 42;
    const px = h.x - pw / 2, py = by - ph - 12;
    ctx.fillStyle = locked ? P.ink : P.white;
    ctx.beginPath();
    roundRect(ctx, px, py, pw, ph, 12);
    ctx.fill();
    // time bar under the sign
    ctx.fillStyle = 'rgba(27,31,39,0.18)';
    ctx.fillRect(px + 6, py + ph + 4, pw - 12, 5);
    ctx.fillStyle = left < 0.3 ? P.coral : P.pearDeep;
    ctx.fillRect(px + 6, py + ph + 4, (pw - 12) * Math.max(0, left), 5);
    const tx = h.x - full / 2;
    ctx.fillStyle = locked ? 'rgba(255,255,255,0.5)' : 'rgba(27,31,39,0.35)';
    ctx.fillText(done, tx, py + ph / 2 + 1);
    ctx.fillStyle = locked ? P.pear : P.ink;
    ctx.fillText(t.text.slice(t.typed), tx + dw, py + ph / 2 + 1);
  },
};
