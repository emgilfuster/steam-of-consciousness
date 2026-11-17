// Rendering & input
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const colorOf = (key) => (key === 'neutral' ? NEUTRAL_COLOR : key === 'curse' ? '#6b5f55' : DISCIPLINES[key].color);
const TYPE_GLYPH = { shop: '⚖', treasure: '✦', elite: '◆', keystone: '★', origin: '☼' };
const REWARD_HINT = { normal: 'card + 3 Brass', elite: 'relic + card + 5 Brass', shop: 'Bookshop (one visit)', treasure: 'relic + 6 Brass', keystone: 'relic + rare card + 8 Brass' };
const KIND_FILL = { misconception: '#5c2520', dogma: '#3d2547', confusion: '#5c4519', paradigm: '#2b1712' };
const ROLE_GLYPH = { attack: '⚄', move: '⇄', muster: '⊕', utility: '✦', curse: '✗' };

function clusterColor(cl) {
  if (cl.role === 'start') return START_CLUSTER.color;
  if (cl.role === 'center') return CENTER_CLUSTER.color;
  return DISCIPLINES[cl.disc].color;
}

// ---------------- card symbols ----------------
const tok = (cls, glyph, n, title) => `<span class="ic ${cls}" title="${title}">${glyph}${n != null ? `<b>${n}</b>` : ''}</span>`;
function partHtml(p) {
  if (p.t === 'attack') {
    const h = tok('atk', '⚄', p.rolls, `Attack: up to ${p.rolls} roll${p.rolls > 1 ? 's' : ''}`);
    const mods = [];
    if (p.die) mods.push(tok('mod', '+⚀', null, '+1 attack die'));
    if (p.hi) mods.push(tok('mod', '⇧', null, '+1 to your highest die'));
    if (p.def) mods.push(tok('mod foe', '⇩', null, "−1 to defender's highest die"));
    if (p.tie) mods.push(tok('mod', '=', null, 'You win ties'));
    return h + (mods.length ? `<div class="mods-row">${mods.join('')}</div>` : '');
  }
  if (p.t === 'move') return tok('mv', p.chain ? '⇶' : '⇄', p.n, p.chain ? `${p.n} move(s) along any chain of your nodes` : `${p.n} move(s) to a neighbouring node`);
  if (p.t === 'muster') return Array.from({ length: p.nodes || 1 }, () => tok('ms', '⊕', p.n, `Muster: deploy up to ${p.n} from Reserve onto a node`)).join('');
  if (p.t === 'weaken') return tok('wk', '✖', p.n, `A bordering enemy node loses ${p.n}`);
  if (p.t === 'shield') return tok('sh', '◈', p.n, `Shield ${p.n} of your nodes (+1 defense until next turn)`);
  return '';
}
function cardText(d) {
  if (d.unplayable) return 'Forgotten Fact — unplayable. Remove it at a Bookshop.';
  const L = d.parts.map((p) => {
    if (p.t === 'attack') return `attack with up to ${p.rolls} roll${p.rolls > 1 ? 's' : ''}${p.die ? ', +1 die' : ''}${p.hi ? ', +1 to your highest die' : ''}${p.def ? ", −1 to defender's highest" : ''}${p.tie ? ', win ties' : ''}`;
    if (p.t === 'move') return `${p.n} move${p.n > 1 ? 's' : ''}${p.chain ? ' along chains' : ''}`;
    if (p.t === 'muster') return `muster ${p.n}${p.nodes > 1 ? ` onto each of ${p.nodes} nodes` : ''}`;
    if (p.t === 'weaken') return `an enemy node loses ${p.n}`;
    if (p.t === 'shield') return `shield ${p.n} nodes`;
    return '';
  });
  if (d.draw) L.unshift(`draw ${d.draw}`);
  if (d.income) L.push(`+${d.income} income permanently; consumed`);
  return `${d.name} — ${L.join(', then ')}`;
}
function cardHtml(id, opts = {}) {
  const d = CARDS[id]; const col = colorOf(d.color);
  let body;
  if (d.unplayable) body = `<div class="part"><span class="ic curse">✗</span></div>`;
  else {
    const parts = d.parts.map((p) => `<div class="part">${partHtml(p)}</div>`);
    if (d.draw) parts.unshift(`<div class="part">${tok('dr', '❐', '+' + d.draw, `Draw ${d.draw}`)}</div>`);
    if (d.income) parts.push(`<div class="part">${tok('inc', '♦', '+' + d.income, 'Income +1 for the rest of the run')}</div>`);
    body = parts.join('<div class="then">↓</div>');
  }
  const pips = { common: '●', uncommon: '●●', rare: '●●●', starter: '', curse: '' }[d.rarity];
  return `<div class="card col-${d.color} ${opts.cls || ''}" style="--tag:${col}" title="${esc(cardText(d))}" ${opts.attrs || ''}>
    <div class="c-head"><span class="c-role">${ROLE_GLYPH[d.role]}</span><span class="c-pips">${pips}</span></div>
    <div class="c-body">${body}</div>
    ${d.exhaust ? '<div class="c-exhaust" title="Consumed when played">✕</div>' : ''}
    ${opts.key ? `<div class="c-key">${opts.key}</div>` : ''}
    ${opts.price != null ? `<div class="c-price">${opts.price} ⚙</div>` : ''}
  </div>`;
}

