import { useEffect, useLayoutEffect, useRef } from 'react';

/* Listen for keys on the whole page (like the original app), but not while a <dialog> is open. */
export function useKeydown(handler: (e: KeyboardEvent) => void) {
  const ref = useRef(handler);
  useLayoutEffect(() => { ref.current = handler; });
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      ref.current(e);
    };
    document.addEventListener('keydown', on);
    return () => document.removeEventListener('keydown', on);
  }, []);
}

/* Is a key event's target inside one of these elements? */
export const targetIn = (e: Event, sel: string) => !!(e.target instanceof Element && e.target.closest(sel));
