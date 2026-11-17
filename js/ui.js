// Rendering & input
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const TAG_INFO = {
  neutral: { name: 'General', color: '#c9a24a', glyph: '✦' },
  curse: { name: 'Curse', color: '#6b5f55', glyph: '✗' },
};
for (const [k, d] of Object.entries(DISCIPLINES)) TAG_INFO[k] = { name: d.name, color: d.color, glyph: d.glyph };
const TYPE_GLYPH = { shop: '⚖', treasure: '✦', elite: '◆', keystone: '★', origin: '☼' };
const TYPE_NAME = { normal: 'Knowledge', elite: 'Hard Problem', shop: 'Bookshop', treasure: 'Cabinet of Curiosities', keystone: 'Keystone', origin: 'Origin' };
const REWARD_HINT = { normal: 'Card pick + 2 Brass', elite: 'Relic + card pick + 4 Brass', shop: 'Shop (buy & remove cards)', treasure: 'Relic + 5 Brass', keystone: 'Relic + rare card pick + 8 Brass' };
const KIND_FILL = { misconception: '#5c2520', dogma: '#3d2547', confusion: '#5c4519', paradigm: '#2b1712' };

function clusterColor(cl) {
  if (cl.role === 'start') return START_CLUSTER.color;
  if (cl.role === 'center') return CENTER_CLUSTER.color;
  return DISCIPLINES[cl.disc].color;
}

function fxLines(fx) {
  if (!fx) return [];
  const L = [];
  if (fx.inq) L.push(`+${fx.inq} Inquir${fx.inq === 1 ? 'y' : 'ies'}`);
  if (fx.brass) L.push(`+${fx.brass} Brass`);
  if (fx.draw) L.push(`Draw ${fx.draw}`);
  if (fx.fortify) L.push(`+${fx.fortify} Fortify`);
  if (fx.entropy) L.push(`${fx.entropy > 0 ? '+' : '−'}${Math.abs(fx.entropy)} Entropy`);
  if (fx.weaken) L.push(`A bordering enemy node loses ${fx.weaken} Doubts`);
  if (fx.shield) L.push(`Shield ${fx.shield > 1 ? fx.shield + ' nodes' : 'a node'}: +1 defense`);
  if (fx.buffs) for (const [t, r] of fx.buffs) {
    const what = { hi: '+1 to your highest die', def: "−1 to defender's highest die", tie: 'you win ties', die: '+1 attack die' }[t];
    L.push(`Next ${r} roll${r > 1 ? 's' : ''}: ${what}`);
  }
  return L;
}

