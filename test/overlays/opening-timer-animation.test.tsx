import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { getOverlayRender } from '@/lib/overlays/render'

function mountTimer() {
  const r = getOverlayRender('general-opening-timer')!
  const { container } = render(<r.Component data={{ widget: { hours: 0, minutes: 5, seconds: 0, label: 'STARTS IN' } }} />)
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
})
