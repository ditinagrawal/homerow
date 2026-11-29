/* Small shared pieces: count-up numbers, the results star row, overlay cards and the keyboard hook. */
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { reducedMotion, starBurst } from '../lib/util';
import { sound } from '../lib/sound';
import { Star } from './icons';

/* A number that counts up (snappy ease-out) when it first appears. Later changes show straight away. */
export function CountUp({ to, suffix = '', as: Tag = 'span', className, dur = 900 }: { to: number; suffix?: string; as?: 'span' | 'b'; className?: string; dur?: number }) {
  const ref = useRef<HTMLElement>(null);
  const shownFor = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // animate only the first value this element shows (a StrictMode re-run of the same value animates again)
    const first = shownFor.current === null || shownFor.current === to;
    shownFor.current = to;
    if (!first || reducedMotion() || !to) { el.textContent = to + suffix; return; }
    el.textContent = 0 + suffix;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(2, -10 * p);
      el.textContent = Math.round(to * (p === 1 ? 1 : e)) + suffix;
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); el.textContent = to + suffix; };
  }, [to, suffix, dur]);
  return <Tag ref={ref as never} className={className} />;
}

/* Five stars that light up one by one, with a chime (and a burst) each. */
export function ResultStars({ count, delay = 450, step = 260, burst = true }: { count: number; delay?: number; step?: number; burst?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const els = Array.from(ref.current?.querySelectorAll('svg') || []);
    const timers = Array.from({ length: count }, (_, i) => setTimeout(() => {
      const el = els[i];
      if (!el || !el.isConnected) return;
      el.classList.add('on');
      sound.star(i);
      if (burst) {
        const r = el.getBoundingClientRect();
        starBurst(r.left + r.width / 2, r.top + r.height / 2);
      }
    }, delay + i * step));
    return () => { timers.forEach(clearTimeout); els.forEach((e) => e.classList.remove('on')); };
  }, [count, delay, step, burst]);
  return <div className="result-stars" data-stars ref={ref}>{[0, 1, 2, 3, 4].map((i) => <Star key={i} />)}</div>;
}

/* A modal card over the screen. */
export function Overlay({ labelledBy, wide = false, children }: { labelledBy?: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
      <div className={`card${wide ? ' card--wide' : ''}`}>{children}</div>
    </div>
  );
}
