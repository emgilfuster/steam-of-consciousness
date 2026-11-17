// Static game content
// Four schools = four colours = four middle clusters.
const DISCIPLINES = {
  red: { name: 'Thermodynamics', color: '#e8573a', glyph: '♨', cluster: 'The Boiler Halls', keystone: 'The Arrow of Entropy', role: 'attack' },
  blue: { name: 'Optics', color: '#4aa8ec', glyph: '◎', cluster: 'The Lens Gardens', keystone: 'The Nature of Light', role: 'precision' },
  yellow: { name: 'Mechanics', color: '#f0c43a', glyph: '⚙', cluster: 'The Gearworks', keystone: 'The Laws of Motion', role: 'movement' },
  green: { name: 'Alchemy', color: '#5fcf5a', glyph: '⚗', cluster: 'The Alembic Vaults', keystone: 'The Elemental Table', role: 'growth' },
};
const NEUTRAL_COLOR = '#b9a27a';

const START_CLUSTER = { name: 'The Fog of Ignorance', keystone: 'Willful Ignorance', color: '#9a8f80' };
const CENTER_CLUSTER = { name: 'The Grand Synthesis', keystone: 'The Theory of Everything', color: '#f0d38a' };

const PRINCIPLES = {
  red: { name: 'Laws of Heat', text: '+2 income per turn. Neutralizes Self-Sustaining wards.' },
  blue: { name: 'Principle of Refraction', text: 'Your attack dice showing 1 are rerolled once. Neutralizes Obscured wards.' },
  yellow: { name: 'Laws of Motion', text: 'All your moves travel along chains of your nodes. Neutralizes Ironclad wards.' },
  green: { name: 'Conservation of Matter', text: 'Every Muster deploys +1. Neutralizes Volatile wards.' },
};

const WARDS = {
  sustaining: { name: 'Self-Sustaining', disc: 'red', text: 'Regains 2 Doubts every enemy turn.' },
  obscured: { name: 'Obscured', disc: 'blue', text: 'Attacker rolls 1 fewer die.' },
  ironclad: { name: 'Ironclad', disc: 'yellow', text: "+1 to defender's highest die." },
  volatile: { name: 'Volatile', disc: 'green', text: 'When you lose Inquiries in a roll, lose 1 more.' },
};
const WARD_OF = { red: 'sustaining', blue: 'obscured', yellow: 'ironclad', green: 'volatile' };

const ENEMY_KINDS = {
  misconception: { name: 'Misconception', text: 'Attacks your nodes when it has 2+ more Doubts.' },
  dogma: { name: 'Dogma', text: '+1 to its highest defense die. Never attacks, but often feeds +1 Doubt to a weak neighbour on your border.' },
  confusion: { name: 'Confusion', text: 'Attacks whenever it outnumbers your node.' },
  paradigm: { name: 'Paradigm', text: 'Keystone. Defends with 3 dice and grows every turn. Never attacks.' },
};

