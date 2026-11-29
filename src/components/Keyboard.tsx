/* On-screen keyboard + the hand guide (port of keyboard.js, view part). */
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from 'react';
import { FINGER, ROWS, info, type Finger } from '../lib/keyboard';
import type { KeyStats } from '../lib/store';

export interface KeyboardHandle { flash: (id: string, ok?: boolean) => void }

interface KeyboardProps {
  heat?: boolean;
  /* Character to type next: lights its key (and the Shift it needs). */
  next?: string | null;
  /* Keys that are part of the lesson; the rest are dimmed. */
  active?: string[];
  /* Miss stats to colour keys by (the heatmap). */
  stats?: KeyStats;
  /* Anchor keys that must be held down: drawn pressed, with a ring (red ring while not held). */
  anchors?: { key: string; held: boolean }[];
  ref?: Ref<KeyboardHandle>;
}

export function Keyboard({ heat = false, next = null, active, stats, anchors, ref }: KeyboardProps) {
  const [down, setDown] = useState<Record<string, 'ok' | 'wrong'>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const flash = useCallback((id: string, ok = true) => {
    if (!ROWS.some((r) => r.some((k) => k.id === id && !k.spacer))) return;
    clearTimeout(timers.current[id]);
    setDown((d) => ({ ...d, [id]: ok ? 'ok' : 'wrong' }));
    timers.current[id] = setTimeout(() => setDown((d) => { const n = { ...d }; delete n[id]; return n; }), ok ? 110 : 260);
  }, []);
  useImperativeHandle(ref, () => ({ flash }), [flash]);
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  const nextIds = new Set<string>();
  if (next != null) { const i = info(next); [i.id, i.shiftId].forEach((id) => { if (id) nextIds.add(id); }); }

  let activeIds: Set<string> | null = null;
  if (active) {
    activeIds = new Set([' ']);
    for (const ch of active) { const i = info(ch); activeIds.add(i.id); if (i.shiftId) activeIds.add(i.shiftId); }
  }

  // Heat: aggregate miss stats per physical key.
  let agg: Record<string, { h: number; m: number }> | null = null;
  if (stats) {
    agg = {};
    for (const ch of Object.keys(stats)) {
      const id = info(ch).id;
      const a = agg[id] || (agg[id] = { h: 0, m: 0 });
      a.h += stats[ch].h; a.m += stats[ch].m;
    }
  }

  return (
    <div className={'kb' + (heat ? ' kb--heat' : '')} aria-hidden="true">
      {ROWS.map((row, ri) => (
        <div className="kb-row" key={ri}>
          {row.map((k, ki) => {
            if (k.spacer) return <span key={ki} style={{ gridColumn: `span ${k.spacer * 4}` }} />;
            const f = FINGER[k.id];
            const cls = ['key'];
            if (f) cls.push(`f-${f}`);
            if (nextIds.has(k.id)) cls.push('is-next');
            if (activeIds && !activeIds.has(k.id)) cls.push('is-dim');
            if (down[k.id]) cls.push('is-down');
            if (down[k.id] === 'wrong') cls.push('is-wrong');
            const anc = anchors?.find((a) => a.key === k.id);
            if (anc) cls.push(anc.held ? 'is-held' : 'is-anchor');
            const style: CSSProperties & Record<string, string> = { gridColumn: `span ${Math.round(k.w * 4)}` };
            let title: string | undefined;
            let heated = false;
            if (agg) {
              const a = agg[k.id];
              const total = a ? a.h + a.m : 0;
              if (total >= 5) {
                const rate = a.m / total;
                const level = Math.min(1, rate / 0.25); // 25%+ misses = darkest
                heated = true;
                style['--heat'] = level.toFixed(3);
                if (level > 0.55) cls.push('is-hot');
                title = `${k.id === ' ' ? 'space' : k.id.toUpperCase()}: ${Math.round(rate * 100)}% missed (${total} presses)`;
              }
            }
            return (
              <div key={k.id} className={cls.join(' ')} data-key={k.id} data-heat={heated ? '1' : undefined} title={title} style={style}>
                {k.word
                  ? <span className="key-word">{k.word}</span>
                  : k.top
                    ? <><span className="key-top">{k.top}</span><span className="key-main">{k.label}</span></>
                    : <span className="key-main">{k.label}</span>}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/* ---------- Hands ---------- */
// Left-hand geometry in a 540×190 box; the right hand is mirrored by maths (so labels stay readable).
const LEFT = [
  { f: 'lp', x: 70, y: 66, w: 24, h: 58, tip: 'A' },
  { f: 'lr', x: 98, y: 42, w: 25, h: 82, tip: 'S' },
  { f: 'lm', x: 127, y: 32, w: 25, h: 92, tip: 'D' },
  { f: 'li', x: 156, y: 44, w: 25, h: 80, tip: 'F' },
];
const RIGHT_TIPS: Record<string, string> = { rp: ';', rr: 'L', rm: 'K', ri: 'J' };
const MIRROR: Record<string, string> = { lp: 'rp', lr: 'rr', lm: 'rm', li: 'ri' };
const W = 540;

/* fingers: which fingers to light up ('th' lights the right thumb). */
export function Hands({ fingers = [], hold = [] }: { fingers?: (Finger | null)[]; hold?: (Finger | null)[] }) {
  const want = new Set<string>();
  fingers.forEach((f) => { if (f === 'th') want.add('th-r'); else if (f) want.add(f); });
  const holding = new Set(hold.filter(Boolean) as string[]);
  const on = (f: string) => (want.has(f) ? ' is-on' : holding.has(f) ? ' is-hold' : '');

  const hand = (side: 'l' | 'r') => {
    const mx = (x: number, w: number) => (side === 'l' ? x : W - x - w);
    const tx = side === 'l' ? 178 : W - 178 - 24;
    const rot = side === 'l' ? 52 : -52;
    const th = `th-${side}`;
    return (
      <g key={side}>
        <rect className="palm" x={mx(64, 124)} y="100" width="124" height="88" rx="36" />
        {LEFT.map((p) => {
          const f = side === 'l' ? p.f : MIRROR[p.f];
          const x = mx(p.x, p.w);
          const tip = side === 'l' ? p.tip : RIGHT_TIPS[f];
          return [
            <rect key={`${f}-r`} className={`finger f-${f}${on(f)}`} data-f={f} x={x} y={p.y} width={p.w} height={p.h} rx="12.5" />,
            <text key={`${f}-t`} className={`tip${on(f)}`} data-f={f} x={x + p.w / 2} y={p.y + 19}>{tip}</text>,
          ];
        })}
        {/* thumb, angled toward the space bar */}
        <g transform={`rotate(${rot} ${tx + 12} ${112 + 62})`}><rect className={`finger f-th${on(th)}`} data-f={th} x={tx} y="112" width="24" height="62" rx="12" /></g>
      </g>
    );
  };

  return (
    <div className="hands">
      <svg viewBox={`0 0 ${W} 196`} role="img" aria-label="Hand guide showing which finger to use">
        {hand('l')}{hand('r')}
      </svg>
    </div>
  );
}
