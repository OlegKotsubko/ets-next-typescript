import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MediaField } from '@/components/admin/media/MediaField'
import type { LibraryItem } from '@/components/admin/media/types'

const META = { url: 'https://cdn.example/1/a-logo.png', name: 'logo.png', mimeType: 'image/png', sizeBytes: 3 }
const png = () => new File([new Uint8Array([1, 2, 3])], 'logo.png', { type: 'image/png' })

function mockUpload(status: number, body: unknown) {
  const fetchMock = vi.fn(async () => ({ ok: status < 400, status, json: async () => body } as unknown as Response))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
function pick(file: File) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  fireEvent.change(input)
}

const library: LibraryItem[] = [
  { id: 4, name: 'Whoosh', url: 'https://cdn.example/1/whoosh.webm' },
  { id: 5, name: 'Flash', url: 'https://cdn.example/1/flash.webm' },
]
function renderField(over: Partial<Parameters<typeof MediaField>[0]> = {}) {
  const props = {
    projectId: '1', label: 'Logo', kind: 'image' as const, shape: 'square' as const,
    value: null, onChange: vi.fn(), ...over,
  }
  render(<MediaField {...props} />)
  return props
}

describe('MediaField', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('shows the matching placeholder when empty', () => {
    const { unmount } = render(<MediaField projectId="1"
      label="Logo"
      kind="image"
      shape="square"
      value={null}
      onChange={vi.fn()} />)
    expect(screen.getByRole('img', { name: 'Logo placeholder' })).toHaveAttribute('src', '/placeholders/image-square.png')
    unmount()
    renderField({ shape: 'wide' })
    expect(screen.getByRole('img', { name: 'Logo placeholder' })).toHaveAttribute('src', '/placeholders/image-wide.png')
  })

  it('uploads on pick, reports the URL with the file meta, and has no URL text box', async () => {
    mockUpload(201, META)
    const p = renderField()
    expect(screen.queryByRole('textbox')).toBeNull()
    pick(png())
    await waitFor(() => expect(p.onChange).toHaveBeenCalledWith(META.url, META))
  })

  it("shows the server's reason for a rejected upload and leaves the value alone", async () => {
    mockUpload(400, { error: 'only image and video files are accepted' })
    const p = renderField()
    pick(png())
    await waitFor(() => expect(screen.getByText(/only image and video files/)).toBeInTheDocument())
    expect(p.onChange).not.toHaveBeenCalled()
    // The same file can be picked again once the problem is fixed.
    mockUpload(201, META)
    pick(png())
    await waitFor(() => expect(p.onChange).toHaveBeenCalledWith(META.url, META))
  })

  it('tells the form when it is busy uploading', async () => {
    mockUpload(201, META)
    const onBusyChange = vi.fn()
    renderField({ onBusyChange })
    pick(png())
    await waitFor(() => expect(onBusyChange.mock.calls.map((c) => c[0])).toEqual([true, false]))
  })

  it('compact draws a small preview for tight rows', () => {
    renderField({ shape: 'wide', compact: true })
    expect(screen.getByRole('img', { name: 'Logo placeholder' })).toHaveStyle({ width: '96px', height: '54px' })
  })

  it('lets the form know it is no longer busy when it unmounts mid-upload', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})))
    const onBusyChange = vi.fn()
    const { unmount } = render(<MediaField projectId="1"
      label="Logo"
      kind="image"
      shape="square"
      value={null}
      onChange={vi.fn()}
      onBusyChange={onBusyChange} />)
    pick(png())
    await waitFor(() => expect(onBusyChange).toHaveBeenLastCalledWith(true))
    unmount()
    expect(onBusyChange).toHaveBeenLastCalledWith(false)
  })

  it('accepts only the right kind of file', () => {
    renderField({ kind: 'video' })
    expect(document.querySelector('input[type="file"]')).toHaveAttribute('accept', 'video/*')
  })

  it('shows a preview, Replace and Remove when filled; Remove clears to null', async () => {
    const p = renderField({ value: 'https://cdn.example/1/logo.png' })
    expect(screen.getByRole('img', { name: 'Logo' })).toHaveAttribute('src', 'https://cdn.example/1/logo.png')
    expect(screen.getByText('Replace')).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Remove' }))
    expect(p.onChange).toHaveBeenCalledWith(null)
  })

  it('previews a saved video as a muted video, not an image', () => {
    const { container } = render(<MediaField projectId="1"
      label="Stinger"
      kind="any"
      shape="wide"
      value="https://cdn.example/1/loop.webm"
      onChange={vi.fn()} />)
    expect(container.querySelector('video')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Stinger' })).toBeNull()
  })

  it('has no library button unless a library is given', () => {
    renderField()
    expect(screen.queryByRole('button', { name: /library/i })).toBeNull()
  })

  it('picks a library item by name and reports its url and row', async () => {
    const p = renderField({ kind: 'video', shape: 'wide', library })
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Choose from library' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Flash' }))
    expect(p.onChange).toHaveBeenCalledWith('https://cdn.example/1/flash.webm', library[1])
  })

  it('lists a saved file that is no longer in the library as (current)', async () => {
    renderField({ kind: 'video', shape: 'wide', library, value: 'https://cdn.example/1/deleted.webm' })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Library' }))
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'deleted.webm (current)' })).toBeInTheDocument()
  })

  it('in id mode shows the picked item, emits its id, and cannot upload', async () => {
    const p = renderField({
      kind: 'video', shape: 'wide', library, valueAs: 'id', value: 4,
    })
    expect(screen.getByText('Whoosh')).toBeInTheDocument()
    expect(document.querySelector('input[type="file"]')).toBeNull()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Library' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Flash' }))
    expect(p.onChange).toHaveBeenCalledWith(5, library[1])
    // The dialog is still fading out; the field's buttons are reachable once it is gone.
    await user.click(await screen.findByRole('button', { name: 'Remove' }))
    expect(p.onChange).toHaveBeenCalledWith(null)
  })
})
