import { withIds, type RelicDef } from './types';

// Relic effects are implemented where they apply in src/core (search for the relic id).
const defs = {
  astrolabe: { name: 'Brass Astrolabe', glyph: '✺', text: '+1 income per turn.' },
  diff_engine: { name: 'Difference Engine', glyph: '▦', text: '+1 hand size.' },
  chronometer: { name: 'Pocket Chronometer', glyph: '◷', text: 'Entropy only rises every other turn.' },
  leyden: { name: 'Leyden Jar', glyph: 'ϟ', text: 'Your first roll each turn: +1 to your highest die.' },
  tubes: { name: 'Pneumatic Tubes', glyph: '⇄', text: 'Every move card gets +1 move.' },
  inkwell: { name: 'Brass Inkwell', glyph: '✒', text: '+2 Brass whenever you conquer a node.' },
  lamp: { name: 'Phlogiston Lamp', glyph: '☀', text: 'Your first conquest each turn gains +2 Inquiries.' },
  ballast: {
    name: 'Ballast Tanks',
    glyph: '▼',
    text: 'Your nodes with 4+ Inquiries get +1 to their highest defense die.',
  },
  lab_book: { name: 'Laboratory Journal', glyph: '✎', text: 'Every Muster deploys +1.' },
  orrery: { name: 'Orrery', glyph: '♁', text: 'Synthesis bonuses give +1 more income.' },
  shears: { name: "Archivist's Shears", glyph: '✂', text: 'Removing cards at shops costs 3 less.' },
  galvanometer: { name: 'Galvanometer', glyph: '≋', text: 'Effects that make enemies lose Doubts remove 1 more.' },
  bellows: { name: 'Clockwork Bellows', glyph: '❂', text: 'Every attack card gets +1 roll.' },
} satisfies Record<string, Omit<RelicDef, 'id'>>;

export type RelicId = keyof typeof defs;
export const RELICS: Record<RelicId, RelicDef & { id: RelicId }> = withIds<RelicId, Omit<RelicDef, 'id'>>(defs);
export const RELIC_IDS = Object.keys(RELICS) as RelicId[];
