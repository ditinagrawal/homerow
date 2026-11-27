/* The typing lesson: text, live stats, keyboard + hands, intro card and results. */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import * as C from '../lib/curriculum';
import type { Lesson } from '../lib/curriculum';
import { store, type KeyStats, type RecordOutcome } from '../lib/store';
import { sound } from '../lib/sound';
import { fmtTime, hopMark, replayClass, toast } from '../lib/util';
import { FINGER, fingersFor, idFromEvent, info } from '../lib/keyboard';
import { icons } from '../lib/icons';
import { Hands, Keyboard, type KeyboardHandle } from '../components/Keyboard';
import { CountUp, Overlay, ResultStars } from '../components/ui';
import { useKeydown } from '../lib/hooks';
import { Link } from '../components/Link';
import { navigate } from '../lib/router';

type Mode = 'intro' | 'type' | 'results';

interface Run {
  text: string; idx: number; errors: number; keystrokes: number; startT: number; endT: number;
  keyStats: KeyStats; wrongHere: number; wrong: Set<number>;
}
interface View { idx: number; wrong: Set<number>; errAt: number; errTick: number; wpm: number; acc: number; started: boolean }
interface Result { wpm: number; acc: number; ms: number; stars: number; rec: RecordOutcome & { clean: number }; met: boolean; accOk: boolean; wpmOk: boolean; errors: number; missed: string[] }

const newRun = (text: string): Run => ({ text, idx: 0, errors: 0, keystrokes: 0, startT: 0, endT: 0, keyStats: {}, wrongHere: 0, wrong: new Set() });
/* Count a hit or a miss for a character. */
function tally(stats: KeyStats, ch: string, k: 'h' | 'm') {
  const s = stats[ch] || (stats[ch] = { h: 0, m: 0 });
  s[k]++;
}

const freshView = (): View => ({ idx: 0, wrong: new Set(), errAt: -1, errTick: 0, wpm: 0, acc: 100, started: false });

