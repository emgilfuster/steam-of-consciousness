import { onConquer } from '../conquest';
import { nodeLabel } from '../labels';
import { flash, log, plural, toast } from '../log';
import { nodeAt } from '../queries';
import type { GameState } from '../types';
import { continueOrNext, useAction } from './queue';
import { moveTargets } from './targeting';

/** Click on a node during a move: pick the source, then the destination. */
export function moveClick(g: GameState, id: number): void {
  const a = g.action;
  if (a?.t !== 'move') return;
  const n = nodeAt(g, id);
  if (a.from != null && moveTargets(g, a.from, a.chain).has(id) && nodeAt(g, a.from).troops >= 2) {
    const max = nodeAt(g, a.from).troops - 1;
    g.pendingMove = { type: n.owner === 'none' ? 'conquer' : 'move', from: a.from, to: id, min: 1, max, value: max };
    return;
  }
  if (n.owner === 'player') {
    if (n.troops < 2) {
      toast(g, 'Need 2+ Inquiries to move from a node.');
      return;
    }
    if (!moveTargets(g, id, a.chain).size) {
      toast(g, a.chain ? 'No connected node to move to.' : 'No neighbouring node of yours to move to.');
      return;
    }
    a.from = id;
    g.selected = id;
    return;
  }
  toast(
    g,
    a.chain
      ? 'Pick a node of yours, then any node connected to it.'
      : 'Pick a node of yours, then a neighbouring node of yours.',
  );
}

export function setMoveAmount(g: GameState, value: number): void {
  const pm = g.pendingMove;
  if (pm) pm.value = Math.max(pm.min, Math.min(pm.max, Math.round(value)));
}

/** Only plain moves can be called off; an advance after a conquest must happen. */
export function cancelMove(g: GameState): void {
  if (g.pendingMove?.type === 'move') g.pendingMove = null;
}

/** Resolve the pending move or advance with `value` troops (defaults to the chosen amount). */
export function confirmMove(g: GameState, value?: number): void {
  const pm = g.pendingMove;
  if (!pm) return;
  const v = Math.max(pm.min, Math.min(pm.max, value ?? pm.value));
  const from = nodeAt(g, pm.from),
    to = nodeAt(g, pm.to);
  g.pendingMove = null;
  const a = g.action;
  from.troops -= v;
  if (pm.type === 'move') {
    to.troops += v;
    useAction(g);
    log(g, `Moved ${v} ${plural(v, 'Inquiry', 'Inquiries')} to ${nodeLabel(g, to)}.`);
  } else {
    to.troops = v;
    to.owner = 'player';
    to.kind = null;
    flash(g, to.id, 'won');
    onConquer(g, to);
  }
  g.selected = pm.to;
  if (!a) return;
  if (a.t === 'move') {
    a.n--;
    a.from = to.troops >= 2 ? pm.to : null;
    continueOrNext(g, a.n <= 0);
  } else if (a.t === 'attack') {
    a.to = null;
    a.from = to.troops >= 2 ? pm.to : from.troops >= 2 ? pm.from : null;
    continueOrNext(g, a.rolls <= 0);
  }
}
