'use client'
import { createContext, useContext, useEffect, useMemo } from 'react'
import { useProjectMedia } from '@/lib/broadcast/useProjectMedia'
import { themeCssVars } from '@/lib/media/cssVars'
import type { ManifestAsset, ManifestVideo, MediaManifest } from '@/lib/media/manifest'

const MediaContext = createContext<MediaManifest | null>(null)

/**
 * Gives a broadcast page its tournament's media: writes the active theme to
 * `:root` as CSS custom properties (the channel overlays already read through
 * `var(--color-primary)` and friends) and warms every file the show will need.
 *
 * Children render immediately and unconditionally. An overlay taken before the
 * manifest arrives paints its SCSS fallback and re-paints themed when the
 * variables land — always better than a page that renders nothing.
 */
export function MediaProvider({ rundownUuid, children }: { rundownUuid: string; children: React.ReactNode }) {
  const { manifest } = useProjectMedia(rundownUuid)

  useEffect(() => {
    if (!manifest) return undefined
    const vars = themeCssVars(manifest.theme, manifest.assets)
    const root = document.documentElement
    for (const [key, value] of Object.entries(vars)) root.style.setProperty(key, value)
    return () => {
      for (const key of Object.keys(vars)) root.style.removeProperty(key)
    }
  }, [manifest])

  return <MediaContext.Provider value={manifest}>
    {children}
  </MediaContext.Provider>
}

export function useProjectManifest(): MediaManifest | null {
  return useContext(MediaContext)
}

/**
 * Escape hatch for media a CSS variable cannot carry — a `<video>` src, a
 * `srcset`. Prefer the theme variables for anything a stylesheet can express:
 * an overlay's contract is still its `data` prop plus the theme.
 */
export function useProjectAsset(name: string): ManifestAsset | undefined {
  const manifest = useProjectManifest()
  const wanted = name.trim().toLowerCase()
  return useMemo(
    () => manifest?.assets.find((a) => a.name.trim().toLowerCase() === wanted),
    [manifest, wanted],
  )
}

/** The project's assets of one kind (`decor` | `background`), in insertion order. */
export function useProjectAssets(assetType: ManifestAsset['assetType']): ManifestAsset[] {
  const manifest = useProjectManifest()
  return useMemo(
    () => manifest?.assets.filter((a) => a.assetType === assetType) ?? [],
    [manifest, assetType],
  )
}

export function useProjectVideos(videoType: ManifestVideo['videoType']): ManifestVideo[] {
  const manifest = useProjectManifest()
  return useMemo(
    () => manifest?.videos.filter((v) => v.videoType === videoType) ?? [],
    [manifest, videoType],
  )
}