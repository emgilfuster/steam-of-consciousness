// The enemy turn: clusters reinforce, Dogmas feed their neighbours, then aggressive nodes attack.
// ROADMAP §1 (scheming enemies) will grow this into planners per enemy kind; keep it self-contained.
import { BALANCE, ENEMY_KINDS } from '../../content';
import { battleRoll } from '../combat';
import { nodeLabel } from '../labels';
import { flash, log, toast } from '../log';
import { borderingPlayer, clusterActive, clusterOf, clusterTouched, neighbors, nodeAt, wardActive } from '../queries';
import * as R from '../rng';
import type { GameState, MapNode } from '../types';

export function enemyTurn(g: GameState): void {
  reinforce(g);
  attack(g);
}

function growthCap(g: GameState): number {
  const E = BALANCE.entropy;
  return E.capBase + Math.floor(g.entropy / E.capEvery);
}

function reinforce(g: GameState): void {
  const rng = g.rng.ai;
  const E = BALANCE.enemy;
  const extra = Math.floor(g.entropy / BALANCE.entropy.escalateEvery);
  const cap = growthCap(g);
  for (const cl of g.clusters) {
    if (!clusterActive(g, cl)) continue;
    const enemyNodes = cl.nodes.map((id) => nodeAt(g, id)).filter((n) => n.owner === 'enemy');
    const growers = enemyNodes.filter((n) => n.type !== 'keystone'); // keystones only get their own fixed growth
    let r = cl.role === 'start' ? E.reinforce.start : E.reinforce[cl.role] + extra;
    if (cl.role === 'middle' && !clusterTouched(g, cl)) r += E.untouchedBonus;
    for (let i = 0; i < r && growers.length; i++) {
      const n = R.weighted(rng, growers, (x) => (borderingPlayer(g, x.id) ? E.borderWeight : 1));
      if (n.kind === 'dogma' && R.chance(rng, E.dogmaSkipGrowChance)) continue;
      if (n.troops < cap) n.troops++;
    }
    const ks = nodeAt(g, cl.keystone);
    if (ks.owner === 'enemy' && cl.role === 'center' && g.turn % 2 === 0) ks.troops++;
    for (const n of enemyNodes) {
      if (wardActive(g, n, 'sustaining')) n.troops += E.sustainingRegen;
      if (n.kind === 'dogma' && R.chance(rng, E.dogmaFeedChance)) {
        const nb = neighbors(g, n.id)
          .map((id) => nodeAt(g, id))
          .filter((x) => x.owner === 'enemy' && x.type !== 'keystone' && x.troops < cap && borderingPlayer(g, x.id));
        if (nb.length) nb.reduce((m, x) => (x.troops < m.troops ? x : m)).troops++;
      }
    }
  }
}

function isAggressive(g: GameState, n: MapNode, centerHot: boolean): boolean {
  if (n.kind === 'misconception' || n.kind === 'confusion') return true;
  return centerHot && clusterOf(g, n).role === 'center' && n.kind !== 'dogma';
}

function attack(g: GameState): void {
  const rng = g.rng.ai;
  const E = BALANCE.enemy;
  const lost: string[] = [];
  const centerHot = g.phase >= 3;
  const maxAttacks =
    E.attacksBase + Math.floor(g.entropy / BALANCE.entropy.escalateEvery) + (centerHot ? E.phase3ExtraAttacks : 0);
  let attacks = 0;
  const attackers = R.shuffle(
    rng,
    g.nodes.filter(
      (n) =>
        n.owner === 'enemy' &&
        n.type !== 'keystone' &&
        clusterActive(g, clusterOf(g, n)) &&
        isAggressive(g, n, centerHot),
    ),
  );
  for (const a of attackers) {
    if (attacks >= maxAttacks) break;
    if (a.owner !== 'enemy') continue;
    const targets = neighbors(g, a.id)
      .map((id) => nodeAt(g, id))
      .filter((t) => t.owner === 'player');
    if (!targets.length) continue;
    const t = targets.reduce((m, x) => (x.troops < m.troops ? x : m));
    const margin =
      a.kind === 'confusion'
        ? E.margin.confusion
        : clusterOf(g, a).role === 'center'
          ? E.margin.center
          : E.margin.misconception;
    if (a.troops < E.minAttackTroops || a.troops < t.troops + margin) continue;
    attacks++;
    let guard = 0;
    const sA = a.troops,
      sT = t.troops;
    while (a.troops >= E.minAttackTroops && t.troops > 0 && guard++ < 50) battleRoll(g, a, t, false);
    flash(g, t.id, 'hit');
    const kindName = ENEMY_KINDS[a.kind!].name;
    if (t.troops <= 0) {
      const move = Math.max(1, Math.ceil((a.troops - 1) * E.captureShare));
      a.troops -= move;
      t.troops = move;
      t.owner = 'enemy';
      t.kind = a.kind === 'paradigm' ? 'misconception' : a.kind;
      t.elite = false;
      flash(g, t.id, 'lost');
      g.stats.lost++;
      lost.push(nodeLabel(g, t));
      log(g, `${kindName} overran your ${nodeLabel(g, t)}!`, 'bad');
    } else {
      log(
        g,
        `${kindName} assailed your ${nodeLabel(g, t)}: you lost ${sT - t.troops}, it lost ${sA - a.troops}.`,
        'warn',
      );
    }
  }
  if (!attacks) log(g, 'The Doubts gather strength, but do not strike.', 'sys');
  if (lost.length) toast(g, `Lost: ${lost.join(', ')}`);
}
