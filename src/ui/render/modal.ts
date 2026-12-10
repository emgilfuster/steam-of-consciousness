// The modal layer: UI overlays (help, deck) on top of rule prompts (phase, reward, shop, game over).
import { CARDS, DISCIPLINES, RELICS, type CardId } from '../../content';
import { allCards, nodeAt, removalCost, type CardInstance, type GameState, type Prompt } from '../../core';
import { $, esc } from '../dom';
import type { DeckPile, Overlay, UiState } from '../state';
import { cardHtml, tok } from '../symbols';

const byName = (a: CardInstance, b: CardInstance) => CARDS[a.id].name.localeCompare(CARDS[b.id].name);
const byColorName = (a: CardInstance, b: CardInstance) =>
  (CARDS[a.id].color + CARDS[a.id].name).localeCompare(CARDS[b.id].color + CARDS[b.id].name);

function phaseBox(p: Extract<Prompt, { type: 'phase' }>): string {
  return `<div class="mbox phase" ${p.color ? `style="--accent:${p.color}"` : ''}><h2>${esc(p.title)}</h2><p>${esc(p.text).replace(/\n/g, '<br>')}</p>
    <div class="btns"><button data-act="mclose">Continue <kbd>Enter</kbd></button></div></div>`;
}

function rewardBox(p: Extract<Prompt, { type: 'reward' }>): string {
  let h = `<div class="mbox reward"><h2>${esc(p.title)}</h2><p>${esc(p.text)}</p>`;
  if (p.relic) {
    const R = RELICS[p.relic];
    h += `<div class="relic-show"><span class="rg">${R.glyph}</span><div><b>${esc(R.name)}</b><br>${esc(R.text)}</div></div>`;
  }
  if (p.cards.length)
    h += `<div class="choices">${p.cards.map((id, i) => cardHtml(id, { cls: 'pickable', attrs: `data-pick="${i}"`, key: i + 1 })).join('')}</div>
      <div class="btns"><button class="ghost small" data-act="deck-all">View deck <kbd>D</kbd></button><button class="ghost" data-act="mskip">Skip card <kbd>Esc</kbd></button></div>`;
  else h += `<div class="btns"><button data-act="mskip">Continue <kbd>Enter</kbd></button></div>`;
  return h + '</div>';
}

function shopBox(g: GameState, ui: UiState, p: Extract<Prompt, { type: 'shop' }>): string {
  const cost = removalCost(g);
  if (ui.shopRemoving) {
    const cards = allCards(g)
      .filter((c) => !g.deck.played.includes(c))
      .sort(byName);
    return `<div class="mbox shop"><h2>Remove a card — ${cost} ⚙</h2><p>Brass: <b>${g.brass}</b> ⚙</p>
      <div class="choices deckview">${cards.map((c) => cardHtml(c.id, { cls: 'pickable', attrs: `data-remove="${c.uid}"` })).join('')}</div>
      <div class="btns"><button class="ghost" data-act="shop-back">Back</button></div></div>`;
  }
  const stock = nodeAt(g, p.node).stock ?? [];
  return `<div class="mbox shop"><h2>⚖ Bookshop</h2><p>Brass: <b>${g.brass}</b> ⚙ — one visit only: the shop closes when you leave.</p>
    <div class="choices">${stock
      .map((it, i) =>
        it.sold
          ? `<div class="card sold">Sold</div>`
          : cardHtml(it.id, {
              cls: 'pickable' + (g.brass < it.price ? ' poor' : ''),
              attrs: `data-buy="${i}"`,
              price: it.price,
            }),
      )
      .join('')}</div>
    <div class="btns"><button data-act="shop-remove" ${g.brass < cost ? 'disabled' : ''}>Remove a card (${cost} ⚙)</button>
    <button class="ghost" data-act="deck-all">View deck <kbd>D</kbd></button><button class="ghost" data-act="mclose">Leave <kbd>Esc</kbd></button></div></div>`;
}

function gameoverBox(g: GameState, ui: UiState, p: Extract<Prompt, { type: 'gameover' }>): string {
  const mins = Math.round((Date.now() - ui.startTime) / 60000);
  const discs = g.principles.map((d) => DISCIPLINES[d].name).join(', ') || 'none';
  return `<div class="mbox over ${p.win ? 'win' : 'lose'}"><h2>${p.win ? 'Ultimate Knowledge Attained' : 'Knowledge Lost'}</h2><p>${esc(p.text)}</p>
    <p class="stats">Turns: ${g.turn} · ~${mins} min · Conquered: ${g.stats.conquered} · Lost: ${g.stats.lost} · Disciplines: ${discs} · seed ${esc(g.seed)}</p>
    <div class="btns"><button data-act="newrun">New run</button><button class="ghost" data-act="again">Retry this map</button></div></div>`;
}