function cardHtml(id, opts = {}) {
  const d = CARDS[id]; const t = TAG_INFO[d.tag];
  const body = d.unplayable ? [`Unplayable.`, `<i>${esc(d.flavor)}</i>`] : fxLines(d.fx);
  return `<div class="card r-${d.rarity} ${opts.cls || ''}" style="--tag:${t.color}" ${opts.attrs || ''}>
    <div class="c-name">${esc(d.name)}</div>
    <div class="c-tag">${t.glyph} ${t.name}${d.rarity !== 'starter' && d.rarity !== 'curse' ? ` · ${d.rarity}` : ''}</div>
    <div class="c-body">${body.map((l) => `<div>${l}</div>`).join('')}</div>
    ${d.ally ? `<div class="c-ally ${opts.allyDone ? 'done' : ''}"><b>Ally:</b> ${fxLines(d.ally).join(', ')}</div>` : ''}
    ${d.scrap ? `<div class="c-scrap"><b>Scrap:</b> ${fxLines(d.scrap).join(', ')}</div>` : ''}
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

function dieHtml(v, cls, raw) {
  return `<span class="die ${cls}"><svg viewBox="-21 -21 42 42"><path d="${GEAR_DIE}"/><circle r="12"/></svg><b>${v}</b>${raw != null && raw !== v ? `<small>${raw}</small>` : ''}</span>`;
}

// ---------------- map ----------------
let viewBox = null;
function computeViewBox() {
  const xs = G.nodes.map((n) => n.x), ys = G.nodes.map((n) => n.y);
  const pad = 95;
  const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad - 55, x1 = Math.max(...xs) + pad, y1 = Math.max(...ys) + pad;
  viewBox = `${x0} ${y0} ${x1 - x0} ${y1 - y0}`;
}

function nodeClasses(n) {
  const c = ['node', 'own-' + n.owner];
  if (G.selected === n.id) c.push('sel');
  const cl = clusterOf(n);
  if (n.owner === 'enemy' && !clusterActive(cl)) c.push('dormant');
  if (G.mode?.type === 'target' && validTarget(G.mode.req, n.id)) c.push('t-card');
  else if (G.mode?.type === 'fortify' && connectedOwned(G.mode.from).has(n.id)) c.push('t-fort');
  else if (!G.mode && G.selected != null && G.pool <= 0 && n.owner !== 'player' && isAdjacent(G.selected, n.id) && canAttackFrom(N(G.selected))) c.push('t-atk');
  if (G.engage && (G.engage.to === n.id || G.engage.from === n.id)) c.push('engaged');
  if (n.flash) c.push('flash-' + n.flash);
  return c.join(' ');
}

function renderMap() {
  const svg = $('#map');
  if (!viewBox) computeViewBox();
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  let s = `<defs>
    <radialGradient id="hullg"><stop offset="0" stop-color="#fff" stop-opacity="0.10"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>`;
  // cluster hulls
  for (const cl of G.clusters) {
    const col = clusterColor(cl);
    const held = clusterHeld(cl);
    const locked = (cl.role === 'middle' && G.phase < 2) || (cl.role === 'center' && G.phase < 3);
    const R = cl.r + 42;
    s += `<g class="hull ${locked ? 'locked' : ''}">
      <circle cx="${cl.cx}" cy="${cl.cy}" r="${R}" fill="${col}" fill-opacity="0.06" stroke="${col}" stroke-opacity="${held ? 0.9 : 0.35}" stroke-width="${held ? 3 : 1.5}" stroke-dasharray="${held ? '' : '6 6'}"/>`;
    const below = cl.role === 'center' || cl.cy > 100;
    const ly = below ? cl.cy + R + 22 : cl.cy - R - 10;
    const status = cl.mastered ? (held ? ' ✓' : ' (contested)') : locked ? ' ⊘' : '';
    const stars = cl.role === 'middle' ? ' ' + '•'.repeat(cl.diff + 1) : '';
    s += `<text class="hull-label" x="${cl.cx}" y="${ly}" fill="${col}">${esc(clusterName(cl))}${status}</text>`;
    s += `<text class="hull-sub" x="${cl.cx}" y="${ly + 15}" fill="${col}">Synthesis +${synthesisBonus(cl)}${stars}</text></g>`;
  }
  // edges
  const atkFrom = G.engage ? G.engage.from : null, atkTo = G.engage ? G.engage.to : null;
  G.edges.forEach((e) => {
    const a = N(e.a), b = N(e.b);
    const open = edgeOpen(e.gate);
    const hot = (e.a === atkFrom && e.b === atkTo) || (e.b === atkFrom && e.a === atkTo);
    const owned = a.owner === 'player' && b.owner === 'player';
    s += `<g class="edge ${open ? '' : 'closed'} ${e.gate ? 'bridge' : ''} ${hot ? 'hot' : ''} ${owned ? 'owned' : ''}">
      <line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="pipe-o"/>
      <line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="pipe-i"/></g>`;
    if (!open) s += `<text class="lock" x="${(a.x + b.x) / 2}" y="${(a.y + b.y) / 2 + 5}">⊘</text>`;
  });
  // nodes
  for (const n of G.nodes) {
    const cl = clusterOf(n); const col = clusterColor(cl);
    const r = n.type === 'keystone' ? 27 : n.elite ? 21 : 18;
    const fill = n.owner === 'player' ? '#1d4a43' : n.owner === 'none' ? '#3a3020' : KIND_FILL[n.kind] || '#4a2420';
    s += `<g class="${nodeClasses(n)}" data-id="${n.id}" transform="translate(${n.x},${n.y})">`;
    s += `<circle class="halo" r="${r + 10}"/>`;
    if (n.owner === 'player') s += `<path class="gear ${n.type === 'keystone' ? 'big' : ''}" d="${n.type === 'keystone' ? GEAR_BIG : GEAR_SMALL}" transform="scale(${(r + 6) / (n.type === 'keystone' ? 34 : 25)})"/>`;
    s += `<circle class="body" r="${r}" fill="${fill}" stroke="${col}"/>`;
    s += `<circle class="rim" r="${r - 4}"/>`;
    if (n.owner === 'none') s += `<text class="glyph-big" y="7">${TYPE_GLYPH[n.type]}</text>`;
    else s += `<text class="troops" y="6">${n.troops}</text>`;
    if (TYPE_GLYPH[n.type] && n.owner !== 'none') s += `<text class="badge" x="${r - 2}" y="${-r + 6}">${TYPE_GLYPH[n.type]}</text>`;
    if (G.shields[n.id]) s += `<text class="badge shield" x="${-r + 1}" y="${-r + 6}">⛨</text>`;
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
  if (ph === 1) { const sc = startCluster(); goal = `Phase I — Dispel the Fog <b>${sc.nodes.filter((id) => N(id).owner === 'player').length}/${sc.nodes.length}</b>`; }
  else if (ph === 2) goal = `Phase II — Master two disciplines <b>${G.clusters.filter((c) => c.role === 'middle' && c.mastered).length}/2</b>`;
  else goal = `Phase III — Seize <i>The Theory of Everything</i>`;
  const sc = startCluster();
  const found = ph >= 2 ? `<span class="stat" title="Lose every node of the Fog and the run ends">⌂ Foundations <b>${sc.nodes.filter((id) => N(id).owner === 'player').length}/${sc.nodes.length}</b></span>` : '';
  const relics = G.relics.map((r) => `<span class="relic" title="${esc(RELICS[r].name)}: ${esc(RELICS[r].text)}">${RELICS[r].glyph}</span>`).join('');
  const princ = G.principles.map((p) => `<span class="relic princ" style="color:${DISCIPLINES[p].color}" title="${esc(PRINCIPLES[p].name)}: ${esc(PRINCIPLES[p].text)}">${DISCIPLINES[p].glyph}</span>`).join('');
  const nextRein = Math.floor(G.entropy / 6) + 1;
  $('#topbar').innerHTML = `
    <span class="brand">Steam of Consciousness</span>
    <span class="goal">${goal}</span>
    <span class="stat">Turn <b>${G.turn}</b></span>
    <span class="stat entropy" title="Every 6 Entropy: enemies reinforce +1 more (next at ${nextRein * 6}). At ${G.nextForget}: you forget something.">♾ Entropy <b>${G.entropy}</b><small> forget@${G.nextForget}</small></span>
    <span class="stat brass">⚙ Brass <b>${G.brass}</b></span>
    ${found}
    <span class="relics">${princ}${relics}</span>
    <span class="seed" title="Click to copy seed">seed: ${esc(G.seed)}</span>
    <button class="small" data-act="help">? Help</button>`;
}

function renderBanner() {
  let t = '';
  if (G.over) t = '';
  else if (G.mode?.type === 'target') t = `<b>${esc(G.mode.req.src)}</b>: ${G.mode.req.kind === 'weaken' ? `click an enemy node bordering yours (−${G.mode.req.n})` : 'click one of your nodes to shield it'} · <kbd>Esc</kbd> discard`;
  else if (G.mode?.type === 'fortify') t = `Fortify from <b>${esc(N(G.mode.from).name)}</b>: click a connected node of yours · <kbd>Esc</kbd> cancel`;
  else if (G.pool > 0) t = `Place <b>${G.pool}</b> Inquir${G.pool === 1 ? 'y' : 'ies'}: click your nodes · <kbd>Shift</kbd>-click places all`;
  else if (G.engage) t = `<kbd>R</kbd> roll · <kbd>B</kbd> blitz · <kbd>Esc</kbd> retreat`;
  else if (G.selected != null) t = `Click a highlighted neighbour to attack · <kbd>F</kbd> fortify · right-click a node of yours to fortify there`;
  else t = 'Select one of your nodes, or click an enemy node next to yours to attack it';
  $('#banner').innerHTML = t;
  $('#banner').classList.toggle('hidden', !t);
}

function nodeDetails(n) {
  const cl = clusterOf(n);
  const col = clusterColor(cl);
  let h = `<div class="nd"><div class="nd-title" style="color:${col}">${TYPE_GLYPH[n.type] || ''} ${esc(n.name)}</div>
    <div class="nd-sub">${esc(clusterName(cl))} · ${TYPE_NAME[n.type]}</div>`;
  if (n.owner === 'player') h += `<div class="nd-row own">Yours — <b>${n.troops}</b> Inquiries${G.shields[n.id] ? ' · shielded' : ''}</div>`;
  else if (n.owner === 'none') h += `<div class="nd-row">Undefended — move in to claim it.</div>`;
  else {
    const K = ENEMY_KINDS[n.kind];
    h += `<div class="nd-row enemy"><b>${n.troops}</b> Doubts — <b>${K.name}</b>${n.elite ? ' (Entrenched)' : ''}</div><div class="nd-text">${K.text}${n.elite ? ' Entrenched: +1 to its highest defense die.' : ''}</div>`;
    if (!clusterActive(cl)) h += `<div class="nd-text muted">Dormant — this cluster isn't awake yet.</div>`;
  }
  for (const w of n.wards) {
    if (n.owner === 'player') break;
    const W = WARDS[w]; const D = DISCIPLINES[W.disc];
    h += `<div class="nd-text ward-line ${wardActive(n, w) ? '' : 'off'}"><span style="color:${D.color}">${D.glyph} ${W.name}</span>: ${W.text}${wardActive(n, w) ? ` <i>(${D.name})</i>` : ' — neutralized'}</div>`;
  }
  if (!n.claimed && REWARD_HINT[n.type]) h += `<div class="nd-text reward">Reward: ${REWARD_HINT[n.type]}</div>`;
  if (n.type === 'keystone' && cl.role === 'middle') h += `<div class="nd-text reward">Master this cluster for: ${PRINCIPLES[cl.disc].name} — ${PRINCIPLES[cl.disc].text}</div>`;
  if (n.type === 'keystone' && cl.role === 'center') h += `<div class="nd-text reward">Capture this to win.</div>`;
  return h + '</div>';
}

