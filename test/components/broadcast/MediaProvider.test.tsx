import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MediaProvider, useProjectAsset } from '@/components/broadcast/MediaProvider'

const manifest = {
  projectId: 3,
  assets: [
    { id: 1, name: 'Ring Decor', url: '/media/3/ring.png', assetType: 'decor', mimeType: 'image/png', sizeBytes: 10 },
  ],
  videos: [
    { id: 2, name: 'stinger', url: '/media/3/s.webm', videoType: 'mixer' },
    { id: 3, name: 'bed', url: '/media/3/b.webm', videoType: 'background' },
  ],
  overlayMedia: [],
}

function mockFetch(impl: () => Promise<unknown>) {
  vi.stubGlobal('fetch', vi.fn(async () => {
    const body = await impl()
    return { ok: true, json: async () => body } as unknown as Response
  }))
}

function Probe() {
  const asset = useProjectAsset('Ring Decor')
  return <div data-testid="probe">
    {asset?.url ?? 'none'}
  </div>
}

describe('MediaProvider', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('renders children immediately, before the manifest resolves', () => {
    mockFetch(() => new Promise(() => {})) // never resolves
    render(<MediaProvider rundownUuid="rd">
      <div data-testid="canvas">
canvas
      </div>
    </MediaProvider>)
    // Broadcast fails clear: the canvas must never be gated on a fetch.
    expect(screen.getByTestId('canvas')).toBeInTheDocument()
  })

  it('still renders children when the manifest fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network down') }))
    render(<MediaProvider rundownUuid="rd">
      <div data-testid="canvas">
canvas
      </div>
    </MediaProvider>)
    expect(screen.getByTestId('canvas')).toBeInTheDocument()
    // and stays rendered once the rejection has been swallowed
    await new Promise((r) => setTimeout(r, 0))
    expect(screen.getByTestId('canvas')).toBeInTheDocument()
  })

  it('prepares every font the theme CSS declares, even without a manifest', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network down') }))
    const good = { load: vi.fn(async () => good) }
    const broken = { load: vi.fn(async () => { throw new Error('404') }) }
    Object.defineProperty(document, 'fonts', { configurable: true, value: new Set([broken, good]) })
    try {
      render(<MediaProvider rundownUuid="rd">
        <div />
      </MediaProvider>)
      await waitFor(() => expect(good.load).toHaveBeenCalled())
      expect(broken.load).toHaveBeenCalled()
    } finally {
      Reflect.deleteProperty(document, 'fonts')
    }
  })

  it('exposes assets by name to overlays', async () => {
    mockFetch(async () => manifest)
    render(<MediaProvider rundownUuid="rd">
      <Probe />
    </MediaProvider>)
    await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('/media/3/ring.png'))
  })

  it('gives overlays empty media rather than throwing when used with no provider', () => {
    render(<Probe />)
    expect(screen.getByTestId('probe')).toHaveTextContent('none')
  })
})