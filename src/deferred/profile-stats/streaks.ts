/**
 * DEFERRED: not wired into the app. Daily play streaks and consecutive mission clears.
 * Days are calendar days in a fixed UTC offset (minutes east of UTC, e.g. 540 for KST),
 * so results do not depend on the server's own timezone.
 */
import type { ProfileStatsInput, StreakStats } from './profile-stats.types';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** Day number (days since epoch) of `date` in the given offset. */
export function toDayIndex(date: Date, utcOffsetMinutes: number): number {
  return Math.floor((date.getTime() + utcOffsetMinutes * MINUTE_MS) / DAY_MS);
}

/** `YYYY-MM-DD` label of a day index. */
export function dayLabel(dayIndex: number): string {
  return new Date(dayIndex * DAY_MS).toISOString().slice(0, 10);
}

/** Sorted, de-duplicated day indexes of the given activity timestamps. */
export function uniqueActiveDays(dates: readonly Date[], utcOffsetMinutes: number): number[] {
  const days = new Set(dates.map((date) => toDayIndex(date, utcOffsetMinutes)));
  return [...days].sort((a, b) => a - b);
}

/** Count of timestamps per weekday (index 0 = Sunday) in the given offset. */
export function weekdayDistribution(dates: readonly Date[], utcOffsetMinutes: number): number[] {
  const counts = new Array<number>(7).fill(0);
  for (const date of dates) {
    // Day 0 (1970-01-01) was a Thursday, which is weekday 4.
    const weekday = (((toDayIndex(date, utcOffsetMinutes) + 4) % 7) + 7) % 7;
    counts[weekday] += 1;
  }
  return counts;
}

/** Longest run of consecutive day indexes in an ascending list. */
export function bestRun(sortedDays: readonly number[]): number {
  let best = 0;
  let run = 0;
  sortedDays.forEach((day, index) => {
    run = index > 0 && day === sortedDays[index - 1] + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

/** Run of consecutive days ending on `today` or the day before; 0 when the user is idle. */
export function currentRun(sortedDays: readonly number[], today: number): number {
  const last = sortedDays[sortedDays.length - 1];
  if (last === undefined || last < today - 1) return 0;
  let run = 1;
  for (let i = sortedDays.length - 1; i > 0 && sortedDays[i - 1] === sortedDays[i] - 1; i -= 1) {
    run += 1;
  }
  return run;
}

/**
 * Consecutive PASSED results among the user's own judged turns, oldest first. A FAILED or
 * ERROR result breaks the run; the current streak is the run at the end of the history.
 */
export function clearStreaks(input: ProfileStatsInput): {
  current: number;
  best: number;
} {
  const ownTurnIds = new Set(
    input.turns.filter((turn) => turn.playerUserId === input.userId).map((turn) => turn.id),
  );
  const results = input.missionResults
    .filter((result) => ownTurnIds.has(result.turnId))
    .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
  let current = 0;
  let best = 0;
  for (const result of results) {
    current = result.judgeStatus === 'PASSED' ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return { current, best };
}

export function computeStreaks(
  input: ProfileStatsInput,
  now: Date,
  utcOffsetMinutes = 0,
): StreakStats {
  const activity = input.turns
    .filter((turn) => turn.playerUserId === input.userId)
    .map((turn) => turn.startedAt);
  const days = uniqueActiveDays(activity, utcOffsetMinutes);
  const clears = clearStreaks(input);
  const lastDay = days[days.length - 1];
  return {
    currentDailyStreak: currentRun(days, toDayIndex(now, utcOffsetMinutes)),
    bestDailyStreak: bestRun(days),
    activeDays: days.length,
    weekdayActivity: weekdayDistribution(activity, utcOffsetMinutes),
    lastActiveDay: lastDay === undefined ? null : dayLabel(lastDay),
    currentClearStreak: clears.current,
    bestClearStreak: clears.best,
  };
}
