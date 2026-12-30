'use client'
import { createContext, useContext, useMemo } from 'react'
import { useProjectMedia } from '@/lib/broadcast/useProjectMedia'
import type { ManifestAsset, MediaManifest } from '@/lib/media/manifest'

const MediaContext = createContext<MediaManifest | null>(null)

/**
 * Gives a broadcast page its tournament's media and warms every file the show
 * will need. The theme (CSS and fonts) does not pass through here: the page's
 * layout links it in the first HTML (BroadcastTheme).
 *
 * Children render immediately and unconditionally — always better than a page
 * that renders nothing.
 */
export function MediaProvider({ rundownUuid, children }: { rundownUuid: string; children: React.ReactNode }) {
  const { manifest } = useProjectMedia(rundownUuid)

  return <MediaContext.Provider value={manifest}>
    {children}
  </MediaContext.Provider>
}

export function useProjectManifest(): MediaManifest | null {
  return useContext(MediaContext)
}

/**
 * Escape hatch for media a CSS variable cannot carry — a `<video>` src, a
 * `srcset`. An overlay's contract is still its `data` prop plus the theme's CSS.
 */
export function useProjectAsset(name: string): ManifestAsset | undefined {
  const manifest = useProjectManifest()
  const wanted = name.trim().toLowerCase()
  return useMemo(
    () => manifest?.assets.find((a) => a.name.trim().toLowerCase() === wanted),
    [manifest, wanted],
  )
}
