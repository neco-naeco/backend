/**
 * DEFERRED: not wired into the app. Per-user game history: how many games the user played,
 * finished or left, and how many judged missions they passed.
 */
import type {
  GameHistoryStats,
  ProfileStatsInput,
  RecentGameResult,
  RoomRecord,
} from './profile-stats.types';
import { countBy, mean, round, safeRatio, toBreakdown } from './stats-math';

export const RECENT_FORM_LENGTH = 5;

/** Rooms the user actually took part in: joined (or left later) and past the lobby. */
export function findPlayedRooms(input: ProfileStatsInput): RoomRecord[] {
  const roomsById = new Map(input.rooms.map((room) => [room.id, room]));
  const seen = new Set<string>();
  const played: RoomRecord[] = [];
  for (const participant of input.participants) {
    if (participant.userId !== input.userId) continue;
    if (participant.membershipStatus !== 'JOINED' && participant.membershipStatus !== 'LEFT')
      continue;
    const room = roomsById.get(participant.gameRoomId);
    if (!room || room.status === 'WAITING' || seen.has(room.id)) continue;
    seen.add(room.id);
    played.push(room);
  }
  return played;
}

/** Room ids in which at least one mission was passed, by anyone on the team. */
export function findClearedRoomIds(input: ProfileStatsInput): Set<string> {
  const cleared = new Set<string>();
  for (const result of input.missionResults) {
    if (result.judgeStatus === 'PASSED') cleared.add(result.gameRoomId);
  }
  return cleared;
}

/** Outcome of each played room, newest first, limited to `limit` entries. */
export function buildRecentForm(
  played: readonly RoomRecord[],
  clearedRooms: ReadonlySet<string>,
  leftRoomIds: ReadonlySet<string>,
  limit = RECENT_FORM_LENGTH,
): RecentGameResult[] {
  return [...played]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, Math.max(0, limit))
    .map((room) => {
      let outcome: RecentGameResult['outcome'] = 'ONGOING';
      if (room.status === 'FINISHED' && !leftRoomIds.has(room.id)) {
        outcome = clearedRooms.has(room.id) ? 'CLEARED' : 'NOT_CLEARED';
      } else if (leftRoomIds.has(room.id)) {
        outcome = 'ABANDONED';
      }
      return {
        gameRoomId: room.id,
        outcome,
        playedAt: room.createdAt.toISOString(),
      };
    });
}

export function aggregateGameHistory(input: ProfileStatsInput): GameHistoryStats {
  const played = findPlayedRooms(input);
  const clearedRooms = findClearedRoomIds(input);
  const leftRoomIds = new Set(
    input.participants
      .filter((p) => p.userId === input.userId && p.membershipStatus === 'LEFT')
      .map((p) => p.gameRoomId),
  );

  const finished = played.filter((room) => room.status === 'FINISHED' && !leftRoomIds.has(room.id));
  const abandoned = played.filter((room) => room.status !== 'FINISHED' && leftRoomIds.has(room.id));
  const wonGames = finished.filter((room) => clearedRooms.has(room.id));

  const teamSizes = played.map(
    (room) =>
      input.participants.filter(
        (p) =>
          p.gameRoomId === room.id &&
          (p.membershipStatus === 'JOINED' || p.membershipStatus === 'LEFT'),
      ).length,
  );

  // Only judged results of the user's own turns count towards their personal clear rate.
  const ownTurnIds = new Set(
    input.turns.filter((turn) => turn.playerUserId === input.userId).map((turn) => turn.id),
  );
  const ownResults = input.missionResults.filter((result) => ownTurnIds.has(result.turnId));
  const judged = ownResults.filter((result) => result.judgeStatus !== 'ERROR');
  const passed = judged.filter((result) => result.judgeStatus === 'PASSED');

  return {
    gamesPlayed: played.length,
    gamesFinished: finished.length,
    gamesAbandoned: abandoned.length,
    gamesOwned: played.filter((room) => room.ownerUserId === input.userId).length,
    missionsAttempted: judged.length,
    missionsPassed: passed.length,
    clearRate: round(safeRatio(passed.length, judged.length), 4),
    winRate: round(safeRatio(wonGames.length, finished.length), 4),
    avgTeamSize: round(mean(teamSizes)),
    recentForm: buildRecentForm(played, clearedRooms, leftRoomIds),
    difficultyBreakdown: toBreakdown(countBy(played, (room) => room.difficulty)),
  };
}
