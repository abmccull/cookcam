/**
 * Server-side XP awards. Clients may request an action, but they cannot
 * choose the XP amount. Unknown actions receive a small default award.
 */

export const XP_AWARDS: Record<string, number> = {
  SCAN_INGREDIENTS: 15,
  SUCCESSFUL_SCAN: 15,
  APPLY_FILTERS: 5,
  COMPLETE_RECIPE: 75,
  SHARE_RECIPE: 50,
  FIRST_RECIPE_OF_DAY: 50,
  STREAK_BONUS: 25,
  SAVE_RECIPE: 15,
  JOIN_COMPETITION: 20,
  SUBMIT_RATING: 15,
  UNLOCK_ACHIEVEMENT: 150,
  LEVEL_UP: 300,
  COMPLETE_PREFERENCES: 20,
  CREATE_RECIPE: 100,
  CLAIM_RECIPE: 200,
  RECIPE_COMPLETION_PHOTO: 75,
  RECIPE_PROCESS_PHOTO: 40,
  RECIPE_INGREDIENT_PHOTO: 25,
  SOCIAL_SHARE_INSTAGRAM: 60,
  SOCIAL_SHARE_FACEBOOK: 50,
  SOCIAL_SHARE_TWITTER: 45,
  SOCIAL_SHARE_TIKTOK: 80,
  SOCIAL_SHARE_PINTEREST: 55,
  SOCIAL_SHARE_WHATSAPP: 35,
  SOCIAL_SHARE_COPY_LINK: 25,
  BECOME_CREATOR: 500,
  DAILY_DISCOVERY_BONUS: 25,
  HELPFUL_REVIEW: 15,
  DAILY_CHECK_IN: 10,
};

export const DEFAULT_XP_AWARD = 5;
export const MAX_XP_AWARD = 500;

export function resolveXpAward(action: unknown): number {
  if (typeof action !== 'string' || action.trim() === '') {
    return 0;
  }

  const normalized = action.trim().toUpperCase();
  const award = XP_AWARDS[normalized] ?? DEFAULT_XP_AWARD;
  return Math.min(Math.max(award, 0), MAX_XP_AWARD);
}

export function calculateLevel(totalXp: number): number {
  if (!Number.isFinite(totalXp) || totalXp < 0) {
    return 1;
  }
  return Math.floor(totalXp / 100) + 1;
}
