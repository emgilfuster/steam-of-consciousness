// A simple deterministic player that drives the engine only through dispatch().
// Used by tests (invariants, determinism, golden runs) and by `npm run sim` for rough balance checks.
// It is deliberately naive: it spreads out and rarely wins Phase II. Smarter bots can live next to it.
import { createGame, dispatch, moveTargets, neighbors, type Command, type GameState } from '../src/core';

export interface BotOptions {
  maxTurns?: number;
  /** Called after every command, e.g. to check invariants. */
  onStep?: (g: GameState, cmd: Command) => void;
}

/** A cheap fingerprint of everything a command can change, to notice when a command did nothing. */
const snap = (g: GameState) =>
  JSON.stringify([
    g.action,
    g.pendingMove,
    g.deck.hand.length,
    g.nodes.map((n) => n.troops + n.owner),
    g.reserve,
    g.selected,
    g.shields,
  ]);

export function playBot(g: GameState, opts: BotOptions = {}): GameState {
  const send = (cmd: Command) => {
    dispatch(g, cmd);
    opts.onStep?.(g, cmd);
  };
  const maxTurns = opts.maxTurns ?? 45;
  for (let t = 0; t < maxTurns && !g.over; t++) {
    for (let step = 0; step < 60 && !g.over; step++) {
      const pr = g.prompts[0];
      if (pr) {
        if (pr.type === 'reward' && pr.cards.length) send({ type: 'pickReward', index: 0 });
        else if (pr.type === 'shop') {
          const stock = g.nodes[pr.node]!.stock ?? [];
          const i = stock.findIndex((it) => !it.sold && it.price <= g.brass);
          send(i >= 0 ? { type: 'buy', index: i } : { type: 'dismiss' });
        } else send({ type: 'dismiss' });
        continue;
      }
      if (g.pendingMove) {
        send({ type: 'confirmMove' });
        continue;
      }
      const a = g.action;
      const before = snap(g);
      if (!a) {
        let played = false;
        for (let i = 0; i < g.deck.hand.length && !played; i++) {
          send({ type: 'playCard', index: i });
          played = snap(g) !== before;
        }
        if (!played) break;
        continue;
      }
      const nodes = g.nodes;
      const nb = (id: number) => neighbors(g, id);
      const click = (id: number | undefined) => id != null && send({ type: 'clickNode', node: id });
      if (a.t === 'attack') {
        if (a.to == null) {
          const targets = nodes
            .filter(
              (n) =>
                n.owner !== 'player' && nb(n.id).some((x) => nodes[x]!.owner === 'player' && nodes[x]!.troops >= 2),
            )
            .sort((p, q) => p.troops - q.troops || p.id - q.id);
          click(targets[0]?.id);
        } else send({ type: 'rollAll' });
      } else if (a.t === 'move') {
        if (a.from == null) {
          const src = nodes
            .filter((n) => n.owner === 'player' && n.troops >= 2 && moveTargets(g, n.id, a.chain).size)
            .sort((p, q) => q.troops - p.troops || p.id - q.id)[0];
          click(src?.id);
        } else {
          const tg = [...moveTargets(g, a.from, a.chain)].sort((p, q) => p - q);
          const none = tg.find((x) => nodes[x]!.owner === 'none');
          const front = tg.find((x) => nb(x).some((y) => nodes[y]!.owner === 'enemy'));
          click(none ?? front ?? tg[0]);
        }
      } else if (a.t === 'muster') {
        const mine = nodes.filter((n) => n.owner === 'player');
        const front = mine
          .filter((n) => nb(n.id).some((y) => nodes[y]!.owner === 'enemy'))
          .sort((p, q) => q.troops - p.troops || p.id - q.id);
        click((front[0] ?? mine[0])?.id);
      } else if (a.t === 'weaken') {
        click(nodes.find((n) => n.owner === 'enemy' && nb(n.id).some((y) => nodes[y]!.owner === 'player'))?.id);
      } else if (a.t === 'shield') {
        click(nodes.find((n) => n.owner === 'player')?.id);
      }
      if (snap(g) === before) send({ type: 'cancel' });
      if (snap(g) === before) break;
    }
    if (g.over) break;
    send({ type: 'endTurn' });
  }
  return g;
}

export const runBotGame = (seed: string, opts?: BotOptions) => playBot(createGame(seed), opts);
