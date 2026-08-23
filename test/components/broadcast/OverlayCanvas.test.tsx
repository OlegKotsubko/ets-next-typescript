import {
  describe, it, expect, vi, beforeEach, afterEach,
} from 'vitest'
import { StrictMode } from 'react'
import { render, screen, act } from '@testing-library/react'
import { OverlayCanvas } from '@/components/broadcast/OverlayCanvas'
import type { OverlayPayload } from '@/lib/broadcast/types'

const text = (id: number, t: string): OverlayPayload => ({
  id, model: 'general-text', category: 'general', template: 'Text', layer: 1,
  displayFilter: null, isFullscreen: false, data: { widget: { text: t } },
})

describe('OverlayCanvas', () => {
  it('renders one overlay component per payload', () => {
    render(<OverlayCanvas overlays={[text(1, 'Hello'), text(2, 'World')]} />)
    expect(screen.getByText('Hello')).toBeInTheDocument()
    expect(screen.getByText('World')).toBeInTheDocument()
  })
  it('renders nothing for an empty set', () => {
    const { container } = render(<OverlayCanvas overlays={[]} />)
    expect(container.textContent).toBe('')
  })
})

// A stand-in for the registry so the exit lifecycle can be driven frame by
// frame: each animation returns a fake timeline whose onComplete we fire by hand.
type FakeTimeline = { eventCallback: (t: string, cb: () => void) => void; kill: () => void }
const completions = new Map<string, () => void>()
const inTimelines: { revert: ReturnType<typeof vi.fn>; kill: ReturnType<typeof vi.fn> }[] = []
const inTargets: HTMLElement[] = []
const animationIn = vi.fn((root: HTMLElement) => {
  inTargets.push(root)
  const tl = { eventCallback: vi.fn(), revert: vi.fn(), kill: vi.fn() }
  inTimelines.push(tl)
  return tl
})
const animationOut = vi.fn((root: HTMLElement): FakeTimeline => ({
  eventCallback: (type, cb) => { if (type === 'onComplete') completions.set(root.textContent ?? '', cb) },
  kill: vi.fn(),
}))
vi.mock('@/lib/overlays/render', () => ({
  getOverlayRender: (model: string) => (model === 'unknown-model' ? undefined : {
    model,
    Component: ({ data }: { data: { widget: Record<string, unknown> } }) => <div>
      {String(data.widget.text)}
    </div>,
    animationIn,
    animationOut,
  }),
}))
const finishExit = (label: string) => act(() => { completions.get(label)?.() })

describe('OverlayCanvas exit animations', () => {
  beforeEach(() => { vi.clearAllMocks(); completions.clear(); inTimelines.length = 0; inTargets.length = 0 })
  afterEach(() => { vi.useRealTimers() })

  it('plays animationIn on the overlay own root, not the host wrapper', () => {
    render(<OverlayCanvas overlays={[text(1, 'Hello')]} />)
    const [root] = inTargets
    // the component's own element, not the canvas-spanning wrapper around it
    expect(root).toBe(screen.getByText('Hello'))
    expect(root.style.position).not.toBe('absolute')
  })

  it('keeps a removed overlay on screen while its exit animation runs', () => {
    const { rerender } = render(<OverlayCanvas overlays={[text(1, 'Hello'), text(2, 'World')]} />)
    rerender(<OverlayCanvas overlays={[text(2, 'World')]} />)

    expect(animationOut).toHaveBeenCalledTimes(1)
    expect((animationOut.mock.calls[0][0] as HTMLElement).textContent).toBe('Hello')
    expect(screen.getByText('Hello')).toBeInTheDocument() // still mounted
  })

  it('unmounts it once the exit timeline completes', () => {
    const { rerender } = render(<OverlayCanvas overlays={[text(1, 'Hello')]} />)
    rerender(<OverlayCanvas overlays={[]} />)
    expect(screen.getByText('Hello')).toBeInTheDocument()

    finishExit('Hello')
    expect(screen.queryByText('Hello')).toBeNull()
  })

  it('force-removes a departing overlay whose animation never completes', () => {
    vi.useFakeTimers()
    const { rerender } = render(<OverlayCanvas overlays={[text(1, 'Hello')]} />)
    rerender(<OverlayCanvas overlays={[]} />)
    expect(screen.getByText('Hello')).toBeInTheDocument()

    act(() => { vi.advanceTimersByTime(5000) })
    expect(screen.queryByText('Hello')).toBeNull()
  })

  it('does not replay animationIn for overlays that stay on air', () => {
    const { rerender } = render(<OverlayCanvas overlays={[text(1, 'Hello')]} />)
    expect(animationIn).toHaveBeenCalledTimes(1)
    // a live_update re-renders with new data but must not re-enter
    rerender(<OverlayCanvas overlays={[text(1, 'Changed')]} />)
    expect(animationIn).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Changed')).toBeInTheDocument()
  })

  it('re-taking an overlay mid-exit shows the live copy, not a duplicate', () => {
    const { rerender } = render(<OverlayCanvas overlays={[text(1, 'Hello')]} />)
    rerender(<OverlayCanvas overlays={[]} />)
    rerender(<OverlayCanvas overlays={[text(1, 'Hello')]} />)
    expect(screen.getAllByText('Hello')).toHaveLength(1)
  })

  it('replays the enter animation when an overlay is re-taken mid-exit', () => {
    const { rerender } = render(<OverlayCanvas overlays={[text(1, 'Hello')]} />)
    expect(animationIn).toHaveBeenCalledTimes(1)
    rerender(<OverlayCanvas overlays={[]} />)
    rerender(<OverlayCanvas overlays={[text(1, 'Hello')]} />)
    // otherwise it would sit at whatever opacity the exit had reached
    expect(animationIn).toHaveBeenCalledTimes(2)
  })

  it('reverts the enter timeline when the effect re-runs, so a replayed from() is not stacked', () => {
    // React double-invokes layout effects under StrictMode in dev. A from()
    // tween records the element's CURRENT values as its destination, so without
    // a revert the second run would animate 0 -> 0 and flicker.
    render(<StrictMode>
      <OverlayCanvas overlays={[text(1, 'Hello')]} />
    </StrictMode>)
    expect(animationIn).toHaveBeenCalledTimes(2)
    expect(inTimelines[0].revert).toHaveBeenCalled()
  })

  it('drops an unknown model without blocking the rest of the set', () => {
    render(<OverlayCanvas overlays={[
      { ...text(1, 'Hello'), model: 'unknown-model' },
      text(2, 'World'),
    ]} />)
    expect(screen.queryByText('Hello')).toBeNull()
    expect(screen.getByText('World')).toBeInTheDocument()
  })
})
