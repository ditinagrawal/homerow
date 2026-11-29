/* The typing lesson: text, live stats, keyboard + hands, intro card and results. */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import * as C from '../lib/curriculum';
import type { Anchor, Lesson } from '../lib/curriculum';
import { store, type KeyStats, type RecordOutcome } from '../lib/store';
import { sound } from '../lib/sound';
import { fmtTime, hopMark, replayClass, toast } from '../lib/util';
import { FINGER, fingersFor, idFromEvent, info, moveFor } from '../lib/keyboard';
import { Visual, type AnimSpec } from '../components/AnimVisual';
import { icons } from '../lib/icons';
import { Hands, Keyboard, type KeyboardHandle } from '../components/Keyboard';
import { CountUp, Overlay, ResultStars } from '../components/ui';
import { useKeydown } from '../lib/hooks';
import { Link } from '../components/Link';
import { navigate } from '../lib/router';

type Mode = 'intro' | 'type' | 'results';

/* Why a run ended early: out of strikes (finals, one slip) or caught by the pacer. */
type Fail = '' | 'strikes' | 'caught';
interface Run {
  text: string; anchors: Anchor[]; idx: number; errors: number; keystrokes: number; startT: number; endT: number;
  keyStats: KeyStats; wrongHere: number; wrong: Set<number>;
  /* Mistakes that end the run (0 = no limit). */
  strikes: number;
  /* Pacer twist: the ghost's speed in wpm (0 = no pacer). */
  pacer: number;
}
interface View { idx: number; wrong: Set<number>; errAt: number; errTick: number; wpm: number; acc: number; started: boolean; errors: number; ghost: number }
interface Result { wpm: number; acc: number; ms: number; stars: number; rec: RecordOutcome & { clean: number }; met: boolean; accOk: boolean; wpmOk: boolean; errors: number; missed: string[]; fail: Fail; strikes: number; pacer: number }

const newRun = (b: C.Built, L: Lesson): Run => ({
  text: b.text, anchors: b.anchors, idx: 0, errors: 0, keystrokes: 0, startT: 0, endT: 0, keyStats: {}, wrongHere: 0, wrong: new Set(),
  strikes: L.strikes || (b.twist === 'slip' ? 1 : 0), pacer: b.pacer || 0,
});
/* The pacer starts this many letters behind you, on your first key. */
const PACER_LEAD = 6;
const ghostAt = (R: Run) => (R.pacer && R.startT ? Math.floor(((performance.now() - R.startT) / 60000) * R.pacer * 5) - PACER_LEAD : -PACER_LEAD);
/* The anchor that must be held at this point of the text (null between stretches), or the next one coming up. */
const anchorAt = (anchors: Anchor[], i: number) => anchors.find((a) => i >= a.from && i < a.to) || null;
const anchorNext = (anchors: Anchor[], i: number) => anchorAt(anchors, i) || anchors.find((a) => a.from >= i) || null;
/* The physical key behind a keyboard event (KeyJ → j), so holds survive Shift and layouts. */
function codeKey(e: KeyboardEvent) {
  const m = /^Key([A-Z])$/.exec(e.code) || /^Digit([0-9])$/.exec(e.code);
  if (m) return m[1].toLowerCase();
  return ({ Semicolon: ';', Comma: ',', Period: '.', Slash: '/', Quote: "'" } as Record<string, string>)[e.code] || '';
}
const keyName = (k: string) => (k === ';' ? ';' : k.toUpperCase());
/* Count a hit or a miss for a character. */
function tally(stats: KeyStats, ch: string, k: 'h' | 'm') {
  const s = stats[ch] || (stats[ch] = { h: 0, m: 0 });
  s[k]++;
}

const freshView = (): View => ({ idx: 0, wrong: new Set(), errAt: -1, errTick: 0, wpm: 0, acc: 100, started: false, errors: 0, ghost: -PACER_LEAD });

/* The text, built word by word so lines only break between words. Fog hides everything past the next few letters;
   the pacer's ghost marks the letter it has reached. */
