import { and, asc, eq, inArray } from 'drizzle-orm'
import { db } from '@/db'
import { playerPhotos, players, teamPlayers } from '@/db/schema'
import type { PlayerInfo } from './types'

/** Each team's players in seat order, seats counted from 1; no entry for a team without players. */
export async function loadLineups(projectId: number, teamIds: number[]): Promise<Map<number, PlayerInfo[]>> {
  const members = await db.select({
    teamId: teamPlayers.teamId,
    id: players.id,
    nickname: players.nickname,
    firstName: players.firstName,
    lastName: players.lastName,
    country: players.country,
    isCaptain: teamPlayers.isCaptain,
    isStandIn: teamPlayers.isStandIn,
  }).from(teamPlayers)
    .innerJoin(players, eq(players.id, teamPlayers.playerId))
    .where(and(inArray(teamPlayers.teamId, teamIds), eq(players.projectId, projectId)))
    .orderBy(asc(teamPlayers.seat), asc(teamPlayers.id))

  const lineups = new Map<number, PlayerInfo[]>()
  if (!members.length) return lineups

  const photos = await db.select({ playerId: playerPhotos.playerId, photoType: playerPhotos.photoType, url: playerPhotos.url })
    .from(playerPhotos)
    .where(inArray(playerPhotos.playerId, members.map((m) => m.id)))

  for (const { teamId, ...player } of members) {
    const lineup = lineups.get(teamId) ?? []
    // Counted here, not read from the row: deleting a player leaves a gap in
    // the stored seats, and a title needs 1, 2, 3….
    lineup.push({
      ...player,
      seat: lineup.length + 1,
      photos: Object.fromEntries(photos.filter((p) => p.playerId === player.id).map((p) => [p.photoType, p.url])),
    })
    lineups.set(teamId, lineup)
  }
  return lineups
}