function gearPath(r, teeth, depth) {
  const pts = []; const seg = (Math.PI * 2) / teeth; const ri = r - depth;
  for (let k = 0; k < teeth; k++) {
    const b = k * seg;
    pts.push([ri, b], [r, b + seg * 0.12], [r, b + seg * 0.45], [ri, b + seg * 0.57]);
  }
  return 'M' + pts.map(([rr, a]) => `${(Math.cos(a) * rr).toFixed(1)},${(Math.sin(a) * rr).toFixed(1)}`).join('L') + 'Z';
}
const GEAR_SMALL = gearPath(25, 10, 4), GEAR_BIG = gearPath(34, 14, 4.5), GEAR_DIE = gearPath(20, 9, 3.5);
function dieHtml(v, cls) { return `<span class="die ${cls}"><svg viewBox="-21 -21 42 42"><path d="${GEAR_DIE}"/><circle r="12"/></svg><b>${v}</b></span>`; }

// ---------------- map ----------------
let viewBox = null;
function computeViewBox() {
  const xs = G.nodes.map((n) => n.x), ys = G.nodes.map((n) => n.y);
  const pad = 95;
  const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad - 30, x1 = Math.max(...xs) + pad, y1 = Math.max(...ys) + pad + 90;
  viewBox = `${x0} ${y0} ${x1 - x0} ${y1 - y0}`;
}

function highlightFor(n) {
  const a = G.action;
  if (!a || G.pendingMove) return '';
  if (a.t === 'attack') {
    if (a.from != null && n.owner !== 'player' && isAdjacent(a.from, n.id) && canAttackFrom(N(a.from))) return 't-atk';
    if (a.from == null && canAttackFrom(n) && neighbors(n.id).some((x) => N(x).owner !== 'player')) return 't-src';
    if (a.from == null && n.owner !== 'player' && neighbors(n.id).some((x) => canAttackFrom(N(x)))) return 't-atk';
  }
  if (a.t === 'move') {
    if (a.from != null && moveTargets(a.from, a.chain).has(n.id)) return 't-fort';
    if (a.from == null && n.owner === 'player' && n.troops >= 2 && moveTargets(n.id, a.chain).size) return 't-src';
  }
  if ((a.t === 'muster' || a.t === 'shield') && n.owner === 'player') return 't-card';
  if (a.t === 'weaken' && n.owner === 'enemy' && borderingPlayer(n.id)) return 't-card';
  return '';
}
function nodeClasses(n) {
  const c = ['node', 'own-' + n.owner];
  if (G.selected === n.id || (G.action && G.action.from === n.id)) c.push('sel');
  if (n.owner === 'enemy' && !clusterActive(clusterOf(n))) c.push('dormant');
  const h = highlightFor(n); if (h) c.push(h);
  if (G.action?.t === 'attack' && G.action.to === n.id) c.push('engaged');
  if (n.flash) c.push('flash-' + n.flash);
  if (n.shopClosed) c.push('closed');
  return c.join(' ');
}

