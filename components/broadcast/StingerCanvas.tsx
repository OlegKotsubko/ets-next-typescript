'use client'
import { useCallback, useEffect, useState } from 'react'
import type { OverlayPayload, StingerCue } from '@/lib/broadcast/types'
import { resolveCutPoint } from '@/lib/broadcast/resolveCutPoint'
import { canvasSizeOf, OverlayCanvas } from './OverlayCanvas'
import { StingerVideo } from './StingerVideo'

// Past the stinger's length, a video that never fires `ended` is removed.
const STINGER_CLEAR_MARGIN_MS = 500

// Port of etalon useStingerTransition + the stinger <video> in Air/Preview:
// on a cue, hold the picture that was on screen, play the stinger over the
// whole canvas, and cut to the incoming set at its midpoint. A stinger that
// fails to load never holds the picture back (broadcast fails clear).
export function StingerCanvas({ overlays, stinger }: { overlays: OverlayPayload[]; stinger: StingerCue | null }) {
  const [active, setActive] = useState<StingerCue | null>(null)
  const [held, setHeld] = useState<OverlayPayload[] | null>(null)
  const [duration, setDuration] = useState<number | null>(null)
  // What the previous render displayed: the picture a new cue must hold.
  const [seen, setSeen] = useState<{ seq: number | null; shown: OverlayPayload[] }>({
    seq: stinger?.seq ?? null, shown: overlays,
  })

  const shown = held ?? overlays
  if (stinger && stinger.seq !== seen.seq) {
    // A new cue: freeze the picture that was showing before this render.
    setSeen({ seq: stinger.seq, shown: seen.shown })
    setActive(stinger)
    setHeld(held ?? seen.shown)
    setDuration(null)
  } else if (seen.shown !== shown) {
    setSeen({ seq: seen.seq, shown })
  }

  const end = useCallback(() => {
    setActive(null)
    setHeld(null)
    setDuration(null)
  }, [])

  useEffect(() => {
    if (!active || duration === null) return undefined
    const cutAt = setTimeout(() => setHeld(null), resolveCutPoint(null, duration))
    const clear = setTimeout(end, duration * 1000 + STINGER_CLEAR_MARGIN_MS)
    return () => {
      clearTimeout(cutAt)
      clearTimeout(clear)
    }
  }, [active, duration, end])

  return (
    <>
      <OverlayCanvas overlays={shown}
        cut={active !== null && held === null} />
      {active ? (
        <StingerVideo key={active.seq}
          src={active.src}
          size={canvasSizeOf([...shown, ...overlays])}
          onDuration={setDuration}
          onEnded={end}
          onFail={end} />
      ) : null}
    </>
  )
}
