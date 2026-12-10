import type { GameState } from '../../core';
import type { UiState } from '../state';
import { renderHand } from './hand';
import { renderMap, type Flashes } from './map';
import { renderModal } from './modal';
import { renderBanner, renderInfo, renderLog } from './side';
import { showToast } from './toast';
import { renderTopbar } from './topbar';

export { clearModal } from './modal';
export { litTunnels } from './map';
export { renderInfo } from './side';

/** Full re-render of the game screen. Drains the game's one-shot effects (flashes, toasts). */
export function renderGame(g: GameState, ui: UiState, onSlide: (value: number) => void): void {
  const effects = g.effects.splice(0);
  const flashes: Flashes = new Map();
  let toast: string | null = null;
  for (const e of effects) {
    if (e.type === 'flash') flashes.set(e.node, e.kind);
    else toast = e.msg;
  }
  renderTopbar(g);
  renderMap(g, ui, flashes);
  renderBanner(g);
  renderInfo(g, ui, onSlide);
  renderLog(g);
  renderHand(g);
  renderModal(g, ui);
  if (toast) showToast(toast);
}
