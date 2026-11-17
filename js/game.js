// Core game state & rules
let G = null;
const BASE_HAND = 5;

const has = (relic) => G.relics.includes(relic);
const hasP = (disc) => G.principles.includes(disc);
const N = (id) => G.nodes[id];
const clusterOf = (node) => G.clusters[node.cluster];
const startCluster = () => G.clusters.find((c) => c.role === 'start');
const centerCluster = () => G.clusters.find((c) => c.role === 'center');

function log(msg, cls = '') { G.log.unshift({ msg, cls, turn: G.turn }); if (G.log.length > 80) G.log.pop(); }
function toast(msg) { G.toast = { msg }; }

const TYPE_NAME = { normal: 'Knowledge', elite: 'Hard Problem', shop: 'Bookshop', treasure: 'Cabinet of Curiosities', keystone: 'Keystone', origin: 'Curiosity' };
function clusterName(cl) {
  if (cl.role === 'start') return START_CLUSTER.name;
  if (cl.role === 'center') return CENTER_CLUSTER.name;
  return DISCIPLINES[cl.disc].cluster;
}
function clusterShort(cl) {
  if (cl.role === 'start') return 'the Fog';
  if (cl.role === 'center') return 'the Synthesis';
  return DISCIPLINES[cl.disc].name;
}
function nodeLabel(n) {
  const cl = clusterOf(n);
  if (n.type === 'keystone') return cl.role === 'start' ? START_CLUSTER.keystone : cl.role === 'center' ? CENTER_CLUSTER.keystone : DISCIPLINES[cl.disc].keystone;
  if (n.type === 'origin') return 'Curiosity';
  return `${TYPE_NAME[n.type]} in ${clusterShort(cl)}`;
}

function newGame(seed) {
  const map = generateMap(RNG.make(seed + ':map'));
  G = {
    seed, ...map,
    rLoot: RNG.make(seed + ':loot'), rDice: RNG.make(seed + ':dice'), rAi: RNG.make(seed + ':ai'), rDeck: RNG.make(seed + ':deck'),
    phase: 1, turn: 0, entropy: 0, nextForget: 8, brass: 0, reserve: 2, incomeBonus: 0,
    deck: { draw: [], hand: [], discard: [], played: [] }, uid: 1,
    relics: [], principles: [], shields: {},
    action: null, actionQueue: [], actionCard: null, actionUsed: false, lastBattle: null,
    firstRollDone: false, firstConquestDone: false,
    removeCost: 5, selected: null, hovered: null, pendingMove: null,
    modals: [], log: [], over: null, startTime: Date.now(),
    stats: { conquered: 0, lost: 0, cardsPlayed: 0 },
  };
  const starter = [...Array(3).fill('probe'), ...Array(2).fill('assault'), ...Array(2).fill('relocate'), ...Array(3).fill('muster')];
  G.deck.draw = G.rDeck.shuffle(starter.map(makeCard));
  log('You awaken in the Fog of Ignorance, armed only with Curiosity.', 'sys');
  startTurn();
  G.modals.push({ type: 'phase', title: 'Phase I — Dispel Ignorance',
    text: 'Conquer every node of the Fog of Ignorance.\n\nYour cards are your actions: attack, move, and Muster (deploy Inquiries from your Reserve). Income flows into your Reserve every turn — it only reaches the map through Muster cards.' });
}

function makeCard(id) { return { uid: G.uid++, id }; }
function cardDef(c) { return CARDS[c.id]; }

// ---------- graph helpers ----------
function edgeOpen(gate) { return !gate || G.phase > gate; }
function neighbors(id, openOnly = true) { return G.adj[id].filter((e) => !openOnly || edgeOpen(e.gate)).map((e) => e.to); }
function isAdjacent(a, b) { return neighbors(a).includes(b); }
function playerNodes() { return G.nodes.filter((n) => n.owner === 'player'); }
function borderingPlayer(id) { return neighbors(id).some((x) => N(x).owner === 'player'); }
function connectedOwned(from) {
  const seen = new Set([from]); const q = [from];
  while (q.length) { const c = q.shift(); for (const n of neighbors(c)) if (!seen.has(n) && N(n).owner === 'player') { seen.add(n); q.push(n); } }
  seen.delete(from); return seen;
}
function clusterActive(cl) {
  if (!cl.nodes.some((id) => N(id).owner === 'enemy')) return false;
  if (cl.role === 'start') return true;
  if (cl.role === 'middle') return G.phase >= 2;
  return G.phase >= 3;
}
function clusterHeld(cl) { return cl.nodes.every((id) => N(id).owner === 'player'); }
function clusterTouched(cl) { return cl.nodes.some((id) => N(id).owner === 'player'); }
function wardActive(node, w) { return node.wards.includes(w) && !hasP(WARDS[w].disc); }

