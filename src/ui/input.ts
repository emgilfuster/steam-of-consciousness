// Mouse and keyboard → Commands (rules) or UI-state changes (overlays, hover).
import { allCards, randomSeed } from '../core';
import type { App } from './app';
import { $ } from './dom';
import { litTunnels, renderInfo } from './render';
import type { DeckPile } from './state';

function openDeck(app: App, which: DeckPile) {
  app.ui.overlays.unshift({ type: 'deck', which });
}
function openHelp(app: App) {
  if (app.ui.overlays[0]?.type !== 'help') app.ui.overlays.unshift({ type: 'help' });
}

/** Close the top of the modal layer: an overlay, the shop's removal list, or the current prompt. */
function closeModal(app: App) {
  const { ui } = app;
  if (ui.overlays.length) {
    ui.overlays.shift();
    return app.render();
  }
  if (ui.shopRemoving) {
    ui.shopRemoving = false;
    return app.render();
  }
  app.send({ type: 'dismiss' });
}

function onAction(app: App, act: string) {
  const g = app.game!;
  const pm = g.pendingMove;
  switch (act) {
    case 'help':
      openHelp(app);
      break;
    case 'end':
      return app.send({ type: 'endTurn' });
    case 'roll':
      return app.send({ type: 'roll' });
    case 'rollall':
      return app.send({ type: 'rollAll' });
    case 'cancel':
      return app.send({ type: 'cancel' });
    case 'mv-':
      return pm && app.send({ type: 'setMoveAmount', value: pm.value - 1 });
    case 'mv+':
      return pm && app.send({ type: 'setMoveAmount', value: pm.value + 1 });
    case 'mvmin':
      return pm && app.send({ type: 'setMoveAmount', value: pm.min });
    case 'mvmax':
      return pm && app.send({ type: 'setMoveAmount', value: pm.max });
    case 'mvok':
      return app.send({ type: 'confirmMove' });
    case 'mvcancel':
      return app.send({ type: 'cancelMove' });
    case 'mclose':
    case 'mskip':
      return closeModal(app);
    case 'shop-remove':
      app.ui.shopRemoving = true;
      break;
    case 'shop-back':
      app.ui.shopRemoving = false;
      break;
    case 'deck-draw':
      openDeck(app, 'draw');
      break;
    case 'deck-discard':
      openDeck(app, 'discard');
      break;
    case 'deck-all':
      openDeck(app, 'all');
      break;
    case 'again':
      return app.startRun(g.seed);
    case 'newrun':
      return app.startRun(randomSeed());
  }
  app.render();
}

function onClick(app: App, ev: MouseEvent) {
  const g = app.game;
  if (!g) return;
  const t = ev.target as Element;
  const closest = (sel: string) => t.closest<HTMLElement>(sel);
  let el: HTMLElement | null;
  if ((el = closest('.node'))) return app.send({ type: 'clickNode', node: +el.dataset.id! });
  if ((el = closest('[data-act]'))) {
    if (!(el as HTMLButtonElement).disabled) onAction(app, el.dataset.act!);
    return;
  }
  if ((el = closest('[data-hand]'))) return app.send({ type: 'playCard', index: +el.dataset.hand! });
  if ((el = closest('[data-pick]'))) return app.send({ type: 'pickReward', index: +el.dataset.pick! });
  if ((el = closest('[data-buy]'))) return app.send({ type: 'buy', index: +el.dataset.buy! });
  if ((el = closest('[data-remove]'))) {
    const before = allCards(g).length;
    app.send({ type: 'removeCard', uid: +el.dataset.remove! });
    // leave the removal list once a card is gone
    if (allCards(g).length < before) {
      app.ui.shopRemoving = false;
      app.render();
    }
  }
}

function onKey(app: App, ev: KeyboardEvent) {
  const g = app.game;
  if (!g || $('#app').classList.contains('hidden')) {
    if (ev.key === 'Enter' && !$('#title').classList.contains('hidden')) {
      ev.preventDefault();
      document.getElementById('startbtn')?.click();
    }
    return;
  }
  const target = ev.target as HTMLInputElement;
  if (target.tagName === 'INPUT' && target.type !== 'range' && target.offsetParent) return;
  const k = ev.key.toLowerCase();

  // modal layer
  const overlay = app.ui.overlays[0];
  const prompt = g.prompts[0];
  if (overlay || prompt) {
    ev.preventDefault();
    const isDeck = overlay?.type === 'deck';
    if (!overlay && prompt?.type === 'reward' && prompt.cards.length && /^[1-3]$/.test(k))
      return app.send({ type: 'pickReward', index: +k - 1 });
    if (k === 'd' && !isDeck && prompt?.type !== 'gameover') {
      openDeck(app, 'all');
      return app.render();
    }
    if (k === 'escape' || k === 'enter' || k === ' ' || (k === 'd' && isDeck)) return closeModal(app);
    return;
  }

  // choosing how many to move
  const pm = g.pendingMove;
  if (pm) {
    ev.preventDefault();
    if (k === 'enter' || k === ' ') app.send({ type: 'confirmMove' });
    else if (k === 'arrowleft' || k === 'arrowdown') app.send({ type: 'setMoveAmount', value: pm.value - 1 });
    else if (k === 'arrowright' || k === 'arrowup') app.send({ type: 'setMoveAmount', value: pm.value + 1 });
    else if (k === 'escape') app.send({ type: 'cancelMove' });
    return;
  }

  if (/^[1-9]$/.test(k)) app.send({ type: 'playCard', index: +k - 1 });
  else if (k === 'r') app.send({ type: 'roll' });
  else if (k === 'b') app.send({ type: 'rollAll' });
  else if (k === 'e') app.send({ type: 'endTurn' });
  else if (k === 'escape') app.send({ type: 'cancel' });
  else if (k === 'd') {
    openDeck(app, 'all');
    app.render();
  } else if (k === 'h' || k === '?') {
    openHelp(app);
    app.render();
  } else return;
  ev.preventDefault();
}

export function bindInput(app: App): void {
  document.addEventListener('click', (ev) => onClick(app, ev));
  document.addEventListener('keydown', (ev) => onKey(app, ev));

  const map = $('#map');
  map.addEventListener('contextmenu', (ev) => {
    if (!app.game) return;
    ev.preventDefault();
    app.send({ type: 'cancel' });
  });
  map.addEventListener('mouseover', (ev) => {
    const g = app.game;
    if (!g) return;
    const nodeEl = (ev.target as Element).closest<HTMLElement>('.node');
    const id = nodeEl ? +nodeEl.dataset.id! : null;
    if (id !== app.ui.hovered) {
      app.ui.hovered = id;
      renderInfo(g, app.ui, app.slide);
      litTunnels(id);
    }
  });
  map.addEventListener('mouseleave', () => {
    const g = app.game;
    if (!g) return;
    app.ui.hovered = null;
    renderInfo(g, app.ui, app.slide);
    litTunnels(null);
  });
}
