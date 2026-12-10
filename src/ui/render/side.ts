// Side panel (current action, node details, income), the hint banner and the log.
import { CARDS, DISCIPLINES, ENEMY_KINDS, PRINCIPLES, WARDS } from '../../content';
import {
  clusterActive,
  clusterColor,
  clusterName,
  clusterOf,
  clusterTouched,
  diceSetup,
  incomeParts,
  nodeAt,
  nodeLabel,
  wardActive,
  type GameState,
  type LastBattle,
  type MapNode,
  type NodeType,
} from '../../core';
import { $, $maybe, esc } from '../dom';
import type { UiState } from '../state';
import { colorOf, dieHtml, partHtml, ROLE_GLYPH, TYPE_GLYPH } from '../symbols';

const REWARD_HINT: Partial<Record<NodeType, string>> = {
  normal: 'card + 3 Brass',
  elite: 'relic + card + 5 Brass',
  shop: 'Bookshop (one visit)',
  treasure: 'relic + 6 Brass',
  keystone: 'relic + rare card + 8 Brass',
};

// ---- banner ----
function actionHint(g: GameState): string {
  const a = g.action;
  if (!a) return '';
  switch (a.t) {
    case 'attack':
      if (a.to != null) return `<kbd>R</kbd> roll · <kbd>B</kbd> roll all · click another target to switch`;
      return a.from != null
        ? 'Click a highlighted enemy node to attack it (or another node of yours as source)'
        : 'Click an enemy node next to yours to attack it';
    case 'move':
      return a.from != null ? 'Click where to move to' : 'Click the node to move from';
    case 'muster':
      return `Click one of your nodes to deploy ${Math.min(a.n, g.reserve)}`;
    case 'weaken':
      return 'Click an enemy node bordering yours';
    case 'shield':
      return 'Click one of your nodes to shield it';
  }
}

export function renderBanner(g: GameState): void {
  let t = '';
  if (g.over) t = '';
  else if (g.pendingMove) t = 'Choose how many Inquiries to move · <kbd>Enter</kbd> confirm';
  else if (g.action) t = actionHint(g) + (g.actionUsed ? ' · <kbd>Esc</kbd> done' : ' · <kbd>Esc</kbd> take card back');
  else if (g.deck.hand.some((c) => !CARDS[c.id].unplayable)) t = 'Play a card — <kbd>1</kbd>–<kbd>9</kbd> or click it';
  else t = 'Out of actions — <kbd>E</kbd> end turn';
  const el = $('#banner');
  el.innerHTML = t;
  el.classList.toggle('hidden', !t);
}

// ---- info panel ----
function nodeDetails(g: GameState, n: MapNode): string {
  const cl = clusterOf(g, n);
  const col = clusterColor(cl);
  let h = `<div class="nd"><div class="nd-title" style="color:${col}">${TYPE_GLYPH[n.type] || '•'} ${esc(nodeLabel(g, n))}</div>
    <div class="nd-sub">${esc(clusterName(cl))}</div>`;
  if (n.owner === 'player')
    h += `<div class="nd-row own">Yours — <b>${n.troops}</b> Inquiries${g.shields[n.id] ? ' · shielded' : ''}</div>`;
  else if (n.owner === 'none') h += `<div class="nd-row">Undefended — move or attack into it to claim.</div>`;
  else {
    const K = ENEMY_KINDS[n.kind!];
    h += `<div class="nd-row enemy"><b>${n.troops}</b> Doubts — <b>${K.name}</b>${n.elite ? ' (Entrenched)' : ''}</div><div class="nd-text">${K.text}${n.elite ? ' Entrenched: +1 to its highest defense die.' : ''}</div>`;
    if (!clusterActive(g, cl)) h += `<div class="nd-text muted">Dormant — this cluster isn't awake yet.</div>`;
    else if (cl.role === 'middle' && !clusterTouched(g, cl))
      h += `<div class="nd-text warn">Untouched discipline — grows faster until you set foot in it.</div>`;
  }
  if (n.owner !== 'player')
    for (const w of n.wards) {
      const W = WARDS[w],
        D = DISCIPLINES[W.disc];
      const on = wardActive(g, n, w);
      h += `<div class="nd-text ward-line ${on ? '' : 'off'}"><span style="color:${D.color}">${D.glyph} ${W.name}</span>: ${W.text}${on ? ` <i>(${D.name})</i>` : ' — neutralized'}</div>`;
    }
  if (!n.claimed && REWARD_HINT[n.type]) h += `<div class="nd-text reward">Reward: ${REWARD_HINT[n.type]}</div>`;
  if (n.shopClosed) h += `<div class="nd-text muted">The bookshop has closed its doors.</div>`;
  if (n.type === 'keystone' && cl.disc)
    h += `<div class="nd-text reward">Master this cluster for ${PRINCIPLES[cl.disc].name}: ${PRINCIPLES[cl.disc].text}</div>`;
  if (n.type === 'keystone' && cl.role === 'center') h += `<div class="nd-text reward">Capture this to win.</div>`;
  return h + '</div>';
}

