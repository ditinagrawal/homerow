/* The lesson path (port of curriculum.js). Every new key pair is a stage: Basic → Medium → Hard → a gate game
   you must win. Reviews, unit tests and boss races sit between stages so earlier keys keep coming back.
   Text is generated fresh on every attempt. */
import { pick, randInt, shuffle } from './util';
import { store } from './store';
import { words as W, type SentenceBank } from './words';
import { info } from './keyboard';
import { GAME_GOAL_TEXT } from '../games/meta';

export interface Req { acc: number; wpm: number; reps: number }

/* One item in the course spec (before it is built into a lesson). */
export interface ItemSpec {
  kind: string;
  level?: string;
  title: string;
  keys?: string[];
  tip?: string;
  label?: string;
  variant?: string;
  noIntro?: boolean;
  focus?: string[];
  count?: number;
  game?: string;
  mode?: string;
  goal?: number;
  rival?: number;
  chapter?: string;
  bank?: SentenceBank;
  p?: number;
}
interface StageSpec { name: string; checkpoint?: boolean; items: ItemSpec[] }
interface UnitSpec { id: string; title: string; goal: number; blurb: string; stages: StageSpec[] }

export interface Stage { name: string; checkpoint: boolean; lessons: Lesson[] }
export interface Unit { id: string; n: number; title: string; blurb: string; goal: number; lessons: Lesson[]; stages: Stage[] }
export interface Lesson extends ItemSpec {
  id: string;
  unit: Unit;
  stage: Stage;
  level: string;
  levelLabel: string;
  req: Req;
  index: number;
  num: number;
  allowed: Set<string>;
  unitKeys: string[];
  stageKeys: string[];
  goalWpm: number;
  label: string;
  free?: boolean;
}

/* What it takes to pass each kind of lesson. wpm is a fraction of the unit's goal speed.
   reps = how many clean runs (runs that meet the bar) you need before the next lesson opens. */
export const REQ: Record<string, { acc: number; wpm?: number; reps: number }> = {
  basic: { acc: 94, wpm: 0, reps: 2 },
  medium: { acc: 95, wpm: 0.6, reps: 2 },
  hard: { acc: 96, wpm: 0.8, reps: 2 },
  review: { acc: 96, wpm: 0.8, reps: 1 },
  test: { acc: 97, wpm: 1, reps: 1 },
  gate: { acc: 92, reps: 1 },
  boss: { acc: 95, reps: 1 },
  theory: { acc: 0, reps: 1 },
};
const LEVEL_LABEL: Record<string, string> = { theory: 'Theory', basic: 'Basic', medium: 'Medium', hard: 'Hard', review: 'Review', test: 'Unit test', gate: 'Gate game', boss: 'Boss' };

/* ---------- Spec helpers ---------- */
interface StageExtra { label?: string; moreBasic?: { title: string; variant: string }[]; moreMedium?: { title: string; variant: string }[]; mediumTitle?: string; hardTitle?: string }
// A full stage for a set of new keys.
function stage(keys: string[], title: string, tip: string, game: Partial<ItemSpec>, extra: StageExtra = {}): StageSpec {
  const items: ItemSpec[] = [{ kind: 'new', level: 'basic', keys, title, tip, label: extra.label }];
  (extra.moreBasic || []).forEach((v) => items.push({ kind: 'new', level: 'basic', keys, title: v.title, tip, variant: v.variant, label: extra.label, noIntro: true }));
  (extra.moreMedium || []).forEach((v) => items.push({ kind: 'practice', level: 'medium', focus: keys, title: v.title, variant: v.variant }));
  items.push({ kind: 'practice', level: 'medium', focus: keys, title: extra.mediumTitle || `${title}: mix` });
  items.push({ kind: 'practice', level: 'hard', focus: keys, title: extra.hardTitle || `${title}: speed` });
  items.push(Object.assign({ kind: 'game', level: 'gate', title: '' }, game));
  return { name: extra.label || keys.map((k) => k.toUpperCase()).join(' '), items };
}
// A checkpoint between stages: review everything so far, sometimes followed by a game.
const checkpoint = (name: string, items: ItemSpec[]): StageSpec => ({ name, checkpoint: true, items });
const review = (title: string, n = 30): ItemSpec => ({ kind: 'review', level: 'review', title, count: n });
const test = (title: string, n = 40): ItemSpec => ({ kind: 'test', level: 'test', title, count: n });
const boss = (game: string, title: string, more: Partial<ItemSpec> = {}): ItemSpec => Object.assign({ kind: 'game', level: 'boss', game, title }, more);
// A theory chapter: slides with animations, then a short quiz. Content lives in content/theory.ts.
const theory = (chapter: string, title: string): ItemSpec => ({ kind: 'theory', level: 'theory', chapter, title });
// Put a theory chapter at the very start of a stage.
const withTheory = (t: ItemSpec, st: StageSpec) => Object.assign(st, { items: [t].concat(st.items) });

