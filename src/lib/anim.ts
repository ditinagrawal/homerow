/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck -- imperative SVG engine ported as-is from anim.js; its public API (play/AnimPlayer) is typed.
/* eslint-disable @typescript-eslint/no-explicit-any */
/* Animated explainers for the theory chapters (port of anim.js). Each scene is a small looping "video" built from
   SVG/DOM, with captions, pause and replay. play(box, spec, { caption }) → { pause, resume, restart, destroy }.
   This is an imperative engine on purpose: the <AnimPlayer> component mounts it into a box it owns. */
import { info } from './keyboard';
import { reducedMotion } from './util';

export interface AnimPlayer { pause(): void; resume(): void; restart(): void; destroy(): void }

const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag: string, attrs: any = {}, parent?: any): any => {
  const e = document.createElementNS(NS, tag);
  Object.keys(attrs).forEach((k) => e.setAttribute(k, attrs[k]));
  if (parent) parent.appendChild(e);
  return e;
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ---------- Stage: frame loop, pause, captions, step timelines ---------- */
function makeStage(box: HTMLElement, opts: any): any {
  const el = document.createElement('div');
  el.className = 'anim-stage';
  box.appendChild(el);
  let paused = false, raf = 0, last = 0;
  const frames: any[] = [];
  const timelines: any[] = [];
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    frames.forEach((f) => f(paused ? 0 : dt, dt));
  };
  raf = requestAnimationFrame(loop);
  const S: any = {
    el,
    caption: (t) => opts.caption && opts.caption(t),
    frame: (f) => frames.push(f),
    /* steps: [{ d: ms to hold, cap?: caption, run?: fn }] played in order, looping. */
    steps(list) {
      const tl = { i: -1, left: 0 };
      timelines.push(tl);
      S.frame((dt) => {
        tl.left -= dt * 1000;
        if (tl.left > 0) return;
        tl.i = (tl.i + 1) % list.length;
        const st = list[tl.i];
        if (st.cap != null) S.caption(st.cap);
        if (st.run) st.run();
        tl.left = st.d;
      });
    },
    pause() { paused = true; },
    resume() { paused = false; },
    restart() { timelines.forEach((tl) => { tl.i = -1; tl.left = 0; }); if (S.onRestart) S.onRestart(); paused = false; },
    destroy() { cancelAnimationFrame(raf); el.remove(); },
  };
  return S;
}

