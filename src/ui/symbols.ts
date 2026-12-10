// Card faces, symbol tokens, gears and dice: the game's visual vocabulary as HTML strings.
import { CARDS, CURSE_COLOR, DISCIPLINES, NEUTRAL_COLOR, type CardColor, type CardDef, type CardId } from '../content';
import type { CardPart, CardRole, Rarity } from '../content';
import type { NodeType } from '../core';
import { esc } from './dom';

export const colorOf = (key: CardColor) =>
  key === 'neutral' ? NEUTRAL_COLOR : key === 'curse' ? CURSE_COLOR : DISCIPLINES[key].color;

export const ROLE_GLYPH: Record<CardRole, string> = { attack: '⚄', move: '⇄', muster: '⊕', utility: '✦', curse: '✗' };
export const TYPE_GLYPH: Partial<Record<NodeType, string>> = {
  shop: '⚖',
  treasure: '✦',
  elite: '◆',
  keystone: '★',
  origin: '☼',
};
const RARITY_PIPS: Record<Rarity, string> = { common: '●', uncommon: '●●', rare: '●●●', starter: '', curse: '' };

/** A symbol token: glyph plus optional number, with a tooltip. */
export const tok = (cls: string, glyph: string, n: number | string | null, title: string) =>
  `<span class="ic ${cls}" title="${esc(title)}">${glyph}${n != null ? `<b>${n}</b>` : ''}</span>`;

export function partHtml(p: CardPart): string {
  switch (p.t) {
    case 'attack': {
      const h = tok('atk', '⚄', p.rolls, `Attack: up to ${p.rolls} roll${p.rolls > 1 ? 's' : ''}`);
      const mods: string[] = [];
      if (p.die) mods.push(tok('mod', '+⚀', null, '+1 attack die'));
      if (p.hi) mods.push(tok('mod', '⇧', null, '+1 to your highest die'));
      if (p.def) mods.push(tok('mod foe', '⇩', null, "−1 to defender's highest die"));
      if (p.tie) mods.push(tok('mod', '=', null, 'You win ties'));
      return h + (mods.length ? `<div class="mods-row">${mods.join('')}</div>` : '');
    }
    case 'move':
      return tok(
        'mv',
        p.chain ? '⇶' : '⇄',
        p.n,
        p.chain ? `${p.n} move(s) along any chain of your nodes` : `${p.n} move(s) to a neighbouring node`,
      );
    case 'muster':
      return Array.from({ length: p.nodes || 1 }, () =>
        tok('ms', '⊕', p.n, `Muster: deploy up to ${p.n} from Reserve onto a node`),
      ).join('');
    case 'weaken':
      return tok('wk', '✖', p.n, `A bordering enemy node loses ${p.n}`);
    case 'shield':
      return tok('sh', '◈', p.n, `Shield ${p.n} of your nodes (+1 defense until next turn)`);
  }
}

/** Plain-text description of a card (used for tooltips). */
export function cardText(d: CardDef): string {
  if (d.unplayable) return 'Forgotten Fact — unplayable. Remove it at a Bookshop.';
  const L = d.parts.map((p) => {
    switch (p.t) {
      case 'attack':
        return `attack with up to ${p.rolls} roll${p.rolls > 1 ? 's' : ''}${p.die ? ', +1 die' : ''}${p.hi ? ', +1 to your highest die' : ''}${p.def ? ", −1 to defender's highest" : ''}${p.tie ? ', win ties' : ''}`;
      case 'move':
        return `${p.n} move${p.n > 1 ? 's' : ''}${p.chain ? ' along chains' : ''}`;
      case 'muster':
        return `muster ${p.n}${p.nodes && p.nodes > 1 ? ` onto each of ${p.nodes} nodes` : ''}`;
      case 'weaken':
        return `an enemy node loses ${p.n}`;
      case 'shield':
        return `shield ${p.n} nodes`;
    }
  });
  if (d.draw) L.unshift(`draw ${d.draw}`);
  if (d.income) L.push(`+${d.income} income permanently; consumed`);
  return `${d.name} — ${L.join(', then ')}`;
}

export interface CardOpts {
  cls?: string;
  attrs?: string;
  key?: number | string;
  price?: number;
}

export function cardHtml(id: CardId, opts: CardOpts = {}): string {
  const d = CARDS[id];
  let body: string;
  if (d.unplayable) body = `<div class="part"><span class="ic curse">✗</span></div>`;
  else {
    const parts = d.parts.map((p) => `<div class="part">${partHtml(p)}</div>`);
    if (d.draw) parts.unshift(`<div class="part">${tok('dr', '❐', '+' + d.draw, `Draw ${d.draw}`)}</div>`);
    if (d.income)
      parts.push(`<div class="part">${tok('inc', '♦', '+' + d.income, 'Income +1 for the rest of the run')}</div>`);
    body = parts.join('<div class="then">↓</div>');
  }
  return `<div class="card col-${d.color} ${opts.cls || ''}" style="--tag:${colorOf(d.color)}" title="${esc(cardText(d))}" ${opts.attrs || ''}>
    <div class="c-head"><span class="c-role">${ROLE_GLYPH[d.role]}</span><span class="c-pips">${RARITY_PIPS[d.rarity]}</span></div>
    <div class="c-body">${body}</div>
    ${d.exhaust ? '<div class="c-exhaust" title="Consumed when played">✕</div>' : ''}
    ${opts.key ? `<div class="c-key">${opts.key}</div>` : ''}
    ${opts.price != null ? `<div class="c-price">${opts.price} ⚙</div>` : ''}
  </div>`;
}

// ---- gears & dice ----
function gearPath(r: number, teeth: number, depth: number): string {
  const pts: [number, number][] = [];
  const seg = (Math.PI * 2) / teeth;
  const ri = r - depth;
  for (let k = 0; k < teeth; k++) {
    const b = k * seg;
    pts.push([ri, b], [r, b + seg * 0.12], [r, b + seg * 0.45], [ri, b + seg * 0.57]);
  }
  return (
    'M' + pts.map(([rr, a]) => `${(Math.cos(a) * rr).toFixed(1)},${(Math.sin(a) * rr).toFixed(1)}`).join('L') + 'Z'
  );
}
export const GEAR_SMALL = gearPath(25, 10, 4);
export const GEAR_BIG = gearPath(34, 14, 4.5);
const GEAR_DIE = gearPath(20, 9, 3.5);

export const dieHtml = (v: number, cls: string) =>
  `<span class="die ${cls}"><svg viewBox="-21 -21 42 42"><path d="${GEAR_DIE}"/><circle r="12"/></svg><b>${v}</b></span>`;