const UNITS: UnitSpec[] = [
  {
    id: 'home', title: 'Home row', goal: 12,
    blurb: 'Where your fingers live. Every other key is a short trip from here and back. Each pair goes Basic → Medium → Hard → a game you must win.',
    stages: [
      checkpoint('Start', [theory('welcome', 'Welcome to touch typing'), theory('posture', 'Sit like a typist')]),
      withTheory(theory('homerow', 'Home row: where fingers live'), stage(['f', 'j'], 'F and J', 'Rest your left fingers on A S D F and your right fingers on J K L ;. Feel the small bumps on F and J — that is home base. Your index fingers never leave them for long.',
        { game: 'balloon', mode: 'letters', goal: 30, title: 'Balloon Pop' },
        { moreBasic: [{ title: 'F J: switch hands', variant: 'alt' }, { title: 'F J: doubles', variant: 'double' }], moreMedium: [{ title: 'F J: rhythm', variant: 'rhythm' }] })),
      withTheory(theory('eyes', 'Eyes on the screen'), stage(['d', 'k'], 'D and K', 'Middle fingers. Keep your index fingers resting on F and J while you type.',
        { game: 'mole', mode: 'letters', goal: 30, title: 'Mole Patrol' })),
      checkpoint('Check', [theory('accuracy', 'Accuracy before speed'), review('F J D K review', 28), { kind: 'game', level: 'gate', game: 'meteor', mode: 'letters', goal: 35, title: 'Meteor Shield' }]),
      stage(['s', 'l'], 'S and L', 'Ring fingers. Only the finger that types should move.',
        { game: 'balloon', mode: 'letters', goal: 35, title: 'Balloon Pop' }),
      stage(['a', ';'], 'A and ;', 'Pinkies. They are the weakest fingers, so go gently and keep them curved.',
        { game: 'mole', mode: 'letters', goal: 40, title: 'Mole Patrol' }),
      checkpoint('Check', [review('Home row review', 32), boss('race', 'Home row race', { mode: 'letters', rival: 10 })]),
      withTheory(theory('reach', 'Reach, then return'), stage(['g', 'h'], 'G and H', 'Index fingers stretch one key toward the middle, then come straight back to F and J.',
        { game: 'meteor', mode: 'letters', goal: 40, title: 'Meteor Shield' })),
      checkpoint('Words', [
        { kind: 'words', level: 'medium', title: 'First words', count: 18 },
        { kind: 'words', level: 'hard', title: 'Home row words', count: 26 },
        { kind: 'game', level: 'gate', game: 'balloon', mode: 'words', goal: 15, title: 'Balloon Pop' },
      ]),
      checkpoint('Final', [test('Home row test'), boss('race', 'Home row final', { mode: 'words', rival: 12 })]),
    ],
  },
  {
    id: 'top', title: 'Top row', goal: 15,
    blurb: 'Reach up, then come home. Fingers return to the home row after every key.',
    stages: [
      withTheory(theory('toprow', 'Reaching up'), stage(['e', 'i'], 'E and I', 'Middle fingers reach up and slightly left: D → E, K → I.', { game: 'balloon', mode: 'letters', goal: 35, title: 'Balloon Pop' })),
      stage(['r', 'u'], 'R and U', 'Index fingers reach up: F → R, J → U.', { game: 'mole', mode: 'letters', goal: 35, title: 'Mole Patrol' }),
      checkpoint('Check', [review('E I R U review'), { kind: 'game', level: 'gate', game: 'meteor', mode: 'words', goal: 15, title: 'Meteor Shield' }]),
      stage(['t', 'y'], 'T and Y', 'Index fingers again, a longer reach up and toward the middle.', { game: 'balloon', mode: 'words', goal: 15, title: 'Balloon Pop' }),
      stage(['w', 'o'], 'W and O', 'Ring fingers reach up: S → W, L → O.', { game: 'mole', mode: 'letters', goal: 40, title: 'Mole Patrol' }),
      checkpoint('Check', [review('Top row review', 32), boss('race', 'Top row race', { mode: 'words', rival: 13 })]),
      stage(['q', 'p'], 'Q and P', 'Pinkies reach up. Keep the other fingers anchored on the home row.', { game: 'meteor', mode: 'letters', goal: 45, title: 'Meteor Shield' }),
      checkpoint('Words', [
        { kind: 'words', level: 'medium', title: 'Top row words', count: 22 },
        { kind: 'phrases', level: 'hard', title: 'Short phrases', count: 6 },
        { kind: 'game', level: 'gate', game: 'meteor', mode: 'words', goal: 20, title: 'Meteor Shield' },
      ]),
      checkpoint('Final', [test('Top row test'), boss('race', 'Top row final', { mode: 'words', rival: 15 })]),
    ],
  },
  {
    id: 'bottom', title: 'Bottom row', goal: 18,
    blurb: 'Curl down, then come home. After this unit you can type every letter.',
    stages: [
      withTheory(theory('bottomrow', 'Curling down + the full map'), stage(['v', 'm'], 'V and M', 'Index fingers curl down: F → V, J → M.', { game: 'balloon', mode: 'letters', goal: 40, title: 'Balloon Pop' })),
      stage(['c', ','], 'C and ,', 'Middle fingers curl down: D → C, K → comma.', { game: 'mole', mode: 'letters', goal: 40, title: 'Mole Patrol' }),
      checkpoint('Check', [review('V M C review'), { kind: 'game', level: 'gate', game: 'meteor', mode: 'words', goal: 20, title: 'Meteor Shield' }]),
      stage(['x', '.'], 'X and .', 'Ring fingers curl down. The period lives under your right ring finger.', { game: 'balloon', mode: 'words', goal: 18, title: 'Balloon Pop' }),
      stage(['b', 'n'], 'B and N', 'Index fingers reach down and toward the middle.', { game: 'mole', mode: 'words', goal: 15, title: 'Mole Patrol' }),
      checkpoint('Check', [review('Bottom row review', 32), boss('race', 'Bottom row race', { mode: 'words', rival: 16 })]),
      stage(['z', '/'], 'Z and /', 'Pinkies curl down. Z is a stretch, so move slowly and come back to A.', { game: 'meteor', mode: 'letters', goal: 50, title: 'Meteor Shield' }),
      checkpoint('Words', [
        { kind: 'words', level: 'medium', title: 'Every letter', count: 24 },
        { kind: 'phrases', level: 'hard', title: 'Phrases', count: 7 },
        { kind: 'game', level: 'gate', game: 'meteor', mode: 'words', goal: 25, title: 'Meteor Shield' },
      ]),
      checkpoint('Final', [test('Every letter test', 44), boss('race', 'Bottom row final', { mode: 'words', rival: 18 })]),
    ],
  },
  {
    id: 'caps', title: 'Capitals', goal: 18,
    blurb: 'Shift with the opposite hand: one pinky holds Shift while the other hand types the letter.',
    stages: [
      withTheory(theory('shift', 'Shift: the opposite-hand rule'), stage(['J', 'K', 'L', 'H', 'U', 'I', 'O', 'P', 'Y', 'N', 'M'], 'Left Shift', 'For capitals on the right side of the keyboard, hold Left Shift with your left pinky.',
        { game: 'balloon', mode: 'letters', goal: 35, title: 'Balloon Pop' }, { label: '⇧ J K L' })),
      stage(['F', 'D', 'S', 'A', 'G', 'R', 'E', 'W', 'Q', 'T', 'V', 'C', 'X', 'Z', 'B'], 'Right Shift', 'For capitals on the left side of the keyboard, hold Right Shift with your right pinky.',
        { game: 'mole', mode: 'letters', goal: 40, title: 'Mole Patrol' }, { label: 'A S D ⇧' }),
      checkpoint('Sentences', [
        { kind: 'sentences', level: 'medium', bank: 'SENTENCES', title: 'Sentences', count: 3 },
        { kind: 'sentences', level: 'hard', bank: 'SENTENCES', title: 'More sentences', count: 4 },
        { kind: 'game', level: 'gate', game: 'meteor', mode: 'words', goal: 25, title: 'Meteor Shield' },
      ]),
      checkpoint('Final', [test('Capitals test'), boss('race', 'Capitals final', { mode: 'sentences', rival: 18 })]),
    ],
  },
  {
    id: 'num', title: 'Numbers', goal: 14,
    blurb: 'The number row is a long reach. Go slowly and return to home row after each digit.',
    stages: [
      withTheory(theory('numbers', 'The number row'), stage(['1', '2', '3'], '1 2 3', 'Reach two rows up: pinky → 1, ring → 2, middle → 3.', { game: 'balloon', mode: 'letters', goal: 30, title: 'Balloon Pop' })),
      stage(['4', '5'], '4 and 5', 'Both belong to your left index finger.', { game: 'mole', mode: 'letters', goal: 30, title: 'Mole Patrol' }),
      checkpoint('Check', [review('1 to 5 review', 26)]),
      stage(['6', '7'], '6 and 7', 'Both belong to your right index finger.', { game: 'meteor', mode: 'letters', goal: 35, title: 'Meteor Shield' }),
      stage(['8', '9', '0'], '8 9 0', 'Middle → 8, ring → 9, pinky → 0.', { game: 'balloon', mode: 'letters', goal: 40, title: 'Balloon Pop' }),
      checkpoint('Final', [
        { kind: 'sentences', level: 'hard', bank: 'NUMBER_SENTENCES', title: 'Numbers in text', count: 4 },
        test('Numbers test', 34),
        boss('race', 'Numbers final', { mode: 'numbers', rival: 14 }),
      ]),
    ],
  },
  {
    id: 'punct', title: 'Punctuation', goal: 18,
    blurb: 'Quotes, questions and exclamations: the small keys that make writing sound like you.',
    stages: [
      withTheory(theory('symbols', 'Punctuation and symbols'), stage(["'", '"'], "' and \"", 'Right pinky, one key right of ;. Add Left Shift for the double quote.', { game: 'meteor', mode: 'words', goal: 20, title: 'Meteor Shield' })),
      stage(['?', '!'], '? and !', '? is Shift + /. ! is Shift + 1.', { game: 'balloon', mode: 'words', goal: 20, title: 'Balloon Pop' }),
      stage(['-', ':'], '- and :', 'Dash is a right pinky reach up. Colon is Shift + ;.', { game: 'mole', mode: 'words', goal: 18, title: 'Mole Patrol' }),
      checkpoint('Final', [
        { kind: 'sentences', level: 'hard', bank: 'PUNCT_SENTENCES', title: 'Dialogue', count: 5 },
        test('Punctuation test', 30),
        boss('race', 'Punctuation final', { mode: 'punct', rival: 18 }),
      ]),
    ],
  },
  {
    id: 'speed', title: 'Speed', goal: 25,
    blurb: 'Full paragraphs. Keep a steady rhythm, and let accuracy come first.',
    stages: [
      checkpoint('Set 1', [
        theory('speed', 'Building real speed'),
        { kind: 'paragraph', level: 'hard', p: 0, title: 'Patience' },
        { kind: 'paragraph', level: 'hard', p: 1, title: 'Lighthouse' },
        boss('race', 'Race at 22', { mode: 'paragraph', rival: 22 }),
      ]),
      checkpoint('Set 2', [
        { kind: 'paragraph', level: 'hard', p: 2, title: 'Garden' },
        { kind: 'paragraph', level: 'hard', p: 3, title: 'Market' },
        { kind: 'game', level: 'gate', game: 'meteor', mode: 'words', goal: 40, title: 'Meteor Shield' },
        boss('race', 'Race at 26', { mode: 'paragraph', rival: 26 }),
      ]),
      checkpoint('Set 3', [
        theory('health', 'Type for years: breaks + health'),
        { kind: 'paragraph', level: 'test', p: 4, title: 'Accuracy' },
        { kind: 'paragraph', level: 'test', p: 5, title: 'Night train' },
        boss('race', 'Race at 30', { mode: 'paragraph', rival: 30 }),
      ]),
    ],
  },
];

