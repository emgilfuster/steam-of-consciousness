// Map contents: garrisons, enemy kinds, special nodes, wards.
import { BALANCE, COMMON_KINDS, WARD_OF, type EnemyKind } from '../../content';
import * as R from '../rng';
import type { MapNode } from '../types';
import type { Layout } from './layout';

export function populateMap(rng: R.RngStream, L: Layout): void {
  const { nodes, start, middles, center, discs } = L;
  const G = BALANCE.garrison;
  const N = (id: number) => nodes[id]!;
  const makeSpecial = (n: MapNode, type: 'shop' | 'treasure') => {
    n.type = type;
    n.owner = 'none';
    n.troops = 0;
    n.kind = null;
    n.wards = [];
  };

  R.shuffle(rng, G.middleDifficulties.slice()).forEach((d, i) => (middles[i]!.diff = d));
  const shopFlags = R.shuffle(rng, [true, true, false, false]);

  // --- start: the Fog ---
  {
    const origin = start.origin!;
    const rest = R.shuffle(
      rng,
      start.nodes.filter((id) => id !== origin && id !== start.keystone),
    );
    rest.forEach((id) => (N(id).troops = R.int(rng, G.start.normal[0], G.start.normal[1])));
    makeSpecial(N(rest[0]!), 'treasure');
    const k = N(start.keystone);
    k.type = 'keystone';
    k.kind = 'paradigm';
    k.troops = G.start.keystone;
    const o = N(origin);
    o.type = 'origin';
    o.owner = 'player';
    o.troops = G.origin;
    o.kind = null;
    o.claimed = true;
  }

  // --- disciplines ---
  const primaries: EnemyKind[] = R.shuffle(rng, ['misconception', 'dogma', 'confusion', R.pick(rng, COMMON_KINDS)]);
  middles.forEach((cl, ci) => {
    const primary = primaries[ci]!;
    cl.primary = primary;
    const rest = R.shuffle(
      rng,
      cl.nodes.filter((id) => id !== cl.keystone),
    );
    rest.forEach((id) => {
      const n = N(id);
      n.kind = R.chance(rng, G.primaryKindChance) ? primary : 'misconception';
      n.troops = R.int(rng, G.middle.normal[0], G.middle.normal[1]) + cl.diff;
    });
    makeSpecial(N(rest[0]!), shopFlags[ci] ? 'shop' : 'treasure');
    const elite = N(rest[1]!);
    elite.type = 'elite';
    elite.elite = true;
    elite.troops = G.middle.elite + cl.diff;
    const k = N(cl.keystone);
    k.type = 'keystone';
    k.kind = 'paradigm';
    k.troops = G.middle.keystone + G.middle.keystonePerDiff * cl.diff;
  });

  // --- the Grand Synthesis ---
  {
    const rest = R.shuffle(
      rng,
      center.nodes.filter((id) => id !== center.keystone),
    );
    rest.forEach((id) => {
      const n = N(id);
      n.kind = R.pick(rng, COMMON_KINDS);
      n.troops = R.int(rng, G.center.normal[0], G.center.normal[1]);
      n.wards = [WARD_OF[R.pick(rng, discs)]];
    });
    makeSpecial(N(rest[0]!), 'shop');
    makeSpecial(N(rest[1]!), 'treasure');
    for (const id of [rest[2]!, rest[3]!]) {
      const e = N(id);
      e.type = 'elite';
      e.elite = true;
      e.troops = G.center.elite;
    }
    const k = N(center.keystone);
    k.type = 'keystone';
    k.kind = 'paradigm';
    k.troops = G.center.keystone;
    k.wards = R.shuffle(rng, discs.slice())
      .slice(0, G.center.keystoneWards)
      .map((d) => WARD_OF[d]);
  }
}
