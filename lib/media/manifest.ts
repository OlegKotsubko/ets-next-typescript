// Everything a broadcast page needs to know about its tournament's media, keyed
// by the rundown's public uuid — the only identifier /air and /preview hold.
import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { assets, rundowns, rundownOverlays, themes, videos } from '@/db/schema'
import type { Asset } from '@/lib/entities/assets'
import type { Video } from '@/lib/entities/videos'
import type { ThemeColor } from '@/lib/entities/themes'

export type ManifestAsset = Pick<Asset, 'id' | 'name' | 'url' | 'assetType' | 'mimeType' | 'sizeBytes'>
export type ManifestVideo = Pick<Video, 'id' | 'name' | 'url' | 'videoType'>

export type MediaManifest = {
  projectId: number
  assets: ManifestAsset[]
  videos: ManifestVideo[]
  theme: { id: number; name: string; colors: ThemeColor[]; assetIds: number[] } | null
  // Media already pinned to this rundown's overlay rows (stinger mixers,
  // background beds). Nothing renders these yet — the stinger pass is deferred —
  // but they are files the show will pull, so they are worth warming.
  overlayMedia: string[]
}

export async function getRundownMediaManifest(rundownUuid: string): Promise<MediaManifest | null> {
  const [rundown] = await db.select().from(rundowns).where(eq(rundowns.uuid, rundownUuid))
  if (!rundown) return null
  const projectId = rundown.projectId

  // The neon-http driver has no interactive transactions, so these are four
  // independent selects; issuing them together keeps the page-load cost to one
  // round-trip's latency rather than four.
  const [assetRows, videoRows, themeRows, overlayRows] = await Promise.all([
    db.select().from(assets).where(eq(assets.projectId, projectId)),
    db.select().from(videos).where(eq(videos.projectId, projectId)),
    db.select().from(themes).where(and(eq(themes.projectId, projectId), eq(themes.isActive, true))),
    db.select().from(rundownOverlays).where(eq(rundownOverlays.rundownId, rundown.id)),
  ])

  const [theme] = themeRows

  const overlayMedia = [...new Set(
    overlayRows
      .flatMap((o) => [o.inMixer, o.outMixer, o.innerMixer, o.backgroundVideo, o.backgroundImage])
      .filter((u): u is string => typeof u === 'string' && u.length > 0),
  )]

  return {
    projectId,
    assets: assetRows.map(({ id, name, url, assetType, mimeType, sizeBytes }) => ({
      id, name, url, assetType, mimeType, sizeBytes,
    })),
    videos: videoRows.map(({ id, name, url, videoType }) => ({ id, name, url, videoType })),
    theme: theme
      ? { id: theme.id, name: theme.name, colors: theme.colors, assetIds: theme.assetIds }
      : null,
    overlayMedia,
  }
}