function renderMap() {
  const svg = $('#map');
  if (!viewBox) computeViewBox();
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  let s = '';
  for (const cl of G.clusters) {
    const col = clusterColor(cl);
    const held = clusterHeld(cl);
    const locked = (cl.role === 'middle' && G.phase < 2) || (cl.role === 'center' && G.phase < 3);
    const R = cl.r + 42;
    s += `<g class="hull ${locked ? 'locked' : ''}"><circle cx="${cl.cx}" cy="${cl.cy}" r="${R}" fill="${col}" fill-opacity="${cl.role === 'middle' ? 0.10 : 0.06}" stroke="${col}" stroke-opacity="${held ? 0.95 : 0.5}" stroke-width="${held ? 4 : 2}" stroke-dasharray="${held ? '' : '7 6'}"/>`;
    const below = cl.role === 'center' || cl.cy > 100;
    const ly = below ? cl.cy + R + 22 : cl.cy - R - 12;
    const status = cl.mastered ? (held ? ' ✓' : ' (contested)') : locked ? ' ⊘' : '';
    const pips = cl.role === 'middle' ? '  ' + '●'.repeat(cl.diff + 1) : '';
    const glyph = cl.role === 'middle' ? DISCIPLINES[cl.disc].glyph + ' ' : '';
    s += `<text class="hull-label" x="${cl.cx}" y="${ly}" fill="${col}">${glyph}${esc(cl.role === 'middle' ? DISCIPLINES[cl.disc].name : clusterName(cl))}${status}</text>`;
    s += `<text class="hull-sub" x="${cl.cx}" y="${ly + 15}" fill="${col}">Synthesis +${synthesisBonus(cl)}${pips}</text></g>`;
  }
  const engagedA = G.action?.t === 'attack' ? G.action.from : null, engagedB = G.action?.t === 'attack' ? G.action.to : null;
  const focus = G.action?.from ?? G.selected;
  const mouths = new Set();
  G.edges.forEach((e) => {
    const a = N(e.a), b = N(e.b);
    const open = edgeOpen(e.gate);
    const hot = engagedA != null && ((e.a === engagedA && e.b === engagedB) || (e.b === engagedA && e.a === engagedB));
    const owned = a.owner === 'player' && b.owner === 'player';
    const lit = focus != null && (e.a === focus || e.b === focus);
    const cls = `edge ${open ? '' : 'closed'} ${e.gate ? 'bridge' : ''} ${hot ? 'hot' : ''} ${owned ? 'owned' : ''} ${e.tunnel ? 'tunnel' : ''} ${lit ? 'lit' : ''}`;
    if (e.tunnel) {
      mouths.add(e.a); mouths.add(e.b);
      const d = `M${a.x},${a.y} Q${e.qx},${e.qy} ${b.x},${b.y}`;
      s += `<g class="${cls}" data-a="${e.a}" data-b="${e.b}"><path d="${d}" class="pipe-o"/><path d="${d}" class="pipe-i"/></g>`;
    } else {
      s += `<g class="${cls}"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="pipe-o"/><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="pipe-i"/></g>`;
      if (!open) s += `<text class="lock" x="${(a.x + b.x) / 2}" y="${(a.y + b.y) / 2 + 5}">⊘</text>`;
    }
  });
  for (const n of G.nodes) {
    const cl = clusterOf(n); const col = clusterColor(cl);
    const r = n.type === 'keystone' ? 27 : n.elite ? 21 : 18;
    const fill = n.owner === 'player' ? '#1d4a43' : n.owner === 'none' ? '#3a3020' : KIND_FILL[n.kind] || '#4a2420';
    s += `<g class="${nodeClasses(n)}" data-id="${n.id}" transform="translate(${n.x},${n.y})">`;
    s += `<circle class="halo" r="${r + 10}"/>`;
    if (mouths.has(n.id)) s += `<circle class="mouth" r="${r + 5}"/>`;
    if (n.owner === 'player') s += `<path class="gear" d="${n.type === 'keystone' ? GEAR_BIG : GEAR_SMALL}" transform="scale(${(r + 6) / (n.type === 'keystone' ? 34 : 25)})"/>`;
    s += `<circle class="body" r="${r}" fill="${fill}" stroke="${col}"/>`;
    s += `<circle class="rim" r="${r - 4}"/>`;
    if (n.owner === 'none') s += `<text class="glyph-big" y="7">${TYPE_GLYPH[n.type]}</text>`;
    else s += `<text class="troops" y="6">${n.troops}</text>`;
    if (TYPE_GLYPH[n.type] && n.owner !== 'none') s += `<text class="badge" x="${r - 2}" y="${-r + 6}">${n.shopClosed ? '⊘' : TYPE_GLYPH[n.type]}</text>`;
    if (G.shields[n.id]) s += `<text class="badge shield" x="${-r + 1}" y="${-r + 6}">◈</text>`;
    if (n.wards.length && n.owner !== 'player') {
      const w = n.wards.length * 16;
      n.wards.forEach((wd, i) => {
        const D = DISCIPLINES[WARDS[wd].disc];
        s += `<text class="ward ${wardActive(n, wd) ? '' : 'off'}" x="${-w / 2 + 8 + i * 16}" y="${r + 16}" fill="${D.color}">${D.glyph}</text>`;
      });
    }
    s += `</g>`;
    n.flash = null;
  }
  svg.innerHTML = s;
}

// ---------------- panels ----------------
function renderTop() {
  const ph = G.phase;
  let goal;
  const sc = startCluster();
  const held = sc.nodes.filter((id) => N(id).owner === 'player').length;
  if (ph === 1) goal = `Phase I — Dispel the Fog <b>${held}/${sc.nodes.length}</b>`;
  else if (ph === 2) goal = `Phase II — Master two disciplines <b>${G.clusters.filter((c) => c.role === 'middle' && c.mastered).length}/2</b>`;
  else goal = `Phase III — Seize <i>The Theory of Everything</i>`;
  const found = ph >= 2 ? `<span class="stat" title="Foundations: lose every node of the Fog and the run ends">⌂ <b>${held}/${sc.nodes.length}</b></span>` : '';
  const relics = G.relics.map((r) => `<span class="relic" title="${esc(RELICS[r].name)}: ${esc(RELICS[r].text)}">${RELICS[r].glyph}</span>`).join('');
  const princ = G.principles.map((p) => `<span class="relic princ" style="color:${DISCIPLINES[p].color}" title="${esc(PRINCIPLES[p].name)}: ${esc(PRINCIPLES[p].text)}">${DISCIPLINES[p].glyph}</span>`).join('');
  $('#topbar').innerHTML = `
    <span class="goal">${goal}</span>
    <span class="stat" title="Turn">⧗ <b>${G.turn}</b></span>
    <span class="stat reserve" title="Reserve: Inquiries waiting to be Mustered onto the map. Income per turn: +${income()}">⊕ Reserve <b>${G.reserve}</b> <small>+${income()}/turn</small></span>
    <span class="stat entropy" title="Entropy rises every turn. Every 5: enemies reinforce +1 more. At ${G.nextForget}: you forget something.">♾ <b>${G.entropy}</b><small> forget@${G.nextForget}</small></span>
    <span class="stat brass" title="Brass — earned by conquering, spent at Bookshops">⚙ <b>${G.brass}</b></span>
    ${found}
    <span class="relics">${princ}${relics}</span>
    <button class="small" data-act="help">? Help</button>`;
}