function TypingText({ text, view, textRef, fog = 0, pacer = false }: { text: string; view: View; textRef: RefObject<HTMLDivElement | null>; fog?: number; pacer?: boolean }) {
  let i = 0;
  const parts = text.split(' ');
  const cls = (n: number, sp = false) => {
    let c = sp ? 'c sp' : 'c';
    if (n < view.idx) c += ' is-done';
    if (n === view.idx) c += ' is-current';
    if (view.wrong.has(n)) c += ' was-wrong';
    if (n === view.idx && view.errAt === n) c += ' is-error';
    if (fog && n >= view.idx + fog) c += ' is-fog';
    if (pacer && n === view.ghost) c += ' is-ghost';
    return c;
  };
  return (
    <div className="typing-text" data-text ref={textRef}>
      {parts.map((w, wi) => {
        const word = <span className="w" key={`w${wi}`}>{[...w].map((ch) => { const n = i++; return <span key={n} className={cls(n)}>{ch}</span>; })}</span>;
        if (wi === parts.length - 1) return word;
        const n = i++;
        return [word, <span key={n} className={cls(n, true)}> </span>];
      })}
    </div>
  );
}

/* Pass = meets every requirement. Stars on top of that reward going beyond it. */
function starsFor(L: Lesson, wpm: number, acc: number, met: boolean) {
  if (!met) return 0;
  let s = 1;
  if (acc >= 98) s++;
  if (acc >= 99.5) s++;
  if (wpm >= L.goalWpm) s++;
  if (wpm >= Math.round(L.goalWpm * 1.3) && acc >= 98) s++;
  return s;
}

function Intro({ L, onStart }: { L: Lesson; onStart: () => void }) {
  const keys = L.keys || [];
  const many = keys.length > 4;
  const fingers = new Set<string>();
  keys.forEach((k) => fingersFor(k).forEach((f) => { if (f) fingers.add(f); }));
  const first = info(keys[0]);
  // keys reached from the home row (one row up or down, or a stretch): show the movement, animated
  const reach = many ? [] : keys.filter((k) => { const m = moveFor(k); return !info(k).shift && !!m && Math.abs(m.rows) <= 1; });
  const [spec] = useState<AnimSpec | null>(() => (reach.length ? { type: 'keyReach', keys: reach, brief: true, only: 'moves' } : null));
  return (
    <Overlay labelledBy="intro-title" wide={!!spec}>
      <span className="mono-label">New {keys.length > 1 ? 'keys' : 'key'}</span>
      <h2 id="intro-title">{L.title}</h2>
      {many
        ? <div className="keys-row">
            <div className="key-intro"><span className={`cap cap--lg cap--wide f-${FINGER[first.shiftId as string]}`}>shift</span><span>{first.shiftId === 'ShiftLeft' ? 'left pinky' : 'right pinky'}</span></div>
            <div className="key-intro"><span className="cap cap--lg cap--wide">{keys.slice(0, 5).join(' ')}</span><span>other hand types</span></div>
          </div>
        : <div className="keys-row">{keys.map((k) => {
            const i = info(k);
            const m = moveFor(k);
            return <div key={k} className="key-intro"><span className={`cap cap--lg f-${i.finger}`}>{k.toUpperCase()}</span><span>{i.fingerName}{i.shift ? ' + shift' : ''}</span>{m && <span className="key-move">{m.text}</span>}</div>;
          })}</div>}
      {spec
        ? <div className="intro-anim"><Visual spec={spec} /></div>
        : <div data-mini><Hands fingers={[...fingers] as ReturnType<typeof fingersFor>} /></div>}
      <p className="muted">{L.tip || ''}</p>
      <div className="card-actions"><button className="btn btn--lg" data-go autoFocus onClick={onStart}>Start <kbd>⏎</kbd></button></div>
    </Overlay>
  );
}

