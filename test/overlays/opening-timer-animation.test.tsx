import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { getOverlayRender } from '@/lib/overlays/render'

function mountTimer(background?: { video: string | null; image: string | null }) {
  const r = getOverlayRender('general-opening-timer')!
  const { container } = render(<r.Component data={{ widget: { hours: 0, minutes: 5, seconds: 0, label: 'STARTS IN' }, background }} />)
  return { r, root: container.firstElementChild as HTMLElement }
}

describe('OpeningTimer animations', () => {
  it('animates the label and the clock as two separate tweens', () => {
    const { r, root } = mountTimer()
    const tl = r.animationIn(root) as unknown as { getChildren: () => unknown[] }
    expect(tl.getChildren()).toHaveLength(2)
  })

  it('runs them one after the other, not together', () => {
    const { r, root } = mountTimer()
    const tl = r.animationIn(root) as unknown as { duration: () => number }
    // 0.3 each, sequential — an overlapping timeline would total 0.3
    expect(tl.duration()).toBeCloseTo(0.6, 5)
  })

  it('targets the label first', () => {
    const { r, root } = mountTimer()
    const tl = r.animationIn(root) as unknown as { getChildren: () => { targets: () => Element[] }[] }
    const [first, second] = tl.getChildren()
    expect(first.targets()[0]).toHaveAttribute('data-anim', 'label')
    expect(second.targets()[0]).toHaveAttribute('data-anim', 'time')
  })

  it('exits in the reverse order, clock first', () => {
    const { r, root } = mountTimer()
    const tl = r.animationOut(root) as unknown as { getChildren: () => { targets: () => Element[] }[] }
    const [first, second] = tl.getChildren()
    expect(first.targets()[0]).toHaveAttribute('data-anim', 'time')
    expect(second.targets()[0]).toHaveAttribute('data-anim', 'label')
  })

  describe('background bed', () => {
    type Tl = { getChildren: () => { targets: () => Element[]; startTime: () => number }[]; duration: () => number }
    const bedTween = (tl: Tl) => tl.getChildren().find((c) => c.targets().every((t) => t.getAttribute('data-anim') === 'bed'))

    const textStart = (tl: Tl) => Math.min(...tl.getChildren()
      .filter((c) => c.targets().every((t) => t.getAttribute('data-anim') !== 'bed'))
      .map((c) => c.startTime()))

    it('shows the bed first, then plays the text', () => {
      const { r, root } = mountTimer({ video: '/m/bed.webm', image: '/m/bg.png' })
      const tl = r.animationIn(root) as unknown as Tl
      const bed = bedTween(tl)
      expect(bed?.targets()).toHaveLength(2)
      expect(bed?.startTime()).toBe(0)
      expect(textStart(tl)).toBeCloseTo(0.3, 5)
      expect(tl.duration()).toBeCloseTo(0.9, 5)
    })

    it('exits the text first, then fades the bed', () => {
      const { r, root } = mountTimer({ video: '/m/bed.webm', image: null })
      const tl = r.animationOut(root) as unknown as Tl
      const bed = bedTween(tl)
      expect(bed?.targets()).toHaveLength(1)
      expect(bed?.startTime()).toBeCloseTo(0.6, 5)
      expect(tl.duration()).toBeCloseTo(0.9, 5)
    })

    it('adds no bed tween when there is no bed', () => {
      const { r, root } = mountTimer()
      expect(bedTween(r.animationIn(root) as unknown as Tl)).toBeUndefined()
    })
  })
})
