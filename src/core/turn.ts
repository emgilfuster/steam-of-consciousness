// Turn flow: income → draw → (player acts) → discard → enemy turn → entropy.
import { BALANCE, ENDINGS } from '../content';
import { finishActionQueue } from './actions/queue';
import { enemyTurn } from './ai/enemyTurn';
import { drawCards, makeCard } from './deck';
import { handSize, income } from './economy';
import { log, toast } from './log';
import { clusterTouched, hasRelic, playerNodes, startCluster } from './queries';
import type { GameState } from './types';

export function startTurn(g: GameState): void {
  g.turn++;
  const inc = income(g);
  g.reserve += inc;
  g.shields = {};
  g.firstRollDone = false;
  g.firstConquestDone = false;
  g.action = null;
  g.actionQueue = [];
  g.actionCard = null;
  g.selected = null;
  g.lastBattle = null;
  drawCards(g, handSize(g));
  log(g, `— Turn ${g.turn} — +${inc} to Reserve (${g.reserve}).`, 'turn');
}

export function endTurn(g: GameState): void {
  if (g.over || g.pendingMove || g.prompts.length) return;
  if (g.action) finishActionQueue(g);
  g.deck.discard.push(...g.deck.hand, ...g.deck.played);
  g.deck.hand = [];
  g.deck.played = [];
  g.selected = null;
  g.lastBattle = null;
  enemyTurn(g);
  if (checkLoss(g)) return;
  if (!hasRelic(g, 'chronometer') || g.turn % 2 === 0) g.entropy++;
  if (g.entropy >= g.nextForget) {
    g.nextForget += BALANCE.entropy.forgetEvery;
    g.deck.discard.push(makeCard(g, 'forgotten'));
    log(g, 'Entropy takes its toll: you forget something. A Forgotten Fact enters your deck.', 'bad');
    toast(g, 'You forgot something… (Forgotten Fact added to your deck)');
  }
  startTurn(g);
}

export function checkLoss(g: GameState): boolean {
  if (g.phase === 1 && playerNodes(g).length === 0) {
    gameOver(g, false, ENDINGS.snuffed);
    return true;
  }
  if (g.phase >= 2 && !clusterTouched(g, startCluster(g))) {
    gameOver(g, false, ENDINGS.foundations);
    return true;
  }
  return false;
}

export function gameOver(g: GameState, win: boolean, text: string): void {
  g.over = win ? 'win' : 'lose';
  g.prompts = [{ type: 'gameover', win, text }];
}
