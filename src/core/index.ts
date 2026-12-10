// Public API of the rules engine. The UI imports from here, never from deeper modules.
// Mutations go through dispatch(); everything else exported here is read-only.
export type * from './types';
export { createGame } from './state';
export { dispatch, type Command } from './commands';
export { randomSeed } from './rng';

export * from './queries';
export { clusterColor, clusterName, clusterShort, nodeLabel } from './labels';
export { income, incomeParts, synthesisBonus } from './economy';
export { diceSetup } from './combat';
export { removalCost } from './loot';
export { canAttackFrom, highlightFor, moveTargets, type Highlight } from './actions/targeting';
