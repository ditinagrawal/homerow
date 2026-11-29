/* Typing test: a timed or fixed-length run on common English words, scored the way the big typing sites do.
   wpm counts only correctly typed words (plus their spaces), raw counts every character, accuracy is per keystroke.
   Backspace fixes the current word, or steps back into the previous word if it has a mistake. Tab restarts. */
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { store, type KeyStats, type TestPrefs } from '../lib/store';
import { sound } from '../lib/sound';
import { words as W } from '../lib/words';
import { clamp, pick, randInt } from '../lib/util';
import { icons } from '../lib/icons';
import { CountUp } from '../components/ui';
import { useKeydown } from '../lib/hooks';

type Phase = 'ready' | 'run' | 'done';
interface Sample { s: number; wpm: number; raw: number; errs: number }
interface Test {
  words: string[]; inputs: string[]; cur: number; capNext: boolean;
  startT: number; endT: number; keys: number; okKeys: number;
  secChars: number; secErrs: number; samples: Sample[]; keyStats: KeyStats;
}
interface Counts { wordChars: number; correct: number; incorrect: number; extra: number; missed: number }
interface Result extends Counts {
  wpm: number; raw: number; acc: number; consistency: number; seconds: number; samples: Sample[];
  key: string; best: boolean; prev: number; xp: number; valid: boolean; tricky: string[];
}

const TIMES = [15, 30, 60, 120];
const COUNTS = [10, 25, 50, 100];
const MAX_EXTRA = 10;

const testKey = (p: TestPrefs) => `${p.mode} ${p.mode === 'time' ? p.time : p.words}${p.punct ? ' · punctuation' : ''}${p.nums ? ' · numbers' : ''}`;
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/* More words for the test. Punctuation adds capitals, commas, full stops and the odd question or quote. */
function more(t: Test, p: TestPrefs, n: number) {
  for (let i = 0; i < n; i++) {
    let w = pick(W.COMMON);
    if (w === t.words[t.words.length - 1]) w = pick(W.COMMON);
    if (p.nums && Math.random() < 0.1) w = String(randInt(0, Math.random() < 0.5 ? 99 : 9999));
    if (p.punct) {
      if (t.capNext) { w = cap(w); t.capNext = false; }
      const r = Math.random();
      if (r < 0.09) w += ',';
      else if (r < 0.16) { w += pick(['.', '.', '.', '?', '!']); t.capNext = true; }
      else if (r < 0.18) w = `"${w}"`;
      else if (r < 0.19) w += ';';
    }
    t.words.push(w);
  }
}
function fresh(p: TestPrefs): Test {
  const t: Test = { words: [], inputs: [], cur: 0, capNext: true, startT: 0, endT: 0, keys: 0, okKeys: 0, secChars: 0, secErrs: 0, samples: [], keyStats: {} };
  more(t, p, p.mode === 'words' ? p.words : 120);
  return t;
}

/* Character counts so far. A finished last word counts as committed. */
function count(t: Pick<Test, 'words' | 'inputs' | 'cur'>, final = false): Counts {
  const c: Counts = { wordChars: 0, correct: 0, incorrect: 0, extra: 0, missed: 0 };
  for (let i = 0; i <= t.cur && i < t.words.length; i++) {
    const w = t.words[i];
    const inp = t.inputs[i] || '';
    const committed = i < t.cur || (final && inp === w);
    if (!committed && !inp) break;
    for (let j = 0; j < Math.max(w.length, inp.length); j++) {
      if (j < inp.length) { if (j < w.length) { if (inp[j] === w[j]) c.correct++; else c.incorrect++; } else c.extra++; }
      else if (committed) c.missed++;
    }
    if (committed && inp === w) c.wordChars += w.length + (i < t.words.length - 1 ? 1 : 0);
    else if (!committed && w.startsWith(inp)) c.wordChars += inp.length;
  }
  return c;
}
const perMin = (chars: number, ms: number) => (ms > 0 ? (chars / 5) / (ms / 60000) : 0);

