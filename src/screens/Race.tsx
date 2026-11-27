/* Rival Race — type the line to drive your car; a rival drives at a fixed speed. Finish first, cleanly. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as C from '../lib/curriculum';
import type { GameConfig, Lesson } from '../lib/curriculum';
import { store, type KeyStats, type RecordOutcome } from '../lib/store';
import { sound } from '../lib/sound';
import { hopMark, rand, reducedMotion, replayClass } from '../lib/util';
import { PAL as P } from '../games/meta';
import { icons } from '../lib/icons';
import { Overlay, ResultStars } from '../components/ui';
import { useKeydown } from '../lib/hooks';
import { Link } from '../components/Link';
import { navigate } from '../lib/router';

type State = 'intro' | 'countdown' | 'race' | 'over';
interface Run { text: string; idx: number; keys: number; errors: number; startT: number; endT: number; keyStats: KeyStats; rivalDoneAt: number; wrong: Set<number> }
interface View { idx: number; wrong: Set<number>; errTick: number; errAt: number }
interface Result { wpm: number; a: number; firstAcross: boolean; accOk: boolean; won: boolean; stars: number; rec: RecordOutcome | null; best: boolean; next: Lesson | null; errors: number; reached: number }

const blankRun = (text: string): Run => ({ text, idx: 0, keys: 0, errors: 0, startT: 0, endT: 0, keyStats: {}, rivalDoneAt: 0, wrong: new Set() });

/* Count a hit or a miss for a character. */
function tally(stats: KeyStats, ch: string, k: 'h' | 'm') {
  const s = stats[ch] || (stats[ch] = { h: 0, m: 0 });
  s[k]++;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number | number[]) {
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
}

