'use client'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getOverlayRender } from '@/lib/overlays/render'
import { coveringSize, DEFAULT_SIZE, type OverlaySize } from '@/lib/overlays/size'
import { useEnterAnimation } from '@/lib/overlays/useEnterAnimation'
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
// A take that lands while a title is still animating — a hide mid-entrance,
// a re-take mid-exit — stops that animation and fades the whole title out
// over this long instead of reversing or replaying it from a half-finished
// state.
export const INTERRUPT_FADE_MS = 300

/** The canvas a set of titles needs. */
export function canvasSizeOf(overlays: OverlayPayload[]): OverlaySize {
  return coveringSize(overlays.map((o) => getOverlayRender(o.model)?.size))
}

function OverlayHost({
  overlay, leaving, interrupted = false, onExited,
}: {
  overlay: OverlayPayload
  leaving: boolean
  /** A departing copy whose id was re-taken: cut its exit short with the fade. */
  interrupted?: boolean
  onExited: (id: number) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const entry = getOverlayRender(overlay.model)
  const { model, id, inMixer, outMixer, inCutPoint, outCutPoint } = overlay
  const done = useCallback(() => onExited(id), [onExited, id])
  // Animations target the overlay's OWN root, not this host wrapper — the
  // wrapper spans the title's whole canvas, so scaling it moves the content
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

  // ── Entrance. A host only ever goes live → leaving: a re-take mounts a
  // fresh host (OverlayCanvas), so nothing here is ever reset.
  const [entered, setEntered] = useState(false)
  const markEntered = useCallback(() => setEntered(true), [])
  // Skipped while leaving, and until revealed, so it plays on the content's
  // first frame.
  useEnterAnimation(ref, model, { skip: leaving || !revealed, onComplete: markEntered })
  // Leaving before the entrance finished, or cut short by a re-take: the
  // short fade, never animationOut or the out-stinger.
  const fading = leaving && (interrupted || !entered)

  // ── Out-stinger.
  const [outDuration, setOutDuration] = useState<number | null>(null)
  const [outFailed, setOutFailed] = useState(false)
  const playOut = leaving && revealed && Boolean(outMixer) && !outFailed && !fading
  // The exit timeline's completion only removes the overlay when no stinger
  // owns the removal; read through a ref so a stinger failing mid-exit hands
  // removal back without replaying the exit animation.
  const playOutRef = useRef(playOut)
  const exitFinished = useRef(false)
  useLayoutEffect(() => { playOutRef.current = playOut })

  useLayoutEffect(() => {
    if (!leaving) return undefined
    exitFinished.current = false
    const el = rootEl()
    const render = getOverlayRender(model)
    if (!revealed || !el || !render) {
      // Nothing on screen / nothing to animate — drop it on the next tick
      // (never synchronously: that would be a setState inside an effect).
      const t = setTimeout(done, 0)
      return () => clearTimeout(t)
    }
    if (fading) {
      // The running animation (entrance or exit) has already been killed by
      // its own effect's cleanup; fade the whole title from wherever it is.
      const wrapper = ref.current as HTMLDivElement
      wrapper.style.transition = `opacity ${INTERRUPT_FADE_MS}ms linear`
      wrapper.style.opacity = '0'
      const t = setTimeout(done, INTERRUPT_FADE_MS)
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
      // A re-take mid-exit stops the exit here, before the fade takes over.
      timeline.kill?.()
    }
    // revealed is read once at the start of the exit on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, fading, model, done])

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
  const { Component, size = DEFAULT_SIZE } = entry
  return (
    <>
      <div ref={ref}
        data-testid="overlay-host"
        // `contain: layout` makes this box, not the browser window, what the
        // title's `position: fixed` is measured against: always its declared
        // size, never re-laid out for a smaller window.
        style={{
          position: 'absolute', top: 0, left: 0, ...size, overflow: 'hidden', contain: 'layout', zIndex: overlay.layer,
        }}>
        {revealed ? <Component data={overlay.data} /> : null}
      </div>
      {inMixer && !inOver && !leaving ? (
        <StingerVideo key="in"
          src={inMixer}
          size={size}
          onDuration={setInDuration}
          onEnded={() => setInOver(true)}
          onFail={failIn} />
      ) : null}
      {playOut && outMixer ? (
        <StingerVideo key="out"
          src={outMixer}
          size={size}
          onDuration={setOutDuration}
          onEnded={done}
          onFail={() => setOutFailed(true)} />
      ) : null}
    </>
  )
}

// `cut`: the change happens under a full-canvas stinger (play_mixer), so
// departing overlays are dropped at once instead of animating out.
// A copy kept on screen while it animates out. `gen` is the mount it came
// from (its React key); `interrupted` is set when its id is re-taken.
type Departing = { overlay: OverlayPayload; gen: number; interrupted: boolean }

export function OverlayCanvas({ overlays, cut = false }: { overlays: OverlayPayload[]; cut?: boolean }) {
  const [leaving, setLeaving] = useState<Departing[]>([])
  // Per-id mount generation, the React key of the live copy. A re-taken id
  // gets a new one, so it mounts fresh: an entrance only ever runs on new
  // DOM, never on top of a half-finished exit.
  const [gens, setGens] = useState<Record<number, number>>({})
  // The incoming array is rebuilt on every render (it is sorted/filtered
  // upstream), so track the SET of ids rather than array identity.
  const key = overlays.map((o) => o.id).join(',')
  const [seen, setSeen] = useState<{ key: string; list: OverlayPayload[] }>({ key, list: overlays })

  // React's "adjust state when props change" pattern: an id that was in the set
  // and no longer is has been hidden, and starts its exit; a departing id that
  // is back has been re-taken, and its copy is cut short with the fade.
  if (seen.key !== key) {
    const liveIds = new Set(overlays.map((o) => o.id))
    const stillLeaving = new Set(leaving.map((d) => d.overlay.id))
    // A copy that never mounted (re-taken, then hidden again during the fade)
    // has nothing on screen to animate out: only the fading copy goes.
    const departed = seen.list.filter((o) => !liveIds.has(o.id) && !stillLeaving.has(o.id))
    const reTaken = leaving.filter((d) => liveIds.has(d.overlay.id) && !d.interrupted)
    setSeen({ key, list: overlays })
    setLeaving((prev) => (cut ? [] : [
      ...prev.map((d) => (liveIds.has(d.overlay.id) ? { ...d, interrupted: true } : d)),
      ...departed.map((o) => ({ overlay: o, gen: gens[o.id] ?? 0, interrupted: false })),
    ]))
    if (reTaken.length) {
      setGens((prev) => {
        const next = { ...prev }
        for (const d of reTaken) next[d.overlay.id] = d.gen + 1
        return next
      })
    }
  } else if (seen.list.some((o, i) => o !== overlays[i])) {
    // Same ids, new payloads (a live_update: a score typed while on screen).
    // Remember them, so a later hide animates out what is on screen now
    // rather than the values of the original take.
    setSeen({ key, list: overlays })
  }

  const onExited = useCallback((id: number) => {
    setLeaving((prev) => prev.filter((d) => d.overlay.id !== id))
  }, [])

  // Live overlays render from the incoming payload (so live_update lands);
  // departing ones from the retained copy. A re-taken id waits for its fading
  // copy to go, so it is never drawn twice.
  const leavingIds = new Set(leaving.map((d) => d.overlay.id))
  const hosts = [
    ...overlays.filter((o) => !leavingIds.has(o.id)).map((o) => ({
      overlay: o, key: `${o.id}:${gens[o.id] ?? 0}`, leaving: false, interrupted: false,
    })),
    ...leaving.map((d) => ({
      overlay: d.overlay, key: `${d.overlay.id}:${d.gen}`, leaving: true, interrupted: d.interrupted,
    })),
  ].sort((a, b) => a.overlay.layer - b.overlay.layer)

  return (
    // As big as the biggest title on it; a smaller window crops it.
    <div data-testid="overlay-canvas"
      style={{
        position: 'fixed', top: 0, left: 0, ...canvasSizeOf(hosts.map((h) => h.overlay)), overflow: 'hidden', contain: 'layout',
      }}>
      {hosts.map((h) => <OverlayHost key={h.key}
        overlay={h.overlay}
        leaving={h.leaving}
        interrupted={h.interrupted}
        onExited={onExited} />)}
    </div>
  )
}
