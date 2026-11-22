/**
 * DEFERRED: not wired into the app. Input and output shapes for the profile statistics
 * feature. Inputs mirror the persisted entities field by field but are declared here so
 * the folder does not depend on TypeORM classes. Enum-typed columns use the string value
 * unions derived from the shared enums (`${Enum}`), so plain literals can be compared.
 */
import type {
  ExecutionStatus,
  GameRoomParticipantMembershipStatus,
  GameRoomStatus,
  MissionResultJudgeStatus,
  TurnStatus,
} from '@shared/enums';

export type RoomStatusValue = `${GameRoomStatus}`;
export type MembershipStatusValue = `${GameRoomParticipantMembershipStatus}`;
export type TurnStatusValue = `${TurnStatus}`;
export type ExecutionStatusValue = `${ExecutionStatus}`;
export type JudgeStatusValue = `${MissionResultJudgeStatus}`;

export interface RoomRecord {
  id: string;
  ownerUserId: string;
  status: RoomStatusValue;
  difficulty: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ParticipantRecord {
  gameRoomId: string;
  userId: string;
  membershipStatus: MembershipStatusValue;
}

export interface TurnRecord {
  id: string;
  gameRoomId: string;
  missionId: string;
  playerUserId: string;
  turnNumber: number;
  status: TurnStatusValue;
  startedAt: Date;
  deadlineAt: Date;
  endedAt: Date | null;
}

export interface ExecutionRecord {
  id: string;
  gameRoomId: string;
  turnId: string;
  userId: string;
  status: ExecutionStatusValue;
  exitCode: number | null;
  runtimeFailureCode: string | null;
  startedAt: Date | null;
  finishedAt: Date | null;
}

export interface MissionResultRecord {
  gameRoomId: string;
  missionId: string;
  turnId: string;
  judgeStatus: JudgeStatusValue;
  occurredAt: Date;
}

/** Everything the aggregators may read. Callers load only the rows that matter to one user. */
export interface ProfileStatsInput {
  userId: string;
  rooms: readonly RoomRecord[];
  participants: readonly ParticipantRecord[];
  turns: readonly TurnRecord[];
  executions: readonly ExecutionRecord[];
  missionResults: readonly MissionResultRecord[];
}

export interface DateRange {
  /** Inclusive. */
  from?: Date;
  /** Exclusive. */
  to?: Date;
}

export interface GameHistoryStats {
  gamesPlayed: number;
  gamesFinished: number;
  /** Rooms the user joined and later left before the room reached FINISHED. */
  gamesAbandoned: number;
  gamesOwned: number;
  missionsAttempted: number;
  missionsPassed: number;
  /** Passed missions divided by judged missions, 0..1. */
  clearRate: number;
  /** Finished games in which the team passed at least one mission, divided by finished games. */
  winRate: number;
  /** Mean number of JOINED or LEFT members per played room. */
  avgTeamSize: number;
  /** Outcome of the most recent games, newest first. */
  recentForm: RecentGameResult[];
  /** Played games grouped by room difficulty. */
  difficultyBreakdown: BreakdownEntry[];
}

export interface RecentGameResult {
  gameRoomId: string;
  outcome: 'CLEARED' | 'NOT_CLEARED' | 'ABANDONED' | 'ONGOING';
  playedAt: string;
}

export interface BreakdownEntry {
  key: string;
  count: number;
  share: number;
}

export interface TurnPerformanceStats {
  turnsTaken: number;
  turnsSubmitted: number;
  turnsTimedOut: number;
  timeoutRate: number;
  avgTurnSeconds: number;
  medianTurnSeconds: number;
  p90TurnSeconds: number;
  fastestTurnSeconds: number;
  turnSecondsStdDev: number;
  /**
   * Change of mean turn time between the older and newer half of the turns, as a ratio of
   * the older half. Negative means the user is getting faster; 0 with fewer than 4 turns.
   */
  turnTimeTrend: number;
  submissionsPerTurn: number;
  executionsTotal: number;
  executionSuccessRate: number;
  avgExecutionMs: number;
  /** Failed executions grouped by `runtimeFailureCode` (`unknown` when absent). */
  failureBreakdown: BreakdownEntry[];
}

export interface StreakStats {
  /** Streak ending today or yesterday (in the given offset); 0 when the user is idle. */
  currentDailyStreak: number;
  bestDailyStreak: number;
  activeDays: number;
  /** Turns started per weekday in the given offset, index 0 = Sunday. */
  weekdayActivity: number[];
  lastActiveDay: string | null;
  currentClearStreak: number;
  bestClearStreak: number;
}

export interface PartnerStat {
  userId: string;
  sharedGames: number;
  sharedClears: number;
  /** Shared cleared games divided by shared games, 0..1. */
  clearRate: number;
}

export interface CollaborationStats {
  uniqueTeammates: number;
  topPartners: PartnerStat[];
  /** The user's turns divided by all turns in the rooms they played, 0..1. */
  contributionShare: number;
  /** Mean of the per-room contribution shares, 0..1. */
  avgRoomContribution: number;
}

export interface ProfileSummary {
  userId: string;
  computedAt: string;
  range: { from: string | null; to: string | null };
  games: GameHistoryStats;
  turns: TurnPerformanceStats;
  streaks: StreakStats;
  collaboration: CollaborationStats;
}
