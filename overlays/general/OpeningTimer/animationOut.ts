import { gsap } from 'gsap'

// Mirror of animationIn: the clock leaves first, then the label.
export default function animationOut(root: HTMLElement) {
  const label = root.querySelector('[data-anim="label"]')
  const time = root.querySelector('[data-anim="time"]')

  return gsap.timeline()
    .to(time, { x: -100, opacity: 0, duration: 0.3, ease: 'power2.in' })
    .to(label, { x: -100, opacity: 0, duration: 0.3, ease: 'power2.in' })
}
