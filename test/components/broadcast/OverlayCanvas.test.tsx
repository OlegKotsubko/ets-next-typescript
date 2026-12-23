import {
  describe, it, expect, vi, beforeEach, afterEach,
} from 'vitest'
import { StrictMode } from 'react'
import { render, screen, act, fireEvent } from '@testing-library/react'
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

  it('kills the enter timeline when the effect re-runs, so a replayed from() is not stacked', () => {
    // React double-invokes layout effects under StrictMode in dev. A from()
    // tween records the element's CURRENT values as its destination; the first
    // run is killed and the second starts from a clean slate (interrupt.test).
    render(<StrictMode>
      <OverlayCanvas overlays={[text(1, 'Hello')]} />
    </StrictMode>)
    expect(animationIn).toHaveBeenCalledTimes(2)
    expect(inTimelines[0].kill).toHaveBeenCalled()
  })

  it('with cut, a departing overlay is dropped at once — no exit animation', () => {
    const { rerender } = render(<OverlayCanvas overlays={[text(1, 'Hello')]} />)
    rerender(<OverlayCanvas overlays={[text(2, 'World')]}
      cut />)
    expect(screen.queryByText('Hello')).toBeNull()
    expect(animationOut).not.toHaveBeenCalled()
    expect(screen.getByText('World')).toBeInTheDocument()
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

// Stingers: the <video> is driven by hand — jsdom never loads media, so
// metadata/ended/error are fired explicitly, with `duration` defined first.
const stingers = () => screen.queryAllByTestId('stinger')
function loadMeta(el: HTMLElement, sec: number) {
  Object.defineProperty(el, 'duration', { value: sec, configurable: true })
  act(() => { fireEvent.loadedMetadata(el) })
}
const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const host = (label: string) => screen.getByText(label).parentElement as HTMLElement

describe('OverlayCanvas stingers', () => {
  beforeEach(() => {
    vi.clearAllMocks(); completions.clear(); inTimelines.length = 0; inTargets.length = 0
    vi.useFakeTimers()
  })
  afterEach(() => { vi.useRealTimers() })

  const withIn = (extra: Partial<OverlayPayload> = {}) => ({ ...text(1, 'Hello'), inMixer: '/m/in.webm', ...extra })
  const withOut = (extra: Partial<OverlayPayload> = {}) => ({ ...text(1, 'Hello'), outMixer: '/m/out.webm', ...extra })

  it('without an inMixer the overlay renders and enters at once', () => {
    render(<OverlayCanvas overlays={[text(1, 'Hello')]} />)
    expect(screen.getByText('Hello')).toBeInTheDocument()
    expect(stingers()).toHaveLength(0)
    expect(animationIn).toHaveBeenCalledTimes(1)
  })

  it('with an inMixer the content waits for the stinger midpoint, then enters', () => {
    render(<OverlayCanvas overlays={[withIn()]} />)
    expect(screen.queryByText('Hello')).toBeNull()
    const [video] = stingers()
    expect(video).toHaveAttribute('data-src', '/m/in.webm')
    loadMeta(video, 2)
    tick(999)
    expect(screen.queryByText('Hello')).toBeNull()
    expect(animationIn).not.toHaveBeenCalled()
    tick(1)
    expect(screen.getByText('Hello')).toBeInTheDocument()
    expect(animationIn).toHaveBeenCalledTimes(1)
  })

  it('honours the in cut point', () => {
    render(<OverlayCanvas overlays={[withIn({ inCutPoint: 300 })]} />)
    loadMeta(stingers()[0], 2)
    tick(300)
    expect(screen.getByText('Hello')).toBeInTheDocument()
  })

  it('unmounts the in-stinger when it ends', () => {
    render(<OverlayCanvas overlays={[withIn()]} />)
    const [video] = stingers()
    loadMeta(video, 2)
    tick(1000)
    act(() => { fireEvent.ended(video) })
    expect(stingers()).toHaveLength(0)
    expect(screen.getByText('Hello')).toBeInTheDocument()
  })

  it('a failing in-stinger shows the content immediately', () => {
    render(<OverlayCanvas overlays={[withIn()]} />)
    act(() => { fireEvent.error(stingers()[0]) })
    expect(screen.getByText('Hello')).toBeInTheDocument()
    expect(stingers()).toHaveLength(0)
  })

  it('an in-stinger with no metadata after 1000 ms shows the content', () => {
    render(<OverlayCanvas overlays={[withIn()]} />)
    tick(999)
    expect(screen.queryByText('Hello')).toBeNull()
    tick(1)
    expect(screen.getByText('Hello')).toBeInTheDocument()
  })

  it('hidden before reveal: removed at once, no out-stinger, no exit animation', () => {
    const { rerender } = render(<OverlayCanvas overlays={[withIn({ outMixer: '/m/out.webm' })]} />)
    loadMeta(stingers()[0], 2)
    rerender(<OverlayCanvas overlays={[]} />)
    tick(0)
    expect(stingers()).toHaveLength(0)
    expect(screen.queryByText('Hello')).toBeNull()
    expect(animationOut).not.toHaveBeenCalled()
  })

  it('with an outMixer, hide plays the exit and the stinger, fades at the cut point, removes on ended', () => {
    const { rerender } = render(<OverlayCanvas overlays={[withOut({ outCutPoint: 500 })]} />)
    rerender(<OverlayCanvas overlays={[]} />)
    expect(animationOut).toHaveBeenCalledTimes(1)
    const [video] = stingers()
    expect(video).toHaveAttribute('data-src', '/m/out.webm')
    loadMeta(video, 2)
    finishExit('Hello')
    expect(screen.getByText('Hello')).toBeInTheDocument() // the exit timeline does not remove it early
    tick(499)
    expect(host('Hello').style.opacity).toBe('')
    tick(1)
    expect(host('Hello').style.opacity).toBe('0')
    act(() => { fireEvent.ended(video) })
    expect(screen.queryByText('Hello')).toBeNull()
    expect(stingers()).toHaveLength(0)
  })

  it('an out-stinger that never ends is removed at duration + 500 ms, not at the 2 s exit fallback', () => {
    const { rerender } = render(<OverlayCanvas overlays={[withOut()]} />)
    rerender(<OverlayCanvas overlays={[]} />)
    loadMeta(stingers()[0], 3)
    tick(3499)
    expect(screen.getByText('Hello')).toBeInTheDocument()
    tick(1)
    expect(screen.queryByText('Hello')).toBeNull()
  })

  it('a failing out-stinger falls back to the normal exit', () => {
    const { rerender } = render(<OverlayCanvas overlays={[withOut()]} />)
    rerender(<OverlayCanvas overlays={[]} />)
    act(() => { fireEvent.error(stingers()[0]) })
    expect(stingers()).toHaveLength(0)
    expect(screen.getByText('Hello')).toBeInTheDocument()
    finishExit('Hello')
    expect(screen.queryByText('Hello')).toBeNull()
  })

  it('a failing out-stinger after the exit already finished removes the overlay', () => {
    const { rerender } = render(<OverlayCanvas overlays={[withOut()]} />)
    rerender(<OverlayCanvas overlays={[]} />)
    finishExit('Hello')
    tick(1000) // no metadata → the stinger gives up
    expect(screen.queryByText('Hello')).toBeNull()
  })

  it('an in-stinger that stalls (never ends) is unmounted at duration + 500 ms', () => {
    render(<OverlayCanvas overlays={[withIn()]} />)
    loadMeta(stingers()[0], 2)
    tick(2499)
    expect(stingers()).toHaveLength(1)
    tick(1)
    expect(stingers()).toHaveLength(0)
    expect(screen.getByText('Hello')).toBeInTheDocument()
  })

  it('re-taken after its reveal, the in-stinger does not replay over the visible content', () => {
    const { rerender } = render(<OverlayCanvas overlays={[withIn()]} />)
    loadMeta(stingers()[0], 2)
    tick(1000) // revealed, stinger still running
    rerender(<OverlayCanvas overlays={[]} />)
    rerender(<OverlayCanvas overlays={[withIn()]} />)
    expect(stingers()).toHaveLength(0)
    expect(screen.getByText('Hello')).toBeInTheDocument()
  })

  it('re-taken mid-out-stinger: the stinger goes and the overlay is fully visible again', () => {
    const { rerender } = render(<OverlayCanvas overlays={[withOut({ outCutPoint: 100 })]} />)
    rerender(<OverlayCanvas overlays={[]} />)
    loadMeta(stingers()[0], 2)
    tick(150)
    expect(host('Hello').style.opacity).toBe('0')
    rerender(<OverlayCanvas overlays={[withOut({ outCutPoint: 100 })]} />)
    expect(stingers()).toHaveLength(0)
    expect(host('Hello').style.opacity).toBe('')
    tick(5000)
    expect(screen.getByText('Hello')).toBeInTheDocument()
  })
})
