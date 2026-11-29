/* The icon set (port of TT.icons). Stroke icons share one set of SVG attributes. */
import type { ReactNode, SVGProps } from 'react';
import { Heart, Star } from '../components/icons';

type P = SVGProps<SVGSVGElement>;

const stroke = (w: number | string, extra: P = {}) => ({
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: w,
  strokeLinecap: 'round' as const,
  'aria-hidden': true,
  ...extra,
});
const joined = { strokeLinejoin: 'round' as const };

export const icons = {
  lock: <svg {...stroke(2)}><rect x="5" y="11" width="14" height="10" rx="3" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>,
  check: <svg {...stroke(2.5, joined)}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>,
  balloon: <svg {...stroke(2, joined)}><path d="M12 15c3.3 0 6-3 6-6.5S15.3 2.5 12 2.5 6 5 6 8.5 8.7 15 12 15z" /><path d="M11 15l1 1.5 1-1.5" /><path d="M12 16.5c-1 1.6 1 2.6 0 4.5" /></svg>,
  meteor: <svg {...stroke(2, joined)}><circle cx="15" cy="15" r="5" /><path d="M11.5 11.5L4 4M14 10L9 3M10 14L3 9" /></svg>,
  mole: <svg {...stroke(2, joined)}><path d="M6 19v-7a6 6 0 0 1 12 0v7" /><path d="M3 19.5h18" /><circle cx="10" cy="11" r=".6" fill="currentColor" /><circle cx="14" cy="11" r=".6" fill="currentColor" /><path d="M11 14.5h2" /></svg>,
  lava: <svg {...stroke(2, joined)}><path d="M12 3c1.5 3 4 4.5 4 8a4 4 0 0 1-8 0c0-1.5.8-2.6 1.6-3.4.2 1.2.8 2 1.6 2.2C11 7.5 12.6 6 12 3z" /><path d="M3 20c1.5 0 1.5-1.5 3-1.5S7.5 20 9 20s1.5-1.5 3-1.5 1.5 1.5 3 1.5 1.5-1.5 3-1.5 1.5 1.5 3 1.5" /></svg>,
  race: <svg {...stroke(2, joined)}><path d="M5 21V4" /><path d="M5 4h13l-2.5 4L18 12H5" /></svg>,
  book: <svg {...stroke(2, joined)}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" /><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" /><path d="M9 8h7M9 11.5h5" /></svg>,
  bolt: <svg {...stroke(2, joined)}><path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12z" /></svg>,
  flame: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5c.6 3.2 4.8 5.3 4.8 10.4A4.8 4.8 0 0 1 12 21.5a4.8 4.8 0 0 1-4.8-4.8c0-2.4 1.3-3.9 2.3-5 .3 1.6 1 2.6 2 2.9-.3-3.4 1.6-6.4.5-12.1z" /></svg>,
  keyboard: <svg {...stroke(2, joined)}><rect x="2" y="6" width="20" height="13" rx="3" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h.01M18 14h.01M9 14.5h6" /></svg>,
  refresh: <svg {...stroke(2.2, joined)}><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></svg>,
  flag: <svg {...stroke(2.2, joined)}><path d="M5 21V4" /><path d="M5 4h13l-2.5 4L18 12H5" /></svg>,
  crown: <svg {...stroke(2.2, joined)}><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" /></svg>,
  bars2: <svg {...stroke(2.6)}><path d="M7 19v-5M12 19V9" /><path d="M17 19V5" opacity=".3" /></svg>,
  bars3: <svg {...stroke(2.6)}><path d="M7 19v-5M12 19V9M17 19V5" /></svg>,
  play: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13l11-6.5z" /></svg>,
  pause: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /></svg>,
  speaker: <svg {...stroke(2, joined)}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></svg>,
  mute: <svg {...stroke(2, joined)}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></svg>,
  gear: <svg {...stroke(2, joined)}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>,
  timer: <svg {...stroke(2, joined)}><circle cx="12" cy="13.5" r="7.5" /><path d="M12 13.5V10M9.5 2.5h5M18.5 6.5l1.5-1.5" /></svg>,
  back: <svg {...stroke(2.2, joined)}><path d="M15 18l-6-6 6-6" /></svg>,
  star: <Star />,
  heart: <Heart />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof icons;