// Cards are actions. `parts` are resolved in order, each one needs clicks on the map:
//   attack {rolls, hi, def, tie, die}  — a budget of attack rolls, usable against any targets
//        hi: +1 to your highest die · def: −1 to defender's highest die · tie: you win ties · die: +1 attack die
//   move {n, chain}  — n moves to an adjacent node of yours (chain: anywhere connected through your nodes)
//   muster {n, nodes} — deploy up to n Inquiries from your Reserve onto a node (nodes: how many nodes)
//   weaken {n}       — an enemy node bordering yours loses n Doubts
//   shield {n}       — n of your nodes get +1 defense until your next turn
// Instant effects: draw (cards), income (+N income permanently). exhaust: removed from deck when played.
const CARDS = {
  probe: { name: 'Probe', color: 'neutral', role: 'attack', rarity: 'starter', parts: [{ t: 'attack', rolls: 1 }] },
  assault: { name: 'Line of Inquiry', color: 'neutral', role: 'attack', rarity: 'starter', parts: [{ t: 'attack', rolls: 3 }] },
  relocate: { name: 'Relocate', color: 'neutral', role: 'move', rarity: 'starter', parts: [{ t: 'move', n: 1 }] },
  muster: { name: 'Muster', color: 'neutral', role: 'muster', rarity: 'starter', parts: [{ t: 'muster', n: 4 }] },
  forgotten: { name: 'Forgotten Fact', color: 'curse', role: 'curse', rarity: 'curse', unplayable: true, parts: [] },

  // red — raw force
  r_burst: { name: 'Boiler Burst', color: 'red', role: 'attack', rarity: 'common', parts: [{ t: 'attack', rolls: 4 }] },
  r_over: { name: 'Overpressure', color: 'red', role: 'attack', rarity: 'common', parts: [{ t: 'attack', rolls: 2, die: 1 }] },
  r_rush: { name: 'Steam Rush', color: 'red', role: 'move', rarity: 'common', parts: [{ t: 'move', n: 1 }, { t: 'attack', rolls: 2 }] },
  r_stoke: { name: 'Stoke the Furnace', color: 'red', role: 'muster', rarity: 'uncommon', parts: [{ t: 'muster', n: 5 }] },
  r_scorch: { name: 'Scorch', color: 'red', role: 'utility', rarity: 'uncommon', parts: [{ t: 'weaken', n: 3 }] },
  r_firestorm: { name: 'Firestorm', color: 'red', role: 'attack', rarity: 'rare', parts: [{ t: 'attack', rolls: 6, die: 1 }] },
  // blue — precision & insight
  b_lens: { name: 'Ground Lens', color: 'blue', role: 'attack', rarity: 'common', parts: [{ t: 'attack', rolls: 2, hi: 1 }] },
  b_scope: { name: 'Telescope', color: 'blue', role: 'muster', rarity: 'common', parts: [{ t: 'muster', n: 3 }], draw: 1 },
  b_periscope: { name: 'Periscope', color: 'blue', role: 'move', rarity: 'common', parts: [{ t: 'move', n: 1 }], draw: 1 },
  b_spectro: { name: 'Spectroscope', color: 'blue', role: 'attack', rarity: 'uncommon', parts: [{ t: 'attack', rolls: 3, def: 1 }] },
  b_insight: { name: 'Insight', color: 'blue', role: 'utility', rarity: 'uncommon', parts: [], draw: 2 },
  b_focal: { name: 'Focal Point', color: 'blue', role: 'attack', rarity: 'rare', parts: [{ t: 'attack', rolls: 4, hi: 1, tie: 1 }] },
  // yellow — movement & structure
  y_gears: { name: 'Gear Train', color: 'yellow', role: 'move', rarity: 'common', parts: [{ t: 'move', n: 2 }] },
  y_rivets: { name: 'Rivet Wall', color: 'yellow', role: 'utility', rarity: 'common', parts: [{ t: 'shield', n: 2 }] },
  y_crank: { name: 'Crank', color: 'yellow', role: 'muster', rarity: 'common', parts: [{ t: 'muster', n: 3 }, { t: 'move', n: 1 }] },
  y_rail: { name: 'Pneumatic Line', color: 'yellow', role: 'move', rarity: 'uncommon', parts: [{ t: 'move', n: 1, chain: 1 }] },
  y_lever: { name: 'Lever & Fulcrum', color: 'yellow', role: 'attack', rarity: 'uncommon', parts: [{ t: 'attack', rolls: 3, tie: 1 }] },
  y_railway: { name: 'Grand Railway', color: 'yellow', role: 'move', rarity: 'rare', parts: [{ t: 'move', n: 3, chain: 1 }] },
  // green — growth
  g_tincture: { name: 'Tincture', color: 'green', role: 'muster', rarity: 'common', parts: [{ t: 'muster', n: 4 }] },
  g_catalyst: { name: 'Catalyst', color: 'green', role: 'attack', rarity: 'common', parts: [{ t: 'attack', rolls: 3 }] },
  g_transmute: { name: 'Transmute', color: 'green', role: 'utility', rarity: 'common', parts: [{ t: 'weaken', n: 2 }, { t: 'muster', n: 2 }] },
  g_elixir: { name: 'Elixir', color: 'green', role: 'muster', rarity: 'uncommon', parts: [{ t: 'muster', n: 3, nodes: 2 }] },
  g_sprout: { name: 'Cultivate', color: 'green', role: 'move', rarity: 'uncommon', parts: [{ t: 'move', n: 1 }, { t: 'muster', n: 2 }] },
  g_stone: { name: "Philosopher's Stone", color: 'green', role: 'utility', rarity: 'rare', parts: [], income: 1, exhaust: true },
};
for (const [id, c] of Object.entries(CARDS)) c.id = id;

const RARITY_COST = { common: 5, uncommon: 7, rare: 10 };

const RELICS = {
  astrolabe: { name: 'Brass Astrolabe', glyph: '✺', text: '+1 income per turn.' },
  diff_engine: { name: 'Difference Engine', glyph: '▦', text: '+1 hand size.' },
  chronometer: { name: 'Pocket Chronometer', glyph: '◷', text: 'Entropy only rises every other turn.' },
  leyden: { name: 'Leyden Jar', glyph: 'ϟ', text: 'Your first roll each turn: +1 to your highest die.' },
  tubes: { name: 'Pneumatic Tubes', glyph: '⇄', text: 'Every move card gets +1 move.' },
  inkwell: { name: 'Brass Inkwell', glyph: '✒', text: '+2 Brass whenever you conquer a node.' },
  lamp: { name: 'Phlogiston Lamp', glyph: '☀', text: 'Your first conquest each turn gains +2 Inquiries.' },
  ballast: { name: 'Ballast Tanks', glyph: '▼', text: 'Your nodes with 4+ Inquiries get +1 to their highest defense die.' },
  lab_book: { name: 'Laboratory Journal', glyph: '✎', text: 'Every Muster deploys +1.' },
  orrery: { name: 'Orrery', glyph: '♁', text: 'Synthesis bonuses give +1 more income.' },
  shears: { name: "Archivist's Shears", glyph: '✂', text: 'Removing cards at shops costs 3 less.' },
  galvanometer: { name: 'Galvanometer', glyph: '≋', text: 'Effects that make enemies lose Doubts remove 1 more.' },
  bellows: { name: 'Clockwork Bellows', glyph: '❂', text: 'Every attack card gets +1 roll.' },
};
