// Game state. Everything in GameState is plain, JSON-serializable data:
// that keeps saves, replays, tests and a future native shell straightforward.
import type { CardId, CardPart, Disc, EnemyKind, RelicId, WardId } from '../content';
import type { AttackPart, MovePart, MusterPart, ShieldPart, WeakenPart } from '../content';
import type { RngStream } from './rng';

export type Owner = 'player' | 'enemy' | 'none';
export type NodeType = 'normal' | 'elite' | 'shop' | 'treasure' | 'keystone' | 'origin';
export type ClusterRole = 'start' | 'middle' | 'center';
export type Phase = 1 | 2 | 3;

export interface ShopItem {
  id: CardId;
  price: number;
  sold: boolean;
}

export interface MapNode {
  id: number;
  cluster: number;
  x: number;
  y: number;
  type: NodeType;
  owner: Owner;
  troops: number;
  kind: EnemyKind | null;
  /** Entrenched: +1 to its highest defense die. */
  elite: boolean;
  /** Its conquest reward has been given. */
  claimed: boolean;
  wards: WardId[];
  stock?: ShopItem[];
  shopClosed?: boolean;
}

export interface MapEdge {
  a: number;
  b: number;
  /** 0: always open · 1: opens in Phase II · 2: opens in Phase III */
  gate: number;
  /** Underground connection, drawn as a quadratic curve through (qx, qy). */
  tunnel?: boolean;
  qx?: number;
  qy?: number;
}

export interface Cluster {
  id: number;
  role: ClusterRole;
  disc: Disc | null;
  cx: number;
  cy: number;
  r: number;
  nodes: number[];
  keystone: number;
  mastered: boolean;
  /** Middle clusters: difficulty 0–2. */
  diff: number;
  origin?: number;
  primary?: EnemyKind;
}

export interface Adjacency {
  to: number;
  gate: number;
  edge: number;
}

export interface GameMap {
  nodes: MapNode[];
  edges: MapEdge[];
  clusters: Cluster[];
  adj: Adjacency[][];
  discs: Disc[];
}

export interface CardInstance {
  uid: number;
  id: CardId;
}

// ---- the action currently being resolved (a card part plus its targeting state) ----
export type AttackAction = AttackPart & { from: number | null; to: number | null };
export type MoveAction = Omit<MovePart, 'chain'> & { chain: boolean; from: number | null };
export type MusterAction = Omit<MusterPart, 'nodes'> & { nodes: number };
export type Action = AttackAction | MoveAction | MusterAction | WeakenPart | ShieldPart;

/** Waiting for the player to choose how many troops to move/advance. */
export interface PendingMove {
  type: 'conquer' | 'move';
  from: number;
  to: number;
  min: number;
  max: number;
  value: number;
}

export interface BattleResult {
  /** Attacker / defender dice after modifiers, sorted high to low. */
  aS: number[];
  dS: number[];
  /** Per compared pair: did the attacker win? */
  results: boolean[];
  aLoss: number;
  dLoss: number;
  aN: number;
  dN: number;
  notes: string[];
}
export interface LastBattle {
  r: BattleResult;
  from: number;
  to: number;
  /** Increments each roll so the UI can replay its animation. */
  id: number;
}

/** Choices and notices the rules wait on, shown one at a time. */
export type Prompt =
  | { type: 'phase'; title: string; text: string; color?: string }
  | { type: 'reward'; title: string; text: string; relic: RelicId | null; cards: CardId[] }
  | { type: 'shop'; node: number }
  | { type: 'gameover'; win: boolean; text: string };

export type LogClass = '' | 'sys' | 'turn' | 'good' | 'bad' | 'warn' | 'phase';
export interface LogEntry {
  msg: string;
  cls: LogClass;
  turn: number;
}

/** One-shot presentation cues, drained by the UI after each render. */
export type Effect = { type: 'flash'; node: number; kind: 'hit' | 'won' | 'lost' } | { type: 'toast'; msg: string };

export interface GameState extends GameMap {
  seed: string;
  rng: { loot: RngStream; dice: RngStream; ai: RngStream; deck: RngStream };
  phase: Phase;
  turn: number;
  entropy: number;
  nextForget: number;
  brass: number;
  reserve: number;
  incomeBonus: number;
  deck: { draw: CardInstance[]; hand: CardInstance[]; discard: CardInstance[]; played: CardInstance[] };
  uid: number;
  relics: RelicId[];
  principles: Disc[];
  /** node id → shield strength until the next player turn */
  shields: Record<number, number>;

  action: Action | null;
  actionQueue: CardPart[];
  /** uid of the card whose parts are being resolved */
  actionCard: number | null;
  actionUsed: boolean;
  pendingMove: PendingMove | null;
  lastBattle: LastBattle | null;
  selected: number | null;

  firstRollDone: boolean;
  firstConquestDone: boolean;
  removeCost: number;

  prompts: Prompt[];
  log: LogEntry[];
  effects: Effect[];
  over: 'win' | 'lose' | null;
  stats: { conquered: number; lost: number; cardsPlayed: number };
}
