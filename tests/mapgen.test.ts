import { describe, expect, it } from 'vitest';
import { generateMap } from '../src/core/mapgen';
import { createStream } from '../src/core/rng';
import type { GameMap } from '../src/core/types';

const SEEDS = Array.from({ length: 150 }, (_, i) => `map-${i}`);
const maps = SEEDS.map((s) => [s, generateMap(createStream(s + ':map'))] as const);

/** Clusters reachable from `from` using edges whose gate is at most `maxGate`. */
function reachableClusters(m: GameMap, fromCluster: number, maxGate: number): Set<number> {
  const start = m.clusters[fromCluster]!.nodes;
  const seen = new Set(start);
  const q = [...start];
  while (q.length) {
    const c = q.shift()!;
    for (const e of m.adj[c]!) if (e.gate <= maxGate && !seen.has(e.to)) (seen.add(e.to), q.push(e.to));
  }
  return new Set([...seen].map((id) => m.nodes[id]!.cluster));
}

describe('map generation', () => {
  it('is deterministic', () => {
    expect(generateMap(createStream('same'))).toEqual(generateMap(createStream('same')));
  });

  it.each(maps)('%s has the expected structure', (_seed, m) => {
    const roles = m.clusters.map((c) => c.role);
    expect(roles.filter((r) => r === 'start')).toHaveLength(1);
    expect(roles.filter((r) => r === 'middle')).toHaveLength(4);
    expect(roles.filter((r) => r === 'center')).toHaveLength(1);
    expect(m.nodes).toHaveLength(5 + 4 * 8 + 12);
    expect(new Set(m.clusters.filter((c) => c.disc).map((c) => c.disc)).size).toBe(4);

    const start = m.clusters.find((c) => c.role === 'start')!;
    const middles = m.clusters.filter((c) => c.role === 'middle');

    // the player starts on exactly one node, which borders an ordinary start node
    const mine = m.nodes.filter((n) => n.owner === 'player');
    expect(mine).toHaveLength(1);
    expect(mine[0]!.id).toBe(start.origin);
    expect(m.adj[start.origin!]!.some((e) => e.to !== start.keystone && m.nodes[e.to]!.cluster === start.id)).toBe(
      true,
    );

    // Phase I: the start cluster is self-contained
    expect(reachableClusters(m, start.id, 0)).toEqual(new Set([start.id]));
    // Phase II: the start reaches every discipline, and every discipline borders every other directly
    for (const mid of middles) expect(reachableClusters(m, start.id, 1).has(mid.id)).toBe(true);
    for (const a of middles)
      for (const b of middles) {
        if (a === b) continue;
        const direct = a.nodes.some((id) => m.adj[id]!.some((e) => m.nodes[e.to]!.cluster === b.id));
        expect(direct, `${a.disc}↔${b.disc}`).toBe(true);
      }
    // Phase III: everything is connected
    expect(reachableClusters(m, start.id, 2).size).toBe(6);

    // keystones are never bridge or tunnel endpoints
    for (const e of m.edges) {
      if (m.nodes[e.a]!.cluster === m.nodes[e.b]!.cluster) continue;
      for (const id of [e.a, e.b]) expect(m.nodes[id]!.type).not.toBe('keystone');
    }

    // contents: every middle has one special node and one elite; two of them have a shop
    for (const mid of middles) {
      const types = mid.nodes.map((id) => m.nodes[id]!.type);
      expect(types.filter((t) => t === 'keystone')).toHaveLength(1);
      expect(types.filter((t) => t === 'elite')).toHaveLength(1);
      expect(types.filter((t) => t === 'shop' || t === 'treasure')).toHaveLength(1);
    }
    expect(middles.filter((c) => c.nodes.some((id) => m.nodes[id]!.type === 'shop'))).toHaveLength(2);
    // undefended nodes have no troops; defended nodes have some
    for (const n of m.nodes) {
      if (n.owner === 'none') expect(n.troops).toBe(0);
      else expect(n.troops).toBeGreaterThan(0);
    }
  });
});
