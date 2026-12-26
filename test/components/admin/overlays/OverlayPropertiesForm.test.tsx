import { describe, it, expect, vi } from 'vitest'
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OverlayPropertiesForm } from '@/components/admin/overlays/OverlayPropertiesForm'
import type { RundownOverlay } from '@/store/apis/rundownOverlaysApi'
import { noMedia } from '@/test/fixtures/rundownOverlay'
import type { MediaOptions } from '@/components/admin/media/types'

const media: MediaOptions = {
  mixers: [{ name: 'Whoosh', url: '/media/whoosh.webm' }],
  backgroundVideos: [{ name: 'Loop', url: '/media/loop.webm' }],
  backgroundImages: [{ name: 'Stadium', url: '/media/stadium.png' }],
}

const overlay: RundownOverlay = {
  id: 5, rundownId: 2, projectId: 3, model: 'general-text', category: 'general',
  template: 'Text', widgetName: 'Lower Third', layer: 4, color: 2, displayFilter: '',
  previewImg: null, isFullscreen: false, hasNextButton: false, order: 0,
  ...noMedia,
  data: { widget: { text: 'hi' } },
}

// A MediaField's label is its caption; the field is that caption's parent box.
const fieldOf = (label: string) => screen.getByText(label).parentElement as HTMLElement
function pickFile(field: HTMLElement) {
  const input = field.querySelector('input[type="file"]') as HTMLInputElement
  Object.defineProperty(input, 'files', { value: [new File([new Uint8Array([1])], 's.webm', { type: 'video/webm' })] })
  fireEvent.change(input)
}

function renderForm(over: Partial<Parameters<typeof OverlayPropertiesForm>[0]> = {}) {
  const p = {
    overlay, media, onSave: vi.fn(), onDelete: vi.fn(), onCancel: vi.fn(), ...over,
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
      widgetName: 'Lower Third', layer: 4, color: 2, displayFilter: '', isFullscreen: false, ...noMedia,
    })
  })

  it('More settings saves a picked mixer and a typed cut point', async () => {
    const user = userEvent.setup()
    const p = renderForm()
    await user.click(screen.getByText('More settings'))
    await user.type(screen.getByLabelText('In Cut Point'), '400')
    await user.click(within(fieldOf('Mixer In')).getByRole('button', { name: 'Choose from library' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Whoosh' }))
    await user.click(await screen.findByRole('button', { name: 'Save' }))
    expect(p.onSave).toHaveBeenCalledWith(expect.objectContaining({
      inMixer: '/media/whoosh.webm', inTransitionCutPoint: 400,
    }))
  })

  it('an uploaded stinger is saved as the field value', async () => {
    const url = 'https://cdn.example/3/new-stinger.webm'
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true, status: 201, json: async () => ({ url, name: 's.webm', mimeType: 'video/webm', sizeBytes: 1 }),
    } as unknown as Response)))
    const user = userEvent.setup()
    const p = renderForm()
    await user.click(screen.getByText('More settings'))
    pickFile(fieldOf('Mixer In'))
    await waitFor(() => expect(within(fieldOf('Mixer In')).getByText('new-stinger.webm')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(p.onSave).toHaveBeenCalledWith(expect.objectContaining({ inMixer: url }))
    vi.unstubAllGlobals()
  })

  it('Save waits while a file is uploading', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})))
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByText('More settings'))
    pickFile(fieldOf('Background Video'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled())
    vi.unstubAllGlobals()
  })

  it('an emptied cut point saves null', async () => {
    const user = userEvent.setup()
    const p = renderForm({ overlay: { ...overlay, outTransitionCutPoint: 250 } })
    await user.click(screen.getByText('More settings'))
    await user.clear(screen.getByLabelText('Out Cut Point'))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(p.onSave).toHaveBeenCalledWith(expect.objectContaining({ outTransitionCutPoint: null }))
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
