'use client'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getOverlayRender } from '@/lib/overlays/render'
import { useEnterAnimation } from '@/lib/overlays/useEnterAnimation'
import { sortByLayer } from '@/lib/broadcast/liveReducer'
import type { OverlayPayload } from '@/lib/broadcast/types'
import { resolveCutPoint } from '@/lib/broadcast/resolveCutPoint'
import { StingerVideo } from './StingerVideo'

// A departing overlay is held on screen until its exit timeline finishes. If
// that never happens — a broken animation, a timeline that never resolves — the
// operator pressed hide and the overlay must still go. Broadcast fails clear.
const EXIT_TIMEOUT_MS = 2000
// With an out-stinger, its `ended` event removes the overlay; this margin past
// the video's length covers a video that never reports ending.
const OUT_STINGER_CLEAR_MARGIN_MS = 500

function OverlayHost({
  overlay, leaving, onExited,
}: {
  overlay: OverlayPayload
  leaving: boolean
  onExited: (id: number) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const entry = getOverlayRender(overlay.model)
  const { model, id, inMixer, outMixer, inCutPoint, outCutPoint } = overlay
  const done = useCallback(() => onExited(id), [onExited, id])
  // Animations target the overlay's OWN root, not this host wrapper — the
  // wrapper spans the whole 1920×1080 canvas, so scaling it moves the content
  // toward the canvas centre instead of its own box.
  const rootEl = () => (ref.current?.firstElementChild as HTMLElement | null) ?? null

  // ── In-stinger (etalon <Animation>): the content mounts at the cut point.
  const [revealed, setRevealed] = useState(!inMixer)
  const [inDuration, setInDuration] = useState<number | null>(null)
  const [inOver, setInOver] = useState(false) // ended or failed → unmount it
  const failIn = useCallback(() => {
    setRevealed(true)
    setInOver(true)
  }, [])
  useEffect(() => {
    if (revealed || inDuration === null) return undefined
    const t = setTimeout(() => setRevealed(true), resolveCutPoint(inCutPoint, inDuration))
    return () => clearTimeout(t)
  }, [revealed, inDuration, inCutPoint])
  // A stinger that stalls never fires `ended`; don't leave its frozen frame
  // over air — unmount it at its length + a margin, like the out-stinger.
  useEffect(() => {
    if (inOver || inDuration === null) return undefined
    const t = setTimeout(() => setInOver(true), inDuration * 1000 + OUT_STINGER_CLEAR_MARGIN_MS)
    return () => clearTimeout(t)
  }, [inOver, inDuration])

  // ── Out-stinger state, reset when the overlay is re-taken mid-exit.
  const [outDuration, setOutDuration] = useState<number | null>(null)
  const [outFailed, setOutFailed] = useState(false)
  const [prevLeaving, setPrevLeaving] = useState(leaving)
  if (prevLeaving !== leaving) {
    setPrevLeaving(leaving)
    // A hide after the reveal interrupts the in-stinger for good: a re-take
    // must not replay it over content that is already visible. (Before the
    // reveal the host is dropped anyway, and must keep its stinger to reveal.)
    if (leaving && revealed) setInOver(true)
    if (!leaving) {
      setOutDuration(null)
      setOutFailed(false)
    }
  }
  const playOut = leaving && revealed && Boolean(outMixer) && !outFailed
  // The exit timeline's completion only removes the overlay when no stinger
  // owns the removal; read through a ref so a stinger failing mid-exit hands
  // removal back without replaying the exit animation.
  const playOutRef = useRef(playOut)
  const exitFinished = useRef(false)
  useLayoutEffect(() => { playOutRef.current = playOut })

  // Skipped while leaving, so a re-take mid-exit replays the entrance; and
  // until revealed, so it plays on the content's first frame.
  useEnterAnimation(ref, model, { skip: leaving || !revealed })

  useLayoutEffect(() => {
    if (!leaving) {
      if (ref.current) ref.current.style.opacity = ''
      return undefined
    }
    exitFinished.current = false
    const el = rootEl()
    const render = getOverlayRender(model)
    if (!revealed || !el || !render) {
      // Nothing on screen / nothing to animate — drop it on the next tick
      // (never synchronously: that would be a setState inside an effect).
      const t = setTimeout(done, 0)
      return () => clearTimeout(t)
    }
    const finish = () => {
      exitFinished.current = true
      if (!playOutRef.current) done()
    }
    const timeline = render.animationOut(el)
    timeline.eventCallback('onComplete', finish)
    const fallback = setTimeout(finish, EXIT_TIMEOUT_MS)
    return () => {
      clearTimeout(fallback)
      // revert() restores the pre-exit visual state, so an overlay re-taken
      // mid-exit doesn't replay its enter animation from a half-faded snapshot.
      if (timeline.revert) timeline.revert()
      else if (timeline.kill) timeline.kill()
    }
    // revealed is read once at the start of the exit on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, model, done])

  // Out-stinger timing: fade at the cut point, remove when it ends (or, if it
  // never fires `ended`, at its length + a margin).
  useEffect(() => {
    if (!playOut || outDuration === null) return undefined
    const fade = setTimeout(() => {
      if (ref.current) ref.current.style.opacity = '0'
    }, resolveCutPoint(outCutPoint, outDuration))
    const remove = setTimeout(done, outDuration * 1000 + OUT_STINGER_CLEAR_MARGIN_MS)
    return () => {
      clearTimeout(fade)
      clearTimeout(remove)
    }
  }, [playOut, outDuration, outCutPoint, done])

  // A stinger that fails after the exit animation already finished leaves
  // nothing else to remove the overlay.
  useEffect(() => {
    if (leaving && outFailed && exitFinished.current) done()
  }, [leaving, outFailed, done])

  if (!entry) return null
  const { Component } = entry
  return (
    <>
      <div ref={ref}
        style={{ position: 'absolute', inset: 0, zIndex: overlay.layer }}>
        {revealed ? <Component data={overlay.data} /> : null}
      </div>
      {inMixer && !inOver && !leaving ? (
        <StingerVideo key="in"
          src={inMixer}
          onDuration={setInDuration}
          onEnded={() => setInOver(true)}
          onFail={failIn} />
      ) : null}
      {playOut && outMixer ? (
        <StingerVideo key="out"
          src={outMixer}
          onDuration={setOutDuration}
          onEnded={done}
          onFail={() => setOutFailed(true)} />
      ) : null}
    </>
  )
}

// `cut`: the change happens under a full-canvas stinger (play_mixer), so
// departing overlays are dropped at once instead of animating out.
export function OverlayCanvas({ overlays, cut = false }: { overlays: OverlayPayload[]; cut?: boolean }) {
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
    setLeaving((prev) => (cut ? [] : [...prev.filter((o) => !liveIds.has(o.id)), ...departed]))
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
