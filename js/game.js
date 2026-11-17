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
function toast(msg) { G.toast = { msg, t: Date.now() }; }

function newGame(seed) {
  const map = generateMap(RNG.make(seed + ':map'));
  G = {
    seed, ...map,
    rLoot: RNG.make(seed + ':loot'), rDice: RNG.make(seed + ':dice'), rAi: RNG.make(seed + ':ai'), rDeck: RNG.make(seed + ':deck'),
    phase: 1, turn: 0, entropy: 0, nextForget: 8, brass: 0, pool: 0, fortifies: 0,
    deck: { draw: [], hand: [], discard: [], played: [] }, uid: 1,
    relics: [], principles: [], buffs: [], shields: {}, tagCount: {}, targetQueue: [],
    firstRollDone: false, firstConquestDone: false, allyBonusDone: false, conqueredThisTurn: 0,
    removeCost: 5, mode: null, selected: null, hovered: null, engage: null, pendingMove: null,
    modals: [], log: [], over: null, startTime: Date.now(), endTurnArmed: false,
    stats: { conquered: 0, lost: 0, cardsPlayed: 0 },
  };
  const starter = [...Array(5).fill('study'), ...Array(3).fill('hunch'), ...Array(2).fill('experiment')];
  G.deck.draw = G.rDeck.shuffle(starter.map(makeCard));
  log(`Seed “${seed}”. You awaken in the Fog of Ignorance, armed only with Curiosity.`, 'sys');
  startTurn();
  G.modals.push({ type: 'phase', title: 'Phase I — Dispel Ignorance', text: 'Conquer every node of the Fog of Ignorance. Then the gates to the disciplines will open.' });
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
  const hasEnemy = cl.nodes.some((id) => N(id).owner === 'enemy');
  if (!hasEnemy) return false;
  if (cl.role === 'start') return true;
  if (cl.role === 'middle') return G.phase >= 2;
  return G.phase >= 3;
}
function clusterHeld(cl) { return cl.nodes.every((id) => N(id).owner === 'player'); }
function wardActive(node, w) { return node.wards.includes(w) && !hasP(WARDS[w].disc); }

// ---------- turn flow ----------
function synthesisBonus(cl) { return ({ start: 2, middle: 3, center: 5 }[cl.role]) + (has('orrery') ? 1 : 0); }
function baseReinforcement() {
  const parts = [];
  const owned = playerNodes().length;
  parts.push(['Territory', Math.max(3, Math.floor(owned / 3))]);
  for (const cl of G.clusters) if (clusterHeld(cl)) parts.push([`Synthesis: ${clusterName(cl)}`, synthesisBonus(cl)]);
  if (has('astrolabe')) parts.push(['Brass Astrolabe', 1]);
  if (hasP('thermo')) parts.push(['Laws of Heat', 2]);
  return parts;
}
function clusterName(cl) {
  if (cl.role === 'start') return START_CLUSTER.name;
  if (cl.role === 'center') return CENTER_CLUSTER.name;
  return DISCIPLINES[cl.disc].cluster;
}
function handSize() { return BASE_HAND + (has('diff_engine') ? 1 : 0); }