/* The older keys this lesson leans on because you have been missing them. */
function Tuned({ keys, className = '' }: { keys: string[]; className?: string }) {
  if (!keys.length) return null;
  return (
    <div className={`tuned ${className}`}>
      <span className="tuned-tag">Tuned to you</span>
      <span>Extra {keys.map((k) => <kbd key={k}>{keyName(k)}</kbd>)}: your most-missed {keys.length === 1 ? 'key' : 'keys'} from earlier levels, the same as on Progress.</span>
    </div>
  );
}

/* What each Hard twist asks of you. */
function TwistRules({ b }: { b: C.Built }) {
  const order = [...new Set(b.anchors.map((a) => a.key))];
  switch (b.twist) {
    case 'anchor': return (
      <>
        <div className="keys-row">{order.map((k, i) => {
          const ki = info(k);
          return <div key={k} className="key-intro"><span className={`cap ${order.length > 2 ? 'cap--md' : 'cap--lg'} f-${ki.finger}`}>{keyName(k)}</span><span>{i === 0 ? 'hold first' : 'then'} · {ki.fingerName.replace(' finger', '')}</span></div>;
        })}</div>
        <div className="how how--left">
          <div><kbd>1</kbd><span>Press <b>{keyName(order[0])}</b> and keep it held down. Type the text with your other fingers.</span></div>
          {order.length > 1 && <div><kbd>2</kbd><span>The anchor moves {order.length === 2 ? 'halfway through' : `${order.length - 1} times`}: let go, then hold {order.slice(1).map((k, i) => <span key={k}>{i ? ', then ' : ''}<b>{keyName(k)}</b></span>)}.</span></div>}
          <div><kbd>✗</kbd><span>Typing while the anchor is up counts as a mistake. The held key keeps your hand on the home row, so only the reaching finger moves.</span></div>
        </div>
      </>
    );
    case 'pacer': return (
      <div className="how how--left">
        <div><kbd>▶</kbd><span>On your first key a ghost starts {PACER_LEAD} letters behind you and moves at a steady <b>{b.pacer} wpm</b>.</span></div>
        <div><kbd>✗</kbd><span>If it reaches the letter you are on, the run ends. Mistakes don't move you forward, so they let it catch up.</span></div>
        <div><kbd>♪</kbd><span>Bursts and pauses lose to it. An even rhythm wins.</span></div>
      </div>
    );
    case 'fog': return (
      <div className="how how--left">
        <div><kbd>☁</kbd><span>Only the next <b>{b.fog} letters</b> are visible. Everything after them is fog.</span></div>
        <div><kbd>→</kbd><span>No reading ahead: your fingers have to answer each letter the moment it appears.</span></div>
      </div>
    );
    case 'slip': return (
      <div className="how how--left">
        <div><kbd>1</kbd><span><b>One mistake ends the run.</b> The text is short, so it's all about staying clean.</span></div>
        <div><kbd>✓</kbd><span>Slow is fine. Wrong is not.</span></div>
      </div>
    );
    default: return null;
  }
}

/* Hard lessons (random twist) and Finals explain what's coming before you start. */
function TwistIntro({ L, built, onStart }: { L: Lesson; built: C.Built; onStart: () => void }) {
  const tw = built.twist ? C.TWISTS[built.twist] : null;
  return (
    <Overlay labelledBy="twist-title">
      <span className="mono-label">{tw ? 'Hard · this attempt\'s twist' : 'Final · the exam'}</span>
      <h2 id="twist-title">{tw ? tw.name : L.title}</h2>
      {tw
        ? <>
            <TwistRules b={built} />
            <p className="twist-dice"><b>Random every attempt.</b> Next time it could be {(Object.keys(C.TWISTS) as C.Twist[]).filter((t) => t !== built.twist).map((t) => C.TWISTS[t].name.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' or $1')}, never the same one twice in a row.</p>
          </>
        : <div className="how how--left">
            <div><kbd>⌨</kbd><span>No on-screen keyboard and no hand guide. Your fingers know the way now.</span></div>
            <div><kbd>✗</kbd><span><b>{L.strikes} strikes:</b> your {L.strikes}rd mistake ends the run. Go steady; one clean run passes.</span></div>
            <div><kbd>★</kbd><span>Pass this and the stage is done. Mixed with every key you know so far.</span></div>
          </div>}
      <Tuned keys={built.tuned} />
      <p className="muted">{L.req.wpm ? `Pass: ${C.reqText(L)}.` : ''}</p>
      <div className="card-actions"><button className="btn btn--lg" data-go autoFocus onClick={onStart}>Start <kbd>⏎</kbd></button></div>
    </Overlay>
  );
}

