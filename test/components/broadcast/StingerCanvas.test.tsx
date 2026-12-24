import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'
import { StingerCanvas } from '@/components/broadcast/StingerCanvas'
import type { OverlayPayload } from '@/lib/broadcast/types'

const animationOut = vi.fn(() => ({ eventCallback: vi.fn(), kill: vi.fn() }))
vi.mock('@/lib/overlays/render', () => ({
  getOverlayRender: (model: string) => ({
    model,
    Component: ({ data }: { data: { widget: Record<string, unknown> } }) => <div>
      {String(data.widget.text)}
    </div>,
    animationIn: () => ({ eventCallback: vi.fn(), revert: vi.fn() }),
    animationOut,
  }),
}))

const text = (id: number, t: string): OverlayPayload => ({
  id, model: 'general-text', category: null, template: null, layer: 1,
  displayFilter: null, isFullscreen: false, data: { widget: { text: t } },
})
const stingers = () => screen.queryAllByTestId('stinger')
function loadMeta(el: HTMLElement, sec: number) {
  Object.defineProperty(el, 'duration', { value: sec, configurable: true })
  act(() => { fireEvent.loadedMetadata(el) })
}
const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const S = (seq: number) => ({ src: '/m/stinger.webm', seq })

describe('StingerCanvas', () => {
  beforeEach(() => { vi.clearAllMocks(); vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('without a stinger it renders the set directly', () => {
    render(<StingerCanvas overlays={[text(1, 'Hello')]}
      stinger={null} />)
    expect(screen.getByText('Hello')).toBeInTheDocument()
    expect(stingers()).toHaveLength(0)
  })

  it('holds the old picture until the stinger midpoint, then cuts to the new set', () => {
    const { rerender } = render(<StingerCanvas overlays={[text(1, 'Old')]}
      stinger={null} />)
    rerender(<StingerCanvas overlays={[text(1, 'Old')]}
      stinger={S(1)} />)
    rerender(<StingerCanvas overlays={[text(2, 'New')]}
      stinger={S(1)} />)
    const [video] = stingers()
    expect(video).toHaveAttribute('data-src', '/m/stinger.webm')
    expect(screen.getByText('Old')).toBeInTheDocument()
    expect(screen.queryByText('New')).toBeNull()
    loadMeta(video, 2)
    tick(999)
    expect(screen.getByText('Old')).toBeInTheDocument()
    tick(1)
    expect(screen.queryByText('Old')).toBeNull() // cut, not an exit animation
    expect(animationOut).not.toHaveBeenCalled()
    expect(screen.getByText('New')).toBeInTheDocument()
    act(() => { fireEvent.ended(video) })
    expect(stingers()).toHaveLength(0)
  })

  it('a failing stinger shows the new set at once', () => {
    const { rerender } = render(<StingerCanvas overlays={[text(1, 'Old')]}
      stinger={null} />)
    rerender(<StingerCanvas overlays={[text(2, 'New')]}
      stinger={S(1)} />)
    act(() => { fireEvent.error(stingers()[0]) })
    expect(screen.getByText('New')).toBeInTheDocument()
    expect(stingers()).toHaveLength(0)
  })

  it('a stalled stinger is removed at its length + 500 ms', () => {
    const { rerender } = render(<StingerCanvas overlays={[]}
      stinger={null} />)
    rerender(<StingerCanvas overlays={[text(2, 'New')]}
      stinger={S(1)} />)
    loadMeta(stingers()[0], 2)
    tick(2499)
    expect(stingers()).toHaveLength(1)
    tick(1)
    expect(stingers()).toHaveLength(0)
    expect(screen.getByText('New')).toBeInTheDocument()
  })

  it('a second stinger restarts the transition', () => {
    const { rerender } = render(<StingerCanvas overlays={[text(1, 'A')]}
      stinger={null} />)
    rerender(<StingerCanvas overlays={[text(2, 'B')]}
      stinger={S(1)} />)
    loadMeta(stingers()[0], 2)
    tick(1000)
    expect(screen.getByText('B')).toBeInTheDocument()
    rerender(<StingerCanvas overlays={[text(3, 'C')]}
      stinger={S(2)} />)
    expect(screen.getByText('B')).toBeInTheDocument()
    expect(screen.queryByText('C')).toBeNull()
    expect(stingers()).toHaveLength(1)
  })
})