function actionHint() {
  const a = G.action;
  if (!a) return '';
  if (a.t === 'attack') {
    if (a.to != null) return `<kbd>R</kbd> roll · <kbd>B</kbd> roll all · click another target to switch`;
    return a.from != null ? 'Click a highlighted enemy node to attack it (or another node of yours as source)' : 'Click an enemy node next to yours to attack it';
  }
  if (a.t === 'move') return a.from != null ? 'Click where to move to' : 'Click the node to move from';
  if (a.t === 'muster') return `Click one of your nodes to deploy ${Math.min(a.n, G.reserve)}`;
  if (a.t === 'weaken') return 'Click an enemy node bordering yours';
  if (a.t === 'shield') return 'Click one of your nodes to shield it';
  return '';
}
function renderBanner() {
  let t = '';
  if (G.over) t = '';
  else if (G.pendingMove) t = 'Choose how many Inquiries to move · <kbd>Enter</kbd> confirm';
  else if (G.action) t = actionHint() + (G.actionUsed ? ' · <kbd>Esc</kbd> done' : ' · <kbd>Esc</kbd> take card back');
  else if (G.deck.hand.some((c) => !CARDS[c.id].unplayable)) t = 'Play a card — <kbd>1</kbd>–<kbd>9</kbd> or click it';
  else t = 'Out of actions — <kbd>E</kbd> end turn';
  $('#banner').innerHTML = t;
  $('#banner').classList.toggle('hidden', !t);
}

function nodeDetails(n) {
  const cl = clusterOf(n);
  const col = clusterColor(cl);
  let h = `<div class="nd"><div class="nd-title" style="color:${col}">${TYPE_GLYPH[n.type] || '•'} ${esc(nodeLabel(n))}</div>
    <div class="nd-sub">${esc(clusterName(cl))}</div>`;
  if (n.owner === 'player') h += `<div class="nd-row own">Yours — <b>${n.troops}</b> Inquiries${G.shields[n.id] ? ' · shielded' : ''}</div>`;
  else if (n.owner === 'none') h += `<div class="nd-row">Undefended — move or attack into it to claim.</div>`;
  else {
    const K = ENEMY_KINDS[n.kind];
    h += `<div class="nd-row enemy"><b>${n.troops}</b> Doubts — <b>${K.name}</b>${n.elite ? ' (Entrenched)' : ''}</div><div class="nd-text">${K.text}${n.elite ? ' Entrenched: +1 to its highest defense die.' : ''}</div>`;
    if (!clusterActive(cl)) h += `<div class="nd-text muted">Dormant — this cluster isn't awake yet.</div>`;
    else if (cl.role === 'middle' && !clusterTouched(cl)) h += `<div class="nd-text warn">Untouched discipline — grows faster until you set foot in it.</div>`;
  }
  if (n.owner !== 'player') for (const w of n.wards) {
    const W = WARDS[w]; const D = DISCIPLINES[W.disc];
    h += `<div class="nd-text ward-line ${wardActive(n, w) ? '' : 'off'}"><span style="color:${D.color}">${D.glyph} ${W.name}</span>: ${W.text}${wardActive(n, w) ? ` <i>(${D.name})</i>` : ' — neutralized'}</div>`;
  }
  if (!n.claimed && REWARD_HINT[n.type]) h += `<div class="nd-text reward">Reward: ${REWARD_HINT[n.type]}</div>`;
  if (n.shopClosed) h += `<div class="nd-text muted">The bookshop has closed its doors.</div>`;
  if (n.type === 'keystone' && cl.role === 'middle') h += `<div class="nd-text reward">Master this cluster for ${PRINCIPLES[cl.disc].name}: ${PRINCIPLES[cl.disc].text}</div>`;
  if (n.type === 'keystone' && cl.role === 'center') h += `<div class="nd-text reward">Capture this to win.</div>`;
  return h + '</div>';
}

