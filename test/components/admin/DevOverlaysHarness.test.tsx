import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DevOverlaysPage from '@/app/(admin)/dev/overlays/page'

// The harness is where an overlay's animation gets eyeballed, so it must play
// them exactly the way the broadcast canvas does — that divergence is what made
// it blink (useEffect ran after paint, and replays stacked from() tweens).
const timelines: { revert: ReturnType<typeof vi.fn>; kill: ReturnType<typeof vi.fn> }[] = []
const targets: HTMLElement[] = []
const animationIn = vi.fn((root: HTMLElement) => {
  targets.push(root)
  const tl = { eventCallback: vi.fn(), revert: vi.fn(), kill: vi.fn() }
  timelines.push(tl)
  return tl
})
vi.mock('@/lib/overlays/render', () => ({
  getOverlayRender: () => ({
    model: 'general-text',
    Component: () => <div data-testid="overlay-root">
      sample
    </div>,
    animationIn,
    animationOut: vi.fn(() => ({ eventCallback: vi.fn(), revert: vi.fn(), kill: vi.fn() })),
  }),
}))

describe('dev overlay harness', () => {
  beforeEach(() => { vi.clearAllMocks(); timelines.length = 0; targets.length = 0 })

  it('plays the enter animation on the overlay own root', () => {
    render(<DevOverlaysPage />)
    expect(animationIn).toHaveBeenCalled()
    expect(targets[0]).toBe(screen.getByTestId('overlay-root'))
  })

  it('kills the previous timeline when replayed, so from() is not stacked', async () => {
    const user = userEvent.setup()
    render(<DevOverlaysPage />)
    const before = timelines.length
    await user.click(screen.getByRole('button', { name: /replay|play in/i }))
    expect(timelines.length).toBeGreaterThan(before)
    expect(timelines[before - 1].kill).toHaveBeenCalled()
  })
})
