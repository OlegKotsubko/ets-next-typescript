import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ControllerThread } from '@/components/admin/controller/ControllerThread'
import { ThreadWidgetButtons } from '@/components/admin/controller/ThreadWidgetButtons'
import { threadButtonId } from '@/components/admin/controller/buttonIds'
import type { RundownOverlay } from '@/store/apis/rundownOverlaysApi'
import { noMedia } from '@/test/fixtures/rundownOverlay'
import { StingerProvider } from '@/components/admin/controller/StingerContext'

// The mutations are one-line URL builders; what this block owns is WHICH
// overlays land in which list and WHAT each press sends.
const sendEvent = vi.fn()
const hide = vi.fn()
const hideAll = vi.fn()
const airAll = vi.fn()
vi.mock('@/store/apis/broadcastApi', () => ({
  useEventMutation: () => [sendEvent],
  useHideMutation: () => [hide],
  useHideAllMutation: () => [hideAll],
  useAirAllMutation: () => [airAll],
}))

function ov(id: number, model: string, name: string, extra: Partial<RundownOverlay> = {}): RundownOverlay {
  return {
    id, rundownId: 2, projectId: 3, model, category: 'general',
    template: 'X', widgetName: name, layer: 1, color: 1, displayFilter: null,
    previewImg: null, isFullscreen: false, hasNextButton: false, order: id,
    ...noMedia, data: { widget: {} },
    ...extra,
  }
}
const timer = ov(1, 'general-opening-timer', 'Opening Timer')
const hud = ov(2, 'general-hud', 'Hud', { layer: 4, displayFilter: '2' })

function renderThread(over: Partial<Parameters<typeof ControllerThread>[0]> = {}) {
  return render(<ControllerThread overlays={[timer, hud]}
    projectId="3"
    rundownId="4"
    previewIds={new Set<number>()}
    airIds={new Set<number>()}
    {...over} />)
}
const previewList = () => within(screen.getByLabelText('Preview thread'))
const airList = () => within(screen.getByLabelText('Air thread'))
const actionsSent = () => sendEvent.mock.calls.map(([arg]) => arg.action)

