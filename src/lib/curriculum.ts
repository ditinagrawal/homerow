/* The lesson path (port of curriculum.js). Every new key pair is a stage: Basic → Medium → Hard → a gate game
   you must win → Final. Unit tests and boss races sit between stages so earlier keys keep coming back.
   Text is generated fresh on every attempt, and it adapts: Medium, Hard, the gate game and the Final lean on the
   older keys you have been missing lately, and Hard draws a random twist every attempt. */
import { pick, randInt, shuffle } from './util';
import { store } from './store';
import { words as W, type SentenceBank } from './words';
import { FINGER, info } from './keyboard';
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
  /* Final exams: this many mistakes ends the run. */
  strikes?: number;
  /* Final exams: no on-screen keyboard, hand guide or finger hints. */
  blind?: boolean;
  /* Builds the lesson id instead of the title (so renaming a lesson keeps its progress). */
  idTitle?: string;
}

/* A stretch of the lesson text that must be typed while a key is held down (anchor drills). */
export interface Anchor { from: number; to: number; key: string }
/* Hard lessons draw one of these at random on every attempt (never the same one twice in a row). */
export type Twist = 'anchor' | 'pacer' | 'fog' | 'slip';
export const TWISTS: Record<Twist, { name: string; blurb: string }> = {
  anchor: { name: 'Anchor hold', blurb: 'hold a home key down while you type' },
  pacer: { name: 'Pacer', blurb: 'a ghost chases your cursor; if it catches you, the run ends' },
  fog: { name: 'Fog', blurb: 'you only see the next few letters, no reading ahead' },
  slip: { name: 'One slip', blurb: 'a single mistake ends the run' },
};
export interface Built {
  text: string;
  anchors: Anchor[];
  twist?: Twist;
  /* Pacer: the ghost's speed in wpm. */
  pacer?: number;
  /* Fog: how many letters you can see, counting the current one. */
  fog?: number;
  /* Older keys you have been missing, which this text leans on. */
  tuned: string[];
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
  twist: { acc: 95, wpm: 0.5, reps: 2 },  // a stage's Hard lesson: the random twist (pacer, one slip…) is the extra bar
  final: { acc: 96, wpm: 0.7, reps: 1 },  // plus 3 strikes and no keyboard
  review: { acc: 96, wpm: 0.8, reps: 1 },
  test: { acc: 97, wpm: 1, reps: 1 },
  gate: { acc: 92, reps: 1 },
  boss: { acc: 95, reps: 1 },
  theory: { acc: 0, reps: 1 },
};
const LEVEL_LABEL: Record<string, string> = { theory: 'Theory', basic: 'Basic', medium: 'Medium', hard: 'Hard', final: 'Final', review: 'Review', test: 'Unit test', gate: 'Test game', boss: 'Boss' };

/* The home row. In Lava Row these keys are lava. */
export const HOME_ROW = 'asdfghjkl;';

/* ---------- Spec helpers ---------- */
interface StageExtra {
  label?: string;
  /* Medium: how the new keys meet the old ones. 'alt' = switch hands (F J, nothing older yet); 'reach' = reach-and-return from home. */
  medium?: { title: string; variant?: string };
  /* Hard: a different name (the twist is random either way). */
  hard?: { title: string };
  noFinal?: boolean;
}
/* A full stage for a set of new keys. Every step is a different kind of hard:
   Basic (only the new keys) → Medium (with the old keys) → Hard (a random twist every attempt) → Test (a game you
   must win) → Final (no keyboard, 3 strikes and you're out). After the final, the keys are yours. */
