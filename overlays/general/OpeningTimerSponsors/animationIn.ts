import { gsap } from 'gsap'

// The bed fades in first, then the text, the clock and the sponsors in turn.
export default function animationIn(root: HTMLElement) {
  const beds = root.querySelectorAll('[data-anim="bed"]')
  const label = root.querySelector('[data-anim="label"]')
  const time = root.querySelector('[data-anim="time"]')
  const sponsors = root.querySelector('[data-anim="sponsors"]')

  const tl = gsap.timeline()
  if (beds.length) tl.from(beds, { opacity: 0, duration: 0.3, ease: 'power1.out' })
  tl.from(label, { x: -100, opacity: 0, duration: 0.3, ease: 'power2.out' })
    .from(time, { x: -100, opacity: 0, duration: 0.3, ease: 'power2.out' })
  if (sponsors) tl.from(sponsors, { y: 40, opacity: 0, duration: 0.3, ease: 'power2.out' })
  return tl
}
