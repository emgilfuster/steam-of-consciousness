import { withIds, type CardDef, type Rarity } from './types';

// Cards are actions. See CardPart in ./types for what each part does.
const defs = {
  // starters & curses
  probe: { name: 'Probe', color: 'neutral', role: 'attack', rarity: 'starter', parts: [{ t: 'attack', rolls: 1 }] },
  assault: {
    name: 'Line of Inquiry',
    color: 'neutral',
    role: 'attack',
    rarity: 'starter',
    parts: [{ t: 'attack', rolls: 3 }],
  },
  relocate: { name: 'Relocate', color: 'neutral', role: 'move', rarity: 'starter', parts: [{ t: 'move', n: 1 }] },
  muster: { name: 'Muster', color: 'neutral', role: 'muster', rarity: 'starter', parts: [{ t: 'muster', n: 4 }] },
  forgotten: { name: 'Forgotten Fact', color: 'curse', role: 'curse', rarity: 'curse', unplayable: true, parts: [] },

  // red — raw force
  r_burst: { name: 'Boiler Burst', color: 'red', role: 'attack', rarity: 'common', parts: [{ t: 'attack', rolls: 4 }] },
  r_over: {
    name: 'Overpressure',
    color: 'red',
    role: 'attack',
    rarity: 'common',
    parts: [{ t: 'attack', rolls: 2, die: 1 }],
  },
  r_rush: {
    name: 'Steam Rush',
    color: 'red',
    role: 'move',
    rarity: 'common',
    parts: [
      { t: 'move', n: 1 },
      { t: 'attack', rolls: 2 },
    ],
  },
  r_stoke: {
    name: 'Stoke the Furnace',
    color: 'red',
    role: 'muster',
    rarity: 'uncommon',
    parts: [{ t: 'muster', n: 5 }],
  },
  r_scorch: { name: 'Scorch', color: 'red', role: 'utility', rarity: 'uncommon', parts: [{ t: 'weaken', n: 3 }] },
  r_firestorm: {
    name: 'Firestorm',
    color: 'red',
    role: 'attack',
    rarity: 'rare',
    parts: [{ t: 'attack', rolls: 6, die: 1 }],
  },

  // blue — precision & insight
  b_lens: {
    name: 'Ground Lens',
    color: 'blue',
    role: 'attack',
    rarity: 'common',
    parts: [{ t: 'attack', rolls: 2, hi: 1 }],
  },
  b_scope: {
    name: 'Telescope',
    color: 'blue',
    role: 'muster',
    rarity: 'common',
    parts: [{ t: 'muster', n: 3 }],
    draw: 1,
  },
  b_periscope: {
    name: 'Periscope',
    color: 'blue',
    role: 'move',
    rarity: 'common',
    parts: [{ t: 'move', n: 1 }],
    draw: 1,
  },
  b_spectro: {
    name: 'Spectroscope',
    color: 'blue',
    role: 'attack',
    rarity: 'uncommon',
    parts: [{ t: 'attack', rolls: 3, def: 1 }],
  },
  b_insight: { name: 'Insight', color: 'blue', role: 'utility', rarity: 'uncommon', parts: [], draw: 2 },
  b_focal: {
    name: 'Focal Point',
    color: 'blue',
    role: 'attack',
    rarity: 'rare',
    parts: [{ t: 'attack', rolls: 4, hi: 1, tie: true }],
  },

  // yellow — movement & structure
  y_gears: { name: 'Gear Train', color: 'yellow', role: 'move', rarity: 'common', parts: [{ t: 'move', n: 2 }] },
  y_rivets: { name: 'Rivet Wall', color: 'yellow', role: 'utility', rarity: 'common', parts: [{ t: 'shield', n: 2 }] },
  y_crank: {
    name: 'Crank',
    color: 'yellow',
    role: 'muster',
    rarity: 'common',
    parts: [
      { t: 'muster', n: 3 },
      { t: 'move', n: 1 },
    ],
  },
  y_rail: {
    name: 'Pneumatic Line',
    color: 'yellow',
    role: 'move',
    rarity: 'uncommon',
    parts: [{ t: 'move', n: 1, chain: true }],
  },
  y_lever: {
    name: 'Lever & Fulcrum',
    color: 'yellow',
    role: 'attack',
    rarity: 'uncommon',
    parts: [{ t: 'attack', rolls: 3, tie: true }],
  },
  y_railway: {
    name: 'Grand Railway',
    color: 'yellow',
    role: 'move',
    rarity: 'rare',
    parts: [{ t: 'move', n: 3, chain: true }],
  },

  // green — growth
  g_tincture: { name: 'Tincture', color: 'green', role: 'muster', rarity: 'common', parts: [{ t: 'muster', n: 4 }] },
  g_catalyst: {
    name: 'Catalyst',
    color: 'green',
    role: 'attack',
    rarity: 'common',
    parts: [{ t: 'attack', rolls: 3 }],
  },
  g_transmute: {
    name: 'Transmute',
    color: 'green',
    role: 'utility',
    rarity: 'common',
    parts: [
      { t: 'weaken', n: 2 },
      { t: 'muster', n: 2 },
    ],
  },
  g_elixir: {
    name: 'Elixir',
    color: 'green',
    role: 'muster',
    rarity: 'uncommon',
    parts: [{ t: 'muster', n: 3, nodes: 2 }],
  },
  g_sprout: {
    name: 'Cultivate',
    color: 'green',
    role: 'move',
    rarity: 'uncommon',
    parts: [
      { t: 'move', n: 1 },
      { t: 'muster', n: 2 },
    ],
  },
  g_stone: {
    name: "Philosopher's Stone",
    color: 'green',
    role: 'utility',
    rarity: 'rare',
    parts: [],
    income: 1,
    exhaust: true,
  },
} satisfies Record<string, Omit<CardDef, 'id'>>;

export type CardId = keyof typeof defs;
export const CARDS: Record<CardId, CardDef & { id: CardId }> = withIds<CardId, Omit<CardDef, 'id'>>(defs);
export const CARD_IDS = Object.keys(CARDS) as CardId[];

/** Shop price by rarity; also marks which rarities can appear as rewards. */
export const RARITY_COST: Partial<Record<Rarity, number>> = { common: 5, uncommon: 7, rare: 10 };
