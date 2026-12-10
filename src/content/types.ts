// Shapes of static game content. Content files are pure data: no game state, no DOM.

export type Disc = 'red' | 'blue' | 'yellow' | 'green';
export type CardColor = Disc | 'neutral' | 'curse';
export type CardRole = 'attack' | 'move' | 'muster' | 'utility' | 'curse';
export type Rarity = 'starter' | 'common' | 'uncommon' | 'rare' | 'curse';
export type EnemyKind = 'misconception' | 'dogma' | 'confusion' | 'paradigm';
export type WardId = 'sustaining' | 'obscured' | 'ironclad' | 'volatile';

// ---- card parts: each one is an action the player resolves on the map ----
/** A budget of attack rolls, usable against any targets. */
export interface AttackPart {
  t: 'attack';
  rolls: number;
  /** +N to your highest die */
  hi?: number;
  /** −N to the defender's highest die */
  def?: number;
  /** you win ties */
  tie?: boolean;
  /** +N attack dice */
  die?: number;
}
/** N moves to an adjacent node of yours (chain: anywhere connected through your nodes). */
export interface MovePart {
  t: 'move';
  n: number;
  chain?: boolean;
}
/** Deploy up to N Inquiries from the Reserve onto a node, `nodes` times. */
export interface MusterPart {
  t: 'muster';
  n: number;
  nodes?: number;
}
/** An enemy node bordering yours loses N Doubts. */
export interface WeakenPart {
  t: 'weaken';
  n: number;
}
/** N of your nodes get +1 defense until your next turn. */
export interface ShieldPart {
  t: 'shield';
  n: number;
}
export type CardPart = AttackPart | MovePart | MusterPart | WeakenPart | ShieldPart;
export type PartType = CardPart['t'];

export interface CardDef {
  id: string;
  name: string;
  color: CardColor;
  role: CardRole;
  rarity: Rarity;
  /** Resolved in order when the card is played. */
  parts: CardPart[];
  /** Instant: draw N cards. */
  draw?: number;
  /** Instant: +N income for the rest of the run. */
  income?: number;
  /** Removed from the deck when played. */
  exhaust?: boolean;
  unplayable?: boolean;
}

export interface DisciplineDef {
  name: string;
  color: string;
  glyph: string;
  cluster: string;
  keystone: string;
  role: string;
}
export interface ClusterTheme {
  name: string;
  keystone: string;
  color: string;
}
export interface PrincipleDef {
  name: string;
  text: string;
}
export interface WardDef {
  name: string;
  disc: Disc;
  text: string;
}
export interface EnemyKindDef {
  name: string;
  text: string;
}
export interface RelicDef {
  id: string;
  name: string;
  glyph: string;
  text: string;
}

/** Turns `{ key: defWithoutId }` into `{ key: def }` with `id` filled in from the key. */
export function withIds<K extends string, T>(defs: Record<K, T>): Record<K, T & { id: K }> {
  const out = {} as Record<K, T & { id: K }>;
  for (const id of Object.keys(defs) as K[]) out[id] = { ...defs[id], id };
  return out;
}
