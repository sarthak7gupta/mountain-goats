import { useEffect, useState } from 'react';
import type { GameState } from '../models';
import type { Action } from '../multiplayer';
import { applyAction, newGame } from '../rules';
import { Icon } from './Icon';
import PlayScreen from './PlayScreen';

const SAVE_KEY = 'mountain-goats-local-v2';
const roll = () => Math.floor(Math.random() * 6) + 1;

interface Saved {
  game: GameState;
  revision: number;
}

function load(): Saved | null {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    return saved?.game?.players ? saved : null;
  } catch {
    return null;
  }
}

/** Pass & play on one device: same screen and rules as online rooms, saved in this browser. */
export default function LocalGame({ onExit }: { onExit: () => void }) {
  const [saved, setSaved] = useState<Saved | null>(load);
  const [names, setNames] = useState(['Player 1', 'Player 2']);
  const [bigMountain, setBig] = useState(false);
  const [greenValley, setValley] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (saved) localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
    else localStorage.removeItem(SAVE_KEY);
  }, [saved]);

  if (saved) {
    const act = (action: Action) => {
      try {
        const next = applyAction(saved.game, action, roll);
        if (next) setSaved({ game: next, revision: saved.revision + 1 });
        setError('');
      } catch (e) {
        setError((e as Error).message);
      }
    };
    return (
      <main id="play" className="in-game">
        {error && (
          <div role="alert" className="error">
            {error}
            <button type="button" onClick={() => setError('')} aria-label="Dismiss error">
              <Icon name="close" />
            </button>
          </div>
        )}
        <PlayScreen
          game={saved.game}
          you={null}
          canAct={!saved.game.gameOver}
          act={act}
          change={saved.revision}
          status={`Pass & play · Round ${saved.game.currentTurn}`}
          leaveLabel="Quit game"
          onLeave={() => {
            if (window.confirm('Quit this game? It cannot be resumed.')) setSaved(null);
          }}
          finishLabel="New game"
          onFinish={() => setSaved(null)}
        />
      </main>
    );
  }

  const filled = names.map((n) => n.trim());
  return (
    <main id="play" className="lobby panel">
      <h1>One device, passed around the table.</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setSaved({ game: newGame(filled, { bigMountain, greenValley }, roll), revision: 0 });
        }}
      >
        <fieldset>
          <legend>Players, in turn order</legend>
          {names.map((n, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: Seats are ordered slots.
            <div key={i} className="local-player">
              <label>
                Player {i + 1}
                <input
                  value={n}
                  maxLength={24}
                  required
                  autoComplete="off"
                  // The default name is selected on focus, so typing replaces it.
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) =>
                    setNames(names.map((old, j) => (j === i ? e.target.value : old)))
                  }
                />
              </label>
              {names.length > 2 && (
                <button
                  type="button"
                  className="secondary"
                  aria-label={`Remove player ${i + 1}`}
                  onClick={() => setNames(names.filter((_, j) => j !== i))}
                >
                  Remove
                </button>
              )}
            </div>
          ))}
          {names.length < 5 && (
            <button
              type="button"
              className="secondary"
              onClick={() => setNames([...names, `Player ${names.length + 1}`])}
            >
              + Add player
            </button>
          )}
        </fieldset>
        <fieldset>
          <legend>Expansions</legend>
          <label className="check">
            <input
              type="checkbox"
              checked={bigMountain}
              onChange={(e) => setBig(e.target.checked)}
            />
            Big Mountain
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={greenValley}
              onChange={(e) => setValley(e.target.checked)}
            />
            Green Valley
          </label>
        </fieldset>
        <div className="invite-actions">
          <button type="submit" className="primary" disabled={filled.some((n) => !n)}>
            Start with {names.length} players
          </button>
          <button type="button" className="text-button" onClick={onExit}>
            <Icon name="left" /> Back to multiplayer
          </button>
        </div>
      </form>
    </main>
  );
}
