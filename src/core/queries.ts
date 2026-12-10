// Read-only questions about the game state. Safe for the UI to call.
import { WARDS, type Disc, type WardId } from '../content';
import type { RelicId } from '../content';
import type { Cluster, GameState, MapNode } from './types';

export const hasRelic = (g: GameState, relic: RelicId) => g.relics.includes(relic);
export const hasPrinciple = (g: GameState, disc: Disc) => g.principles.includes(disc);

export const nodeAt = (g: GameState, id: number): MapNode => g.nodes[id]!;
export const clusterOf = (g: GameState, n: MapNode): Cluster => g.clusters[n.cluster]!;
export const startCluster = (g: GameState): Cluster => g.clusters.find((c) => c.role === 'start')!;
export const centerCluster = (g: GameState): Cluster => g.clusters.find((c) => c.role === 'center')!;

// ---- graph ----
export const edgeOpen = (g: GameState, gate: number) => !gate || g.phase > gate;

export function neighbors(g: GameState, id: number, openOnly = true): number[] {
  return g.adj[id]!.filter((e) => !openOnly || edgeOpen(g, e.gate)).map((e) => e.to);
}
export const isAdjacent = (g: GameState, a: number, b: number) => neighbors(g, a).includes(b);
export const playerNodes = (g: GameState) => g.nodes.filter((n) => n.owner === 'player');
export const borderingPlayer = (g: GameState, id: number) =>
  neighbors(g, id).some((x) => nodeAt(g, x).owner === 'player');

/** Player nodes reachable from `from` through other player nodes (excluding `from`). */
export function connectedOwned(g: GameState, from: number): Set<number> {
  const seen = new Set([from]);
  const q = [from];
  while (q.length) {
    const c = q.shift()!;
    for (const n of neighbors(g, c))
      if (!seen.has(n) && nodeAt(g, n).owner === 'player') {
        seen.add(n);
        q.push(n);
      }
  }
  seen.delete(from);
  return seen;
}

// ---- clusters ----
/** Does this cluster take enemy turns? (It has enemies and its phase has begun.) */
export function clusterActive(g: GameState, cl: Cluster): boolean {
  if (!cl.nodes.some((id) => nodeAt(g, id).owner === 'enemy')) return false;
  if (cl.role === 'start') return true;
  if (cl.role === 'middle') return g.phase >= 2;
  return g.phase >= 3;
}
export const clusterHeld = (g: GameState, cl: Cluster) => cl.nodes.every((id) => nodeAt(g, id).owner === 'player');
export const clusterTouched = (g: GameState, cl: Cluster) => cl.nodes.some((id) => nodeAt(g, id).owner === 'player');
export const clusterLocked = (g: GameState, cl: Cluster) =>
  (cl.role === 'middle' && g.phase < 2) || (cl.role === 'center' && g.phase < 3);
export const masteredCount = (g: GameState) => g.clusters.filter((c) => c.role === 'middle' && c.mastered).length;

/** A ward works unless the player holds the matching Principle. */
export const wardActive = (g: GameState, n: MapNode, w: WardId) =>
  n.wards.includes(w) && !hasPrinciple(g, WARDS[w].disc);

// ---- deck ----
export const allCards = (g: GameState) => [...g.deck.draw, ...g.deck.hand, ...g.deck.discard, ...g.deck.played];
