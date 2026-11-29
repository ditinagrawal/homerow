/* Progress + settings, saved in this browser's localStorage (port of store.js).
   Components subscribe through useStore() so they re-render when anything changes. */
import { useSyncExternalStore } from 'react';

const KEY = 'homerow:v1'; // lesson ids changed in the staged curriculum, so old records simply don't match any lesson

export interface LessonRecord { stars: number; wpm: number; acc: number; attempts: number; clean: number }
export interface KeyStat { h: number; m: number }
export type KeyStats = Record<string, KeyStat>;
export interface HistoryEntry { id: string; wpm: number; acc: number; stars: number; t: number }
export interface GameLogEntry {
  game: string; mode?: string; set?: string | null; rival?: number; lesson?: string | null;
  score?: number; hits?: number; wpm?: number; acc: number; result: string; t: number;
}
export interface GamePrefs { set: string; mode: string; wpm: string }
export interface TestPrefs { mode: 'time' | 'words'; time: number; words: number; punct: boolean; nums: boolean }
export interface TestEntry { key: string; wpm: number; raw: number; acc: number; consistency: number; seconds: number; t: number }
export interface Settings { sound: boolean; music: boolean; volume: number; hands: boolean; unlockAll: boolean }

interface Data {
  lessons: Record<string, LessonRecord>;
  games: Record<string, number>;
  gameLog: GameLogEntry[];
  gamePrefs: Record<string, GamePrefs>;
  keys: KeyStats;
  history: HistoryEntry[];
  tests: TestEntry[];
  testBest: Record<string, number>;
  testPrefs: TestPrefs;
  seconds: number;
  xp: number;
  days: Record<string, number>;
  settings: Settings;
}

const defaults = (): Data => ({
  lessons: {},   // id -> { stars, wpm, acc, attempts }
  games: {},     // key -> best score
  gameLog: [],   // [{ game, mode, set, rival, lesson, score, hits, wpm, acc, result, t }]
  gamePrefs: {}, // game -> last picked { set, mode, wpm } on the Games tab
  keys: {},      // char -> { h: hits, m: misses }
  history: [],   // [{ id, wpm, acc, stars, t }]
  tests: [],     // typing test results
  testBest: {},  // test key ('time 30', 'words 25 · punctuation') -> best wpm
  testPrefs: { mode: 'time', time: 30, words: 25, punct: false, nums: false },
  seconds: 0,
  xp: 0,
  days: {},      // 'YYYY-MM-DD' -> xp earned that day (drives the streak + daily goal)
  settings: { sound: true, music: true, volume: 0.7, hands: true, unlockAll: false },
});

/* Tricky keys: a key needs this many presses before its miss rate means anything, and its rate is pulled toward
   your overall average by PRIOR imaginary presses, so 1 miss in 6 presses doesn't outrank 30 misses in 300. */
const MIN_PRESSES = 10;
const PRIOR = 20;
/* A key is weak enough for the lessons to drill it when it is this much worse than your average (and missed 2+ times). */
const WEAK_RATIO = 1.4;
const WEAK_FLOOR = 0.03;

export interface TrickyKey { ch: string; h: number; m: number; rate: number; score: number; weak: boolean }

let data = defaults();
try {
  const raw = localStorage.getItem(KEY);
  if (raw) {
    const p = JSON.parse(raw);
    const d = defaults();
    data = Object.assign(d, p, { settings: Object.assign(d.settings, p.settings || {}) });
  }
} catch { /* private mode or blocked storage: run without persistence */ }

/* ---------- change notifications ---------- */
let version = 0;
const listeners = new Set<() => void>();
const emit = () => { version++; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/* Re-render the calling component whenever saved data changes. Returns a version number. */
export const useStore = () => useSyncExternalStore(subscribe, () => version);

const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function addXPRaw(n: number) {
  if (!n) return 0;
  data.xp = (data.xp || 0) + n;
  const k = dayKey();
  data.days[k] = (data.days[k] || 0) + n;
  return n;
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* ignore */ }
  emit();
}

export interface LessonResult { stars: number; wpm: number | null; acc: number; ms: number; met: boolean; reps: number }
export interface RecordOutcome { xp: number; clean?: number; reps?: number; firstPass?: boolean; bestWpm?: boolean; moreStars?: boolean }

