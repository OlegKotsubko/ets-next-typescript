'use client'
import { useLayoutEffect, type RefObject } from 'react'
import { getOverlayRender } from './render'

// The one way to play an overlay's enter animation. Both callers — the
// broadcast canvas and the dev harness — go through here, because doing it by
// hand gets two details wrong and they are not obvious:
//
//   * useLayoutEffect, never useEffect. An effect runs AFTER paint, so the
//     browser shows one frame of the element at its natural opacity before GSAP
//     hides it: a visible blink on every mount.
//   * revert() on cleanup. Enter animations are gsap.from(), which records the
//     element's CURRENT values as its destination — so a replay while the first
//     timeline is still running would animate 0 -> 0 and flicker. React also
//     double-invokes layout effects under StrictMode in dev, which makes every
//     mount a replay.
//
// It animates the container's FIRST CHILD: the overlay's own root, not the
// wrapper the caller renders around it.
export function useEnterAnimation(
  containerRef: RefObject<HTMLElement | null>,
  model: string,
  { skip = false, replayKey }: { skip?: boolean; replayKey?: unknown } = {},
) {
  useLayoutEffect(() => {
    if (skip) return undefined
    const el = containerRef.current?.firstElementChild as HTMLElement | null
    const render = getOverlayRender(model)
    if (!el || !render) return undefined
    const timeline = render.animationIn(el)
    return () => {
      if (timeline.revert) timeline.revert()
      else if (timeline.kill) timeline.kill()
    }
  }, [containerRef, model, skip, replayKey])
}