function battlePanel() {
  const E = G.engage; const from = N(E.from), to = N(E.to);
  const { aN, dN, m } = diceSetup(from, to, true);
  const buffs = G.buffs.map((b) => `${({ hi: '+1 high', def: '−1 def', tie: 'ties', die: '+1 die' })[b.type]} ×${b.rolls}`).join(', ');
  let h = `<div class="panel battle"><div class="p-title">Inquiry</div>
    <div class="vs"><div class="side own"><div class="nm">${esc(from.name)}</div><div class="ct">${from.troops}</div><div class="dn">${aN} di${aN === 1 ? 'e' : 'ce'}</div></div>
    <div class="vs-x">→</div>
    <div class="side enemy"><div class="nm">${esc(to.name)}</div><div class="ct">${to.troops}</div><div class="dn">${dN} di${dN === 1 ? 'e' : 'ce'}</div></div></div>`;
  const mods = [...m.notes]; if (m.aHi) mods.push(`your high +${m.aHi}`); if (m.dHi) mods.push(`their high ${m.dHi > 0 ? '+' : ''}${m.dHi}`); if (m.tie) mods.push('you win ties');
  if (mods.length) h += `<div class="mods">${mods.join(' · ')}</div>`;
  if (buffs) h += `<div class="mods buffs">Active: ${buffs}</div>`;
  if (E.last) {
    const r = E.last;
    h += `<div class="dice" data-roll="${E.rollId}"><div class="drow">${r.aS.map((v, i) => dieHtml(v, 'a ' + (r.results[i] === true ? 'win' : r.results[i] === false ? 'lose' : 'idle'))).join('')}</div>
      <div class="drow">${r.dS.map((v, i) => dieHtml(v, 'd ' + (r.results[i] === false ? 'win' : r.results[i] === true ? 'lose' : 'idle'))).join('')}</div></div>
      <div class="mods">You lost ${r.aLoss}, they lost ${r.dLoss}</div>`;
  }
  h += E.done ? `<div class="btns"><button data-act="retreat">Done <kbd>Esc</kbd></button></div>`
    : `<div class="btns"><button data-act="roll">Roll <kbd>R</kbd></button><button data-act="blitz">Blitz <kbd>B</kbd></button><button class="ghost" data-act="retreat">Retreat <kbd>Esc</kbd></button></div>`;
  return h + '</div>';
}

