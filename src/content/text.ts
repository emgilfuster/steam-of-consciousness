// Narrative text shown by the rules (phase notices, endings). UI-only strings live in src/ui.

export const PHASE_TEXT = {
  1: {
    title: 'Phase I — Dispel Ignorance',
    text: 'Conquer every node of the Fog of Ignorance.\n\nYour cards are your actions: attack, move, and Muster (deploy Inquiries from your Reserve). Income flows into your Reserve every turn — it only reaches the map through Muster cards.',
  },
  2: {
    title: 'Phase II — Choose Your Disciplines',
    text: "Master (hold every node of) two disciplines to unlock the Grand Synthesis. Each grants a Principle that neutralizes matching Wards in the centre.\n\nDisciplines you haven't set foot in grow faster.\n\nThe Fog is now your Foundation: lose every node in it and the run ends.",
  },
  3: {
    title: 'Phase III — The Grand Synthesis',
    text: 'Seize The Theory of Everything at the heart of the map. Its nodes are protected by Wards — your Principles neutralize the matching ones.\n\nThe Synthesis fights back: its Doubts will strike at your nodes.',
  },
} as const;

export const ENDINGS = {
  win: 'You have grasped The Theory of Everything. The gears of the universe turn, and you understand why.',
  snuffed: 'Curiosity has been snuffed out by the Fog.',
  foundations: 'Your Foundations have crumbled. Without them, all knowledge is lost.',
} as const;

export const NODE_TYPE_NAME = {
  normal: 'Knowledge',
  elite: 'Hard Problem',
  shop: 'Bookshop',
  treasure: 'Cabinet of Curiosities',
  keystone: 'Keystone',
  origin: 'Curiosity',
} as const;
