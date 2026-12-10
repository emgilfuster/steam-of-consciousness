// Seeded RNG (mulberry32 seeded from a string hash).
// A stream is a plain object so it lives inside the (serializable) game state.

export interface RngStream {
  s: number;
}

export function hashString(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

export function createStream(seed: string): RngStream {
  return { s: hashString(seed) };
}

/** Uniform float in [0, 1). */
export function next(r: RngStream): number {
  let a = r.s | 0;
  a = (a + 0x6d2b79f5) | 0;
  r.s = a;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Integer in [lo, hi], inclusive. */
export function int(r: RngStream, lo: number, hi: number): number {
  return lo + Math.floor(next(r) * (hi - lo + 1));
}

export function chance(r: RngStream, p: number): boolean {
  return next(r) < p;
}

export function pick<T>(r: RngStream, arr: readonly T[]): T {
  return arr[Math.floor(next(r) * arr.length)]!;
}

/** Shuffles in place and returns the same array. */
export function shuffle<T>(r: RngStream, arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(next(r) * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

export function weighted<T>(r: RngStream, items: readonly T[], weight: (it: T) => number): T {
  const total = items.reduce((s, it) => s + weight(it), 0);
  let x = next(r) * total;
  for (const it of items) {
    x -= weight(it);
    if (x <= 0) return it;
  }
  return items[items.length - 1]!;
}

/** A memorable random seed (not deterministic: uses Math.random). */
export function randomSeed(): string {
  const a = ['brass', 'cog', 'steam', 'quill', 'lens', 'gear', 'ember', 'ink', 'copper', 'valve', 'aether', 'rivet'];
  const b = ['owl', 'otter', 'moth', 'heron', 'newt', 'badger', 'lark', 'crab', 'fox', 'eel', 'raven', 'toad'];
  const r = Math.random;
  return `${a[Math.floor(r() * a.length)]}-${b[Math.floor(r() * b.length)]}-${Math.floor(r() * 900 + 100)}`;
}
