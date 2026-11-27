/* Shared helpers (port of core.js). */

export const rand = (min: number, max: number) => min + Math.random() * (max - min);
export const randInt = (min: number, max: number) => Math.floor(rand(min, max + 1));
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export function shuffle<T>(arr: readonly T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

export function fmtTime(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(s / 60);
  return m ? `${m}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`;
}

/* A little star burst at a screen position (results cards). */
export function starBurst(x: number, y: number) {
  if (reducedMotion()) return;
  const s = document.createElement('span');
  s.className = 'star-burst';
  s.style.left = `${x - 14}px`;
  s.style.top = `${y - 14}px`;
  document.body.appendChild(s);
  s.addEventListener('animationend', () => s.remove());
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(msg: string) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.textContent = msg;
  document.body.appendChild(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 2600);
}
export const clearToasts = () => document.querySelectorAll('.toast').forEach((t) => t.remove());

/* Make every mascot mark do a little hop. */
export function hopMark() {
  document.querySelectorAll<HTMLElement>('.mark').forEach((m) => {
    m.classList.remove('is-hop');
    void m.offsetWidth;
    m.classList.add('is-hop');
  });
}

/* Restart a CSS animation that is driven by a class. */
export function replayClass(el: Element | null | undefined, cls: string) {
  if (!el) return;
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
}

export const shortDate = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
