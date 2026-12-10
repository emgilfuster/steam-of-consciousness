import type { EnemyKind, EnemyKindDef } from './types';

export const ENEMY_KINDS: Record<EnemyKind, EnemyKindDef> = {
  misconception: { name: 'Misconception', text: 'Attacks your nodes when it has 2+ more Doubts.' },
  dogma: {
    name: 'Dogma',
    text: '+1 to its highest defense die. Never attacks, but often feeds +1 Doubt to a weak neighbour on your border.',
  },
  confusion: { name: 'Confusion', text: 'Attacks whenever it outnumbers your node.' },
  paradigm: { name: 'Paradigm', text: 'Keystone. Defends with 3 dice and grows every turn. Never attacks.' },
};

/** Kinds that populate ordinary enemy nodes (keystones are always Paradigms). */
export const COMMON_KINDS: EnemyKind[] = ['misconception', 'dogma', 'confusion'];
