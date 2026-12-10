// Card rewards, relics, shops, card removal.
import {
  BALANCE,
  CARDS,
  DISC_IDS,
  RARITY_COST,
  RELIC_IDS,
  RELICS,
  type CardId,
  type Disc,
  type RelicId,
} from '../content';
import { cardDef, makeCard } from './deck';
import { log, toast } from './log';
import { hasRelic, nodeAt } from './queries';
import * as R from './rng';
import type { GameState, ShopItem } from './types';

/**
 * Three card options. They always differ in colour AND role, so no option is strictly better than another.
 * `disc` (the cluster's discipline) is always offered first. Tier 0–2 shifts rarity upward.
 */
export function pickCards(g: GameState, disc: Disc | null, tier: 0 | 1 | 2): CardId[] {
  const pool = Object.values(CARDS).filter((c) => RARITY_COST[c.rarity]);
  const w = BALANCE.rewardWeights[tier];
  const rw = (c: (typeof pool)[number]) => ({ common: w[0], uncommon: w[1], rare: w[2] })[c.rarity as 'common'];
  let colors = R.shuffle(g.rng.loot, DISC_IDS.slice());
  if (disc) colors = [disc, ...colors.filter((c) => c !== disc)];
  const out: CardId[] = [];
  const usedRoles = new Set<string>();
  for (const col of colors) {
    if (out.length >= 3) break;
    const cand = pool.filter((c) => c.color === col && !usedRoles.has(c.role));
    if (!cand.length) continue;
    const c = R.weighted(g.rng.loot, cand, rw);
    out.push(c.id);
    usedRoles.add(c.role);
  }
  return out;
}

/** A relic the player doesn't have and isn't already being offered. */
export function pickRelic(g: GameState): RelicId | null {
  const avail = RELIC_IDS.filter(
    (r) => !g.relics.includes(r) && !g.prompts.some((p) => p.type === 'reward' && p.relic === r),
  );
  return avail.length ? R.pick(g.rng.loot, avail) : null;
}

export function makeShopStock(g: GameState, disc: Disc | null): ShopItem[] {
  const S = BALANCE.shop;
  const ids = [...pickCards(g, disc, 1), ...pickCards(g, null, 1)];
  return [...new Set(ids)].slice(0, S.stockSize).map((id) => ({
    id,
    price: RARITY_COST[CARDS[id].rarity]! + R.int(g.rng.loot, -S.priceJitter, S.priceJitter),
    sold: false,
  }));
}

export function takeRewardCard(g: GameState, id: CardId): void {
  g.deck.discard.push(makeCard(g, id));
  log(g, `Added ${CARDS[id].name} to your deck.`, 'good');
}

export function takeRelic(g: GameState, id: RelicId | null): void {
  if (!id) return;
  g.relics.push(id);
  log(g, `Relic acquired: ${RELICS[id].name}.`, 'good');
}

export function buyCard(g: GameState, nodeId: number, idx: number): void {
  const item = nodeAt(g, nodeId).stock?.[idx];
  if (!item || item.sold) return;
  if (g.brass < item.price) {
    toast(g, 'Not enough Brass.');
    return;
  }
  g.brass -= item.price;
  item.sold = true;
  takeRewardCard(g, item.id);
}

export const removalCost = (g: GameState) => Math.max(1, g.removeCost - (hasRelic(g, 'shears') ? 3 : 0));

/** Remove a card (not one played this turn) from the deck. Returns whether it happened. */
export function removeCard(g: GameState, uid: number): boolean {
  const cost = removalCost(g);
  if (g.brass < cost) {
    toast(g, 'Not enough Brass.');
    return false;
  }
  for (const pile of ['draw', 'discard', 'hand'] as const) {
    const i = g.deck[pile].findIndex((c) => c.uid === uid);
    if (i >= 0) {
      const [c] = g.deck[pile].splice(i, 1);
      g.brass -= cost;
      g.removeCost += BALANCE.shop.removeCostStep;
      log(g, `Removed ${cardDef(c!).name} from your deck.`, 'sys');
      return true;
    }
  }
  return false;
}
