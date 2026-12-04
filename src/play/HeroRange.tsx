/* biome-ignore-all lint/suspicious/noArrayIndexKey: Ledges are fixed ordered slots. */
import type { CSSProperties } from 'react';
import { Goat } from './Goat';
import { GOAT_COLORS } from './PlayScreen';

/** Ledges below each summit, and which ledge (from the foot) a goat hops onto, per mountain. */
const PEAKS: { m: number; ledges: number; goat?: [string, string, number] }[] = [
  { m: 5, ledges: 4, goat: [GOAT_COLORS.black, 'A', 3] },
  { m: 6, ledges: 4 },
  { m: 7, ledges: 3, goat: [GOAT_COLORS.red, 'C', 2] },
  { m: 8, ledges: 3 },
  { m: 9, ledges: 2, goat: [GOAT_COLORS.white, 'B', 1] },
  { m: 10, ledges: 2, goat: [GOAT_COLORS.yellow, 'D', 0] },
];

/** The home screen's paper-cut range: the same six mountains as the board, with goats hopping up. */
export default function HeroRange() {
  return (
    <div className="hero-range" aria-hidden="true">
      <div className="hero-dice">
        <span className="hero-die d5" />
        <span className="hero-die d2" />
      </div>
      <ol className="hero-peaks">
        {PEAKS.map(({ m, ledges, goat }, p) => (
          <li key={m} className={`hero-peak m-${m}`} style={{ '--p': p } as CSSProperties}>
            <span className="hero-stack">
              <span className="hero-ledge summit" />
              {Array.from({ length: ledges }, (_, i) => {
                const level = ledges - 1 - i;
                return (
                  <span key={i} className="hero-ledge">
                    {goat && goat[2] === level && (
                      <Goat color={goat[0]} initial={goat[1]} className="hero-goat" />
                    )}
                  </span>
                );
              })}
            </span>
            <b>{m}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}