// ---------- income & turn flow ----------
function synthesisBonus(cl) { return ({ start: 3, middle: 4, center: 6 }[cl.role]) + (has('orrery') ? 1 : 0); }
function incomeParts() {
  const parts = [];
  parts.push(['Territory (nodes ÷ 2)', Math.max(4, Math.floor(playerNodes().length / 2))]);
  for (const cl of G.clusters) if (clusterHeld(cl)) parts.push([`Synthesis: ${clusterShort(cl)}`, synthesisBonus(cl)]);
  if (has('astrolabe')) parts.push(['Brass Astrolabe', 1]);
  if (hasP('red')) parts.push(['Laws of Heat', 2]);
  if (G.incomeBonus) parts.push(["Philosopher's Stone", G.incomeBonus]);
  return parts;
}
function income() { return incomeParts().reduce((s, p) => s + p[1], 0); }
function handSize() { return BASE_HAND + (has('diff_engine') ? 1 : 0); }

function startTurn() {
  G.turn++;
  const inc = income();
  G.reserve += inc;
  G.shields = {};
  G.firstRollDone = false; G.firstConquestDone = false;
  G.action = null; G.actionQueue = []; G.actionCard = null; G.selected = null; G.lastBattle = null;
  drawCards(handSize());
  log(`— Turn ${G.turn} — +${inc} to Reserve (${G.reserve}).`, 'turn');
}

function drawCards(n) {
  for (let i = 0; i < n; i++) {
    if (!G.deck.draw.length) {
      if (!G.deck.discard.length) return;
      G.deck.draw = G.rDeck.shuffle(G.deck.discard); G.deck.discard = [];
    }
    G.deck.hand.push(G.deck.draw.pop());
  }
}

function endTurn() {
  if (G.over || G.pendingMove || G.modals.length) return;
  if (G.action) finishActionQueue();
  G.deck.discard.push(...G.deck.hand, ...G.deck.played);
  G.deck.hand = []; G.deck.played = [];
  G.selected = null; G.lastBattle = null;
  enemyTurn();
  if (checkLoss()) return;
  if (!has('chronometer') || G.turn % 2 === 0) G.entropy++;
  if (G.entropy >= G.nextForget) {
    G.nextForget += 8;
    G.deck.discard.push(makeCard('forgotten'));
    log('Entropy takes its toll: you forget something. A Forgotten Fact enters your deck.', 'bad');
    toast('You forgot something… (Forgotten Fact added to your deck)');
  }
  startTurn();
}

function checkLoss() {
  if (G.phase === 1 && playerNodes().length === 0) { gameOver(false, 'Curiosity has been snuffed out by the Fog.'); return true; }
  if (G.phase >= 2 && !clusterTouched(startCluster())) {
    gameOver(false, 'Your Foundations have crumbled. Without them, all knowledge is lost.'); return true;
  }
  return false;
}
function gameOver(win, text) { G.over = win ? 'win' : 'lose'; G.modals = [{ type: 'gameover', win, text }]; }

// ---------- cards → actions ----------
function canPlay() { return !G.over && !G.pendingMove && !G.modals.length && !G.action; }
function playCard(handIdx) {
  if (G.action) { toast('Finish the current action first (Esc ends it).'); return; }
  if (!canPlay()) return;
  const card = G.deck.hand[handIdx]; if (!card) return;
  const def = cardDef(card);
  if (def.unplayable) { toast('A Forgotten Fact. Unplayable — remove it at a Bookshop.'); return; }
  if (!def.draw && !def.income && def.parts.length && !def.parts.some((p) => actionPossible(prepareAction(p)))) {
    toast(def.parts[0].t === 'muster' ? 'Your Reserve is empty.' : 'Nothing to do with that card right now.'); return;
  }
  G.deck.hand.splice(handIdx, 1);
  if (!def.exhaust) G.deck.played.push(card);
  G.stats.cardsPlayed++;
  if (def.draw) drawCards(def.draw);
  if (def.income) { G.incomeBonus += def.income; log(`${def.name}: +${def.income} income for the rest of the run (card consumed).`, 'good'); }
  G.lastBattle = null;
  G.actionCard = card; G.actionUsed = false;
  G.actionQueue = def.parts.map((p) => ({ ...p }));
  nextAction();
}

