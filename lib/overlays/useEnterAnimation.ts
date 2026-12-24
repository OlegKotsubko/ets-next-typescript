'use client'
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { gsap } from 'gsap'
import { getOverlayRender } from './render'

// The one way to play an overlay's enter animation. Both callers — the
// broadcast canvas and the dev harness — go through here, because doing it by
// hand gets two details wrong and they are not obvious:
//
//   * useLayoutEffect, never useEffect. An effect runs AFTER paint, so the
//     browser shows one frame of the element at its natural opacity before GSAP
//     hides it: a visible blink on every mount.
//   * A clean slate before every entrance. Enter animations are gsap.from(),
//     which records the element's CURRENT values as its destination: an
//     entrance that starts while anything left the overlay half-faded (an
//     interrupted enter or exit, a StrictMode replay) would "finish" at that
//     half-faded value and stay there. So the overlay's own tweens are killed
//     and their inline styles cleared first — from() then always measures the
//     real resting values. (Overlays style through SCSS only, never inline.)
//   * kill() — not revert() — on cleanup. A hide mid-entrance stops the
//     entrance where it is and the exit carries on from there, instead of the
//     overlay snapping to fully visible first. The clean slate above makes
//     that safe for a quick re-take.
//
// It animates the container's FIRST CHILD: the overlay's own root, not the
// wrapper the caller renders around it. `onComplete` fires when the entrance
// has played to its end (not when it is killed), so the caller knows whether
// a hide meets a settled title or one still entering.
export function useEnterAnimation(
  containerRef: RefObject<HTMLElement | null>,
  model: string,
  { skip = false, replayKey, onComplete }: { skip?: boolean; replayKey?: unknown; onComplete?: () => void } = {},
) {
  const onCompleteRef = useRef(onComplete)
  useLayoutEffect(() => { onCompleteRef.current = onComplete })
  useLayoutEffect(() => {
    if (skip) return undefined
    const el = containerRef.current?.firstElementChild as HTMLElement | null
    const render = getOverlayRender(model)
    if (!el || !render) return undefined
    resetAnimatedState(el)
    const timeline = render.animationIn(el)
    timeline.eventCallback('onComplete', () => onCompleteRef.current?.())
    return () => { timeline.kill?.() }
  }, [containerRef, model, skip, replayKey])
}

/**
 * Kills every tween on an overlay (its root and its `data-anim` parts) and
 * clears the inline styles GSAP left behind, returning it to its SCSS resting
 * state.
 */
export function resetAnimatedState(root: HTMLElement) {
  const targets = [root, ...Array.from(root.querySelectorAll<HTMLElement>('[data-anim]'))]
  gsap.killTweensOf(targets)
  gsap.set(targets, { clearProps: 'all' })
}
