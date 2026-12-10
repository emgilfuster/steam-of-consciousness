import type { ClusterTheme, Disc, DisciplineDef, PrincipleDef, WardDef, WardId } from './types';

// Four schools = four colours = four middle clusters. Key order matters for map generation.
export const DISCIPLINES: Record<Disc, DisciplineDef> = {
  red: {
    name: 'Thermodynamics',
    color: '#e8573a',
    glyph: '♨',
    cluster: 'The Boiler Halls',
    keystone: 'The Arrow of Entropy',
    role: 'attack',
  },
  blue: {
    name: 'Optics',
    color: '#4aa8ec',
    glyph: '◎',
    cluster: 'The Lens Gardens',
    keystone: 'The Nature of Light',
    role: 'precision',
  },
  yellow: {
    name: 'Mechanics',
    color: '#f0c43a',
    glyph: '⚙',
    cluster: 'The Gearworks',
    keystone: 'The Laws of Motion',
    role: 'movement',
  },
  green: {
    name: 'Alchemy',
    color: '#5fcf5a',
    glyph: '⚗',
    cluster: 'The Alembic Vaults',
    keystone: 'The Elemental Table',
    role: 'growth',
  },
};
export const DISC_IDS = Object.keys(DISCIPLINES) as Disc[];

export const NEUTRAL_COLOR = '#b9a27a';
export const CURSE_COLOR = '#6b5f55';

export const START_CLUSTER: ClusterTheme = {
  name: 'The Fog of Ignorance',
  keystone: 'Willful Ignorance',
  color: '#9a8f80',
};
export const CENTER_CLUSTER: ClusterTheme = {
  name: 'The Grand Synthesis',
  keystone: 'The Theory of Everything',
  color: '#f0d38a',
};

/** Granted when a discipline is mastered (every node held). */
export const PRINCIPLES: Record<Disc, PrincipleDef> = {
  red: { name: 'Laws of Heat', text: '+2 income per turn. Neutralizes Self-Sustaining wards.' },
  blue: {
    name: 'Principle of Refraction',
    text: 'Your attack dice showing 1 are rerolled once. Neutralizes Obscured wards.',
  },
  yellow: {
    name: 'Laws of Motion',
    text: 'All your moves travel along chains of your nodes. Neutralizes Ironclad wards.',
  },
  green: { name: 'Conservation of Matter', text: 'Every Muster deploys +1. Neutralizes Volatile wards.' },
};

/** Wards protect central nodes; the matching Principle neutralizes them. */
export const WARDS: Record<WardId, WardDef> = {
  sustaining: { name: 'Self-Sustaining', disc: 'red', text: 'Regains 2 Doubts every enemy turn.' },
  obscured: { name: 'Obscured', disc: 'blue', text: 'Attacker rolls 1 fewer die.' },
  ironclad: { name: 'Ironclad', disc: 'yellow', text: "+1 to defender's highest die." },
  volatile: { name: 'Volatile', disc: 'green', text: 'When you lose Inquiries in a roll, lose 1 more.' },
};
export const WARD_OF: Record<Disc, WardId> = {
  red: 'sustaining',
  blue: 'obscured',
  yellow: 'ironclad',
  green: 'volatile',
};