function prepareAction(p) {
  const a = { ...p };
  if (a.t === 'attack') { a.rolls += has('bellows') ? 1 : 0; a.from = null; a.to = null; }
  if (a.t === 'move') { a.n += has('tubes') ? 1 : 0; a.chain = a.chain || hasP('yellow'); a.from = null; }
  if (a.t === 'muster') { a.n += (has('lab_book') ? 1 : 0) + (hasP('green') ? 1 : 0); a.nodes = a.nodes || 1; }
  if (a.t === 'weaken') a.n += has('galvanometer') ? 1 : 0;
  return a;
}
function actionPossible(a) {
  const mine = playerNodes();
  if (a.t === 'attack') return mine.some((n) => n.troops >= 2 && neighbors(n.id).some((x) => N(x).owner !== 'player'));
  if (a.t === 'move') return mine.some((n) => n.troops >= 2 && moveTargets(n.id, a.chain).size);
  if (a.t === 'muster') return G.reserve > 0;
  if (a.t === 'weaken') return G.nodes.some((n) => n.owner === 'enemy' && borderingPlayer(n.id));
  if (a.t === 'shield') return mine.length > 0;
  return false;
}
const ACTION_NAME = { attack: 'attack', move: 'move', muster: 'Muster', weaken: 'weaken', shield: 'shield' };
function nextAction() {
  G.action = null;
  while (G.actionQueue.length) {
    const a = prepareAction(G.actionQueue.shift());
    if (actionPossible(a)) {
      G.action = a;
      // convenience: if the selected node is a valid source, use it
      if ((a.t === 'attack' || a.t === 'move') && G.selected != null && N(G.selected).owner === 'player' && N(G.selected).troops >= 2) a.from = G.selected;
      return;
    }
    log(a.t === 'muster' ? 'Muster: your Reserve is empty.' : `No valid ${ACTION_NAME[a.t]} available — skipped.`, 'bad');
  }
  G.actionCard = null;
}
// Esc: end the current action. If nothing was done with the card yet, it returns to your hand.
function cancelAction() {
  if (!G.action || G.pendingMove) return;
  const card = G.actionCard; const def = card && cardDef(card);
  if (!G.actionUsed && card && !def.draw && !def.income && def.parts.length && G.actionQueue.length === def.parts.length - 1) {
    const i = G.deck.played.indexOf(card);
    if (i >= 0) { G.deck.played.splice(i, 1); G.deck.hand.push(card); G.stats.cardsPlayed--; }
    G.action = null; G.actionQueue = []; G.actionCard = null;
    return;
  }
  G.action = null; nextAction();
}
function finishActionQueue() { G.action = null; G.actionQueue = []; G.actionCard = null; }
function useAction() { G.actionUsed = true; }

