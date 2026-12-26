'use client'
import { useMemo } from 'react'
import { useListAssetsQuery } from '@/store/apis/assetsApi'
import { useListVideosQuery } from '@/store/apis/videosApi'
import type { Asset } from '@/lib/entities/assets'
import type { Video } from '@/lib/entities/videos'
import { isImage } from './mediaType'
import type { LibraryItem, MediaKind } from './types'

type Filter = { videoType?: Video['videoType']; assetType?: Asset['assetType']; skip?: boolean }

/** The project's saved files of one kind: images are Data → Assets, videos are Data → Videos. */
export function useProjectLibrary(projectId: string, kind: MediaKind, filter: Filter = {}): LibraryItem[] {
  const { assetType, videoType, skip = false } = filter
  const { data: assets = [] } = useListAssetsQuery(projectId, { skip: skip || kind !== 'image' }) as { data?: Asset[] }
  const { data: videos = [] } = useListVideosQuery(projectId, { skip: skip || kind !== 'video' }) as { data?: Video[] }

  return useMemo(() => {
    if (kind === 'video') {
      return videos
        .filter((v) => !videoType || v.videoType === videoType)
        .map(({ id, name, url }) => ({ id, name, url }))
    }
    return assets
      .filter((a) => (a.mimeType ? a.mimeType.startsWith('image/') : isImage(a.url)))
      .filter((a) => !assetType || a.assetType === assetType)
      .map(({ id, name, url }) => ({ id, name, url }))
  }, [kind, assets, videos, assetType, videoType])
}
