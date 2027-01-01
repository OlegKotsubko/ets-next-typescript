import { gsap } from 'gsap'

// As long as the entrance, and even: an accelerating ease (power2.in) keeps a
// full-screen title nearly solid and then drops it at the very end, which
// looks like a cut.
export default function animationOut(root: HTMLElement) {
  return gsap.timeline().to(root, { autoAlpha: 0, duration: 0.4, ease: 'sine.inOut' })
}