// --- attack ---
function canAttackFrom(n) { return n.owner === 'player' && n.troops >= 2; }
function attackSourceFor(targetId) {
  const a = G.action;
  if (a.from != null && isAdjacent(a.from, targetId) && canAttackFrom(N(a.from))) return a.from;
  const cands = neighbors(targetId).map(N).filter(canAttackFrom);
  return cands.length ? cands.reduce((m, x) => (x.troops > m.troops ? x : m)).id : null;
}
function attackTarget(targetId) {
  const a = G.action; const to = N(targetId);
  if (to.owner === 'player') return;
  const from = attackSourceFor(targetId);
  if (from == null) { toast('You need a neighbouring node with 2+ Inquiries.'); return; }
  a.from = from; G.selected = from;
  if (to.owner === 'none') {
    G.pendingMove = { type: 'conquer', from, to: targetId, min: 1, max: N(from).troops - 1, value: N(from).troops - 1 };
    useAction();
    return;
  }
  a.to = targetId;
}
function diceSetup(att, def, playerAttacking, a) {
  let aN = Math.min(3, att.troops - 1);
  let dN = def.type === 'keystone' ? 3 : 2;
  const m = { aHi: 0, dHi: 0, tie: false, reroll1: false, volatile: false, notes: [] };
  if (playerAttacking) {
    if (a) { aN += a.die || 0; m.aHi += a.hi || 0; m.dHi -= a.def || 0; m.tie = !!a.tie; }
    if (has('leyden') && !G.firstRollDone) { m.aHi++; m.notes.push('Leyden Jar +1'); }
    if (hasP('blue')) m.reroll1 = true;
    if (wardActive(def, 'obscured')) { aN--; m.notes.push('Obscured −1 die'); }
    if (wardActive(def, 'ironclad')) { m.dHi++; m.notes.push('Ironclad +1'); }
    if (wardActive(def, 'volatile')) { m.volatile = true; m.notes.push('Volatile'); }
    if (def.kind === 'dogma') { m.dHi++; m.notes.push('Dogma +1'); }
    if (def.elite) { m.dHi++; m.notes.push('Entrenched +1'); }
  } else {
    if (G.shields[def.id]) { m.dHi += G.shields[def.id]; m.notes.push('Shield'); }
    if (has('ballast') && def.troops >= 4) { m.dHi++; m.notes.push('Ballast'); }
  }
  aN = Math.max(1, aN);
  dN = Math.min(dN, def.troops);
  return { aN, dN, m };
}
function rollDice(rng, n) { return Array.from({ length: n }, () => rng.int(1, 6)); }
function battleRoll(att, def, playerAttacking, a) {
  const { aN, dN, m } = diceSetup(att, def, playerAttacking, a);
  let ar = rollDice(G.rDice, aN);
  if (m.reroll1) ar = ar.map((v) => (v === 1 ? G.rDice.int(1, 6) : v));
  const dr = rollDice(G.rDice, dN);
  ar.sort((x, y) => y - x); dr.sort((x, y) => y - x);
  ar[0] += m.aHi; if (dr.length) dr[0] = Math.max(1, dr[0] + m.dHi);
  const aS = ar.slice().sort((x, y) => y - x), dS = dr.slice().sort((x, y) => y - x);
  let aLoss = 0, dLoss = 0; const results = [];
  for (let i = 0; i < Math.min(aS.length, dS.length); i++) {
    const win = aS[i] > dS[i] || (m.tie && aS[i] === dS[i]);
    if (win) dLoss++; else aLoss++;
    results.push(win);
  }
  if (m.volatile && aLoss > 0) aLoss++;
  aLoss = Math.min(aLoss, att.troops - 1);
  dLoss = Math.min(dLoss, def.troops);
  att.troops -= aLoss; def.troops -= dLoss;
  return { aS, dS, results, aLoss, dLoss, aN, dN, notes: m.notes };
}
function rollOnce() {
  const a = G.action;
  if (!a || a.t !== 'attack' || a.to == null || a.rolls <= 0 || G.pendingMove) return;
  const from = N(a.from), to = N(a.to);
  if (from.troops < 2) { a.to = null; return; }
  const r = battleRoll(from, to, true, a);
  G.firstRollDone = true; useAction(); a.rolls--;
  G.lastBattle = { r, from: a.from, to: a.to, id: (G.lastBattle?.id || 0) + 1 };
  to.flash = r.dLoss ? 'hit' : null; from.flash = r.aLoss ? 'hit' : null;
  if (to.troops <= 0) {
    log(`You overcame ${nodeLabel(to)}!`, 'good');
    const max = from.troops - 1;
    G.pendingMove = { type: 'conquer', from: a.from, to: a.to, min: Math.min(r.aN, max), max, value: max };
    return;
  }
  if (from.troops < 2) { a.to = null; a.from = null; }
  if (a.rolls <= 0 || !actionPossible(a)) { G.action = null; nextAction(); }
}
function rollAll() {
  let guard = 0;
  const a = G.action;
  while (G.action === a && a && a.t === 'attack' && a.to != null && a.rolls > 0 && !G.pendingMove && guard++ < 50) rollOnce();
}

// --- move ---
function moveTargets(fromId, chain) {
  const t = new Set(chain ? connectedOwned(fromId) : neighbors(fromId).filter((x) => N(x).owner === 'player'));
  for (const x of neighbors(fromId)) if (N(x).owner === 'none') t.add(x); // claim undefended nodes
  return t;
}
function moveClick(id) {
  const a = G.action; const n = N(id);
  if (a.from != null && moveTargets(a.from, a.chain).has(id) && N(a.from).troops >= 2) {
    const from = N(a.from);
    G.pendingMove = { type: n.owner === 'none' ? 'conquer' : 'move', from: a.from, to: id, min: 1, max: from.troops - 1, value: from.troops - 1, viaMove: true };
    return;
  }
  if (n.owner === 'player') {
    if (n.troops < 2) { toast('Need 2+ Inquiries to move from a node.'); return; }
    if (!moveTargets(id, a.chain).size) { toast(a.chain ? 'No connected node to move to.' : 'No neighbouring node of yours to move to.'); return; }
    a.from = id; G.selected = id; return;
  }
  toast(a.chain ? 'Pick a node of yours, then any node connected to it.' : 'Pick a node of yours, then a neighbouring node of yours.');
}

