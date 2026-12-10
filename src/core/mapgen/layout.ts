// Map geometry: clusters, nodes and connections. No troops or contents (see populate.ts).
import { DISC_IDS, type Disc } from '../../content';
import * as R from '../rng';
import type { Cluster, ClusterRole, MapEdge, MapNode } from '../types';
import { dist, distPointSeg, segCross, type Point } from './geometry';

interface ClusterSpec {
  role: ClusterRole;
  disc?: Disc;
  cx: number;
  cy: number;
  r: number;
  n: number;
  minD: number;
}

export const LAYOUT = {
  center: { r: 180, n: 12, minD: 60 },
  /** Angles (degrees) of the four discipline clusters around the centre. */
  middleAngles: [145, 215, 325, 35],
  middleJitter: 6,
  middleOrbit: { x: 420, y: 330 },
  middle: { r: 115, n: 8, minD: 56 },
  start: { cx: -700, cyJitter: 20, r: 85, n: 5, minD: 56 },
  /** Edges may not pass closer than this to an unrelated node. */
  nodeClearance: 26,
  maxIntraDegree: 4,
  extraEdgeChance: 0.65,
} as const;

export interface Layout {
  nodes: MapNode[];
  edges: MapEdge[];
  clusters: Cluster[];
  discs: Disc[];
  start: Cluster;
  middles: Cluster[];
  center: Cluster;
}

