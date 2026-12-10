import { describe, expect, it } from 'vitest';
import { BALANCE, CARD_IDS, CARDS, DISC_IDS, RARITY_COST, RELICS, WARD_OF, WARDS } from '../src/content';

describe('content', () => {
  it('every card does something (or is a curse)', () => {
    for (const c of Object.values(CARDS)) {
      if (c.unplayable) continue;
      expect(c.parts.length + (c.draw ?? 0) + (c.income ?? 0), c.id).toBeGreaterThan(0);
    }
  });

  it('every colour offers at least three roles, so card rewards can always differ in role', () => {
    for (const d of DISC_IDS) {
      const roles = new Set(
        Object.values(CARDS)
          .filter((c) => c.color === d && RARITY_COST[c.rarity])
          .map((c) => c.role),
      );
      expect(roles.size, d).toBeGreaterThanOrEqual(3);
    }
  });

  it('ids match their keys', () => {
    for (const [k, c] of Object.entries(CARDS)) expect(c.id).toBe(k);
    for (const [k, r] of Object.entries(RELICS)) expect(r.id).toBe(k);
  });

  it('relic glyphs are distinct', () => {
    const glyphs = Object.values(RELICS).map((r) => r.glyph);
    expect(new Set(glyphs).size).toBe(glyphs.length);
  });

  it('wards and disciplines map one-to-one', () => {
    for (const d of DISC_IDS) expect(WARDS[WARD_OF[d]].disc).toBe(d);
  });

  it('the starter deck uses real cards', () => {
    for (const id of Object.keys(BALANCE.starterDeck)) expect(CARD_IDS).toContain(id);
  });
});
