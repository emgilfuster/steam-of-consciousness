// The single entry point for changing the game. Every player intent is a Command;
// front ends (the browser UI, tests, bots, a future native shell) only ever call dispatch().
import { cancel, cancelMove, clickNode, confirmMove, playCard, rollAll, rollOnce, setMoveAmount } from './actions';
import { log } from './log';
import { buyCard, removeCard, takeRelic, takeRewardCard } from './loot';
import { nodeAt } from './queries';
import { endTurn } from './turn';
import type { GameState } from './types';

export type Command =
  // map & cards
  | { type: 'playCard'; index: number }
  | { type: 'clickNode'; node: number }
  | { type: 'roll' }
  | { type: 'rollAll' }
  /** Esc / right-click: end the current action (or take the card back), or clear the selection. */
  | { type: 'cancel' }
  | { type: 'endTurn' }
  // choosing how many troops move
  | { type: 'setMoveAmount'; value: number }
  | { type: 'confirmMove'; value?: number }
  | { type: 'cancelMove' }
  // prompts
  | { type: 'pickReward'; index: number }
  | { type: 'buy'; index: number }
  | { type: 'removeCard'; uid: number }
  /** Continue past a notice, skip a reward's card, or leave a shop. */
  | { type: 'dismiss' };

const PROMPT_COMMANDS = new Set<Command['type']>(['pickReward', 'buy', 'removeCard', 'dismiss']);
const MOVE_COMMANDS = new Set<Command['type']>(['setMoveAmount', 'confirmMove', 'cancelMove']);

/** Apply a command. Commands that don't fit the current situation are ignored. */
export function dispatch(g: GameState, cmd: Command): void {
  if (g.prompts.length) {
    if (PROMPT_COMMANDS.has(cmd.type)) handlePrompt(g, cmd);
    return;
  }
  if (g.pendingMove) {
    if (!MOVE_COMMANDS.has(cmd.type)) return;
  } else if (MOVE_COMMANDS.has(cmd.type)) return;

  switch (cmd.type) {
    case 'playCard':
      return playCard(g, cmd.index);
    case 'clickNode':
      return clickNode(g, cmd.node);
    case 'roll':
      return rollOnce(g);
    case 'rollAll':
      return rollAll(g);
    case 'cancel':
      return cancel(g);
    case 'endTurn':
      return endTurn(g);
    case 'setMoveAmount':
      return setMoveAmount(g, cmd.value);
    case 'confirmMove':
      return confirmMove(g, cmd.value);
    case 'cancelMove':
      return cancelMove(g);
    default:
      return;
  }
}

function handlePrompt(g: GameState, cmd: Command): void {
  const p = g.prompts[0]!;
  switch (cmd.type) {
    case 'pickReward': {
      if (p.type !== 'reward') return;
      const id = p.cards[cmd.index];
      if (!id) return;
      takeRewardCard(g, id);
      closePrompt(g);
      return;
    }
    case 'buy':
      if (p.type === 'shop') buyCard(g, p.node, cmd.index);
      return;
    case 'removeCard':
      if (p.type === 'shop') removeCard(g, cmd.uid);
      return;
    case 'dismiss':
      closePrompt(g);
      return;
    default:
      return;
  }
}

function closePrompt(g: GameState): void {
  const p = g.prompts[0];
  if (!p || p.type === 'gameover') return;
  if (p.type === 'reward') takeRelic(g, p.relic);
  if (p.type === 'shop') {
    nodeAt(g, p.node).shopClosed = true;
    log(g, 'The bookshop closes behind you.', 'sys');
  }
  g.prompts.shift();
}
