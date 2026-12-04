import type { GameState } from '../src/models';
import type { Expansions } from '../src/multiplayer';
import { applyAction, IllegalAction, newGame } from '../src/rules';
import { type GameDefinition, RoomError } from './platform';

export type { Expansions };

/** Mountain Goats rules for the multiplayer platform. Every action is untrusted input. */
export const mountainGoats: GameDefinition<GameState, Expansions> = {
  name: 'Mountain Goats',
  minPlayers: 2,
  maxPlayers: 5,
  options: (input) => ({
    bigMountain: input.bigMountain === true,
    greenValley: input.greenValley === true,
  }),
  setup: (players, options, random) => newGame(players, options, () => random.int(1, 7)),
  activeSeats: (state) => (state.gameOver ? [] : [state.currentPlayerIndex]),
  isOver: (state) => state.gameOver,
  apply(state, _seat, action, random) {
    try {
      return applyAction(state, action, () => random.int(1, 7));
    } catch (e) {
      if (e instanceof IllegalAction) throw new RoomError(e.message);
      throw e;
    }
  },
};