function deckBox(g: GameState, which: DeckPile): string {
  const piles: Record<DeckPile, CardInstance[]> = { draw: g.deck.draw, discard: g.deck.discard, all: allCards(g) };
  const list = piles[which].slice().sort(byColorName);
  const title = { draw: 'Draw pile (sorted)', discard: 'Discard pile', all: 'Your deck' }[which];
  return `<div class="mbox"><h2>${title} — ${list.length}</h2><div class="choices deckview">${list.map((c) => cardHtml(c.id as CardId)).join('') || '<p>Empty.</p>'}</div>
    <div class="btns"><button data-act="mclose">Close <kbd>Esc</kbd></button></div></div>`;
}

function helpBox(): string {
  const legend: [string, string][] = [
    [
      tok('atk', '⚄', 3, ''),
      'Attack: a budget of rolls (Risk dice) against enemies bordering your nodes. After a conquest you can keep going with what is left.',
    ],
    [
      tok('mod', '+⚀', null, '') +
        tok('mod', '⇧', null, '') +
        tok('mod foe', '⇩', null, '') +
        tok('mod', '=', null, ''),
      'Roll modifiers: +1 attack die · +1 your highest die · −1 their highest die · you win ties',
    ],
    [tok('mv', '⇄', 1, ''), 'Move Inquiries to a neighbouring node of yours (or claim an undefended one)'],
    [tok('mv', '⇶', 1, ''), 'Move along any chain of your connected nodes'],
    [tok('ms', '⊕', 3, ''), 'Muster: deploy Inquiries from your Reserve onto one of your nodes'],
    [tok('wk', '✖', 2, ''), 'An enemy node bordering yours loses Doubts'],
    [tok('sh', '◈', 2, ''), 'Shield your nodes: +1 defense until your next turn'],
    [tok('dr', '❐', '+1', ''), 'Draw cards'],
    [tok('inc', '♦', '+1', ''), 'Permanent income · ✕ = the card is consumed'],
  ];
  const D = DISCIPLINES;
  return `<div class="mbox help"><h2>How to play</h2>
    <p><b>Goal.</b> I: conquer the Fog. II: master 2 of the 4 disciplines (hold all their nodes). III: seize The Theory of Everything.</p>
    <p><b>Your turn.</b> Draw 5. Each card is an action. Income (nodes ÷ 2, min 4, + Synthesis for fully held clusters) flows into your <b>Reserve</b>; only Muster cards bring it onto the map. Unused cards are discarded at end of turn. Hover a card for its text.</p>
    <div class="legend">${legend.map(([i, t]) => `<div class="lg"><span class="lg-i">${i}</span><span>${t}</span></div>`).join('')}</div>
    <p><b>Colours.</b> <span style="color:${D.red.color}">Red</span> force · <span style="color:${D.blue.color}">Blue</span> precision & draw · <span style="color:${D.yellow.color}">Yellow</span> movement & defense · <span style="color:${D.green.color}">Green</span> growth.</p>
    <p><b>Battles.</b> Attacker rolls up to 3 dice (1 Inquiry stays behind), defender up to 2 (Keystones 3). Highest vs highest; ties go to the defender.</p>
    <p><b>Enemies.</b> <span style="color:#e08a7f">Misconception</span> attacks when 2+ stronger. <span style="color:#b49ad0">Dogma</span> defends +1 and feeds its neighbours. <span style="color:#d9b45a">Confusion</span> attacks whenever it outnumbers you. Untouched disciplines grow faster. Entropy rises each turn; every 8 you forget something. Dashed curves are underground tunnels.</p>
    <p><b>Keys.</b> <kbd>1-9</kbd> play · <kbd>R</kbd> roll · <kbd>B</kbd> roll all · <kbd>Esc</kbd> end/undo action · <kbd>Enter</kbd> confirm · <kbd>E</kbd> end turn · <kbd>D</kbd> deck.</p>
    <div class="btns"><button data-act="mclose">Close <kbd>Esc</kbd></button></div></div>`;
}

function overlayBox(g: GameState, o: Overlay): string {
  return o.type === 'help' ? helpBox() : deckBox(g, o.which);
}

function promptBox(g: GameState, ui: UiState, p: Prompt): string {
  switch (p.type) {
    case 'phase':
      return phaseBox(p);
    case 'reward':
      return rewardBox(p);
    case 'shop':
      return shopBox(g, ui, p);
    case 'gameover':
      return gameoverBox(g, ui, p);
  }
}

export function renderModal(g: GameState, ui: UiState): void {
  const el = $('#modal');
  const o = ui.overlays[0];
  const p = g.prompts[0];
  if (!o && !p) {
    clearModal();
    return;
  }
  el.className = 'open';
  el.innerHTML = o ? overlayBox(g, o) : promptBox(g, ui, p!);
}

export function clearModal(): void {
  const el = $('#modal');
  el.className = '';
  el.innerHTML = '';
}