/* ---------- Build lessons with cumulative key sets ---------- */
export const units: Unit[] = [];
export const lessons: Lesson[] = [];
{
  const allowed = new Set([' ']);
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';

  UNITS.forEach((u, ui) => {
    const unit: Unit = { id: u.id, n: ui + 1, title: u.title, blurb: u.blurb, goal: u.goal, lessons: [], stages: [] };
    const unitKeys: string[] = [];
    const seen = new Set<string>();
    u.stages.forEach((st, si) => {
      const stg: Stage = { name: st.name, checkpoint: !!st.checkpoint, lessons: [] };
      let stageKeys: string[] = [];
      st.items.forEach((it) => {
        if (it.keys && it.kind === 'new' && !it.noIntro) it.keys.forEach((k) => { allowed.add(k); unitKeys.push(k); });
        if (it.keys) stageKeys = it.keys;
        const level = it.level || 'medium';
        const base = REQ[level];
        const req: Req = { acc: base.acc, reps: base.reps, wpm: base.wpm ? Math.max(4, Math.round(base.wpm * u.goal)) : 0 };
        let id = `${u.id}-${slug(it.title)}`;
        if (it.kind === 'game') id = `${u.id}-s${si + 1}-${it.level}-${it.game}`;
        while (seen.has(id)) id += '-b';
        seen.add(id);
        const L: Lesson = Object.assign({}, it, {
          id,
          unit,
          stage: stg,
          level,
          levelLabel: LEVEL_LABEL[level],
          req,
          index: lessons.length,
          num: lessons.length + 1,
          allowed: new Set(allowed),
          unitKeys: unitKeys.slice(),
          stageKeys: stageKeys.slice(),
          goalWpm: u.goal,
          label: it.label || '',
        });
        if (!L.label) L.label = L.kind === 'new' ? (L.keys || []).map((k) => k.toUpperCase()).join(' ') : L.title;
        stg.lessons.push(L);
        unit.lessons.push(L);
        lessons.push(L);
      });
      unit.stages.push(stg);
    });
    units.push(unit);
  });
}

