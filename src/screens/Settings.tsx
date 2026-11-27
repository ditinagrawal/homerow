/* Settings dialog (native <dialog>, opened modally). */
import { useEffect, useRef, useState } from 'react';
import { store, useStore, type Settings as S } from '../lib/store';
import { sound } from '../lib/sound';
import { toast } from '../lib/util';

export function Settings({ onClose }: { onClose: () => void }) {
  useStore();
  const s = store.settings();
  const dlg = useRef<HTMLDialogElement>(null);
  const vol = useRef<HTMLInputElement>(null);
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (!d.open) d.showModal();
    const v = vol.current;
    const onChange = () => sound.key(); // a click once the slider is let go
    v?.addEventListener('change', onChange);
    // no close() here: unmounting removes the dialog, and a close() would fire onClose
    return () => { v?.removeEventListener('change', onChange); };
  }, []);

  const sw = (key: 'sound' | 'music' | 'hands' | 'unlockAll', label: string, help: string) => (
    <div className="set-row">
      <label htmlFor={`s-${key}`}>{label}{help ? <small>{help}</small> : null}</label>
      <input
        className="switch" type="checkbox" id={`s-${key}`} data-k={key} checked={!!s[key]}
        onChange={(e) => { store.set(key as keyof S, e.target.checked as never); sound.ui(); }}
      />
    </div>
  );

  const reset = () => {
    if (!armed) { setArmed(true); return; }
    store.reset();
    toast('Progress reset.');
    dlg.current?.close();
  };

  return (
    <dialog className="settings" ref={dlg} onClose={onClose}>
      <form method="dialog" className="settings-body">
        <h2>Settings</h2>
        {sw('sound', 'Sound effects', 'Key clicks, pops and chimes.')}
        {sw('music', 'Music in games', 'A little background tune while you play.')}
        <div className="set-row">
          <label htmlFor="s-volume">Volume</label>
          <input
            ref={vol} type="range" id="s-volume" min="0" max="1" step="0.05" value={s.volume}
            onChange={(e) => { store.set('volume', parseFloat(e.target.value)); sound.applyVolume(); }}
          />
        </div>
        {sw('hands', 'Show hand guide', 'Highlights which finger to use.')}
        {sw('unlockAll', 'Free practice', 'Unlock every lesson without passing the one before.')}
        <div className="settings-foot">
          <button type="button" className="btn btn--outline btn--sm" data-reset onClick={reset}>{armed ? 'Click again to erase everything' : 'Reset progress'}</button>
          <button className="btn" value="close">Done</button>
        </div>
      </form>
    </dialog>
  );
}
