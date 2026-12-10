// Presentation-only state. Nothing here affects the rules, so none of it belongs in GameState.

export type DeckPile = 'draw' | 'discard' | 'all';
/** Screens that sit on top of the game (and on top of rule prompts) without affecting it. */
export type Overlay = { type: 'help' } | { type: 'deck'; which: DeckPile };

export interface UiState {
  hovered: number | null;
  overlays: Overlay[];
  /** The shop prompt is showing its card-removal list. */
  shopRemoving: boolean;
  /** Wall-clock start of the run, for the game-over summary. */
  startTime: number;
  /** Computed once per run from the node positions. */
  viewBox: string | null;
}

export function createUiState(): UiState {
  return { hovered: null, overlays: [], shopRemoving: false, startTime: Date.now(), viewBox: null };
}
