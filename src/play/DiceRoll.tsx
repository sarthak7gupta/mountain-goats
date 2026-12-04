/* biome-ignore-all lint/suspicious/noArrayIndexKey: Dice and pip cells are fixed ordered slots. */
import { type CSSProperties, useRef, useState } from 'react';

/** Pip positions on a 3×3 grid (cells 0–8) for each face. */
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};
/** Cube rotation that brings each face to the front (faces are placed by the CSS). */
const SHOW: Record<number, [number, number]> = {
  1: [0, 0],
  2: [0, -90],
  3: [-90, 0],
  4: [90, 0],
  5: [0, 90],
  6: [0, 180],
};

function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** After landing, a die flies to its place in the tray and shrinks or grows to fit it. */
function flyTo(el: HTMLElement, to: Element | null | undefined) {
  if (!to || typeof el.animate !== 'function') return;
  const a = el.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  if (!a.width) return;
  // The throw stays inside the board; the flight leaves it for the tray.
  if (el.parentElement) el.parentElement.style.overflow = 'visible';
  el.animate(
    [
      { translate: '0 0', scale: '1' },
      {
        translate: `${b.left + b.width / 2 - (a.left + a.width / 2)}px ${b.top + b.height / 2 - (a.top + a.height / 2)}px`,
        scale: `${b.width / a.width}`,
      },
    ],
    { duration: 420, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'forwards' }
  );
}

/**
 * Dice thrown across the board whenever `rollKey` changes (a new roll), tumbling
 * in 3D with CSS and landing face up on `values`, then flying into the tray
 * (`trayDie(i)` gives each die's place there). Purely decorative: the roll is
 * announced through the game log and the dice tray stays the control. Not shown
 * for the roll already on screen when the page opens, nor with reduced motion.
 */
export default function DiceRoll({
  values,
  rollKey,
  trayDie,
}: {
  values: number[];
  rollKey: string;
  trayDie?: (index: number) => Element | null | undefined;
}) {
  const first = useRef(rollKey);
  const [finished, setFinished] = useState<string | null>(null);
  if (rollKey === first.current || finished === rollKey || reducedMotion()) return null;
  return (
    <div
      key={rollKey}
      className="dice-roll"
      aria-hidden="true"
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) setFinished(rollKey);
      }}
    >
      {values.map((value, i) => {
        const [rx, ry] = SHOW[value] ?? SHOW[1];
        // Each die lands in a row across the middle, with its own spin and timing.
        const style = {
          '--i': i,
          '--x': `${(i - (values.length - 1) / 2) * 76}px`,
          '--rx': `${rx}deg`,
          '--ry': `${ry}deg`,
          '--spin': `${(i % 2 ? -1 : 1) * (720 + i * 90)}deg`,
        } as CSSProperties;
        return (
          <div
            key={i}
            className="thrown"
            style={style}
            onAnimationEnd={(e) => {
              if (e.animationName !== 'dice-throw') return;
              // Landed: only the rolled face stays, so the die reads as flat as the tray's.
              e.currentTarget.classList.add('landed');
              flyTo(e.currentTarget, trayDie?.(i));
            }}
          >
            <div className="cube">
              {[1, 2, 3, 4, 5, 6].map((face) => (
                <div key={face} className={`face f${face} ${face === value ? 'up' : ''}`}>
                  {Array.from({ length: 9 }, (_, cell) => (
                    <span key={cell} className={PIPS[face].includes(cell) ? 'pip' : ''} />
                  ))}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
