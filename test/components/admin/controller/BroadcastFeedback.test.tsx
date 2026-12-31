import { cloneElement } from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { combineReducers, configureStore } from '@reduxjs/toolkit'
import broadcastFeedback, { broadcastFailed } from '@/store/broadcastFeedbackSlice'
import { broadcastApi } from '@/store/apis/broadcastApi'
import { rundownOverlaysApi, type RundownOverlay } from '@/store/apis/rundownOverlaysApi'
import { BroadcastAlert } from '@/components/admin/controller/BroadcastAlert'
import { ControllerCard } from '@/components/admin/controller/ControllerCard'
import { noMedia } from '@/test/fixtures/rundownOverlay'

function makeStore() {
  return configureStore({
    reducer: combineReducers({
      broadcastFeedback,
      [broadcastApi.reducerPath]: broadcastApi.reducer,
      [rundownOverlaysApi.reducerPath]: rundownOverlaysApi.reducer,
    }),
    middleware: (gd) => gd().concat(broadcastApi.middleware, rundownOverlaysApi.middleware),
  })
}
function renderWith(store: ReturnType<typeof makeStore>, ui: React.ReactElement) {
  return render(<Provider store={store}>
    {ui}
  </Provider>)
}

const overlay: RundownOverlay = {
  id: 5, rundownId: 1, projectId: 1, model: 'general-opening-timer', category: 'general',
  template: 'OpeningTimer', widgetName: 'Opening Timer', layer: 1, color: 1, displayFilter: null,
  previewImg: null, isFullscreen: false, hasNextButton: false, order: 1,
  ...noMedia,
  data: { widget: { hours: 0, minutes: 5, seconds: 0, text: 'STARTS IN' } },
}
const card = (
  <ControllerCard overlay={overlay}
    projectId="1"
    rundownId="1"
    isPreview={false}
    isAir={false} />
)

describe('BroadcastAlert', () => {
  it('shows nothing until something fails', () => {
    renderWith(makeStore(), <BroadcastAlert />)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows the failure message to the operator', () => {
    const store = makeStore()
    store.dispatch(broadcastFailed({ message: 'Take to air failed (503).', stale: false }))
    renderWith(store, <BroadcastAlert />)
    expect(screen.getByRole('alert')).toHaveTextContent('Take to air failed (503).')
  })
})

describe('ControllerCard staleness', () => {
  it('stages normally when the overlay is healthy', () => {
    renderWith(makeStore(), card)
    expect(screen.getByRole('button', { name: /stage to preview/i })).toBeEnabled()
    expect(screen.queryByText(/refresh/i)).toBeNull()
  })

  it('marks itself deleted and disables staging once a publish 404s', () => {
    const store = makeStore()
    store.dispatch(broadcastFailed({ message: 'gone', stale: true, overlayId: 5 }))
    renderWith(store, card)
    expect(screen.getByText(/deleted — refresh/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /stage to preview/i })).toBeDisabled()
  })

  it('another overlay going stale does not disable this card', () => {
    const store = makeStore()
    store.dispatch(broadcastFailed({ message: 'gone', stale: true, overlayId: 999 }))
    renderWith(store, card)
    expect(screen.getByRole('button', { name: /stage to preview/i })).toBeEnabled()
  })
})

describe('ControllerCard button ids', () => {
  it('are fixed per overlay, the air one only while on air', () => {
    const { unmount } = renderWith(makeStore(), card)
    expect(document.getElementById('5_widget-preview-button')).toHaveAccessibleName('Stage to preview')
    expect(document.getElementById('5_widget-air-button')).toBeNull()
    unmount()
    renderWith(makeStore(), cloneElement(card, { isPreview: true, isAir: true }))
    expect(document.getElementById('5_widget-preview-button')).toHaveAccessibleName('Hide from preview')
    expect(document.getElementById('5_widget-air-button')).toHaveAccessibleName('Hide')
  })
})
