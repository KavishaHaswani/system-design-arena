/**
 * XP and levelling.
 *
 * XP is only ever awarded for *demonstrated work*: passing knowledge checks,
 * meeting a simulation objective, passing an assessment. There is no XP for
 * opening a page, and re-passing something already mastered earns nothing.
 * That rule is enforced in `mastery.ts` and asserted in the tests.
 */

export const XP = {
  /** Awarded once per topic, on first mastery. */
  CHECK_PASS: 0, // included in the topic award
  PERFECT_BONUS: 0,
  MILESTONE_PASS: 400,
  BOSS_PASS: 500,
  REVIEW_PASS: 30,
} as const;

/** Cumulative XP required to reach a level. Gentle super-linear curve. */
export function totalXpForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round(120 * (level - 1) ** 1.55);
}

export function levelForXp(xp: number): number {
  let level = 1;
  // The loop is bounded: level 99 needs ~1.2M XP, far above any real total.
  while (level < 99 && totalXpForLevel(level + 1) <= xp) level++;
  return level;
}

export function levelProgress(xp: number): { level: number; into: number; needed: number; percent: number } {
  const level = levelForXp(xp);
  const floor = totalXpForLevel(level);
  const ceiling = totalXpForLevel(level + 1);
  const needed = ceiling - floor;
  const into = xp - floor;
  return { level, into, needed, percent: needed === 0 ? 100 : Math.round((into / needed) * 100) };
}

/** Title shown on the profile, derived from level rather than stored. */
export function rankForLevel(level: number): string {
  if (level >= 18) return "Principal Architect";
  if (level >= 13) return "Staff Engineer";
  if (level >= 9) return "Senior Engineer";
  if (level >= 6) return "Systems Engineer";
  if (level >= 3) return "Junior Engineer";
  return "Apprentice";
}
