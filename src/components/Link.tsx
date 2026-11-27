import type { AnchorHTMLAttributes, MouseEvent, Ref } from 'react';
import { navigate, url } from '../lib/router';

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { to: string; ref?: Ref<HTMLAnchorElement> };

/* An in-app link: a real <a href> (so open-in-new-tab works) that navigates without reloading. */
export function Link({ to, onClick, ...rest }: LinkProps) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (url(to) === location.pathname + location.search && !location.hash) return; // already here: nothing to redo
    navigate(to);
  };
  return <a href={url(to)} onClick={handle} {...rest} />;
}
