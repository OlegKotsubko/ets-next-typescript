// Everything a broadcast page needs to know about its tournament's media, keyed
// by the rundown's public uuid — the only identifier /air and /preview hold.
import { and, eq, inArray } from 'drizzle-orm'
import { db } from '@/db'
import { assets, rundowns, rundownOverlays, sponsors, videos } from '@/db/schema'
import { loadLineups } from '@/lib/broadcast/lineups'
import { sponsorPicks } from '@/lib/broadcast/sponsors'
import { teamPicks } from '@/lib/broadcast/teams'
import type { PlayerInfo } from '@/lib/broadcast/types'
import type { Asset } from '@/lib/entities/assets'
import { lineupPhoto } from '@/lib/broadcast/lineupPhoto'
import type { Video } from '@/lib/entities/videos'

export type ManifestAsset = Pick<Asset, 'id' | 'name' | 'url' | 'assetType' | 'mimeType' | 'sizeBytes'>
export type ManifestVideo = Pick<Video, 'id' | 'name' | 'url' | 'videoType'>

export type MediaManifest = {
  projectId: number
  assets: ManifestAsset[]
  videos: ManifestVideo[]
  // Media already pinned to this rundown's overlay rows (stinger mixers,
  // background beds), plus the logos of the sponsors and the photos of the
  // players its titles show.
  overlayMedia: string[]
}

export async function getRundownMediaManifest(rundownUuid: string): Promise<MediaManifest | null> {
  const [rundown] = await db.select().from(rundowns).where(eq(rundowns.uuid, rundownUuid))
  if (!rundown) return null
  const projectId = rundown.projectId

  // The neon-http driver has no interactive transactions, so these are three
  // independent selects; issuing them together keeps the page-load cost to one
  // round-trip's latency rather than three.
  const [assetRows, videoRows, overlayRows] = await Promise.all([
    db.select().from(assets).where(eq(assets.projectId, projectId)),
    db.select().from(videos).where(eq(videos.projectId, projectId)),
    db.select().from(rundownOverlays).where(eq(rundownOverlays.rundownId, rundown.id)),
  ])

  const sponsorIds = [...new Set(overlayRows.flatMap((o) => (
    sponsorPicks(o.model, o.data?.widget ?? {}).flatMap((p) => p.ids)
  )))]
  const sponsorLogos = sponsorIds.length
    ? await db.select({ url: sponsors.logoUrl }).from(sponsors)
      .where(and(inArray(sponsors.id, sponsorIds), eq(sponsors.projectId, projectId)))
    : []

  const teamIds = [...new Set(overlayRows.flatMap((o) => (
    teamPicks(o.model, o.data?.widget ?? {}).filter((p) => p.needsPlayers).map((p) => p.id)
  )))]
  const lineups = teamIds.length ? await loadLineups(projectId, teamIds) : new Map<number, PlayerInfo[]>()

  const overlayMedia = [...new Set(
    [
      ...overlayRows.flatMap((o) => [o.inMixer, o.outMixer, o.innerMixer, o.backgroundVideo, o.backgroundImage]),
      ...sponsorLogos.map((l) => l.url),
      ...[...lineups.values()].flat().map((p) => lineupPhoto(p.photos)),
    ]
      .filter((u): u is string => typeof u === 'string' && u.length > 0),
  )]

  return {
    projectId,
    assets: assetRows.map(({ id, name, url, assetType, mimeType, sizeBytes }) => ({
      id, name, url, assetType, mimeType, sizeBytes,
    })),
    videos: videoRows.map(({ id, name, url, videoType }) => ({ id, name, url, videoType })),
    overlayMedia,
  }
}