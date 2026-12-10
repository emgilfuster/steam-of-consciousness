// What happens when the player takes a node: rewards, mastery, phase changes, victory.
import { BALANCE, DISCIPLINES, ENDINGS, PHASE_TEXT, PRINCIPLES } from '../content';
import { nodeLabel } from './labels';
import { log } from './log';
import { makeShopStock, pickCards, pickRelic } from './loot';
import { clusterHeld, clusterOf, hasRelic, masteredCount } from './queries';
import { gameOver } from './turn';
import type { GameState, MapNode } from './types';

export function onConquer(g: GameState, node: MapNode): void {
  g.stats.conquered++;
  const cl = clusterOf(g, node);
  if (hasRelic(g, 'inkwell')) g.brass += 2;
  if (hasRelic(g, 'lamp') && !g.firstConquestDone) {
    node.troops += 2;
    log(g, 'Phlogiston Lamp: +2 Inquiries.', 'good');
  }
  g.firstConquestDone = true;
  if (node.type === 'keystone' && cl.role === 'center') {
    gameOver(g, true, ENDINGS.win);
    return;
  }
  if (!node.claimed) {
    node.claimed = true;
    const disc = cl.disc;
    const B = BALANCE.brass;
    switch (node.type) {
      case 'normal':
        g.brass += B.normal;
        g.prompts.push({
          type: 'reward',
          title: 'Knowledge gained',
          text: `+${B.normal} Brass. Choose a card:`,
          relic: null,
          cards: pickCards(g, disc, 0),
        });
        break;
      case 'elite':
        g.brass += B.elite;
        g.prompts.push({
          type: 'reward',
          title: 'A hard problem, solved',
          text: `+${B.elite} Brass and a relic. Choose a card:`,
          relic: pickRelic(g),
          cards: pickCards(g, disc, 1),
        });
        break;
      case 'treasure':
        g.brass += B.treasure;
        g.prompts.push({
          type: 'reward',
          title: 'A cabinet of curiosities',
          text: `+${B.treasure} Brass and a relic.`,
          relic: pickRelic(g),
          cards: [],
        });
        break;
      case 'shop':
        node.stock = makeShopStock(g, disc);
        g.prompts.push({ type: 'shop', node: node.id });
        break;
      case 'keystone':
        g.brass += B.keystone;
        g.prompts.push({
          type: 'reward',
          title: `${nodeLabel(g, node)} falls!`,
          text: `+${B.keystone} Brass and a relic. Choose a card:`,
          relic: pickRelic(g),
          cards: pickCards(g, disc, 2),
        });
        break;
      case 'origin':
        break;
    }
  }
  checkMastery(g);
}

/** Newly fully-held clusters: Principles and phase changes. */
export function checkMastery(g: GameState): void {
  for (const cl of g.clusters) {
    if (cl.mastered || !clusterHeld(g, cl)) continue;
    cl.mastered = true;
    if (cl.role === 'start' && g.phase === 1) {
      g.phase = 2;
      log(g, 'The Fog lifts. The gates to the disciplines open!', 'phase');
      g.prompts.push({ type: 'phase', ...PHASE_TEXT[2] });
    }
    if (cl.role === 'middle') {
      const disc = cl.disc!;
      g.principles.push(disc);
      const P = PRINCIPLES[disc],
        D = DISCIPLINES[disc];
      log(g, `Mastered ${D.name}! Principle gained: ${P.name}.`, 'phase');
      g.prompts.push({ type: 'phase', title: `${D.name} mastered`, text: `${P.name}: ${P.text}`, color: D.color });
      if (g.phase === 2 && masteredCount(g) >= 2) {
        g.phase = 3;
        log(g, 'The gates of the Grand Synthesis grind open!', 'phase');
        g.prompts.push({ type: 'phase', ...PHASE_TEXT[3] });
      }
    }
  }
}