describe('ControllerThread', () => {
  beforeEach(() => { [sendEvent, hide, hideAll, airAll].forEach((m) => m.mockReset()) })

  it('lists staged overlays under preview and on-air ones under air', () => {
    renderThread({ previewIds: new Set([1]), airIds: new Set([2]) })
    expect(previewList().getByText('Opening Timer')).toBeInTheDocument()
    expect(previewList().queryByText('Hud')).toBeNull()
    expect(airList().getByText('Hud')).toBeInTheDocument()
  })

  it('shows layer and display filter on the widget', () => {
    renderThread({ airIds: new Set([2]) })
    expect(airList().getByText('4')).toBeInTheDocument()
    expect(airList().getByText('2')).toBeInTheDocument()
  })

  it('preview × hides from preview only', async () => {
    const user = userEvent.setup()
    renderThread({ previewIds: new Set([1]) })
    await user.click(screen.getByRole('button', { name: 'Hide Opening Timer from preview' }))
    expect(hide.mock.calls.map(([a]) => a.channel)).toEqual(['preview'])
  })

  it('air × hides from air and preview', async () => {
    const user = userEvent.setup()
    renderThread({ airIds: new Set([2]) })
    await user.click(screen.getByRole('button', { name: 'Hide Hud from air' }))
    expect(hide.mock.calls.map(([a]) => a.channel)).toEqual(['air', 'preview'])
  })

  it('a model without declared actions gets no action buttons', () => {
    renderThread({ airIds: new Set([2]) })
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull()
  })

  it('start → stop toggles and is scoped to the overlay', async () => {
    const user = userEvent.setup()
    renderThread({ airIds: new Set([1]) })
    await user.click(screen.getByRole('button', { name: 'Start' }))
    expect(sendEvent).toHaveBeenCalledWith({
      projectId: '3', rundownId: '4', overlayId: 1, action: 'start', channel: 'air',
    })
    await user.click(await screen.findByRole('button', { name: 'Stop' }))
    expect(actionsSent()).toEqual(['start', 'stop'])
  })

  it('reset is disabled while running (etalon) and re-arms Start after stop', async () => {
    const user = userEvent.setup()
    renderThread({ airIds: new Set([1]) })
    await user.click(screen.getByRole('button', { name: 'Start' }))
    expect(screen.getByRole('button', { name: 'Reset' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Stop' }))
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(actionsSent()).toEqual(['start', 'stop', 'reset'])
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
  })

  it('HIDE clears air then preview; AIR takes the staged set', async () => {
    const user = userEvent.setup()
    renderThread()
    await user.click(screen.getByRole('button', { name: 'Hide' }))
    expect(hideAll.mock.calls.map(([a]) => a.channel)).toEqual(['air', 'preview'])
    await user.click(screen.getByRole('button', { name: 'AIR' }))
    expect(airAll).toHaveBeenCalledWith({ projectId: '3', rundownId: '4' })
  })

  // Hardware buttons are bound to these ids: a change here breaks broadcasters.
  it('gives every button its fixed id, for outside systems', async () => {
    const user = userEvent.setup()
    const { container } = renderThread({ previewIds: new Set([1]), airIds: new Set([1, 2]) })
    const byId = (id: string) => document.getElementById(id)
    expect(byId('Hide_Main_Button')).toHaveTextContent('Hide')
    expect(byId('Air_Main_Button')).toHaveTextContent('AIR')
    expect(byId('1_preview_thread-widget-start-button')).toHaveTextContent('Start')
    expect(byId('1_preview_thread-widget-reset-button')).toHaveTextContent('Reset')
    expect(byId('1_air_thread-widget-hide-button')).toHaveAccessibleName('Hide Opening Timer from air')
    expect(byId('2_air_thread-widget-hide-button')).toHaveAccessibleName('Hide Hud from air')
    // One key starts and stops: the id stays while the label flips.
    await user.click(byId('1_air_thread-widget-start-button')!)
    expect(byId('1_air_thread-widget-start-button')).toHaveTextContent('Stop')
    const ids = [...container.querySelectorAll('button[id]')].map((b) => b.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('a Next button has its id too', () => {
    render(<ThreadWidgetButtons actions={['next']}
      idOf={(a) => threadButtonId(7, 'air', a)}
      onAction={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Next' })).toHaveAttribute('id', '7_air_thread-widget-next-button')
  })

  describe('stinger', () => {
    beforeEach(() => { localStorage.clear() })
    const mixers = [{ name: 'Whoosh', url: '/m/whoosh.webm' }]
    const renderWithStinger = () => render(<StingerProvider rundownId="4">
      <ControllerThread overlays={[timer, hud]}
        projectId="3"
        rundownId="4"
        previewIds={new Set<number>()}
        airIds={new Set<number>()}
        mixers={mixers} />
    </StingerProvider>)

    it('AIR without the stinger on sends no stinger', async () => {
      const user = userEvent.setup()
      renderWithStinger()
      await user.click(screen.getByRole('button', { name: 'AIR' }))
      expect(airAll.mock.calls[0][0].stinger).toBeUndefined()
    })

    it('turning the stinger on with a picked mixer makes AIR send it', async () => {
      const user = userEvent.setup()
      renderWithStinger()
      await user.click(screen.getByRole('checkbox', { name: 'Stinger' }))
      expect(screen.getByText('Stinger on')).toBeInTheDocument()
      await user.click(screen.getByRole('combobox', { name: 'Stinger video' }))
      await user.click(await screen.findByRole('option', { name: 'Whoosh' }))
      await user.click(await screen.findByRole('button', { name: 'AIR' }))
      expect(airAll.mock.calls[0][0].stinger).toBe('/m/whoosh.webm')
    })
  })
})