function stage(keys: string[], title: string, tip: string, game: Partial<ItemSpec>, extra: StageExtra = {}): StageSpec {
  const name = extra.label || keys.map((k) => k.toUpperCase()).join(' ');
  const medium = extra.medium || { title: 'with old keys' };
  // ids stay on the old 'anchor hold' name so earlier progress still counts
  const hard = extra.hard ? { title: extra.hard.title, idTitle: undefined } : { title: 'twist', idTitle: `${name}: anchor hold` };
  const items: ItemSpec[] = [
    { kind: 'new', level: 'basic', keys, title, tip, label: extra.label },
    { kind: 'practice', level: 'medium', focus: keys, title: `${name}: ${medium.title}`, variant: medium.variant },
    { kind: 'practice', level: 'hard', focus: keys, title: `${name}: ${hard.title}`, idTitle: hard.idTitle },
    Object.assign({ kind: 'game', level: 'gate', title: '' }, game),
  ];
  if (!extra.noFinal) items.push({ kind: 'final', level: 'final', focus: keys, title: `${name} final`, count: 22, strikes: 3, blind: true });
  return { name, items };
}
const REACH = { title: 'reach and return', variant: 'reach' };
// A checkpoint between stages: review everything so far, sometimes followed by a game.
const checkpoint = (name: string, items: ItemSpec[]): StageSpec => ({ name, checkpoint: true, items });
const test = (title: string, n = 40): ItemSpec => ({ kind: 'test', level: 'test', title, count: n });
const boss = (game: string, title: string, more: Partial<ItemSpec> = {}): ItemSpec => Object.assign({ kind: 'game', level: 'boss', game, title }, more);
// A theory chapter: slides with animations, then a short quiz. Content lives in content/theory.ts.
const theory = (chapter: string, title: string): ItemSpec => ({ kind: 'theory', level: 'theory', chapter, title });
// Put a theory chapter at the very start of a stage.
const withTheory = (t: ItemSpec, st: StageSpec) => Object.assign(st, { items: [t].concat(st.items) });

