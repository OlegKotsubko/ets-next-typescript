import { gsap } from 'gsap'

export default function animationIn(root: HTMLElement) {
  const label = root.querySelector('[data-anim="label"]')
  const time = root.querySelector('[data-anim="time"]')

  // Background first: the bed (tournament or template) fades in, then the
  // label and the clock play over it.
  const beds = root.querySelectorAll('[data-anim="bed"]')

  const tl = gsap.timeline()
  if (beds.length) tl.from(beds, { opacity: 0, duration: 0.3, ease: 'power1.out' })
  return tl
    .from(label, { x: -100, opacity: 0, duration: 0.3, ease: 'power2.out' })
    .from(time, { x: -100, opacity: 0, duration: 0.3, ease: 'power2.out' })
}
