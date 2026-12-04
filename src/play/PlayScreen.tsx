/* biome-ignore-all lint/suspicious/noArrayIndexKey: Dice and ledges are fixed ordered slots. */
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { GameEngine } from '../game';
import type { CellNumber, GameState, PlayerColor } from '../models';
import type { Action } from '../multiplayer';
import { useGoatHops } from '../useGoatHops';
import DiceRoll, { reducedMotion } from './DiceRoll';
import { Goat } from './Goat';
import { Icon } from './Icon';
import './PlayScreen.css';

const MOUNTAINS = [5, 6, 7, 8, 9, 10] as const;

type BoardView = 'flat' | 'iso';
const VIEW_KEY = 'mountain-goats-board-view';
/** Phones, upright or sideways: too small for a legible 3D table, so they always get 2D. */
const PHONE =
  '(max-width: 699px) and (orientation: portrait), (orientation: landscape) and (max-height: 520px)';

/** The 3D table unless the player picked 2D; phones always get 2D and no switch. */
function useBoardView(): [BoardView, ((view: BoardView) => void) | null] {
  const phone = useSyncExternalStore(
    (onChange) => {
      const query = typeof matchMedia === 'function' ? matchMedia(PHONE) : null;
      query?.addEventListener('change', onChange);
      return () => query?.removeEventListener('change', onChange);
    },
    () => typeof matchMedia === 'function' && matchMedia(PHONE).matches
  );
  const [picked, setPicked] = useState<BoardView | null>(() => {
    const saved = globalThis.localStorage?.getItem(VIEW_KEY);
    return saved === 'flat' || saved === 'iso' ? saved : null;
  });
  const pick = (view: BoardView) => {
    setPicked(view);
    globalThis.localStorage?.setItem(VIEW_KEY, view);
  };
  return phone ? ['flat', null] : [picked ?? 'iso', pick];
}
/** Pip positions on a 3×3 grid for each die face. */
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};
export const GOAT_COLORS: Record<PlayerColor, string> = {
  black: '#2b3a36',
  white: '#ffffff',
  red: '#c34838',
  yellow: '#e7b746',
  green: '#437b54',
};

/** Describe a goat location id such as `mountain:7`, `big:12` or `valley:0`. */
export function placeName(location: string, valley: { mountain: number }[] = []): string {
  const [kind, value] = location.split(':');
  if (kind === 'mountain') return `Goat on mountain ${value}`;
  if (kind === 'big') return `Big Mountain space ${value}`;
  return `Valley goat (from ${valley[Number(value)]?.mountain ?? '?'})`;
}

export interface PlayScreenProps {
  game: GameState;
  /** This device's seat; null in pass & play, where whoever's turn it is holds the device. */
  you: number | null;
  /** The current player may act now (their turn, connected, not waiting on the server). */
  canAct: boolean;
  act: (action: Action) => void;
  /** Identifies the game state, so goats hop only when it changes. */
  change: unknown;
  /** Small line above the heading, e.g. room code and connection. */
  status: string;
  leaveLabel: string;
  onLeave: () => void;
  finishLabel: string;
  onFinish: () => void;
}

