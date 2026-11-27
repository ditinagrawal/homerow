/* Router with clean URLs: / · /games · /progress · /lesson/<id> · /play/<lesson-id | game>?mode=&set=
   Base-aware (Vite's BASE_URL), so it also works under a sub-folder such as /homerow/ on GitHub Pages. */
import { useSyncExternalStore } from 'react';
import { clearToasts } from './util';

const BASE = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
const EVENT = 'homerow:navigate';

/* Route ('/games?x=1') -> href for an <a>. */
export function url(route = '/') {
  const r = route.replace(/^#?\/?/, '');
  return r ? BASE + r : BASE;
}

/* Current route as '/path?query', read from the address bar. */
function currentRoute() {
  let p = location.pathname;
  if (p.startsWith(BASE)) p = p.slice(BASE.length);
  else if (`${p}/` === BASE) p = '';
  p = p.replace(/^index\.html$/, '');
  return '/' + p + location.search;
}

export function parse(route: string) {
  const [path, qs] = route.split('?');
  const parts = path.split('/').filter(Boolean).map((s) => { try { return decodeURIComponent(s); } catch { return s; } });
  const q: Record<string, string> = {};
  new URLSearchParams(qs || '').forEach((v, k) => { q[k] = v; });
  return { parts, q };
}

const subscribe = (cb: () => void) => {
  window.addEventListener('popstate', cb);
  window.addEventListener(EVENT, cb);
  return () => { window.removeEventListener('popstate', cb); window.removeEventListener(EVENT, cb); };
};
export const useRoute = () => useSyncExternalStore(subscribe, currentRoute);

/* Navigate to a route ('/games'). replace: swap the history entry instead of adding one.
   keepToast: a redirect that wants its toast to stay visible. */
export function navigate(r: string, { replace = false, keepToast = false } = {}) {
  const href = url(r);
  const now = location.pathname + location.search;
  if (href !== now) history[replace ? 'replaceState' : 'pushState'](null, '', href);
  if (!keepToast) clearToasts();
  window.dispatchEvent(new Event(EVENT));
}

/* Old "#/..." links and bookmarks, plus deep links bounced through 404.html, become clean URLs. */
export function restoreDeepLink() {
  const fromHash = () => {
    if (!location.hash.startsWith('#/')) return false;
    history.replaceState(null, '', url(location.hash.slice(1)));
    return true;
  };
  window.addEventListener('hashchange', () => { if (fromHash()) window.dispatchEvent(new Event(EVENT)); });
  if (!fromHash()) {
    let pending: string | null = null;
    try { pending = sessionStorage.getItem('homerow:redirect'); sessionStorage.removeItem('homerow:redirect'); } catch { /* ignore */ }
    if (pending) history.replaceState(null, '', url(pending));
  }
  window.addEventListener('popstate', () => clearToasts());
}