/* ---------- Text generation ---------- */
const isLetter = (c: string) => /^[a-z]$/.test(c);
const isDigit = (c: string) => /^[0-9]$/.test(c);
const isUpper = (c: string) => /^[A-Z]$/.test(c);
const letterish = (c: string) => isLetter(c) || c === ';';

const group = (chars: string[], n: number) => { let s = ''; for (let i = 0; i < n; i++) s += pick(chars); return s; };
function mixGroup(focus: string[], other: string[], n: number, share = 0.55) {
  if (!other.length) return group(focus, n);
  let s = '';
  for (let i = 0; i < n; i++) s += Math.random() < share ? pick(focus) : pick(other);
  if (![...s].some((c) => focus.includes(c))) s = s.slice(0, -1) + pick(focus);
  return s;
}
function sample<T>(arr: T[], n: number): T[] {
  if (!arr.length) return [];
  const out: T[] = [];
  let bag: T[] = [];
  let guard = 0;
  while (out.length < n && guard++ < n * 10) {
    if (!bag.length) bag = shuffle(arr);
    const w = bag.pop() as T;
    if (w !== out[out.length - 1]) out.push(w);
  }
  return out;
}
/* Pick a key, leaning toward the ones you miss most. */
function weightedPicker(keys: string[]) {
  const w = keys.map((k) => 1 + store.missRate(k) * 12);
  const total = w.reduce((a, b) => a + b, 0);
  return () => {
    let r = Math.random() * total;
    for (let i = 0; i < keys.length; i++) { r -= w[i]; if (r <= 0) return keys[i]; }
    return keys[keys.length - 1];
  };
}
const lowerSet = (L: Lesson) => new Set([...L.allowed].filter(isLetter));
const wordPool = (L: Lesson) => W.pool(lowerSet(L));
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