/** The whole in-game screen, shared by online rooms and pass & play. */
export default function PlayScreen({
  game,
  you,
  canAct,
  act,
  change,
  status,
  leaveLabel,
  onLeave,
  finishLabel,
  onFinish,
}: PlayScreenProps) {
  const engine = useMemo(() => GameEngine.fromState(game), [game]);
  const bonusPoints = useMemo(() => engine.expansionScores(), [engine]);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [source, setSource] = useState('');
  const [recallTarget, setRecallTarget] = useState(5);
  const board = useRef<HTMLElement>(null);
  const journal = useRef<HTMLDialogElement>(null);
  const scenicSheet = useRef<HTMLDialogElement>(null);
  const [view, setView] = useBoardView();
  const tray = useRef<HTMLFieldSetElement>(null);
  const rollKey = `${game.currentTurn}-${game.currentPlayerIndex}`;
  // The roll on screen at page load is not thrown, so its tray dice show at once.
  const firstRoll = useRef(rollKey);
  useGoatHops(board, change);

  const current = game.players[game.currentPlayerIndex];
  const mine = !game.gameOver && (you === null || you === game.currentPlayerIndex);
  const sum = engine.getSelectedDiceSum();
  const locations = engine.goatLocations();
  const selectedSource = locations.includes(source) ? source : locations[0] || '';
  const scenic = !!(game.expansions?.bigMountain || game.expansions?.greenValley);

  // Match the player card. Add a seat number when players share a first letter.
  const initials: Partial<Record<PlayerColor, string>> = {};
  const firstLetters = game.players.map((p) => p.name.trim().slice(0, 1).toUpperCase() || '?');
  game.players.forEach((p, i) => {
    const first = firstLetters[i];
    initials[p.color] =
      firstLetters.indexOf(first) === firstLetters.lastIndexOf(first) ? first : `${first}${i + 1}`;
  });
  const nameOf = (color: PlayerColor) => game.players.find((p) => p.color === color)?.name ?? color;
  /** `place` (e.g. `red@7`) stays the same while a goat climbs one mountain, so it can hop. */
  const goat = (color: PlayerColor, place?: string, step?: string, label = nameOf(color)) => (
    <Goat
      key={color}
      color={GOAT_COLORS[color]}
      initial={initials[color] || '?'}
      label={label}
      // The goats of the player whose turn it is glow on the board.
      className={place && !game.gameOver && color === current.color ? 'turn' : ''}
      data-goat={place}
      data-step={step}
    />
  );

  const heading = game.gameOver
    ? `${engine
        .getWinners()
        .map((p) => p.name)
        .join(' & ')} wins!`
    : you === null
      ? `${current.name}, your move.`
      : mine
        ? 'Your move. Aim higher.'
        : `${current.name} is climbing.`;
  const expansionsOn = !!(game.expansions?.bigMountain || game.expansions?.greenValley);
  const hint = game.gameOver
    ? expansionsOn
      ? 'Final scores include expansion points.'
      : 'Final scores.'
    : game.gameEndTriggered
      ? 'Final round: everyone finishes with equal turns.'
      : mine
        ? 'Pick dice that add up to a mountain number, then climb it.'
        : 'Their moves appear here as they happen.';
  const end = () => {
    if (game.dice.some((d) => !d.used)) setConfirmEnd(true);
    else act({ type: 'end' });
  };

  // Keys: 1–9 pick a die, Enter climbs the mountain the group makes, C clears, U undoes, E ends the turn.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {});
  onKey.current = (e) => {
    const typing = (e.target as HTMLElement).closest?.(
      'input, select, textarea, dialog, [role="alertdialog"]'
    );
    if (!canAct || typing || e.metaKey || e.ctrlKey || e.altKey) return;
    // Enter on a focused button or link belongs to that control.
    if (e.key === 'Enter' && (e.target as HTMLElement).closest?.('button, a, summary')) return;
    const die = Number(e.key) - 1;
    if (die >= 0 && die < game.dice.length && !game.dice[die].used)
      act({ type: 'select', index: die });
    else if (e.key === 'Enter' && engine.hasGoat(sum as CellNumber) && MOUNTAINS.includes(sum as 5))
      act({ type: 'move', mountain: sum });
    else if (e.key.toLowerCase() === 'c') act({ type: 'clear' });
    else if (e.key.toLowerCase() === 'u' && game.undo?.length) act({ type: 'undo' });
    else if (e.key.toLowerCase() === 'e') end();
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const sheet = (
    ref: RefObject<HTMLDialogElement>,
    id: string,
    title: string,
    children: ReactNode
  ) => (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape already closes a modal dialog; this adds click-outside.
    <dialog
      ref={ref}
      className="play-sheet"
      aria-labelledby={id}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <div className="sheet-head">
        <h2 id={id}>{title}</h2>
        <button type="button" className="sheet-close" onClick={() => ref.current?.close()}>
          Close
        </button>
      </div>
      {children}
    </dialog>
  );

  return (
    <div className="play">
      <header className="play-status">
        <div className="play-title">
          <h1 key={heading}>{heading}</h1>
          <p className="play-hint">{hint}</p>
        </div>
        <div className="play-tools">
          <p className="play-meta">{status}</p>
          {setView && (
            <fieldset className="view-switch">
              <legend className="sr-only">Board view</legend>
              {(['flat', 'iso'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  className="tool"
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                >
                  {v === 'flat' ? '2D' : '3D'}
                </button>
              ))}
            </fieldset>
          )}
          {scenic && (
            <button
              type="button"
              className="tool"
              aria-haspopup="dialog"
              onClick={() => scenicSheet.current?.showModal?.()}
            >
              Scenic route
              {!!game.valley?.length && (
                <span className="valley-badge">
                  {game.valley.map((g, i) => (
                    <Goat
                      // biome-ignore lint/suspicious/noArrayIndexKey: Valley goats are an ordered list.
                      key={i}
                      color={GOAT_COLORS[g.color]}
                      initial={initials[g.color] || '?'}
                    />
                  ))}
                  <span className="sr-only">, {game.valley.length} in Green Valley</span>
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            className="tool"
            aria-haspopup="dialog"
            onClick={() => journal.current?.showModal?.()}
          >
            Journal
          </button>
          <button type="button" className="tool" onClick={onLeave}>
            {leaveLabel}
          </button>
        </div>
      </header>
      {/* Screen readers hear every move, including the other players'. */}
      <p className="sr-only" aria-live="polite">
        {game.gameLog.at(-1)?.action}
      </p>

      <section className="play-players" aria-labelledby="players-title">
        <h2 id="players-title" className="sr-only">
          {game.gameOver ? 'Final standings' : 'Climbers'}
        </h2>
        <ol>
          {game.players
            .map((player, i) => ({ player, i }))
            .sort((a, b) => (game.gameOver ? b.player.score - a.player.score : a.i - b.i))
            .map(({ player, i }) => {
              const active = !game.gameOver && i === game.currentPlayerIndex;
              return (
                <li
                  key={player.color}
                  className={active ? 'active' : ''}
                  aria-current={active ? 'step' : undefined}
                >
                  {active && (
                    <em className="turn-tag" aria-hidden="true">
                      {i === you || you === null ? 'Your turn' : 'Climbing'}
                    </em>
                  )}
                  {goat(player.color, undefined, undefined, '')}
                  <span className="who">
                    <span className="who-name">
                      {player.name}
                      {i === you && <small> (you)</small>}
                    </span>
                    <span className="collected">
                      <span className="sr-only">Tokens: </span>
                      {MOUNTAINS.map((m) => {
                        const count = game.pointTokens.filter(
                          (t) => t.claimedBy === i && t.value === m
                        ).length;
                        return (
                          <span key={m} className={`m-${m} ${count ? 'has' : ''}`}>
                            {m}
                            {count > 0 && <small aria-hidden="true">×{count}</small>}
                            <span className="sr-only">
                              {count ? `, ${count} collected` : ', none yet'}
                            </span>
                          </span>
                        );
                      })}
                      {game.bonusTokens
                        .filter((t) => t.claimedBy === i)
                        .map((t) => (
                          <span key={`bonus-${t.value}`} className="bonus-chip">
                            {t.value}
                            <span className="sr-only"> set bonus</span>
                          </span>
                        ))}
                    </span>
                  </span>
                  <span className="score">
                    {/* Re-mounts on change so the new score lands with a bump. */}
                    <b key={player.score}>{player.score}</b>
                    <small>
                      pts
                      {!game.gameOver && bonusPoints[i] > 0 ? ` +${bonusPoints[i]}` : ''}
                    </small>
                  </span>
                </li>
              );
            })}
        </ol>
      </section>

      <section className={`play-board board-${view}`} aria-labelledby="board-title" ref={board}>
        <h2 id="board-title" className="sr-only">
          Mountains
        </h2>
        <DiceRoll
          values={game.dice.map((d) => d.value)}
          rollKey={rollKey}
          trayDie={(i) => tray.current?.querySelectorAll('.die')[i]}
        />
        <ol className="range">
          {MOUNTAINS.map((m) => {
            const ledges = game.cells[m as CellNumber];
            const left = game.pointTokens.filter((t) => t.available && t.value === m).length;
            const climbable = sum === m && engine.hasGoat(m as CellNumber);
            return (
              <li
                key={m}
                className={`mountain m-${m} ${climbable && canAct ? 'ready' : ''} ${left ? '' : 'spent'}`}
                style={{ '--k': ledges.length + 1 } as CSSProperties}
                aria-labelledby={`mountain-${m}`}
              >
                <h3
                  id={`mountain-${m}`}
                  className="mountain-name"
                  style={{ '--n': left } as CSSProperties}
                >
                  <span className="token-stack" aria-hidden="true">
                    {Array.from({ length: left }, (_, i) => (
                      <span key={i} style={{ '--i': i } as CSSProperties} />
                    ))}
                  </span>
                  <span className="mountain-number">{m}</span>
                  <span className="mountain-tokens">
                    {left} left
                    <span className="sr-only"> on mountain {m}</span>
                  </span>
                </h3>
                <ol className="ledges">
                  {ledges.map((cell, i) => (
                    <li
                      key={i}
                      className={`ledge ${cell.isTop ? 'summit' : ''}`}
                      style={{ '--lv': ledges.length - i } as CSSProperties}
                      aria-label={
                        cell.isTop ? `Summit of ${m}` : `Ledge ${ledges.length - i} of ${m}`
                      }
                    >
                      {cell.occupiedBy.map((c) => goat(c, `${c}@${m}`, String(i)))}
                    </li>
                  ))}
                  <li className="ledge base" aria-label={`Foot of ${m}`}>
                    {game.playerPieces[m as CellNumber].map((c) => goat(c, `${c}@${m}`, 'foot'))}
                  </li>
                </ol>
                <button
                  type="button"
                  className="climb"
                  disabled={!canAct || !climbable}
                  onClick={() => act({ type: 'move', mountain: m })}
                >
                  <span className="climb-verb">{climbable ? 'Climb ' : 'Make '}</span>
                  {m}
                  {climbable && <Icon name="up" />}
                  <span className="climb-left" aria-hidden="true">
                    {left} left
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {game.gameOver ? (
        <section className="play-turn over" aria-label="Game over">
          <p>
            {expansionsOn && 'Final scores include expansion points. '}
            <strong>{heading}</strong>
          </p>
          <button type="button" className="primary" onClick={onFinish}>
            {finishLabel}
          </button>
        </section>
      ) : (
        <section className="play-turn" aria-labelledby="turn-title">
          <h2 id="turn-title" className="sr-only">
            {mine ? 'Your dice' : `${current.name}'s dice`}
          </h2>
          <fieldset
            disabled={!canAct}
            ref={tray}
            className={rollKey === firstRoll.current || reducedMotion() ? 'tray' : 'tray arriving'}
          >
            <legend className="sr-only">Choose dice for a group</legend>
            {game.dice.map((die, i) => (
              <div
                key={`${rollKey}-${i}`}
                className="die-slot"
                style={{ '--i': i } as CSSProperties}
              >
                <button
                  type="button"
                  className={`die ${die.selected ? 'chosen' : ''} ${die.used ? 'used' : ''}`}
                  aria-label={`Die ${i + 1}: ${die.value}${die.used ? ', used' : ''}`}
                  aria-pressed={!!die.selected}
                  disabled={!canAct || die.used}
                  onClick={() => act({ type: 'select', index: i })}
                >
                  {/* A new roll or changed value re-mounts the face, replaying its tumble. */}
                  <span
                    key={`${game.currentTurn}-${game.currentPlayerIndex}-${die.value}`}
                    className="pips"
                  >
                    {Array.from({ length: 9 }, (_, cell) => (
                      <i key={cell} className={PIPS[die.value]?.includes(cell) ? 'pip' : ''} />
                    ))}
                  </span>
                </button>
                {die.canChange && !die.used && (
                  <select
                    className="die-change"
                    aria-label={`Change die ${i + 1}`}
                    value={die.value}
                    onChange={(e) =>
                      act({ type: 'change', index: i, value: Number(e.target.value) })
                    }
                  >
                    <option value="1">Keep 1</option>
                    {[2, 3, 4, 5, 6].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                )}
              </div>
            ))}
          </fieldset>
          <p className="sum" aria-live="polite">
            Total <strong key={sum}>{sum}</strong>
          </p>
          {confirmEnd ? (
            <div
              className="confirm"
              role="alertdialog"
              aria-labelledby="confirm-title"
              aria-describedby="confirm-text"
            >
              <p>
                <strong id="confirm-title">Pass with unused dice?</strong>{' '}
                <span id="confirm-text">Unused dice are discarded.</span>
              </p>
              <div className="actions">
                <button
                  type="button"
                  className="primary"
                  // biome-ignore lint/a11y/noAutofocus: Move focus into the confirmation it opens.
                  autoFocus
                  disabled={!canAct}
                  onClick={() => {
                    setConfirmEnd(false);
                    act({ type: 'end' });
                  }}
                >
                  Pass turn
                </button>
                <button type="button" className="secondary" onClick={() => setConfirmEnd(false)}>
                  Keep climbing
                </button>
              </div>
            </div>
          ) : (
            <div className="actions">
              <button
                type="button"
                className="secondary"
                disabled={!canAct || !game.undo?.length}
                aria-keyshortcuts="U"
                onClick={() => act({ type: 'undo' })}
              >
                <Icon name="left" /> <span className="undo-label">Undo</span>
              </button>
              <button
                type="button"
                className="secondary"
                disabled={!canAct}
                aria-keyshortcuts="C"
                onClick={() => act({ type: 'clear' })}
              >
                Clear group
              </button>
              <button
                type="button"
                className="primary"
                disabled={!canAct}
                aria-keyshortcuts="E"
                onClick={end}
              >
                End turn <Icon name="right" />
              </button>
            </div>
          )}
        </section>
      )}

      <section className="play-bonus" aria-labelledby="bonus-title">
        <h2 id="bonus-title">Set bonus</h2>
        <ul>
          {game.bonusTokens.map((t) => (
            <li key={t.value} className={t.available ? '' : 'claimed'}>
              {t.value}
              <span className="sr-only">
                {t.claimedBy !== undefined
                  ? `, claimed by ${game.players[t.claimedBy].name}`
                  : ', available'}
              </span>
              {t.claimedBy !== undefined && (
                <small aria-hidden="true">{game.players[t.claimedBy].name}</small>
              )}
            </li>
          ))}
        </ul>
      </section>

      {scenic &&
        sheet(
          scenicSheet,
          'scenic-title',
          'The scenic route',
          <>
            <p className="play-note">
              You have six goats. Choose which goat to move; moving it leaves its old mountain
              empty. Pick your dice first, then a space.
            </p>
            <label>
              Goat to relocate
              <select
                disabled={!canAct}
                value={selectedSource}
                onChange={(e) => setSource(e.target.value)}
              >
                {locations.map((l) => (
                  <option key={l} value={l}>
                    {placeName(l, game.valley)}
                  </option>
                ))}
              </select>
            </label>
            {game.expansions?.bigMountain && (
              <>
                <h3>Big Mountain · total {sum}</h3>
                <p className="play-note">
                  Highest occupied spaces score{' '}
                  {game.numPlayers === 2
                    ? '12 / 8 / 4'
                    : game.numPlayers === 3
                      ? '16 / 12 / 8 / 4'
                      : '15 / 12 / 9 / 6 / 3'}{' '}
                  points at the end.
                </p>
                <div className="big-spaces">
                  {Array.from({ length: 14 }, (_, i) => i + 11).map((n) => {
                    const holder = game.bigMountain?.[n];
                    return (
                      <button
                        key={n}
                        type="button"
                        aria-label={`Big Mountain space ${n}${holder ? `, ${nameOf(holder)}` : ''}`}
                        disabled={!canAct || sum !== n || !!holder || !selectedSource}
                        onClick={() => act({ type: 'big', target: n, source: selectedSource })}
                      >
                        {n}
                        {holder && goat(holder, undefined, undefined, '')}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            {game.expansions?.greenValley && (
              <>
                <h3>Green Valley</h3>
                <p className="play-note">
                  Empty summits send goats here: 5–6 → 3 points, 7–8 → 4, 9–10 → 5, added at the
                  end.
                </p>
                <ul className="valley">
                  {game.valley?.map((g, i) => (
                    <li key={i}>
                      {goat(g.color, undefined, undefined, '')} {nameOf(g.color)}, from {g.mountain}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div className="redeploy">
              <label>
                Return an expansion goat to an empty mountain foot
                <select
                  disabled={!canAct}
                  value={recallTarget}
                  onChange={(e) => setRecallTarget(Number(e.target.value))}
                >
                  {MOUNTAINS.map((m) => (
                    <option key={m} disabled={engine.hasGoat(m as CellNumber)}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                disabled={
                  !canAct ||
                  engine.hasGoat(recallTarget as CellNumber) ||
                  !selectedSource ||
                  selectedSource.startsWith('mountain:')
                }
                onClick={() =>
                  act({ type: 'redeploy', mountain: recallTarget, source: selectedSource })
                }
              >
                Redeploy goat
              </button>
            </div>
          </>
        )}

      {sheet(
        journal,
        'journal-title',
        'Trail journal',
        <>
          <ol reversed className="journal">
            {game.gameLog
              .slice(-20)
              .reverse()
              .map((entry, i) => (
                <li key={i}>
                  <span>Round {entry.turn}</span> {entry.action}
                </li>
              ))}
          </ol>
          <p className="play-note">
            One token from every mountain claims the highest set bonus left. Extra 1s may be changed
            once before use; one original 1 stays.
          </p>
          <p className="play-note">
            Keys: <kbd>1</kbd>–<kbd>{game.dice.length}</kbd> pick dice · <kbd>Enter</kbd> climb ·{' '}
            <kbd>C</kbd> clear · <kbd>E</kbd> end turn
          </p>
        </>
      )}
    </div>
  );
}