function battleHtml(lb) {
  const r = lb.r;
  return `<div class="dice" data-roll="${lb.id}"><div class="drow">${r.aS.map((v, i) => dieHtml(v, 'a ' + (r.results[i] === true ? 'win' : r.results[i] === false ? 'lose' : 'idle'))).join('')}</div>
    <div class="drow">${r.dS.map((v, i) => dieHtml(v, 'd ' + (r.results[i] === false ? 'win' : r.results[i] === true ? 'lose' : 'idle'))).join('')}</div></div>
    <div class="mods">You lost ${r.aLoss}, they lost ${r.dLoss}${r.notes.length ? ' · ' + r.notes.join(' · ') : ''}</div>`;
}
function queueHtml() {
  if (!G.actionQueue.length) return '';
  return `<div class="queue">then: ${G.actionQueue.map((p) => partHtml(p)).join(' ')}</div>`;
}
function actionPanel() {
  const a = G.action;
  const card = G.actionCard ? CARDS[G.actionCard.id] : null;
  const title = card ? `<span style="color:${colorOf(card.color)}">${ROLE_GLYPH[card.role]}</span> ${esc(card.name)}` : 'Action';
  let h = `<div class="panel action"><div class="p-title">${title}</div>`;
  h += `<div class="big-tok">${partHtml(a)}</div>`;
  if (a.t === 'attack') {
    if (a.to != null) {
      const from = N(a.from), to = N(a.to);
      const { aN, dN } = diceSetup(from, to, true, a);
      h += `<div class="vs"><div class="side own"><div class="ct">${from.troops}</div><div class="dn">${aN} di${aN === 1 ? 'e' : 'ce'}</div></div>
        <div class="vs-x">→</div><div class="side enemy"><div class="ct">${to.troops}</div><div class="dn">${dN} di${dN === 1 ? 'e' : 'ce'}</div></div></div>`;
    }
    if (G.lastBattle) h += battleHtml(G.lastBattle);
    h += `<div class="btns">${a.to != null ? `<button data-act="roll">Roll <kbd>R</kbd></button><button data-act="rollall">Roll all <kbd>B</kbd></button>` : ''}<button class="ghost" data-act="cancel">${G.actionUsed ? 'Stop' : 'Take back'} <kbd>Esc</kbd></button></div>`;
  } else {
    if (a.t === 'move') h += `<div class="mods">${a.n} move${a.n === 1 ? '' : 's'} left</div>`;
    if (a.t === 'muster') h += `<div class="mods">Reserve: ${G.reserve}</div>`;
    h += `<div class="btns"><button class="ghost" data-act="cancel">${G.actionUsed ? 'Done' : 'Take back'} <kbd>Esc</kbd></button></div>`;
  }
  return h + queueHtml() + '</div>';
}
function movePanel() {
  const pm = G.pendingMove;
  return `<div class="panel move"><div class="p-title">${pm.type === 'move' ? 'Move' : 'Advance'}</div>
    <div class="mv-val"><button class="small" data-act="mv-">−</button><b id="mvv">${pm.value}</b><button class="small" data-act="mv+">+</button></div>
    <input type="range" id="mvr" min="${pm.min}" max="${pm.max}" value="${pm.value}" ${pm.min === pm.max ? 'disabled' : ''}>
    <div class="btns"><button class="small ghost" data-act="mvmin">Min</button><button class="small ghost" data-act="mvmax">Max</button>
    <button data-act="mvok">Move <kbd>Enter</kbd></button>${pm.type === 'move' ? '<button class="ghost small" data-act="mvcancel">Cancel</button>' : ''}</div></div>`;
}

function renderInfo() {
  let h = '';
  if (G.pendingMove) h += movePanel();
  else if (G.action) h += actionPanel();
  else if (G.lastBattle) h += `<div class="panel"><div class="p-title">Last roll</div>${battleHtml(G.lastBattle)}</div>`;
  const show = G.hovered ?? G.selected;
  if (show != null) h += nodeDetails(N(show));
  else h += `<div class="nd muted">Hover a node for details.</div>`;
  h += `<div class="income"><div class="p-title">Income → Reserve</div>${incomeParts().map(([k, v]) => `<div class="inc"><span>${esc(k)}</span><b>+${v}</b></div>`).join('')}</div>`;
  $('#info').innerHTML = h;
  const r = $('#mvr');
  if (r) r.oninput = () => { G.pendingMove.value = +r.value; $('#mvv').textContent = r.value; };
}

function renderLog() { $('#log').innerHTML = G.log.slice(0, 40).map((l) => `<div class="l ${l.cls}">${esc(l.msg)}</div>`).join(''); }

function renderBottom() {
  const d = G.deck;
  $('#piles').innerHTML = `<button class="pile" data-act="deck-draw">Draw<b>${d.draw.length}</b></button>
    <button class="pile" data-act="deck-discard">Discard<b>${d.discard.length}</b></button>
    <button class="pile" data-act="deck-all">Deck<b>${allCards().length}</b></button>`;
  const busy = !!G.action || !!G.pendingMove;
  $('#hand').innerHTML = d.hand.map((c, i) => cardHtml(c.id, { cls: 'in-hand' + (CARDS[c.id].unplayable ? ' dead' : '') + (busy ? ' busy' : ''), attrs: `data-hand="${i}"`, key: i < 9 ? i + 1 : '' })).join('')
    || '<div class="empty">Hand empty</div>';
  $('#played').innerHTML = `<div class="pl-title">Played</div><div class="pl-cards">${d.played.map((c) => {
    const def = CARDS[c.id];
    return `<div class="mini ${G.actionCard === c ? 'active' : ''}" style="--tag:${colorOf(def.color)}" title="${esc(cardText(def))}">${ROLE_GLYPH[def.role]} ${esc(def.name)}</div>`;
  }).join('')}</div>`;
  $('#endwrap').innerHTML = `<button class="endturn" data-act="end">End Turn <kbd>E</kbd></button>`;
}

let toastTimer = null;
function renderToast() {
  const el = $('#toast');
  if (G.toast && !G.toast.shown) {
    G.toast.shown = true;
    el.textContent = G.toast.msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }
}

