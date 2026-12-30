import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { fitCanvas, ResponsiveIframe, scaleFor, CANVAS_WIDTH, CANVAS_HEIGHT } from '@/components/admin/controller/ResponsiveIframe'

// jsdom lays nothing out (every clientWidth is 0) and has no ResizeObserver, so
// both are supplied here — the point of the test is the scaling contract.
function withLayout(wrapperWidth: number) {
  Object.defineProperty(HTMLDivElement.prototype, 'clientWidth', {
    configurable: true, get() { return wrapperWidth },
  })
  Object.defineProperty(HTMLIFrameElement.prototype, 'clientWidth', {
    configurable: true, get() { return CANVAS_WIDTH },
  })
}

let observed: Element[] = []
let disconnected = 0
function stubResizeObserver() {
  observed = []
  disconnected = 0
  vi.stubGlobal('ResizeObserver', class {
    // eslint-disable-next-line no-unused-vars
    constructor(_cb: ResizeObserverCallback) { /* callback unused in these tests */ }
    observe(el: Element) { observed.push(el) }
    disconnect() { disconnected += 1 }
    unobserve() { /* noop */ }
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  // @ts-expect-error restoring the prototype getters jsdom shipped with
  delete HTMLDivElement.prototype.clientWidth
  // @ts-expect-error idem
  delete HTMLIFrameElement.prototype.clientWidth
})

describe('scaleFor', () => {
  it('fits the broadcast canvas into the wrapper', () => {
    expect(scaleFor(960)).toBe(0.5)
    expect(scaleFor(480)).toBe(0.25)
    expect(scaleFor(CANVAS_WIDTH)).toBe(1)
  })

  it('returns 0 for an unlaid-out wrapper rather than NaN or Infinity', () => {
    // A hidden panel measures 0; emitting scale(NaN) would blank the monitor.
    expect(scaleFor(0)).toBe(0)
    expect(scaleFor(500, 0)).toBe(0)
  })
})

describe('fitCanvas', () => {
  it('fills the 16:9 monitor with a 16:9 canvas', () => {
    expect(fitCanvas(960, { width: 1920, height: 1080 })).toEqual({ scale: 0.5, left: 0, top: 0 })
  })
  it('shows a tall or a wide canvas whole, centred', () => {
    expect(fitCanvas(960, { width: 1080, height: 2160 })).toEqual({ scale: 0.25, left: 345, top: 0 })
    expect(fitCanvas(960, { width: 3840, height: 1080 })).toEqual({ scale: 0.25, left: 0, top: 135 })
  })
})

describe('ResponsiveIframe', () => {
  it('takes the size of the titles it shows', () => {
    withLayout(960)
    stubResizeObserver()
    render(<ResponsiveIframe src="/preview/abc"
      title="preview"
      size={{ width: 3840, height: 1080 }} />)
    expect(screen.getByTitle('preview')).toHaveStyle({ width: '3840px', height: '1080px' })
    expect(screen.getByTitle('preview').style.transform).toBe('scale(0.25)')
  })

  it('renders the iframe at full broadcast size, not fluid', () => {
    withLayout(480)
    stubResizeObserver()
    render(<ResponsiveIframe src="/preview/abc"
      title="preview" />)
    const iframe = screen.getByTitle('preview')
    // Cropping instead of scaling is the bug this component exists to prevent,
    // so the intrinsic size must stay 1920×1080.
    expect(iframe).toHaveStyle({ width: `${CANVAS_WIDTH}px`, height: `${CANVAS_HEIGHT}px` })
  })

  it('scales the frame down to the wrapper width', () => {
    withLayout(480)
    stubResizeObserver()
    render(<ResponsiveIframe src="/preview/abc"
      title="preview" />)
    expect(screen.getByTitle('preview').style.transform).toBe('scale(0.25)')
  })

  it('scales from the top-left corner', () => {
    withLayout(960)
    stubResizeObserver()
    render(<ResponsiveIframe src="/preview/abc"
      title="preview" />)
    // From the default centre origin the shrunken canvas drifts off-corner.
    expect(screen.getByTitle('preview')).toHaveStyle({ transformOrigin: '0 0' })
  })

  it('leaves the transform alone when the wrapper has no width yet', () => {
    withLayout(0)
    stubResizeObserver()
    render(<ResponsiveIframe src="/preview/abc"
      title="preview" />)
    expect(screen.getByTitle('preview').style.transform).toBe('')
  })

  it('observes the wrapper and disconnects on unmount', () => {
    withLayout(480)
    stubResizeObserver()
    const { unmount } = render(<ResponsiveIframe src="/preview/abc"
      title="preview" />)
    // Watching the container, not the window: a collapsing panel resizes the
    // monitor without the window ever firing resize.
    expect(observed).toHaveLength(1)
    expect(observed[0].contains(screen.getByTitle('preview'))).toBe(true)
    unmount()
    expect(disconnected).toBe(1)
  })

  it('renders without a ResizeObserver present', () => {
    withLayout(480)
    vi.stubGlobal('ResizeObserver', undefined)
    // Still scales once via the layout effect — it just will not track changes.
    render(<ResponsiveIframe src="/preview/abc"
      title="preview" />)
    expect(screen.getByTitle('preview').style.transform).toBe('scale(0.25)')
  })

  it('is a monitor, not a control surface', () => {
    withLayout(480)
    stubResizeObserver()
    render(<ResponsiveIframe src="/preview/abc"
      title="preview" />)
    expect(screen.getByTitle('preview')).toHaveStyle({ pointerEvents: 'none' })
  })
})
