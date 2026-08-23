import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ControllerThreadWidgets } from '@/components/admin/controller/ControllerThreadWidgets'
import type { RundownOverlay } from '@/store/apis/rundownOverlaysApi'

// The mutation itself is a one-line URL builder alongside five siblings; what
// this panel owns is WHICH overlays get buttons and WHAT action each press sends.
const sendEvent = vi.fn()
vi.mock('@/store/apis/broadcastApi', () => ({
  useEventMutation: () => [sendEvent],
}))

function ov(id: number, model: string, name: string): RundownOverlay {
  return {
    id, rundownId: 2, projectId: 3, model, category: 'general',
    template: 'X', widgetName: name, layer: 1, color: 1, displayFilter: null,
    previewImg: null, isFullscreen: false, hasNextButton: false, order: id, data: { widget: {} },
  }
}
const timer = ov(1, 'general-opening-timer', 'Opening Timer')
const scoreboard = ov(2, 'general-scoreboard', 'Scoreboard')

function renderPanel(over: Partial<Parameters<typeof ControllerThreadWidgets>[0]> = {}) {
  return render(<ControllerThreadWidgets overlays={[timer, scoreboard]}
    projectId="3"
    rundownId="4"
    previewIds={new Set<number>()}
    airIds={new Set<number>()}
    {...over} />)
}
const actionsSent = () => sendEvent.mock.calls.map(([arg]) => arg.action)

describe('ControllerThreadWidgets', () => {
  beforeEach(() => { sendEvent.mockReset() })

  it('shows the empty state while nothing live declares actions', () => {
    renderPanel()
    expect(screen.getByText(/no thread-widget actions/i)).toBeInTheDocument()
  })

  it('shows a timer that is staged on preview', () => {
    renderPanel({ previewIds: new Set([1]) })
    expect(screen.getByText('Opening Timer')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reset' })).toBeInTheDocument()
  })

  it('ignores a live overlay whose model declares no actions', () => {
    renderPanel({ airIds: new Set([2]) })
    expect(screen.queryByText('Scoreboard')).toBeNull()
    expect(screen.getByText(/no thread-widget actions/i)).toBeInTheDocument()
  })

  it('sends start scoped to the overlay, then flips the button to Stop', async () => {
    const user = userEvent.setup()
    renderPanel({ airIds: new Set([1]) })
    await user.click(screen.getByRole('button', { name: 'Start' }))

    expect(sendEvent).toHaveBeenCalledWith({
      projectId: '3', rundownId: '4', overlayId: 1, action: 'start',
    })
    expect(await screen.findByRole('button', { name: 'Stop' })).toBeInTheDocument()
  })

  it('sends stop on the second press', async () => {
    const user = userEvent.setup()
    renderPanel({ airIds: new Set([1]) })
    await user.click(screen.getByRole('button', { name: 'Start' }))
    await user.click(await screen.findByRole('button', { name: 'Stop' }))
    expect(actionsSent()).toEqual(['start', 'stop'])
  })

  it('reset sends reset and returns the toggle to Start', async () => {
    const user = userEvent.setup()
    renderPanel({ airIds: new Set([1]) })
    await user.click(screen.getByRole('button', { name: 'Start' }))
    await screen.findByRole('button', { name: 'Stop' })
    await user.click(screen.getByRole('button', { name: 'Reset' }))

    expect(actionsSent()).toEqual(['start', 'reset'])
    expect(await screen.findByRole('button', { name: 'Start' })).toBeInTheDocument()
  })
})
