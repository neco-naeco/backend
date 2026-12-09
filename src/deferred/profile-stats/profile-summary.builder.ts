/**
 * DEFERRED: not wired into the app. Combines every aggregator into one profile summary.
 * An optional date range narrows the input first; a user with no games gets zeroed stats.
 */
import { aggregateCollaboration } from './collaboration';
import { aggregateGameHistory } from './game-history.aggregator';
import type { DateRange, ProfileStatsInput, ProfileSummary } from './profile-stats.types';
import { computeStreaks } from './streaks';
import { aggregateTurnPerformance } from './turn-performance.aggregator';

export interface ProfileSummaryOptions {
  range?: DateRange;
  /** Minutes east of UTC used for daily streaks. Defaults to 0 (UTC). */
  utcOffsetMinutes?: number;
  topPartners?: number;
  /** Injectable clock for deterministic output. */
  now?: Date;
}

function inRange(date: Date, range: DateRange | undefined): boolean {
  if (!range) return true;
  const time = date.getTime();
  if (range.from && time < range.from.getTime()) return false;
  if (range.to && time >= range.to.getTime()) return false;
  return true;
}

/**
 * Keeps rooms created in the range, plus turns started and results judged in the range.
 * Participants and executions follow the rooms and turns that survived.
 */
export function filterInputByRange(input: ProfileStatsInput, range?: DateRange): ProfileStatsInput {
  if (!range || (!range.from && !range.to)) return input;
  const rooms = input.rooms.filter((room) => inRange(room.createdAt, range));
  const roomIds = new Set(rooms.map((room) => room.id));
  const turns = input.turns.filter((turn) => inRange(turn.startedAt, range));
  const turnIds = new Set(turns.map((turn) => turn.id));
  return {
    userId: input.userId,
    rooms,
    participants: input.participants.filter((p) => roomIds.has(p.gameRoomId)),
    turns,
    executions: input.executions.filter((execution) => turnIds.has(execution.turnId)),
    missionResults: input.missionResults.filter((result) => inRange(result.occurredAt, range)),
  };
}

export function buildProfileSummary(
  input: ProfileStatsInput,
  options: ProfileSummaryOptions = {},
): ProfileSummary {
  const { from, to } = options.range ?? {};
  if (from && to && from.getTime() >= to.getTime()) {
    throw new RangeError('Profile range must start before it ends.');
  }
  const now = options.now ?? new Date();
  const scoped = filterInputByRange(input, options.range);
  return {
    userId: input.userId,
    computedAt: now.toISOString(),
    range: {
      from: options.range?.from?.toISOString() ?? null,
      to: options.range?.to?.toISOString() ?? null,
    },
    games: aggregateGameHistory(scoped),
    turns: aggregateTurnPerformance(scoped),
    streaks: computeStreaks(scoped, now, options.utcOffsetMinutes ?? 0),
    collaboration: aggregateCollaboration(scoped, options.topPartners),
  };
}
