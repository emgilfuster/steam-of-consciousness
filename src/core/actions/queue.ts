// Playing cards: a card's parts become a queue of actions, resolved one after another.
import type { CardPart } from '../../content';
import { cardDef, drawCards } from '../deck';
import { log, toast } from '../log';
import { hasPrinciple, hasRelic, nodeAt } from '../queries';
import type { Action, GameState } from '../types';
import { actionPossible } from './targeting';

/** An action from a card part, with relic and Principle bonuses applied. */
export function prepareAction(g: GameState, p: CardPart): Action {
  switch (p.t) {
    case 'attack':
      return { ...p, rolls: p.rolls + (hasRelic(g, 'bellows') ? 1 : 0), from: null, to: null };
    case 'move':
      return {
        ...p,
        n: p.n + (hasRelic(g, 'tubes') ? 1 : 0),
        chain: !!p.chain || hasPrinciple(g, 'yellow'),
        from: null,
      };
    case 'muster':
      return {
        ...p,
        n: p.n + (hasRelic(g, 'lab_book') ? 1 : 0) + (hasPrinciple(g, 'green') ? 1 : 0),
        nodes: p.nodes || 1,
      };
    case 'weaken':
      return { ...p, n: p.n + (hasRelic(g, 'galvanometer') ? 1 : 0) };
    case 'shield':
      return { ...p };
  }
}

export const canPlay = (g: GameState) => !g.over && !g.pendingMove && !g.prompts.length && !g.action;

export function playCard(g: GameState, handIdx: number): void {
  if (g.action) {
    toast(g, 'Finish the current action first (Esc ends it).');
    return;
  }
  if (!canPlay(g)) return;
  const card = g.deck.hand[handIdx];
  if (!card) return;
  const def = cardDef(card);
  if (def.unplayable) {
    toast(g, 'A Forgotten Fact. Unplayable — remove it at a Bookshop.');
    return;
  }
  if (!def.draw && !def.income && def.parts.length && !def.parts.some((p) => actionPossible(g, prepareAction(g, p)))) {
    toast(g, def.parts[0]!.t === 'muster' ? 'Your Reserve is empty.' : 'Nothing to do with that card right now.');
    return;
  }
  g.deck.hand.splice(handIdx, 1);
  if (!def.exhaust) g.deck.played.push(card);
  g.stats.cardsPlayed++;
  if (def.draw) drawCards(g, def.draw);
  if (def.income) {
    g.incomeBonus += def.income;
    log(g, `${def.name}: +${def.income} income for the rest of the run (card consumed).`, 'good');
  }
  g.lastBattle = null;
  g.actionCard = card.uid;
  g.actionUsed = false;
  g.actionQueue = def.parts.map((p) => ({ ...p }));
  nextAction(g);
}

const ACTION_NAME = { attack: 'attack', move: 'move', muster: 'Muster', weaken: 'weaken', shield: 'shield' } as const;

/** Advance to the next part of the current card that can do something; skip the rest. */
export function nextAction(g: GameState): void {
  g.action = null;
  while (g.actionQueue.length) {
    const a = prepareAction(g, g.actionQueue.shift()!);
    if (actionPossible(g, a)) {
      g.action = a;
      // convenience: if the selected node is a valid source, use it
      if ((a.t === 'attack' || a.t === 'move') && g.selected != null) {
        const sel = nodeAt(g, g.selected);
        if (sel.owner === 'player' && sel.troops >= 2) a.from = g.selected;
      }
      return;
    }
    log(
      g,
      a.t === 'muster' ? 'Muster: your Reserve is empty.' : `No valid ${ACTION_NAME[a.t]} available — skipped.`,
      'bad',
    );
  }
  g.actionCard = null;
}

/** End the current action. If nothing was done with the card yet, it returns to the hand. */
export function cancelAction(g: GameState): void {
  if (!g.action || g.pendingMove) return;
  const i = g.deck.played.findIndex((c) => c.uid === g.actionCard);
  const card = i >= 0 ? g.deck.played[i]! : null;
  const def = card && cardDef(card);
  if (
    !g.actionUsed &&
    card &&
    def &&
    !def.draw &&
    !def.income &&
    def.parts.length &&
    g.actionQueue.length === def.parts.length - 1
  ) {
    g.deck.played.splice(i, 1);
    g.deck.hand.push(card);
    g.stats.cardsPlayed--;
    finishActionQueue(g);
    return;
  }
  g.action = null;
  nextAction(g);
}

export function finishActionQueue(g: GameState): void {
  g.action = null;
  g.actionQueue = [];
  g.actionCard = null;
}

export function useAction(g: GameState): void {
  g.actionUsed = true;
}

/** Called after an action spent some of its budget: move on when it is exhausted or can't continue. */
export function continueOrNext(g: GameState, done: boolean): void {
  if (done || !g.action || !actionPossible(g, g.action)) {
    g.action = null;
    nextAction(g);
  }
}