function wordsFocused(L: Lesson, focus: string[], n: number) {
  const pool = wordPool(L);
  let pref = focus.length ? pool.filter((w) => focus.some((k) => w.includes(k))) : pool;
  if (pref.length < 6) pref = pool;
  const a = sample(pref, Math.ceil(n * 0.75));
  const b = sample(pool, n - a.length);
  return shuffle(a.concat(b));
}

function attach(p: string, L: Lesson) {
  const pool = wordPool(L);
  const w = pick(pool) || 'as';
  switch (p) {
    case "'": return pick(W.CONTRACTIONS.filter((c) => [...c].every((ch) => L.allowed.has(ch)))) || "it's";
    case '"': return `"${w}"`;
    case '-': return `${w}-${pick(pool) || 'a'}`;
    case '/': return `${w}/${pick(pool) || 'a'}`;
    default: return w + p;
  }
}

/* Split a key set into what can be drilled as letters and what has to ride on words. */
function split(keys: string[]) {
  const letters = keys.filter((c) => letterish(c) || isDigit(c));
  const punct = keys.filter((c) => !letters.includes(c) && !isUpper(c));
  const caps = keys.filter(isUpper);
  return { letters, punct, caps };
}
// Older keys of the same family, to mix with the new ones.
function olderKeys(L: Lesson, keys: string[]) {
  const digits = keys.length && keys.every(isDigit);
  return [...L.allowed].filter((c) => !keys.includes(c) && (digits ? isDigit(c) : letterish(c)));
}

