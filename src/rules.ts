import { GameEngine } from './game';
import type { CellNumber, GameState } from './models';
import type { Action } from './multiplayer';

/** An action that is not allowed in the current state. */
export class IllegalAction extends Error {
  constructor() {
    super('That action is not available.');
  }
}

/**
 * Apply one player action to a copy of `state`. The same rules run on the server
 * (online rooms) and in the browser (pass & play). Every action is untrusted input.
 * Returns null when nothing changes; throws IllegalAction when the move is not allowed.
 */
export function applyAction(
  state: GameState,
  raw: unknown,
  rollFace: () => number
): GameState | null {
  const a = raw as Action;
  if (a?.type === 'undo') {
    const stack = state.undo ?? [];
    const before = stack.at(-1);
    if (!before || state.gameOver) throw new IllegalAction();
    const restored = GameEngine.fromState(structuredClone({ ...before, undo: stack.slice(0, -1) }));
    const remaining = stack.length - 1;
    restored.addLog(
      `Took back a move. ${remaining} ${remaining === 1 ? 'move' : 'moves'} left to undo.`
    );
    return restored.state;
  }
  const engine = GameEngine.fromState(structuredClone(state));
  const index = (a as { index?: unknown }).index;
  const die = Number.isInteger(index) ? engine.state.dice[index as number] : undefined;
  let ok = true;
  switch (a?.type) {
    case 'select':
      if (!die || die.used) ok = false;
      else engine.toggleDieSelection(a.index);
      break;
    case 'change':
      if (
        !die ||
        !die.canChange ||
        die.used ||
        !Number.isInteger(a.value) ||
        a.value < 1 ||
        a.value > 6
      )
        ok = false;
      else engine.changeDieValue(a.index, a.value);
      break;
    case 'clear':
      // Clearing an empty group changes nothing: no new revision, no write.
      if (!engine.state.dice.some((d) => d.selected)) return null;
      engine.clearDiceSelection();
      break;
    case 'move':
      ok = engine.moveGoatUpMountain(a.mountain as CellNumber);
      break;
    case 'big':
      ok = typeof a.source === 'string' && engine.moveToBigMountain(a.target, a.source);
      break;
    case 'redeploy':
      ok = typeof a.source === 'string' && engine.redeployGoat(a.source, a.mountain as CellNumber);
      break;
    case 'end':
      engine.nextTurn(rollFace);
      break;
    default:
      ok = false;
  }
  if (!ok) throw new IllegalAction();
  // Moves can be taken back until the turn ends; picking dice needs no undo (Clear does that).
  if (a.type === 'end') engine.state.undo = [];
  else if (a.type !== 'select' && a.type !== 'clear') {
    const { undo = [], ...before } = state;
    engine.state.undo = [...undo, before as GameState];
  }
  // Keep stored and network snapshots bounded during long games.
  engine.state.gameLog = engine.state.gameLog.slice(-200);
  return engine.state;
}

/** A fresh game for these players, with the first roll made. */
export function newGame(
  names: string[],
  expansions: { bigMountain: boolean; greenValley: boolean },
  rollFace: () => number
): GameState {
  const engine = new GameEngine(names.length, 10, 10, names);
  engine.configureExpansions(expansions);
  engine.rollDice(rollFace);
  return engine.state;
}