function battleHtml(lb: LastBattle): string {
  const r = lb.r;
  const res = (i: number, attacker: boolean) => {
    const won = r.results[i];
    if (won === undefined) return 'idle';
    return won === attacker ? 'win' : 'lose';
  };
  return `<div class="dice" data-roll="${lb.id}"><div class="drow">${r.aS.map((v, i) => dieHtml(v, 'a ' + res(i, true))).join('')}</div>
    <div class="drow">${r.dS.map((v, i) => dieHtml(v, 'd ' + res(i, false))).join('')}</div></div>
    <div class="mods">You lost ${r.aLoss}, they lost ${r.dLoss}${r.notes.length ? ' · ' + r.notes.join(' · ') : ''}</div>`;
}

function queueHtml(g: GameState): string {
  if (!g.actionQueue.length) return '';
  return `<div class="queue">then: ${g.actionQueue.map((p) => partHtml(p)).join(' ')}</div>`;
}

function actionPanel(g: GameState): string {
  const a = g.action!;
  const cardInst = g.deck.played.find((c) => c.uid === g.actionCard);
  const card = cardInst ? CARDS[cardInst.id] : null;
  const title = card
    ? `<span style="color:${colorOf(card.color)}">${ROLE_GLYPH[card.role]}</span> ${esc(card.name)}`
    : 'Action';
  let h = `<div class="panel action"><div class="p-title">${title}</div>`;
  h += `<div class="big-tok">${partHtml(a)}</div>`;
  const doneLabel = (used: string) => (g.actionUsed ? used : 'Take back');
  if (a.t === 'attack') {
    if (a.to != null && a.from != null) {
      const from = nodeAt(g, a.from),
        to = nodeAt(g, a.to);
      const { aN, dN } = diceSetup(g, from, to, true, a);
      h += `<div class="vs"><div class="side own"><div class="ct">${from.troops}</div><div class="dn">${aN} di${aN === 1 ? 'e' : 'ce'}</div></div>
        <div class="vs-x">→</div><div class="side enemy"><div class="ct">${to.troops}</div><div class="dn">${dN} di${dN === 1 ? 'e' : 'ce'}</div></div></div>`;
    }
    if (g.lastBattle) h += battleHtml(g.lastBattle);
    h += `<div class="btns">${a.to != null ? `<button data-act="roll">Roll <kbd>R</kbd></button><button data-act="rollall">Roll all <kbd>B</kbd></button>` : ''}<button class="ghost" data-act="cancel">${doneLabel('Stop')} <kbd>Esc</kbd></button></div>`;
  } else {
    if (a.t === 'move') h += `<div class="mods">${a.n} move${a.n === 1 ? '' : 's'} left</div>`;
    if (a.t === 'muster') h += `<div class="mods">Reserve: ${g.reserve}</div>`;
    h += `<div class="btns"><button class="ghost" data-act="cancel">${doneLabel('Done')} <kbd>Esc</kbd></button></div>`;
  }
  return h + queueHtml(g) + '</div>';
}

function movePanel(g: GameState): string {
  const pm = g.pendingMove!;
  return `<div class="panel move"><div class="p-title">${pm.type === 'move' ? 'Move' : 'Advance'}</div>
    <div class="mv-val"><button class="small" data-act="mv-">−</button><b id="mvv">${pm.value}</b><button class="small" data-act="mv+">+</button></div>
    <input type="range" id="mvr" min="${pm.min}" max="${pm.max}" value="${pm.value}" ${pm.min === pm.max ? 'disabled' : ''}>
    <div class="btns"><button class="small ghost" data-act="mvmin">Min</button><button class="small ghost" data-act="mvmax">Max</button>
    <button data-act="mvok">Move <kbd>Enter</kbd></button>${pm.type === 'move' ? '<button class="ghost small" data-act="mvcancel">Cancel</button>' : ''}</div></div>`;
}

/** `onSlide` is called while the move slider is dragged (without a full re-render). */
export function renderInfo(g: GameState, ui: UiState, onSlide: (value: number) => void): void {
  let h = '';
  if (g.pendingMove) h += movePanel(g);
  else if (g.action) h += actionPanel(g);
  else if (g.lastBattle)
    h += `<div class="panel"><div class="p-title">Last roll</div>${battleHtml(g.lastBattle)}</div>`;
  const show = ui.hovered ?? g.selected;
  h += show != null ? nodeDetails(g, nodeAt(g, show)) : `<div class="nd muted">Hover a node for details.</div>`;
  h += `<div class="income"><div class="p-title">Income → Reserve</div>${incomeParts(g)
    .map(([k, v]) => `<div class="inc"><span>${esc(k)}</span><b>+${v}</b></div>`)
    .join('')}</div>`;
  $('#info').innerHTML = h;
  const r = $maybe<HTMLInputElement>('#mvr');
  if (r)
    r.oninput = () => {
      onSlide(+r.value);
      $('#mvv').textContent = r.value;
    };
}

export function renderLog(g: GameState): void {
  $('#log').innerHTML = g.log
    .slice(0, 40)
    .map((l) => `<div class="l ${l.cls}">${esc(l.msg)}</div>`)
    .join('');
}