function Results({ L, r, onRetry }: { L: Lesson; r: Result; onRetry: () => void }) {
  const req = L.req;
  const next = C.next(L);
  const { rec, met, stars, wpm, acc } = r;
  const complete = rec.clean >= req.reps;
  const head = r.fail === 'caught' ? 'Caught by the pacer.' : r.fail && r.strikes === 1 ? 'One slip.' : r.fail ? 'Out of strikes.' : !met ? 'Not yet.' : !complete ? 'Clean run!' : stars === 5 ? 'Flawless.' : stars >= 3 ? 'Nicely done.' : 'Passed.';
  let note: string;
  if (r.fail === 'caught') {
    note = `The ${r.pacer} wpm pacer caught you. It never speeds up or slows down, so match it: an even beat, no rushing, no stopping. The next attempt draws a new twist.`;
  } else if (r.fail && r.strikes === 1) {
    note = 'One mistake ends a one-slip run. Go slower than you think you need to. The next attempt draws a new twist.';
  } else if (r.fail) {
    note = `${r.strikes} strikes: the run ended. In a final, every key counts. Slow down until you can go the whole way with at most ${r.strikes - 1} mistakes.`;
  } else if (!met) {
    const why: string[] = [];
    if (!r.accOk) why.push(`accuracy was ${acc}%, you need ${req.acc}%`);
    if (!r.wpmOk) why.push(`speed was ${wpm} wpm, you need ${req.wpm}`);
    note = `This run doesn't count: ${why.join(' and ')}. ${!r.accOk ? 'Slow down — accuracy first, speed follows.' : 'You are accurate; now keep a steady rhythm.'}`;
  } else if (!complete) {
    note = `That's ${rec.clean} of ${req.reps} clean runs. Do it again to prove it wasn't luck — fresh text every time.`;
  } else if (rec.firstPass) {
    note = stars < 5 ? `Lesson complete. For more stars: 98%+ accuracy and ${L.goalWpm}+ wpm.` : 'Every star. Your fingers know the way.';
  } else {
    note = stars < 5 ? `Already complete — extra practice still counts. For more stars: 98%+ accuracy and ${L.goalWpm}+ wpm.` : 'Every star. Your fingers know the way.';
  }
  // after a Final: the weakest keys so far, which the next stage's lessons and game will lean on
  const carry = L.level === 'final' && met && next ? C.weakestSoFar(L) : [];
  const badge = rec.firstPass && next ? <span className="badge">Next lesson unlocked</span> : rec.bestWpm && met ? <span className="badge">New best speed</span> : null;
  const canGo = complete && next;

  return (
    <Overlay labelledBy="res-title">
      <span className={`mark mark--lg ${met ? '' : 'is-sad'}`} />
      <h2 id="res-title">{head}</h2>
      <ResultStars count={stars} />
      {req.reps > 1 && (
        <div className="reps" aria-label={`${Math.min(rec.clean, req.reps)} of ${req.reps} clean runs`}>
          {Array.from({ length: req.reps }, (_, i) => <span key={i} className={i < rec.clean ? 'on' : ''} />)}<small>clean runs</small>
        </div>
      )}
      <span className="badge badge--xp">+{rec.xp} XP</span>
      {badge}
      <div className="result-grid">
        <div className={`stat ${r.wpmOk ? '' : 'is-bad'}`}><CountUp className="stat-v" to={wpm} /><span className="stat-l">wpm{req.wpm ? ` (need ${req.wpm})` : ''}</span></div>
        <div className={`stat ${r.accOk ? '' : 'is-bad'}`}><CountUp className="stat-v" to={acc} suffix="%" /><span className="stat-l">accuracy (need {req.acc})</span></div>
        <div className="stat"><span className="stat-v">{fmtTime(r.ms)}</span><span className="stat-l">time</span></div>
        <div className="stat"><span className="stat-v">{r.errors}</span><span className="stat-l">mistakes</span></div>
      </div>
      {r.missed.length > 0 && <div className="miss-chips"><span>Tricky keys:</span>{r.missed.map((c) => <kbd key={c}>{c === ' ' ? 'space' : c}</kbd>)}</div>}
      <p className="result-note">{note}</p>
      {carry.length > 0 && (
        <div className="tuned tuned--carry">
          <span className="tuned-tag">Carried forward</span>
          <span>Your weakest keys so far are {carry.map((k) => <kbd key={k}>{keyName(k)}</kbd>)}. The next stage's lessons and game will lean on them until they stop slipping.</span>
        </div>
      )}
      <div className="card-actions">
        <Link className="btn btn--outline" to="/">Map <kbd>esc</kbd></Link>
        {canGo && <button className="btn btn--soft" data-retry onClick={onRetry}>Retry <kbd>R</kbd></button>}
        {canGo && <Link className="btn" to={C.route(next)} data-next>Next <kbd>⏎</kbd></Link>}
        {!canGo && <button className="btn" data-retry onClick={onRetry}>{met ? 'Run it again' : 'Try again'} <kbd>⏎</kbd></button>}
      </div>
    </Overlay>
  );
}

