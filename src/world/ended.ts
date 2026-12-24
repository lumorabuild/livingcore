// The experiment ended: the UTC day of the last turn. While this is set no tick runs, no gift is sold, and no note or
// lent model is taken. To let the island live again, revert the commit that added this file (it also holds the cron,
// the budget and the wording of the pages).
export const ENDED_ON: string | null = '2026-12-24';
export const ENDED_LABEL = '24 December 2026';
