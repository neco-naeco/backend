/**
 * DEFERRED: not wired into the app. Per-user turn metrics: how long turns take, how often
 * they time out, and how the user's code executions end.
 */
import type { ProfileStatsInput, TurnPerformanceStats, TurnRecord } from './profile-stats.types';
import {
  countBy,
  mean,
  median,
  percentile,
  round,
  safeRatio,
  standardDeviation,
  toBreakdown,
} from './stats-math';

/** Seconds a finished turn lasted, capped at the allotted time (deadline - start). */
export function turnDurationSeconds(turn: TurnRecord): number | null {
  if (!turn.endedAt) return null;
  const elapsed = turn.endedAt.getTime() - turn.startedAt.getTime();
  const allotted = turn.deadlineAt.getTime() - turn.startedAt.getTime();
  if (elapsed < 0) return null;
  return Math.min(elapsed, Math.max(allotted, 0)) / 1000;
}

export const MIN_TURNS_FOR_TREND = 4;

/** Relative change of mean duration from the older half to the newer half (chronological input). */
export function durationTrend(chronologicalSeconds: readonly number[]): number {
  if (chronologicalSeconds.length < MIN_TURNS_FOR_TREND) return 0;
  const middle = Math.floor(chronologicalSeconds.length / 2);
  const older = mean(chronologicalSeconds.slice(0, middle));
  const newer = mean(chronologicalSeconds.slice(chronologicalSeconds.length - middle));
  return round(safeRatio(newer - older, older), 4);
}

export function aggregateTurnPerformance(input: ProfileStatsInput): TurnPerformanceStats {
  const ownTurns = input.turns.filter((turn) => turn.playerUserId === input.userId);
  const finishedTurns = ownTurns.filter((turn) => turn.status !== 'IN_PROGRESS');
  const submitted = finishedTurns.filter((turn) => turn.status === 'SUBMITTED');
  const timedOut = finishedTurns.filter((turn) => turn.status === 'TIMEOUT');

  const chronological = [...finishedTurns].sort(
    (a, b) => a.startedAt.getTime() - b.startedAt.getTime(),
  );
  const durations = chronological
    .map(turnDurationSeconds)
    .filter((seconds): seconds is number => seconds !== null);

  const ownTurnIds = new Set(ownTurns.map((turn) => turn.id));
  const executions = input.executions.filter(
    (execution) => execution.userId === input.userId && ownTurnIds.has(execution.turnId),
  );
  // PENDING and RUNNING executions have no outcome yet and stay out of the success rate.
  const settled = executions.filter((e) => e.status !== 'PENDING' && e.status !== 'RUNNING');
  const succeeded = settled.filter((e) => e.status === 'SUCCESS');
  const failed = settled.filter((e) => e.status !== 'SUCCESS');
  const runtimes = settled
    .filter((e) => e.startedAt && e.finishedAt)
    .map((e) => (e.finishedAt as Date).getTime() - (e.startedAt as Date).getTime())
    .filter((ms) => ms >= 0);

  return {
    turnsTaken: finishedTurns.length,
    turnsSubmitted: submitted.length,
    turnsTimedOut: timedOut.length,
    timeoutRate: round(safeRatio(timedOut.length, finishedTurns.length), 4),
    avgTurnSeconds: round(mean(durations)),
    medianTurnSeconds: round(median(durations)),
    p90TurnSeconds: round(percentile(durations, 90)),
    fastestTurnSeconds: round(durations.length > 0 ? Math.min(...durations) : 0),
    turnSecondsStdDev: round(standardDeviation(durations)),
    turnTimeTrend: durationTrend(durations),
    submissionsPerTurn: round(safeRatio(executions.length, finishedTurns.length)),
    executionsTotal: executions.length,
    executionSuccessRate: round(safeRatio(succeeded.length, settled.length), 4),
    avgExecutionMs: round(mean(runtimes)),
    failureBreakdown: toBreakdown(countBy(failed, (e) => e.runtimeFailureCode ?? 'unknown')),
  };
}
