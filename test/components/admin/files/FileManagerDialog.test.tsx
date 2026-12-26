import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FileManagerDialog } from '@/components/admin/files/FileManagerDialog'

const copyTextMock = vi.fn(async (_t: string) => true)
vi.mock('@/lib/clipboard', () => ({ copyText: (t: string) => copyTextMock(t) }))

afterEach(() => vi.unstubAllGlobals())

function pick(file: File) {
  const input = screen.getByTestId('file-input') as HTMLInputElement
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  fireEvent.change(input)
}

describe('FileManagerDialog', () => {
  it('uploads to /api/files and lets the address be copied', async () => {
    const url = 'https://cdn.example/assets/abc-logo.png'
    const fetchMock = vi.fn(async (_url: string) => ({
      ok: true, status: 201, json: async () => ({ url, name: 'logo.png', mimeType: 'image/png', sizeBytes: 1 }),
    } as unknown as Response))
    vi.stubGlobal('fetch', fetchMock)
    render(<FileManagerDialog open
      onClose={vi.fn()} />)
    pick(new File([new Uint8Array([1])], 'logo.png', { type: 'image/png' }))
    expect(await screen.findByText(url)).toBeInTheDocument()
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/files')
    await userEvent.click(screen.getByRole('button', { name: 'Copy path of logo.png' }))
    await waitFor(() => expect(copyTextMock).toHaveBeenCalledWith(url))
  })

  it('shows the server reason when an upload fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: false, status: 400, json: async () => ({ error: 'only image and video files are accepted' }),
    } as unknown as Response)))
    render(<FileManagerDialog open
      onClose={vi.fn()} />)
    pick(new File(['x'], 'a.txt', { type: 'text/plain' }))
    expect(await screen.findByText('only image and video files are accepted')).toBeInTheDocument()
  })
})
