import { describe, it, expect } from 'vitest'
import { render, act } from '@testing-library/react'
import { OverlayCanvas } from '@/components/broadcast/OverlayCanvas'
import type { OverlayPayload } from '@/lib/broadcast/types'

// Real GSAP, real timers: these pin how an entrance behaves when it is
// interrupted — the case that left OpeningTimer stuck half-faded.
const wait = (ms: number) => act(() => new Promise((r) => { setTimeout(r, ms) }))
const timer: OverlayPayload = {
  id: 1, model: 'general-opening-timer', category: 'general', template: 'OpeningTimer', layer: 1,
  displayFilter: null, isFullscreen: true, data: { widget: { hours: 0, minutes: 5, seconds: 0, label: 'STARTS IN' } },
}
const label = (c: HTMLElement) => c.querySelector('[data-anim="label"]') as HTMLElement
const opacity = (el: HTMLElement) => (el.style.opacity === '' ? 1 : Number(el.style.opacity))

describe('interrupted entrances', () => {
  it('an entrance over half-faded leftovers still ends fully visible', async () => {
    const { container, rerender } = render(<OverlayCanvas overlays={[]} />)
    rerender(<OverlayCanvas overlays={[timer]} />)
    await wait(1200)
    // Something (an interrupted tween) left the label half-faded…
    label(container).style.opacity = '0.4'
    // …and the overlay is taken again: hide, then show before the exit ends.
    rerender(<OverlayCanvas overlays={[]} />)
    label(container).style.opacity = '0.4'
    rerender(<OverlayCanvas overlays={[timer]} />)
    // The cut copy fades for 0.3 s, then a fresh copy mounts and enters. Two
    // waits: act() holds back the fresh mount until its scope ends.
    await wait(400)
    await wait(1200)
    expect(opacity(label(container))).toBe(1)
  }, 10000)

  it('hiding mid-entrance continues from where it was — no snap to fully visible', async () => {
    const { container, rerender } = render(<OverlayCanvas overlays={[timer]} />)
    await wait(100) // the label is still fading in
    const before = opacity(label(container))
    expect(before).toBeLessThan(1)
    rerender(<OverlayCanvas overlays={[]} />)
    expect(opacity(label(container))).toBeLessThanOrEqual(before + 0.05)
  }, 10000)
})
