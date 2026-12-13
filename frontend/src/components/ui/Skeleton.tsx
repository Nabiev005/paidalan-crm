import type { CSSProperties } from 'react';

export function Skeleton({ height = 16, width = '100%', count = 1, gap = 10, style }: { height?: number; width?: number | string; count?: number; gap?: number; style?: CSSProperties }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap }} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton" style={{ height, width, ...style }} />
      ))}
    </div>
  );
}
