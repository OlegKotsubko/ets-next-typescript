import { gsap } from 'gsap'

// The screen fades in, then the team, then the players one by one from seat 1.
export default function animationIn(root: HTMLElement) {
  const header = root.querySelector('[data-anim="header"]')
  const players = root.querySelectorAll('[data-anim="player"]')

  const tl = gsap.timeline()
  tl.from(root, { autoAlpha: 0, duration: 0.4, ease: 'power2.out' })
  if (header) tl.from(header, { y: -40, opacity: 0, duration: 0.4, ease: 'power3.out' }, '-=0.1')
  if (players.length) tl.from(players, { y: 60, opacity: 0, duration: 0.5, ease: 'power3.out', stagger: 0.12 }, '-=0.2')
  return tl
}
