import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { getOverlayRender } from '@/lib/overlays/render'

const sponsor = (id: number) => ({ id, name: `S${id}`, logo: `/s${id}.png` })
const widget = {
  hours: 0, minutes: 5, seconds: 0, text: 'STARTS IN', sub_text: '', rotation_interval: 10, sponsors_per_slide: 2,
}
const Title = getOverlayRender('general-opening-timer-sponsors')!

function mount(count: number, extra: Record<string, unknown> = {}) {
  const sponsors = { sponsors: Array.from({ length: count }, (_, i) => sponsor(i + 1)) }
  return render(<Title.Component data={{ widget: { ...widget, ...extra }, sponsors }} />)
}
// The logos of the group on screen; the others wait, already loaded, behind it.
const shown = (c: HTMLElement) => [...c.querySelectorAll('[data-slide="active"] img')].map((i) => i.getAttribute('alt'))
const wait = (seconds: number) => act(() => { vi.advanceTimersByTime(seconds * 1000) })

describe('OpeningTimerSponsors', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('shows the timer and rotates the sponsors in groups, the short last one included', () => {
    const { container } = mount(3)
    expect(screen.getByText('05:00')).toBeInTheDocument()
    expect(shown(container)).toEqual(['S1', 'S2'])
    wait(9)
    expect(shown(container)).toEqual(['S1', 'S2'])
    wait(1)
    expect(shown(container)).toEqual(['S3'])
    wait(10)
    expect(shown(container)).toEqual(['S1', 'S2'])
  })
  it('one group stays on screen and starts no timer', () => {
    const { container } = mount(2)
    expect(vi.getTimerCount()).toBe(0)
    expect(shown(container)).toEqual(['S1', 'S2'])
  })
  it('draws no sponsor row when none are picked', () => {
    const { container } = render(<Title.Component data={{ widget }} />)
    expect(container.querySelector('[data-anim="sponsors"]')).toBeNull()
  })
  it('a sponsor without a logo shows its name', () => {
    render(<Title.Component data={{ widget, sponsors: { sponsors: [{ id: 1, name: 'Acme', logo: null }] } }} />)
    expect(screen.getByText('Acme')).toBeInTheDocument()
  })
  it('the sponsors enter last and leave first', () => {
    const { container } = mount(2)
    const root = container.firstElementChild as HTMLElement
    const order = (tl: unknown) => (tl as { getChildren: () => { targets: () => Element[] }[] })
      .getChildren().map((t) => t.targets()[0].getAttribute('data-anim'))
    expect(order(Title.animationIn(root))).toEqual(['label', 'time', 'sponsors'])
    expect(order(Title.animationOut(root))).toEqual(['sponsors', 'time', 'label'])
  })
})
