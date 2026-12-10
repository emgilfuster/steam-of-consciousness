// Single-click actions: Muster, weaken, shield.
import { nodeLabel } from '../labels';
import { flash, log, plural, toast } from '../log';
import { borderingPlayer, nodeAt } from '../queries';
import type { GameState } from '../types';
import { nextAction, useAction } from './queue';

export function musterClick(g: GameState, id: number): void {
  const a = g.action;
  if (a?.t !== 'muster') return;
  const n = nodeAt(g, id);
  if (n.owner !== 'player') {
    toast(g, 'Muster onto one of your nodes.');
    return;
  }
  const k = Math.min(a.n, g.reserve);
  n.troops += k;
  g.reserve -= k;
  a.nodes--;
  useAction(g);
  flash(g, id, 'won');
  log(g, `Mustered ${k} ${plural(k, 'Inquiry', 'Inquiries')} at ${nodeLabel(g, n)}.`);
  if (a.nodes <= 0 || g.reserve <= 0) {
    g.action = null;
    nextAction(g);
  }
}

export function weakenClick(g: GameState, id: number): void {
  const a = g.action;
  if (a?.t !== 'weaken') return;
  const n = nodeAt(g, id);
  if (n.owner !== 'enemy' || !borderingPlayer(g, id)) {
    toast(g, 'Pick an enemy node that borders yours.');
    return;
  }
  const before = n.troops;
  n.troops = Math.max(1, n.troops - a.n);
  flash(g, id, 'hit');
  useAction(g);
  const lost = before - n.troops;
  log(g, `${nodeLabel(g, n)} loses ${lost} ${plural(lost, 'Doubt', 'Doubts')}.`, 'good');
  g.action = null;
  nextAction(g);
}

export function shieldClick(g: GameState, id: number): void {
  const a = g.action;
  if (a?.t !== 'shield') return;
  const n = nodeAt(g, id);
  if (n.owner !== 'player') {
    toast(g, 'Shield one of your nodes.');
    return;
  }
  g.shields[id] = (g.shields[id] || 0) + 1;
  useAction(g);
  a.n--;
  if (a.n <= 0) {
    g.action = null;
    nextAction(g);
  }
}
