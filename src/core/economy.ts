import { BALANCE } from '../content';
import { clusterShort } from './labels';
import { clusterHeld, hasPrinciple, hasRelic, playerNodes } from './queries';
import type { Cluster, GameState } from './types';

export function synthesisBonus(g: GameState, cl: Cluster): number {
  return BALANCE.income.synthesis[cl.role] + (hasRelic(g, 'orrery') ? 1 : 0);
}

/** Itemized income for the coming turn: [label, amount]. */
export function incomeParts(g: GameState): [string, number][] {
  const I = BALANCE.income;
  const parts: [string, number][] = [];
  parts.push([`Territory (nodes ÷ ${I.perNodes})`, Math.max(I.min, Math.floor(playerNodes(g).length / I.perNodes))]);
  for (const cl of g.clusters)
    if (clusterHeld(g, cl)) parts.push([`Synthesis: ${clusterShort(cl)}`, synthesisBonus(g, cl)]);
  if (hasRelic(g, 'astrolabe')) parts.push(['Brass Astrolabe', 1]);
  if (hasPrinciple(g, 'red')) parts.push(['Laws of Heat', 2]);
  if (g.incomeBonus) parts.push(["Philosopher's Stone", g.incomeBonus]);
  return parts;
}

export const income = (g: GameState) => incomeParts(g).reduce((s, p) => s + p[1], 0);

export const handSize = (g: GameState) => BALANCE.hand.size + (hasRelic(g, 'diff_engine') ? 1 : 0);
