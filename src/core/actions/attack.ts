import { battleRoll } from '../combat';
import { nodeLabel } from '../labels';
import { flash, log, toast } from '../log';
import { nodeAt } from '../queries';
import type { AttackAction, GameState } from '../types';
import { continueOrNext, useAction } from './queue';
import { attackSourceFor, canAttackFrom } from './targeting';

const currentAttack = (g: GameState): AttackAction | null => (g.action?.t === 'attack' ? g.action : null);

/** Click on a node during an attack: pick a source, a target, or roll against the engaged target. */
export function attackClick(g: GameState, id: number): void {
  const a = currentAttack(g)!;
  const n = nodeAt(g, id);
  if (n.owner === 'player') {
    if (!canAttackFrom(n)) {
      toast(g, 'Need 2+ Inquiries to attack from a node.');
      return;
    }
    a.from = id;
    a.to = null;
    g.selected = id;
    return;
  }
  if (a.to === id) {
    rollOnce(g);
    return;
  }
  attackTarget(g, id);
}

function attackTarget(g: GameState, targetId: number): void {
  const a = currentAttack(g)!;
  const to = nodeAt(g, targetId);
  if (to.owner === 'player') return;
  const from = attackSourceFor(g, a, targetId);
  if (from == null) {
    toast(g, 'You need a neighbouring node with 2+ Inquiries.');
    return;
  }
  a.from = from;
  g.selected = from;
  if (to.owner === 'none') {
    const max = nodeAt(g, from).troops - 1;
    g.pendingMove = { type: 'conquer', from, to: targetId, min: 1, max, value: max };
    useAction(g);
    return;
  }
  a.to = targetId;
}

export function rollOnce(g: GameState): void {
  const a = currentAttack(g);
  if (!a || a.to == null || a.from == null || a.rolls <= 0 || g.pendingMove) return;
  const from = nodeAt(g, a.from),
    to = nodeAt(g, a.to);
  if (from.troops < 2) {
    a.to = null;
    return;
  }
  const r = battleRoll(g, from, to, true, a);
  g.firstRollDone = true;
  useAction(g);
  a.rolls--;
  g.lastBattle = { r, from: a.from, to: a.to, id: (g.lastBattle?.id || 0) + 1 };
  if (r.dLoss) flash(g, to.id, 'hit');
  if (r.aLoss) flash(g, from.id, 'hit');
  if (to.troops <= 0) {
    log(g, `You overcame ${nodeLabel(g, to)}!`, 'good');
    const max = from.troops - 1;
    g.pendingMove = { type: 'conquer', from: a.from, to: a.to, min: Math.min(r.aN, max), max, value: max };
    return;
  }
  if (from.troops < 2) {
    a.to = null;
    a.from = null;
  }
  continueOrNext(g, a.rolls <= 0);
}

export function rollAll(g: GameState): void {
  const a = currentAttack(g);
  let guard = 0;
  while (g.action === a && a && a.to != null && a.rolls > 0 && !g.pendingMove && guard++ < 50) rollOnce(g);
}
