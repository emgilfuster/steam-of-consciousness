// Risk dice: attacker up to 3 dice (one troop stays behind), defender up to 2 (keystones 3),
// highest vs highest, ties go to the defender — plus card, relic, ward and enemy modifiers.
import { BALANCE } from '../content';
import * as R from './rng';
import { hasPrinciple, hasRelic, wardActive } from './queries';
import type { AttackAction, BattleResult, GameState, MapNode } from './types';

interface DiceMods {
  aHi: number;
  dHi: number;
  tie: boolean;
  reroll1: boolean;
  volatile: boolean;
  notes: string[];
}

export function diceSetup(
  g: GameState,
  att: MapNode,
  def: MapNode,
  playerAttacking: boolean,
  a?: AttackAction,
): { aN: number; dN: number; m: DiceMods } {
  const D = BALANCE.dice;
  let aN = Math.min(D.attackMax, att.troops - 1);
  let dN: number = def.type === 'keystone' ? D.keystoneDefend : D.defend;
  const m: DiceMods = { aHi: 0, dHi: 0, tie: false, reroll1: false, volatile: false, notes: [] };
  if (playerAttacking) {
    if (a) {
      aN += a.die || 0;
      m.aHi += a.hi || 0;
      m.dHi -= a.def || 0;
      m.tie = !!a.tie;
    }
    if (hasRelic(g, 'leyden') && !g.firstRollDone) {
      m.aHi++;
      m.notes.push('Leyden Jar +1');
    }
    if (hasPrinciple(g, 'blue')) m.reroll1 = true;
    if (wardActive(g, def, 'obscured')) {
      aN--;
      m.notes.push('Obscured −1 die');
    }
    if (wardActive(g, def, 'ironclad')) {
      m.dHi++;
      m.notes.push('Ironclad +1');
    }
    if (wardActive(g, def, 'volatile')) {
      m.volatile = true;
      m.notes.push('Volatile');
    }
    if (def.kind === 'dogma') {
      m.dHi++;
      m.notes.push('Dogma +1');
    }
    if (def.elite) {
      m.dHi++;
      m.notes.push('Entrenched +1');
    }
  } else {
    if (g.shields[def.id]) {
      m.dHi += g.shields[def.id]!;
      m.notes.push('Shield');
    }
    if (hasRelic(g, 'ballast') && def.troops >= 4) {
      m.dHi++;
      m.notes.push('Ballast');
    }
  }
  aN = Math.max(1, aN);
  dN = Math.min(dN, def.troops);
  return { aN, dN, m };
}

const rollDice = (rng: R.RngStream, n: number) => Array.from({ length: n }, () => R.int(rng, 1, 6));

/** One exchange of dice. Mutates both nodes' troops. */
export function battleRoll(
  g: GameState,
  att: MapNode,
  def: MapNode,
  playerAttacking: boolean,
  a?: AttackAction,
): BattleResult {
  const rng = g.rng.dice;
  const { aN, dN, m } = diceSetup(g, att, def, playerAttacking, a);
  let ar = rollDice(rng, aN);
  if (m.reroll1) ar = ar.map((v) => (v === 1 ? R.int(rng, 1, 6) : v));
  const dr = rollDice(rng, dN);
  ar.sort((x, y) => y - x);
  dr.sort((x, y) => y - x);
  ar[0]! += m.aHi;
  if (dr.length) dr[0] = Math.max(1, dr[0]! + m.dHi);
  const aS = ar.slice().sort((x, y) => y - x),
    dS = dr.slice().sort((x, y) => y - x);
  let aLoss = 0,
    dLoss = 0;
  const results: boolean[] = [];
  for (let i = 0; i < Math.min(aS.length, dS.length); i++) {
    const win = aS[i]! > dS[i]! || (m.tie && aS[i] === dS[i]);
    if (win) dLoss++;
    else aLoss++;
    results.push(win);
  }
  if (m.volatile && aLoss > 0) aLoss++;
  aLoss = Math.min(aLoss, att.troops - 1);
  dLoss = Math.min(dLoss, def.troops);
  att.troops -= aLoss;
  def.troops -= dLoss;
  return { aS, dS, results, aLoss, dLoss, aN, dN, notes: m.notes };
}
