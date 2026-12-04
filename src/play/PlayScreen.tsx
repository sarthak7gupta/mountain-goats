/* biome-ignore-all lint/suspicious/noArrayIndexKey: Dice and ledges are fixed ordered slots. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { GameEngine } from '../game';
import type { CellNumber, GameState, PlayerColor } from '../models';
import type { Action } from '../multiplayer';
import { useGoatHops } from '../useGoatHops';
import DiceRoll from './DiceRoll';
import { Goat, GoatDefs } from './Goat';
import './PlayScreen.css';

const MOUNTAINS = [5, 6, 7, 8, 9, 10] as const;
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
  useGoatHops(board, change);

  const current = game.players[game.currentPlayerIndex];
  const mine = !game.gameOver && (you === null || you === game.currentPlayerIndex);
  const sum = engine.getSelectedDiceSum();
  const locations = engine.goatLocations();
  const selectedSource = locations.includes(source) ? source : locations[0] || '';
  const scenic = !!(game.expansions?.bigMountain || game.expansions?.greenValley);

  // One letter per goat, two when players share a first letter.
  const initials: Partial<Record<PlayerColor, string>> = {};
  for (const p of game.players) {
    const first = p.name.trim().slice(0, 1).toUpperCase();
    const shared = game.players.some(
      (o) => o !== p && o.name.trim().slice(0, 1).toUpperCase() === first
    );
    initials[p.color] = shared ? p.name.trim().slice(0, 2).toUpperCase() : first || '?';
  }
  const nameOf = (color: PlayerColor) => game.players.find((p) => p.color === color)?.name ?? color;
  /** `place` (e.g. `red@7`) stays the same while a goat climbs one mountain, so it can hop. */
  const goat = (color: PlayerColor, place?: string, step?: string, label = nameOf(color)) => (
    <Goat
      key={color}
      color={GOAT_COLORS[color]}
      initial={initials[color] || '?'}
      label={label}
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
  const hint = game.gameOver
    ? 'Final scores include expansion points.'
    : game.gameEndTriggered
      ? 'Final round: everyone finishes with equal turns.'
      : mine
        ? 'Pick dice that add up to a mountain number, then climb it.'
        : 'Watch their moves here as they happen.';
  const end = () => {
    if (game.dice.some((d) => !d.used)) setConfirmEnd(true);
    else act({ type: 'end' });
  };

  // Keys: 1–9 pick a die, Enter climbs the mountain the group makes, C clears, E ends the turn.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {});
  onKey.current = (e) => {
    const typing = (e.target as HTMLElement).closest?.(
      'input, select, textarea, [role="alertdialog"]'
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
    else if (e.key.toLowerCase() === 'e') end();
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  return (
    <div className="play">
      <GoatDefs />
      <header className="play-status">
        <div>
          <p className="play-eyebrow">{status}</p>
          <h1>{heading}</h1>
          <p className="play-hint">{hint}</p>
        </div>
        <button type="button" className="play-quiet" onClick={onLeave}>
          {leaveLabel}
        </button>
      </header>
      {/* Screen readers hear every move, including the other players'. */}
      <p className="sr-only" aria-live="polite">
        {game.gameLog.at(-1)?.action}
      </p>

      <section className="play-board" aria-labelledby="board-title" ref={board}>
        <h2 id="board-title" className="sr-only">
          Mountains
        </h2>
        <DiceRoll
          values={game.dice.map((d) => d.value)}
          rollKey={`${game.currentTurn}-${game.currentPlayerIndex}`}
        />
        <ol className="range">
          {MOUNTAINS.map((m) => {
            const ledges = game.cells[m as CellNumber];
            const left = game.pointTokens.filter((t) => t.available && t.value === m).length;
            const climbable = sum === m && engine.hasGoat(m as CellNumber);
            return (
              <li
                key={m}
                className={`mountain m-${m} ${climbable && canAct ? 'ready' : ''}`}
                aria-labelledby={`mountain-${m}`}
              >
                <h3 id={`mountain-${m}`} className="mountain-name">
                  <span className="mountain-number">{m}</span>
                  <span className="mountain-tokens">
                    {left} token{left === 1 ? '' : 's'}
                    <span className="sr-only"> left on mountain {m}</span>
                  </span>
                </h3>
                <ol className="ledges">
                  {ledges.map((cell, i) => (
                    <li
                      key={i}
                      className={`ledge ${cell.isTop ? 'summit' : ''}`}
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
                  {climbable && ' ↑'}
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {!game.gameOver && (
        <section className="play-turn" aria-labelledby="turn-title">
          <h2 id="turn-title">{mine ? 'Your dice' : `${current.name}'s dice`}</h2>
          <fieldset disabled={!canAct} className="tray">
            <legend className="sr-only">Choose dice for a group</legend>
            {game.dice.map((die, i) => (
              <div key={i} className="die-slot">
                <button
                  type="button"
                  className={`die ${die.selected ? 'chosen' : ''} ${die.used ? 'used' : ''}`}
                  aria-label={`Die ${i + 1}: ${die.value}${die.used ? ', used' : ''}`}
                  aria-pressed={!!die.selected}
                  disabled={!canAct || die.used}
                  onClick={() => act({ type: 'select', index: i })}
                >
                  {/* A new roll or changed value re-mounts the face, replaying its tumble. */}
                  <span key={`${game.currentTurn}-${game.currentPlayerIndex}-${die.value}`}>
                    {die.value}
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
            Group total <strong>{sum}</strong>
          </p>
          {confirmEnd ? (
            <div
              className="confirm"
              role="alertdialog"
              aria-labelledby="confirm-title"
              aria-describedby="confirm-text"
            >
              <p id="confirm-title">
                <strong>Pass with unused dice?</strong>
              </p>
              <p id="confirm-text">Unused dice are discarded.</p>
              <div className="actions">
                <button
                  type="button"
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
                <button
                  type="button"
                  className="play-secondary"
                  onClick={() => setConfirmEnd(false)}
                >
                  Keep climbing
                </button>
              </div>
            </div>
          ) : (
            <div className="actions">
              <button
                type="button"
                className="play-secondary"
                disabled={!canAct}
                onClick={() => act({ type: 'clear' })}
              >
                Clear group
              </button>
              <button type="button" disabled={!canAct} onClick={end}>
                End turn →
              </button>
            </div>
          )}
          <p className="play-note">
            Extra 1s may be changed once before use. One original 1 stays.
            <br />
            Keys: <kbd>1</kbd>–<kbd>{game.dice.length}</kbd> pick dice · <kbd>Enter</kbd> climb ·{' '}
            <kbd>C</kbd> clear · <kbd>E</kbd> end turn
          </p>
        </section>
      )}

      <section className="play-players" aria-labelledby="players-title">
        <h2 id="players-title">{game.gameOver ? 'Final standings' : 'Climbers'}</h2>
        <ol>
          {game.players
            .map((player, i) => ({ player, i }))
            .sort((a, b) => (game.gameOver ? b.player.score - a.player.score : a.i - b.i))
            .map(({ player, i }) => (
              <li
                key={player.color}
                className={!game.gameOver && i === game.currentPlayerIndex ? 'active' : ''}
                aria-current={!game.gameOver && i === game.currentPlayerIndex ? 'step' : undefined}
              >
                {goat(player.color, undefined, undefined, '')}
                <span className="who">
                  {player.name}
                  {i === you && <small> (you)</small>}
                  <span className="collected">
                    <span className="sr-only">Tokens: </span>
                    {MOUNTAINS.map((m) => {
                      const has = game.pointTokens.some((t) => t.claimedBy === i && t.value === m);
                      return (
                        <span key={m} className={has ? 'has' : ''}>
                          {m}
                          <span className="sr-only">{has ? ' collected' : ' missing'}</span>
                        </span>
                      );
                    })}
                  </span>
                </span>
                <span className="score">
                  {player.score}
                  <small>
                    pts
                    {!game.gameOver && bonusPoints[i] > 0 ? ` +${bonusPoints[i]} at end` : ''}
                  </small>
                </span>
              </li>
            ))}
        </ol>
        {game.gameOver && (
          <button type="button" onClick={onFinish}>
            {finishLabel}
          </button>
        )}
      </section>

      <section className="play-bonus" aria-labelledby="bonus-title">
        <h2 id="bonus-title">Set bonuses</h2>
        <p className="play-note">One token from every mountain claims the highest bonus left.</p>
        <ul>
          {game.bonusTokens.map((t) => (
            <li key={t.value} className={t.available ? '' : 'claimed'}>
              {t.value}
              <small>
                {t.claimedBy !== undefined ? game.players[t.claimedBy].name : 'available'}
              </small>
            </li>
          ))}
        </ul>
      </section>

      {scenic && (
        <section className="play-extra" aria-labelledby="scenic-title">
          <h2 id="scenic-title">The scenic route</h2>
          <p className="play-note">
            You have six goats. Choose which goat to move; moving it leaves its old mountain empty.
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
              <h3>Big Mountain</h3>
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
                Empty summits send goats here: 5–6 → 3 points, 7–8 → 4, 9–10 → 5, added at the end.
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
          <label>
            Return goat to an empty mountain foot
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
            disabled={!canAct || engine.hasGoat(recallTarget as CellNumber) || !selectedSource}
            onClick={() =>
              act({ type: 'redeploy', mountain: recallTarget, source: selectedSource })
            }
          >
            Redeploy goat
          </button>
        </section>
      )}

      <details className="play-journal">
        <summary>Trail journal · last {Math.min(20, game.gameLog.length)} events</summary>
        <ol reversed>
          {game.gameLog
            .slice(-20)
            .reverse()
            .map((entry, i) => (
              <li key={i}>
                Round {entry.turn} · {entry.action}
              </li>
            ))}
        </ol>
      </details>
    </div>
  );
}
