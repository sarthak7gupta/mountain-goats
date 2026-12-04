import type { CSSProperties } from 'react';

/** Goat silhouette (horn curling back, beard, raised tail, two legs) in a 100×100 box. */
const SILHOUETTE =
  'M31 6C40 6 48 14 50 23C50 25 49 26 47 25.5C43 25 39 22 35 24C31 26 30 29 31 33C31 37 32 39 34 41C42 36 48 35 55 35C66 35 75 40 82 45.5C85 45 87 42 91 40C94 42 94 45 94 47C93 50 87 53 85 56C83 59 84 63 84 66C83 70 80 73 77 76C79 78 80 80 80 82L78 93L65 93.5C64 88 63 83 62 80C56 79 52 79 49 79.5C47 80 48 84 48 87L48 93.5L35 94L34 81C29 78 26 75 25 71C23 66 22 60 19 58C17 59 15 63 13 64.5C10 64 8 61 6 58C3 55 2.5 52 2.5 46C2.5 38 3 33 5 30C7 27 11 25 14 23.5C14 15 20 6 31 6Z';

/** Stacked copies, back to front, that form the wooden piece's thickness. CSS sets their offset. */
const DEPTH = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

/** Load once per page: every goat draws this shape with <use>. */
export function GoatDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
      <defs>
        <path id="goat-shape" d={SILHOUETTE} />
        <linearGradient id="goat-shine" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.38" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.12" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/**
 * A goat meeple: an extruded silhouette in the player's colour with their initial,
 * so players never depend on colour alone. Decorative unless given a label.
 */
export function Goat({
  color,
  initial,
  label,
  className = '',
  ...data
}: {
  color: string;
  initial: string;
  label?: string;
  className?: string;
  'data-goat'?: string;
  'data-step'?: string;
}) {
  // Dark letters on light goats (white, yellow) keep the initial readable.
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16));
  const light = 0.299 * r + 0.587 * g + 0.114 * b > 160;
  return (
    <svg
      viewBox="-2 0 108 104"
      className={`goat-piece ${className}`}
      style={{ '--goat': color } as CSSProperties}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      {...data}
    >
      <ellipse cx="52" cy="99" rx="38" ry="10" className="goat-shadow" />
      {/* On the isometric board the body is sheared into the table's perspective and turned uphill. */}
      <g className="goat-body">
        <g className="goat-turn">
          {DEPTH.map((d) => (
            <use
              key={d}
              href="#goat-shape"
              className="goat-edge"
              style={{ '--i': d } as CSSProperties}
            />
          ))}
          <use href="#goat-shape" className="goat-face" />
          <use href="#goat-shape" fill="url(#goat-shine)" />
        </g>
        <text
          x="56"
          y="70"
          textAnchor="middle"
          className={light ? 'goat-initial dark' : 'goat-initial'}
        >
          {initial}
        </text>
      </g>
    </svg>
  );
}