// ---------------- modals ----------------
function renderModal() {
  const el = $('#modal');
  const m = G.modals[0];
  if (!m) { el.className = ''; el.innerHTML = ''; return; }
  el.className = 'open';
  let h = '';
  if (m.type === 'phase') {
    h = `<div class="mbox phase" ${m.color ? `style="--accent:${m.color}"` : ''}><h2>${esc(m.title)}</h2><p>${esc(m.text).replace(/\n/g, '<br>')}</p>
      <div class="btns"><button data-act="mclose">Continue <kbd>Enter</kbd></button></div></div>`;
  } else if (m.type === 'reward') {
    h = `<div class="mbox reward"><h2>${esc(m.title)}</h2><p>${esc(m.text)}</p>`;
    if (m.relic) h += `<div class="relic-show"><span class="rg">${RELICS[m.relic].glyph}</span><div><b>${esc(RELICS[m.relic].name)}</b><br>${esc(RELICS[m.relic].text)}</div></div>`;
    if (m.cards.length) h += `<div class="choices">${m.cards.map((id, i) => cardHtml(id, { cls: 'pickable', attrs: `data-pick="${i}"`, key: i + 1 })).join('')}</div>
      <div class="btns"><button class="ghost small" data-act="deck-all">View deck <kbd>D</kbd></button><button class="ghost" data-act="mskip">Skip card <kbd>Esc</kbd></button></div>`;
    else h += `<div class="btns"><button data-act="mskip">Continue <kbd>Enter</kbd></button></div>`;
    h += '</div>';
  } else if (m.type === 'shop') {
    if (m.removing) {
      const cards = allCards().filter((c) => !G.deck.played.includes(c)).sort((a, b) => CARDS[a.id].name.localeCompare(CARDS[b.id].name));
      h = `<div class="mbox shop"><h2>Remove a card — ${removalCost()} ⚙</h2><p>Brass: <b>${G.brass}</b> ⚙</p>
        <div class="choices deckview">${cards.map((c) => cardHtml(c.id, { cls: 'pickable', attrs: `data-remove="${c.uid}"` })).join('')}</div>
        <div class="btns"><button class="ghost" data-act="shop-back">Back</button></div></div>`;
    } else {
      const node = N(m.node);
      h = `<div class="mbox shop"><h2>⚖ Bookshop</h2><p>Brass: <b>${G.brass}</b> ⚙ — one visit only: the shop closes when you leave.</p>
        <div class="choices">${node.stock.map((it, i) => it.sold ? `<div class="card sold">Sold</div>` : cardHtml(it.id, { cls: 'pickable' + (G.brass < it.price ? ' poor' : ''), attrs: `data-buy="${i}"`, price: it.price })).join('')}</div>
        <div class="btns"><button data-act="shop-remove" ${G.brass < removalCost() ? 'disabled' : ''}>Remove a card (${removalCost()} ⚙)</button>
        <button class="ghost" data-act="deck-all">View deck <kbd>D</kbd></button><button class="ghost" data-act="mclose">Leave <kbd>Esc</kbd></button></div></div>`;
    }
  } else if (m.type === 'deck') {
    const piles = { draw: G.deck.draw, discard: G.deck.discard, all: allCards() };
    const list = piles[m.which].slice().sort((a, b) => (CARDS[a.id].color + CARDS[a.id].name).localeCompare(CARDS[b.id].color + CARDS[b.id].name));
    const title = { draw: 'Draw pile (sorted)', discard: 'Discard pile', all: 'Your deck' }[m.which];
    h = `<div class="mbox"><h2>${title} — ${list.length}</h2><div class="choices deckview">${list.map((c) => cardHtml(c.id)).join('') || '<p>Empty.</p>'}</div>
      <div class="btns"><button data-act="mclose">Close <kbd>Esc</kbd></button></div></div>`;
  } else if (m.type === 'help') {
    const legend = [
      [tok('atk', '⚄', 3, ''), 'Attack: a budget of rolls (Risk dice) against enemies bordering your nodes. After a conquest you can keep going with what is left.'],
      [tok('mod', '+⚀', null, '') + tok('mod', '⇧', null, '') + tok('mod foe', '⇩', null, '') + tok('mod', '=', null, ''), 'Roll modifiers: +1 attack die · +1 your highest die · −1 their highest die · you win ties'],
      [tok('mv', '⇄', 1, ''), 'Move Inquiries to a neighbouring node of yours (or claim an undefended one)'],
      [tok('mv', '⇶', 1, ''), 'Move along any chain of your connected nodes'],
      [tok('ms', '⊕', 3, ''), 'Muster: deploy Inquiries from your Reserve onto one of your nodes'],
      [tok('wk', '✖', 2, ''), 'An enemy node bordering yours loses Doubts'],
      [tok('sh', '◈', 2, ''), 'Shield your nodes: +1 defense until your next turn'],
      [tok('dr', '❐', '+1', ''), 'Draw cards'],
      [tok('inc', '♦', '+1', ''), 'Permanent income · ✕ = the card is consumed'],
    ];
    h = `<div class="mbox help"><h2>How to play</h2>
      <p><b>Goal.</b> I: conquer the Fog. II: master 2 of the 4 disciplines (hold all their nodes). III: seize The Theory of Everything.</p>
      <p><b>Your turn.</b> Draw 5. Each card is an action. Income (nodes ÷ 2, min 4, + Synthesis for fully held clusters) flows into your <b>Reserve</b>; only Muster cards bring it onto the map. Unused cards are discarded at end of turn. Hover a card for its text.</p>
      <div class="legend">${legend.map(([i, t]) => `<div class="lg"><span class="lg-i">${i}</span><span>${t}</span></div>`).join('')}</div>
      <p><b>Colours.</b> <span style="color:${DISCIPLINES.red.color}">Red</span> force · <span style="color:${DISCIPLINES.blue.color}">Blue</span> precision & draw · <span style="color:${DISCIPLINES.yellow.color}">Yellow</span> movement & defense · <span style="color:${DISCIPLINES.green.color}">Green</span> growth.</p>
      <p><b>Battles.</b> Attacker rolls up to 3 dice (1 Inquiry stays behind), defender up to 2 (Keystones 3). Highest vs highest; ties go to the defender.</p>
      <p><b>Enemies.</b> <span style="color:#e08a7f">Misconception</span> attacks when 2+ stronger. <span style="color:#b49ad0">Dogma</span> defends +1 and feeds its neighbours. <span style="color:#d9b45a">Confusion</span> attacks whenever it outnumbers you. Untouched disciplines grow faster. Entropy rises each turn; every 8 you forget something. Dashed curves are underground tunnels.</p>
      <p><b>Keys.</b> <kbd>1-9</kbd> play · <kbd>R</kbd> roll · <kbd>B</kbd> roll all · <kbd>Esc</kbd> end/undo action · <kbd>Enter</kbd> confirm · <kbd>E</kbd> end turn · <kbd>D</kbd> deck.</p>
      <div class="btns"><button data-act="mclose">Close <kbd>Esc</kbd></button></div></div>`;
  } else if (m.type === 'gameover') {
    const mins = Math.round((Date.now() - G.startTime) / 60000);
    h = `<div class="mbox over ${m.win ? 'win' : 'lose'}"><h2>${m.win ? 'Ultimate Knowledge Attained' : 'Knowledge Lost'}</h2><p>${esc(m.text)}</p>
      <p class="stats">Turns: ${G.turn} · ~${mins} min · Conquered: ${G.stats.conquered} · Lost: ${G.stats.lost} · Disciplines: ${G.principles.map((p) => DISCIPLINES[p].name).join(', ') || 'none'} · seed ${esc(G.seed)}</p>
      <div class="btns"><button data-act="newrun">New run</button><button class="ghost" data-act="again">Retry this map</button></div></div>`;
  }
  el.innerHTML = h;
}

