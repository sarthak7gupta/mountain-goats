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

export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Pause on the landed dice so the roll can be read before they fly to the tray. */
const HOLD_MS = 280;

/**
 * Fly a landed die onto its tray die, matching its size, then hand over: the thrown
 * die vanishes as the tray die appears (`.arrived`). Calls `done` either way.
 */
function flyTo(el: HTMLElement, to: Element | null | undefined, done: () => void) {
  const slot = to?.closest('.die-slot');
  const arrive = () => {
    el.style.opacity = '0';
    slot?.classList.add('arrived');
    done();
  };
  const a = el.getBoundingClientRect();
  const b = to?.getBoundingClientRect();
  if (!b || !a.width || typeof el.animate !== 'function') return arrive();
  el.animate(
    [
      { translate: '0 0', scale: '1' },
      {
        translate: `${b.left + b.width / 2 - (a.left + a.width / 2)}px ${b.top + b.height / 2 - (a.top + a.height / 2)}px`,
        scale: `${b.width / a.width}`,
      },
    ],
    { duration: 440, easing: 'cubic-bezier(0.45, 0, 0.15, 1)', fill: 'forwards' }
  ).onfinish = arrive;
}

/**
 * Dice thrown across the board whenever `rollKey` changes (a new roll), tumbling
 * in 3D with CSS and landing face up on `values`. Once all have landed they fly
 * together into the tray (`trayDie(i)` gives each die's place there) and become
 * its dice. Purely decorative: the roll is announced through the game log and the
 * dice tray stays the control. Not shown for the roll already on screen when the
 * page opens, nor with reduced motion.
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
  const landed = useRef(new Set<number>());
  const arrived = useRef(0);
  const counting = useRef(rollKey);
  if (counting.current !== rollKey) {
    counting.current = rollKey;
    landed.current = new Set();
    arrived.current = 0;
  }
  if (rollKey === first.current || finished === rollKey || reducedMotion()) return null;
  const finish = () => {
    // Whatever happened to the flight, the tray dice must end up visible.
    for (let i = 0; i < values.length; i++)
      trayDie?.(i)?.closest('.die-slot')?.classList.add('arrived');
    setFinished(rollKey);
  };
  const flyAll = (root: HTMLElement) => {
    root.style.overflow = 'visible'; // The throw stays inside the board; the flight leaves it.
    root.querySelectorAll<HTMLElement>('.thrown').forEach((el, i) => {
      flyTo(el, trayDie?.(i), () => {
        arrived.current += 1;
        if (arrived.current === values.length) finish();
      });
    });
  };
  return (
    <div
      key={rollKey}
      className="dice-roll"
      aria-hidden="true"
      onAnimationEnd={(e) => {
        // A safety timer (see .dice-roll): never leave dice on the board.
        if (e.target === e.currentTarget) finish();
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
              e.stopPropagation();
              // Landed: only the rolled face stays, so the die reads as flat as the tray's.
              e.currentTarget.classList.add('landed');
              landed.current.add(i);
              const root = e.currentTarget.parentElement;
              if (root && landed.current.size === values.length)
                setTimeout(() => flyAll(root), HOLD_MS);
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
