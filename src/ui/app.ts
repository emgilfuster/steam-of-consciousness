// The browser front end: owns the current run and the UI state, and wires rendering to input.
import { createGame, dispatch, type Command, type GameState } from '../core';
import { $ } from './dom';
import { clearModal, renderGame } from './render';
import { createUiState, type UiState } from './state';

export interface App {
  readonly game: GameState | null;
  readonly ui: UiState;
  /** Apply a command to the game and re-render. */
  send(cmd: Command): void;
  /** Update the move amount while its slider is dragged (no re-render, so the drag continues). */
  slide(value: number): void;
  render(): void;
  startRun(seed: string): void;
  showTitle(): void;
}

export function createApp(): App {
  let game: GameState | null = null;
  let ui = createUiState();

  const app: App = {
    get game() {
      return game;
    },
    get ui() {
      return ui;
    },
    send(cmd) {
      if (!game) return;
      dispatch(game, cmd);
      if (!game.prompts.some((p) => p.type === 'shop')) ui.shopRemoving = false;
      app.render();
    },
    slide(value) {
      if (game) dispatch(game, { type: 'setMoveAmount', value });
    },
    render() {
      if (game) renderGame(game, ui, app.slide);
    },
    startRun(seed) {
      (document.activeElement as HTMLElement | null)?.blur();
      clearModal();
      $('#title').classList.add('hidden');
      $('#app').classList.remove('hidden');
      ui = createUiState();
      game = createGame(seed);
      app.render();
    },
    showTitle() {
      game = null;
      clearModal();
      $('#app').classList.add('hidden');
      $('#title').classList.remove('hidden');
    },
  };
  return app;
}
