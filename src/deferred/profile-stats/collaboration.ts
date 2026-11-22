/**
 * DEFERRED: not wired into the app. Teammate statistics: who the user plays with most and
 * how much of each team's work the user carried.
 */
import { findClearedRoomIds, findPlayedRooms } from './game-history.aggregator';
import type { CollaborationStats, PartnerStat, ProfileStatsInput } from './profile-stats.types';
import { groupBy, mean, round, safeRatio } from './stats-math';

export const DEFAULT_TOP_PARTNERS = 5;

/** Teammate counts over the rooms the user played. Only JOINED or LEFT members count. */
export function computePartners(input: ProfileStatsInput): PartnerStat[] {
  const playedIds = new Set(findPlayedRooms(input).map((room) => room.id));
  const clearedIds = findClearedRoomIds(input);
  const stats = new Map<string, PartnerStat>();
  for (const participant of input.participants) {
    if (participant.userId === input.userId || !playedIds.has(participant.gameRoomId)) continue;
    if (participant.membershipStatus !== 'JOINED' && participant.membershipStatus !== 'LEFT')
      continue;
    const entry = stats.get(participant.userId) ?? {
      userId: participant.userId,
      sharedGames: 0,
      sharedClears: 0,
      clearRate: 0,
    };
    entry.sharedGames += 1;
    if (clearedIds.has(participant.gameRoomId)) entry.sharedClears += 1;
    stats.set(participant.userId, entry);
  }
  for (const entry of stats.values())
    entry.clearRate = round(safeRatio(entry.sharedClears, entry.sharedGames), 4);
  return [...stats.values()].sort(
    (a, b) =>
      b.sharedGames - a.sharedGames ||
      b.sharedClears - a.sharedClears ||
      a.userId.localeCompare(b.userId),
  );
}

export function aggregateCollaboration(
  input: ProfileStatsInput,
  topN = DEFAULT_TOP_PARTNERS,
): CollaborationStats {
  const partners = computePartners(input);
  const playedIds = new Set(findPlayedRooms(input).map((room) => room.id));
  const turnsByRoom = groupBy(
    input.turns.filter((turn) => playedIds.has(turn.gameRoomId) && turn.status !== 'IN_PROGRESS'),
    (turn) => turn.gameRoomId,
  );

  let ownTurns = 0;
  let allTurns = 0;
  const roomShares: number[] = [];
  for (const roomTurns of turnsByRoom.values()) {
    const own = roomTurns.filter((turn) => turn.playerUserId === input.userId).length;
    ownTurns += own;
    allTurns += roomTurns.length;
    roomShares.push(safeRatio(own, roomTurns.length));
  }

  return {
    uniqueTeammates: partners.length,
    topPartners: partners.slice(0, Math.max(0, topN)),
    contributionShare: round(safeRatio(ownTurns, allTurns), 4),
    avgRoomContribution: round(mean(roomShares), 4),
  };
}
