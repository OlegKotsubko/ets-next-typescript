import { useState } from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react'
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

  describe('with several uploads in flight', () => {
    const uploaded = (name: string) => ({ url: `https://cdn.example/1/${name}.png`, name, mimeType: 'image/png', sizeBytes: 1 })
    const pickAt = (index: number, name: string) => {
      const input = document.querySelectorAll('input[type="file"]')[index] as HTMLInputElement
      const file = new File([new Uint8Array([1])], `${name}.png`, { type: 'image/png' })
      Object.defineProperty(input, 'files', { value: [file], configurable: true })
      fireEvent.change(input)
    }
    // Two pending requests that the test settles by hand, in the order it chooses.
    function deferFetch() {
      const pending: ((r: Response) => void)[] = []
      vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => { pending.push(resolve) })))
      const settle = (i: number, name: string) => pending[i](
        { ok: true, status: 201, json: async () => uploaded(name) } as unknown as Response,
      )
      return { settle }
    }
    // Like the real form: a parent that re-renders whenever the busy state changes and
    // hands over a fresh callback each time.
    function Harness({ onRender, onBusy }: { onRender: () => void; onBusy: (b: boolean) => void }) {
      const [value, setValue] = useState<{ photoType: string; url: string }[]>([])
      const [, setBusyState] = useState<Record<string, boolean>>({})
      onRender()
      return (
        <>
          <TypedImagesField projectId="1"
            photoTypes={['left', 'right']}
            value={value}
            onChange={setValue}
            onBusyChange={(b) => {
              onBusy(b)
              setBusyState((prev) => ({ ...prev, photos: b }))
            }} />
          <output data-testid="value">
            {JSON.stringify(value)}
          </output>
        </>
      )
    }

    it('does not re-render forever while a file uploads', async () => {
      deferFetch()
      const onRender = vi.fn()
      render(<Harness onRender={onRender}
        onBusy={vi.fn()} />)
      pickAt(0, 'left')
      await act(async () => { await new Promise((r) => setTimeout(r, 100)) })
      expect(onRender.mock.calls.length).toBeLessThan(20)
    })

    it('keeps both files when two uploads overlap', async () => {
      const { settle } = deferFetch()
      render(<Harness onRender={vi.fn()}
        onBusy={vi.fn()} />)
      pickAt(0, 'left')
      pickAt(1, 'right')
      await act(async () => { settle(0, 'left') })
      await act(async () => { settle(1, 'right') })
      await waitFor(() => {
        const types = JSON.parse(screen.getByTestId('value').textContent ?? '[]').map((p: { photoType: string }) => p.photoType)
        expect(types.sort()).toEqual(['left', 'right'])
      })
    })

    it('stays busy until the last upload is done', async () => {
      const { settle } = deferFetch()
      const onBusy = vi.fn()
      render(<Harness onRender={vi.fn()}
        onBusy={onBusy} />)
      pickAt(0, 'left')
      pickAt(1, 'right')
      await act(async () => { settle(0, 'left') })
      await waitFor(() => expect(screen.getByTestId('value').textContent).toContain('left'))
      expect(onBusy.mock.calls.at(-1)?.[0]).toBe(true)
      await act(async () => { settle(1, 'right') })
      await waitFor(() => expect(onBusy.mock.calls.at(-1)?.[0]).toBe(false))
    })
  })
})
