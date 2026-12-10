import { toast } from '../log';
import { neighbors, nodeAt } from '../queries';
import type { GameState } from '../types';
import { attackClick } from './attack';
import { musterClick, shieldClick, weakenClick } from './deploy';
import { moveClick } from './move';
import { cancelAction } from './queue';

export { rollAll, rollOnce } from './attack';
export { cancelMove, confirmMove, setMoveAmount } from './move';
export { cancelAction, canPlay, playCard, prepareAction } from './queue';
export * from './targeting';

/** A click on a map node: routed to the current action, or (de)selects the node. */
export function clickNode(g: GameState, id: number): void {
  if (g.over || g.prompts.length || g.pendingMove) return;
  const a = g.action;
  if (!a) {
    g.selected = g.selected === id ? null : id;
    if (nodeAt(g, id).owner !== 'player' && neighbors(g, id).some((x) => nodeAt(g, x).owner === 'player'))
      toast(g, 'Play an attack card (⚄) to attack, or a move card (⇄) to claim undefended nodes.');
    return;
  }
  switch (a.t) {
    case 'attack':
      return attackClick(g, id);
    case 'move':
      return moveClick(g, id);
    case 'muster':
      return musterClick(g, id);
    case 'weaken':
      return weakenClick(g, id);
    case 'shield':
      return shieldClick(g, id);
  }
}

/** Esc / right-click: end the current action, or clear the selection. */
export function cancel(g: GameState): void {
  if (g.action) cancelAction(g);
  else g.selected = null;
}
