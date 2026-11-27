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
