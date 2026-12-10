// Every tunable number in one place. Change balance here, not in the rules.
import type { CardId } from './cards';

export const BALANCE = {
  hand: { size: 5 },

  /** Order matters: it feeds the seeded shuffle. */
  starterDeck: { probe: 3, assault: 2, relocate: 2, muster: 3 } satisfies Partial<Record<CardId, number>>,
  startingReserve: 2,

  income: {
    /** Territory income is floor(nodes / perNodes), at least `min`. */
    min: 4,
    perNodes: 2,
    /** Synthesis: bonus income per fully held cluster. */
    synthesis: { start: 3, middle: 4, center: 6 },
  },

  entropy: {
    /** A Forgotten Fact curse every N entropy. */
    forgetEvery: 8,
    /** Every N entropy: +1 enemy reinforcement per cluster and +1 enemy attack per turn. */
    escalateEvery: 5,
    /** Nodes don't grow past capBase + entropy / capEvery on their own. */
    capBase: 6,
    capEvery: 3,
  },

  dice: { attackMax: 3, defend: 2, keystoneDefend: 3 },

  enemy: {
    reinforce: { start: 1, middle: 1, center: 2 },
    /** Extra reinforcement for disciplines the player hasn't set foot in. */
    untouchedBonus: 1,
    /** Growth weight of nodes on the player's border vs. interior nodes. */
    borderWeight: 3,
    dogmaSkipGrowChance: 0.5,
    dogmaFeedChance: 0.5,
    sustainingRegen: 2,
    attacksBase: 2,
    phase3ExtraAttacks: 2,
    minAttackTroops: 3,
    /** Needed troop advantage before attacking. */
    margin: { misconception: 2, confusion: 1, center: 1 },
    /** Share of the surviving attackers that moves into a captured node. */
    captureShare: 0.6,
  },

  /** Brass for conquering an unclaimed node, by node type. */
  brass: { normal: 3, elite: 5, treasure: 6, keystone: 8 },

  /** Card reward rarity weights [common, uncommon, rare] by tier (0 normal, 1 elite/shop, 2 keystone). */
  rewardWeights: [
    [60, 32, 8],
    [35, 45, 20],
    [10, 45, 45],
  ],

  shop: { stockSize: 5, priceJitter: 1, removeCostBase: 5, removeCostStep: 2 },

  /** Starting garrisons, set by map generation. `diff` is a discipline's difficulty (0–2). */
  garrison: {
    origin: 4,
    start: { normal: [1, 2], keystone: 4 },
    middle: { normal: [1, 3], elite: 5, keystone: 7, keystonePerDiff: 2 },
    center: { normal: [3, 5], elite: 7, keystone: 14, keystoneWards: 3 },
    middleDifficulties: [0, 1, 1, 2],
    /** Chance a middle-cluster node is of the cluster's primary kind (otherwise a Misconception). */
    primaryKindChance: 0.7,
  },
} as const;
