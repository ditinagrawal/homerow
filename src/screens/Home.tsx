/* Home: app bar + three tabs (lesson map, games, progress) + settings dialog. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import * as C from '../lib/curriculum';
import type { Lesson } from '../lib/curriculum';
import { store, useStore } from '../lib/store';
import { sound } from '../lib/sound';
import { clamp, hopMark, shortDate } from '../lib/util';
import { theory } from '../content/theory';
import { FREE_SETS } from '../games/meta';
import { LAVA_SETS } from '../games/engine';
import { words as W } from '../lib/words';
import { Stars } from '../components/icons';
import { icons, type IconName } from '../lib/icons';
import { Keyboard } from '../components/Keyboard';
import { CountUp } from '../components/ui';
import { targetIn, useKeydown } from '../lib/hooks';
import { Link } from '../components/Link';
import { navigate } from '../lib/router';
import { Settings } from './Settings';
import { TypingTest } from './TypingTest';

type Tab = 'lessons' | 'games' | 'test' | 'progress';
const css = (o: Record<string, string | number>) => o as CSSProperties;

/* ---------- App bar ---------- */
function Topbar({ tab, onSettings }: { tab: Tab; onSettings: () => void }) {
  const s = store.settings();
  const streak = store.streak();
  const t = (id: Tab, label: string, to: string) => <Link className="tab" to={to} aria-current={tab === id ? 'page' : undefined}>{label}</Link>;
  const toggleSound = () => {
    const on = !store.settings().sound;
    store.set('sound', on);
    if (on) sound.ui();
  };
  return (
    <header className="topbar">
      <Link className="brand" to="/"><span className="mark" aria-hidden="true" onMouseEnter={hopMark} />homerow</Link>
      <nav className="tabs" aria-label="Sections">
        {t('lessons', 'Lessons', '/')}{t('games', 'Games', '/games')}{t('test', 'Test', '/test')}{t('progress', 'Progress', '/progress')}
      </nav>
      <div className="topbar-actions">
        <span className={`chip-stat chip-streak ${streak ? 'is-lit' : ''}`} title="Day streak">{icons.flame}<b>{streak}</b></span>
        <span className="chip-stat chip-xp" title="Total XP">{icons.bolt}<b>{store.xp()}</b></span>
        <button className="btn btn--soft btn--icon" data-sound aria-label={s.sound ? 'Mute sounds' : 'Turn sounds on'} aria-pressed={!s.sound} onClick={toggleSound}>{s.sound ? icons.speaker : icons.mute}</button>
        <button className="btn btn--soft btn--icon" data-settings aria-label="Settings" onClick={onSettings}>{icons.gear}</button>
      </div>
    </header>
  );
}

/* ---------- Lessons tab: a winding course path + progress sidebar ---------- */
const UNIT_HUE: Record<string, number> = { home: 95, top: 235, bottom: 150, caps: 305, num: 55, punct: 18, speed: 275 };
const LEVEL_DESC: Record<string, string> = {
  theory: 'A short illustrated chapter, then a quick quiz.',
  basic: 'Only the new keys, over and over, until your fingers find them without looking.',
  medium: 'The new keys mixed with every key you already know.',
  hard: 'A random twist every attempt: hold an anchor key, outrun a pacer, type through fog, or one slip and it\'s over.',
  final: 'The exam for this stage: no keyboard on screen, no hints, and your 3rd mistake ends the run.',
  review: 'Everything you have learned so far, leaning on the keys you miss most.',
  test: 'The whole unit in one long run. The bar is high on purpose.',
  gate: 'A test game you must win to move on.',
  boss: 'A head-to-head race. Beat the rival to finish the unit.',
};
const LAVA_DESC = 'Lava Row: the home row is lava. Reach for the falling letters without pressing a single home key.';
const REACH_DESC = 'The new keys with the ones you know, starting with reach-and-return drills: leave home, tap, land back.';
const describe = (L: Lesson) => (L.kind === 'theory'
  ? (theory[L.chapter as string] || {}).blurb || LEVEL_DESC.theory
  : L.kind === 'new' && !L.noIntro ? L.tip || LEVEL_DESC.basic
  : L.game === 'lava' ? LAVA_DESC
  : L.variant === 'reach' ? REACH_DESC
  : L.level === 'hard' && !C.isTwisty(L) ? 'Longer, faster, and mixed with everything so far.'
  : LEVEL_DESC[L.level] || '');

function nodeIcon(L: Lesson): ReactNode {
  if (L.kind === 'theory') return icons.book;
  if (L.kind === 'game') return L.level === 'boss' ? icons.crown : icons[L.game as IconName];
  if (L.level === 'review') return icons.refresh;
  if (L.level === 'test') return icons.flag;
  if (L.level === 'final') return icons.crown;
  if (L.level === 'basic') {
    const t = (L.stage.name || '').replace(/\s+/g, '');
    return t.length <= 3 ? <span className="pnode-keys">{t}</span> : icons.keyboard;
  }
  return L.level === 'hard' ? icons.bars3 : icons.bars2;
}

