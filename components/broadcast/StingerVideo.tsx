'use client'
import { useEffect, useRef } from 'react'
import { DEFAULT_SIZE, type OverlaySize } from '@/lib/overlays/size'

// A stinger that never reports its length within this window is treated as
// broken: the overlay shows / clears without it. Broadcast fails clear.
export const STINGER_LOAD_TIMEOUT_MS = 1000

// Port of etalon design/components/VideoMixer: a full-canvas transition video
// played over every layer. Callbacks are read through a ref so a re-render
// never restarts the load timeout.
export function StingerVideo({
  src, size = DEFAULT_SIZE, onDuration, onEnded, onFail,
}: {
  src: string
  /** The canvas it covers. */
  size?: OverlaySize
  onDuration: (sec: number) => void
  onEnded?: () => void
  onFail: () => void
}) {
  const loaded = useRef(false)
  const cb = useRef({ onDuration, onEnded, onFail })
  useEffect(() => { cb.current = { onDuration, onEnded, onFail } })

  useEffect(() => {
    loaded.current = false
    const t = setTimeout(() => { if (!loaded.current) cb.current.onFail() }, STINGER_LOAD_TIMEOUT_MS)
    return () => clearTimeout(t)
  }, [src])

  return (
    <video data-testid="stinger"
      data-src={src}
      src={src}
      muted
      autoPlay
      playsInline
      preload="auto"
      aria-hidden="true"
      onLoadedMetadata={(e) => {
        const sec = e.currentTarget.duration
        if (!Number.isFinite(sec) || sec <= 0) {
          cb.current.onFail()
          return
        }
        loaded.current = true
        cb.current.onDuration(sec)
      }}
      onEnded={() => cb.current.onEnded?.()}
      onError={() => cb.current.onFail()}
      style={{
        position: 'fixed', top: 0, left: 0, ...size, objectFit: 'cover', zIndex: 1000, pointerEvents: 'none',
      }} />
  )
}
