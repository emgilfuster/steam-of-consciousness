// Static game content
const DISCIPLINES = {
  optics: {
    name: 'Optics', color: '#6fb3d2', glyph: '◎', cluster: 'The Lens Gardens', keystone: 'The Nature of Light',
    names: ['Refraction', 'Prism', 'Reflection', 'Focal Length', 'Diffraction', 'Polarization', 'Spectrum', 'Lens Law', 'Mirage', 'Aberration', 'Interference'],
  },
  thermo: {
    name: 'Thermodynamics', color: '#e07b3c', glyph: '♨', cluster: 'The Boiler Halls', keystone: 'The Arrow of Entropy',
    names: ['Latent Heat', 'Phlogiston', 'Caloric', 'Steam Pressure', 'Convection', 'Heat Engine', 'Absolute Zero', 'Combustion', 'Expansion', 'Equilibrium'],
  },
  mechanics: {
    name: 'Mechanics', color: '#b8ad94', glyph: '⚙', cluster: 'The Gearworks', keystone: 'The Laws of Motion',
    names: ['Inertia', 'Leverage', 'Pendulum', 'Momentum', 'Torque', 'Friction', 'Gyroscope', 'Escapement', 'Pulley', 'Orbit'],
  },
  alchemy: {
    name: 'Alchemy', color: '#8fc25b', glyph: '⚗', cluster: 'The Alembic Vaults', keystone: 'The Elemental Table',
    names: ['Transmutation', 'Calcination', 'Sublimation', 'Quicksilver', 'Aqua Fortis', 'Salts', 'Distillation', 'Ferment', 'Elixir', 'Reagent'],
  },
  electro: {
    name: 'Electromagnetism', color: '#b48ee6', glyph: 'ϟ', cluster: 'The Galvanic Spires', keystone: 'The Unity of Forces',
    names: ['Lodestone', 'Galvanism', 'Static Charge', 'Induction', 'Leyden Jar', 'Arc', 'Compass', 'Current', 'Dynamo', 'Aether Wire'],
  },
  carto: {
    name: 'Cartography', color: '#d8b65a', glyph: '✣', cluster: 'The Chart Rooms', keystone: 'The True Map',
    names: ['Longitude', 'Triangulation', 'Meridian', 'Projection', 'Sextant', 'Soundings', 'Survey', 'Terra Incognita', 'Isobar', 'Coastline'],
  },
};

const START_CLUSTER = {
  name: 'The Fog of Ignorance', origin: 'Curiosity', keystone: 'Willful Ignorance', color: '#9a8f80',
  names: ['Hearsay', 'Superstition', 'Folk Remedy', 'Rumor', 'Old Almanac', 'Guesswork'],
};
const CENTER_CLUSTER = {
  name: 'The Grand Synthesis', keystone: 'The Theory of Everything', color: '#f0d38a',
  names: ['First Principles', 'Unified Field', 'Symmetry', 'Conservation', 'Causality', 'Emergence', 'Limits of Proof',
    'Invariance', 'Universal Constant', 'The Continuum', 'Infinitesimals', 'Deep Time', 'Complexity'],
};

const PRINCIPLES = {
  optics: { name: 'Principle of Refraction', text: 'Your attack dice showing 1 are rerolled once. Neutralizes Obscured wards.' },
  thermo: { name: 'Laws of Heat', text: '+2 Inquiries per turn. Neutralizes Self-Sustaining wards.' },
  mechanics: { name: 'Laws of Motion', text: '+1 Fortify per turn. Neutralizes Ironclad wards.' },
  alchemy: { name: 'Conservation of Matter', text: '+2 Brass per turn. Neutralizes Volatile wards.' },
  electro: { name: 'Unity of Forces', text: 'Attacking from a node with 6+ Inquiries rolls +1 die. Neutralizes Charged wards.' },
  carto: { name: 'Triangulation', text: 'Conquer 2+ nodes in a turn: −1 Entropy. Neutralizes Labyrinthine wards.' },
};

