import { gsap } from 'gsap'

// Mirror of animationIn: the sponsors leave first, the bed last.
export default function animationOut(root: HTMLElement) {
  const beds = root.querySelectorAll('[data-anim="bed"]')
  const label = root.querySelector('[data-anim="label"]')
  const time = root.querySelector('[data-anim="time"]')
  const sponsors = root.querySelector('[data-anim="sponsors"]')

  const tl = gsap.timeline()
  if (sponsors) tl.to(sponsors, { y: 40, opacity: 0, duration: 0.3, ease: 'power2.in' })
  tl.to(time, { x: -100, opacity: 0, duration: 0.3, ease: 'power2.in' })
    .to(label, { x: -100, opacity: 0, duration: 0.3, ease: 'power2.in' })
  if (beds.length) tl.to(beds, { opacity: 0, duration: 0.3, ease: 'power1.in' })
  return tl
}
