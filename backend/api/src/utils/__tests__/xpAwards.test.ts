import { calculateLevel, resolveXpAward, XP_AWARDS, MAX_XP_AWARD } from '../xpAwards';

describe('resolveXpAward', () => {
  it('returns the mapped award for a known action', () => {
    expect(resolveXpAward('COMPLETE_RECIPE')).toBe(XP_AWARDS.COMPLETE_RECIPE);
    expect(resolveXpAward('scan_ingredients')).toBe(XP_AWARDS.SCAN_INGREDIENTS);
  });

  it('ignores empty or non-string actions', () => {
    expect(resolveXpAward('')).toBe(0);
    expect(resolveXpAward('   ')).toBe(0);
    expect(resolveXpAward(75)).toBe(0);
    expect(resolveXpAward(undefined)).toBe(0);
  });

  it('caps unknown actions at the default award', () => {
    expect(resolveXpAward('NOT_A_REAL_ACTION')).toBe(5);
    expect(resolveXpAward('NOT_A_REAL_ACTION')).toBeLessThanOrEqual(MAX_XP_AWARD);
  });
});

describe('calculateLevel', () => {
  it('starts at level 1 and increases every 100 XP', () => {
    expect(calculateLevel(0)).toBe(1);
    expect(calculateLevel(99)).toBe(1);
    expect(calculateLevel(100)).toBe(2);
    expect(calculateLevel(250)).toBe(3);
  });

  it('rejects invalid totals', () => {
    expect(calculateLevel(-10)).toBe(1);
    expect(calculateLevel(Number.NaN)).toBe(1);
  });
});