const WARDS = {
  obscured: { name: 'Obscured', disc: 'optics', text: 'Attacker rolls 1 fewer die.' },
  sustaining: { name: 'Self-Sustaining', disc: 'thermo', text: 'Regains 2 Doubts every enemy turn.' },
  ironclad: { name: 'Ironclad', disc: 'mechanics', text: "+1 to defender's highest die." },
  volatile: { name: 'Volatile', disc: 'alchemy', text: 'When you lose Inquiries in a roll, lose 1 more.' },
  charged: { name: 'Charged', disc: 'electro', text: 'Defends with +1 die.' },
  labyrinth: { name: 'Labyrinthine', disc: 'carto', text: 'Can only be attacked from a node with 5+ Inquiries.' },
};
const WARD_OF = { optics: 'obscured', thermo: 'sustaining', mechanics: 'ironclad', alchemy: 'volatile', electro: 'charged', carto: 'labyrinth' };

const ENEMY_KINDS = {
  misconception: { name: 'Misconception', text: 'Attacks your nodes when it has 3+ more Doubts.' },
  dogma: { name: 'Dogma', text: '+1 to its highest defense die. Never attacks. Grows slowly.' },
  confusion: { name: 'Confusion', text: 'Attacks whenever it outnumbers your node.' },
  paradigm: { name: 'Paradigm', text: 'Keystone. Defends with 3 dice and grows every turn. Never attacks.' },
};

// Card effects (fx/ally/scrap) keys:
//  inq: +N Inquiries to place     brass: +N Brass     draw: draw N     fortify: +N fortify moves
//  entropy: change Entropy        weaken: target enemy node loses N   shield: shield one of your nodes
//  buffs: [[type, rolls]] with type in hi (+1 your highest die), def (-1 defender highest die),
//         tie (you win ties), die (+1 attack die)
const CARDS = {
  // starters
  study: { name: 'Study', tag: 'neutral', rarity: 'starter', fx: { inq: 2 } },
  hunch: { name: 'Hunch', tag: 'neutral', rarity: 'starter', fx: { brass: 1 } },
  experiment: { name: 'Experiment', tag: 'neutral', rarity: 'starter', fx: { buffs: [['hi', 2]] } },
  // curse
  forgotten: { name: 'Forgotten Fact', tag: 'curse', rarity: 'curse', unplayable: true, flavor: 'You knew this once.' },
  // neutral
  late_night: { name: 'Late-Night Reading', tag: 'neutral', rarity: 'common', fx: { inq: 3 } },
  grant: { name: 'Grant Proposal', tag: 'neutral', rarity: 'common', fx: { brass: 3 } },
  wild_guess: { name: 'Wild Hypothesis', tag: 'neutral', rarity: 'common', fx: { inq: 1, buffs: [['hi', 1]] }, scrap: { inq: 3 } },
  notebook: { name: 'Pocket Notebook', tag: 'neutral', rarity: 'uncommon', fx: { draw: 1, inq: 1 } },
  review: { name: 'Systematic Review', tag: 'neutral', rarity: 'uncommon', fx: { fortify: 1, inq: 2 } },
  eureka: { name: 'Eureka!', tag: 'neutral', rarity: 'rare', fx: { inq: 4, draw: 1 } },
  // optics
  lens: { name: 'Lens Grinding', tag: 'optics', rarity: 'common', fx: { buffs: [['hi', 2]] }, ally: { inq: 1 } },
  obscura: { name: 'Camera Obscura', tag: 'optics', rarity: 'common', fx: { inq: 2 }, ally: { buffs: [['def', 2]] } },
  spectroscope: { name: 'Spectroscope', tag: 'optics', rarity: 'uncommon', fx: { buffs: [['def', 3]] }, ally: { buffs: [['hi', 1]] } },
  focal: { name: 'Focal Point', tag: 'optics', rarity: 'rare', fx: { buffs: [['hi', 3], ['tie', 2]] }, ally: { inq: 2 } },
  // thermodynamics
  stoking: { name: 'Boiler Stoking', tag: 'thermo', rarity: 'common', fx: { inq: 3 }, ally: { inq: 1 } },
  latent: { name: 'Latent Heat', tag: 'thermo', rarity: 'common', fx: { inq: 1 }, scrap: { inq: 4 } },
  valve: { name: 'Pressure Valve', tag: 'thermo', rarity: 'uncommon', fx: { inq: 4 }, ally: { brass: 2 } },
  engine: { name: 'Steam Engine', tag: 'thermo', rarity: 'rare', fx: { inq: 5 }, ally: { inq: 2 } },
  // mechanics
  gearwork: { name: 'Gearwork', tag: 'mechanics', rarity: 'common', fx: { fortify: 1, inq: 1 }, ally: { inq: 1 } },
  rivets: { name: 'Bulwark of Rivets', tag: 'mechanics', rarity: 'common', fx: { shield: 1, inq: 1 }, ally: { brass: 1 } },
  courier: { name: 'Clockwork Courier', tag: 'mechanics', rarity: 'uncommon', fx: { fortify: 2, inq: 1 }, ally: { inq: 2 } },
  automaton: { name: 'Automaton', tag: 'mechanics', rarity: 'rare', fx: { inq: 3, shield: 1 }, ally: { shield: 1, inq: 1 } },
  // alchemy
  transmute: { name: 'Transmutation', tag: 'alchemy', rarity: 'common', fx: { brass: 2 }, ally: { brass: 2 } },
  distill: { name: 'Distillation', tag: 'alchemy', rarity: 'uncommon', fx: { brass: 2 }, scrap: { brass: 6 } },
  pebble: { name: "Philosopher's Pebble", tag: 'alchemy', rarity: 'uncommon', fx: { brass: 3, inq: 1 }, ally: { inq: 2 } },
  aqua: { name: 'Aqua Regia', tag: 'alchemy', rarity: 'rare', fx: { weaken: 3 }, ally: { brass: 3 } },
  // electromagnetism
  spark: { name: 'Spark Gap', tag: 'electro', rarity: 'common', fx: { inq: 1, buffs: [['die', 1]] }, ally: { inq: 1 } },
  galvanic: { name: 'Galvanic Charge', tag: 'electro', rarity: 'common', fx: { weaken: 2 }, ally: { buffs: [['hi', 1]] } },
  arc: { name: 'Arc Discharge', tag: 'electro', rarity: 'uncommon', fx: { weaken: 2, buffs: [['die', 1]] }, ally: { inq: 1 } },
  dynamo: { name: 'Dynamo', tag: 'electro', rarity: 'rare', fx: { inq: 2, buffs: [['die', 3]] }, ally: { inq: 2 } },
  // cartography
  survey: { name: 'Survey', tag: 'carto', rarity: 'common', fx: { fortify: 1, brass: 1 }, ally: { inq: 1 } },
  field_notes: { name: 'Field Notes', tag: 'carto', rarity: 'common', fx: { draw: 1 }, ally: { inq: 1 } },
  atlas: { name: 'Atlas of Errors', tag: 'carto', rarity: 'uncommon', fx: { entropy: -2, inq: 2 }, ally: { entropy: -1 } },
  expedition: { name: 'Grand Expedition', tag: 'carto', rarity: 'rare', fx: { inq: 3, fortify: 2 }, ally: { draw: 1 } },
};
for (const [id, c] of Object.entries(CARDS)) c.id = id;

