/* Keyboard layout, finger map and key info. US QWERTY layout (port of keyboard.js, data part). */

export type Finger = 'lp' | 'lr' | 'lm' | 'li' | 'ri' | 'rm' | 'rr' | 'rp' | 'th';
export interface KeyDef { id: string; label?: string; top?: string; word?: string; w: number; spacer?: number }

type RawKey = string | [string, string] | { id?: string; word?: string; top?: string; label?: string; w?: number; spacer?: number };

// Each row is 15 units wide; keys span w*4 of a 60-column grid so rows line up exactly.
const RAW_ROWS: RawKey[][] = [
  [['`', '~'], ['1', '!'], ['2', '@'], ['3', '#'], ['4', '$'], ['5', '%'], ['6', '^'], ['7', '&'], ['8', '*'], ['9', '('], ['0', ')'], ['-', '_'], ['=', '+'], { id: 'Backspace', word: 'delete', w: 2 }],
  [{ id: 'Tab', word: 'tab', w: 1.5 }, 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', ['[', '{'], [']', '}'], { id: '\\', top: '|', label: '\\', w: 1.5 }],
  [{ id: 'CapsLock', word: 'caps', w: 1.75 }, 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', [';', ':'], ["'", '"'], { id: 'Enter', word: 'return', w: 2.25 }],
  [{ id: 'ShiftLeft', word: 'shift', w: 2.25 }, 'z', 'x', 'c', 'v', 'b', 'n', 'm', [',', '<'], ['.', '>'], ['/', '?'], { id: 'ShiftRight', word: 'shift', w: 2.75 }],
  [{ spacer: 4 }, { id: ' ', word: 'space', w: 7 }, { spacer: 4 }],
];

export const ROWS: KeyDef[][] = RAW_ROWS.map((row) => row.map((k) => {
  if (typeof k === 'string') return { id: k, label: k.toUpperCase(), w: 1 };
  if (Array.isArray(k)) return { id: k[0], label: k[0], top: k[1], w: 1 };
  return { id: k.id || '', label: k.label, top: k.top, word: k.word, w: k.w || 0, spacer: k.spacer };
}));

export const FINGER: Record<string, Finger> = {};
const FINGER_KEYS: Record<string, string> = {
  lp: '`1qaz', lr: '2wsx', lm: '3edc', li: '45rtfgvb',
  ri: '67yuhjnm', rm: '8ik,', rr: '9ol.', rp: "0-=p[]\\;'/",
};
Object.keys(FINGER_KEYS).forEach((f) => { for (const ch of FINGER_KEYS[f]) FINGER[ch] = f as Finger; });
Object.assign(FINGER, { Tab: 'lp', CapsLock: 'lp', ShiftLeft: 'lp', Backspace: 'rp', Enter: 'rp', ShiftRight: 'rp', ' ': 'th' });

export const FINGER_NAMES: Record<string, string> = {
  lp: 'left pinky', lr: 'left ring finger', lm: 'left middle finger', li: 'left index finger',
  ri: 'right index finger', rm: 'right middle finger', rr: 'right ring finger', rp: 'right pinky', th: 'thumb',
};

const SHIFTED: Record<string, string> = {};
ROWS.forEach((row) => row.forEach((k) => { if (k.top) SHIFTED[k.top] = k.id; }));

export interface KeyInfo { id: string; shift: boolean; shiftId: 'ShiftLeft' | 'ShiftRight' | null; finger: Finger | null; fingerName: string }

/* What does it take to type this character? */
export function info(ch: string): KeyInfo {
  let id = ch;
  let shift = false;
  if (/^[A-Z]$/.test(ch)) { id = ch.toLowerCase(); shift = true; }
  else if (SHIFTED[ch]) { id = SHIFTED[ch]; shift = true; }
  const finger = FINGER[id] || null;
  const shiftId = shift ? (finger && finger[0] === 'l' ? 'ShiftRight' : 'ShiftLeft') : null;
  return { id, shift, shiftId, finger, fingerName: FINGER_NAMES[finger as string] || '' };
}

export function idFromEvent(e: KeyboardEvent) {
  if (e.key === 'Shift') return e.code === 'ShiftRight' ? 'ShiftRight' : 'ShiftLeft';
  if (e.key && e.key.length === 1) return info(e.key).id;
  return e.key;
}

/* Fingers involved in typing a character (the key + the opposite pinky for shift). */
export function fingersFor(ch: string): (Finger | null)[] {
  const i = info(ch);
  const out: (Finger | null)[] = [i.finger];
  if (i.shiftId) out.push(FINGER[i.shiftId]);
  return out;
}

/* ---------- How a finger gets from home to a key ---------- */
/* The home-row key each finger rests on. */
export const HOME_KEY: Record<string, string> = { lp: 'a', lr: 's', lm: 'd', li: 'f', ri: 'j', rm: 'k', rr: 'l', rp: ';' };
// key centres in key units (row, x), from the same widths the keyboard is drawn with
const POS: Record<string, { row: number; x: number }> = {};
ROWS.forEach((row, r) => {
  let x = 0;
  row.forEach((k) => {
    const w = k.spacer || k.w;
    if (!k.spacer && k.id) POS[k.id] = { row: r, x: x + w / 2 };
    x += w;
  });
});
const AMOUNT: Record<number, string> = { 0.25: 'a quarter of a key', 0.5: 'half a key', 0.75: 'three quarters of a key', 1: 'one key', 1.25: 'a key and a quarter', 1.5: 'a key and a half', 1.75: 'almost two keys', 2: 'two keys' };
export interface Move {
  home: string;
  /* Rows from the home row: -2 number row, -1 top, 0 home, 1 bottom. */
  rows: number;
  /* Sideways distance in keys (negative = left). */
  dx: number;
  verb: string;
  /* "curl down from F, half a key to the right" */
  text: string;
}
/* The movement that types a character: which home key the finger leaves, and which way it goes.
   Null for home keys themselves (and keys with no finger). */
export function moveFor(ch: string): Move | null {
  const i = info(ch);
  const f = i.finger;
  if (!f || f === 'th') return null;
  const home = HOME_KEY[f];
  const a = POS[home], b = POS[i.id];
  if (!a || !b || i.id === home) return null;
  const rows = b.row - a.row;
  const dx = Math.round((b.x - a.x) * 4) / 4;
  const verb = rows === 1 ? 'curl down' : rows === -1 ? 'reach up' : rows === -2 ? 'reach two rows up' : 'stretch sideways';
  const name = home === ';' ? ';' : home.toUpperCase();
  const side = dx === 0 ? 'straight' : `${AMOUNT[Math.abs(dx)] || `${Math.abs(dx)} keys`} to the ${dx < 0 ? 'left' : 'right'}`;
  return { home, rows, dx, verb, text: `${verb} from ${name}, ${side}` };
}