function closeModal() {
  const m = G.modals[0]; if (!m || m.type === 'gameover') return;
  if (m.type === 'reward' && m.relic) takeRelic(m.relic);
  if (m.type === 'shop') {
    if (m.removing) { m.removing = false; return; }
    N(m.node).shopClosed = true; log('The bookshop closes behind you.', 'sys');
  }
  G.modals.shift();
}

function render() {
  if (!G) return;
  renderTop(); renderMap(); renderBanner(); renderInfo(); renderLog(); renderBottom(); renderModal(); renderToast();
}

// ---------------- input ----------------
function onNodeClick(id) {
  if (G.over || G.modals.length || G.pendingMove) return;
  const a = G.action; const n = N(id);
  if (!a) {
    G.selected = G.selected === id ? null : id;
    if (n.owner !== 'player' && neighbors(id).some((x) => N(x).owner === 'player')) toast('Play an attack card (⚄) to attack, or a move card (⇄) to claim undefended nodes.');
    return;
  }
  if (a.t === 'attack') {
    if (n.owner === 'player') {
      if (!canAttackFrom(n)) { toast('Need 2+ Inquiries to attack from a node.'); return; }
      a.from = id; a.to = null; G.selected = id; return;
    }
    if (a.to === id) { rollOnce(); return; }
    attackTarget(id); return;
  }
  if (a.t === 'move') return moveClick(id);
  if (a.t === 'muster') return musterClick(id);
  if (a.t === 'weaken') return weakenClick(id);
  if (a.t === 'shield') return shieldClick(id);
}

function onAction(act) {
  const pm = G.pendingMove;
  switch (act) {
    case 'help': if (!G.modals.length || G.modals[0].type !== 'help') G.modals.unshift({ type: 'help' }); break;
    case 'end': endTurn(); break;
    case 'roll': rollOnce(); break;
    case 'rollall': rollAll(); break;
    case 'cancel': cancelAction(); break;
    case 'mv-': pm.value = Math.max(pm.min, pm.value - 1); break;
    case 'mv+': pm.value = Math.min(pm.max, pm.value + 1); break;
    case 'mvmin': pm.value = pm.min; break;
    case 'mvmax': pm.value = pm.max; break;
    case 'mvok': confirmMove(pm.value); break;
    case 'mvcancel': G.pendingMove = null; break;
    case 'mclose': case 'mskip': closeModal(); break;
    case 'shop-remove': G.modals[0].removing = true; break;
    case 'shop-back': G.modals[0].removing = false; break;
    case 'deck-draw': G.modals.unshift({ type: 'deck', which: 'draw' }); break;
    case 'deck-discard': G.modals.unshift({ type: 'deck', which: 'discard' }); break;
    case 'deck-all': G.modals.unshift({ type: 'deck', which: 'all' }); break;
    case 'again': startRun(G.seed); return;
    case 'newrun': startRun(RNG.randomSeed()); return;
  }
  render();
}

