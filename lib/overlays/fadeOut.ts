import { gsap } from 'gsap'

/** The exit of a title that has no animationOut.ts of its own. */
export function fadeOut(root: HTMLElement) {
  return gsap.timeline().to(root, { autoAlpha: 0, duration: 0.3, ease: 'power2.in' })
}
