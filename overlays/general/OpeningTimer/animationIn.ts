import { gsap } from 'gsap'

export default function animationIn(root: HTMLElement) {
  const label = root.querySelector('[data-anim="label"]')
  const time = root.querySelector('[data-anim="time"]')

  // The background bed (tournament or template) fades in under the text,
  // across the whole entrance, so it never pops in.
  const beds = root.querySelectorAll('[data-anim="bed"]')

  const tl = gsap.timeline()
    .from(label, { x: -100, opacity: 0, duration: 0.3, ease: 'power2.out' })
    .from(time, { x: -100, opacity: 0, duration: 0.3, ease: 'power2.out' })
  if (beds.length) tl.from(beds, { opacity: 0, duration: 0.6, ease: 'power1.out' }, 0)
  return tl
}