/* Basic: only the new keys, lots of repetition. */
function genBasic(L: Lesson) {
  const nk = L.keys || [];
  const { letters, punct, caps } = split(nk);
  if (caps.length) return genCapsDrill(L, caps, 'basic');
  const g: string[] = [];
  if (letters.length) {
    if (L.variant === 'alt') {
      // switch hands every key: fjfj jfjf
      const [a, b] = letters;
      for (let i = 0; i < 22; i++) g.push(pick([`${a}${b}`, `${b}${a}`, `${a}${b}${a}`, `${b}${a}${b}`, `${a}${b}${a}${b}`, `${b}${a}${b}${a}`]));
    } else if (L.variant === 'double') {
      const [a, b] = letters;
      for (let i = 0; i < 22; i++) g.push(pick([`${a}${a}`, `${b}${b}`, `${a}${a}${b}${b}`, `${b}${b}${a}${a}`, `${a}${b}${b}${a}`, `${b}${a}${a}${b}`, `${a}${a}${a}`, `${b}${b}${b}`]));
    } else {
      for (let r = 0; r < 3; r++) letters.forEach((k) => g.push(k.repeat(3)));
      for (let i = 0; i < 16; i++) g.push(group(letters, randInt(2, 4)));
    }
  }
  punct.forEach((p) => {
    if (!info(p).shift) g.push(p.repeat(3));
    for (let i = 0; i < (letters.length ? 5 : 10); i++) g.push(attach(p, L));
  });
  // keep the warm-up repeats at the start, shuffle the rest
  const head = L.variant ? 0 : letters.length * 3;
  return g.slice(0, head).concat(shuffle(g.slice(head))).join(' ');
}

/* Medium + hard practice for a stage's keys. */
function genPractice(L: Lesson) {
  const keys = L.focus || L.stageKeys;
  const { letters, punct, caps } = split(keys);
  const hard = L.level === 'hard';
  if (caps.length) return genCapsDrill(L, caps, L.level);
  const g: string[] = [];
  if (letters.length) {
    const older = olderKeys(L, letters);
    const digits = letters.every(isDigit);
    if (L.variant === 'rhythm' || !older.length) {
      // nothing older to mix with yet (F and J): longer groups, steady rhythm
      const n = hard ? 32 : 26;
      for (let i = 0; i < n; i++) g.push(group(letters, hard ? randInt(4, 7) : randInt(3, 5)));
    } else {
      const n = hard ? 18 : 20;
      for (let i = 0; i < n; i++) g.push(mixGroup(letters, older, hard ? randInt(4, 6) : randInt(3, 5), hard ? 0.5 : 0.6));
      if (!digits) {
        const ws = wordPool(L).filter((w) => letters.some((k) => w.includes(k)));
        if (ws.length >= 4) sample(ws, Math.min(hard ? 16 : 6, ws.length)).forEach((w) => g.push(w));
      } else if (hard) {
        const pool = wordPool(L);
        for (let i = 0; i < 6; i++) g.push(`${pick(pool) || 'at'} ${mixGroup(letters, older, randInt(2, 4))}`);
      }
    }
  }
  punct.forEach((p) => { for (let i = 0; i < (hard ? 10 : 7); i++) g.push(attach(p, L)); });
  if (punct.length && hard) {
    const bank = W.PUNCT_SENTENCES.filter((s) => [...s].every((ch) => L.allowed.has(ch)) && punct.some((p) => s.includes(p)));
    sample(bank, Math.min(2, bank.length)).forEach((s) => g.push(s));
  }
  return shuffle(g).join(' ');
}