/* Click a node: a little card with what it is, the bar to pass, and a start button. */
function Popover({ L }: { L: Lesson }) {
  const r = store.lesson(L.id);
  const unlocked = C.isUnlocked(L);
  const done = C.passed(L);
  const clean = r ? r.clean || 0 : 0;
  const tuned = C.tunedFor(L);
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => { sound.ui(); link.current?.focus(); }, []);
  return (
    <div className={`ppop ${unlocked ? '' : 'is-locked'}`} role="dialog" aria-label={L.title}>
      <span className="mono-label">Lesson {L.num} · <span className={`lvl lvl--${L.level}`}>{L.levelLabel}</span></span>
      <h3>{L.title}</h3>
      <p>{describe(L)}</p>
      <p className="req-line"><b>To pass:</b> {C.reqText(L)}</p>
      {C.canTestOut(L) && <p className="req-line ppop-skip"><b>Skip ahead:</b> pass this final and every lesson before it counts as complete.</p>}
      {tuned.length > 0 && <p className="req-line ppop-tuned"><b>Tuned to you:</b> extra {tuned.map((k) => <kbd key={k}>{k === ';' ? ';' : k.toUpperCase()}</kbd>)}, your most-missed {tuned.length === 1 ? 'key' : 'keys'} from earlier levels (see Progress).</p>}
      {L.req.reps > 1 && (
        <div className="reps reps--left">
          {Array.from({ length: L.req.reps }, (_, i) => <span key={i} className={i < clean ? 'on' : ''} />)}
          <small>{Math.min(clean, L.req.reps)} of {L.req.reps} clean runs</small>
        </div>
      )}
      {r && <div className="ppop-best"><Stars n={r.stars} />{r.wpm ? <span>best {r.wpm} wpm</span> : null}</div>}
      {unlocked
        ? <Link ref={link} className={`btn ${done ? 'btn--soft' : ''}`} to={C.route(L)}>{done ? 'Practise again' : r ? 'Continue' : 'Start'}{done ? '' : ' · up to 20 XP'}</Link>
        : <p className="ppop-lock">Finish the lessons above to unlock this.</p>}
    </div>
  );
}

function Node({ L, cur, x, open, mascot }: { L: Lesson; cur: Lesson; x: number; open: boolean; mascot: ReactNode }) {
  const r = store.lesson(L.id);
  const unlocked = C.isUnlocked(L);
  const done = C.passed(L);
  const isCur = L === cur && unlocked && !done;
  const clean = r ? r.clean || 0 : 0;
  const cls = ['pnode', `pnode--${L.level}`, done ? 'is-done' : isCur ? 'is-cur' : unlocked ? 'is-open' : 'is-locked'];
  if (L.level === 'boss' || L.level === 'test' || L.level === 'final') cls.push('pnode--big');
  const prog = L.req.reps > 1 ? Math.min(1, clean / L.req.reps) : 0;
  return (
    <div className={`pnode-row${mascot ? ' has-mascot' : ''}`} style={css({ '--x': `${x}px` })}>
      <button
        className={cls.join(' ')} data-node={L.id} style={css({ '--p': prog })} aria-expanded={open ? 'true' : undefined}
        aria-label={`Lesson ${L.num}: ${L.title}, ${L.levelLabel}${done ? ', complete' : unlocked ? '' : ', locked'}`}
      >
        {isCur && <span className="pnode-start">{r ? 'Continue' : 'Start'}</span>}
        <span className="pnode-face">{unlocked || done ? nodeIcon(L) : icons.lock}</span>
        {done && <span className="pnode-check">{icons.check}</span>}
      </button>
      {(r || done) && <span className="pnode-stars"><Stars n={r ? r.stars : 0} /></span>}
      {mascot}
      {open && <Popover L={L} />}
    </div>
  );
}

interface Line { vb: string; all: string; done: string | null }

/* The dotted road behind the nodes, coloured up to your furthest completed lesson. */
function measurePath(path: HTMLElement): Line | null {
  const box = path.getBoundingClientRect();
  const nodes = Array.from(path.querySelectorAll('.pnode'));
  if (!nodes.length) return null;
  const pts = nodes.map((n) => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top, n.classList.contains('is-done')] as const; });
  const seg = (a: readonly [number, number, boolean], b: readonly [number, number, boolean]) => { const my = (a[1] + b[1]) / 2; return `C ${a[0]} ${my} ${b[0]} ${my} ${b[0]} ${b[1]}`; };
  let all = `M ${pts[0][0]} ${pts[0][1]}`;
  let done = all;
  let last = pts[0][2] ? 0 : -1;
  for (let i = 1; i < pts.length; i++) { all += ' ' + seg(pts[i - 1], pts[i]); if (pts[i][2] && last === i - 1) { done += ' ' + seg(pts[i - 1], pts[i]); last = i; } }
  return { vb: `0 0 ${box.width} ${box.height}`, all, done: last > 0 ? done : null };
}

