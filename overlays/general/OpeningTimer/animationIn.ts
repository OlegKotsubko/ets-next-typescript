import { gsap } from 'gsap'

export default function animationIn(root: HTMLElement) {
  const label = root.querySelector('[data-anim="label"]')
  const time = root.querySelector('[data-anim="time"]')

  return gsap.timeline()
    .from(label, { x: -100, opacity: 0, duration: 0.3, ease: 'power2.out' })
    .from(time, { x: -100, opacity: 0, duration: 0.3, ease: 'power2.out' })
}