export function layoutMap(rng: R.RngStream): Layout {
  const nodes: MapNode[] = [];
  const edges: MapEdge[] = [];
  const clusters: Cluster[] = [];

  function samplePoints(cx: number, cy: number, r: number, n: number, minD: number): Point[] {
    for (let attempt = 0; attempt < 40; attempt++) {
      const pts: Point[] = [{ x: cx + R.int(rng, -6, 6), y: cy + R.int(rng, -6, 6) }]; // first point = keystone
      let tries = 0;
      while (pts.length < n && tries < 3000) {
        tries++;
        const a = R.next(rng) * Math.PI * 2,
          rr = Math.sqrt(R.next(rng)) * r;
        const p = { x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr };
        if (pts.every((q) => dist(p, q) >= minD)) pts.push(p);
      }
      if (pts.length === n) return pts;
      minD *= 0.95;
    }
    throw new Error('point sampling failed');
  }

  function edgeOk(a: number, b: number): boolean {
    const A = nodes[a]!,
      B = nodes[b]!;
    for (const e of edges) {
      if ((e.a === a && e.b === b) || (e.a === b && e.b === a)) return false;
      if (e.tunnel || e.a === a || e.a === b || e.b === a || e.b === b) continue;
      if (segCross(A, B, nodes[e.a]!, nodes[e.b]!)) return false;
    }
    for (const n of nodes) {
      if (n.id === a || n.id === b) continue;
      if (distPointSeg(n, A, B) < LAYOUT.nodeClearance) return false;
    }
    return true;
  }
  const degree = (id: number) => edges.filter((e) => e.a === id || e.b === id).length;

  function makeCluster(spec: ClusterSpec): Cluster {
    const pts = samplePoints(spec.cx, spec.cy, spec.r, spec.n, spec.minD);
    const ids = pts.map((p) => {
      const node: MapNode = {
        id: nodes.length,
        cluster: clusters.length,
        x: Math.round(p.x),
        y: Math.round(p.y),
        type: 'normal',
        owner: 'enemy',
        troops: 1,
        kind: 'misconception',
        elite: false,
        claimed: false,
        wards: [],
      };
      nodes.push(node);
      return node.id;
    });
    const cl: Cluster = {
      id: clusters.length,
      role: spec.role,
      disc: spec.disc ?? null,
      cx: spec.cx,
      cy: spec.cy,
      r: spec.r,
      nodes: ids,
      keystone: ids[0]!,
      mastered: false,
      diff: 0,
    };
    clusters.push(cl);
    // Intra-cluster edges: a spanning tree (Kruskal), then extra short edges for a well-connected feel.
    const pairs: [number, number, number][] = [];
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) pairs.push([ids[i]!, ids[j]!, dist(nodes[ids[i]!]!, nodes[ids[j]!]!)]);
    pairs.sort((p, q) => p[2] - q[2]);
    const parent: Record<number, number> = {};
    ids.forEach((i) => (parent[i] = i));
    const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x]!)));
    for (const strict of [true, false]) {
      for (const [a, b] of pairs) {
        if (find(a) === find(b)) continue;
        if (strict && !edgeOk(a, b)) continue;
        edges.push({ a, b, gate: 0 });
        parent[find(a)] = find(b);
      }
    }
    const maxD = spec.minD * 2.1;
    for (const [a, b, d] of pairs) {
      if (d > maxD) break;
      if (degree(a) >= LAYOUT.maxIntraDegree || degree(b) >= LAYOUT.maxIntraDegree) continue;
      if (R.next(rng) < LAYOUT.extraEdgeChance && edgeOk(a, b)) edges.push({ a, b, gate: 0 });
    }
    return cl;
  }

  const bridgeEnds = new Set<number>();
  /** Straight connections between neighbouring clusters, avoiding keystones and crossings. */
  function bridge(clA: Cluster, clB: Cluster, gate: number, count = 1) {
    const cand: [number, number, number][] = [];
    for (const a of clA.nodes)
      for (const b of clB.nodes) {
        if (a === clA.keystone || b === clB.keystone) continue;
        const reuse = (bridgeEnds.has(a) ? 40 : 0) + (bridgeEnds.has(b) ? 40 : 0);
        cand.push([a, b, dist(nodes[a]!, nodes[b]!) + reuse]);
      }
    cand.sort((p, q) => p[2] - q[2]);
    const used = new Set<number>();
    let made = 0;
    for (const [a, b] of cand) {
      if (made >= count) break;
      if (used.has(a) || used.has(b)) continue;
      if (!edgeOk(a, b)) continue;
      edges.push({ a, b, gate });
      used.add(a);
      used.add(b);
      bridgeEnds.add(a);
      bridgeEnds.add(b);
      made++;
    }
    if (made === 0) tunnel(clA, clB, gate);
  }
  /** Underground connection between distant clusters: drawn as a dashed curve, ignores crossings. */
  function tunnel(clA: Cluster, clB: Cluster, gate: number) {
    const pickEnd = (cl: Cluster, toward: Point) =>
      cl.nodes
        .filter((id) => id !== cl.keystone)
        .map((id): [number, number] => [id, dist(nodes[id]!, toward) + (bridgeEnds.has(id) ? 60 : 0)])
        .sort((p, q) => p[1] - q[1])[0]![0];
    const a = pickEnd(clA, { x: clB.cx, y: clB.cy }),
      b = pickEnd(clB, { x: clA.cx, y: clA.cy });
    bridgeEnds.add(a);
    bridgeEnds.add(b);
    const A = nodes[a]!,
      B = nodes[b]!;
    const mx = (A.x + B.x) / 2,
      my = (A.y + B.y) / 2,
      len = dist(A, B);
    let px = -(B.y - A.y) / len,
      py = (B.x - A.x) / len;
    // bow away from the map centre
    if ((mx + px) ** 2 + (my + py) ** 2 < (mx - px) ** 2 + (my - py) ** 2) {
      px = -px;
      py = -py;
    }
    const k = len * 0.22;
    edges.push({ a, b, gate, tunnel: true, qx: Math.round(mx + px * k), qy: Math.round(my + py * k) });
  }

  // --- clusters: start on the left, 4 disciplines around the centre ---
  const discs = R.shuffle(rng, DISC_IDS.slice());
  const center = makeCluster({ role: 'center', cx: 0, cy: 0, ...LAYOUT.center });
  const middles = LAYOUT.middleAngles.map((deg, i) => {
    const a = ((deg + R.int(rng, -LAYOUT.middleJitter, LAYOUT.middleJitter)) * Math.PI) / 180;
    return makeCluster({
      role: 'middle',
      disc: discs[i]!,
      cx: Math.round(Math.cos(a) * LAYOUT.middleOrbit.x),
      cy: Math.round(Math.sin(a) * LAYOUT.middleOrbit.y),
      ...LAYOUT.middle,
    });
  });
  const { cx, cyJitter, ...startSize } = LAYOUT.start;
  const start = makeCluster({ role: 'start', cx, cy: R.int(rng, -cyJitter, cyJitter), ...startSize });

  // --- connections (expander-ish: the start reaches every discipline, every discipline every other) ---
  const [m0, m1, m2, m3] = middles as [Cluster, Cluster, Cluster, Cluster];
  bridge(start, m0, 1);
  bridge(start, m1, 1);
  for (let i = 0; i < 4; i++) bridge(middles[i]!, middles[(i + 1) % 4]!, 1);
  for (const m of middles) bridge(m, center, 2, R.chance(rng, 0.5) ? 2 : 1);
  tunnel(start, m2, 1);
  tunnel(start, m3, 1);
  tunnel(m0, m2, 1);
  tunnel(m1, m3, 1);

  // --- origin: the westernmost ordinary start node; it must border an ordinary node, not just the keystone ---
  const origin = start.nodes
    .slice(1)
    .reduce((best, id) => (nodes[id]!.x < nodes[best]!.x ? id : best), start.nodes[1]!);
  start.origin = origin;
  const nbs = edges.filter((e) => e.a === origin || e.b === origin).map((e) => (e.a === origin ? e.b : e.a));
  if (!nbs.some((id) => id !== start.keystone && nodes[id]!.cluster === start.id)) {
    const near = start.nodes
      .filter((id) => id !== origin && id !== start.keystone)
      .sort((p, q) => dist(nodes[p]!, nodes[origin]!) - dist(nodes[q]!, nodes[origin]!))[0]!;
    edges.push({ a: origin, b: near, gate: 0 });
  }

  return { nodes, edges, clusters, discs, start, middles, center };
}