export function LessonScreen({ L }: { L: Lesson }) {
  const req = L.req;
  const settings = store.settings();
  const [built, setBuilt] = useState(() => C.build(L)); // fresh text on every attempt
  const text = built.text;
  const run = useRef<Run>(newRun(built, L));
  const [view, setView] = useState<View>(freshView);
  const twist = C.isTwisty(L) || !!L.strikes;
  const [mode, setMode] = useState<Mode>(() => ((L.kind === 'new' && !L.noIntro) || twist ? 'intro' : 'type'));
  const [held, setHeld] = useState<Set<string>>(() => new Set());
  const heldRef = useRef(held);
  const setHeldKeys = (next: Set<string>) => { heldRef.current = next; setHeld(next); };
  const [caps, setCaps] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [cleanShown, setCleanShown] = useState(() => Math.min(C.cleanRuns(L), req.reps));
  const kb = useRef<KeyboardHandle>(null);
  const textEl = useRef<HTMLDivElement>(null);
  const lastTop = useRef(-1);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const live = () => {
    const R = run.current;
    if (!R.startT) return { wpm: 0, acc: 100 };
    const ms = (R.endT || performance.now()) - R.startT;
    return {
      wpm: ms > 1500 ? Math.round((R.idx / 5) / (ms / 60000)) : 0,
      acc: R.keystrokes ? Math.round(100 * (R.keystrokes - R.errors) / R.keystrokes) : 100,
    };
  };
  const updateLive = () => setView((v) => ({ ...v, ...live() }));
  /* The live stats, and the pacer's ghost: if it reaches your letter, the run is over. */
  const tick = () => {
    const R = run.current;
    if (R.endT) return;
    if (!R.pacer) { updateLive(); return; }
    const ghost = ghostAt(R);
    setView((v) => ({ ...v, ghost, ...live() }));
    if (ghost >= R.idx) { sound.error(); finish('caught'); }
  };

  // Keep the current line as the second visible line.
  useLayoutEffect(() => {
    const el = textEl.current;
    const span = el?.querySelectorAll('.c')[view.idx] as HTMLElement | undefined;
    if (!el || !span) return;
    const top = span.offsetTop;
    if (top !== lastTop.current) {
      lastTop.current = top;
      const lh = parseFloat(getComputedStyle(el).lineHeight) || 48;
      el.style.transform = `translateY(${-Math.max(0, top - lh)}px)`;
    }
  }, [view.idx, text]);

  // A wrong key shakes the current letter (again, even if it was already red).
  useLayoutEffect(() => {
    if (!view.errTick) return;
    replayClass(textEl.current?.querySelectorAll('.c')[view.idx], 'is-error');
  }, [view.errTick, view.idx]);

  // Leaving mid-lesson still counts the practice time.
  useEffect(() => () => {
    clearInterval(timer.current);
    const R = run.current;
    if (R.startT && !R.endT) store.addSeconds((performance.now() - R.startT) / 1000);
  }, []);

  // Anchor drills: track which keys are physically held down.
  useEffect(() => {
    const up = (e: KeyboardEvent) => {
      const k = codeKey(e);
      if (k && heldRef.current.has(k)) { const n = new Set(heldRef.current); n.delete(k); setHeldKeys(n); }
    };
    const clear = () => { if (heldRef.current.size) setHeldKeys(new Set()); };
    document.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => { document.removeEventListener('keyup', up); window.removeEventListener('blur', clear); };
  }, []);

  function setup() {
    clearInterval(timer.current);
    const b = C.build(L);
    run.current = newRun(b, L);
    lastTop.current = -1;
    if (textEl.current) textEl.current.style.transform = 'translateY(0)';
    setBuilt(b);
    setView(freshView());
    setResult(null);
    // Hard draws a new twist every attempt, so show what it is this time
    setMode(C.isTwisty(L) ? 'intro' : 'type');
  }

  function startTyping() {
    sound.unlock();
    sound.ui();
    setMode('type');
  }

  function finish(fail: Fail = '') {
    const R = run.current;
    if (R.endT) return;
    R.endT = performance.now();
    clearInterval(timer.current);
    const ms = Math.max(1, R.endT - R.startT);
    const wpm = Math.round(((fail ? R.idx : R.text.length) / 5) / (ms / 60000));
    const accExact = R.keystrokes ? 100 * (R.keystrokes - R.errors) / R.keystrokes : 0;
    const acc = Math.floor(accExact);
    const accOk = acc >= req.acc;
    const wpmOk = !req.wpm || wpm >= req.wpm;
    const met = accOk && wpmOk && !fail;
    const stars = starsFor(L, wpm, accExact, met);
    const rec = store.recordLesson(L.id, { stars, wpm, acc, ms, met, reps: req.reps });
    store.recordKeys(R.keyStats);
    const missed = Object.keys(R.keyStats).filter((c) => R.keyStats[c].m > 0).sort((a, b) => R.keyStats[b].m - R.keyStats[a].m).slice(0, 4);
    setCleanShown(Math.min(rec.clean, req.reps));
    if (met) { sound.success(); setTimeout(hopMark, 200); } else sound.fail();
    setResult({ wpm, acc, ms, stars, rec, met, accOk, wpmOk, errors: R.errors, missed, fail, strikes: R.strikes, pacer: R.pacer });
    setMode('results');
  }

  function miss(R: Run, expected: string, pressedId: string) {
    R.errors++;
    R.wrongHere++;
    tally(R.keyStats, expected, 'm');
    kb.current?.flash(pressedId, false);
    sound.error();
    R.wrong.add(R.idx);
    setView((v) => ({ ...v, wrong: new Set(R.wrong), errAt: R.idx, errTick: v.errTick + 1, started: true, errors: R.errors, ...live() }));
    if (R.strikes && R.errors >= R.strikes) { finish('strikes'); return true; }
    return false;
  }

  function onType(e: KeyboardEvent) {
    const k = e.key;
    if (e.getModifierState) setCaps(e.getModifierState('CapsLock'));
    if (k === 'Shift') { kb.current?.flash(idFromEvent(e)); return; }
    if (k === 'Backspace') { e.preventDefault(); return; }
    if (k.length !== 1) return;
    e.preventDefault();
    if (e.repeat) return; // a held key repeating is never a keystroke

    const R = run.current;
    const expected = R.text[R.idx];
    const pressedId = idFromEvent(e);

    // Anchor drills: pressing the anchor key (now, or the one coming up) grabs it instead of typing it.
    if (R.anchors.length) {
      const code = codeKey(e);
      const near = anchorNext(R.anchors, R.idx);
      if (near && code === near.key && expected !== k) {
        const n = new Set(heldRef.current); n.add(code); setHeldKeys(n);
        sound.ui();
        return;
      }
      const need = anchorAt(R.anchors, R.idx);
      if (need && !heldRef.current.has(need.key)) {
        if (!R.startT) { toast(`Hold ${keyName(need.key)} down first, then type.`); return; }
        R.keystrokes++;
        toast(`Anchor up! Hold ${keyName(need.key)} down while you type.`);
        miss(R, expected, pressedId);
        return;
      }
    }

    if (!R.startT) { R.startT = performance.now(); timer.current = setInterval(tick, R.pacer ? 100 : 400); }
    R.keystrokes++;

    if (k === expected) {
      kb.current?.flash(pressedId, true);
      if (k === ' ') sound.space(); else sound.key();
      tally(R.keyStats, expected, 'h');
      R.idx++;
      R.wrongHere = 0;
      if (R.idx >= R.text.length) {
        setView((v) => ({ ...v, idx: R.idx, errAt: -1, started: true, ...live() }));
        finish();
        return;
      }
      setView((v) => ({ ...v, idx: R.idx, errAt: -1, started: true, ...live() }));
    } else {
      if (miss(R, expected, pressedId)) return;
      if (R.wrongHere === 3 && !L.blind && !built.fog) {
        const i = info(expected);
        toast(`Try your ${i.fingerName}${i.shift ? ' with shift held' : ''}.`);
      }
    }
  }

  useKeydown((e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (mode === 'intro') {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startTyping(); }
      else if (e.key === 'Escape') navigate('/');
      return;
    }
    if (mode === 'results') {
      if (e.key === 'Escape') navigate('/');
      else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); sound.ui(); setup(); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        const next = C.next(L);
        if (result && result.rec.clean >= req.reps && next) navigate(C.route(next));
        else { sound.ui(); setup(); }
      }
      return;
    }
    if (e.key === 'Escape') { navigate('/'); return; }
    onType(e);
  });

  const done = mode === 'results';
  const ch = done ? null : text[view.idx] ?? null;
  const hintCh = text[Math.min(view.idx, text.length - 1)] ?? null; // the hint keeps the last key once finished
  const ki = hintCh != null ? info(hintCh) : null;
  const mv = hintCh != null ? moveFor(hintCh) : null;
  // anchor drills: the anchor needed now (or next), and whether it is held
  const anc = done ? null : anchorNext(built.anchors, view.idx);
  const ancHeld = !!anc && held.has(anc.key);
  const ancNow = !!anc && !!anchorAt(built.anchors, view.idx);
  const blind = !!L.blind;
  const strikes = L.strikes || (built.twist === 'slip' ? 1 : 0);
  const gap = view.idx - view.ghost;

  return (
    <section className={`lesson ${settings.hands ? '' : 'hands-off'}${blind ? ' is-blind' : ''}`}>
      <header className="lesson-bar">
        <Link className="btn btn--soft btn--sm" to="/">{icons.back}<span>Map</span></Link>
        <div className="lesson-title">
          <span className="mono-label">{L.free ? 'Revision' : `Lesson ${L.num} · ${L.unit.title}`} · <span className={`lvl lvl--${L.level}`}>{L.levelLabel}</span></span>
          <h1>{L.title}</h1>
        </div>
        <div className="live">
          <span className="goal-chip">Pass: {C.reqText(L)}{req.reps > 1 ? <> <b data-reps>{cleanShown}/{req.reps}</b></> : null}</span>
          {strikes > 1 ? (
            <div className="live-stat live-strikes" aria-label={`${view.errors} of ${strikes} strikes`}>
              <b>{Array.from({ length: strikes }, (_, i) => <i key={i} className={i < view.errors ? 'on' : ''}>✗</i>)}</b><span>strikes</span>
            </div>
          ) : null}
          <div className="live-stat"><b data-wpm>{view.wpm}</b><span>wpm</span></div>
          <div className="live-stat"><b data-acc>{view.acc}</b><span>% accuracy</span></div>
        </div>
      </header>
      <div className="caps-warning" data-caps hidden={!caps}>Caps Lock is on</div>
      {anc && (
        <div className={`anchor-bar ${ancHeld ? 'is-held' : ancNow ? 'is-up' : ''}`} role="status" aria-live="polite">
          <span className={`cap cap--sm f-${info(anc.key).finger}`}>{keyName(anc.key)}</span>
          <span>{ancHeld ? <>Anchor held. Keep <b>{keyName(anc.key)}</b> down and type.</> : ancNow ? <><b>Hold {keyName(anc.key)}</b> down to type. Keys typed without it count as mistakes.</> : <>Next: let go, then <b>hold {keyName(anc.key)}</b>.</>}</span>
        </div>
      )}
      {built.twist && built.twist !== 'anchor' && !done && (
        <div className={`anchor-bar twist-bar ${built.twist === 'pacer' && view.started && gap <= 4 ? 'is-up' : ''}`} role="status">
          <span className="tuned-tag">{C.TWISTS[built.twist].name}</span>
          <span>
            {built.twist === 'pacer' && (view.started ? <>Ghost at <b>{built.pacer} wpm</b>, <b>{Math.max(0, gap)}</b> {gap === 1 ? 'letter' : 'letters'} behind you.</> : <>The <b>{built.pacer} wpm</b> ghost starts on your first key.</>)}
            {built.twist === 'fog' && <>Only the next <b>{built.fog} letters</b> show. Answer each one as it appears.</>}
            {built.twist === 'slip' && <><b>One mistake</b> ends the run.</>}
          </span>
        </div>
      )}
      {mode === 'type' && !built.twist && !L.strikes && <Tuned keys={built.tuned} className="tuned--bar" />}
      <div className="text-card">
        <div className="progress"><span data-progress style={{ transform: `scaleX(${view.idx / text.length})` }} /></div>
        <div className="typing-viewport"><TypingText key={text} text={text} view={view} textRef={textEl} fog={built.fog} pacer={!!built.pacer} /></div>
        <p className="next-hint" data-hint>
          {blind
            ? <span>No keyboard, no hints: eyes on the text. {strikes ? <b>{strikes - view.errors} {strikes - view.errors === 1 ? 'strike' : 'strikes'} left.</b> : null}</span>
            : ki && hintCh != null && <>
                <span className={`finger-dot f-${ki.finger}`} /><span>Next</span> <kbd>{hintCh === ' ' ? 'space' : hintCh}</kbd> <span>{ki.fingerName}</span>
                {mv && <span className="muted">· {mv.text}</span>}
                {ki.shift && <> <span>+ hold <kbd>{ki.shiftId === 'ShiftLeft' ? 'left' : 'right'} shift</kbd></span></>}
                {!view.started && <> <span className="muted">· the timer starts on your first key</span></>}
              </>}
        </p>
      </div>
      {!blind && (
        <div className="kb-wrap" data-kb>
          <Keyboard ref={kb} next={ch} active={[...L.allowed]} anchors={anc ? [{ key: anc.key, held: ancHeld }] : undefined} />
          <Hands fingers={ch != null ? fingersFor(ch) : []} hold={anc ? [info(anc.key).finger] : []} />
        </div>
      )}
      <div data-overlay>
        {mode === 'intro' && (twist ? <TwistIntro L={L} built={built} onStart={startTyping} /> : <Intro L={L} onStart={startTyping} />)}
        {mode === 'results' && result && <Results L={L} r={result} onRetry={() => { sound.ui(); setup(); }} />}
      </div>
    </section>
  );
}