export function RaceScreen({ cfg }: { cfg: GameConfig }) {
  const L = cfg.lesson || null;
  const backRoute = L ? '/' : '/games';
  const rivalWpm = cfg.rival || 20;
  const needAcc = L ? (cfg.req?.acc ?? 0) : 0;
  const cps = (rivalWpm * 5) / 60;
  const makeText = () => (cfg.text ? cfg.text() : 'the quick fox').replace(/\s+/g, ' ').trim();

  const canvas = useRef<HTMLCanvasElement>(null);
  const textEl = useRef<HTMLDivElement>(null);
  const st = useRef<State>('intro');
  const fx = useRef({ shake: 0, wrongFlash: 0, dash: 0 });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const [text, setText] = useState(makeText);
  const run = useRef<Run>(blankRun(text));
  const [state, setStateView] = useState<State>('intro');
  const [view, setView] = useState<View>({ idx: 0, wrong: new Set(), errTick: 0, errAt: -1 });
  const [youWpmShown, setYouWpm] = useState(0);
  const [accShown, setAcc] = useState(100);
  const [errShown, setErr] = useState(0);
  const [count, setCount] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [round, setRound] = useState(0);

  const setState = (s: State) => { st.current = s; setStateView(s); };
  const elapsed = () => { const R = run.current; return R.startT ? ((R.endT || performance.now()) - R.startT) / 1000 : 0; };
  const youWpm = () => { const t = elapsed(); return t > 1 ? Math.round((run.current.idx / 5) / (t / 60)) : 0; };
  const acc = () => { const R = run.current; return R.keys ? Math.round(100 * (R.keys - R.errors) / R.keys) : 100; };
  const rivalProgress = () => Math.min(1, (elapsed() * cps) / run.current.text.length);
  const hud = () => { setYouWpm(youWpm()); setAcc(acc()); setErr(run.current.errors); };

  // keep the current letter at about a third of the strip
  useLayoutEffect(() => {
    const el = textEl.current;
    const s = el?.children[view.idx] as HTMLElement | undefined;
    if (!el || !s || !el.parentElement) return;
    const strip = el.parentElement.clientWidth;
    el.style.transform = `translateX(${Math.round(strip * 0.32 - s.offsetLeft)}px)`;
  }, [view.idx, text]);

  useLayoutEffect(() => {
    if (!view.errTick) return;
    replayClass(textEl.current?.children[view.idx], 'is-error');
  }, [view.errTick, view.idx]);

  function finish(youFinished: boolean) {
    if (st.current !== 'race') return;
    setState('over');
    const R = run.current;
    R.endT = performance.now();
    sound.music.stop();
    const wpm = youWpm();
    const a = acc();
    const ms = R.endT - R.startT;
    const firstAcross = youFinished && !R.rivalDoneAt;
    const accOk = a >= needAcc;
    const won = firstAcross && accOk;
    store.recordKeys(R.keyStats);
    let stars = 0;
    let rec: RecordOutcome;
    if (L) {
      if (won) stars = Math.min(5, 1 + Number(a >= 97) + Number(a >= 99) + Number(wpm >= rivalWpm * 1.15) + Number(wpm >= rivalWpm * 1.3 && a >= 98));
      rec = store.recordLesson(L.id, { stars, wpm, acc: a, ms, met: won, reps: L.req.reps });
    } else {
      store.addSeconds(ms / 1000);
      rec = { xp: store.addXP(firstAcross ? 10 : 3) };
    }
    const best = !L && firstAcross && store.recordGame(cfg.key, wpm);
    store.logGame({ game: 'race', mode: cfg.mode, set: cfg.setId || null, rival: rivalWpm, lesson: L ? L.id : null, wpm, acc: a, result: L ? (won ? 'passed' : 'failed') : (firstAcross ? 'won' : 'lost') });
    if (won || (!L && firstAcross)) sound.success(); else sound.fail();
    if (won) timers.current.push(setTimeout(hopMark, 200));
    hud();
    setResult({ wpm, a, firstAcross, accOk, won, stars, rec, best, next: L ? C.next(L) : null, errors: R.errors, reached: Math.round(100 * R.idx / R.text.length) });
    setRound((n) => n + 1);
  }

  // The canvas: sky, road, start + finish lines, and two cars.
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const ctx = cv.getContext('2d') as CanvasRenderingContext2D;
    let W = 0, H = 0, raf = 0, last = 0;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = cv.clientWidth;
      H = cv.clientHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    function car(x: number, y: number, color: string, label: string, wobble: number) {
      ctx.save();
      ctx.translate(x + (wobble ? rand(-wobble, wobble) : 0), y);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(0, 22, 46, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      roundRect(ctx, -44, -10, 88, 28, 10);
      ctx.fill();
      ctx.beginPath();
      roundRect(ctx, -22, -26, 46, 22, [12, 14, 2, 2]);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect(-14, -21, 15, 13);
      ctx.fillRect(5, -21, 14, 13);
      ctx.fillStyle = P.ink;
      ctx.beginPath(); ctx.arc(-24, 18, 10, 0, Math.PI * 2); ctx.arc(26, 18, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#9aa0ad';
      ctx.beginPath(); ctx.arc(-24, 18, 4, 0, Math.PI * 2); ctx.arc(26, 18, 4, 0, Math.PI * 2); ctx.fill();
      ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = P.ink;
      ctx.fillText(label, 0, 4);
      ctx.restore();
    }

    function draw(dt: number) {
      const f = fx.current;
      const state = st.current;
      ctx.save();
      if (f.shake > 0 && !reducedMotion()) ctx.translate(rand(-f.shake, f.shake), rand(-f.shake, f.shake));
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#9fd8f7');
      g.addColorStop(0.45, '#d9f0fb');
      g.addColorStop(0.46, '#7fcf9c');
      g.addColorStop(1, '#5fb97d');
      ctx.fillStyle = g;
      ctx.fillRect(-20, -20, W + 40, H + 40);

      const roadTop = H * 0.5, roadH = Math.min(220, H * 0.42);
      ctx.fillStyle = '#3b4150';
      ctx.fillRect(0, roadTop, W, roadH);
      ctx.fillStyle = '#f4f1e6';
      ctx.fillRect(0, roadTop - 4, W, 4);
      ctx.fillRect(0, roadTop + roadH, W, 4);
      // lane divider, scrolls while racing
      if (state === 'race') f.dash = (f.dash + dt * 160) % 60;
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (let x = -60 + f.dash; x < W; x += 60) ctx.fillRect(x, roadTop + roadH / 2 - 2, 30, 4);

      const x0 = 70, x1 = W - 90;
      // start + finish lines
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillRect(x0 - 2, roadTop, 4, roadH);
      const sq = roadH / 10;
      for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 ? P.ink : P.white;
        ctx.fillRect(x1 + 40 + j * sq, roadTop + i * sq, sq, sq);
      }

      const R = run.current;
      const pYou = R.text.length ? R.idx / R.text.length : 0;
      const pRival = state === 'intro' || state === 'countdown' ? 0 : rivalProgress();
      f.wrongFlash = Math.max(0, f.wrongFlash - dt * 4);
      const youColor = f.wrongFlash > 0 ? P.coral : P.pear;
      car(x0 + (x1 - x0) * pRival, roadTop + roadH * 0.27, '#b18cf0', `${rivalWpm}`, 0);
      car(x0 + (x1 - x0) * pYou, roadTop + roadH * 0.75, youColor, 'YOU', f.wrongFlash * 4);
      ctx.restore();
      f.shake = Math.max(0, f.shake - dt * 30);
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      if (st.current === 'race') {
        const R = run.current;
        if (!R.rivalDoneAt && rivalProgress() >= 1) { R.rivalDoneAt = performance.now(); finish(false); }
        hud();
      }
      draw(dt);
    }

    window.addEventListener('resize', resize);
    resize();
    raf = requestAnimationFrame(frame);
    const ts = timers.current;
    return () => {
      cancelAnimationFrame(raf);
      ts.forEach(clearTimeout);
      window.removeEventListener('resize', resize);
      sound.music.stop();
      if (st.current === 'race') {
        const R = run.current;
        store.addSeconds(elapsed());
        if (R.idx > 0) store.logGame({ game: 'race', mode: cfg.mode, set: cfg.setId || null, rival: rivalWpm, lesson: L ? L.id : null, wpm: youWpm(), acc: acc(), result: 'quit' });
        st.current = 'over';
      }
    };
    // the canvas loop lives for the whole screen and reads everything else from refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function countdown() {
    sound.unlock();
    run.current = blankRun(makeText());
    setText(run.current.text);
    setView({ idx: 0, wrong: new Set(), errTick: 0, errAt: -1 });
    hud();
    setResult(null);
    setState('countdown');
    setCount(null);
    ['3', '2', '1', 'Go!'].forEach((n, i) => timers.current.push(setTimeout(() => {
      if (st.current !== 'countdown') return;
      setCount(n);
      sound.count(i === 3);
      if (i === 3) timers.current.push(setTimeout(go, 300));
    }, i * 600)));
  }
  function go() {
    if (st.current !== 'countdown') return;
    setState('race');
    run.current.startT = performance.now();
    sound.music.start('bright');
  }

  function onType(e: KeyboardEvent) {
    const k = e.key;
    if (k === 'Backspace' || k === ' ') e.preventDefault();
    if (k.length !== 1) return;
    e.preventDefault();
    const R = run.current;
    R.keys++;
    const expected = R.text[R.idx];
    if (k === expected) {
      tally(R.keyStats, expected, 'h');
      R.idx++;
      if (k === ' ') sound.space(); else sound.key();
      setView((v) => ({ ...v, idx: R.idx, errAt: -1 }));
      if (R.idx >= R.text.length) { finish(true); return; }
    } else {
      R.errors++;
      tally(R.keyStats, expected, 'm');
      sound.error();
      fx.current.wrongFlash = 1;
      fx.current.shake = 4;
      R.wrong.add(R.idx);
      setView((v) => ({ ...v, wrong: new Set(R.wrong), errAt: R.idx, errTick: v.errTick + 1 }));
    }
    hud();
  }

  useKeydown((e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    const s = st.current;
    if (s === 'race') {
      if (k === 'Escape') { navigate(backRoute); return; }
      onType(e);
      return;
    }
    if (s === 'intro') {
      if (k === 'Enter' || k === ' ') { e.preventDefault(); countdown(); } else if (k === 'Escape') navigate(backRoute);
    } else if (s === 'over') {
      const next = result && result.won ? result.next : null;
      if (k === 'Escape') navigate(backRoute);
      else if (k === 'Enter') { e.preventDefault(); if (next) navigate(C.route(next)); else countdown(); }
      else if (k === 'r' || k === 'R') { e.preventDefault(); countdown(); }
    }
  });

  const cls = (n: number, ch: string) => {
    let c = ch === ' ' ? 'c sp' : 'c';
    if (n < view.idx) c += ' is-done';
    if (n === view.idx) c += ' is-current';
    if (view.wrong.has(n)) c += ' was-wrong';
    if (n === view.idx && view.errAt === n) c += ' is-error';
    return c;
  };

  return (
    <section className="game race">
      <canvas ref={canvas} aria-label="Race track" />
      <div className="hud">
        <Link className="btn btn--soft btn--sm" to={backRoute}>{icons.back}<span>Quit</span></Link>
        <span className="hud-chip">You <b data-you>{youWpmShown}</b> wpm</span>
        <span className="hud-chip is-rival">Rival <b>{rivalWpm}</b> wpm</span>
        <span className={`hud-chip${needAcc && accShown < needAcc ? ' is-bad' : ''}`} data-acc-chip>Accuracy <b data-acc>{accShown}%</b></span>
        <span className="hud-chip">Mistakes <b data-err>{errShown}</b></span>
      </div>
      <div className="race-strip">
        <div className="race-text" data-text ref={textEl}>
          {[...text].map((ch, n) => <span key={n} className={cls(n, ch)}>{ch === ' ' ? ' ' : ch}</span>)}
        </div>
      </div>
      <div data-layer>
        {state === 'intro' && (
          <Overlay>
            <span className="mono-label">{L ? `Lesson ${L.num} · ${L.levelLabel}` : cfg.setLabel || ''} · race</span>
            <h2>{L ? L.title : 'Rival Race'}</h2>
            <div className="how">
              <div><kbd>a</kbd><span>Type the line at the bottom. Every correct key moves your car forward.</span></div>
              <div><kbd>{rivalWpm}</kbd><span>The purple rival drives at a steady {rivalWpm} wpm and never makes mistakes.</span></div>
              <div><kbd>✗</kbd><span>A wrong key stops your car until you type the right one.</span></div>
              {L && <div><kbd>★</kbd><span><b>To pass:</b> cross the line first with {needAcc}%+ accuracy.</span></div>}
              <div><kbd>esc</kbd><span>Quit the race.</span></div>
            </div>
            <div className="card-actions"><Link className="btn btn--outline" to={backRoute}>Back</Link><button className="btn btn--lg" data-start autoFocus onClick={countdown}>Ready <kbd>⏎</kbd></button></div>
          </Overlay>
        )}
        {state === 'countdown' && <div className="countdown" aria-live="assertive">{count && <span key={count}>{count}</span>}</div>}
        {state === 'over' && result && <RaceOver key={round} L={L} r={result} rivalWpm={rivalWpm} needAcc={needAcc} backRoute={backRoute} onAgain={countdown} />}
      </div>
    </section>
  );
}