function LessonsTab({ openId }: { openId: string | null }) {
  const version = useStore();
  const cur = C.current();
  const paths = useRef<Record<string, HTMLDivElement | null>>({});
  const [lines, setLines] = useState<Record<string, Line | null>>({});

  const draw = useCallback(() => {
    const next: Record<string, Line | null> = {};
    Object.keys(paths.current).forEach((id) => { const p = paths.current[id]; if (p) next[id] = measurePath(p); });
    setLines((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, []);

  // now, so the road never blinks out; again next frame once layout settles, and once fonts load
  useLayoutEffect(() => {
    draw();
    const raf = requestAnimationFrame(draw);
    let alive = true;
    document.fonts?.ready.then(() => { if (alive) draw(); });
    window.addEventListener('resize', draw);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', draw); };
  }, [draw, version]);

  // bring the current lesson into view on arrival
  useEffect(() => {
    if (C.current().index <= 2) return;
    const raf = requestAnimationFrame(() => document.querySelector('.pnode.is-cur')?.scrollIntoView({ block: 'center' }));
    return () => cancelAnimationFrame(raf);
  }, []);

  let k = 0;
  return (
    <div className="course">
      <div className="course-path">
        {C.units.map((u) => {
          const done = u.lessons.filter((L) => C.passed(L)).length;
          const line = lines[u.id];
          return (
            <section key={u.id} className="unit2" style={css({ '--uh': UNIT_HUE[u.id] || 95 })} aria-labelledby={`u-${u.id}`}>
              <header className="unit-banner">
                <div className="unit-banner-copy"><span className="mono-label">Unit {u.n} · goal {u.goal} wpm</span><h2 id={`u-${u.id}`}>{u.title}</h2><p>{u.blurb}</p></div>
                <div className="unit-banner-meta"><b>{done}/{u.lessons.length}</b><span className="meter"><span style={{ transform: `scaleX(${done / u.lessons.length})` }} /></span></div>
              </header>
              <div className="path" data-path ref={(el) => { paths.current[u.id] = el; }}>
                <svg className="path-line" data-line aria-hidden="true" viewBox={line?.vb}>
                  {line && <path className="pl-base" d={line.all} />}
                  {line?.done && <path className="pl-done" d={line.done} />}
                </svg>
                {u.stages.map((st, si) => {
                  const stageDone = st.lessons.every((L) => C.passed(L));
                  return [
                    <div key={`d${si}`} className={`pdivider ${stageDone ? 'is-done' : ''}`}><span>{st.checkpoint ? st.name : `New keys · ${st.name}`}{stageDone ? <> {icons.check}</> : null}</span></div>,
                    ...st.lessons.map((L, li) => {
                      const x = Math.round(Math.sin(k * 0.78) * 96);
                      k++;
                      // a mascot cheers from the open side of the bend at the start of each stage
                      const mascot = li === 1 && !st.checkpoint
                        ? <div className={`pmascot pmascot--${x >= 0 ? 'l' : 'r'}`} aria-hidden="true"><span className="mark" /><span className="pmascot-say">{st.name}!</span></div>
                        : null;
                      return <Node key={L.id} L={L} cur={cur} x={x} open={openId === L.id} mascot={mascot} />;
                    }),
                  ];
                })}
              </div>
            </section>
          );
        })}
        <div className="path-end"><span className="mark mark--lg" /><p>The end of the path. Keep your streak alive with games and revision.</p></div>
      </div>
      <aside className="course-side"><Sidebar cur={cur} /></aside>
    </div>
  );
}

function Sidebar({ cur }: { cur: Lesson }) {
  const data = store.data();
  const passedCount = C.lessons.filter((L) => C.passed(L)).length;
  const totalStars = C.lessons.reduce((n, L) => n + ((store.lesson(L.id) || { stars: 0 }).stars || 0), 0);
  const recent = data.history.slice(-10);
  const bestWpm = data.history.reduce((m, h) => Math.max(m, h.wpm || 0), 0);
  const avgAcc = recent.length ? Math.round(recent.reduce((n, h) => n + h.acc, 0) / recent.length) : 0;
  const allDone = C.lessons.every((L) => C.passed(L));
  const streak = store.streak();
  const today = store.todayXP();
  const goal = store.DAILY_GOAL;
  const week = store.week();
  const curClean = C.cleanRuns(cur);
  const hasStats = Object.keys(data.keys).length > 0;
  return (
    <>
      <section className="side-card side-streak">
        <div className="streak-top">
          <span className={`streak-flame ${streak ? 'is-lit' : ''}`}>{icons.flame}</span>
          <div><CountUp as="b" to={streak} /><span>day streak</span></div>
          <div className="goal-ring" style={css({ '--p': Math.min(1, today / goal) })} title="Today's goal"><span>{Math.min(today, goal)}<small>/{goal}</small></span></div>
        </div>
        <div className="week">{week.map((d, i) => <div key={i} className={`day ${d.xp ? 'is-on' : ''} ${d.today ? 'is-today' : ''}`}><i /><span>{d.label}</span></div>)}</div>
        <p className="side-note">{today >= goal ? 'Daily goal done. Nice work.' : `Earn ${goal - today} more XP today to hit your goal.`} <span className="xp-total">{icons.bolt}{store.xp()} XP</span></p>
      </section>
      <section className="side-card side-next">
        <span className="mono-label">{allDone ? 'Path complete' : `Up next · lesson ${cur.num} of ${C.lessons.length}`}</span>
        <h3>{allDone ? 'You finished every lesson' : cur.title} <span className={`lvl lvl--${cur.level}`}>{cur.levelLabel}</span></h3>
        <p>{allDone ? 'Replay any lesson for more stars, or race the rival in Games.' : describe(cur)}</p>
        {!allDone && <p className="req-line"><b>To pass:</b> {C.reqText(cur)}{cur.req.reps > 1 ? <> · <b>{Math.min(curClean, cur.req.reps)}/{cur.req.reps}</b></> : null}</p>}
        <div className="side-actions">
          <Link className="btn" to={C.route(cur)}>{passedCount ? 'Continue' : 'Start the course'} <kbd>⏎</kbd></Link>
          {hasStats && <Link className="btn btn--soft" to="/lesson/weak">Revise weak keys</Link>}
        </div>
      </section>
      <section className="side-card side-stats">
        <div className="stat"><CountUp className="stat-v" to={passedCount} /><span className="stat-l">of {C.lessons.length} lessons</span></div>
        <div className="stat"><CountUp className="stat-v" to={totalStars} /><span className="stat-l">stars</span></div>
        <div className="stat"><CountUp className="stat-v" to={bestWpm} /><span className="stat-l">best wpm</span></div>
        <div className="stat"><CountUp className="stat-v" to={avgAcc} suffix="%" /><span className="stat-l">recent accuracy</span></div>
      </section>
    </>
  );
}

/* ---------- Games tab ---------- */
const balloonArt = (
  <svg viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="400" height="150" fill="#bfe6fb" />
    <circle cx="340" cy="38" r="22" fill="#f2d43d" />
    <path d="M0 130 Q100 105 200 125 T400 118 V150 H0Z" fill="#a8e0bb" />
    <g fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="22" textAnchor="middle">
      <path d="M95 92 q8 22 -4 44" stroke="#1b1f27" strokeOpacity=".4" fill="none" /><ellipse cx="95" cy="62" rx="30" ry="36" fill="#f4566b" /><text x="95" y="70" fill="#1b1f27">f</text>
      <path d="M200 70 q-8 22 4 44" stroke="#1b1f27" strokeOpacity=".4" fill="none" /><ellipse cx="200" cy="42" rx="30" ry="34" fill="#1f9ae0" /><text x="200" y="50" fill="#1b1f27">j</text>
      <path d="M292 100 q8 22 -4 44" stroke="#1b1f27" strokeOpacity=".4" fill="none" /><ellipse cx="292" cy="72" rx="30" ry="34" fill="#6fd895" /><text x="292" y="80" fill="#1b1f27">k</text>
    </g>
  </svg>
);
const meteorArt = (
  <svg viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="400" height="150" fill="#141a3d" />
    <g fill="#fff"><circle cx="40" cy="20" r="1.2" /><circle cx="120" cy="50" r="1" /><circle cx="330" cy="24" r="1.4" /><circle cx="260" cy="70" r="1" /><circle cx="370" cy="90" r="1" /></g>
    <circle cx="90" cy="38" r="5" fill="#ff9f45" opacity=".5" /><circle cx="102" cy="48" r="8" fill="#f2d43d" opacity=".6" />
    <circle cx="118" cy="62" r="16" fill="#8a7a6b" />
    <rect x="92" y="84" width="54" height="26" rx="13" fill="#f4566b" /><text x="119" y="102" fill="#fff" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="16" textAnchor="middle">sky</text>
    <line x1="200" y1="128" x2="128" y2="70" stroke="#6ff0ff" strokeWidth="3" />
    <g fill="#2e3672"><rect x="0" y="112" width="60" height="38" /><rect x="250" y="104" width="44" height="46" /><rect x="300" y="118" width="60" height="32" /><rect x="62" y="120" width="40" height="30" /></g>
    <rect x="0" y="134" width="400" height="16" fill="#151a3d" /><circle cx="200" cy="134" r="14" fill="#3a4390" /><circle cx="200" cy="134" r="6" fill="#1f9ae0" />
  </svg>
);
const moleArt = (
  <svg viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="400" height="150" fill="#8fd6a4" />
    <rect width="400" height="34" fill="#d6f1e0" />
    <g fill="#f4e7c8">{[10, 44, 78, 112, 146, 180, 214, 248, 282, 316, 350, 384].map((x) => <rect key={x} x={x} y="6" width="16" height="34" rx="8" />)}</g>
    <g>
      <ellipse cx="110" cy="112" rx="50" ry="16" fill="#2c1d14" /><rect x="84" y="62" width="52" height="52" rx="26" fill="#9a6b4f" /><ellipse cx="110" cy="88" rx="16" ry="12" fill="#e9c8a8" /><circle cx="101" cy="76" r="3.5" fill="#1b1f27" /><circle cx="119" cy="76" r="3.5" fill="#1b1f27" /><ellipse cx="110" cy="85" rx="5" ry="3.5" fill="#f4566b" /><ellipse cx="110" cy="116" rx="52" ry="10" fill="#6b4a33" />
      <rect x="88" y="22" width="44" height="34" rx="10" fill="#fff" /><text x="110" y="47" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="22" textAnchor="middle" fill="#1b1f27">k</text>
      <ellipse cx="290" cy="118" rx="50" ry="16" fill="#2c1d14" /><ellipse cx="290" cy="122" rx="52" ry="10" fill="#6b4a33" />
    </g>
  </svg>
);
const lavaArt = (
  <svg viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="400" height="150" fill="#2a1016" />
    <path d="M0 112 L60 70 L110 96 L170 52 L230 92 L290 60 L350 90 L400 74 V150 H0Z" fill="#3b1519" />
    <g fill="#ff9f45"><rect x="40" y="30" width="2" height="2" /><rect x="150" y="18" width="2" height="2" /><rect x="320" y="34" width="3" height="3" /><rect x="260" y="12" width="2" height="2" /></g>
    <rect x="96" y="34" width="46" height="40" rx="10" fill="#3a2a2c" /><text x="119" y="61" fill="#fff" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="22" textAnchor="middle">e</text>
    <rect x="236" y="12" width="46" height="40" rx="10" fill="#3a2a2c" /><text x="259" y="39" fill="#fff" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="22" textAnchor="middle">u</text>
    <path d="M0 118 Q25 112 50 118 T100 118 T150 118 T200 118 T250 118 T300 118 T350 118 T400 118 V150 H0Z" fill="#f2601c" />
    <path d="M0 118 Q25 112 50 118 T100 118 T150 118 T200 118 T250 118 T300 118 T350 118 T400 118" stroke="#ffb627" strokeWidth="3" fill="none" />
    <g fontFamily="JetBrains Mono, monospace" fontWeight="800" fontSize="14" textAnchor="middle">
      {['A', 'S', 'D', 'F', 'J', 'K', 'L'].map((k, i) => <g key={k}><rect x={40 + i * 48} y="122" width="30" height="26" rx="6" fill="#2a1210" stroke="#ffaa3c" /><text x={55 + i * 48} y="140" fill="#ffb35a">{k}</text></g>)}
    </g>
  </svg>
);
const raceArt = (
  <svg viewBox="0 0 400 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="400" height="150" fill="#d9f0fb" /><rect y="40" width="400" height="110" fill="#7fcf9c" />
    <rect y="52" width="400" height="86" fill="#3b4150" /><g fill="#fff" opacity=".7">{[0, 60, 120, 180, 240, 300, 360].map((x) => <rect key={x} x={x} y="93" width="30" height="4" />)}</g>
    <g>{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [
      <rect key={`a${i}`} x="352" y={52 + i * 10.75} width="10.75" height="10.75" fill={i % 2 ? '#1b1f27' : '#fff'} />,
      <rect key={`b${i}`} x="362.75" y={52 + i * 10.75} width="10.75" height="10.75" fill={i % 2 ? '#fff' : '#1b1f27'} />,
    ])}</g>
    <rect x="200" y="62" width="70" height="22" rx="8" fill="#b18cf0" /><rect x="216" y="52" width="36" height="16" rx="8" fill="#b18cf0" /><circle cx="216" cy="84" r="7" fill="#1b1f27" /><circle cx="256" cy="84" r="7" fill="#1b1f27" />
    <rect x="150" y="104" width="70" height="22" rx="8" fill="#f2d43d" /><rect x="166" y="94" width="36" height="16" rx="8" fill="#f2d43d" /><circle cx="166" cy="126" r="7" fill="#1b1f27" /><circle cx="206" cy="126" r="7" fill="#1b1f27" />
  </svg>
);

function GameCard({ id, title, desc, art, extra }: { id: string; title: string; desc: string; art: ReactNode; extra: string }) {
  useStore();
  const sets = Object.keys(FREE_SETS).filter((k) => (id === 'lava') === LAVA_SETS.includes(k));
  const [state, setState] = useState(() => {
    const s = Object.assign({ set: sets[0], mode: 'letters', wpm: '25' }, store.gamePrefs(id) || {});
    if (!sets.includes(s.set)) s.set = sets[0];
    return s;
  });
  // letters only for number keys, or when a key set has too few words (Lava Row's top row alone)
  const fewWords = W.pool(new Set(FREE_SETS[state.set].chars)).length < 8;
  const numbers = !!FREE_SETS[state.set].lettersOnly || fewWords;
  const mode = numbers ? 'letters' : state.mode;
  const race = id === 'race';

  const choose = (opt: 'set' | 'mode' | 'wpm', v: string) => {
    const s = { ...state, [opt]: v };
    if (FREE_SETS[s.set].lettersOnly) s.mode = 'letters';
    setState(s);
    sound.ui();
    store.setGamePrefs(id, { set: s.set, mode: s.mode, wpm: s.wpm });
  };
  const seg = (opt: 'set' | 'mode' | 'wpm', items: [string, string][]) => (
    <div className="seg" data-opt={opt}>
      {items.map(([v, label]) => (
        <button key={v} type="button" data-v={v} aria-pressed={(opt === 'mode' ? mode : state[opt]) === v} disabled={opt === 'mode' && v === 'words' ? numbers : undefined} onClick={() => choose(opt, v)}>{label}</button>
      ))}
    </div>
  );

  const best = store.gameBest(race ? `race:${mode}:${state.set}:${state.wpm}` : `${id}:${mode}:${state.set}`);
  return (
    <article className={`game-card ${extra}`} data-game={id}>
      <div className="game-art">{art}</div>
      <div><h2>{title}</h2><p className="muted">{desc}</p></div>
      <div className="opt-row"><span className="mono-label">Keys</span>
        {seg('set', sets.map((k) => [k, FREE_SETS[k].label]))}
      </div>
      <div className="opt-row"><span className="mono-label">Mode</span>
        {seg('mode', [['letters', 'Letters'], ['words', 'Words']])}
      </div>
      {race && (
        <div className="opt-row"><span className="mono-label">Rival speed</span>
          {seg('wpm', [15, 25, 35, 50, 70].map((w) => [String(w), `${w} wpm`]))}
        </div>
      )}
      <div className="game-foot">
        <span className="best">Best <b data-best>{best ? best + (race ? ' wpm' : '') : '–'}</b><small data-best-for>{`${FREE_SETS[state.set].label.replace(/^\+ /, '')} · ${mode}${race ? ` · vs ${state.wpm}` : ''}`}</small></span>
        <Link className="btn btn--lg" data-play to={`/play/${id}?mode=${mode}&set=${state.set}${race ? `&wpm=${state.wpm}` : ''}`}>Play</Link>
      </div>
    </article>
  );
}

function GamesTab() {
  return (
    <>
      <section className="games-intro">
        <h1>Games</h1>
        <p>Free play, no unlocking needed. Pick the keys you want to practise; it speeds up every level. Wrong keys cost half a heart, so accuracy matters here too.</p>
      </section>
      <div className="game-cards">
        <GameCard id="balloon" title="Balloon Pop" desc="Balloons drift up with letters or words. Pop them before they float away." art={balloonArt} extra="" />
        <GameCard id="meteor" title="Meteor Shield" desc="Meteors fall toward the city. Type to fire your laser and keep the lights on." art={meteorArt} extra="game-card--meteor" />
        <GameCard id="mole" title="Mole Patrol" desc="Moles pop up holding a letter, then duck back fast. Bonk them before they vanish." art={moleArt} extra="game-card--mole" />
        <GameCard id="lava" title="Lava Row" desc="The home row is lava. Freeze falling rocks by reaching up or down, and never press a home key on the way: each one burns a heart." art={lavaArt} extra="game-card--lava" />
        <GameCard id="race" title="Rival Race" desc="Type a line to drive. The rival never slows down and never makes mistakes." art={raceArt} extra="game-card--race" />
      </div>
    </>
  );
}

/* ---------- Progress tab ---------- */
function Chart({ hist }: { hist: { id: string; wpm: number; acc: number }[] }) {
  const el = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);
  const [hover, setHover] = useState<{ i: number; left: number; top: number } | null>(null);
  useLayoutEffect(() => { setW(el.current?.clientWidth || 600); }, []);

  const pts = hist.slice(-30);
  const H = 240;
  const pad = { l: 36, r: 12, t: 12, b: 26 };
  const max = Math.max(10, Math.ceil(Math.max(...pts.map((p) => p.wpm)) / 10) * 10);
  const x = (i: number) => pad.l + (pts.length === 1 ? 0 : (i / (pts.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const last = pts.length - 1;
  const ticks: number[] = [];
  for (let v = 0; v <= max; v += max / 4) ticks.push(v);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.wpm).toFixed(1)}`).join(' ');

  const move = (e: MouseEvent) => {
    const box = el.current;
    if (!box) return;
    const r = box.getBoundingClientRect();
    const mx = ((e.clientX - r.left) / r.width) * W;
    const i = clamp(Math.round(((mx - pad.l) / (W - pad.l - pad.r)) * last), 0, last);
    setHover({ i, left: (x(i) / W) * r.width, top: (y(pts[i].wpm) / H) * r.height });
  };
  const hp = hover ? pts[hover.i] : null;
  const hL = hp ? C.byId(hp.id) : null;

  return (
    <div className="chart" data-chart ref={el}>
      {W > 0 && (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Words per minute across your last ${pts.length} lessons, latest ${pts[last].wpm}`}>
          <g className="grid">{ticks.map((v) => <line key={v} x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} />)}</g>
          <g className="axis">
            {ticks.map((v) => <text key={v} x={pad.l - 8} y={y(v) + 4} textAnchor="end">{Math.round(v)}</text>)}
            <text x={pad.l} y={H - 6}>oldest</text><text x={W - pad.r} y={H - 6} textAnchor="end">latest</text>
          </g>
          <path className="line" d={line} />
          <circle className="dot" cx={x(last)} cy={y(pts[last].wpm)} r="5" />
          <g data-hover style={{ display: hover ? '' : 'none' }}>
            <line className="cross" y1={pad.t} y2={H - pad.b} x1={hover ? x(hover.i) : 0} x2={hover ? x(hover.i) : 0} />
            <circle className="dot-hover" r="5" cx={hover ? x(hover.i) : 0} cy={hp ? y(hp.wpm) : 0} />
          </g>
          <rect x={pad.l} y="0" width={W - pad.l - pad.r} height={H} fill="transparent" data-hit onMouseMove={move} onMouseLeave={() => setHover(null)} />
        </svg>
      )}
      <div className="tooltip" hidden={!hover} style={hover ? { left: `${hover.left}px`, top: `${hover.top}px` } : undefined}>
        {hp && <><b>{hp.wpm} wpm</b> · {hp.acc}% · {hL ? hL.title : ''}</>}
      </div>
    </div>
  );
}

