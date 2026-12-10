// Bottom bar: piles, hand, cards played this turn, end turn.
import { CARDS } from '../../content';
import { allCards, type GameState } from '../../core';
import { $, esc } from '../dom';
import { cardHtml, cardText, colorOf, ROLE_GLYPH } from '../symbols';

export function renderHand(g: GameState): void {
  const d = g.deck;
  $('#piles').innerHTML = `<button class="pile" data-act="deck-draw">Draw<b>${d.draw.length}</b></button>
    <button class="pile" data-act="deck-discard">Discard<b>${d.discard.length}</b></button>
    <button class="pile" data-act="deck-all">Deck<b>${allCards(g).length}</b></button>`;
  const busy = !!g.action || !!g.pendingMove;
  $('#hand').innerHTML =
    d.hand
      .map((c, i) =>
        cardHtml(c.id, {
          cls: 'in-hand' + (CARDS[c.id].unplayable ? ' dead' : '') + (busy ? ' busy' : ''),
          attrs: `data-hand="${i}"`,
          key: i < 9 ? i + 1 : '',
        }),
      )
      .join('') || '<div class="empty">Hand empty</div>';
  $('#played').innerHTML = `<div class="pl-title">Played</div><div class="pl-cards">${d.played
    .map((c) => {
      const def = CARDS[c.id];
      return `<div class="mini ${g.actionCard === c.uid ? 'active' : ''}" style="--tag:${colorOf(def.color)}" title="${esc(cardText(def))}">${ROLE_GLYPH[def.role]} ${esc(def.name)}</div>`;
    })
    .join('')}</div>`;
  $('#endwrap').innerHTML = `<button class="endturn" data-act="end">End Turn <kbd>E</kbd></button>`;
}