const RARITY_COST = { common: 4, uncommon: 6, rare: 9 };

const RELICS = {
  astrolabe: { name: 'Brass Astrolabe', glyph: '✺', text: '+1 Inquiry per turn.' },
  diff_engine: { name: 'Difference Engine', glyph: '▦', text: '+1 hand size.' },
  chronometer: { name: 'Pocket Chronometer', glyph: '◷', text: 'Entropy only rises every other turn.' },
  leyden: { name: 'Leyden Jar', glyph: 'ϟ', text: 'Your first roll each turn: +1 to your highest die.' },
  tubes: { name: 'Pneumatic Tubes', glyph: '⇄', text: '+1 Fortify per turn.' },
  inkwell: { name: 'Brass Inkwell', glyph: '✒', text: '+1 Brass whenever you conquer a node.' },
  lamp: { name: 'Phlogiston Lamp', glyph: '☀', text: 'Your first conquest each turn gains +2 Inquiries.' },
  ballast: { name: 'Ballast Tanks', glyph: '▼', text: 'Your nodes with 4+ Inquiries get +1 to their highest defense die.' },
  steam_press: { name: 'Steam Press', glyph: '♒', text: '+1 Brass at the start of each turn.' },
  lab_book: { name: "Laboratory Journal", glyph: '✎', text: 'The first Ally ability you trigger each turn also gives +1 Inquiry.' },
  orrery: { name: 'Orrery', glyph: '♁', text: 'Synthesis bonuses give +1 more Inquiry.' },
  shears: { name: "Archivist's Shears", glyph: '✂', text: 'Removing cards at shops costs 3 less.' },
  galvanometer: { name: 'Galvanometer', glyph: '≋', text: 'Effects that make enemies lose Doubts remove 1 more.' },
};
