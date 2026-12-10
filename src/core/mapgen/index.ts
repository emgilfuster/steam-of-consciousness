// Procedural knowledge-graph generation.
import type { RngStream } from '../rng';
import type { Adjacency, GameMap } from '../types';
import { layoutMap } from './layout';
import { populateMap } from './populate';

export { LAYOUT } from './layout';

export function generateMap(rng: RngStream): GameMap {
  const layout = layoutMap(rng);
  populateMap(rng, layout);
  const { nodes, edges, clusters, discs } = layout;
  const adj: Adjacency[][] = nodes.map(() => []);
  edges.forEach((e, i) => {
    adj[e.a]!.push({ to: e.b, gate: e.gate, edge: i });
    adj[e.b]!.push({ to: e.a, gate: e.gate, edge: i });
  });
  return { nodes, edges, clusters, adj, discs };
}
