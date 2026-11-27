/* Theory chapter: slides (animated visual + reading), then a quiz that must be answered fully right. */
import { useEffect, useRef, useState } from 'react';
import * as C from '../lib/curriculum';
import type { Lesson } from '../lib/curriculum';
import { store, type RecordOutcome } from '../lib/store';
import { sound } from '../lib/sound';
import { hopMark } from '../lib/util';
import { play, type AnimPlayer } from '../lib/anim';
import { theory, type Question, type Slide } from '../content/theory';
import { icons, type IconName } from '../lib/icons';
import { Overlay, ResultStars } from '../components/ui';
import { targetIn, useKeydown } from '../lib/hooks';
import { Link } from '../components/Link';
import { navigate } from '../lib/router';

/* An animated explainer with pause / replay and a live caption. The scene engine draws into a box React leaves empty. */
function Visual({ spec }: { spec: NonNullable<Slide['visual']> }) {
  const box = useRef<HTMLDivElement>(null);
  const player = useRef<AnimPlayer | null>(null);
  const [cap, setCap] = useState('');
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (!box.current) return;
    const p = play(box.current, spec, { caption: setCap });
    player.current = p;
    return () => { p.destroy(); player.current = null; };
  }, [spec]);
  const toggle = () => {
    const now = !paused;
    if (now) player.current?.pause(); else player.current?.resume();
    setPaused(now);
  };
  return (
    <>
      <div className="anim" data-anim ref={box} />
      <div className="anim-bar">
        <button className="btn btn--soft btn--icon btn--sm" data-pp aria-label={paused ? 'Play animation' : 'Pause animation'} onClick={toggle}>{paused ? icons.play : icons.pause}</button>
        <button className="btn btn--soft btn--icon btn--sm" data-replay aria-label="Replay animation" onClick={() => { player.current?.restart(); setPaused(false); }}>{icons.refresh}</button>
        <p className="anim-cap" data-cap aria-live="polite">{cap}</p>
      </div>
    </>
  );
}

function SlideView({ L, sl, first }: { L: Lesson; sl: Slide; first: boolean }) {
  return (
    <article className={`slide ${sl.visual ? '' : 'slide--text'}`}>
      <div className="slide-visual">
        {sl.visual ? <Visual spec={sl.visual} /> : <div className="slide-icon">{icons[(sl.icon || 'book') as IconName] || null}</div>}
      </div>
      <div className="slide-copy">
        {first && <span className="mono-label"><span className="lvl lvl--theory">Theory</span> Lesson {L.num} · {L.unit.title}</span>}
        <h1>{sl.title}</h1>
        {/* trusted HTML written in content/theory.ts */}
        <div className="prose" dangerouslySetInnerHTML={{ __html: sl.body }} />
      </div>
    </article>
  );
}

interface Answer { wrong: Set<number>; right: number | null }

function QuizView({ q, qi, total, ans, onChoose }: { q: Question; qi: number; total: number; ans: Answer; onChoose: (k: number) => void }) {
  return (
    <article className="quiz">
      <span className="mono-label">Check yourself · question {qi + 1} of {total}</span>
      <h1>{q.q}</h1>
      <div className="quiz-opts" role="group" aria-label="Answers">
        {q.options.map((o, k) => (
          <button
            key={k} className={`quiz-opt${ans.right === k ? ' is-right' : ''}${ans.wrong.has(k) ? ' is-wrong' : ''}`} data-k={k}
            disabled={ans.right != null || ans.wrong.has(k)} onClick={() => onChoose(k)}
          ><kbd>{k + 1}</kbd><span>{o}</span></button>
        ))}
      </div>
      {ans.right != null
        ? <div className="quiz-why is-right" data-why aria-live="polite"><b>{ans.wrong.size ? 'Got it.' : 'Correct!'}</b> {q.why}</div>
        : ans.wrong.size
          ? <div className="quiz-why is-wrong" data-why aria-live="polite"><b>Not quite.</b> Have another look and try again.</div>
          : <div className="quiz-why" data-why aria-live="polite" />}
    </article>
  );
}

const noAnswer = (): Answer => ({ wrong: new Set(), right: null });