function startTurn() {
  G.turn++;
  const parts = baseReinforcement();
  G.pool = parts.reduce((s, p) => s + p[1], 0);
  G.fortifies = 1 + (has('tubes') ? 1 : 0) + (hasP('mechanics') ? 1 : 0);
  let brass = (has('steam_press') ? 1 : 0) + (hasP('alchemy') ? 2 : 0);
  G.brass += brass;
  G.tagCount = {}; G.buffs = []; G.shields = {}; G.targetQueue = [];
  G.firstRollDone = false; G.firstConquestDone = false; G.allyBonusDone = false; G.conqueredThisTurn = 0;
  G.mode = null; G.engage = null; G.selected = null; G.endTurnArmed = false;
  drawCards(handSize());
  log(`— Turn ${G.turn} — +${G.pool} Inquiries${brass ? `, +${brass} Brass` : ''}.`, 'turn');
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

function endTurn(force = false) {
  if (G.over || G.pendingMove || G.modals.length) return;
  if (G.pool > 0 && !force && !G.endTurnArmed) {
    G.endTurnArmed = true; toast(`You still have ${G.pool} Inquiries to place — End Turn again to waste them.`); return;
  }
  G.deck.discard.push(...G.deck.hand, ...G.deck.played);
  G.deck.hand = []; G.deck.played = [];
  G.mode = null; G.engage = null; G.selected = null; G.targetQueue = [];
  if (hasP('carto') && G.conqueredThisTurn >= 2 && G.entropy > 0) { G.entropy--; log('Triangulation: −1 Entropy.', 'good'); }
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
  if (G.phase >= 2 && !startCluster().nodes.some((id) => N(id).owner === 'player')) {
    gameOver(false, 'Your Foundations have crumbled. Without them, all knowledge is lost.'); return true;
  }
  return false;
}
function gameOver(win, text) {
  G.over = win ? 'win' : 'lose';
  G.modals = [{ type: 'gameover', win, text }];
}

// ---------- cards ----------
function playCard(handIdx) {
  if (G.over || G.pendingMove || G.modals.length || G.mode?.type === 'target') return;
  const card = G.deck.hand[handIdx]; if (!card) return;
  const def = cardDef(card);
  if (def.unplayable) { toast(`${def.name} is unplayable. Remove it at a Shop.`); return; }
  G.deck.hand.splice(handIdx, 1);
  G.deck.played.push(card);
  G.stats.cardsPlayed++;
  G.tagCount[def.tag] = (G.tagCount[def.tag] || 0) + 1;
  resolveFx(def.fx, def.name);
  // ally abilities (Star Realms style): fire for every played card whose tag has 2+ plays
  for (const c of G.deck.played) {
    const d = cardDef(c);
    if (d.ally && !c.allyDone && d.tag !== 'neutral' && G.tagCount[d.tag] >= 2) {
      c.allyDone = true;
      log(`Ally — ${d.name}.`, 'good');
      resolveFx(d.ally, d.name + ' (ally)');
      if (has('lab_book') && !G.allyBonusDone) { G.allyBonusDone = true; G.pool++; log('Laboratory Journal: +1 Inquiry.', 'good'); }
    }
  }
  G.endTurnArmed = false;
  nextTarget();
}
function playAll() {
  // plays cards left to right; stops when a card needs a target so the player can pick it
  let guard = 0;
  while (guard++ < 30 && G.mode?.type !== 'target') {
    const i = G.deck.hand.findIndex((c) => !cardDef(c).unplayable);
    if (i < 0) break;
    playCard(i);
  }
}
function scrapCard(uid) {
  if (G.mode?.type === 'target') return;
  const i = G.deck.played.findIndex((c) => c.uid === uid); if (i < 0) return;
  const c = G.deck.played[i]; const d = cardDef(c); if (!d.scrap) return;
  G.deck.played.splice(i, 1);
  log(`Scrapped ${d.name} — removed from your deck.`, 'sys');
  resolveFx(d.scrap, d.name + ' (scrap)');
  nextTarget();
}
function resolveFx(fx, src) {
  if (!fx) return;
  if (fx.inq) G.pool += fx.inq;
  if (fx.brass) G.brass += fx.brass;
  if (fx.fortify) G.fortifies += fx.fortify;
  if (fx.entropy) G.entropy = Math.max(0, G.entropy + fx.entropy);
  if (fx.draw) drawCards(fx.draw);
  if (fx.buffs) for (const [type, rolls] of fx.buffs) G.buffs.push({ type, rolls });
  if (fx.weaken) G.targetQueue.push({ kind: 'weaken', n: fx.weaken + (has('galvanometer') ? 1 : 0), src });
  if (fx.shield) for (let i = 0; i < fx.shield; i++) G.targetQueue.push({ kind: 'shield', src });
}
function validTarget(req, id) {
  const n = N(id);
  if (req.kind === 'weaken') return n.owner === 'enemy' && borderingPlayer(id);
  if (req.kind === 'shield') return n.owner === 'player';
  return false;
}
function nextTarget() {
  while (G.targetQueue.length) {
    const req = G.targetQueue[0];
    if (G.nodes.some((n) => validTarget(req, n.id))) { G.mode = { type: 'target', req }; G.engage = null; return; }
    G.targetQueue.shift(); log(`${req.src}: no valid target, effect fizzles.`, 'bad');
  }
  if (G.mode?.type === 'target') G.mode = null;
}
function applyTarget(id) {
  const req = G.mode.req;
  if (!validTarget(req, id)) { toast(req.kind === 'weaken' ? 'Pick an enemy node that borders yours.' : 'Pick one of your nodes.'); return; }
  const n = N(id);
  if (req.kind === 'weaken') {
    const before = n.troops; n.troops = Math.max(1, n.troops - req.n);
    log(`${req.src}: ${n.name} loses ${before - n.troops} Doubt${before - n.troops === 1 ? '' : 's'}.`, 'good');
    n.flash = 'hit';
  } else {
    G.shields[id] = (G.shields[id] || 0) + 1; log(`${req.src}: ${n.name} is shielded until your next turn.`, 'good');
  }
  G.targetQueue.shift(); G.mode = null; nextTarget();
}
function cancelTargeting() {
  if (G.mode?.type !== 'target') return;
  for (const r of G.targetQueue) log(`${r.src}: effect discarded.`, 'bad');
  G.targetQueue = []; G.mode = null;
}

// ---------- placing & moving ----------
function placeInquiries(id, amount) {
  const n = N(id); if (n.owner !== 'player' || G.pool <= 0) return;
  const k = Math.min(amount, G.pool); n.troops += k; G.pool -= k; G.endTurnArmed = false;
}
function canAttackFrom(n) { return n.owner === 'player' && n.troops >= 2; }
function beginEngage(fromId, toId) {
  const from = N(fromId), to = N(toId);
  if (!canAttackFrom(from)) { toast('You need at least 2 Inquiries to attack from a node.'); return; }
  if (!isAdjacent(fromId, toId) || to.owner === 'player') return;
  if (wardActive(to, 'labyrinth') && from.troops < 5) { toast('Labyrinthine: attack from a node with 5+ Inquiries.'); return; }
  G.selected = fromId;
  if (to.owner === 'none') { G.pendingMove = { type: 'conquer', from: fromId, to: toId, min: 1, max: from.troops - 1, value: from.troops - 1 }; return; }
  G.engage = { from: fromId, to: toId, last: null, done: false };
}

function diceSetup(att, def, playerAttacking) {
  let aN = Math.min(3, att.troops - 1);
  let dN = def.type === 'keystone' ? 3 : 2;
  const m = { aHi: 0, dHi: 0, tie: false, reroll1: false, volatile: false, notes: [] };
  if (playerAttacking) {
    for (const b of G.buffs) {
      if (b.type === 'hi') m.aHi++;
      if (b.type === 'def') m.dHi--;
      if (b.type === 'tie') m.tie = true;
      if (b.type === 'die') aN++;
    }
    if (has('leyden') && !G.firstRollDone) { m.aHi++; m.notes.push('Leyden Jar +1'); }
    if (hasP('electro') && att.troops >= 6) { aN++; m.notes.push('Unity of Forces +1 die'); }
    if (hasP('optics')) m.reroll1 = true;
    if (wardActive(def, 'obscured')) { aN--; m.notes.push('Obscured −1 die'); }
    if (wardActive(def, 'ironclad')) { m.dHi++; m.notes.push('Ironclad +1'); }
    if (wardActive(def, 'volatile')) { m.volatile = true; m.notes.push('Volatile'); }
    if (wardActive(def, 'charged')) { dN++; m.notes.push('Charged +1 die'); }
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
function battleRoll(att, def, playerAttacking) {
  const { aN, dN, m } = diceSetup(att, def, playerAttacking);
  let a = rollDice(G.rDice, aN);
  if (m.reroll1) a = a.map((v) => (v === 1 ? G.rDice.int(1, 6) : v));
  const d = rollDice(G.rDice, dN);
  a.sort((x, y) => y - x); d.sort((x, y) => y - x);
  const aMod = a.slice(), dMod = d.slice();
  aMod[0] += m.aHi; if (dMod.length) dMod[0] = Math.max(1, dMod[0] + m.dHi);
  let aLoss = 0, dLoss = 0;
  const k = Math.min(aMod.length, dMod.length);
  // after modifiers, re-sort so the highest still compares against highest
  const aS = aMod.slice().sort((x, y) => y - x), dS = dMod.slice().sort((x, y) => y - x);
  const results = [];
  for (let i = 0; i < k; i++) {
    const win = aS[i] > dS[i] || (m.tie && aS[i] === dS[i]);
    if (win) dLoss++; else aLoss++;
    results.push(win);
  }
  if (m.volatile && aLoss > 0) aLoss++;
  aLoss = Math.min(aLoss, att.troops - 1);
  dLoss = Math.min(dLoss, def.troops);
  att.troops -= aLoss; def.troops -= dLoss;
  return { a, d, aS, dS, results, aLoss, dLoss, aN, dN, notes: m.notes };
}

function rollOnce() {
  const E = G.engage; if (!E || E.done || G.pendingMove) return;
  const from = N(E.from), to = N(E.to);
  if (from.troops < 2) { E.done = true; return; }
  const r = battleRoll(from, to, true);
  G.firstRollDone = true;
  G.buffs.forEach((b) => b.rolls--); G.buffs = G.buffs.filter((b) => b.rolls > 0);
  E.last = r; E.rollId = (E.rollId || 0) + 1;
  to.flash = r.dLoss ? 'hit' : null; from.flash = r.aLoss ? 'hit' : null;
  if (to.troops <= 0) {
    log(`You overcame ${to.name}!`, 'good');
    const max = from.troops - 1;
    G.pendingMove = { type: 'conquer', from: E.from, to: E.to, min: Math.min(r.aN, max), max, value: max };
    G.engage = null;
    return;
  }
  const minNeeded = wardActive(to, 'labyrinth') ? 5 : 2;
  if (from.troops < minNeeded) { E.done = true; log(`Your inquiry into ${to.name} stalls.`, 'bad'); }
}
function blitz() {
  let guard = 0;
  while (G.engage && !G.engage.done && !G.pendingMove && guard++ < 300) rollOnce();
}
function retreat() { G.engage = null; }

function beginFortify(fromId) {
  const n = N(fromId);
  if (G.fortifies <= 0) { toast('No fortify moves left this turn.'); return; }
  if (n.owner !== 'player' || n.troops < 2) { toast('Need a node with 2+ Inquiries to fortify from.'); return; }
  if (!connectedOwned(fromId).size) { toast('No connected nodes of yours to move to.'); return; }
  G.mode = { type: 'fortify', from: fromId }; G.engage = null; G.selected = fromId;
}
function requestFortify(fromId, toId) {
  const from = N(fromId);
  if (!connectedOwned(fromId).has(toId)) { toast('Fortify along a chain of your own nodes.'); return; }
  G.pendingMove = { type: 'fortify', from: fromId, to: toId, min: 1, max: from.troops - 1, value: from.troops - 1 };
}

function confirmMove(value) {
  const pm = G.pendingMove; if (!pm) return;
  const v = Math.max(pm.min, Math.min(pm.max, value ?? pm.value));
  const from = N(pm.from), to = N(pm.to);
  G.pendingMove = null;
  if (pm.type === 'fortify') {
    from.troops -= v; to.troops += v; G.fortifies--; G.mode = null; G.selected = pm.to;
    log(`Moved ${v} Inquiries to ${to.name}.`);
    return;
  }
  from.troops -= v; to.troops = v;
  to.owner = 'player'; to.kind = null; to.flash = 'won';
  G.selected = to.troops >= 2 ? pm.to : null;
  onConquer(to);
}
function cancelMove() {
  const pm = G.pendingMove; if (!pm) return;
  if (pm.type === 'fortify') { G.pendingMove = null; return; }
  // conquests must move at least the minimum
  confirmMove(pm.min);
}

function onConquer(node) {
  G.stats.conquered++; G.conqueredThisTurn++;
  if (has('inkwell')) G.brass++;
  if (has('lamp') && !G.firstConquestDone) { node.troops += 2; log('Phlogiston Lamp: +2 Inquiries.', 'good'); }
  G.firstConquestDone = true;
  const cl = clusterOf(node);
  if (node.type === 'keystone' && cl.role === 'center') {
    gameOver(true, 'You have grasped The Theory of Everything. The gears of the universe turn, and you understand why.');
    return;
  }
  if (!node.claimed) {
    node.claimed = true;
    const disc = cl.disc;
    switch (node.type) {
      case 'normal':
        G.brass += 2;
        G.modals.push({ type: 'reward', title: `${node.name} understood`, text: '+2 Brass. Choose a card to add to your deck:', cards: pickCards(3, disc, 0) });
        break;
      case 'elite':
        G.brass += 4;
        G.modals.push({ type: 'reward', title: `${node.name} — a hard-won insight`, text: '+4 Brass and a relic. Choose a card:', relic: pickRelic(), cards: pickCards(3, disc, 1) });
        break;
      case 'treasure':
        G.brass += 5;
        G.modals.push({ type: 'reward', title: 'A forgotten cabinet of curiosities', text: '+5 Brass and a relic.', relic: pickRelic(), cards: [] });
        break;
      case 'shop':
        node.stock = makeShopStock(disc);
        G.modals.push({ type: 'shop', node: node.id });
        break;
      case 'keystone':
        G.brass += 8;
        G.modals.push({ type: 'reward', title: `${node.name} falls!`, text: '+8 Brass and a relic. Choose a rare insight:', relic: pickRelic(), cards: pickCards(3, disc, 2) });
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
        text: 'The gates are open. Master (hold every node of) two disciplines to unlock the Grand Synthesis. Each mastered discipline grants a Principle that neutralizes matching Wards in the center.\n\nFrom now on the Fog is your Foundation: if you lose every node in it, the run ends.' });
    }
    if (cl.role === 'middle') {
      G.principles.push(cl.disc);
      const P = PRINCIPLES[cl.disc];
      log(`Mastered ${DISCIPLINES[cl.disc].name}! Principle gained: ${P.name}.`, 'phase');
      G.modals.push({ type: 'phase', title: `${DISCIPLINES[cl.disc].name} mastered`, text: `Principle gained — ${P.name}: ${P.text}`, color: DISCIPLINES[cl.disc].color });
      const mastered = G.clusters.filter((c) => c.role === 'middle' && c.mastered).length;
      if (G.phase === 2 && mastered >= 2) {
        G.phase = 3;
        log('The gates of the Grand Synthesis grind open!', 'phase');
        G.modals.push({ type: 'phase', title: 'Phase III — The Grand Synthesis',
          text: 'Seize The Theory of Everything at the heart of the map. Its nodes are protected by Wards; your Principles neutralize the matching ones.' });
      }
    }
  }
}

// ---------- loot ----------
function pickCards(n, disc, tier) {
  const pool = Object.values(CARDS).filter((c) => RARITY_COST[c.rarity]);
  const w = [[60, 32, 8], [40, 42, 18], [15, 45, 40]][tier];
  const rw = (c) => ({ common: w[0], uncommon: w[1], rare: w[2] }[c.rarity]);
  const out = [];
  for (let i = 0; i < n; i++) {
    let cand = pool.filter((c) => !out.includes(c));
    if (disc && i < 2) cand = cand.filter((c) => c.tag === disc);
    else if (!disc && i === 0) cand = cand.filter((c) => c.tag === 'neutral');
    if (!cand.length) cand = pool.filter((c) => !out.includes(c));
    out.push(G.rLoot.weighted(cand, rw));
  }
  return out.map((c) => c.id);
}
function pickRelic() {
  const avail = Object.keys(RELICS).filter((r) => !G.relics.includes(r) && !G.modals.some((m) => m.relic === r));
  return avail.length ? G.rLoot.pick(avail) : null;
}
function makeShopStock(disc) {
  const ids = [...pickCards(3, disc, 1), ...pickCards(2, null, 1)];
  return [...new Set(ids)].map((id) => ({ id, price: RARITY_COST[CARDS[id].rarity] + G.rLoot.int(-1, 1), sold: false }));
}
function takeRewardCard(id) { G.deck.discard.push(makeCard(id)); log(`Added ${CARDS[id].name} to your deck.`, 'good'); }
function takeRelic(id) {
  if (!id) return;
  G.relics.push(id); log(`Relic acquired: ${RELICS[id].name}.`, 'good');
}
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
  const extra = Math.floor(G.entropy / 6);
  let lostNames = [];
  // reinforcement
  for (const cl of G.clusters) {
    if (!clusterActive(cl)) continue;
    const enemyNodes = cl.nodes.map(N).filter((n) => n.owner === 'enemy');
    const base = { start: 1, middle: 2, center: 3 }[cl.role] + extra;
    for (let i = 0; i < base; i++) {
      const n = rng.weighted(enemyNodes, (x) => (x.type === 'keystone' ? 0.5 : borderingPlayer(x.id) ? 3 : 1));
      if (n.kind === 'dogma' && rng.chance(0.5)) continue;
      if (n.troops < 25 || n.type === 'keystone') n.troops++;
    }
    const ks = N(cl.keystone);
    if (ks.owner === 'enemy') ks.troops += cl.role === 'center' ? 2 : 1;
    for (const n of enemyNodes) if (wardActive(n, 'sustaining')) n.troops += 2;
  }
  // attacks
  const maxAttacks = 2 + Math.floor(G.entropy / 6);
  let attacks = 0;
  const attackers = rng.shuffle(G.nodes.filter((n) => n.owner === 'enemy' && (n.kind === 'misconception' || n.kind === 'confusion')
    && n.type !== 'keystone' && clusterActive(clusterOf(n))));
  for (const a of attackers) {
    if (attacks >= maxAttacks) break;
    if (a.owner !== 'enemy') continue;
    const targets = neighbors(a.id).map(N).filter((t) => t.owner === 'player');
    if (!targets.length) continue;
    const t = targets.reduce((m, x) => (x.troops < m.troops ? x : m));
    const margin = a.kind === 'confusion' ? 1 : 3;
    if (a.troops < 3 || a.troops < t.troops + margin) continue;
    attacks++;
    let guard = 0;
    const startA = a.troops, startT = t.troops;
    while (a.troops >= 3 && t.troops > 0 && guard++ < 50) battleRoll(a, t, false);
    t.flash = 'hit';
    if (t.troops <= 0) {
      const move = Math.max(1, Math.ceil((a.troops - 1) * 0.6));
      a.troops -= move; t.troops = move; t.owner = 'enemy'; t.kind = a.kind; t.elite = false; t.flash = 'lost';
      G.stats.lost++;
      lostNames.push(t.name);
      log(`${ENEMY_KINDS[a.kind].name} from ${a.name} overran ${t.name}!`, 'bad');
      if (G.selected === t.id) G.selected = null;
    } else {
      log(`${a.name} assailed ${t.name}: you lost ${startT - t.troops}, they lost ${startA - a.troops}.`, 'warn');
    }
  }
  if (!attacks) log('The Doubts gather strength, but do not strike.', 'sys');
  if (lostNames.length) toast(`Lost: ${lostNames.join(', ')}`);
}
