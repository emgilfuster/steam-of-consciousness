import { DISCIPLINES, PRINCIPLES, RELICS } from '../../content';
import { income, masteredCount, nodeAt, startCluster, type GameState } from '../../core';
import { $, esc } from '../dom';

export function renderTopbar(g: GameState): void {
  const sc = startCluster(g);
  const held = sc.nodes.filter((id) => nodeAt(g, id).owner === 'player').length;
  const goal =
    g.phase === 1
      ? `Phase I — Dispel the Fog <b>${held}/${sc.nodes.length}</b>`
      : g.phase === 2
        ? `Phase II — Master two disciplines <b>${masteredCount(g)}/2</b>`
        : `Phase III — Seize <i>The Theory of Everything</i>`;
  const found =
    g.phase >= 2
      ? `<span class="stat" title="Foundations: lose every node of the Fog and the run ends">⌂ <b>${held}/${sc.nodes.length}</b></span>`
      : '';
  const relics = g.relics
    .map((r) => `<span class="relic" title="${esc(RELICS[r].name)}: ${esc(RELICS[r].text)}">${RELICS[r].glyph}</span>`)
    .join('');
  const princ = g.principles
    .map(
      (p) =>
        `<span class="relic princ" style="color:${DISCIPLINES[p].color}" title="${esc(PRINCIPLES[p].name)}: ${esc(PRINCIPLES[p].text)}">${DISCIPLINES[p].glyph}</span>`,
    )
    .join('');
  const inc = income(g);
  $('#topbar').innerHTML = `
    <span class="goal">${goal}</span>
    <span class="stat" title="Turn">⧗ <b>${g.turn}</b></span>
    <span class="stat reserve" title="Reserve: Inquiries waiting to be Mustered onto the map. Income per turn: +${inc}">⊕ Reserve <b>${g.reserve}</b> <small>+${inc}/turn</small></span>
    <span class="stat entropy" title="Entropy rises every turn. Every 5: enemies reinforce +1 more. At ${g.nextForget}: you forget something.">♾ <b>${g.entropy}</b><small> forget@${g.nextForget}</small></span>
    <span class="stat brass" title="Brass — earned by conquering, spent at Bookshops">⚙ <b>${g.brass}</b></span>
    ${found}
    <span class="relics">${princ}${relics}</span>
    <button class="small" data-act="help">? Help</button>`;
}