document.addEventListener('click', (ev) => {
  if (!G) return;
  const t = ev.target;
  const nodeEl = t.closest('.node');
  if (nodeEl) { onNodeClick(+nodeEl.dataset.id); render(); return; }
  const actEl = t.closest('[data-act]');
  if (actEl && !actEl.disabled) { onAction(actEl.dataset.act); return; }
  const handEl = t.closest('[data-hand]');
  if (handEl) { playCard(+handEl.dataset.hand); render(); return; }
  const pickEl = t.closest('[data-pick]');
  if (pickEl) { takeRewardCard(G.modals[0].cards[+pickEl.dataset.pick]); closeModal(); render(); return; }
  const buyEl = t.closest('[data-buy]');
  if (buyEl) { buyCard(G.modals[0].node, +buyEl.dataset.buy); render(); return; }
  const remEl = t.closest('[data-remove]');
  if (remEl) { if (removeCard(+remEl.dataset.remove)) G.modals[0].removing = false; render(); }
});
document.addEventListener('contextmenu', (ev) => {
  if (!G || !ev.target.closest('#map')) return;
  ev.preventDefault();
  if (G.action) cancelAction(); else G.selected = null;
  render();
});
function litTunnels(id) {
  document.querySelectorAll('.edge.tunnel.hover').forEach((e) => e.classList.remove('hover'));
  if (id == null) return;
  document.querySelectorAll(`.edge.tunnel[data-a="${id}"], .edge.tunnel[data-b="${id}"]`).forEach((e) => e.classList.add('hover'));
}
$('#map').addEventListener('mouseover', (ev) => {
  const nodeEl = ev.target.closest('.node');
  const id = nodeEl ? +nodeEl.dataset.id : null;
  if (G && id !== G.hovered) { G.hovered = id; renderInfo(); litTunnels(id); }
});
$('#map').addEventListener('mouseleave', () => { if (G) { G.hovered = null; renderInfo(); litTunnels(null); } });

document.addEventListener('keydown', (ev) => {
  if (!G || $('#app').classList.contains('hidden')) {
    if (ev.key === 'Enter' && !$('#title').classList.contains('hidden')) { ev.preventDefault(); $('#startbtn')?.click(); }
    return;
  }
  if (ev.target.tagName === 'INPUT' && ev.target.type !== 'range' && ev.target.offsetParent) return;
  const k = ev.key.toLowerCase();
  const m = G.modals[0];
  if (m) {
    if (m.type === 'reward' && m.cards.length && /^[1-3]$/.test(k)) { const id = m.cards[+k - 1]; if (id) { takeRewardCard(id); closeModal(); } }
    else if (k === 'd' && m.type !== 'deck' && m.type !== 'gameover') G.modals.unshift({ type: 'deck', which: 'all' });
    else if (k === 'escape' || k === 'enter' || k === ' ' || (k === 'd' && m.type === 'deck')) closeModal();
    ev.preventDefault(); render(); return;
  }
  if (G.pendingMove) {
    const pm = G.pendingMove;
    if (k === 'enter' || k === ' ') confirmMove(pm.value);
    else if (k === 'arrowleft' || k === 'arrowdown') pm.value = Math.max(pm.min, pm.value - 1);
    else if (k === 'arrowright' || k === 'arrowup') pm.value = Math.min(pm.max, pm.value + 1);
    else if (k === 'escape' && pm.type === 'move') G.pendingMove = null;
    ev.preventDefault(); render(); return;
  }
  if (/^[1-9]$/.test(k)) playCard(+k - 1);
  else if (k === 'r') rollOnce();
  else if (k === 'b') rollAll();
  else if (k === 'e') endTurn();
  else if (k === 'd') G.modals.unshift({ type: 'deck', which: 'all' });
  else if (k === 'h' || k === '?') G.modals.unshift({ type: 'help' });
  else if (k === 'escape') { if (G.action) cancelAction(); else G.selected = null; }
  else return;
  ev.preventDefault();
  render();
});

// ---------------- title ----------------
function showTitle() {
  G = null;
  $('#modal').className = ''; $('#modal').innerHTML = '';
  $('#app').classList.add('hidden');
  const el = $('#title'); el.classList.remove('hidden');
  const urlSeed = new URLSearchParams(location.search).get('seed');
  el.innerHTML = `<div class="tbox">
    <svg class="tgear" viewBox="-40 -40 80 80"><path d="${GEAR_BIG}"/><circle r="14"/></svg>
    <h1>Steam of Consciousness</h1>
    <div class="tsub">a deckbuilding conquest of knowledge</div>
    <p>From the Fog of Ignorance, push your Inquiries through the disciplines of natural philosophy toward the Theory of Everything.</p>
    <div class="btns"><button id="startbtn">Begin <kbd>Enter</kbd></button></div>
    <details class="seedbox" ${urlSeed ? 'open' : ''}><summary>seed</summary><input id="seedin" value="${esc(urlSeed || '')}" placeholder="random" spellcheck="false"></details>
    <div class="tfoot">Press <kbd>H</kbd> in game for help</div></div>`;
  $('#startbtn').onclick = () => startRun($('#seedin').value.trim() || RNG.randomSeed());
}
function startRun(seed) {
  document.activeElement?.blur();
  $('#modal').className = ''; $('#modal').innerHTML = '';
  $('#title').classList.add('hidden');
  $('#app').classList.remove('hidden');
  viewBox = null;
  newGame(seed);
  render();
}
showTitle();