export function TheoryScreen({ L }: { L: Lesson }) {
  const ch = theory[L.chapter as string];
  const quiz = ch.quiz || [];
  const total = ch.slides.length + quiz.length;
  const [i, setI] = useState(0);            // position across slides then questions
  const [ans, setAns] = useState<Answer>(noAnswer);
  const [firstTry, setFirstTry] = useState(0); // questions right on the first attempt
  const [done, setDone] = useState<{ stars: number; rec: RecordOutcome; next: Lesson | null } | null>(null);
  const nextBtn = useRef<HTMLButtonElement>(null);

  const inQuiz = i >= ch.slides.length;
  const qi = i - ch.slides.length;
  const q = inQuiz ? quiz[qi] : null;
  const mode = done ? 'done' : inQuiz ? 'quiz' : 'read';

  const goTo = (n: number) => { setI(n); setAns(noAnswer()); window.scrollTo(0, 0); };

  function choose(k: number) {
    if (!q || ans.right != null || ans.wrong.has(k)) return;
    if (k === q.answer) {
      if (!ans.wrong.size) setFirstTry((n) => n + 1);
      setAns({ ...ans, right: k });
      sound.success();
      requestAnimationFrame(() => nextBtn.current?.focus());
    } else {
      setAns({ ...ans, wrong: new Set(ans.wrong).add(k) });
      sound.error();
    }
  }

  function finish() {
    const ratio = quiz.length ? firstTry / quiz.length : 1;
    const stars = Math.max(1, Math.min(5, 2 + Math.round(ratio * 3)));
    const rec = store.recordLesson(L.id, { stars, wpm: null, acc: Math.round(ratio * 100), ms: 0, met: true, reps: 1 });
    setDone({ stars, rec, next: C.next(L) });
    sound.success();
    setTimeout(hopMark, 200);
  }

  function next() {
    if (mode === 'quiz' && ans.right == null) return;
    if (i < total - 1) { goTo(i + 1); sound.ui(); return; }
    finish();
  }
  function back() { if (i > 0) goTo(i - 1); }

  useKeydown((e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (done) {
      if (k === 'Escape') navigate('/');
      else if (k === 'Enter') { e.preventDefault(); navigate(done.next ? C.route(done.next) : '/'); }
      return;
    }
    if (k === 'Escape') { navigate('/'); return; }
    if (targetIn(e, 'button') && (k === 'Enter' || k === ' ')) return; // let the focused button handle it
    if (k === 'Enter' || k === 'ArrowRight') { e.preventDefault(); next(); }
    else if (k === 'ArrowLeft') { e.preventDefault(); back(); }
    else if (mode === 'quiz' && q && /^[1-9]$/.test(k)) { if (Number(k) <= q.options.length) choose(Number(k) - 1); }
  });

  const lastSlide = i === ch.slides.length - 1;
  const nextLabel = inQuiz ? (qi === quiz.length - 1 ? 'Finish' : 'Next question') : lastSlide ? (quiz.length ? 'Start quiz' : 'Finish') : 'Continue';
  const count = inQuiz ? `Quiz · ${qi + 1}/${quiz.length}` : `${L.title} · ${i + 1}/${ch.slides.length}`;

  return (
    <section className="theory">
      <header className="theory-bar">
        <Link className="btn btn--soft btn--sm" to="/">{icons.back}<span>Map</span></Link>
        <div className="theory-prog" aria-hidden="true">
          {Array.from({ length: total }, (_, k) => {
            const cls = [k >= ch.slides.length ? 'q' : ''];
            if (done || k < i) cls.push('on');
            if (!done && k === i) cls.push('now');
            return <span key={k} className={cls.filter(Boolean).join(' ')} />;
          })}
        </div>
        <span className="mono-label theory-count" data-count>{count}</span>
      </header>
      <main className="theory-main" data-main>
        {q
          ? <QuizView key={i} q={q} qi={qi} total={quiz.length} ans={ans} onChoose={choose} />
          : <SlideView key={i} L={L} sl={ch.slides[i]} first={i === 0} />}
      </main>
      <footer className="theory-foot">
        <button className="btn btn--outline" data-back disabled={i === 0} onClick={back}>Back</button>
        <span className="theory-hint muted">← → to move</span>
        <button className="btn btn--lg" data-next ref={nextBtn} disabled={mode === 'quiz' && ans.right == null} onClick={next}>{nextLabel} <kbd>⏎</kbd></button>
      </footer>
      <div data-overlay>
        {done && (
          <Overlay labelledBy="th-done">
            <span className="mark mark--lg" />
            <h2 id="th-done">Chapter complete</h2>
            <ResultStars count={done.stars} delay={400} step={220} burst={false} />
            <span className="badge badge--xp">+{done.rec.xp} XP</span>
            {done.rec.firstPass && done.next && <span className="badge">Next lesson unlocked</span>}
            <p className="result-note">{quiz.length ? `${firstTry} of ${quiz.length} answered right first time.` : ''} {done.next ? <>Up next: <b>{done.next.title}</b>.</> : null}</p>
            <div className="card-actions">
              <Link className="btn btn--outline" to="/">Map <kbd>esc</kbd></Link>
              <button className="btn btn--soft" data-again onClick={() => { setDone(null); setFirstTry(0); goTo(0); }}>Read again</button>
              {done.next && <Link className="btn" to={C.route(done.next)} data-go>Next lesson <kbd>⏎</kbd></Link>}
            </div>
          </Overlay>
        )}
      </div>
    </section>
  );
}