/* ---------- Results chart: speed over the test, errors marked ---------- */
function TestChart({ samples }: { samples: Sample[] }) {
  const el = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  useLayoutEffect(() => {
    const box = el.current;
    if (!box) return;
    const ro = new ResizeObserver(() => setW(box.clientWidth));
    ro.observe(box);
    setW(box.clientWidth);
    return () => ro.disconnect();
  }, []);
  const H = 220;
  const pad = { l: 34, r: 40, t: 14, b: 26 };
  const n = samples.length;
  const max = Math.max(40, Math.ceil(Math.max(...samples.map((p) => Math.max(p.wpm, p.raw))) / 40) * 40); // quarters land on round numbers
  const x = (i: number) => pad.l + (n === 1 ? 0 : (i / (n - 1)) * (w - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const path = (k: 'wpm' | 'raw') => samples.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[k]).toFixed(1)}`).join(' ');
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));
  const xEvery = Math.max(1, Math.ceil(n / 8));
  const move = (e: MouseEvent) => {
    const r = (e.currentTarget as SVGRectElement).ownerSVGElement?.getBoundingClientRect();
    if (!r) return;
    const mx = ((e.clientX - r.left) / r.width) * w;
    setHover(clamp(Math.round(((mx - pad.l) / (w - pad.l - pad.r)) * (n - 1)), 0, n - 1));
  };
  const hp = hover != null ? samples[hover] : null;
  const last = samples[n - 1];
  return (
    <div className="tt-chart" ref={el}>
      <div className="tt-legend" aria-hidden="true">
        <span><i className="sw sw--wpm" />wpm</span><span><i className="sw sw--raw" />raw</span><span><i className="sw sw--err">×</i>errors</span>
      </div>
      {w > 0 && (
        <svg viewBox={`0 0 ${w} ${H}`} role="img" aria-label={`Speed over ${n} seconds: ended at ${last.wpm} wpm, raw ${last.raw}, ${samples.reduce((a, s) => a + s.errs, 0)} errors`}>
          <g className="grid">{ticks.map((v) => <line key={v} x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} />)}</g>
          <g className="axis">
            {ticks.map((v) => <text key={v} x={pad.l - 8} y={y(v) + 4} textAnchor="end">{v}</text>)}
            {samples.map((p, i) => (i % xEvery === 0 || i === n - 1 ? <text key={i} x={x(i)} y={H - 6} textAnchor="middle">{p.s}</text> : null))}
          </g>
          <path className="ln ln--raw" d={path('raw')} />
          <path className="ln ln--wpm" d={path('wpm')} />
          {samples.map((p, i) => (p.errs ? <text key={i} className="err-x" x={x(i)} y={y(p.raw) + 4} textAnchor="middle">×</text> : null))}
          <text className="end-label" x={x(n - 1) + 6} y={y(last.wpm) + 4}>wpm</text>
          {Math.abs(y(last.raw) - y(last.wpm)) > 14 && <text className="end-label" x={x(n - 1) + 6} y={y(last.raw) + 4}>raw</text>}
          {hp && hover != null && (
            <g>
              <line className="cross" x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} />
              <circle className="dot dot--raw" cx={x(hover)} cy={y(hp.raw)} r="4.5" />
              <circle className="dot dot--wpm" cx={x(hover)} cy={y(hp.wpm)} r="4.5" />
            </g>
          )}
          <rect x={pad.l} y="0" width={Math.max(0, w - pad.l - pad.r)} height={H} fill="transparent" onMouseMove={move} onMouseLeave={() => setHover(null)} />
        </svg>
      )}
      {hp && hover != null && (
        <div className="tooltip" style={{ left: `${(x(hover) / w) * 100}%`, top: `${y(Math.max(hp.wpm, hp.raw))}px` }}>
          <b>{hp.s}s</b> · {hp.wpm} wpm · raw {hp.raw}{hp.errs ? ` · ${hp.errs} ${hp.errs === 1 ? 'error' : 'errors'}` : ''}
        </div>
      )}
    </div>
  );
}

/* A row of toggle buttons. */
function Seg<T extends string | number | boolean>({ items, cur, onPick }: { items: [T, string][]; cur: T; onPick: (v: T, e: MouseEvent<HTMLButtonElement>) => void }) {
  return <div className="seg">{items.map(([v, label]) => <button key={String(v)} type="button" aria-pressed={cur === v} onClick={(e) => onPick(v, e)}>{label}</button>)}</div>;
}

/* ---------- The test ---------- */
export function TypingTest() {
  const [prefs, setPrefs] = useState<TestPrefs>(() => ({ ...store.testPrefs() }));
  const [first] = useState(() => fresh(prefs));
  const test = useRef<Test>(first);
  const [phase, setPhase] = useState<Phase>('ready');
  const [result, setResult] = useState<Result | null>(null);
  const [now, setNow] = useState(0); // elapsed ms, for the live counter
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const wordsEl = useRef<HTMLDivElement>(null);
  const caretEl = useRef<HTMLDivElement>(null);
  const [view, setView] = useState(() => ({ words: first.words.slice(), inputs: [] as string[], cur: 0 }));

  const sync = () => { const t = test.current; setView({ words: t.words.slice(), inputs: t.inputs.slice(), cur: t.cur }); };

  useEffect(() => () => clearInterval(timer.current), []);

  function restart(p = prefs) {
    clearInterval(timer.current);
    test.current = fresh(p);
    setResult(null);
    setPhase('ready');
    setNow(0);
    sync();
  }

  function choose(next: Partial<TestPrefs>, e: MouseEvent<HTMLButtonElement>) {
    e.currentTarget.blur(); // so a later space press types instead of clicking the button again
    const p = { ...prefs, ...next };
    setPrefs(p);
    store.setTestPrefs(p);
    sound.ui();
    restart(p);
  }

  function sample(t: Test, s: number, fraction = 1) {
    const ms = s * 1000;
    t.samples.push({ s, wpm: Math.round(perMin(count(t).wordChars, ms)), raw: Math.round((t.secChars * 12) / fraction), errs: t.secErrs });
    t.secChars = 0;
    t.secErrs = 0;
  }

  function finish() {
    const t = test.current;
    if (t.endT) return;
    clearInterval(timer.current);
    t.endT = performance.now();
    const ms = t.endT - t.startT;
    const secs = ms / 1000;
    // a final partial second (words mode) still counts
    if (secs - t.samples.length > 0.25 && (t.secChars || !t.samples.length)) sample(t, Math.round(secs * 10) / 10, secs - t.samples.length);
    const c = count(t, true);
    const wpm = Math.round(perMin(c.wordChars, ms));
    const raw = Math.round(perMin(t.keys, ms));
    const acc = t.keys ? Math.round((100 * t.okKeys) / t.keys) : 0;
    const raws = t.samples.map((p) => p.raw);
    const mean = raws.reduce((a, b) => a + b, 0) / Math.max(1, raws.length);
    const sd = Math.sqrt(raws.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, raws.length));
    const consistency = mean ? Math.max(0, Math.round(100 * (1 - sd / mean))) : 0;
    const key = testKey(prefs);
    const valid = t.keys >= 10 && wpm > 0;
    let saved = { best: false, prev: store.testBest(key), xp: 0 };
    if (valid) {
      saved = store.recordTest({ key, wpm, raw, acc, consistency, seconds: secs });
      store.recordKeys(t.keyStats);
    }
    const tricky = Object.keys(t.keyStats).filter((ch) => t.keyStats[ch].m > 0 && ch.trim()).sort((a, b) => t.keyStats[b].m - t.keyStats[a].m).slice(0, 5);
    if (valid) sound.success(); else sound.fail();
    setResult({ ...c, wpm, raw, acc, consistency, seconds: secs, samples: t.samples.slice(), key, ...saved, valid, tricky });
    setPhase('done');
    sync();
  }

  function start() {
    const t = test.current;
    t.startT = performance.now();
    setPhase('run');
    timer.current = setInterval(() => {
      const el = performance.now() - t.startT;
      while (Math.floor(el / 1000) > t.samples.length) sample(t, t.samples.length + 1);
      setNow(el);
      if (prefs.mode === 'time' && el >= prefs.time * 1000) finish();
    }, 100);
  }

  function typeChar(k: string) {
    const t = test.current;
    if (!t.startT) start();
    const w = t.words[t.cur];
    const inp = t.inputs[t.cur] || '';
    if (inp.length >= w.length + MAX_EXTRA) return;
    const want = w[inp.length];
    const ok = want === k;
    t.keys++;
    t.secChars++;
    if (ok) t.okKeys++; else t.secErrs++;
    if (want) { const s = t.keyStats[want] || (t.keyStats[want] = { h: 0, m: 0 }); s[ok ? 'h' : 'm']++; }
    t.inputs[t.cur] = inp + k;
    if (ok) sound.key(); else sound.error();
    if (prefs.mode === 'words' && t.cur === t.words.length - 1 && t.inputs[t.cur] === w) { finish(); return; }
    sync();
  }

  function space() {
    const t = test.current;
    const inp = t.inputs[t.cur] || '';
    if (!t.startT || !inp) return; // a space never skips an untouched word
    const w = t.words[t.cur];
    t.keys++;
    t.secChars++;
    if (inp === w) t.okKeys++; else t.secErrs++;
    sound.space();
    t.cur++;
    if (t.cur >= t.words.length) {
      if (prefs.mode === 'words') { finish(); return; }
    }
    if (prefs.mode === 'time' && t.cur > t.words.length - 40) more(t, prefs, 60);
    sync();
  }

  function backspace(word: boolean) {
    const t = test.current;
    if (!t.startT) return;
    const inp = t.inputs[t.cur] || '';
    if (inp) t.inputs[t.cur] = word ? '' : inp.slice(0, -1);
    else if (t.cur > 0 && t.inputs[t.cur - 1] !== t.words[t.cur - 1]) {
      // step back into the previous word, but only to fix a mistake
      t.cur--;
      if (word) t.inputs[t.cur] = '';
    } else return;
    sync();
  }

  useKeydown((e) => {
    const k = e.key;
    if (k === 'Tab' || (k === 'Escape' && phase !== 'ready')) { e.preventDefault(); sound.ui(); restart(); return; }
    if (phase === 'done') {
      if (k === 'Enter') { e.preventDefault(); sound.ui(); restart(); }
      return;
    }
    if (k === 'Backspace') { e.preventDefault(); backspace(e.altKey || e.ctrlKey || e.metaKey); return; }
    if (e.metaKey || e.ctrlKey) return;
    if (e.repeat) { if (k.length === 1) e.preventDefault(); return; }
    if (k === ' ') { e.preventDefault(); space(); return; }
    if (k.length === 1) { e.preventDefault(); typeChar(k); }
  });

  // Caret + scrolling: keep the current word on the first or second of three visible lines.
  useLayoutEffect(() => {
    const box = wordsEl.current;
    const caret = caretEl.current;
    if (!box || !caret) return;
    const word = box.querySelector<HTMLElement>('.tw.is-cur');
    if (!word) return;
    const letters = word.querySelectorAll<HTMLElement>('.tl');
    const i = (view.inputs[view.cur] || '').length;
    const lh = word.offsetHeight; // words sit in rows exactly one line tall
    let left: number;
    if (i < letters.length) left = letters[i].offsetLeft;
    else { const l = letters[letters.length - 1]; left = l.offsetLeft + l.offsetWidth; }
    const top = word.offsetTop;
    caret.style.transform = `translate(${left}px, ${top + lh * 0.14}px)`;
    caret.style.height = `${lh * 0.72}px`;
    const line = Math.round(top / lh);
    box.style.transform = `translateY(${-Math.max(0, line - 1) * lh}px)`;
  });

  const running = phase === 'run';
  const liveWpm = running && now > 2000 ? Math.round(perMin(count(view).wordChars, now)) : 0;
  const counter = prefs.mode === 'time'
    ? String(Math.max(0, Math.ceil(prefs.time - now / 1000)))
    : `${view.cur}/${prefs.words}`;
  const best = store.testBest(testKey(prefs));
  // render only a window of words around the caret (time mode keeps adding more)
  const shown = view.words.slice(0, Math.min(view.words.length, view.cur + 80));

  return (
    <section className={`tt ${running ? 'is-running' : ''}`} aria-label="Typing test">
      {phase !== 'done' && (
        <>
          <div className="tt-config">
            <Seg items={[[true, '@ punctuation']]} cur={prefs.punct} onPick={(_v, e) => choose({ punct: !prefs.punct }, e)} />
            <Seg items={[[true, '# numbers']]} cur={prefs.nums} onPick={(_v, e) => choose({ nums: !prefs.nums }, e)} />
            <Seg items={[['time', 'time'], ['words', 'words']]} cur={prefs.mode} onPick={(v, e) => choose({ mode: v }, e)} />
            {prefs.mode === 'time'
              ? <Seg items={TIMES.map((n) => [n, String(n)] as [number, string])} cur={prefs.time} onPick={(v, e) => choose({ time: v }, e)} />
              : <Seg items={COUNTS.map((n) => [n, String(n)] as [number, string])} cur={prefs.words} onPick={(v, e) => choose({ words: v }, e)} />}
            <span className="tt-best">{best ? <>best <b>{best}</b> wpm</> : 'no best yet'}</span>
          </div>
          <div className="tt-live" aria-live="off">
            <b>{counter}</b>
            {liveWpm ? <span>{liveWpm} wpm</span> : null}
          </div>
          <div className="tt-view">
            <div className="tt-words" ref={wordsEl}>
              <div className={`tt-caret ${running ? '' : 'is-idle'}`} ref={caretEl} aria-hidden="true" />
              {shown.map((w, i) => {
                const inp = view.inputs[i] || '';
                const done = i < view.cur;
                const cls = `tw${i === view.cur ? ' is-cur' : ''}${done && inp !== w ? ' is-wrong' : ''}`;
                const extra = inp.length > w.length ? inp.slice(w.length) : '';
                return (
                  <div key={i} className={cls}>
                    {[...w].map((ch, j) => {
                      const c = j < inp.length ? (inp[j] === ch ? ' ok' : ' bad') : '';
                      return <span key={j} className={`tl${c}`}>{ch}</span>;
                    })}
                    {[...extra].map((ch, j) => <span key={`x${j}`} className="tl extra">{ch}</span>)}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="tt-foot">
            <button type="button" className="btn btn--soft btn--icon" aria-label="Restart test" onClick={(e) => { e.currentTarget.blur(); sound.ui(); restart(); }}>{icons.refresh}</button>
            <p className="muted"><kbd>tab</kbd> restart · {phase === 'ready' ? 'start typing to begin' : 'backspace fixes mistakes'}</p>
          </div>
        </>
      )}
      {phase === 'done' && result && <TestResult r={result} onNext={() => { sound.ui(); restart(); }} />}
    </section>
  );
}

function TestResult({ r, onNext }: { r: Result; onNext: () => void }) {
  return (
    <div className="tt-result">
      <div className="tt-hero">
        <div><span className="mono-label">wpm</span><CountUp className="tt-big" to={r.wpm} /></div>
        <div><span className="mono-label">accuracy</span><CountUp className="tt-big" to={r.acc} suffix="%" /></div>
        {!r.valid
          ? <span className="badge badge--bad">Test invalid: type a little more</span>
          : r.best ? <span className="badge">New personal best{r.prev ? ` (was ${r.prev})` : ''}</span>
          : <span className="badge badge--soft">Best for this test: {r.prev}</span>}
        {r.xp ? <span className="badge badge--xp">+{r.xp} XP</span> : null}
      </div>
      <div className="tt-chart-wrap">{r.samples.length >= 2 ? <TestChart samples={r.samples} /> : <div className="empty">Too short for a chart.</div>}</div>
      <div className="tt-stats">
        <div className="stat"><span className="stat-v tt-sm">{r.key}</span><span className="stat-l">test · english</span></div>
        <div className="stat"><span className="stat-v">{r.raw}</span><span className="stat-l">raw wpm</span></div>
        <div className="stat" title="correct / incorrect / extra / missed"><span className="stat-v">{r.correct}/{r.incorrect}/{r.extra}/{r.missed}</span><span className="stat-l">characters (correct / wrong / extra / missed)</span></div>
        <div className="stat"><span className="stat-v">{r.consistency}%</span><span className="stat-l">consistency</span></div>
        <div className="stat"><span className="stat-v">{Math.round(r.seconds)}s</span><span className="stat-l">time</span></div>
      </div>
      {r.tricky.length > 0 && <div className="miss-chips"><span>Missed most:</span>{r.tricky.map((c) => <kbd key={c}>{c}</kbd>)}</div>}
      <div className="card-actions">
        <button type="button" className="btn btn--lg" onClick={onNext} autoFocus>Next test <kbd>tab</kbd></button>
      </div>
    </div>
  );
}