export const store = {
  data: () => data,
  settings: () => data.settings,
  set<K extends keyof Settings>(k: K, v: Settings[K]) { data.settings[k] = v; save(); },

  lesson: (id: string): LessonRecord | null => data.lessons[id] || null,

  /* A lesson is complete once it has `reps` clean runs (runs that met every requirement). */
  recordLesson(id: string, r: LessonResult) {
    const p = data.lessons[id];
    const reps = r.reps || 1;
    const wasDone = !!p && (p.clean || 0) >= reps;
    const clean = (p ? p.clean || 0 : 0) + (r.met ? 1 : 0);
    data.lessons[id] = p
      ? { stars: Math.max(p.stars, r.stars), wpm: Math.max(p.wpm || 0, r.wpm || 0), acc: Math.max(p.acc, r.acc), attempts: p.attempts + 1, clean }
      : { stars: r.stars, wpm: r.wpm || 0, acc: r.acc, attempts: 1, clean };
    if (r.wpm != null) {
      data.history.push({ id, wpm: r.wpm, acc: r.acc, stars: r.stars, t: Date.now() });
      if (data.history.length > 400) data.history.splice(0, data.history.length - 400);
    }
    data.seconds += Math.round((r.ms || 0) / 1000);
    const xp = addXPRaw(r.met ? 10 + (r.stars || 0) * 2 : 2);
    save();
    return {
      xp,
      clean,
      reps,
      firstPass: !wasDone && clean >= reps,
      bestWpm: !!p && r.wpm != null && r.wpm > (p.wpm || 0),
      moreStars: !!p && r.stars > p.stars,
    };
  },

  /* Your missed keys, worst first. The one ranking behind both the Progress page's "Tricky keys" and the lessons
     that adapt to you, so they always agree. `weak` marks the keys clearly worse than your own average:
     only those get extra practice. Everything else stays a plain random mix. */
  trickyKeys(): TrickyKey[] {
    const all = Object.keys(data.keys).filter((ch) => ch !== ' ');
    let h = 0, m = 0;
    all.forEach((ch) => { h += data.keys[ch].h; m += data.keys[ch].m; });
    const avg = h + m ? m / (h + m) : 0;
    return all
      .map((ch) => {
        const k = data.keys[ch];
        const n = k.h + k.m;
        const score = (k.m + PRIOR * avg) / (n + PRIOR);
        return { ch, h: k.h, m: k.m, rate: n ? k.m / n : 0, score, weak: k.m >= 2 && score >= Math.max(WEAK_FLOOR, avg * WEAK_RATIO) };
      })
      .filter((k) => k.h + k.m >= MIN_PRESSES && k.m > 0)
      .sort((a, b) => b.score - a.score);
  },

  recordKeys(map: KeyStats) {
    Object.keys(map).forEach((ch) => {
      const k = data.keys[ch] || (data.keys[ch] = { h: 0, m: 0 });
      k.h += map[ch].h;
      k.m += map[ch].m;
    });
    save();
  },

  addSeconds(s: number) { data.seconds += Math.round(s); save(); },

  /* XP, daily goal and streak. */
  DAILY_GOAL: 50,
  addXP(n: number) { const x = addXPRaw(n); save(); return x; },
  xp: () => data.xp || 0,
  todayXP: () => data.days[dayKey()] || 0,
  streak() {
    // consecutive days with practice, ending today (or yesterday, so the streak survives until you practise today)
    const d = new Date();
    if (!data.days[dayKey(d)]) d.setDate(d.getDate() - 1);
    let n = 0;
    while (data.days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  week() {
    const out: { label: string; xp: number; today: boolean }[] = [];
    const d = new Date();
    d.setDate(d.getDate() - 6);
    for (let i = 0; i < 7; i++) { out.push({ label: d.toLocaleDateString(undefined, { weekday: 'narrow' }), xp: data.days[dayKey(d)] || 0, today: i === 6 }); d.setDate(d.getDate() + 1); }
    return out;
  },

  gameBest: (key: string) => data.games[key] || 0,
  recordGame(key: string, score: number) {
    const prev = data.games[key] || 0;
    if (score > prev) { data.games[key] = score; save(); return true; }
    return false;
  },

  /* One finished (or quit) game, for the Recent games list. */
  logGame(entry: Omit<GameLogEntry, 't'>) {
    data.gameLog.push(Object.assign({ t: Date.now() }, entry));
    if (data.gameLog.length > 200) data.gameLog.splice(0, data.gameLog.length - 200);
    save();
  },
  gamePrefs: (game: string): GamePrefs | null => data.gamePrefs[game] || null,
  setGamePrefs(game: string, p: GamePrefs) { data.gamePrefs[game] = p; save(); },

  /* Typing test: save a result, return whether it is a new personal best for that test. */
  testBest: (key: string) => data.testBest[key] || 0,
  recordTest(e: Omit<TestEntry, 't'>) {
    data.tests.push(Object.assign({ t: Date.now() }, e));
    if (data.tests.length > 200) data.tests.splice(0, data.tests.length - 200);
    data.seconds += Math.round(e.seconds);
    const prev = data.testBest[e.key] || 0;
    const best = e.wpm > prev;
    if (best) data.testBest[e.key] = e.wpm;
    const xp = addXPRaw(Math.min(10, 3 + Math.floor(e.seconds / 15)));
    save();
    return { best, prev, xp };
  },
  testPrefs: () => data.testPrefs,
  setTestPrefs(p: TestPrefs) { data.testPrefs = p; save(); },

  reset() {
    const settings = data.settings;
    data = defaults();
    data.settings = settings;
    save();
  },
};