function genCapsDrill(L: Lesson, capsKeys: string[], level: string) {
  const g: string[] = [];
  const pool = wordPool(L).filter((w) => capsKeys.includes(w[0].toUpperCase()));
  if (level === 'basic') {
    shuffle(capsKeys).slice(0, 8).forEach((K) => g.push(K + K.toLowerCase().repeat(2)));
    sample(pool, 14).forEach((w) => g.push(cap(w)));
    return g.join(' ');
  }
  const all = wordPool(L);
  const n = level === 'hard' ? 30 : 22;
  sample(pool, Math.ceil(n * 0.6)).forEach((w) => g.push(cap(w)));
  sample(all, Math.floor(n * 0.4)).forEach((w) => g.push(w));
  return shuffle(g).join(' ');
}

/* Review + tests: everything learned so far, leaning on your weakest keys. */
function genReview(L: Lesson) {
  const n = L.count || 30;
  const lettersAll = [...L.allowed].filter(letterish);
  const digitsAll = [...L.allowed].filter(isDigit);
  const capsAll = [...L.allowed].filter(isUpper);
  const unitLetters = L.unitKeys.filter((c) => letterish(c) || isDigit(c));
  const focus = unitLetters.length ? unitLetters : lettersAll;
  const pickKey = weightedPicker(focus);
  const pool = wordPool(L);
  const g: string[] = [];
  const wordShare = pool.length >= 15 ? (L.level === 'test' ? 0.6 : 0.5) : 0;
  for (let i = 0; i < n; i++) {
    if (Math.random() < wordShare) {
      // prefer words that contain one of your weak keys
      const k = pickKey();
      const ws = pool.filter((w) => w.includes(k));
      let w = pick(ws.length ? ws : pool);
      if (capsAll.length && Math.random() < 0.35) w = cap(w);
      g.push(w);
    } else {
      const len = randInt(3, L.level === 'test' ? 6 : 5);
      let s = '';
      for (let j = 0; j < len; j++) s += Math.random() < 0.7 ? pickKey() : pick(digitsAll.length && focus.every(isDigit) ? digitsAll : lettersAll);
      g.push(s);
    }
  }
  // punctuation units: sprinkle the unit's marks onto words
  const punct = L.unitKeys.filter((c) => !letterish(c) && !isDigit(c) && !isUpper(c));
  if (punct.length) for (let i = 0; i < Math.round(n / 4); i++) g[randInt(0, g.length - 1)] = attach(pick(punct), L);
  return g.join(' ');
}

function genWords(L: Lesson) {
  const focus = L.unitKeys.filter(isLetter);
  const ws = wordsFocused(L, focus, L.count || 14);
  if (ws.length < 4) return genReview(L);
  return ws.join(' ');
}

function genPhrases(L: Lesson) {
  const pool = wordPool(L);
  const punct = L.allowed.has(',') && L.allowed.has('.');
  const out: string[] = [];
  for (let i = 0; i < (L.count || 4); i++) {
    const words = sample(pool, randInt(4, 6));
    if (punct && words.length > 3 && Math.random() < 0.5) words[1] += ',';
    out.push(words.join(' ') + (punct ? '.' : ''));
  }
  return out.join(' ');
}

function genSentences(L: Lesson) {
  const bank = W[L.bank || 'SENTENCES'].filter((s) => [...s].every((ch) => L.allowed.has(ch)));
  if (!bank.length) return genPhrases(L);
  return sample(bank, Math.min(L.count || 3, bank.length)).join(' ');
}

export function text(L: Lesson) {
  switch (L.kind) {
    case 'new': return genBasic(L);
    case 'practice': return genPractice(L);
    case 'review': case 'test': return genReview(L);
    case 'words': return genWords(L);
    case 'phrases': return genPhrases(L);
    case 'sentences': return genSentences(L);
    case 'paragraph': return W.PARAGRAPHS[L.p as number] || W.PARAGRAPHS[0];
    default: return '';
  }
}

