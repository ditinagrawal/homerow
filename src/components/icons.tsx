/* Icon components that take props (stars, hearts). The plain icon set lives in lib/icons.tsx. */
import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement>;

const STAR_D = 'M12 2.4l2.95 6.03 6.62.9-4.83 4.6 1.18 6.57L12 17.36 6.08 20.5l1.18-6.57-4.83-4.6 6.62-.9z';

export function Star({ className = '', ...rest }: P) {
  return <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...rest}><path d={STAR_D} /></svg>;
}

export function Stars({ n, total = 5 }: { n: number; total?: number }) {
  return (
    <span className="stars" role="img" aria-label={`${n} of ${total} stars`}>
      {Array.from({ length: total }, (_, i) => <Star key={i} className={i < n ? 'on' : ''} />)}
    </span>
  );
}

const HEART_D = 'M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.6 0 5.6 3.5 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z';
export function Heart({ kind = '' }: { kind?: '' | 'half' | 'lost' }) {
  // a half heart is a grey heart with the left half filled in
  if (kind === 'half') {
    return (
      <svg viewBox="0 0 24 24" className="half" aria-hidden="true">
        <path className="bg" d={HEART_D} />
        <path d={HEART_D} style={{ clipPath: 'inset(0 50% 0 0)' }} />
      </svg>
    );
  }
  return <svg viewBox="0 0 24 24" className={kind} aria-hidden="true"><path d={HEART_D} /></svg>;
}
