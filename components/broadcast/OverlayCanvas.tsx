'use client'
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { getOverlayRender } from '@/lib/overlays/render'
import { sortByLayer } from '@/lib/broadcast/liveReducer'
import type { OverlayPayload } from '@/lib/broadcast/types'

// A departing overlay is held on screen until its exit timeline finishes. If
// that never happens — a broken animation, a timeline that never resolves — the
// operator pressed hide and the overlay must still go. Broadcast fails clear.
const EXIT_TIMEOUT_MS = 2000

function OverlayHost({
  overlay, leaving, onExited,
}: {
  overlay: OverlayPayload
  leaving: boolean
  onExited: (id: number) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const entry = getOverlayRender(overlay.model)
  const { id, model } = overlay
  // Animations target the overlay's OWN root, not this host wrapper — the
  // wrapper spans the whole 1920×1080 canvas, so scaling it moves the content
  // toward the canvas centre instead of its own box.
  const rootEl = () => (ref.current?.firstElementChild as HTMLElement | null) ?? null

  useLayoutEffect(() => {
    if (leaving) return
    const el = rootEl()
    // Re-read the registry rather than closing over `entry`, so the effect keys
    // on the model and a re-taken overlay replays its enter animation.
    const render = getOverlayRender(model)
    if (el && render) render.animationIn(el)
  }, [model, leaving])

  useLayoutEffect(() => {
    if (!leaving) return undefined
    const done = () => onExited(id)
    const el = rootEl()
    const render = getOverlayRender(model)
    if (!el || !render) {
      // Nothing to animate — drop it on the next tick (never synchronously:
      // that would be a setState inside an effect).
      const t = setTimeout(done, 0)
      return () => clearTimeout(t)
    }
    const timeline = render.animationOut(el)
    timeline.eventCallback('onComplete', done)
    const fallback = setTimeout(done, EXIT_TIMEOUT_MS)
    return () => {
      clearTimeout(fallback)
      // revert() restores the pre-exit visual state, so an overlay re-taken
      // mid-exit doesn't replay its enter animation from a half-faded snapshot.
      if (timeline.revert) timeline.revert()
      else if (timeline.kill) timeline.kill()
    }
  }, [leaving, model, id, onExited])

  if (!entry) return null
  const { Component } = entry
  return (
    <div ref={ref}
      style={{ position: 'absolute', inset: 0, zIndex: overlay.layer }}>
      <Component data={overlay.data} />
    </div>
  )
}

export function OverlayCanvas({ overlays }: { overlays: OverlayPayload[] }) {
  const [leaving, setLeaving] = useState<OverlayPayload[]>([])
  // The incoming array is rebuilt on every render (it is sorted/filtered
  // upstream), so track the SET of ids rather than array identity.
  const key = overlays.map((o) => o.id).join(',')
  const [seen, setSeen] = useState<{ key: string; list: OverlayPayload[] }>({ key, list: overlays })

  // React's "adjust state when props change" pattern: an id that was in the set
  // and no longer is has been hidden, and starts its exit.
  if (seen.key !== key) {
    const liveIds = new Set(overlays.map((o) => o.id))
    const departed = seen.list.filter((o) => !liveIds.has(o.id))
    setSeen({ key, list: overlays })
    setLeaving((prev) => [...prev.filter((o) => !liveIds.has(o.id)), ...departed])
  }

  const onExited = useCallback((id: number) => {
    setLeaving((prev) => prev.filter((o) => o.id !== id))
  }, [])

  // Live overlays render from the incoming payload (so live_update lands);
  // departing ones from the retained copy. Filtering by the live ids here means
  // a re-taken overlay is never drawn twice, even before state settles.
  const liveIds = new Set(overlays.map((o) => o.id))
  const departing = leaving.filter((o) => !liveIds.has(o.id))

  return (
    <div style={{ position: 'fixed', inset: 0, width: 1920, height: 1080, overflow: 'hidden' }}>
      {sortByLayer([...overlays, ...departing]).map((o) => <OverlayHost key={o.id}
        overlay={o}
        leaving={!liveIds.has(o.id)}
        onExited={onExited} />)}
    </div>
  )
}