/* Text for a race against the rival. */
export function raceText(L: Lesson) {
  switch (L.mode) {
    case 'letters': return genReview(Object.assign({}, L, { level: 'test', count: 26 }));
    case 'sentences': return sample(W.SENTENCES, 3).join(' ');
    case 'numbers': return sample(W.NUMBER_SENTENCES, 3).join(' ');
    case 'punct': return sample(W.PUNCT_SENTENCES, 4).join(' ');
    case 'paragraph': return pick(W.PARAGRAPHS);
    default: {
      const ws = wordsFocused(L, L.unitKeys.filter(isLetter), 28);
      return ws.length >= 8 ? ws.join(' ') : genReview(Object.assign({}, L, { level: 'test', count: 28 }));
    }
  }
}

/* ---------- Games inside the lesson path ---------- */
export interface GameConfig {
  game: string; mode: string; chars: string[]; words: string[]; goal: number; req?: Req;
  rival?: number; text: (() => string) | null; lesson?: Lesson; key: string; setId?: string; setLabel?: string;
}
export function gameConfig(L: Lesson): GameConfig {
  // The gate game drills this stage's keys hardest, then the rest of the unit, then everything older.
  const typeable = (c: string) => c.length === 1 && c !== ' ' && (letterish(c) || isDigit(c) || isUpper(c));
  const stageK = L.stageKeys.filter(typeable);
  const unitK = L.unitKeys.filter((c) => typeable(c) && !stageK.includes(c));
  const digits = (stageK.length ? stageK : unitK).every(isDigit);
  const older = [...L.allowed].filter((c) => (digits ? isDigit(c) : letterish(c)) && !stageK.includes(c) && !unitK.includes(c));
  let chars = stageK.concat(stageK, stageK, unitK, unitK, older);
  if (!chars.length) chars = [...L.allowed].filter(letterish);
  return {
    game: L.game as string, mode: L.mode as string, chars, words: wordPool(L), goal: L.goal || 0, req: L.req,
    rival: L.rival, text: L.game === 'race' ? () => raceText(L) : null, key: L.id,
  };
}

/* ---------- Progress helpers ---------- */
export const cleanRuns = (L: Lesson) => { const r = store.lesson(L.id); return r ? r.clean || 0 : 0; };
export const passed = (L: Lesson) => cleanRuns(L) >= L.req.reps;
export const isUnlocked = (L: Lesson) => !!L.free || store.settings().unlockAll || L.index === 0 || passed(L) || passed(lessons[L.index - 1]);
export function current() { return lessons.find((x) => !passed(x)) || lessons[lessons.length - 1]; }
export const route = (L: Lesson) => (L.kind === 'game' ? `/play/${L.id}` : `/lesson/${L.id}`);

/* ---------- Free "weak keys" revision (not part of the path) ---------- */
export function weakLesson(): Lesson {
  const base = current();
  const weakL: Lesson = Object.assign({}, base, {
    id: 'weak', kind: 'review', level: 'review', levelLabel: 'Revision', title: 'Weak keys revision', label: 'Weak keys',
    count: 34, req: { acc: 96, wpm: 0, reps: 1 }, free: true, index: -1,
    unitKeys: [...base.allowed].filter((c) => c !== ' ').sort((a, b) => store.missRate(b) - store.missRate(a)).slice(0, 8),
  });
  if (!weakL.unitKeys.length) weakL.unitKeys = ['f', 'j'];
  return weakL;
}

export const byId = (id: string | undefined): Lesson | null => (id === 'weak' ? weakLesson() : lessons.find((L) => L.id === id) || null);
export const next = (L: Lesson): Lesson | null => (L.free ? null : lessons[L.index + 1] || null);

/* One readable line: what you need to pass this lesson. */
export function reqText(L: Lesson) {
  if (L.kind === 'theory') return 'Read the chapter, then get every quiz question right';
  if (L.kind === 'game') {
    const goal = L.game === 'race' ? `Beat the ${L.rival} wpm rival` : GAME_GOAL_TEXT[L.game as string](L.goal as number);
    return `${goal} with ${L.req.acc}%+ accuracy`;
  }
  const parts = [`${L.req.acc}%+ accuracy`];
  if (L.req.wpm) parts.push(`${L.req.wpm}+ wpm`);
  if (L.req.reps > 1) parts.push(`${L.req.reps} clean runs`);
  return parts.join(' · ');
}