// --- muster / weaken / shield ---
function musterClick(id) {
  const a = G.action; const n = N(id);
  if (n.owner !== 'player') { toast('Muster onto one of your nodes.'); return; }
  const k = Math.min(a.n, G.reserve);
  n.troops += k; G.reserve -= k; a.nodes--; useAction(); n.flash = 'won';
  log(`Mustered ${k} Inquir${k === 1 ? 'y' : 'ies'} at ${nodeLabel(n)}.`);
  if (a.nodes <= 0 || G.reserve <= 0) { G.action = null; nextAction(); }
}
function weakenClick(id) {
  const a = G.action; const n = N(id);
  if (n.owner !== 'enemy' || !borderingPlayer(id)) { toast('Pick an enemy node that borders yours.'); return; }
  const before = n.troops; n.troops = Math.max(1, n.troops - a.n); n.flash = 'hit'; useAction();
  log(`${nodeLabel(n)} loses ${before - n.troops} Doubt${before - n.troops === 1 ? '' : 's'}.`, 'good');
  G.action = null; nextAction();
}
function shieldClick(id) {
  const a = G.action; const n = N(id);
  if (n.owner !== 'player') { toast('Shield one of your nodes.'); return; }
  G.shields[id] = (G.shields[id] || 0) + 1; useAction(); a.n--;
  if (a.n <= 0) { G.action = null; nextAction(); }
}

function confirmMove(value) {
  const pm = G.pendingMove; if (!pm) return;
  const v = Math.max(pm.min, Math.min(pm.max, value ?? pm.value));
  const from = N(pm.from), to = N(pm.to);
  G.pendingMove = null;
  const a = G.action;
  from.troops -= v;
  if (pm.type === 'move') {
    to.troops += v; useAction();
    log(`Moved ${v} Inquir${v === 1 ? 'y' : 'ies'} to ${nodeLabel(to)}.`);
  } else {
    to.troops = v; to.owner = 'player'; to.kind = null; to.flash = 'won';
    onConquer(to);
  }
  G.selected = pm.to;
  if (!a) return;
  if (a.t === 'move') {
    a.n--; a.from = to.troops >= 2 ? pm.to : null;
    if (a.n <= 0 || !actionPossible(a)) { G.action = null; nextAction(); }
  } else if (a.t === 'attack') {
    a.to = null; a.from = to.troops >= 2 ? pm.to : (from.troops >= 2 ? pm.from : null);
    if (a.rolls <= 0 || !actionPossible(a)) { G.action = null; nextAction(); }
  }
}

function onConquer(node) {
  G.stats.conquered++;
  const cl = clusterOf(node);
  if (has('inkwell')) G.brass += 2;
  if (has('lamp') && !G.firstConquestDone) { node.troops += 2; log('Phlogiston Lamp: +2 Inquiries.', 'good'); }
  G.firstConquestDone = true;
  if (node.type === 'keystone' && cl.role === 'center') {
    gameOver(true, 'You have grasped The Theory of Everything. The gears of the universe turn, and you understand why.');
    return;
  }
  if (!node.claimed) {
    node.claimed = true;
    const disc = cl.disc;
    switch (node.type) {
      case 'normal':
        G.brass += 3;
        G.modals.push({ type: 'reward', title: 'Knowledge gained', text: '+3 Brass. Choose a card:', cards: pickCards(disc, 0) });
        break;
      case 'elite':
        G.brass += 5;
        G.modals.push({ type: 'reward', title: 'A hard problem, solved', text: '+5 Brass and a relic. Choose a card:', relic: pickRelic(), cards: pickCards(disc, 1) });
        break;
      case 'treasure':
        G.brass += 6;
        G.modals.push({ type: 'reward', title: 'A cabinet of curiosities', text: '+6 Brass and a relic.', relic: pickRelic(), cards: [] });
        break;
      case 'shop':
        node.stock = makeShopStock(disc);
        G.modals.push({ type: 'shop', node: node.id });
        break;
      case 'keystone':
        G.brass += 8;
        G.modals.push({ type: 'reward', title: `${nodeLabel(node)} falls!`, text: '+8 Brass and a relic. Choose a card:', relic: pickRelic(), cards: pickCards(disc, 2) });
        break;
    }
  }
  checkMastery();
}

