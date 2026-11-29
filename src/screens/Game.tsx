/* The game screen for Balloon Pop, Meteor Shield and Mole Patrol. The canvas loop lives in games/engine.ts;
   this component owns the flow (intro → countdown → play → pause / over), the HUD and the cards. */
import { useEffect, useRef, useState } from 'react';
import * as C from '../lib/curriculum';
import type { GameConfig } from '../lib/curriculum';
import { store } from '../lib/store';
import { sound } from '../lib/sound';
import { hopMark, replayClass } from '../lib/util';
import { createEngine, MAX_LIVES, SCENES, type GameEngine, type GameResult, type GameState, type Hud } from '../games/engine';
import { Heart } from '../components/icons';
import { icons } from '../lib/icons';
import { CountUp, Overlay, ResultStars } from '../components/ui';
import { useKeydown } from '../lib/hooks';
import { Link } from '../components/Link';
import { navigate } from '../lib/router';

export function GameScreen({ cfg }: { cfg: GameConfig }) {
  const scene = SCENES[cfg.game];
  const L = cfg.lesson;
  const backRoute = L ? '/' : '/games';
  const canvas = useRef<HTMLCanvasElement>(null);
  const hurtEl = useRef<HTMLDivElement>(null);
  const engine = useRef<GameEngine | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const bannerId = useRef(0);

  const [phase, setPhase] = useState<GameState>('intro');
  const [count, setCount] = useState<string | null>(null);
  const [hud, setHud] = useState<Hud>({ score: 0, level: 1, hits: 0, acc: 100, combo: 0, hp: MAX_LIVES * 2 });
  const [banners, setBanners] = useState<{ id: number; text: string }[]>([]);
  const [result, setResult] = useState<GameResult | null>(null);
  const [round, setRound] = useState(0); // bumps each finished game so the results card animates afresh

  useEffect(() => {
    if (!canvas.current) return;
    const eng = createEngine(canvas.current, cfg, scene, {
      hud: setHud,
      hurt: () => replayClass(hurtEl.current, 'is-on'),
      banner: (text) => { const id = ++bannerId.current; setBanners((b) => [...b, { id, text }]); },
      over: (r) => {
        setResult(r);
        setRound((n) => n + 1);
        setPhase('over');
        if (r.won) timers.current.push(setTimeout(hopMark, 200));
      },
    });
    engine.current = eng;
    const onBlur = () => pause();
    window.addEventListener('blur', onBlur);
    const ts = timers.current;
    return () => {
      window.removeEventListener('blur', onBlur);
      ts.forEach(clearTimeout);
      eng.destroy();
      engine.current = null;
    };
    // the engine lives for the whole screen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function countdown() {
    const eng = engine.current;
    if (!eng) return;
    sound.unlock();
    eng.countdown();
    setPhase('countdown');
    setCount(null);
    ['3', '2', '1', 'Go!'].forEach((n, i) => timers.current.push(setTimeout(() => {
      if (eng.state !== 'countdown') return;
      setCount(n);
      sound.count(i === 3);
      if (i === 3) timers.current.push(setTimeout(play, 350));
    }, i * 600)));
  }
  function play() {
    if (engine.current?.play()) setPhase('play');
  }
  function pause() {
    if (engine.current?.pause()) setPhase('paused');
  }
  function resume() {
    if (engine.current?.resume()) setPhase('play');
  }
  function restart() {
    engine.current?.reset();
    setResult(null);
    countdown();
  }

  useKeydown((e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    const eng = engine.current;
    if (!eng) return;
    const st = eng.state;
    if (st === 'play') {
      if (k === 'Escape') { e.preventDefault(); pause(); return; }
      if (k.length === 1 && k !== ' ') { e.preventDefault(); eng.typeChar(k); }
      else if (k === ' ' || k === 'Backspace') e.preventDefault();
      return;
    }
    if (st === 'intro') {
      if (k === 'Enter' || k === ' ') { e.preventDefault(); countdown(); }
      else if (k === 'Escape') navigate(backRoute);
    } else if (st === 'paused') {
      if (k === 'Escape' || k === 'Enter' || k === ' ') { e.preventDefault(); resume(); }
      else if (k === 'q' || k === 'Q') navigate(backRoute);
    } else if (st === 'over') {
      const next = result && result.won ? result.next : null;
      if (k === 'Escape') navigate(backRoute);
      else if (k === 'Enter') { e.preventDefault(); if (next) navigate(C.route(next)); else restart(); }
      else if (k === 'r' || k === 'R') { e.preventDefault(); restart(); }
    }
  });

  const lives = hud.hp / 2;
  const what = cfg.mode === 'words' ? 'word' : 'letter';

  return (
    <section className="game">
      <canvas ref={canvas} aria-label={`${scene.title} game`} />
      <div className="hud">
        <Link className="btn btn--soft btn--sm" to={backRoute}>{icons.back}<span>Quit</span></Link>
        <span className="hud-chip">Score <b data-score>{hud.score}</b></span>
        <span className="hud-chip">Level <b data-level>{hud.level}</b></span>
        {cfg.goal ? <span className="hud-chip">Goal <b data-goal>{Math.min(hud.hits, cfg.goal)}/{cfg.goal}</b></span> : null}
        <span className={`hud-chip${cfg.req && hud.acc < cfg.req.acc ? ' is-bad' : ''}`} data-acc-chip>Accuracy <b data-acc>{hud.acc}%</b></span>
        <span className="hud-chip is-combo" data-combo hidden={hud.combo < 5}>Combo <b data-combo-n>{hud.combo >= 5 ? `×${hud.combo}` : 0}</b></span>
        <span className="hud-spacer" />
        <span className={`lives${hud.hp <= 3 && hud.hp > 0 ? ' is-low' : ''}`} data-lives aria-label={`${lives} of ${MAX_LIVES} hearts`}>
          {Array.from({ length: MAX_LIVES }, (_, i) => {
            const left = hud.hp - i * 2;
            return <Heart key={i} kind={left >= 2 ? '' : left === 1 ? 'half' : 'lost'} />;
          })}
        </span>
      </div>
      <div className="hurt-flash" data-hurt ref={hurtEl} />
      <div data-layer>
        {phase === 'intro' && (
          <Overlay>
            <span className="mono-label">{L ? `Lesson ${L.num} · ${L.levelLabel}` : cfg.setLabel || ''} · {cfg.mode}</span>
            <h2>{scene.title}</h2>
            <div className="how">
              <div><kbd>a</kbd><span>{scene.howText(what)}</span></div>
              {cfg.mode === 'words' && <div><kbd>→</kbd><span>Once you start a word, finish it — it stays locked until it's gone.</span></div>}
              {(scene.rules || []).map((r, i) => <div key={i} className="how-hot"><kbd>{i ? '↑' : '♨'}</kbd><span>{r}</span></div>)}
              <div><kbd>♥</kbd><span>{scene.loseText()}</span></div>
              <div><kbd>✗</kbd><span>Every wrong key costs half a heart. No guessing, no mashing.</span></div>
              {cfg.tuned?.length ? <div className="how-tuned"><kbd>◎</kbd><span><b>Tuned to you:</b> {cfg.tuned.map((k) => (k === ';' ? ';' : k.toUpperCase())).join(' ')} {cfg.tuned.length === 1 ? 'comes' : 'come'} up more often: {cfg.tuned.length === 1 ? 'it is your most-missed key' : 'they are your most-missed keys'} from earlier levels.</span></div> : null}
              {cfg.goal ? <div><kbd>★</kbd><span><b>To pass:</b> {scene.goalText(cfg.goal)} without running out of hearts, with {cfg.req?.acc}%+ accuracy.</span></div> : null}
              <div><kbd>esc</kbd><span>Pause any time.</span></div>
            </div>
            <div className="card-actions"><Link className="btn btn--outline" to={backRoute}>Back</Link><button className="btn btn--lg" data-start autoFocus onClick={countdown}>Play <kbd>⏎</kbd></button></div>
          </Overlay>
        )}
        {phase === 'countdown' && <div className="countdown" aria-live="assertive">{count && <span key={count}>{count}</span>}</div>}
        {phase === 'paused' && (
          <Overlay>
            <h2>Paused</h2><p className="muted">Score {hud.score} · Level {hud.level} · {lives} hearts left</p>
            <div className="card-actions"><Link className="btn btn--outline" to={backRoute}>Quit <kbd>Q</kbd></Link><button className="btn btn--lg" data-resume onClick={resume}>Resume <kbd>esc</kbd></button></div>
          </Overlay>
        )}
        {phase === 'over' && result && <GameOver key={round} cfg={cfg} title={scene.goalText} r={result} backRoute={backRoute} onAgain={restart} />}
      </div>
      {banners.map((b) => <div key={b.id} className="banner" onAnimationEnd={() => setBanners((all) => all.filter((x) => x.id !== b.id))}>{b.text}</div>)}
    </section>
  );
}

function GameOver({ cfg, title: goalText, r, backRoute, onAgain }: { cfg: GameConfig; title: (n: number) => string; r: GameResult; backRoute: string; onAgain: () => void }) {
  const L = cfg.lesson;
  const { won, reachedGoal, acc, accOk, stars, rec, best, next } = r;
  const title = L
    ? (won ? 'Gate cleared!' : reachedGoal ? 'Too many mistakes' : 'Out of hearts')
    : (r.score > 0 ? 'Game over' : 'Out of hearts');
  let note: string;
  if (!L) note = `Best: ${store.gameBest(cfg.key)}`;
  else if (won) note = stars < 5 ? 'Keep every heart and let nothing escape for 5 stars.' : 'Perfect run. Every heart, nothing escaped.';
  else if (r.burns >= 2 && !won) note = `You burned ${r.burns} times. Something is pressing the home row as you reach: lift the finger first, move only that finger, and keep the others hovering, not resting.`;
  else if (reachedGoal) note = `You reached the goal, but accuracy was ${acc}%. You need ${cfg.req?.acc}% to pass. Slow down and hit only the keys you see.`;
  else note = `${goalText(cfg.goal)} to pass. You got ${r.hits}. Wrong keys cost half a heart, so aim before you press.`;
  const goNext = won && next;
  return (
    <Overlay>
      <span className={`mark mark--lg ${won || !L ? '' : 'is-sad'}`} />
      <h2>{title}</h2>
      {L && <ResultStars count={stars} />}
      {rec && rec.xp ? <span className="badge badge--xp">+{rec.xp} XP</span> : null}
      {best && r.score > 0 && <span className="badge">New high score</span>}
      {rec && rec.firstPass && next && <span className="badge">Next lesson unlocked</span>}
      <div className="result-grid">
        <div className="stat"><CountUp className="stat-v" to={r.score} /><span className="stat-l">score</span></div>
        <div className="stat"><span className="stat-v">{r.hits}{cfg.goal ? <small>/{cfg.goal}</small> : null}</span><span className="stat-l">{cfg.mode === 'words' ? 'words' : 'hits'}</span></div>
        <div className="stat"><span className="stat-v">{r.lives}</span><span className="stat-l">hearts left</span></div>
        <div className={`stat ${accOk ? '' : 'is-bad'}`}><span className="stat-v">{acc}%</span><span className="stat-l">accuracy{L ? ` (need ${cfg.req?.acc})` : ''}</span></div>
        {cfg.game === 'lava' && <div className={`stat ${r.burns ? 'is-bad' : ''}`}><span className="stat-v">{r.burns}</span><span className="stat-l">burns (home keys pressed)</span></div>}
      </div>
      <p className="result-note">{note}</p>
      <div className="card-actions">
        <Link className="btn btn--outline" to={backRoute}>Back <kbd>esc</kbd></Link>
        <button className={`btn ${goNext ? 'btn--soft' : ''}`} data-again onClick={onAgain}>Play again <kbd>{goNext ? 'R' : '⏎'}</kbd></button>
        {goNext && <Link className="btn" to={C.route(next)} data-next>Next lesson <kbd>⏎</kbd></Link>}
      </div>
    </Overlay>
  );
}