function movePanel() {
  const pm = G.pendingMove; const from = N(pm.from), to = N(pm.to);
  return `<div class="panel move"><div class="p-title">${pm.type === 'fortify' ? 'Fortify' : 'Advance'}</div>
    <div class="mv">${esc(from.name)} → ${esc(to.name)}</div>
    <div class="mv-val"><button class="small" data-act="mv-">−</button><b id="mvv">${pm.value}</b><button class="small" data-act="mv+">+</button></div>
    <input type="range" id="mvr" min="${pm.min}" max="${pm.max}" value="${pm.value}" ${pm.min === pm.max ? 'disabled' : ''}>
    <div class="btns"><button class="small ghost" data-act="mvmin">Min</button><button class="small ghost" data-act="mvmax">Max</button>
    <button data-act="mvok">Move <kbd>Enter</kbd></button>${pm.type === 'fortify' ? '<button class="ghost small" data-act="mvcancel">Cancel</button>' : ''}</div></div>`;
}

function renderInfo() {
  let h = '';
  if (G.pendingMove) h += movePanel();
  else if (G.engage) h += battlePanel();
  else if (G.selected != null && N(G.selected).owner === 'player') {
    const n = N(G.selected);
    h += `<div class="panel"><div class="p-title">Selected: ${esc(n.name)}</div><div class="btns">
      <button data-act="fortify" ${G.fortifies > 0 ? '' : 'disabled'}>Fortify <kbd>F</kbd> (${G.fortifies})</button>
      ${n.type === 'shop' ? '<button data-act="shop">Open Shop</button>' : ''}</div></div>`;
  }
  const show = G.hovered ?? G.selected;
  if (show != null) h += nodeDetails(N(show));
  else h += `<div class="nd muted">Hover a node for details.</div>`;
  const parts = baseReinforcement();
  h += `<div class="income"><div class="p-title">Income per turn</div>${parts.map(([k, v]) => `<div class="inc"><span>${esc(k)}</span><b>+${v}</b></div>`).join('')}
    <div class="inc"><span>Fortify moves left</span><b>${G.fortifies}</b></div></div>`;
  $('#info').innerHTML = h;
  const r = $('#mvr');
  if (r) r.oninput = () => { G.pendingMove.value = +r.value; $('#mvv').textContent = r.value; };
}

