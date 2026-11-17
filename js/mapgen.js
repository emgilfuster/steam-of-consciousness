// Procedural knowledge-graph generation
function segCross(p1, p2, p3, p4) {
  const d = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}
function distPointSeg(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function generateMap(rng) {
  const nodes = [];
  const edges = [];
  const clusters = [];

  function samplePoints(cx, cy, r, n, minD) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const pts = [{ x: cx + rng.int(-6, 6), y: cy + rng.int(-6, 6) }]; // first point = heart (keystone)
      let tries = 0;
      while (pts.length < n && tries < 3000) {
        tries++;
        const a = rng() * Math.PI * 2, rr = Math.sqrt(rng()) * r;
        const p = { x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr };
        if (pts.every((q) => dist(p, q) >= minD)) pts.push(p);
      }
      if (pts.length === n) return pts;
      minD *= 0.95;
    }
    throw new Error('point sampling failed');
  }

  function edgeOk(a, b) {
    const A = nodes[a], B = nodes[b];
    for (const e of edges) {
      if ((e.a === a && e.b === b) || (e.a === b && e.b === a)) return false;
      if (e.tunnel || e.a === a || e.a === b || e.b === a || e.b === b) continue;
      if (segCross(A, B, nodes[e.a], nodes[e.b])) return false;
    }
    for (const n of nodes) {
      if (n.id === a || n.id === b) continue;
      if (distPointSeg(n, A, B) < 26) return false;
    }
    return true;
  }
  const degree = (id) => edges.filter((e) => e.a === id || e.b === id).length;

  function makeCluster(def) {
    const pts = samplePoints(def.cx, def.cy, def.r, def.n, def.minD);
    const ids = pts.map((p) => {
      const node = { id: nodes.length, cluster: clusters.length, x: Math.round(p.x), y: Math.round(p.y),
        type: 'normal', owner: 'enemy', troops: 1, kind: 'misconception', elite: false, claimed: false, wards: [] };
      nodes.push(node);
      return node.id;
    });
    const cl = { id: clusters.length, role: def.role, disc: def.disc || null, cx: def.cx, cy: def.cy, r: def.r,
      nodes: ids, keystone: ids[0], mastered: false, diff: def.diff || 0 };
    clusters.push(cl);
    // Intra-cluster edges: MST (Kruskal) then extra short edges for a well-connected feel
    const pairs = [];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) pairs.push([ids[i], ids[j], dist(nodes[ids[i]], nodes[ids[j]])]);
    pairs.sort((p, q) => p[2] - q[2]);
    const parent = {}; ids.forEach((i) => (parent[i] = i));
    const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    for (const pass of [true, false]) {
      for (const [a, b] of pairs) {
        if (find(a) === find(b)) continue;
        if (pass && !edgeOk(a, b)) continue;
        edges.push({ a, b, gate: 0 }); parent[find(a)] = find(b);
      }
    }
    const maxD = def.minD * 2.1;
    for (const [a, b, d] of pairs) {
      if (d > maxD) break;
      if (degree(a) >= 4 || degree(b) >= 4) continue;
      if (rng() < 0.65 && edgeOk(a, b)) edges.push({ a, b, gate: 0 });
    }
    return cl;
  }

  const bridgeEnds = new Set();
  function bridge(clA, clB, gate, count = 1) {
    const cand = [];
    for (const a of clA.nodes) for (const b of clB.nodes) {
      if (a === clA.keystone || b === clB.keystone) continue;
      const reuse = (bridgeEnds.has(a) ? 40 : 0) + (bridgeEnds.has(b) ? 40 : 0);
      cand.push([a, b, dist(nodes[a], nodes[b]) + reuse]);
    }
    cand.sort((p, q) => p[2] - q[2]);
    const used = new Set();
    let made = 0;
    for (const [a, b] of cand) {
      if (made >= count) break;
      if (used.has(a) || used.has(b)) continue;
      if (!edgeOk(a, b)) continue;
      edges.push({ a, b, gate });
      used.add(a); used.add(b); bridgeEnds.add(a); bridgeEnds.add(b); made++;
    }
    if (made === 0) tunnel(clA, clB, gate);
  }
  // Underground connection between distant clusters: drawn as a dashed curve, ignores crossings.
  function tunnel(clA, clB, gate) {
    const pick = (cl, toward) => cl.nodes.filter((id) => id !== cl.keystone)
      .map((id) => [id, dist(nodes[id], toward) + (bridgeEnds.has(id) ? 60 : 0)])
      .sort((p, q) => p[1] - q[1])[0][0];
    const a = pick(clA, { x: clB.cx, y: clB.cy }), b = pick(clB, { x: clA.cx, y: clA.cy });
    bridgeEnds.add(a); bridgeEnds.add(b);
    const A = nodes[a], B = nodes[b];
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, len = dist(A, B);
    let px = -(B.y - A.y) / len, py = (B.x - A.x) / len;
    // bow away from the map centre
    if ((mx + px) ** 2 + (my + py) ** 2 < (mx - px) ** 2 + (my - py) ** 2) { px = -px; py = -py; }
    const k = len * 0.22;
    edges.push({ a, b, gate, tunnel: true, qx: Math.round(mx + px * k), qy: Math.round(my + py * k) });
  }

  // --- Layout: start on the left, 4 disciplines around the centre ---
  const discs = rng.shuffle(Object.keys(DISCIPLINES));
  const center = makeCluster({ role: 'center', cx: 0, cy: 0, r: 180, n: 12, minD: 60 });
  const angles = [145, 215, 325, 35];
  const middles = angles.map((deg, i) => {
    const a = ((deg + rng.int(-6, 6)) * Math.PI) / 180;
    return makeCluster({ role: 'middle', disc: discs[i], cx: Math.round(Math.cos(a) * 420), cy: Math.round(Math.sin(a) * 330),
      r: 115, n: 8, minD: 56 });
  });
  const start = makeCluster({ role: 'start', cx: -700, cy: rng.int(-20, 20), r: 85, n: 5, minD: 56 });

  // Bridges (expander-ish: the start reaches every discipline, every discipline reaches every other)
  bridge(start, middles[0], 1); bridge(start, middles[1], 1);
  for (let i = 0; i < 4; i++) bridge(middles[i], middles[(i + 1) % 4], 1);
  for (const m of middles) bridge(m, center, 2, rng.chance(0.5) ? 2 : 1);
  tunnel(start, middles[2], 1); tunnel(start, middles[3], 1);
  tunnel(middles[0], middles[2], 1); tunnel(middles[1], middles[3], 1);

  // --- Contents ---
  rng.shuffle([0, 1, 1, 2]).forEach((d, i) => (middles[i].diff = d));
  const shopFlags = rng.shuffle([true, true, false, false]);

  {
    const ids = start.nodes;
    const origin = ids.slice(1).reduce((best, id) => (nodes[id].x < nodes[best].x ? id : best), ids[1]);
    start.origin = origin;
    // the origin must border at least one ordinary node, not just the keystone
    const nbs = edges.filter((e) => e.a === origin || e.b === origin).map((e) => (e.a === origin ? e.b : e.a));
    if (!nbs.some((id) => id !== start.keystone && nodes[id].cluster === start.id)) {
      const near = ids.filter((id) => id !== origin && id !== start.keystone).sort((p, q) => dist(nodes[p], nodes[origin]) - dist(nodes[q], nodes[origin]))[0];
      edges.push({ a: origin, b: near, gate: 0 });
    }
    const rest = rng.shuffle(ids.filter((id) => id !== origin && id !== start.keystone));
    rest.forEach((id) => { nodes[id].troops = rng.int(1, 2); });
    const t = nodes[rest[0]]; t.type = 'treasure'; t.owner = 'none'; t.troops = 0; t.kind = null;
    const k = nodes[start.keystone]; k.type = 'keystone'; k.kind = 'paradigm'; k.troops = 4;
    const o = nodes[origin]; o.type = 'origin'; o.owner = 'player'; o.troops = 4; o.kind = null; o.claimed = true;
  }
  const kinds = ['misconception', 'dogma', 'confusion'];
  const primaries = rng.shuffle(['misconception', 'dogma', 'confusion', rng.pick(kinds)]);
  middles.forEach((cl, ci) => {
    cl.primary = primaries[ci];
    const rest = rng.shuffle(cl.nodes.filter((id) => id !== cl.keystone));
    rest.forEach((id) => {
      const n = nodes[id];
      n.kind = rng.chance(0.7) ? cl.primary : 'misconception';
      n.troops = rng.int(1, 3) + cl.diff;
    });
    const special = nodes[rest[0]];
    special.type = shopFlags[ci] ? 'shop' : 'treasure'; special.owner = 'none'; special.troops = 0; special.kind = null;
    const elite = nodes[rest[1]]; elite.type = 'elite'; elite.elite = true; elite.troops = 5 + cl.diff;
    const k = nodes[cl.keystone]; k.type = 'keystone'; k.kind = 'paradigm'; k.troops = 7 + 2 * cl.diff;
  });
  {
    const rest = rng.shuffle(center.nodes.filter((id) => id !== center.keystone));
    rest.forEach((id) => {
      const n = nodes[id];
      n.kind = rng.pick(kinds); n.troops = rng.int(3, 5);
      n.wards = [WARD_OF[rng.pick(discs)]];
    });
    const shop = nodes[rest[0]]; shop.type = 'shop'; shop.owner = 'none'; shop.troops = 0; shop.kind = null; shop.wards = [];
    const tr = nodes[rest[1]]; tr.type = 'treasure'; tr.owner = 'none'; tr.troops = 0; tr.kind = null; tr.wards = [];
    for (const id of [rest[2], rest[3]]) { const e = nodes[id]; e.type = 'elite'; e.elite = true; e.troops = 7; }
    const k = nodes[center.keystone]; k.type = 'keystone'; k.kind = 'paradigm'; k.troops = 14;
    k.wards = rng.shuffle(discs.slice()).slice(0, 3).map((d) => WARD_OF[d]);
  }

  const adj = nodes.map(() => []);
  edges.forEach((e, i) => { adj[e.a].push({ to: e.b, gate: e.gate, edge: i }); adj[e.b].push({ to: e.a, gate: e.gate, edge: i }); });
  return { nodes, edges, clusters, adj, discs };
}
