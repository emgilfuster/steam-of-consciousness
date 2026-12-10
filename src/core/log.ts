import type { Effect, GameState, LogClass } from './types';

const LOG_LIMIT = 80;

export function log(g: GameState, msg: string, cls: LogClass = ''): void {
  g.log.unshift({ msg, cls, turn: g.turn });
  if (g.log.length > LOG_LIMIT) g.log.pop();
}

export function toast(g: GameState, msg: string): void {
  g.effects.push({ type: 'toast', msg });
}

export function flash(g: GameState, node: number, kind: Extract<Effect, { type: 'flash' }>['kind']): void {
  g.effects.push({ type: 'flash', node, kind });
}

export const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
