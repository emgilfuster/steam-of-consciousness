import { CARDS, type CardDef, type CardId } from '../content';
import * as R from './rng';
import type { CardInstance, GameState } from './types';

export function makeCard(g: GameState, id: CardId): CardInstance {
  return { uid: g.uid++, id };
}

export const cardDef = (c: CardInstance): CardDef => CARDS[c.id];

/** Draw n cards, reshuffling the discard pile into the draw pile when it runs out. */
export function drawCards(g: GameState, n: number): void {
  for (let i = 0; i < n; i++) {
    if (!g.deck.draw.length) {
      if (!g.deck.discard.length) return;
      g.deck.draw = R.shuffle(g.rng.deck, g.deck.discard);
      g.deck.discard = [];
    }
    g.deck.hand.push(g.deck.draw.pop()!);
  }
}