function checkMastery() {
  for (const cl of G.clusters) {
    if (cl.mastered || !clusterHeld(cl)) continue;
    cl.mastered = true;
    if (cl.role === 'start' && G.phase === 1) {
      G.phase = 2;
      log('The Fog lifts. The gates to the disciplines open!', 'phase');
      G.modals.push({ type: 'phase', title: 'Phase II — Choose Your Disciplines',
        text: 'Master (hold every node of) two disciplines to unlock the Grand Synthesis. Each grants a Principle that neutralizes matching Wards in the centre.\n\nDisciplines you haven\'t set foot in grow faster.\n\nThe Fog is now your Foundation: lose every node in it and the run ends.' });
    }
    if (cl.role === 'middle') {
      G.principles.push(cl.disc);
      const P = PRINCIPLES[cl.disc];
      log(`Mastered ${DISCIPLINES[cl.disc].name}! Principle gained: ${P.name}.`, 'phase');
      G.modals.push({ type: 'phase', title: `${DISCIPLINES[cl.disc].name} mastered`, text: `${P.name}: ${P.text}`, color: DISCIPLINES[cl.disc].color });
      const mastered = G.clusters.filter((c) => c.role === 'middle' && c.mastered).length;
      if (G.phase === 2 && mastered >= 2) {
        G.phase = 3;
        log('The gates of the Grand Synthesis grind open!', 'phase');
        G.modals.push({ type: 'phase', title: 'Phase III — The Grand Synthesis',
          text: 'Seize The Theory of Everything at the heart of the map. Its nodes are protected by Wards — your Principles neutralize the matching ones.\n\nThe Synthesis fights back: its Doubts will strike at your nodes.' });
      }
    }
  }
}

// ---------- loot ----------
// Reward options always differ in colour AND role, so no option is strictly better than another.
function pickCards(disc, tier) {
  const pool = Object.values(CARDS).filter((c) => RARITY_COST[c.rarity]);
  const w = [[60, 32, 8], [35, 45, 20], [10, 45, 45]][tier];
  const rw = (c) => ({ common: w[0], uncommon: w[1], rare: w[2] }[c.rarity]);
  let colors = G.rLoot.shuffle(Object.keys(DISCIPLINES));
  if (disc) colors = [disc, ...colors.filter((c) => c !== disc)];
  const out = [];
  const usedRoles = new Set();
  for (const col of colors) {
    if (out.length >= 3) break;
    const cand = pool.filter((c) => c.color === col && !usedRoles.has(c.role));
    if (!cand.length) continue;
    const c = G.rLoot.weighted(cand, rw);
    out.push(c.id); usedRoles.add(c.role);
  }
  return out;
}
function pickRelic() {
  const avail = Object.keys(RELICS).filter((r) => !G.relics.includes(r) && !G.modals.some((m) => m.relic === r));
  return avail.length ? G.rLoot.pick(avail) : null;
}
function makeShopStock(disc) {
  const ids = [...pickCards(disc, 1), ...pickCards(null, 1)];
  return [...new Set(ids)].slice(0, 5).map((id) => ({ id, price: RARITY_COST[CARDS[id].rarity] + G.rLoot.int(-1, 1), sold: false }));
}
function takeRewardCard(id) { G.deck.discard.push(makeCard(id)); log(`Added ${CARDS[id].name} to your deck.`, 'good'); }
function takeRelic(id) { if (!id) return; G.relics.push(id); log(`Relic acquired: ${RELICS[id].name}.`, 'good'); }
function buyCard(nodeId, idx) {
  const item = N(nodeId).stock[idx];
  if (!item || item.sold) return;
  if (G.brass < item.price) { toast('Not enough Brass.'); return; }
  G.brass -= item.price; item.sold = true; takeRewardCard(item.id);
}
function removalCost() { return Math.max(1, G.removeCost - (has('shears') ? 3 : 0)); }
function removeCard(uid) {
  const cost = removalCost();
  if (G.brass < cost) { toast('Not enough Brass.'); return false; }
  for (const pile of ['draw', 'discard', 'hand']) {
    const i = G.deck[pile].findIndex((c) => c.uid === uid);
    if (i >= 0) {
      const [c] = G.deck[pile].splice(i, 1);
      G.brass -= cost; G.removeCost += 2;
      log(`Removed ${cardDef(c).name} from your deck.`, 'sys');
      return true;
    }
  }
  return false;
}
function allCards() { return [...G.deck.draw, ...G.deck.hand, ...G.deck.discard, ...G.deck.played]; }

