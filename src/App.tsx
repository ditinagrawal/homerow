/* The app shell: picks the screen for the current URL. Every navigation mounts a fresh screen (keyed by route),
   like the original app rebuilt the page on each route. */
import { Fragment, useLayoutEffect, useState } from 'react';
import * as C from './lib/curriculum';
import { sound } from './lib/sound';
import { toast } from './lib/util';
import { theory } from './content/theory';
import { resolveConfig } from './games/engine';
import { navigate, parse, useRoute } from './lib/router';
import { Home } from './screens/Home';
import { LessonScreen } from './screens/Lesson';
import { TheoryScreen } from './screens/Theory';
import { GameScreen } from './screens/Game';
import { RaceScreen } from './screens/Race';

const LOCKED = 'Finish the lesson before this one to unlock it.';

/* Send the user elsewhere (replacing this history entry), optionally with a toast. */
function Redirect({ to, message }: { to: string; message?: string }) {
  useLayoutEffect(() => {
    if (message) toast(message);
    navigate(to, { replace: true, keepToast: true });
  }, [to, message]);
  return null;
}

function LessonRoute({ id }: { id?: string }) {
  // resolved once per visit: the "weak keys" lesson is generated fresh from your stats
  const [L] = useState(() => C.byId(id));
  const [unlocked] = useState(() => !!L && C.isUnlocked(L));
  if (!L) return <Redirect to="/" />;
  if (L.kind === 'game') return <Redirect to={`/play/${L.id}`} />;
  if (!unlocked) return <Redirect to="/" message={LOCKED} />;
  if (L.kind === 'theory') return theory[L.chapter as string] ? <TheoryScreen L={L} /> : <Redirect to="/" />;
  return <LessonScreen L={L} />;
}

function PlayRoute({ target, q }: { target?: string; q: Record<string, string> }) {
  const [cfg] = useState(() => resolveConfig(target, q));
  const [unlocked] = useState(() => !cfg.lesson || C.isUnlocked(cfg.lesson));
  if (!unlocked) return <Redirect to="/" message={LOCKED} />;
  return cfg.game === 'race' ? <RaceScreen cfg={cfg} /> : <GameScreen cfg={cfg} />;
}

export default function App() {
  const route = useRoute();
  const { parts, q } = parse(route);

  // a new page starts at the top, in silence
  useLayoutEffect(() => {
    sound.music.stop();
    window.scrollTo(0, 0);
  }, [route]);

  let screen;
  if (parts[0] === 'lesson') screen = <LessonRoute id={parts[1]} />;
  else if (parts[0] === 'play') screen = <PlayRoute target={parts[1]} q={q} />;
  else screen = <Home tab={parts[0] === 'games' ? 'games' : parts[0] === 'test' ? 'test' : parts[0] === 'progress' ? 'progress' : 'lessons'} />;
  return <Fragment key={route}>{screen}</Fragment>;
}