function renderLog() {
  $('#log').innerHTML = G.log.slice(0, 40).map((l) => `<div class="l ${l.cls}">${esc(l.msg)}</div>`).join('');
}

function renderBottom() {
  const d = G.deck;
  $('#piles').innerHTML = `<button class="pile" data-act="deck-draw">Draw<b>${d.draw.length}</b></button>
    <button class="pile" data-act="deck-discard">Discard<b>${d.discard.length}</b></button>
    <button class="pile" data-act="deck-all">Deck<b>${allCards().length}</b></button>`;
  $('#hand').innerHTML = d.hand.map((c, i) => cardHtml(c.id, { cls: 'in-hand' + (CARDS[c.id].unplayable ? ' dead' : ''), attrs: `data-hand="${i}"`, key: i < 9 ? i + 1 : '' })).join('')
    || '<div class="empty">Hand empty</div>';
  $('#played').innerHTML = `<div class="pl-title">In play</div><div class="pl-cards">${d.played.map((c) => {
    const def = CARDS[c.id]; const t = TAG_INFO[def.tag];
    return `<div class="mini" style="--tag:${t.color}" title="${esc(fxLines(def.fx).join(', '))}">${t.glyph} ${esc(def.name)}${c.allyDone ? ' <span class="ally-on">ally</span>' : ''}${def.scrap ? ` <button class="small scrap" data-scrap="${c.uid}">Scrap</button>` : ''}</div>`;
  }).join('')}</div>`;
  const playable = d.hand.some((c) => !CARDS[c.id].unplayable);
  $('#endwrap').innerHTML = `<button class="small ghost playall" data-act="playall" ${playable && G.mode?.type !== 'target' ? '' : 'disabled'}>Play all <kbd>A</kbd></button><button class="endturn ${G.pool > 0 ? 'warn' : ''}" data-act="end">End Turn <kbd>E</kbd>${G.pool > 0 ? `<small>${G.pool} unplaced</small>` : ''}</button>`;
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
      <div class="btns"><button class="ghost" data-act="mskip">Skip card <kbd>Esc</kbd></button></div>`;
    else h += `<div class="btns"><button data-act="mskip">Continue <kbd>Enter</kbd></button></div>`;
    h += '</div>';
  } else if (m.type === 'shop') {
    const node = N(m.node);
    if (m.removing) {
      const cards = allCards().filter((c) => !G.deck.played.includes(c)).sort((a, b) => CARDS[a.id].name.localeCompare(CARDS[b.id].name));
      h = `<div class="mbox shop"><h2>Remove a card — ${removalCost()} ⚙</h2><p>Brass: <b>${G.brass}</b>. Choose a card to burn from your notes forever.</p>
        <div class="choices deckview">${cards.map((c) => cardHtml(c.id, { cls: 'pickable', attrs: `data-remove="${c.uid}"` })).join('')}</div>
        <div class="btns"><button class="ghost" data-act="shop-back">Back</button></div></div>`;
    } else {
      h = `<div class="mbox shop"><h2>⚖ Bookshop at ${esc(node.name)}</h2><p>Brass: <b>${G.brass}</b> ⚙ — purchased cards go to your discard pile.</p>
        <div class="choices">${node.stock.map((it, i) => it.sold ? `<div class="card sold">Sold</div>` : cardHtml(it.id, { cls: 'pickable' + (G.brass < it.price ? ' poor' : ''), attrs: `data-buy="${i}"`, price: it.price })).join('')}</div>
        <div class="btns"><button data-act="shop-remove" ${G.brass < removalCost() ? 'disabled' : ''}>Remove a card (${removalCost()} ⚙)</button><button class="ghost" data-act="mclose">Leave <kbd>Esc</kbd></button></div></div>`;
    }
  } else if (m.type === 'deck') {
    const piles = { draw: G.deck.draw, discard: G.deck.discard, all: allCards() };
    const list = piles[m.which].slice().sort((a, b) => CARDS[a.id].name.localeCompare(CARDS[b.id].name));
    const title = { draw: 'Draw pile (shown sorted)', discard: 'Discard pile', all: 'Your whole deck' }[m.which];
    h = `<div class="mbox"><h2>${title} — ${list.length}</h2><div class="choices deckview">${list.map((c) => cardHtml(c.id)).join('') || '<p>Empty.</p>'}</div>
      <div class="btns"><button data-act="mclose">Close <kbd>Esc</kbd></button></div></div>`;
  } else if (m.type === 'help') {
    h = `<div class="mbox help"><h2>How to play</h2>
      <p><b>Goal.</b> Phase I: conquer the Fog. Phase II: master 2 disciplines (hold all their nodes). Phase III: seize The Theory of Everything.</p>
      <p><b>Your turn.</b> Draw 5 cards and gain Inquiries (nodes ÷ 3, min 3, plus Synthesis for each cluster you fully hold). Play any cards — there's no energy. Place Inquiries, attack, and fortify once. Ally abilities trigger when you play two cards of the same discipline in one turn. Scrap removes a card from your deck for a one-time bonus.</p>
      <p><b>Battles (Risk rules).</b> Attacker rolls up to 3 dice (needs 1 Inquiry left behind), defender up to 2 (Keystones 3). Highest vs highest; ties go to the defender. Each loss removes one unit.</p>
      <p><b>Enemies.</b> <span style="color:#d98a7f">Misconception</span> attacks when 3+ stronger. <span style="color:#b49ad0">Dogma</span> defends +1, never attacks. <span style="color:#d9b45a">Confusion</span> attacks when it outnumbers you. Keystones (★) defend with 3 dice. Dormant clusters don't act until their phase.</p>
      <p><b>Entropy</b> rises each turn; enemies grow faster, and every 8 you forget something (a dead card). Shops (⚖) let you remove cards.</p>
      <p><b>Keys.</b> <kbd>1-9</kbd> play card · <kbd>A</kbd> play all · <kbd>R</kbd> roll · <kbd>B</kbd> blitz · <kbd>F</kbd> fortify · <kbd>E</kbd> end turn · <kbd>D</kbd> deck · <kbd>Esc</kbd> cancel · <kbd>Shift</kbd>-click place all · right-click own node: fortify to it.</p>
      <div class="btns"><button data-act="mclose">Close <kbd>Esc</kbd></button></div></div>`;
  } else if (m.type === 'gameover') {
    const mins = Math.round((Date.now() - G.startTime) / 60000);
    h = `<div class="mbox over ${m.win ? 'win' : 'lose'}"><h2>${m.win ? 'Ultimate Knowledge Attained' : 'Knowledge Lost'}</h2><p>${esc(m.text)}</p>
      <p class="stats">Turns: ${G.turn} · Time: ~${mins} min · Nodes conquered: ${G.stats.conquered} · Nodes lost: ${G.stats.lost} · Disciplines: ${G.principles.map((p) => DISCIPLINES[p].name).join(', ') || 'none'}</p>
      <div class="btns"><button data-act="again">Retry this seed</button><button data-act="newrun">New seed</button></div></div>`;
  }
  el.innerHTML = h;
}

function closeModal() {
  const m = G.modals[0]; if (!m || m.type === 'gameover') return;
  if (m.type === 'reward' && m.relic) takeRelic(m.relic);
  G.modals.shift();
}

// ---------------- render all ----------------
function render() {
  if (!G) return;
  renderTop(); renderMap(); renderBanner(); renderInfo(); renderLog(); renderBottom(); renderModal(); renderToast();
}

// ---------------- input ----------------
function onNodeClick(id, ev) {
  if (G.over || G.modals.length || G.pendingMove) return;
  const n = N(id);
  if (G.mode?.type === 'target') { applyTarget(id); return; }
  if (G.mode?.type === 'fortify') {
    if (id === G.mode.from) { G.mode = null; return; }
    if (connectedOwned(G.mode.from).has(id)) { requestFortify(G.mode.from, id); return; }
    G.mode = null;
  }
  if (n.owner === 'player') {
    if (G.pool > 0) { placeInquiries(id, ev.shiftKey ? G.pool : 1); return; }
    if (G.engage && G.engage.from === id) return;
    G.engage = null;
    G.selected = G.selected === id ? null : id;
    return;
  }
  if (G.pool > 0) { toast('Place your Inquiries first (Shift-click a node to place all).'); return; }
  if (G.engage && G.engage.to === id && !G.engage.done) { rollOnce(); return; }
  let from = G.selected;
  if (from == null || !isAdjacent(from, id) || !canAttackFrom(N(from))) {
    const cands = neighbors(id).map(N).filter((x) => canAttackFrom(x));
    if (!cands.length) {
      const any = neighbors(id).some((x) => N(x).owner === 'player');
      toast(any ? 'You need 2+ Inquiries on a neighbouring node to attack.' : (G.adj[id].some((e) => !edgeOpen(e.gate) && N(e.to).owner === 'player') ? 'That gate is still sealed.' : 'Not adjacent to any of your nodes.'));
      return;
    }
    from = cands.reduce((m, x) => (x.troops > m.troops ? x : m)).id;
  }
  beginEngage(from, id);
}

function onNodeRightClick(id) {
  if (G.over || G.modals.length || G.pendingMove) return;
  if (G.selected != null && N(id).owner === 'player' && id !== G.selected && connectedOwned(G.selected).has(id)) {
    if (G.fortifies <= 0) { toast('No fortify moves left this turn.'); return; }
    if (N(G.selected).troops < 2) { toast('Need 2+ Inquiries to fortify from.'); return; }
    requestFortify(G.selected, id);
  } else { G.selected = null; G.engage = null; G.mode = null; }
}

function onAction(act, el) {
  const pm = G.pendingMove;
  switch (act) {
    case 'help': if (!G.modals.length || G.modals[0].type !== 'help') G.modals.unshift({ type: 'help' }); break;
    case 'end': endTurn(); break;
    case 'playall': playAll(); break;
    case 'roll': rollOnce(); break;
    case 'blitz': blitz(); break;
    case 'retreat': retreat(); break;
    case 'fortify': if (G.selected != null) beginFortify(G.selected); break;
    case 'shop': G.modals.push({ type: 'shop', node: G.selected }); break;
    case 'mv-': pm.value = Math.max(pm.min, pm.value - 1); break;
    case 'mv+': pm.value = Math.min(pm.max, pm.value + 1); break;
    case 'mvmin': pm.value = pm.min; break;
    case 'mvmax': pm.value = pm.max; break;
    case 'mvok': confirmMove(pm.value); break;
    case 'mvcancel': cancelMove(); break;
    case 'mclose': closeModal(); break;
    case 'mskip': closeModal(); break;
    case 'shop-remove': G.modals[0].removing = true; break;
    case 'shop-back': G.modals[0].removing = false; break;
    case 'deck-draw': G.modals.push({ type: 'deck', which: 'draw' }); break;
    case 'deck-discard': G.modals.push({ type: 'deck', which: 'discard' }); break;
    case 'deck-all': G.modals.push({ type: 'deck', which: 'all' }); break;
    case 'again': startRun(G.seed); return;
    case 'newrun': showTitle(); return;
  }
  render();
}

document.addEventListener('click', (ev) => {
  if (!G) return;
  const t = ev.target;
  const nodeEl = t.closest('.node');
  if (nodeEl) { onNodeClick(+nodeEl.dataset.id, ev); render(); return; }
  const actEl = t.closest('[data-act]');
  if (actEl && !actEl.disabled) { onAction(actEl.dataset.act, actEl); return; }
  const handEl = t.closest('[data-hand]');
  if (handEl) { playCard(+handEl.dataset.hand); render(); return; }
  const scrapEl = t.closest('[data-scrap]');
  if (scrapEl) { scrapCard(+scrapEl.dataset.scrap); render(); return; }
  const pickEl = t.closest('[data-pick]');
  if (pickEl) { takeRewardCard(G.modals[0].cards[+pickEl.dataset.pick]); closeModal(); render(); return; }
  const buyEl = t.closest('[data-buy]');
  if (buyEl) { buyCard(G.modals[0].node, +buyEl.dataset.buy); render(); return; }
  const remEl = t.closest('[data-remove]');
  if (remEl) { if (removeCard(+remEl.dataset.remove)) G.modals[0].removing = false; render(); return; }
  if (t.closest('.seed')) { navigator.clipboard?.writeText(G.seed); toast('Seed copied.'); render(); }
});
document.addEventListener('contextmenu', (ev) => {
  if (!G || !ev.target.closest('#map')) return;
  ev.preventDefault();
  const nodeEl = ev.target.closest('.node');
  if (nodeEl) onNodeRightClick(+nodeEl.dataset.id); else { G.selected = null; G.engage = null; if (G.mode?.type === 'fortify') G.mode = null; }
  render();
});
$('#map').addEventListener('mouseover', (ev) => {
  const nodeEl = ev.target.closest('.node');
  const id = nodeEl ? +nodeEl.dataset.id : null;
  if (G && id !== G.hovered) { G.hovered = id; renderInfo(); }
});
$('#map').addEventListener('mouseleave', () => { if (G) { G.hovered = null; renderInfo(); } });

document.addEventListener('keydown', (ev) => {
  if (!G || $('#app').classList.contains('hidden')) {
    if (ev.key === 'Enter' && !$('#title').classList.contains('hidden')) $('#startbtn')?.click();
    return;
  }
  if (ev.target.tagName === 'INPUT' && ev.target.type !== 'range' && ev.target.offsetParent) return;
  if (ev.target.tagName === 'BUTTON' && (ev.key === 'Enter' || ev.key === ' ')) ev.preventDefault();
  const k = ev.key.toLowerCase();
  const m = G.modals[0];
  if (m) {
    if (m.type === 'reward' && m.cards.length && /^[1-3]$/.test(k)) { const id = m.cards[+k - 1]; if (id) { takeRewardCard(id); closeModal(); } }
    else if (k === 'escape' || k === 'enter' || k === ' ') { if (m.type === 'shop' && m.removing) m.removing = false; else closeModal(); }
    else if (k === 'd' && m.type === 'deck') closeModal();
    ev.preventDefault(); render(); return;
  }
  if (G.pendingMove) {
    const pm = G.pendingMove;
    if (k === 'enter' || k === ' ') confirmMove(pm.value);
    else if (k === 'arrowleft' || k === 'arrowdown') pm.value = Math.max(pm.min, pm.value - 1);
    else if (k === 'arrowright' || k === 'arrowup') pm.value = Math.min(pm.max, pm.value + 1);
    else if (k === 'escape') cancelMove();
    ev.preventDefault(); render(); return;
  }
  if (/^[1-9]$/.test(k)) playCard(+k - 1);
  else if (k === 'a') playAll();
  else if (k === 'r') rollOnce();
  else if (k === 'b') blitz();
  else if (k === 'e') endTurn();
  else if (k === 'f') { if (G.selected != null) beginFortify(G.selected); }
  else if (k === 'd') G.modals.push({ type: 'deck', which: 'all' });
  else if (k === 'h' || k === '?') G.modals.unshift({ type: 'help' });
  else if (k === 'escape') {
    if (G.mode?.type === 'target') cancelTargeting();
    else if (G.mode) G.mode = null;
    else if (G.engage) G.engage = null;
    else G.selected = null;
  } else return;
  ev.preventDefault();
  render();
});

// ---------------- title ----------------
function showTitle() {
  G = null; // drop the finished run so its game-over modal can't sit on top of the title screen
  $('#modal').className = ''; $('#modal').innerHTML = '';
  $('#app').classList.add('hidden');
  const el = $('#title'); el.classList.remove('hidden');
  const params = new URLSearchParams(location.search);
  const seed = params.get('seed') || RNG.randomSeed();
  el.innerHTML = `<div class="tbox">
    <svg class="tgear" viewBox="-40 -40 80 80"><path d="${GEAR_BIG}"/><circle r="14"/></svg>
    <h1>Steam of Consciousness</h1>
    <div class="tsub">a deckbuilding conquest of knowledge</div>
    <p>From the Fog of Ignorance, push your Inquiries through the disciplines of natural philosophy toward the Theory of Everything.</p>
    <label>Seed <input id="seedin" value="${esc(seed)}" spellcheck="false"></label>
    <div class="btns"><button id="reroll" class="ghost">⟳ Random seed</button><button id="startbtn">Begin <kbd>Enter</kbd></button></div>
    <div class="tfoot">Mouse + a few hotkeys · press <kbd>H</kbd> in game for help</div></div>`;
  $('#reroll').onclick = () => { $('#seedin').value = RNG.randomSeed(); };
  $('#startbtn').onclick = () => startRun($('#seedin').value.trim() || RNG.randomSeed());
}
function startRun(seed) {
  document.activeElement?.blur();
  $('#title').classList.add('hidden');
  $('#app').classList.remove('hidden');
  viewBox = null;
  newGame(seed);
  render();
}
showTitle();