// ---------- enemy AI ----------
function enemyTurn() {
  const rng = G.rAi;
  const extra = Math.floor(G.entropy / 5);
  const cap = 6 + Math.floor(G.entropy / 3); // no node grows beyond this on its own
  const lost = [];
  for (const cl of G.clusters) {
    if (!clusterActive(cl)) continue;
    const enemyNodes = cl.nodes.map(N).filter((n) => n.owner === 'enemy');
    const growers = enemyNodes.filter((n) => n.type !== 'keystone'); // keystones only get their own fixed growth
    let r = cl.role === 'start' ? 1 : { middle: 1, center: 2 }[cl.role] + extra;
    if (cl.role === 'middle' && !clusterTouched(cl)) r += 1; // untouched disciplines grow faster
    for (let i = 0; i < r && growers.length; i++) {
      const n = rng.weighted(growers, (x) => (borderingPlayer(x.id) ? 3 : 1));
      if (n.kind === 'dogma' && rng.chance(0.5)) continue;
      if (n.troops < cap) n.troops++;
    }
    const ks = N(cl.keystone);
    if (ks.owner === 'enemy' && cl.role === 'center' && G.turn % 2 === 0) ks.troops++;
    for (const n of enemyNodes) {
      if (wardActive(n, 'sustaining')) n.troops += 2;
      if (n.kind === 'dogma' && rng.chance(0.5)) {
        const nb = neighbors(n.id).map(N).filter((x) => x.owner === 'enemy' && x.type !== 'keystone' && x.troops < cap && borderingPlayer(x.id));
        if (nb.length) nb.reduce((m, x) => (x.troops < m.troops ? x : m)).troops++;
      }
    }
  }
  // attacks
  const centerHot = G.phase >= 3;
  const maxAttacks = 2 + Math.floor(G.entropy / 5) + (centerHot ? 2 : 0);
  let attacks = 0;
  const attackers = rng.shuffle(G.nodes.filter((n) => n.owner === 'enemy' && n.type !== 'keystone' && clusterActive(clusterOf(n))
    && (n.kind === 'misconception' || n.kind === 'confusion' || (centerHot && clusterOf(n).role === 'center' && n.kind !== 'dogma'))));
  for (const a of attackers) {
    if (attacks >= maxAttacks) break;
    if (a.owner !== 'enemy') continue;
    const targets = neighbors(a.id).map(N).filter((t) => t.owner === 'player');
    if (!targets.length) continue;
    const t = targets.reduce((m, x) => (x.troops < m.troops ? x : m));
    const margin = a.kind === 'confusion' || clusterOf(a).role === 'center' ? 1 : 2;
    if (a.troops < 3 || a.troops < t.troops + margin) continue;
    attacks++;
    let guard = 0;
    const sA = a.troops, sT = t.troops;
    while (a.troops >= 3 && t.troops > 0 && guard++ < 50) battleRoll(a, t, false);
    t.flash = 'hit';
    if (t.troops <= 0) {
      const move = Math.max(1, Math.ceil((a.troops - 1) * 0.6));
      a.troops -= move; t.troops = move; t.owner = 'enemy'; t.kind = a.kind === 'paradigm' ? 'misconception' : a.kind; t.elite = false; t.flash = 'lost';
      G.stats.lost++; lost.push(nodeLabel(t));
      log(`${ENEMY_KINDS[a.kind].name} overran your ${nodeLabel(t)}!`, 'bad');
    } else {
      log(`${ENEMY_KINDS[a.kind].name} assailed your ${nodeLabel(t)}: you lost ${sT - t.troops}, it lost ${sA - a.troops}.`, 'warn');
    }
  }
  if (!attacks) log('The Doubts gather strength, but do not strike.', 'sys');
  if (lost.length) toast(`Lost: ${lost.join(', ')}`);
}
