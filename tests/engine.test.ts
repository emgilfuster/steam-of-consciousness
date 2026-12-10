import { describe, expect, it } from 'vitest';
import { allCards, createGame, dispatch, type GameState } from '../src/core';
import { playBot, runBotGame } from '../tools/bot';

/** Everything that matters about a finished game, compactly. */
function fingerprint(g: GameState) {
  return {
    turn: g.turn,
    phase: g.phase,
    over: g.over,
    reserve: g.reserve,
    brass: g.brass,
    entropy: g.entropy,
    owners: g.nodes.map((n) => n.owner[0]).join(''),
    troops: g.nodes.reduce((s, n) => s + n.troops, 0),
    relics: g.relics,
    principles: g.principles,
    deck: allCards(g)
      .map((c) => c.id)
      .sort()
      .join(' '),
    stats: g.stats,
  };
}

function checkInvariants(g: GameState) {
  for (const n of g.nodes) {
    expect(n.troops).toBeGreaterThanOrEqual(0);
    if (n.owner === 'player') expect(n.troops).toBeGreaterThanOrEqual(1);
    if (n.owner === 'enemy') expect(n.kind).not.toBeNull();
  }
  expect(g.reserve).toBeGreaterThanOrEqual(0);
  expect(g.brass).toBeGreaterThanOrEqual(0);
  const uids = allCards(g).map((c) => c.uid);
  expect(new Set(uids).size).toBe(uids.length);
  if (g.pendingMove) {
    expect(g.pendingMove.value).toBeGreaterThanOrEqual(g.pendingMove.min);
    expect(g.pendingMove.value).toBeLessThanOrEqual(g.pendingMove.max);
  }
}

describe('engine', () => {
  it('starts in Phase I with a phase notice and a full hand', () => {
    const g = createGame('start');
    expect(g.phase).toBe(1);
    expect(g.turn).toBe(1);
    expect(g.prompts[0]?.type).toBe('phase');
    expect(g.deck.hand).toHaveLength(5);
    expect(allCards(g)).toHaveLength(10);
  });

  it('ignores game commands while a prompt is open', () => {
    const g = createGame('prompt');
    const before = JSON.stringify(g);
    dispatch(g, { type: 'playCard', index: 0 });
    dispatch(g, { type: 'endTurn' });
    expect(JSON.stringify(g)).toBe(before);
    dispatch(g, { type: 'dismiss' });
    expect(g.prompts).toHaveLength(0);
  });

  it('is deterministic: same seed and commands → same game', () => {
    expect(fingerprint(runBotGame('det-1'))).toEqual(fingerprint(runBotGame('det-1')));
  });

  it('state survives a JSON round trip mid-game (saves, replays)', () => {
    const a = runBotGame('save-1', { maxTurns: 6 });
    const b: GameState = JSON.parse(JSON.stringify(a));
    playBot(a, { maxTurns: 10 });
    playBot(b, { maxTurns: 10 });
    expect(fingerprint(b)).toEqual(fingerprint(a));
  });

  it.each(Array.from({ length: 25 }, (_, i) => `inv-${i}`))('keeps invariants through a whole game (%s)', (seed) => {
    runBotGame(seed, { onStep: checkInvariants });
  });

  // Golden runs: any change to rules, balance or content shows up here.
  // If the change is intended, update the snapshot with `npx vitest -u`.
  it('golden runs', () => {
    const runs = Object.fromEntries(['gold-1', 'gold-2', 'gold-3'].map((s) => [s, fingerprint(runBotGame(s))]));
    expect(runs).toMatchSnapshot();
  });
});