const UNITS: UnitSpec[] = [
  {
    id: 'home', title: 'Home row', goal: 12,
    blurb: 'Where your fingers live. Every pair goes Basic → Medium → Hard → Test → Final, and each step is harder than the last.',
    stages: [
      checkpoint('Start', [theory('start', 'Welcome + how to sit')]),
      withTheory(theory('homebase', 'Home row: where fingers live'), stage(['f', 'j'], 'F and J', 'Rest your left fingers on A S D F and your right fingers on J K L ;. Feel the small bumps on F and J — that is home base. Your index fingers never leave them for long.',
        { game: 'balloon', mode: 'letters', goal: 30, title: 'Balloon Pop' }, { medium: { title: 'switch hands', variant: 'alt' } })),
      stage(['d', 'k'], 'D and K', 'Middle fingers. Keep your index fingers resting on F and J while you type.',
        { game: 'mole', mode: 'letters', goal: 30, title: 'Mole Patrol' }),
      stage(['s', 'l'], 'S and L', 'Ring fingers. Only the finger that types should move.',
        { game: 'meteor', mode: 'letters', goal: 35, title: 'Meteor Shield' }),
      stage(['a', ';'], 'A and ;', 'Pinkies. They are the weakest fingers, so go gently and keep them curved. The anchor drill will keep your hand from sliding.',
        { game: 'balloon', mode: 'letters', goal: 40, title: 'Balloon Pop' }),
      withTheory(theory('reachfirst', 'Reach, then return'), stage(['g', 'h'], 'G and H', 'Index fingers stretch one key toward the middle, then come straight back to F and J.',
        { game: 'mole', mode: 'letters', goal: 40, title: 'Mole Patrol' }, { medium: REACH })),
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
    blurb: 'Reach up without touching home. Every test game is Lava Row: press a home key by accident and you get burned.',
    stages: [
      withTheory(theory('toprow', 'Reaching up'), stage(['e', 'i'], 'E and I', 'Middle fingers lift, then reach up and slightly left: D → E, K → I. Lift first so D and K are not pressed on the way.',
        { game: 'lava', mode: 'letters', goal: 30, title: 'Lava Row' }, { medium: REACH })),
      stage(['r', 'u'], 'R and U', 'Index fingers reach up: F → R, J → U. Float your hand; never push down on the home keys.',
        { game: 'lava', mode: 'letters', goal: 35, title: 'Lava Row' }, { medium: REACH }),
      stage(['t', 'y'], 'T and Y', 'Index fingers again, a longer reach up and toward the middle.',
        { game: 'lava', mode: 'letters', goal: 35, title: 'Lava Row' }, { medium: REACH }),
      stage(['w', 'o'], 'W and O', 'Ring fingers reach up: S → W, L → O. Keep the other fingers hovering, not pressing.',
        { game: 'lava', mode: 'words', goal: 15, title: 'Lava Row' }, { medium: REACH }),
      stage(['q', 'p'], 'Q and P', 'Pinkies reach up. The anchor drill keeps the rest of your hand on the home row.',
        { game: 'lava', mode: 'words', goal: 18, title: 'Lava Row' }, { medium: REACH }),
      checkpoint('Words', [
        { kind: 'words', level: 'medium', title: 'Top row words', count: 22 },
        { kind: 'phrases', level: 'hard', title: 'Short phrases', count: 6 },
        { kind: 'game', level: 'gate', game: 'lava', mode: 'words', goal: 22, title: 'Lava Row' },
      ]),
      checkpoint('Final', [test('Top row test'), boss('race', 'Top row final', { mode: 'words', rival: 15 })]),
    ],
  },
  {
    id: 'bottom', title: 'Bottom row', goal: 18,
    blurb: 'Curl down, then come home. After this unit you can type every letter.',
    stages: [
      // the bottom row gets a lecture for the movement itself, then one up close for every pair
      withTheory(theory('bottomrow', 'How the bottom row works'), withTheory(theory('keysVM', 'V and M up close'), stage(['v', 'm'], 'V and M', 'Index fingers curl in: F → V and J → M, each half a key to the right. Your hand stays on the home row.',
        { game: 'lava', mode: 'letters', goal: 35, title: 'Lava Row' }, { medium: REACH }))),
      withTheory(theory('keysCComma', 'C and comma up close'), stage(['c', ','], 'C and ,', 'Middle fingers curl in: D → C and K → comma. Keep your index fingers on F and J.', { game: 'mole', mode: 'letters', goal: 40, title: 'Mole Patrol' }, { medium: REACH })),
      withTheory(theory('keysXPeriod', 'X and period up close'), stage(['x', '.'], 'X and .', 'Ring fingers curl in: S → X and L → period. The middle fingers stay on D and K.', { game: 'lava', mode: 'letters', goal: 40, title: 'Lava Row' }, { medium: REACH })),
      withTheory(theory('keysBN', 'B and N up close'), stage(['b', 'n'], 'B and N', 'B is the left index, a long reach right of F. N is the right index, half a key left of J.', { game: 'balloon', mode: 'words', goal: 15, title: 'Balloon Pop' }, { medium: REACH })),
      withTheory(theory('keysZSlash', 'Z and slash up close'), stage(['z', '/'], 'Z and /', 'Pinkies curl in: A → Z and ; → slash. Keep the ring fingers on S and L.', { game: 'lava', mode: 'letters', goal: 45, title: 'Lava Row' }, { medium: REACH })),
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
        { game: 'balloon', mode: 'letters', goal: 35, title: 'Balloon Pop' }, { label: '⇧ J K L', medium: { title: 'mixed case' }, hard: { title: 'speed' } })),
      stage(['F', 'D', 'S', 'A', 'G', 'R', 'E', 'W', 'Q', 'T', 'V', 'C', 'X', 'Z', 'B'], 'Right Shift', 'For capitals on the left side of the keyboard, hold Right Shift with your right pinky.',
        { game: 'mole', mode: 'letters', goal: 40, title: 'Mole Patrol' }, { label: 'A S D ⇧', medium: { title: 'mixed case' }, hard: { title: 'speed' } }),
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
    blurb: 'The number row is a long reach. Hold an anchor key while you reach so your hand stays home.',
    stages: [
      withTheory(theory('numbers', 'The number row'), stage(['1', '2', '3'], '1 2 3', 'Reach two rows up: pinky → 1, ring → 2, middle → 3.', { game: 'balloon', mode: 'letters', goal: 30, title: 'Balloon Pop' })),
      stage(['4', '5'], '4 and 5', 'Both belong to your left index finger.', { game: 'mole', mode: 'letters', goal: 30, title: 'Mole Patrol' }),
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
      withTheory(theory('symbols', 'Punctuation and symbols'), stage(["'", '"'], "' and \"", 'Right pinky, one key right of ;. Add Left Shift for the double quote.', { game: 'meteor', mode: 'words', goal: 20, title: 'Meteor Shield' }, { hard: { title: 'in sentences' } })),
      stage(['?', '!'], '? and !', '? is Shift + /. ! is Shift + 1.', { game: 'balloon', mode: 'words', goal: 20, title: 'Balloon Pop' }, { hard: { title: 'in sentences' } }),
      stage(['-', ':'], '- and :', 'Dash is a right pinky reach up. Colon is Shift + ;.', { game: 'mole', mode: 'words', goal: 18, title: 'Mole Patrol' }, { hard: { title: 'in sentences' } }),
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

/* A stage's Hard lesson, which gets a random twist every attempt. */
export const isTwisty = (L: Pick<ItemSpec, 'kind' | 'level'>) => L.kind === 'practice' && L.level === 'hard';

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
    u.stages.forEach((st) => {
      const stg: Stage = { name: st.name, checkpoint: !!st.checkpoint, lessons: [] };
      let stageKeys: string[] = [];
      st.items.forEach((it) => {
        if (it.keys && it.kind === 'new' && !it.noIntro) it.keys.forEach((k) => { allowed.add(k); unitKeys.push(k); });
        if (it.keys) stageKeys = it.keys;
        const level = it.level || 'medium';
        const base = REQ[isTwisty(it) ? 'twist' : level];
        const req: Req = { acc: base.acc, reps: base.reps, wpm: base.wpm ? Math.max(4, Math.round(base.wpm * u.goal)) : 0 };
        let id = `${u.id}-${slug(it.idTitle || it.title)}`;
        // games are named after their stage, so reordering stages never hands a record to a different game
        if (it.kind === 'game') id = `${u.id}-${slug(st.name)}-${it.level}-${it.game}`;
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
/* New keys mixed with older ones. The older keys you miss most come up most. */
function mixGroup(focus: string[], other: string[], n: number, share = 0.55) {
  if (!other.length) return group(focus, n);
  const pickOther = weightedPicker(other);
  let s = '';
  for (let i = 0; i < n; i++) s += Math.random() < share ? pick(focus) : pickOther();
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
/* Pick a key at random. Your weak keys (if any of these are) come up a bit more often; the rest are even. */
function weightedPicker(keys: string[]) {
  const weak = new Set(weakKeys(keys));
  const w = keys.map((k) => (weak.has(k) ? 2.5 : 1));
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

/* ---------- Adapting to you ---------- */
/* The keys among `keys` that your stats say are clearly weak, worst first (same ranking as the Progress page).
   Often none: then the lesson is a plain random mix. */
export function weakKeys(keys: string[], n = 2) {
  return store.trickyKeys().filter((t) => t.weak && keys.includes(t.ch)).slice(0, n).map((t) => t.ch);
}
/* Short groups that pair a weak old key with the new keys (a e a, ;i;i), so the weak key gets fixed
   in the new context instead of in isolation. */
function weakDrills(nk: string[], weak: string[], n: number) {
  const g: string[] = [];
  for (let i = 0; i < n && weak.length && nk.length; i++) {
    const w = weak[i % weak.length];
    const k = pick(nk);
    g.push(pick([`${w}${k}${w}`, `${k}${w}${k}${w}`, `${w}${w}${k}`, `${w}${k}${k}${w}`, `${k}${w}${w}${k}`]));
  }
  return g;
}
/* The older keys this lesson leans on because you have been missing them: what "tuned to you" shows.
   Medium, Hard and the Final use the keys before this stage; the gate game uses everything it can drop. */
export function tunedFor(L: Lesson): string[] {
  if (L.free) return [];
  if (L.kind === 'practice' || L.kind === 'final') {
    const { letters, caps } = split(L.focus || L.stageKeys);
    if (caps.length || !letters.length) return [];
    return weakKeys(olderKeys(L, letters));
  }
  if (L.kind === 'game' && L.level === 'gate') { const k = gameKeys(L); return weakKeys(k.unitK.concat(k.older)); }
  return [];
}
/* Your weakest keys over everything learned so far: what the next stage will lean on. */
export function weakestSoFar(L: Lesson, n = 3) {
  return weakKeys([...L.allowed].filter((c) => letterish(c) || isDigit(c)), n);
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
    if (L.variant === 'alt' && letters.length === 2) {
      // F J: switch hands on every key, then longer runs with a steady rhythm
      const [a, b] = letters;
      for (let i = 0; i < 14; i++) g.push(pick([`${a}${b}${a}`, `${b}${a}${b}`, `${a}${b}${a}${b}`, `${b}${a}${b}${a}`, `${a}${b}${b}${a}`, `${b}${a}${a}${b}`]));
      for (let i = 0; i < 12; i++) g.push(group(letters, randInt(4, 6)));
    } else if (L.variant === 'rhythm' || !older.length) {
      // nothing older to mix with yet (F and J): longer groups, steady rhythm
      const n = hard ? 32 : 26;
      for (let i = 0; i < n; i++) g.push(group(letters, hard ? randInt(4, 7) : randInt(3, 5)));
    } else {
      const n = hard ? 18 : 20;
      if (L.variant === 'reach') {
        // reach and return: leave home, tap the new key, land back on home (ded kik frf)
        const homes = letters.filter((k) => homeOf(k) && homeOf(k) !== k && L.allowed.has(homeOf(k)));
        homes.forEach((k) => g.push(`${homeOf(k)}${k}${homeOf(k)}`));
        for (let i = 0; i < 10 && homes.length; i++) {
          const k = pick(homes);
          const h = homeOf(k);
          g.push(pick([`${h}${k}${h}`, `${h}${k}${h}${k}`, `${k}${h}${k}`, `${h}${h}${k}${h}`]));
        }
      }
      if (L.variant === 'reach') g.push(...columnDrills(L, letters));
      for (let i = 0; i < n; i++) g.push(mixGroup(letters, older, hard ? randInt(4, 6) : randInt(3, 5), hard ? 0.5 : 0.6));
      // the old keys you keep missing, drilled right next to the new ones
      const weak = tunedFor(L);
      g.push(...weakDrills(letters, weak, weak.length ? (hard ? 3 : 4) : 0));
      if (!digits) {
        const ws = wordPool(L).filter((w) => letters.some((k) => w.includes(k)));
        const m = Math.min(hard ? 16 : 6, ws.length);
        if (ws.length >= 4) leanWords(ws, weak, m).forEach((w) => g.push(w));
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
  // reach drills start with one slow reach per new key, then everything is mixed
  const head = L.variant === 'reach' ? letters.filter((k) => homeOf(k) && homeOf(k) !== k && L.allowed.has(homeOf(k))).length : 0;
  return g.slice(0, head).concat(shuffle(g.slice(head))).join(' ');
}

/* n random words from ws, about a third of them carrying a weak key (if you have any). */
function leanWords(ws: string[], weak: string[], n: number) {
  const hit = weak.length ? ws.filter((w) => weak.some((k) => w.includes(k))) : [];
  const a = hit.length >= 3 ? sample(hit, Math.ceil(n / 3)) : [];
  return a.concat(sample(ws.filter((w) => !a.includes(w)), n - a.length));
}

/* Each finger's column, top to bottom (the index fingers have two). */
const COLUMNS = ['qaz', 'wsx', 'edc', 'rfv', 'tgb', 'yhn', 'ujm', 'ik,', 'ol.', 'p;/'];
/* Keys that are easy to mix up: same-finger neighbours on the bottom row, and B / N across the middle. */
const CONFUSABLE = [['v', 'b'], ['n', 'm'], ['b', 'n']];
/* Once a column is complete (r f v), run the finger up and down it so it learns the whole column it owns,
   and pit easily confused keys against each other (vbv, nmn, bnb). */
function columnDrills(L: Lesson, letters: string[]) {
  const g: string[] = [];
  COLUMNS.filter((c) => letters.some((k) => c.includes(k) && homeOf(k) !== k) && [...c].every((ch) => L.allowed.has(ch)))
    .forEach((c) => { const r = [...c].reverse().join(''); g.push(c, r, `${c}${r.slice(1)}`); });
  CONFUSABLE.filter(([a, b]) => (letters.includes(a) || letters.includes(b)) && L.allowed.has(a) && L.allowed.has(b))
    .forEach(([a, b]) => g.push(`${a}${b}${a}`, `${b}${a}${b}`));
  return g;
}

/* The home key a finger rests on (d for e and c, j for u, y, m…). */
const HOME_OF: Record<string, string> = { lp: 'a', lr: 's', lm: 'd', li: 'f', ri: 'j', rm: 'k', rr: 'l', rp: ';' };
function homeOf(k: string) { return HOME_OF[FINGER[k] as string] || ''; }

/* Pick the anchors for one attempt: random home-row keys you have already learned, a different finger each time,
   so every finger learns to stay put while its neighbours move. Prefers keys that are not this stage's new keys
   (those need typing), and makes sure every new key can be typed under at least one of the anchors. */
function pickAnchors(L: Lesson, newKeys: string[]) {
  // where each finger rests (G and H are reaches, not resting keys)
  const learned = [...'asdfjkl;'].filter((c) => L.allowed.has(c));
  const usable = learned.filter((a) => newKeys.some((k) => FINGER[k] !== FINGER[a])); // leaves a new key to type
  const others = usable.filter((a) => !newKeys.includes(a));
  const pool = others.length >= 3 ? others : usable;
  const want = Math.min(pool.length >= 4 ? 3 : 2, pool.length);
  let best: string[] = [];
  for (let tries = 0; tries < 30; tries++) {
    const pick: string[] = [];
    for (const a of shuffle(pool)) {
      if (pick.length >= want) break;
      if (pick.some((b) => FINGER[b] === FINGER[a])) continue; // a new finger each time
      pick.push(a);
    }
    const covered = newKeys.every((k) => pick.some((a) => FINGER[a] !== FINGER[k]));
    // every new key must get typed somewhere
    if (covered && pick.length === want) return pick;
    if (covered && pick.length > best.length) best = pick;
  }
  return best.length ? best : pool.slice(0, want);
}

/* Hard twist: anchor hold. Hold a home key down while you type, then the anchor moves to another one. The held key
   pins that finger (and your hand) to the home row, so only the finger that types can move. Which keys you hold
   is random on every attempt. Keys that belong to the held finger are left out (it is busy). */
function genAnchor(L: Lesson): Built {
  const keys = L.focus || L.stageKeys;
  const { letters } = split(keys);
  if (!letters.length) return { text: genPractice(Object.assign({}, L, { variant: undefined })), anchors: [], tuned: [] };
  const digits = letters.every(isDigit);
  const family = [...L.allowed].filter((c) => (digits ? isDigit(c) : letterish(c)));
  const pool = digits ? [] : wordPool(L);
  const chosen = pickAnchors(L, letters);
  const weak = tunedFor(L);
  const groups = chosen.length >= 3 ? 9 : 13; // about the same length whether the anchor moves once or twice
  const segs: { key: string; text: string }[] = [];
  for (const anchor of chosen) {
    const busy = FINGER[anchor];
    const ok = (c: string) => FINGER[c] !== busy;
    const nk = letters.filter(ok);
    if (!nk.length) continue;
    const older = family.filter((c) => ok(c) && !letters.includes(c));
    const g: string[] = [];
    for (let i = 0; i < groups; i++) g.push(mixGroup(nk, older, randInt(3, 5), older.length ? 0.55 : 1));
    g.push(...weakDrills(nk, weak.filter(ok), 2));
    const ws = pool.filter((w) => [...w].every(ok) && nk.some((k) => w.includes(k)));
    if (ws.length >= 3) leanWords(ws, weak.filter(ok), Math.min(chosen.length >= 3 ? 4 : 5, ws.length)).forEach((w) => g.push(w));
    segs.push({ key: anchor, text: shuffle(g).join(' ') });
  }
  const anchors: Anchor[] = [];
  let text = '';
  segs.forEach((sg, i) => {
    if (i) text += ' ';
    anchors.push({ from: text.length, to: text.length + sg.text.length, key: sg.key });
    text += sg.text;
  });
  return { text, anchors, tuned: weak };
}

/* Hard: draw a twist (never the one you just had), then build the text for it. */
const lastTwist = new Map<string, Twist>();
function genHard(L: Lesson): Built {
  const { letters, caps } = split(L.focus || L.stageKeys);
  const opts: Twist[] = ['pacer', 'fog', 'slip'];
  if (letters.length && !caps.length) opts.push('anchor');
  const prev = lastTwist.get(L.id);
  let twist = pick(opts.filter((t) => t !== prev));
  lastTwist.set(L.id, twist);
  if (twist === 'anchor') {
    const b = genAnchor(L);
    if (b.anchors.length) return { ...b, twist };
    twist = 'pacer';
  }
  const tuned = tunedFor(L);
  // one slip is short (one mistake ends it); the others are about as long as an anchor run
  const parts = genPractice(L).split(' ');
  const n = twist === 'slip' ? 14 : 24;
  const text = parts.length > n + 4 ? parts.slice(0, n).join(' ') : parts.join(' ');
  return {
    text, anchors: [], twist, tuned,
    pacer: twist === 'pacer' ? Math.max(6, Math.round(L.goalWpm * 0.65)) : undefined,
    fog: twist === 'fog' ? 3 : undefined,
  };
}

/* Final: the stage's keys under pressure, mixed with everything learned so far. No keyboard, 3 strikes. */
function genFinal(L: Lesson) {
  const keys = L.focus || L.stageKeys;
  const { letters, punct, caps } = split(keys);
  if (caps.length) return genCapsDrill(L, caps, 'hard');
  if (!letters.length) return genPractice(Object.assign({}, L, { level: 'hard' }));
  const n = L.count || 22;
  const older = olderKeys(L, letters);
  const g: string[] = [];
  const ws = letters.every(isDigit) ? [] : wordPool(L).filter((w) => letters.some((k) => w.includes(k)));
  const wordShare = ws.length >= 6 ? 0.45 : 0;
  const weak = tunedFor(L);
  const weakWs = ws.filter((w) => weak.some((k) => w.includes(k)));
  for (let i = 0; i < n; i++) {
    if (Math.random() < wordShare) g.push(pick(weakWs.length >= 3 && Math.random() < 0.3 ? weakWs : ws));
    else g.push(older.length ? mixGroup(letters, older, randInt(4, 6), 0.5) : group(letters, randInt(4, 7)));
  }
  // a few spots go to the old keys you keep missing, paired with the new ones
  weakDrills(letters, weak, weak.length ? 3 : 0).forEach((d) => { g[randInt(0, g.length - 1)] = d; });
  punct.forEach((p) => { for (let i = 0; i < 4; i++) g[randInt(0, g.length - 1)] = attach(p, L); });
  return g.join(' ');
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
    case 'final': return genFinal(L);
    case 'review': case 'test': return genReview(L);
    case 'words': return genWords(L);
    case 'phrases': return genPhrases(L);
    case 'sentences': return genSentences(L);
    case 'paragraph': return W.PARAGRAPHS[L.p as number] || W.PARAGRAPHS[0];
    default: return '';
  }
}

/* Text plus any anchor-hold stretches. Lessons call this; fresh text on every attempt. */
export function build(L: Lesson): Built {
  if (isTwisty(L)) return genHard(L);
  return { text: text(L), anchors: [], tuned: tunedFor(L) };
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
  /* Older keys you have been missing, which this game drops more often. */
  tuned?: string[];
}
/* The keys a gate game can drop: this stage's, the rest of the unit's, and the older ones (minus lava). */
function gameKeys(L: Lesson) {
  const typeable = (c: string) => c.length === 1 && c !== ' ' && (letterish(c) || isDigit(c) || isUpper(c));
  const off = (c: string) => L.game !== 'lava' || !HOME_ROW.includes(c.toLowerCase());
  const stageK = L.stageKeys.filter(typeable);
  const unitK = L.unitKeys.filter((c) => typeable(c) && !stageK.includes(c));
  const digits = (stageK.length ? stageK : unitK).every(isDigit);
  const older = [...L.allowed].filter((c) => (digits ? isDigit(c) : letterish(c)) && !stageK.includes(c) && !unitK.includes(c));
  return { stageK: stageK.filter(off), unitK: unitK.filter(off), older: older.filter(off), off };
}
export function gameConfig(L: Lesson): GameConfig {
  // The gate game drills this stage's keys hardest, then the rest of the unit, then everything older,
  // and the older keys you keep missing fall as often as the new ones.
  const { stageK, unitK, older, off } = gameKeys(L);
  const tuned = L.level === 'gate' ? tunedFor(L) : [];
  let chars = stageK.concat(stageK, stageK, unitK, unitK, older, tuned, tuned);
  if (!chars.length) chars = [...L.allowed].filter(letterish).filter(off);
  let words = wordPool(L);
  let mode = L.mode as string;
  if (L.game === 'lava') {
    // the home row is lava: targets only use keys off the home row, and words never need a home key
    words = words.filter((w) => [...w].every(off));
    if (words.length < 8) mode = 'letters';
  }
  // words mode: words with a weak key come up twice as often
  if (tuned.length) words = words.concat(words.filter((w) => tuned.some((k) => w.includes(k))));
  return {
    game: L.game as string, mode, chars, words, goal: L.goal || 0, req: L.req,
    rival: L.rival, text: L.game === 'race' ? () => raceText(L) : null, key: L.id, tuned,
  };
}

/* ---------- Progress helpers ---------- */
export const cleanRuns = (L: Lesson) => { const r = store.lesson(L.id); return r ? r.clean || 0 : 0; };
/* Progress from the earlier course layout: a unit whose final race was won there counts as finished here,
   so a restructure never sends anyone back to F and J. Its lessons stay open to practise. */
const LEGACY_FINALS: Record<string, string> = {
  home: 'home-s10-boss-race', top: 'top-s9-boss-race', bottom: 'bottom-s9-boss-race',
  caps: 'caps-s4-boss-race', num: 'num-s6-boss-race', punct: 'punct-s4-boss-race',
};
function unitFinished(u: Unit) {
  const last = u.lessons[u.lessons.length - 1];
  const legacy = LEGACY_FINALS[u.id] ? store.lesson(LEGACY_FINALS[u.id]) : null;
  return cleanRuns(last) >= last.req.reps || !!(legacy && legacy.clean >= 1);
}
/* Finals are always open so you can test out: every stage's Final, and each unit's last lesson (its final race). */
export const isFinal = (L: Lesson) => !L.free && (L.level === 'final' || L === L.unit.lessons[L.unit.lessons.length - 1]);
const finals = lessons.filter(isFinal);
/* The furthest final you have passed: everything before it counts as complete. */
function furthestFinal() {
  let at = -1;
  for (const F of finals) {
    const last = F === F.unit.lessons[F.unit.lessons.length - 1];
    if (cleanRuns(F) >= F.req.reps || (last && unitFinished(F.unit))) at = F.index;
  }
  return at;
}
export const passed = (L: Lesson) => cleanRuns(L) >= L.req.reps || (!L.free && (unitFinished(L.unit) || L.index < furthestFinal()));
/* Unlocked in order: the lesson before it is done. */
const inOrder = (L: Lesson) => L.index === 0 || passed(L) || passed(lessons[L.index - 1]);
export const isUnlocked = (L: Lesson) => !!L.free || store.settings().unlockAll || isFinal(L) || inOrder(L);
/* A final you can take early: passing it completes every lesson before it. */
export const canTestOut = (L: Lesson) => isFinal(L) && !store.settings().unlockAll && !inOrder(L);
export function current() { return lessons.find((x) => !passed(x)) || lessons[lessons.length - 1]; }
export const route = (L: Lesson) => (L.kind === 'game' ? `/play/${L.id}` : `/lesson/${L.id}`);

/* ---------- Free "weak keys" revision (not part of the path) ---------- */
export function weakLesson(): Lesson {
  const base = current();
  const weakL: Lesson = Object.assign({}, base, {
    id: 'weak', kind: 'review', level: 'review', levelLabel: 'Revision', title: 'Weak keys revision', label: 'Weak keys',
    count: 34, req: { acc: 96, wpm: 0, reps: 1 }, free: true, index: -1,
    unitKeys: store.trickyKeys().filter((t) => base.allowed.has(t.ch)).slice(0, 8).map((t) => t.ch),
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
