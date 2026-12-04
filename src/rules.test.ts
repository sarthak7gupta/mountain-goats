import { expect, it } from 'vitest';
import type { GameState } from './models';
import { applyAction, IllegalAction, newGame } from './rules';

const fours = () => 4;

/** A two-player game whose first roll is all 4s, with dice 0 and 1 chosen (4 + 4 = 8). */
function chosen(): GameState {
  let g = newGame(['Ann', 'Bo'], { bigMountain: false, greenValley: false }, fours);
  g = applyAction(g, { type: 'select', index: 0 }, fours) as GameState;
  return applyAction(g, { type: 'select', index: 1 }, fours) as GameState;
}

it('takes back a climb within the turn, restoring goats, dice and the stack', () => {
  const before = chosen();
  const climbed = applyAction(before, { type: 'move', mountain: 8 }, fours) as GameState;
  expect(climbed.undo).toHaveLength(1);
  expect(climbed.dice[0].used).toBe(true);

  const undone = applyAction(climbed, { type: 'undo' }, fours) as GameState;
  expect(undone.cells).toEqual(before.cells);
  expect(undone.playerPieces).toEqual(before.playerPieces);
  expect(undone.dice).toEqual(before.dice);
  expect(undone.undo).toEqual([]);
  expect(undone.gameLog.at(-1)?.action).toBe('Took back a move. 0 moves left to undo.');
});

it('announces the remaining history after each consecutive undo', () => {
  const first = applyAction(chosen(), { type: 'move', mountain: 8 }, fours) as GameState;
  const thirdDie = applyAction(first, { type: 'select', index: 2 }, fours) as GameState;
  const fourthDie = applyAction(thirdDie, { type: 'select', index: 3 }, fours) as GameState;
  const second = applyAction(fourthDie, { type: 'move', mountain: 8 }, fours) as GameState;

  const previous = applyAction(second, { type: 'undo' }, fours) as GameState;
  expect(previous.gameLog.at(-1)?.action).toContain('1 move left to undo');
  const original = applyAction(previous, { type: 'undo' }, fours) as GameState;
  expect(original.gameLog.at(-1)?.action).toContain('0 moves left to undo');
});

it('allows no undo before a move or after the turn ends', () => {
  expect(() => applyAction(chosen(), { type: 'undo' }, fours)).toThrow(IllegalAction);
  const climbed = applyAction(chosen(), { type: 'move', mountain: 8 }, fours) as GameState;
  const ended = applyAction(climbed, { type: 'end' }, fours) as GameState;
  expect(ended.undo).toEqual([]);
  expect(() => applyAction(ended, { type: 'undo' }, fours)).toThrow(IllegalAction);
});