const GNAME: Record<string, string> = { balloon: 'Balloon Pop', meteor: 'Meteor Shield', mole: 'Mole Patrol', lava: 'Lava Row', race: 'Rival Race' };
const RES: Record<string, [string, string]> = { won: ['Won', 'ok'], passed: ['Passed', 'ok'], lost: ['Lost', 'bad'], failed: ['Failed', 'bad'], over: ['Game over', ''], quit: ['Quit', 'muted'] };

function ProgressTab() {
  const data = store.data();
  const hist = data.history.filter((h) => h.wpm != null);
  const passed = C.lessons.filter((L) => C.passed(L)).length;
  const totalStars = C.lessons.reduce((n, L) => n + ((store.lesson(L.id) || { stars: 0 }).stars || 0), 0);
  const bestWpm = hist.reduce((m, h) => Math.max(m, h.wpm), 0);
  const minutes = Math.round(data.seconds / 60);
  const [pane, setPane] = useState<'lessons' | 'games'>(() => {
    try { return sessionStorage.getItem('homerow:rtab') === 'games' ? 'games' : 'lessons'; } catch { return 'lessons'; }
  });
  const showPane = (id: 'lessons' | 'games') => {
    sound.ui();
    setPane(id);
    try { sessionStorage.setItem('homerow:rtab', id); } catch { /* ignore */ }
  };

  // the same ranking the lessons use to pick what to drill
  const keys = store.trickyKeys().slice(0, 6);

  const gameRows = (data.gameLog || []).slice(-10).reverse().map((g, i) => {
    const L = g.lesson ? C.byId(g.lesson) : null;
    const set = g.set && FREE_SETS[g.set] ? FREE_SETS[g.set].label.replace(/^\+ /, '') : '';
    const detail = L ? `Gate · lesson ${L.num}` : [set, g.mode, g.rival ? `vs ${g.rival} wpm` : ''].filter(Boolean).join(' · ');
    const [rl, rc] = RES[g.result] || [g.result, ''];
    return (
      <tr key={i}>
        <td><b>{GNAME[g.game] || g.game}</b><span className="hist-sub">{detail}</span></td>
        <td className="num">{g.game === 'race' ? `${g.wpm} wpm` : g.score}</td>
        <td className="num">{g.acc}%</td>
        <td><span className={`res res--${rc}`}>{rl}</span></td>
        <td>{shortDate(g.t)}</td>
      </tr>
    );
  });

  const recentRows = hist.slice(-8).reverse().map((h, i) => {
    const L = C.byId(h.id);
    return (
      <tr key={i}>
        <td>{L ? `${L.num}. ${L.title}` : h.id}</td>
        <td className="num">{h.wpm}</td><td className="num">{h.acc}%</td><td className="num">{h.stars}★</td>
        <td>{shortDate(h.t)}</td>
      </tr>
    );
  });

  return (
    <>
      <section className="progress-head">
        <h1>Progress</h1>
        <div className="stat-grid progress-stats">
          <div className="stat"><CountUp className="stat-v" to={passed} /><span className="stat-l">lessons passed of {C.lessons.length}</span></div>
          <div className="stat"><CountUp className="stat-v" to={totalStars} /><span className="stat-l">stars earned</span></div>
          <div className="stat"><CountUp className="stat-v" to={bestWpm} /><span className="stat-l">best wpm</span></div>
          <div className="stat"><CountUp className="stat-v" to={minutes} /><span className="stat-l">minutes practised</span></div>
        </div>
      </section>
      <section className="panel">
        <h2>Speed over your last {Math.min(30, hist.length) || ''} lessons</h2>
        <p className="panel-sub">Words per minute, one point per finished lesson.</p>
        {hist.length >= 2 ? <Chart hist={hist} /> : <div className="empty">Finish two lessons to see your speed line.</div>}
      </section>
      <section className="panel">
        <h2>Tricky keys</h2>
        <p className="panel-sub">Darker keys are missed more often. Hover a key for its numbers.</p>
        <div data-heat style={{ marginTop: 16 }}><Keyboard heat stats={data.keys} /></div>
        <div className="heat-legend"><span>fewer misses</span><span className="ramp" /><span>more misses</span></div>
        {keys.length
          ? <div className="trouble">{keys.map((k) => <span key={k.ch} className="trouble-item"><kbd>{k.ch === ' ' ? 'space' : k.ch}</kbd>{Math.round(k.rate * 100)}% missed</span>)}</div>
          : <div className="empty">No tricky keys yet. Keep practising and they will show up here.</div>}
      </section>
      <section className="panel" data-recent>
        <div className="recent-head">
          <h2>Recent activity</h2>
          <div className="seg" role="tablist" aria-label="Recent activity">
            <button type="button" role="tab" data-rtab="lessons" aria-pressed={pane === 'lessons'} aria-selected={pane === 'lessons'} onClick={() => showPane('lessons')}>Lessons</button>
            <button type="button" role="tab" data-rtab="games" aria-pressed={pane === 'games'} aria-selected={pane === 'games'} onClick={() => showPane('games')}>Games</button>
          </div>
        </div>
        <div data-rpane="lessons" hidden={pane !== 'lessons'}>
          {recentRows.length
            ? <div className="table-scroll"><table className="history"><thead><tr><th>Lesson</th><th className="num">WPM</th><th className="num">Accuracy</th><th className="num">Stars</th><th>Date</th></tr></thead><tbody>{recentRows}</tbody></table></div>
            : <div className="empty">No lessons finished yet.</div>}
        </div>
        <div data-rpane="games" hidden={pane !== 'games'}>
          {gameRows.length
            ? <div className="table-scroll"><table className="history"><thead><tr><th>Game</th><th className="num">Score</th><th className="num">Accuracy</th><th>Result</th><th>Date</th></tr></thead><tbody>{gameRows}</tbody></table></div>
            : <div className="empty">No games played yet. Head to the Games tab.</div>}
        </div>
      </section>
    </>
  );
}

