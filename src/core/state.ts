import { BALANCE, PHASE_TEXT, type CardId } from '../content';
import { makeCard } from './deck';
import { log } from './log';
import { generateMap } from './mapgen';
import * as R from './rng';
import { startTurn } from './turn';
import type { GameState } from './types';

/** A new run. Everything that follows is determined by the seed and the player's commands. */
export function createGame(seed: string): GameState {
  const map = generateMap(R.createStream(seed + ':map'));
  const g: GameState = {
    seed,
    ...map,
    rng: {
      loot: R.createStream(seed + ':loot'),
      dice: R.createStream(seed + ':dice'),
      ai: R.createStream(seed + ':ai'),
      deck: R.createStream(seed + ':deck'),
    },
    phase: 1,
    turn: 0,
    entropy: 0,
    nextForget: BALANCE.entropy.forgetEvery,
    brass: 0,
    reserve: BALANCE.startingReserve,
    incomeBonus: 0,
    deck: { draw: [], hand: [], discard: [], played: [] },
    uid: 1,
    relics: [],
    principles: [],
    shields: {},
    action: null,
    actionQueue: [],
    actionCard: null,
    actionUsed: false,
    pendingMove: null,
    lastBattle: null,
    selected: null,
    firstRollDone: false,
    firstConquestDone: false,
    removeCost: BALANCE.shop.removeCostBase,
    prompts: [],
    log: [],
    effects: [],
    over: null,
    stats: { conquered: 0, lost: 0, cardsPlayed: 0 },
  };
  const starter = (Object.entries(BALANCE.starterDeck) as [CardId, number][]).flatMap(([id, n]) =>
    Array<CardId>(n).fill(id),
  );
  g.deck.draw = R.shuffle(
    g.rng.deck,
    starter.map((id) => makeCard(g, id)),
  );
  log(g, 'You awaken in the Fog of Ignorance, armed only with Curiosity.', 'sys');
  startTurn(g);
  g.prompts.push({ type: 'phase', ...PHASE_TEXT[1] });
  return g;
}
