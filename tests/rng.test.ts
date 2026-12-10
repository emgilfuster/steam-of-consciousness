import { describe, expect, it } from 'vitest';
import * as R from '../src/core/rng';

describe('rng', () => {
  it('is deterministic per seed', () => {
    const a = R.createStream('x'),
      b = R.createStream('x'),
      c = R.createStream('y');
    const seq = (r: R.RngStream) => Array.from({ length: 20 }, () => R.next(r));
    const sa = seq(a);
    expect(seq(b)).toEqual(sa);
    expect(seq(c)).not.toEqual(sa);
  });

  it('keeps its state in a plain object (serializable mid-sequence)', () => {
    const a = R.createStream('x');
    R.next(a);
    const b: R.RngStream = JSON.parse(JSON.stringify(a));
    expect(R.next(b)).toBe(R.next(a));
  });

  it('int stays in range and hits both ends', () => {
    const r = R.createStream('range');
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = R.int(r, 1, 6);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
      seen.add(v);
    }
    expect(seen.size).toBe(6);
  });

  it('shuffle is a permutation', () => {
    const arr = Array.from({ length: 30 }, (_, i) => i);
    const out = R.shuffle(R.createStream('s'), arr.slice());
    expect(out.slice().sort((a, b) => a - b)).toEqual(arr);
  });
});
