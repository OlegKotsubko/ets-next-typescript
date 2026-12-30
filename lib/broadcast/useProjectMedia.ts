'use client'
import { useEffect, useRef, useState } from 'react'
import type { MediaManifest } from '@/lib/media/manifest'

// Warming is best-effort with a hard ceiling. A show must not sit behind a slow
// or dead media host — the same doctrine as EXIT_TIMEOUT_MS in OverlayCanvas:
// broadcast fails clear.
const WARM_TIMEOUT_MS = 8000

const VIDEO_EXT = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i

type WarmTarget = { url: string; kind: 'image' | 'video' }

function classify(url: string, mimeType?: string | null): WarmTarget['kind'] {
  if (mimeType?.startsWith('video/')) return 'video'
  if (mimeType?.startsWith('image/')) return 'image'
  // Unknown extensions fall through to the image path on purpose: the request
  // still populates the HTTP cache even when decoding fails, which is the whole
  // point of warming.
  return VIDEO_EXT.test(url) ? 'video' : 'image'
}

function collectTargets(m: MediaManifest): WarmTarget[] {
  const seen = new Map<string, WarmTarget>()
  const add = (url: string, kind: WarmTarget['kind']) => {
    if (url && !seen.has(url)) seen.set(url, { url, kind })
  }
  for (const a of m.assets) add(a.url, classify(a.url, a.mimeType))
  for (const v of m.videos) add(v.url, 'video')
  for (const url of m.overlayMedia) add(url, classify(url))
  return [...seen.values()]
}

function warmImage(url: string, held: unknown[]): Promise<void> {
  const img = new Image()
  held.push(img)
  img.src = url
  // decode() is the only way to pay the decode cost up front, but jsdom (and
  // older browsers) lack it — fall back to the load/error events.
  if (typeof img.decode === 'function') return img.decode().then(() => {}, () => {})
  return new Promise<void>((resolve) => {
    img.addEventListener('load', () => resolve(), { once: true })
    img.addEventListener('error', () => resolve(), { once: true })
  })
}

function warmVideo(url: string, held: unknown[]): Promise<void> {
  const video = document.createElement('video')
  video.muted = true
  video.preload = 'auto'
  video.src = url
  held.push(video)
  // No explicit load(): assigning src already kicks off resource selection, and
  // preload="auto" tells the browser to buffer through.
  return new Promise<void>((resolve) => {
    video.addEventListener('canplaythrough', () => resolve(), { once: true })
    video.addEventListener('error', () => resolve(), { once: true })
  })
}

// The theme's CSS declares the fonts, and the page preloads their files, but the
// browser only prepares a font once some text uses it. Loading each declared
// face here means the first title finds it ready.
async function warmFonts(): Promise<void> {
  if (!document.fonts) return // jsdom
  if (document.readyState !== 'complete') {
    await new Promise<void>((resolve) => { window.addEventListener('load', () => resolve(), { once: true }) })
  }
  await Promise.allSettled([...document.fonts].map((face) => face.load()))
}

async function warm(manifest: MediaManifest, held: unknown[]): Promise<void> {
  const targets = collectTargets(manifest)
  if (targets.length === 0) return
  const work = Promise.allSettled(
    targets.map((t) => (t.kind === 'video' ? warmVideo(t.url, held) : warmImage(t.url, held))),
  )
  const budget = new Promise<void>((resolve) => { setTimeout(resolve, WARM_TIMEOUT_MS) })
  await Promise.race([work, budget])
}

/**
 * Loads the rundown's media manifest and warms the browser cache from it, so the
 * first take of a show paints from cache instead of the network.
 *
 * `warmed` reports that warming has settled (or hit its budget). It is
 * informational — nothing should be gated on it.
 */
export function useProjectMedia(rundownUuid: string) {
  const [manifest, setManifest] = useState<MediaManifest | null>(null)
  const [warmed, setWarmed] = useState(false)
  // Warmed elements are kept referenced for the life of the page: a decoded
  // image the GC collects is a decode paid for twice.
  const held = useRef<unknown[]>([])

  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false
    const heldForRun = held.current

    // On its own: fonts do not depend on the manifest, so neither waits for the other.
    void warmFonts()
    void (async () => {
      try {
        const res = await fetch(`/api/broadcast/${rundownUuid}/media`, { signal: controller.signal })
        if (!res.ok) throw new Error(`media manifest ${res.status}`)
        const data: MediaManifest = await res.json()
        if (cancelled) return
        setManifest(data)
        await warm(data, heldForRun)
      } catch {
        // No manifest means cold media — degraded, not
        // broken. Never let it reach the page.
      } finally {
        if (!cancelled) setWarmed(true)
      }
    })()

    return () => {
      cancelled = true
      controller.abort()
      heldForRun.length = 0
    }
  }, [rundownUuid])

  return { manifest, warmed }
}