import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OverlayPropertiesForm } from '@/components/admin/overlays/OverlayPropertiesForm'
import type { RundownOverlay } from '@/store/apis/rundownOverlaysApi'

const overlay: RundownOverlay = {
  id: 5, rundownId: 2, projectId: 3, model: 'general-text', category: 'general',
  template: 'Text', widgetName: 'Lower Third', layer: 4, color: 2, displayFilter: '',
  previewImg: null, isFullscreen: false, hasNextButton: false, order: 0,
  inMixer: null, outMixer: null, innerMixer: null, inTransitionCutPoint: null, outTransitionCutPoint: null, backgroundVideo: null, backgroundImage: null,
  data: { widget: { text: 'hi' } },
}

function renderForm(over: Partial<Parameters<typeof OverlayPropertiesForm>[0]> = {}) {
  const p = {
    overlay, onSave: vi.fn(), onDelete: vi.fn(), onCancel: vi.fn(), ...over,
  }
  render(<OverlayPropertiesForm {...p} />)
  return p
}

describe('OverlayPropertiesForm', () => {
  it('renders the widget name but no widget fields section', () => {
    renderForm()
    expect(screen.getByDisplayValue('Lower Third')).toBeInTheDocument()
    expect(screen.queryByText('Fields')).not.toBeInTheDocument()
    expect(screen.queryByDisplayValue('hi')).not.toBeInTheDocument()
  })

  it('SAVE persists only the settings', async () => {
    const user = userEvent.setup()
    const p = renderForm()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(p.onSave).toHaveBeenCalledWith({
      widgetName: 'Lower Third', layer: 4, color: 2, displayFilter: '', isFullscreen: false,
    })
  })

  it('delete asks for confirmation first', async () => {
    const user = userEvent.setup()
    const p = renderForm()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(p.onDelete).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(p.onDelete).toHaveBeenCalled()
  })

  it('cancel leaves the form', async () => {
    const user = userEvent.setup()
    const p = renderForm()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(p.onCancel).toHaveBeenCalled()
  })
})