/* ---------- Screen ---------- */
export function Home({ tab }: { tab: Tab }) {
  useStore();
  const [openId, setOpenId] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);

  const onClick = (e: MouseEvent) => {
    const t = e.target as Element;
    const nodeBtn = t.closest<HTMLElement>('[data-node]');
    if (nodeBtn) {
      const id = nodeBtn.dataset.node as string;
      setOpenId((o) => (o === id ? null : id));
      return;
    }
    if (!t.closest('.ppop')) setOpenId(null);
  };

  useKeydown((e) => {
    if (e.key === 'Escape' && openId) { setOpenId(null); return; }
    if (e.key === 'Enter' && (tab === 'lessons' || tab === 'progress') && !targetIn(e, 'a,button,input')) {
      const cur = C.current();
      if (C.isUnlocked(cur)) navigate(C.route(cur));
    }
  });

  return (
    <div data-home onClick={onClick}>
      <Topbar tab={tab} onSettings={() => setSettings(true)} />
      <main className={`page ${tab === 'lessons' ? 'page--course' : tab === 'test' ? 'page--test' : ''}`}>
        {tab === 'games' ? <GamesTab /> : tab === 'test' ? <TypingTest /> : tab === 'progress' ? <ProgressTab /> : <LessonsTab openId={openId} />}
      </main>
      {settings && <Settings onClose={() => setSettings(false)} />}
    </div>
  );
}