function RaceOver({ L, r, rivalWpm, needAcc, backRoute, onAgain }: { L: Lesson | null; r: Result; rivalWpm: number; needAcc: number; backRoute: string; onAgain: () => void }) {
  const { wpm, a, firstAcross, accOk, won, stars, rec, best, next } = r;
  const happy = won || (!L && firstAcross);
  const title = happy ? 'You won the race!' : !firstAcross ? 'The rival won' : 'Too many mistakes';
  const note = !firstAcross
    ? `The rival types at ${rivalWpm} wpm. You reached ${wpm} wpm and ${r.reached}% of the line. Keep your eyes on the text and your fingers on home row.`
    : !accOk
      ? `You crossed first, but accuracy was ${a}%. You need ${needAcc}% to pass. A clean race beats a fast, sloppy one.`
      : stars && stars < 5 ? `Win with 99% accuracy and ${Math.round(rivalWpm * 1.3)} wpm for 5 stars.` : 'Clean and fast.';
  const goNext = won && next;
  return (
    <Overlay>
      <span className={`mark mark--lg ${happy ? '' : 'is-sad'}`} />
      <h2>{title}</h2>
      {L && <ResultStars count={stars} />}
      {rec && rec.xp ? <span className="badge badge--xp">+{rec.xp} XP</span> : null}
      {best && <span className="badge">New best speed</span>}
      {rec && rec.firstPass && next && <span className="badge">Next lesson unlocked</span>}
      <div className="result-grid">
        <div className="stat"><span className="stat-v">{wpm}</span><span className="stat-l">your wpm</span></div>
        <div className="stat"><span className="stat-v">{rivalWpm}</span><span className="stat-l">rival wpm</span></div>
        <div className={`stat ${accOk ? '' : 'is-bad'}`}><span className="stat-v">{a}%</span><span className="stat-l">accuracy{L ? ` (need ${needAcc})` : ''}</span></div>
        <div className="stat"><span className="stat-v">{r.errors}</span><span className="stat-l">mistakes</span></div>
      </div>
      <p className="result-note">{note}</p>
      <div className="card-actions">
        <Link className="btn btn--outline" to={backRoute}>Back <kbd>esc</kbd></Link>
        <button className={`btn ${goNext ? 'btn--soft' : ''}`} data-again onClick={onAgain}>Race again <kbd>{goNext ? 'R' : '⏎'}</kbd></button>
        {goNext && <Link className="btn" to={C.route(next)} data-next>Next lesson <kbd>⏎</kbd></Link>}
      </div>
    </Overlay>
  );
}
