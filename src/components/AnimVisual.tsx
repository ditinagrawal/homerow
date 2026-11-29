/* An animated explainer (lib/anim.ts) with pause / replay and a live caption. The scene engine draws into a box
   React leaves empty. Used by theory chapters and by the Basic lesson intro. */
import { useEffect, useRef, useState } from 'react';
import { play, type AnimPlayer } from '../lib/anim';
import { icons } from '../lib/icons';

export type AnimSpec = { type: string; [k: string]: unknown };

export function Visual({ spec }: { spec: AnimSpec }) {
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
