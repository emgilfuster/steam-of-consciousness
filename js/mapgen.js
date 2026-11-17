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
      if (e.a === a || e.a === b || e.b === a || e.b === b) {
        if ((e.a === a && e.b === b) || (e.a === b && e.b === a)) return false;
        continue;
      }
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
        type: 'normal', owner: 'enemy', troops: 1, kind: 'misconception', elite: false, name: '', claimed: false, wards: [] };
      nodes.push(node);
      return node.id;
    });
    const cl = { id: clusters.length, role: def.role, disc: def.disc || null, cx: def.cx, cy: def.cy, r: def.r,
      nodes: ids, keystone: ids[0], mastered: false, diff: def.diff || 0 };
    clusters.push(cl);
    // Intra-cluster edges: MST (Kruskal) then extra short edges for an expander-ish feel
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

  function bridge(clA, clB, gate, count = 1) {
    const cand = [];
    for (const a of clA.nodes) for (const b of clB.nodes) {
      if (a === clA.keystone || b === clB.keystone) continue;
      cand.push([a, b, dist(nodes[a], nodes[b])]);
    }
    cand.sort((p, q) => p[2] - q[2]);
    const used = new Set();
    let made = 0;
    for (const [a, b] of cand) {
      if (made >= count) break;
      if (used.has(a) || used.has(b)) continue;
      if (!edgeOk(a, b)) continue;
      edges.push({ a, b, gate });
      used.add(a); used.add(b); made++;
    }
    if (made === 0 && cand.length) { const [a, b] = cand[0]; edges.push({ a, b, gate }); }
  }

  // --- Layout ---
  const discs = rng.shuffle(Object.keys(DISCIPLINES)).slice(0, 5);
  const center = makeCluster({ role: 'center', cx: 0, cy: 0, r: 180, n: 12, minD: 60 });
  const angles = [144, 216, 288, 0, 72];
  const middles = angles.map((deg, i) => {
    const a = ((deg + rng.int(-7, 7)) * Math.PI) / 180, R = 370 + rng.int(-15, 15);
    return makeCluster({ role: 'middle', disc: discs[i], cx: Math.round(Math.cos(a) * R), cy: Math.round(Math.sin(a) * R),
      r: 105, n: 7, minD: 56, diff: 0 });
  });
  const start = makeCluster({ role: 'start', cx: -640, cy: rng.int(-20, 20), r: 85, n: 5, minD: 56 });

  // Bridges
  for (let i = 0; i < 5; i++) bridge(middles[i], middles[(i + 1) % 5], 1);
  bridge(start, middles[0], 1);
  bridge(start, middles[1], 1);
  for (const m of middles) bridge(m, center, 2, rng.chance(0.5) ? 2 : 1);

  // --- Contents ---
  // middle difficulty: 2 easy, 2 medium, 1 hard
  rng.shuffle([0, 0, 1, 1, 2]).forEach((d, i) => (middles[i].diff = d));
  const shopFlags = rng.shuffle([true, true, true, false, false]);

  // start cluster
  {
    const ids = start.nodes;
    const origin = ids.slice(1).reduce((best, id) => (nodes[id].x < nodes[best].x ? id : best), ids[1]);
    start.origin = origin;
    const rest = rng.shuffle(ids.filter((id) => id !== origin && id !== start.keystone));
    const names = rng.shuffle(START_CLUSTER.names.slice());
    rest.forEach((id, i) => { nodes[id].name = names[i]; nodes[id].troops = rng.int(1, 2); });
    const t = nodes[rest[0]]; t.type = 'treasure'; t.owner = 'none'; t.troops = 0; t.kind = null;
    const k = nodes[start.keystone]; k.type = 'keystone'; k.kind = 'paradigm'; k.troops = 5; k.name = START_CLUSTER.keystone;
    const o = nodes[origin]; o.type = 'origin'; o.owner = 'player'; o.troops = 4; o.kind = null; o.name = START_CLUSTER.origin; o.claimed = true;
  }
  // middle clusters
  const kinds = ['misconception', 'dogma', 'confusion'];
  middles.forEach((cl, ci) => {
    const D = DISCIPLINES[cl.disc];
    const primary = kinds[ci % 3 === 0 ? rng.int(0, 2) : ci % 3];
    cl.primary = primary;
    const names = rng.shuffle(D.names.slice());
    const rest = rng.shuffle(cl.nodes.filter((id) => id !== cl.keystone));
    rest.forEach((id, i) => {
      const n = nodes[id]; n.name = names[i];
      n.kind = rng.chance(0.7) ? primary : 'misconception';
      n.troops = rng.int(2, 4) + cl.diff;
    });
    const special = nodes[rest[0]];
    special.type = shopFlags[ci] ? 'shop' : 'treasure'; special.owner = 'none'; special.troops = 0; special.kind = null;
    const elite = nodes[rest[1]]; elite.type = 'elite'; elite.elite = true; elite.troops = 6 + cl.diff;
    const k = nodes[cl.keystone]; k.type = 'keystone'; k.kind = 'paradigm'; k.troops = 9 + 2 * cl.diff; k.name = D.keystone;
  });
  // center
  {
    const names = rng.shuffle(CENTER_CLUSTER.names.slice());
    const rest = rng.shuffle(center.nodes.filter((id) => id !== center.keystone));
    rest.forEach((id, i) => {
      const n = nodes[id]; n.name = names[i];
      n.kind = rng.pick(kinds); n.troops = rng.int(4, 6);
      n.wards = [WARD_OF[rng.pick(discs)]];
    });
    const shop = nodes[rest[0]]; shop.type = 'shop'; shop.owner = 'none'; shop.troops = 0; shop.kind = null; shop.wards = [];
    const tr = nodes[rest[1]]; tr.type = 'treasure'; tr.owner = 'none'; tr.troops = 0; tr.kind = null; tr.wards = [];
    for (const id of [rest[2], rest[3]]) { const e = nodes[id]; e.type = 'elite'; e.elite = true; e.troops = 9; }
    const k = nodes[center.keystone]; k.type = 'keystone'; k.kind = 'paradigm'; k.troops = 18; k.name = CENTER_CLUSTER.keystone;
    k.wards = rng.shuffle(discs.slice()).slice(0, 3).map((d) => WARD_OF[d]);
  }
  nodes.forEach((n) => (n.initial = n.troops));

  const adj = nodes.map(() => []);
  edges.forEach((e, i) => { adj[e.a].push({ to: e.b, gate: e.gate, edge: i }); adj[e.b].push({ to: e.a, gate: e.gate, edge: i }); });
  return { nodes, edges, clusters, adj, discs };
}
