import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { FileField } from '@/components/admin/crud/FileField'

const png = () => new File([new Uint8Array([1, 2, 3])], 'logo.png', { type: 'image/png' })

function mockUpload(status: number, body: unknown) {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: status < 400, status, json: async () => body } as unknown as Response)))
}

function pick(file: File) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  fireEvent.change(input)
}

describe('FileField', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('uploads on pick and reports the stored URL as the field value', async () => {
    mockUpload(201, { url: '/media/1/abc-logo.png', name: 'logo.png', mimeType: 'image/png', sizeBytes: 3 })
    const onChange = vi.fn()
    render(<FileField label="File"
      projectId="1"
      value={null}
      onChange={onChange} />)
    pick(png())
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('/media/1/abc-logo.png'))
    // The form still holds a plain string, so the entity's Zod schema is unchanged.
    expect(typeof onChange.mock.calls[0][0]).toBe('string')
  })

  it('hands the file metadata up so the form can auto-fill the name', async () => {
    mockUpload(201, { url: '/media/1/abc-logo.png', name: 'logo.png', mimeType: 'image/png', sizeBytes: 3 })
    const onUploaded = vi.fn()
    render(<FileField label="File"
      projectId="1"
      value={null}
      onChange={vi.fn()}
      onUploaded={onUploaded} />)
    pick(png())
    await waitFor(() => expect(onUploaded).toHaveBeenCalledWith(expect.objectContaining({ name: 'logo.png' })))
  })

  it("surfaces the server's rejection reason rather than a generic failure", async () => {
    mockUpload(400, { error: 'only image and video files are accepted' })
    const onChange = vi.fn()
    render(<FileField label="File"
      projectId="1"
      value={null}
      onChange={onChange} />)
    pick(png())
    await waitFor(() => expect(screen.getByText(/only image and video files/)).toBeInTheDocument())
    // A rejected upload must not leave a URL behind in the form.
    expect(onChange).not.toHaveBeenCalled()
  })

  it('reports a network failure without throwing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    render(<FileField label="File"
      projectId="1"
      value={null}
      onChange={vi.fn()} />)
    pick(png())
    await waitFor(() => expect(screen.getByText(/upload failed/)).toBeInTheDocument())
  })

  it('shows a thumbnail for an already-saved image value', () => {
    render(<FileField label="File"
      projectId="1"
      value="/media/1/existing.png"
      onChange={vi.fn()} />)
    const img = document.querySelector('img')
    expect(img).toHaveAttribute('src', '/media/1/existing.png')
  })

  it('shows a muted video thumbnail (no <img>) for a video value', () => {
    render(<FileField label="File"
      projectId="1"
      value="/media/1/clip.webm"
      onChange={vi.fn()} />)
    expect(document.querySelector('img')).toBeNull()
    const video = document.querySelector('video') as HTMLVideoElement
    expect(video.getAttribute('src')).toMatch(/^\/media\/1\/clip\.webm/)
    expect(video.muted).toBe(true)
  })

  it('renders no thumbnail for a value that is neither image nor video', () => {
    render(<FileField label="File"
      projectId="1"
      value="/media/1/notes.pdf"
      onChange={vi.fn()} />)
    expect(document.querySelector('img, video')).toBeNull()
  })
})