/* The text, built word by word so lines only break between words. */
function TypingText({ text, view, textRef }: { text: string; view: View; textRef: RefObject<HTMLDivElement | null> }) {
  let i = 0;
  const parts = text.split(' ');
  const cls = (n: number, sp = false) => {
    let c = sp ? 'c sp' : 'c';
    if (n < view.idx) c += ' is-done';
    if (n === view.idx) c += ' is-current';
    if (view.wrong.has(n)) c += ' was-wrong';
    if (n === view.idx && view.errAt === n) c += ' is-error';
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
  return (
    <Overlay labelledBy="intro-title">
      <span className="mono-label">New {keys.length > 1 ? 'keys' : 'key'}</span>
      <h2 id="intro-title">{L.title}</h2>
      {many
        ? <div className="keys-row">
            <div className="key-intro"><span className={`cap cap--lg cap--wide f-${FINGER[first.shiftId as string]}`}>shift</span><span>{first.shiftId === 'ShiftLeft' ? 'left pinky' : 'right pinky'}</span></div>
            <div className="key-intro"><span className="cap cap--lg cap--wide">{keys.slice(0, 5).join(' ')}</span><span>other hand types</span></div>
          </div>
        : <div className="keys-row">{keys.map((k) => {
            const i = info(k);
            return <div key={k} className="key-intro"><span className={`cap cap--lg f-${i.finger}`}>{k.toUpperCase()}</span><span>{i.fingerName}{i.shift ? ' + shift' : ''}</span></div>;
          })}</div>}
      <div data-mini><Hands fingers={[...fingers] as ReturnType<typeof fingersFor>} /></div>
      <p className="muted">{L.tip || ''}</p>
      <div className="card-actions"><button className="btn btn--lg" data-go autoFocus onClick={onStart}>Start <kbd>⏎</kbd></button></div>
    </Overlay>
  );
}

function Results({ L, r, onRetry }: { L: Lesson; r: Result; onRetry: () => void }) {
  const req = L.req;
  const next = C.next(L);
  const { rec, met, stars, wpm, acc } = r;
  const complete = rec.clean >= req.reps;
  const head = !met ? 'Not yet.' : !complete ? 'Clean run!' : stars === 5 ? 'Flawless.' : stars >= 3 ? 'Nicely done.' : 'Passed.';
  let note: string;
  if (!met) {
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
  const [text, setText] = useState(() => C.text(L)); // fresh text on every attempt
  const run = useRef<Run>(newRun(text));
  const [view, setView] = useState<View>(freshView);
  const [mode, setMode] = useState<Mode>(() => (L.kind === 'new' && !L.noIntro ? 'intro' : 'type'));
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

  function setup() {
    clearInterval(timer.current);
    run.current = newRun(C.text(L));
    lastTop.current = -1;
    if (textEl.current) textEl.current.style.transform = 'translateY(0)';
    setText(run.current.text);
    setView(freshView());
    setResult(null);
    setMode('type');
  }

  function startTyping() {
    sound.unlock();
    sound.ui();
    setMode('type');
  }

  function finish() {
    const R = run.current;
    R.endT = performance.now();
    clearInterval(timer.current);
    const ms = R.endT - R.startT;
    const wpm = Math.round((R.text.length / 5) / (ms / 60000));
    const accExact = 100 * (R.keystrokes - R.errors) / R.keystrokes;
    const acc = Math.floor(accExact);
    const accOk = acc >= req.acc;
    const wpmOk = !req.wpm || wpm >= req.wpm;
    const met = accOk && wpmOk;
    const stars = starsFor(L, wpm, accExact, met);
    const rec = store.recordLesson(L.id, { stars, wpm, acc, ms, met, reps: req.reps });
    store.recordKeys(R.keyStats);
    const missed = Object.keys(R.keyStats).filter((c) => R.keyStats[c].m > 0).sort((a, b) => R.keyStats[b].m - R.keyStats[a].m).slice(0, 4);
    setCleanShown(Math.min(rec.clean, req.reps));
    if (met) { sound.success(); setTimeout(hopMark, 200); } else sound.fail();
    setResult({ wpm, acc, ms, stars, rec, met, accOk, wpmOk, errors: R.errors, missed });
    setMode('results');
  }

  function onType(e: KeyboardEvent) {
    const k = e.key;
    if (e.getModifierState) setCaps(e.getModifierState('CapsLock'));
    if (k === 'Shift') { kb.current?.flash(idFromEvent(e)); return; }
    if (k === 'Backspace') { e.preventDefault(); return; }
    if (k.length !== 1) return;
    e.preventDefault();

    const R = run.current;
    if (!R.startT) { R.startT = performance.now(); timer.current = setInterval(updateLive, 400); }
    R.keystrokes++;
    const expected = R.text[R.idx];
    const pressedId = idFromEvent(e);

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
      R.errors++;
      R.wrongHere++;
      tally(R.keyStats, expected, 'm');
      kb.current?.flash(pressedId, false);
      sound.error();
      R.wrong.add(R.idx);
      setView((v) => ({ ...v, wrong: new Set(R.wrong), errAt: R.idx, errTick: v.errTick + 1, started: true, ...live() }));
      if (R.wrongHere === 3) {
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

  return (
    <section className={`lesson ${settings.hands ? '' : 'hands-off'}`}>
      <header className="lesson-bar">
        <Link className="btn btn--soft btn--sm" to="/">{icons.back}<span>Map</span></Link>
        <div className="lesson-title">
          <span className="mono-label">{L.free ? 'Revision' : `Lesson ${L.num} · ${L.unit.title}`} · <span className={`lvl lvl--${L.level}`}>{L.levelLabel}</span></span>
          <h1>{L.title}</h1>
        </div>
        <div className="live">
          <span className="goal-chip">Pass: {C.reqText(L)}{req.reps > 1 ? <> <b data-reps>{cleanShown}/{req.reps}</b></> : null}</span>
          <div className="live-stat"><b data-wpm>{view.wpm}</b><span>wpm</span></div>
          <div className="live-stat"><b data-acc>{view.acc}</b><span>% accuracy</span></div>
        </div>
      </header>
      <div className="caps-warning" data-caps hidden={!caps}>Caps Lock is on</div>
      <div className="text-card">
        <div className="progress"><span data-progress style={{ transform: `scaleX(${view.idx / text.length})` }} /></div>
        <div className="typing-viewport"><TypingText key={text} text={text} view={view} textRef={textEl} /></div>
        <p className="next-hint" data-hint>
          {ki && hintCh != null && <>
            <span className={`finger-dot f-${ki.finger}`} /><span>Next</span> <kbd>{hintCh === ' ' ? 'space' : hintCh}</kbd> <span>{ki.fingerName}</span>
            {ki.shift && <> <span>+ hold <kbd>{ki.shiftId === 'ShiftLeft' ? 'left' : 'right'} shift</kbd></span></>}
            {!view.started && <> <span className="muted">· the timer starts on your first key</span></>}
          </>}
        </p>
      </div>
      <div className="kb-wrap" data-kb>
        <Keyboard ref={kb} next={ch} active={[...L.allowed]} />
        <Hands fingers={ch != null ? fingersFor(ch) : []} />
      </div>
      <div data-overlay>
        {mode === 'intro' && <Intro L={L} onStart={startTyping} />}
        {mode === 'results' && result && <Results L={L} r={result} onRetry={() => { sound.ui(); setup(); }} />}
      </div>
    </section>
  );
}
