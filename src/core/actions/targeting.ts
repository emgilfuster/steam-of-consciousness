// Which nodes an action can use. Read-only: shared by the rules and the UI highlights.
import { borderingPlayer, connectedOwned, isAdjacent, neighbors, nodeAt, playerNodes } from '../queries';
import type { Action, AttackAction, GameState, MapNode } from '../types';

export const canAttackFrom = (n: MapNode) => n.owner === 'player' && n.troops >= 2;

/** Nodes a move from `fromId` can reach: own neighbours (or the whole owned chain), plus undefended neighbours. */
export function moveTargets(g: GameState, fromId: number, chain: boolean): Set<number> {
  const t = new Set(
    chain ? connectedOwned(g, fromId) : neighbors(g, fromId).filter((x) => nodeAt(g, x).owner === 'player'),
  );
  for (const x of neighbors(g, fromId)) if (nodeAt(g, x).owner === 'none') t.add(x);
  return t;
}

/** The node an attack on `targetId` would come from: the chosen source if it borders, else the strongest neighbour. */
export function attackSourceFor(g: GameState, a: AttackAction, targetId: number): number | null {
  if (a.from != null && isAdjacent(g, a.from, targetId) && canAttackFrom(nodeAt(g, a.from))) return a.from;
  const cands = neighbors(g, targetId)
    .map((id) => nodeAt(g, id))
    .filter(canAttackFrom);
  return cands.length ? cands.reduce((m, x) => (x.troops > m.troops ? x : m)).id : null;
}

/** Can this action do anything at all right now? */
export function actionPossible(g: GameState, a: Action): boolean {
  const mine = playerNodes(g);
  switch (a.t) {
    case 'attack':
      return mine.some((n) => n.troops >= 2 && neighbors(g, n.id).some((x) => nodeAt(g, x).owner !== 'player'));
    case 'move':
      return mine.some((n) => n.troops >= 2 && moveTargets(g, n.id, a.chain).size > 0);
    case 'muster':
      return g.reserve > 0;
    case 'weaken':
      return g.nodes.some((n) => n.owner === 'enemy' && borderingPlayer(g, n.id));
    case 'shield':
      return mine.length > 0;
  }
}

export type Highlight = '' | 't-atk' | 't-src' | 't-fort' | 't-card';

/** How a node should be highlighted for the current action. */
export function highlightFor(g: GameState, n: MapNode): Highlight {
  const a = g.action;
  if (!a || g.pendingMove) return '';
  if (a.t === 'attack') {
    if (a.from != null && n.owner !== 'player' && isAdjacent(g, a.from, n.id) && canAttackFrom(nodeAt(g, a.from)))
      return 't-atk';
    if (a.from == null && canAttackFrom(n) && neighbors(g, n.id).some((x) => nodeAt(g, x).owner !== 'player'))
      return 't-src';
    if (a.from == null && n.owner !== 'player' && neighbors(g, n.id).some((x) => canAttackFrom(nodeAt(g, x))))
      return 't-atk';
  }
  if (a.t === 'move') {
    if (a.from != null && moveTargets(g, a.from, a.chain).has(n.id)) return 't-fort';
    if (a.from == null && n.owner === 'player' && n.troops >= 2 && moveTargets(g, n.id, a.chain).size) return 't-src';
  }
  if ((a.t === 'muster' || a.t === 'shield') && n.owner === 'player') return 't-card';
  if (a.t === 'weaken' && n.owner === 'enemy' && borderingPlayer(g, n.id)) return 't-card';
  return '';
}