/* ---------- Keyboard geometry (US QWERTY, 15 units per row) ---------- */
const U = 40;
const RAW: any[] = [
  ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', ['Backspace', 2, 'delete']],
  [['Tab', 1.5, 'tab'], 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']', ['\\', 1.5]],
  [['CapsLock', 1.75, 'caps'], 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'", ['Enter', 2.25, 'return']],
  [['ShiftLeft', 2.25, 'shift'], 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/', ['ShiftRight', 2.75, 'shift']],
  [[null, 4], [' ', 7, 'space'], [null, 4]],
];
const HOME: Record<string, string> = { lp: 'a', lr: 's', lm: 'd', li: 'f', ri: 'j', rm: 'k', rr: 'l', rp: ';' };
const FINGERS = ['lp', 'lr', 'lm', 'li', 'ri', 'rm', 'rr', 'rp'];
const fingerOf = (id: string): any => (id === ' ' ? 'th' : info(id).finger);
const ROW_OF: Record<string, number> = {};

function keyboard(svg: any, { rows = [0, 1, 2, 3, 4] }: any = {}): Record<string, any> {
  const K = {};
  const g = svgEl('g', { class: 'akb' }, svg);
  RAW.forEach((row, r) => {
    let x = 0;
    row.forEach((k) => {
      const [id, w, label] = typeof k === 'string' ? [k, 1, k.length === 1 && /[a-z]/.test(k) ? k.toUpperCase() : k] : [k[0], k[1] || 1, k[2] || k[0]];
      if (id !== null) {
        ROW_OF[id] = r;
        if (rows.includes(r)) {
          const kx = x * U + 2, ky = r * U + 2, kw = w * U - 4, kh = U - 4;
          const kg = svgEl('g', { class: `akey f-${fingerOf(id) || 'none'}` }, g);
          svgEl('rect', { x: kx, y: ky + 3, width: kw, height: kh, rx: 7, class: 'akey-edge' }, kg);
          svgEl('rect', { x: kx, y: ky, width: kw, height: kh, rx: 7, class: 'akey-face' }, kg);
          const t = svgEl('text', { x: kx + kw / 2, y: ky + kh / 2 + 1, class: label.length > 1 ? 'akey-word' : 'akey-label' }, kg);
          t.textContent = label === 'space' ? '' : label;
          if (id === 'f' || id === 'j') svgEl('rect', { x: kx + kw / 2 - 6, y: ky + kh - 9, width: 12, height: 3, rx: 1.5, class: 'akey-bump' }, kg);
          K[id] = { x: kx, y: ky, w: kw, h: kh, cx: kx + kw / 2, cy: ky + kh / 2, g: kg };
        }
      }
      x += w;
    });
  });
  return K;
}

const press = (K: any, id: string, hold?: boolean) => {
  const k = K[id];
  if (!k) return;
  k.g.classList.add('is-down');
  if (!hold) setTimeout(() => k.g.classList.remove('is-down'), 200);
};
const release = (K: any, id: string) => K[id] && K[id].g.classList.remove('is-down');

/* ---------- Hands: fingers are lines from the knuckle to a fingertip that glides between keys ---------- */
function hands(S: any, svg: any, K: any, { dots = false, baseY = 268 }: any = {}): any {
  const g = svgEl('g', { class: `ahands${dots ? ' is-dots' : ''}` }, svg);
  const sides = { l: { off: 0, toff: 0, op: 1, top: 1 }, r: { off: 0, toff: 0, op: 1, top: 1 } };
  const sideG = { l: svgEl('g', {}, g), r: svgEl('g', {}, g) };
  const F = {};
  const snap = reducedMotion();
  ['l', 'r'].forEach((s) => {
    const fs = FINGERS.filter((f) => f[0] === s);
    const xs = fs.map((f) => K[HOME[f]].cx);
    if (!dots) {
      const x0 = Math.min(...xs) - 24, x1 = Math.max(...xs) + 24;
      svgEl('rect', { x: x0, y: baseY - 12, width: x1 - x0, height: 70, rx: 30, class: 'apalm' }, sideG[s]);
    }
    fs.forEach((f) => {
      const home = K[HOME[f]];
      const line = dots ? null : svgEl('line', { class: `afinger f-${f}`, x1: home.cx, y1: baseY, x2: home.cx, y2: home.cy }, sideG[s]);
      const tip = svgEl('circle', { class: `atip f-${f}`, cx: home.cx, cy: home.cy, r: dots ? 9 : 11 }, sideG[s]);
      F[f] = { side: s, bx: home.cx, x: home.cx, y: home.cy, tx: home.cx, ty: home.cy, line, tip };
    });
    // thumb on the space bar
    const sp = K[' '];
    if (sp) {
      const tx = sp.cx + (s === 'l' ? -46 : 46);
      const bx = s === 'l' ? Math.max(...xs) + 6 : Math.min(...xs) - 6;
      const line = dots ? null : svgEl('line', { class: 'afinger f-th', x1: bx, y1: baseY + 18, x2: tx, y2: sp.cy }, sideG[s]);
      const tip = svgEl('circle', { class: 'atip f-th', cx: tx, cy: sp.cy, r: dots ? 8 : 10 }, sideG[s]);
      F[`th${s}`] = { side: s, bx, x: tx, y: sp.cy, tx, ty: sp.cy, line, tip, homeX: tx, homeY: sp.cy };
    }
  });
  S.frame((_, dt) => {
    const k = snap ? 1 : 1 - Math.exp(-dt * 14);
    Object.keys(F).forEach((f) => {
      const p = F[f];
      p.x = lerp(p.x, p.tx, k);
      p.y = lerp(p.y, p.ty, k);
      p.tip.setAttribute('cx', p.x.toFixed(1));
      p.tip.setAttribute('cy', p.y.toFixed(1));
      if (p.line) { p.line.setAttribute('x2', p.x.toFixed(1)); p.line.setAttribute('y2', p.y.toFixed(1)); }
    });
    ['l', 'r'].forEach((s) => {
      const sd = sides[s];
      const k2 = snap ? 1 : 1 - Math.exp(-dt * 8);
      sd.off = lerp(sd.off, sd.toff, k2);
      sd.op = lerp(sd.op, sd.top, k2);
      sideG[s].setAttribute('transform', `translate(0 ${sd.off.toFixed(1)})`);
      sideG[s].setAttribute('opacity', sd.op.toFixed(2));
    });
  });
  const H = {
    F,
    to(f, id) { const k = K[id]; if (k && F[f]) { F[f].tx = k.cx; F[f].ty = k.cy; } },
    home(f) {
      const p = F[f];
      if (!p) return;
      if (f.startsWith('th')) { p.tx = p.homeX; p.ty = p.homeY; } else { p.tx = K[HOME[f]].cx; p.ty = K[HOME[f]].cy; }
    },
    homeAll() { Object.keys(F).forEach((f) => H.home(f)); },
    side(s, off, op) { (s === 'both' ? ['l', 'r'] : [s]).forEach((x) => { sides[x].toff = off; sides[x].top = op; }); },
    jumpSide(s, off, op) { (s === 'both' ? ['l', 'r'] : [s]).forEach((x) => { sides[x].toff = sides[x].off = off; sides[x].top = sides[x].op = op; }); },
    tap(f) { const p = F[f]; if (!p) return; p.tip.classList.remove('is-tap'); void p.tip.getBBox(); p.tip.classList.add('is-tap'); },
  };
  return H;
}

function kbSvg(S: any, { rows = [0, 1, 2, 3, 4], withHands = true, vb }: any = {}) {
  const top = Math.min(...rows) * U;
  const h = withHands ? Math.max(5 * U, 330) - top : (Math.max(...rows) + 1) * U + 6 - top;
  const svg = svgEl('svg', { viewBox: vb || `-6 ${top - 6} 612 ${h}`, class: 'anim-kb', role: 'img', 'aria-label': 'Animated keyboard' }, S.el);
  return { svg, K: keyboard(svg, { rows }) };
}

const HOME_KEY_FOR = (f: string) => HOME[f];
function reachVerb(id: string) {
  const r = ROW_OF[id];
  if (r === 0) return 'reaches two rows up';
  if (r === 1) return 'reaches up';
  if (r === 3) return 'curls down';
  if (id === 'g' || id === 'h' || id === "'") return 'stretches sideways';
  return 'taps';
}
const label = (id: string) => (({ ' ': 'Space', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift' } as Record<string, string>)[id] || (id.length === 1 ? id.toUpperCase() : id));

/* ---------- Scenes ---------- */
const scenes: Record<string, (S: any, spec: any) => void> = {
  /* Hands land on the home row; optional bump focus. */
  homeRow(S, spec) {
    const { svg, K } = kbSvg(S);
    const H = hands(S, svg, K);
    const hl = (ids, on) => ids.forEach((id) => K[id] && K[id].g.classList.toggle('is-hl', on));
    const bump = (on) => ['f', 'j'].forEach((id) => K[id].g.classList.toggle('is-bump', on));
    const reset = () => { H.jumpSide('both', 120, 0); hl(['a', 's', 'd', 'f', 'j', 'k', 'l', ';', ' '], false); bump(false); };
    const steps = spec.bumps
      ? [
        { d: 900, cap: 'Hands hover above the keyboard…', run: () => { reset(); H.side('both', 60, 0.6); } },
        { d: 1600, cap: 'Index fingers feel for the bumps on F and J', run: () => { bump(true); H.side('both', 0, 1); } },
        { d: 1600, cap: 'The other fingers fall into place beside them', run: () => hl(['a', 's', 'd', 'k', 'l', ';'], true) },
        { d: 1000, cap: 'Lift your hands…', run: () => { bump(false); hl(['a', 's', 'd', 'k', 'l', ';'], false); H.side('both', 70, 0.5); } },
        { d: 1800, cap: '…and find home again without looking', run: () => { H.side('both', 0, 1); bump(true); } },
      ]
      : [
        { d: 900, cap: 'Hover your hands over the keyboard', run: () => { reset(); H.side('both', 60, 0.5); } },
        { d: 1800, cap: 'Left hand: A S D F', run: () => { H.side('l', 0, 1); hl(['a', 's', 'd', 'f'], true); } },
        { d: 1800, cap: 'Right hand: J K L ;', run: () => { H.side('r', 0, 1); hl(['j', 'k', 'l', ';'], true); } },
        { d: 1800, cap: 'Feel the bumps on F and J. That is home', run: () => bump(true) },
        { d: 1800, cap: 'Thumbs rest lightly on the space bar', run: () => { hl([' '], true); H.tap('thr'); press(K, ' '); } },
      ];
    S.steps(steps);
  },

  /* Each key: the right finger reaches, taps, comes home. */
  reach(S, spec) {
    const keys = spec.keys || ['g', 'h'];
    const { svg, K } = kbSvg(S);
    const H = hands(S, svg, K);
    const steps = [];
    keys.forEach((id) => {
      const f = fingerOf(id);
      const name = info(id).fingerName;
      const verb = reachVerb(id);
      const home = HOME_KEY_FOR(f);
      steps.push({ d: 520, cap: id === home ? `${label(id)}: ${name} taps, others stay still` : `${label(id)}: ${name} ${verb} from ${label(home)}`, run: () => { H.to(f, id); K[id].g.classList.add('is-hl'); } });
      steps.push({ d: 380, run: () => { press(K, id); H.tap(f); } });
      steps.push({ d: 700, run: () => { H.home(f); K[id].g.classList.remove('is-hl'); } });
    });
    S.steps(steps);
  },

  /* Colour the keyboard finger by finger. */
  zones(S, spec) {
    const rows = spec.rows || [0, 1, 2, 3];
    const { svg, K } = kbSvg(S);
    const H = hands(S, svg, K, { dots: true });
    const ids = Object.keys(K).filter((id) => rows.includes(ROW_OF[id]) && id.length === 1 && id !== ' ');
    const steps = [{ d: 700, cap: 'Every finger owns a column of keys', run: () => { svg.classList.add('is-zones'); Object.values(K).forEach((k) => k.g.classList.remove('is-zone')); H.jumpSide('both', 0, 0); } }];
    FINGERS.forEach((f) => {
      const mine = ids.filter((id) => fingerOf(id) === f);
      steps.push({ d: 1100, cap: `${info(HOME[f]).fingerName}: ${mine.map(label).join(' ')}`, run: () => mine.forEach((id) => K[id].g.classList.add('is-zone')) });
    });
    steps.push({ d: 2400, cap: 'Home row anchors every column. Reach, tap, come back', run: () => H.side('both', 0, 1) });
    S.steps(steps);
  },

  /* Opposite-hand Shift. combos: [shiftId, key, output] */
  shift(S, spec) {
    const combos = spec.combos;
    const { svg, K } = kbSvg(S);
    const H = hands(S, svg, K);
    const out = document.createElement('div');
    out.className = 'anim-out';
    S.el.appendChild(out);
    const steps = [{ d: 300, run: () => { out.textContent = ''; } }];
    combos.forEach(([sh, key, ch]) => {
      const fs = fingerOf(sh), fk = fingerOf(key);
      steps.push({ d: 900, cap: `Hold ${label(sh)} with your ${info(sh === 'ShiftLeft' ? 'a' : ';').fingerName}…`, run: () => { H.to(fs, sh); press(K, sh, true); } });
      steps.push({ d: 450, cap: `…tap ${label(key)} with your ${info(key).fingerName} → ${ch}`, run: () => H.to(fk, key) });
      steps.push({ d: 700, run: () => { press(K, key); H.tap(fk); out.textContent += ch; } });
      steps.push({ d: 800, cap: 'Release, and both fingers go home', run: () => { release(K, sh); H.home(fs); H.home(fk); } });
    });
    steps.push({ d: 1200, cap: 'One hand holds Shift, the other types' });
    S.steps(steps);
  },

  /* Hunt-and-peck vs touch typing, side by side. */
  compare(S) {
    const text = 'the quick brown fox';
    const wrap = document.createElement('div');
    wrap.className = 'anim-compare';
    S.el.appendChild(wrap);
    const lane = (title, sub) => {
      const d = document.createElement('div');
      d.className = 'cmp-lane';
      d.innerHTML = `<div class="cmp-head"><b>${title}</b><span>${sub}</span></div>`;
      wrap.appendChild(d);
      const svg = svgEl('svg', { viewBox: '-6 34 612 172', class: 'anim-kb' }, d);
      const K = keyboard(svg, { rows: [1, 2, 3, 4] });
      const o = document.createElement('div');
      o.className = 'cmp-out';
      d.appendChild(o);
      return { svg, K, o };
    };
    const A = lane('Hunt and peck', '1–2 fingers, eyes down');
    const B = lane('Touch typing', '10 fingers, eyes up');
    // one hunting fingertip
    const hunter = svgEl('circle', { class: 'atip f-th', r: 13, cx: 300, cy: 200 }, A.svg);
    const hp = { x: 300, y: 200, tx: 300, ty: 200 };
    const HB = hands(S, B.svg, B.K, { dots: true });
    const tA = 0.52, tB = 0.19; // seconds per key
    let t = 0, ia = -1, ib = -1;
    const reset = () => { t = 0; ia = -1; ib = -1; A.o.textContent = ''; B.o.textContent = ''; HB.homeAll(); S.caption('Same sentence, two ways to type'); };
    S.onRestart = reset;
    reset();
    S.frame((dt, real) => {
      t += dt;
      const na = Math.min(text.length, Math.floor(t / tA));
      const nb = Math.min(text.length, Math.floor(t / tB));
      if (na !== ia) {
        ia = na;
        A.o.textContent = text.slice(0, na);
        const nx = text[na];
        if (nx != null) { const k = A.K[nx]; hp.tx = k.cx; hp.ty = k.cy; }
        if (na > 0) press(A.K, text[na - 1]);
      }
      if (nb !== ib) {
        ib = nb;
        B.o.textContent = text.slice(0, nb);
        HB.homeAll();
        const nx = text[nb];
        if (nx != null) { const f = fingerOf(nx); HB.to(f === 'th' ? 'thr' : f, nx); }
        if (nb > 0) press(B.K, text[nb - 1]);
        if (nb === text.length) S.caption('Touch typing is done. Hunt and peck is still looking for keys…');
      }
      const k = 1 - Math.exp(-real * 10);
      hp.x = lerp(hp.x, hp.tx, k); hp.y = lerp(hp.y, hp.ty, k);
      hunter.setAttribute('cx', hp.x.toFixed(1)); hunter.setAttribute('cy', hp.y.toFixed(1));
      if (na === text.length && t > text.length * tA + 0.1 && t < text.length * tA + 0.2) S.caption('Short trips from home row add up to real speed');
      if (t > text.length * tA + 2.6) reset();
    });
  },

  /* The course structure lighting up. */
  path(S) {
    const nodes = [
      ['theory', 'Theory', 0], ['basic', 'Basic', 2], ['medium', 'Medium', 2], ['hard', 'Hard', 2], ['gate', 'Gate game', 0], ['review', 'Review', 0], ['boss', 'Boss race', 0],
    ];
    const row = document.createElement('div');
    row.className = 'anim-path';
    row.innerHTML = nodes.map(([lvl, name, reps], i) => `${i ? '<span class="ap-line"></span>' : ''}<div class="ap-node lvl-${lvl}"><span class="ap-dot"></span><b>${name}</b><span class="ap-pips">${'<i></i>'.repeat(reps)}</span></div>`).join('');
    S.el.appendChild(row);
    const els = Array.from(row.querySelectorAll('.ap-node'));
    const lines = Array.from(row.querySelectorAll('.ap-line'));
    const caps = {
      theory: 'Learn the idea first', basic: 'Only the new keys', medium: 'Mixed with keys you know', hard: 'Longer, faster, real words',
      gate: 'Win the game to move on', review: 'Older keys come back', boss: 'Beat the rival to finish the unit',
    };
    const steps = [{ d: 500, cap: 'One stage of the course', run: () => { els.forEach((e) => e.classList.remove('is-on', 'is-now')); row.querySelectorAll('.ap-pips i').forEach((p) => p.classList.remove('on')); lines.forEach((l) => l.classList.remove('is-on')); } }];
    nodes.forEach(([lvl, , reps], i) => {
      steps.push({ d: reps ? 700 : 1300, cap: caps[lvl], run: () => { els.forEach((e) => e.classList.remove('is-now')); els[i].classList.add('is-now'); if (i) lines[i - 1].classList.add('is-on'); } });
      for (let r = 0; r < reps; r++) steps.push({ d: 650, cap: `${caps[lvl]}: clean run ${r + 1} of 2`, run: () => els[i].querySelectorAll('.ap-pips i')[r].classList.add('on') });
      steps.push({ d: 150, run: () => els[i].classList.add('is-on') });
    });
    steps.push({ d: 1800, cap: 'Stage complete. On to the next keys' });
    S.steps(steps);
  },

  /* Side view: good posture vs slouching. */
  posture(S) {
    const svg = svgEl('svg', { viewBox: '0 20 440 300', class: 'anim-scene', role: 'img', 'aria-label': 'Good and bad sitting posture' }, S.el);
    // furniture
    svgEl('line', { x1: 0, y1: 300, x2: 440, y2: 300, class: 'sc-floor' }, svg);
    svgEl('rect', { x: 112, y: 150, width: 12, height: 112, rx: 5, class: 'sc-chair' }, svg);
    svgEl('rect', { x: 112, y: 250, width: 100, height: 12, rx: 5, class: 'sc-chair' }, svg);
    svgEl('line', { x1: 165, y1: 262, x2: 165, y2: 300, class: 'sc-chair-leg' }, svg);
    svgEl('rect', { x: 228, y: 205, width: 212, height: 9, rx: 3, class: 'sc-desk' }, svg);
    svgEl('line', { x1: 425, y1: 214, x2: 425, y2: 300, class: 'sc-chair-leg' }, svg);
    svgEl('rect', { x: 366, y: 92, width: 9, height: 74, rx: 3, class: 'sc-screen' }, svg);
    svgEl('rect', { x: 368, y: 166, width: 5, height: 39, class: 'sc-desk' }, svg);
    svgEl('rect', { x: 350, y: 201, width: 40, height: 5, rx: 2, class: 'sc-desk' }, svg);
    svgEl('rect', { x: 244, y: 198, width: 50, height: 7, rx: 2, class: 'sc-kbd' }, svg);
    const sight = svgEl('line', { class: 'sc-sight' }, svg);
    const body = svgEl('polyline', { class: 'sc-body' }, svg);
    const leg = svgEl('polyline', { class: 'sc-body' }, svg);
    const arm = svgEl('polyline', { class: 'sc-arm' }, svg);
    const head = svgEl('circle', { r: 20, class: 'sc-head' }, svg);
    const badge = svgEl('g', { class: 'sc-badge' }, svg);
    const bRect = svgEl('rect', { x: 8, y: 28, width: 86, height: 26, rx: 13 }, badge);
    const bText = svgEl('text', { x: 51, y: 45 }, badge);
    const notes = svgEl('g', { class: 'sc-notes' }, svg);
    const GOOD = { hip: [150, 245], knee: [232, 245], ankle: [240, 298], toe: [268, 298], sh: [150, 146], head: [158, 106], elbow: [162, 205], wrist: [238, 196], knuckle: [252, 195], tip: [262, 200], eye: [172, 102], look: [370, 110] };
    const BAD = { hip: [152, 245], knee: [232, 245], ankle: [205, 290], toe: [228, 298], sh: [192, 160], head: [222, 140], elbow: [196, 216], wrist: [236, 207], knuckle: [250, 190], tip: [262, 200], eye: [234, 140], look: [264, 199] };
    const NOTES = {
      good: [[176, 72, 'Eyes level with the top of the screen'], [6, 120, 'Back upright,'], [6, 134, 'shoulders loose'], [6, 200, 'Elbows ~90°'], [246, 232, 'Wrists straight, floating'], [282, 292, 'Feet flat on the floor']],
      bad: [[176, 72, 'Head pushed forward'], [6, 120, 'Back hunched'], [246, 232, 'Wrists bent on the desk'], [252, 292, 'Feet tucked under']],
    };
    let mix = 0, target = 0;
    const pt = (k) => [lerp(GOOD[k][0], BAD[k][0], mix), lerp(GOOD[k][1], BAD[k][1], mix)];
    const P = (ks) => ks.map((k) => pt(k).map((v) => v.toFixed(1)).join(',')).join(' ');
    const setNotes = (which) => {
      notes.innerHTML = '';
      NOTES[which].forEach(([x, y, t]) => { const e = svgEl('text', { x, y, class: which === 'good' ? 'is-good' : 'is-bad' }, notes); e.textContent = t; });
      badge.setAttribute('class', `sc-badge ${which === 'good' ? 'is-good' : 'is-bad'}`);
      bText.textContent = which === 'good' ? '✓ Good' : '✗ Avoid';
      bRect.setAttribute('width', 86);
    };
    S.frame((_, dt) => {
      mix = lerp(mix, target, reducedMotion() ? 1 : 1 - Math.exp(-dt * 5));
      body.setAttribute('points', P(['hip', 'sh']));
      leg.setAttribute('points', P(['hip', 'knee', 'ankle', 'toe']));
      arm.setAttribute('points', P(['sh', 'elbow', 'wrist', 'knuckle', 'tip']));
      const h = pt('head');
      head.setAttribute('cx', h[0].toFixed(1)); head.setAttribute('cy', h[1].toFixed(1));
      const e = pt('eye'), l = pt('look');
      sight.setAttribute('x1', e[0]); sight.setAttribute('y1', e[1]); sight.setAttribute('x2', l[0]); sight.setAttribute('y2', l[1]);
    });
    S.steps([
      { d: 4200, cap: 'Good: upright, relaxed, eyes on the screen', run: () => { target = 0; setNotes('good'); } },
      { d: 4200, cap: 'Avoid: hunched over, head forward, wrists bent', run: () => { target = 1; setNotes('bad'); } },
    ]);
  },

  /* Close-up of the wrist: floating vs resting and bent. */
  wrist(S) {
    const svg = svgEl('svg', { viewBox: '0 40 440 170', class: 'anim-scene', role: 'img', 'aria-label': 'Wrist position while typing' }, S.el);
    svgEl('rect', { x: 0, y: 170, width: 440, height: 10, class: 'sc-desk' }, svg);
    for (let i = 0; i < 6; i++) svgEl('rect', { x: 236 + i * 32, y: 150, width: 28, height: 20, rx: 4, class: 'sc-key' }, svg);
    const arm = svgEl('polyline', { class: 'sc-forearm' }, svg);
    const hand = svgEl('polyline', { class: 'sc-hand' }, svg);
    const badge = svgEl('text', { x: 16, y: 70, class: 'sc-big' }, svg);
    const note = svgEl('text', { x: 16, y: 92, class: 'sc-note' }, svg);
    const GOOD = { elbow: [-20, 118], wrist: [190, 120], knuckle: [252, 116], tip: [286, 150] };
    const BAD = { elbow: [-20, 160], wrist: [196, 164], knuckle: [250, 124], tip: [286, 150] };
    let mix = 0, target = 0;
    const P = (ks) => ks.map((k) => [lerp(GOOD[k][0], BAD[k][0], mix), lerp(GOOD[k][1], BAD[k][1], mix)].map((v) => v.toFixed(1)).join(',')).join(' ');
    S.frame((_, dt) => {
      mix = lerp(mix, target, reducedMotion() ? 1 : 1 - Math.exp(-dt * 5));
      arm.setAttribute('points', P(['elbow', 'wrist']));
      hand.setAttribute('points', P(['wrist', 'knuckle', 'tip']));
    });
    const set = (good) => {
      target = good ? 0 : 1;
      badge.textContent = good ? '✓ Floating, straight wrist' : '✗ Resting, bent wrist';
      badge.setAttribute('class', `sc-big ${good ? 'is-good' : 'is-bad'}`);
      note.textContent = good ? 'Fingers drop onto the keys from above' : 'The wrist bends up and gets squeezed';
    };
    S.steps([
      { d: 3600, cap: 'Wrists float just above the keys, in a straight line with your forearm', run: () => set(true) },
      { d: 3600, cap: 'Resting on the desk edge bends the wrist upward. Avoid it', run: () => set(false) },
    ]);
  },

  /* Eyes on the screen vs eyes on the keys. */
  eyes(S) {
    const svg = svgEl('svg', { viewBox: '0 0 440 250', class: 'anim-scene', role: 'img', 'aria-label': 'Where to look while typing' }, S.el);
    svgEl('rect', { x: 120, y: 8, width: 300, height: 140, rx: 12, class: 'sc-monitor' }, svg);
    svgEl('rect', { x: 132, y: 20, width: 276, height: 116, rx: 6, class: 'sc-display' }, svg);
    const line = svgEl('text', { x: 146, y: 72, class: 'sc-typed' }, svg);
    const bubble = svgEl('text', { x: 360, y: 120, class: 'sc-q' }, svg);
    svgEl('rect', { x: 160, y: 186, width: 220, height: 54, rx: 8, class: 'sc-kbd' }, svg);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 11; c++) svgEl('rect', { x: 168 + c * 19 + r * 5, y: 192 + r * 15, width: 15, height: 11, rx: 2, class: 'sc-key' }, svg);
    svgEl('circle', { cx: 52, cy: 128, r: 40, class: 'sc-face' }, svg);
    svgEl('ellipse', { cx: 72, cy: 118, rx: 14, ry: 10, class: 'sc-eyewhite' }, svg);
    const pupil = svgEl('circle', { cx: 76, cy: 116, r: 5, class: 'sc-pupil' }, svg);
    const sight = svgEl('line', { x1: 82, y1: 116, class: 'sc-sight' }, svg);
    const text = 'keep your eyes on the words';
    let mode = 'good', t = 0, shown = '', look = { x: 270, y: 70 };
    const cur = { x: 270, y: 70 };
    const render = () => {
      line.innerHTML = '';
      [...shown].forEach((ch) => { const s = svgEl('tspan', { class: ch === '#' ? 'is-wrong' : '' }, line); s.textContent = ch === '#' ? 'x' : ch; });
      const c = svgEl('tspan', { class: 'sc-caret' }, line); c.textContent = '|';
    };
    S.frame((dt, real) => {
      t += dt;
      if (mode === 'good') {
        const n = Math.min(text.length, Math.floor(t * 7));
        if (n !== shown.length) { shown = text.slice(0, n); render(); }
        look = { x: 150 + n * 9, y: 70 };
        bubble.textContent = '';
      } else {
        // eyes down: types in bursts, misses mistakes, loses its place
        const phase = t % 1.6;
        const down = phase < 1.0;
        look = down ? { x: 270, y: 210 } : { x: 260, y: 70 };
        if (down && Math.random() < dt * 5 && shown.length < text.length) {
          shown += Math.random() < 0.3 ? '#' : text[shown.length];
          render();
        }
        bubble.textContent = down ? '' : 'where was I?';
      }
      const k = 1 - Math.exp(-real * 8);
      cur.x = lerp(cur.x, look.x, k); cur.y = lerp(cur.y, look.y, k);
      sight.setAttribute('x2', cur.x.toFixed(1)); sight.setAttribute('y2', cur.y.toFixed(1));
      const a = Math.atan2(cur.y - 118, cur.x - 72);
      pupil.setAttribute('cx', (72 + Math.cos(a) * 6).toFixed(1)); pupil.setAttribute('cy', (118 + Math.sin(a) * 4).toFixed(1));
      sight.setAttribute('class', `sc-sight ${mode === 'good' ? 'is-good' : 'is-bad'}`);
    });
    S.steps([
      { d: 5200, cap: 'Eyes up: you see every letter appear and catch mistakes instantly', run: () => { mode = 'good'; t = 0; shown = ''; render(); } },
      { d: 5600, cap: 'Eyes down: you lose your place and miss the mistakes', run: () => { mode = 'bad'; t = 0; shown = ''; render(); } },
    ]);
  },

  /* Rushing with mistakes vs steady and clean. */
  accuracy(S) {
    const text = 'practice makes progress, not perfect';
    const wrap = document.createElement('div');
    wrap.className = 'anim-lanes';
    S.el.appendChild(wrap);
    const mk = (name) => {
      const d = document.createElement('div');
      d.className = 'lane';
      d.innerHTML = `<div class="lane-head"><b>${name}</b><span class="lane-time">0.0s</span></div><div class="lane-text"></div><div class="lane-done"></div>`;
      wrap.appendChild(d);
      return { text: d.querySelector('.lane-text'), time: d.querySelector('.lane-time'), done: d.querySelector('.lane-done'), el: d };
    };
    const A = mk('Rushing'), B = mk('Steady');
    // rushing: fast keys, but a slip every few characters costs a stop + backspace
    const slips = new Set([4, 11, 17, 24, 31]);
    const evA = [];
    let ta = 0, mistakes = 0;
    for (let i = 0; i < text.length; i++) {
      if (slips.has(i)) { evA.push([ta += 0.07, text.slice(0, i) + '<i>' + 'zqxjv'[mistakes % 5] + '</i>']); evA.push([ta += 0.42, text.slice(0, i)]); mistakes++; }
      evA.push([ta += 0.07, text.slice(0, i + 1)]);
    }
    const totalA = ta, stepB = 0.11, totalB = text.length * stepB;
    let t = 0;
    const reset = () => { t = 0; [A, B].forEach((L) => { L.text.innerHTML = ''; L.done.textContent = ''; L.el.classList.remove('is-win'); }); };
    S.onRestart = reset;
    reset();
    S.frame((dt) => {
      t += dt;
      let s = '';
      for (const [at, str] of evA) { if (at <= t) s = str; else break; }
      A.text.innerHTML = s.replace(/<i>/g, '<span class="bad">').replace(/<\/i>/g, '</span>');
      A.time.textContent = `${Math.min(t, totalA).toFixed(1)}s`;
      B.text.textContent = text.slice(0, Math.min(text.length, Math.floor(t / stepB)));
      B.time.textContent = `${Math.min(t, totalB).toFixed(1)}s`;
      if (t >= totalB && !B.done.textContent) { B.done.textContent = 'Finished · 0 mistakes'; B.el.classList.add('is-win'); S.caption('Steady finishes first, with nothing to fix'); }
      if (t >= totalA && !A.done.textContent) A.done.textContent = `Finished · ${mistakes} mistakes fixed`;
      if (t > totalA + 2.8) { reset(); S.caption('Two typists, same sentence'); }
    });
    S.caption('Two typists, same sentence');
  },

  /* Even rhythm vs bursts and pauses; ticks show when each key was pressed. */
  rhythm(S) {
    const text = 'type with a steady beat';
    const wrap = document.createElement('div');
    wrap.className = 'anim-lanes';
    S.el.appendChild(wrap);
    const mk = (name) => {
      const d = document.createElement('div');
      d.className = 'lane';
      d.innerHTML = `<div class="lane-head"><b>${name}</b><span class="lane-time">0.0s</span></div><div class="lane-text"></div><div class="lane-track"></div>`;
      wrap.appendChild(d);
      return { text: d.querySelector('.lane-text'), time: d.querySelector('.lane-time'), track: d.querySelector('.lane-track'), el: d };
    };
    const A = mk('Bursts and pauses'), B = mk('Steady rhythm');
    const times = (gap) => { const out = []; let t = 0; for (let i = 0; i < text.length; i++) { t += gap(i); out.push(t); } return out; };
    const tA = times((i) => (text[i - 1] === ' ' ? 0.8 : 0.07));
    const tB = times(() => 0.17);
    const maxT = Math.max(tA[tA.length - 1], tB[tB.length - 1]);
    let t = 0, na = 0, nb = 0;
    const reset = () => { t = 0; na = 0; nb = 0; [A, B].forEach((L) => { L.text.textContent = ''; L.track.innerHTML = ''; L.el.classList.remove('is-win'); }); };
    S.onRestart = reset;
    reset();
    const tick = (L, at) => { const s = document.createElement('i'); s.style.left = `${(at / maxT) * 100}%`; L.track.appendChild(s); };
    S.frame((dt) => {
      t += dt;
      while (na < tA.length && tA[na] <= t) tick(A, tA[na++]);
      while (nb < tB.length && tB[nb] <= t) tick(B, tB[nb++]);
      A.text.textContent = text.slice(0, na);
      B.text.textContent = text.slice(0, nb);
      A.time.textContent = `${Math.min(t, tA[tA.length - 1]).toFixed(1)}s`;
      B.time.textContent = `${Math.min(t, tB[tB.length - 1]).toFixed(1)}s`;
      if (nb === tB.length && !B.el.classList.contains('is-win')) { B.el.classList.add('is-win'); S.caption('Even beats finish first, even though no single key was fast'); }
      if (t > maxT + 2.6) { reset(); S.caption('Watch the gaps between key presses'); }
    });
    S.caption('Watch the gaps between key presses');
  },

  /* 20-20-20 rule. */
  breaks(S) {
    const wrap = document.createElement('div');
    wrap.className = 'anim-breaks';
    wrap.innerHTML = `
      <div class="brk" data-b="0"><div class="brk-ring" style="--p:0"><span>20</span></div><b>minutes</b><small>of typing…</small></div>
      <div class="brk" data-b="1"><div class="brk-ring brk-eye"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></div><b>20 feet</b><small>look ~6 m away…</small></div>
      <div class="brk" data-b="2"><div class="brk-ring" style="--p:1"><span data-c>20</span></div><b>seconds</b><small>then carry on</small></div>`;
    S.el.appendChild(wrap);
    const cards = Array.from(wrap.querySelectorAll('.brk'));
    const ring0 = cards[0].querySelector('.brk-ring');
    const ring2 = cards[2].querySelector('.brk-ring');
    const cnt = wrap.querySelector('[data-c]');
    let phase = -1, t = 0;
    S.frame((dt) => {
      t += dt;
      if (phase === 0) { const p = Math.min(1, t / 2.2); ring0.style.setProperty('--p', p); ring0.querySelector('span').textContent = Math.round(p * 20); }
      if (phase === 2) { const p = Math.max(0, 1 - t / 2.4); ring2.style.setProperty('--p', p); cnt.textContent = Math.ceil(p * 20); }
    });
    const on = (i) => { phase = i; t = 0; cards.forEach((c, j) => c.classList.toggle('is-on', j <= i)); cards.forEach((c, j) => c.classList.toggle('is-now', j === i)); };
    S.steps([
      { d: 2600, cap: 'Every 20 minutes of screen time…', run: () => { ring2.style.setProperty('--p', 1); cnt.textContent = '20'; on(0); } },
      { d: 2200, cap: '…look at something about 20 feet (6 m) away…', run: () => on(1) },
      { d: 2800, cap: '…for 20 seconds. Then shake out your hands and carry on', run: () => on(2) },
      { d: 1400, run: () => on(3) },
    ]);
  },
};

export function play(box: HTMLElement, spec: { type: string; [k: string]: unknown }, opts: { caption?: (t: string) => void } = {}): AnimPlayer {
  box.innerHTML = '';
  const S = makeStage(box, opts);
  const fn = (scenes as any)[spec.type];
  if (fn) fn(S, spec);
  return S;
}
