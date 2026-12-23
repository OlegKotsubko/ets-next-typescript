import { gsap } from 'gsap'

// Mirror of animationIn: the clock leaves first, then the label.
export default function animationOut(root: HTMLElement) {
  const label = root.querySelector('[data-anim="label"]')
  const time = root.querySelector('[data-anim="time"]')

  const beds = root.querySelectorAll('[data-anim="bed"]')

  const tl = gsap.timeline()
    .to(time, { x: -100, opacity: 0, duration: 0.3, ease: 'power2.in' })
    .to(label, { x: -100, opacity: 0, duration: 0.3, ease: 'power2.in' })
  // The bed fades out across the whole exit, ending with the label.
  if (beds.length) tl.to(beds, { opacity: 0, duration: 0.6, ease: 'power1.in' }, 0)
  return tl
}
