// Seeded RNG utilities (mulberry32 seeded from a string hash)
const RNG = {
  hashString(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  },
  make(seedStr) {
    let a = RNG.hashString(String(seedStr));
    const f = () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1));
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    f.chance = (p) => f() < p;
    f.shuffle = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(f() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };
    f.weighted = (items, weightFn) => {
      const total = items.reduce((s, it) => s + weightFn(it), 0);
      let r = f() * total;
      for (const it of items) { r -= weightFn(it); if (r <= 0) return it; }
      return items[items.length - 1];
    };
    return f;
  },
  randomSeed() {
    const a = ['brass', 'cog', 'steam', 'quill', 'lens', 'gear', 'ember', 'ink', 'copper', 'valve', 'aether', 'rivet'];
    const b = ['owl', 'otter', 'moth', 'heron', 'newt', 'badger', 'lark', 'crab', 'fox', 'eel', 'raven', 'toad'];
    const r = Math.random;
    return `${a[Math.floor(r() * a.length)]}-${b[Math.floor(r() * b.length)]}-${Math.floor(r() * 900 + 100)}`;
  },
};
