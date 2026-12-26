import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TypedImagesField } from '@/components/admin/crud/TypedImagesField'

const META = { url: 'https://cdn.example/1/a-main.png', name: 'main.png', mimeType: 'image/png', sizeBytes: 3 }

afterEach(() => vi.unstubAllGlobals())

describe('TypedImagesField', () => {
  it('renders one upload field per type and no URL text boxes', () => {
    render(<TypedImagesField projectId="1"
      photoTypes={['main', 'alt', 'portrait']}
      value={[]}
      onChange={vi.fn()} />)
    expect(screen.getAllByText('Upload')).toHaveLength(3)
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('an upload sets that type, keeping the others', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 201, json: async () => META } as unknown as Response)))
    const onChange = vi.fn()
    render(<TypedImagesField projectId="1"
      photoTypes={['main', 'alt']}
      value={[{ photoType: 'alt', url: 'https://cdn.example/1/alt.png' }]}
      onChange={onChange} />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    Object.defineProperty(input, 'files', { value: [new File([new Uint8Array([1])], 'main.png', { type: 'image/png' })] })
    fireEvent.change(input)
    await waitFor(() => expect(onChange).toHaveBeenCalledWith([
      { photoType: 'alt', url: 'https://cdn.example/1/alt.png' },
      { photoType: 'main', url: META.url },
    ]))
  })

  it('Remove drops that type from the list', async () => {
    const onChange = vi.fn()
    render(<TypedImagesField projectId="1"
      photoTypes={['main', 'alt']}
      value={[{ photoType: 'main', url: 'https://cdn.example/1/m.png' }, { photoType: 'alt', url: 'https://cdn.example/1/a.png' }]}
      onChange={onChange} />)
    await userEvent.setup().click(screen.getAllByRole('button', { name: 'Remove' })[0])
    expect(onChange).toHaveBeenCalledWith([{ photoType: 'alt', url: 'https://cdn.example/1/a.png' }])
  })
})
