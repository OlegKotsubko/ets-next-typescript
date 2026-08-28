import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MediaProvider, useProjectAsset, useProjectVideos } from '@/components/broadcast/MediaProvider'

const manifest = {
  projectId: 3,
  assets: [
    { id: 1, name: 'Ring Decor', url: '/media/3/ring.png', assetType: 'decor', mimeType: 'image/png', sizeBytes: 10 },
  ],
  videos: [
    { id: 2, name: 'stinger', url: '/media/3/s.webm', videoType: 'mixer' },
    { id: 3, name: 'bed', url: '/media/3/b.webm', videoType: 'background' },
  ],
  theme: { id: 5, name: 'main', colors: [{ name: 'primary', code: '#ff0000' }], assetIds: [1] },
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
  const mixers = useProjectVideos('mixer')
  return <div data-testid="probe">
    {`${asset?.url ?? 'none'}|${mixers.map((v) => v.name).join(',')}`}
  </div>
}

const root = () => document.documentElement

describe('MediaProvider', () => {
  beforeEach(() => {
    root().style.removeProperty('--color-primary')
    root().style.removeProperty('--asset-ring-decor')
  })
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

  it('applies the active theme to :root once the manifest lands', async () => {
    mockFetch(async () => manifest)
    render(<MediaProvider rundownUuid="rd">
      <div>
x
      </div>
    </MediaProvider>)
    await waitFor(() => expect(root().style.getPropertyValue('--color-primary')).toBe('#ff0000'))
    expect(root().style.getPropertyValue('--asset-ring-decor')).toBe('url("/media/3/ring.png")')
  })

  it('removes the theme variables on unmount so a stale skin cannot linger', async () => {
    mockFetch(async () => manifest)
    const { unmount } = render(<MediaProvider rundownUuid="rd">
      <div>
x
      </div>
    </MediaProvider>)
    await waitFor(() => expect(root().style.getPropertyValue('--color-primary')).toBe('#ff0000'))
    unmount()
    expect(root().style.getPropertyValue('--color-primary')).toBe('')
  })

  it('exposes assets by name and videos by type to overlays', async () => {
    mockFetch(async () => manifest)
    render(<MediaProvider rundownUuid="rd">
      <Probe />
    </MediaProvider>)
    await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('/media/3/ring.png|stinger'))
  })

  it('gives overlays empty media rather than throwing when used with no provider', () => {
    render(<Probe />)
    expect(screen.getByTestId('probe')).toHaveTextContent('none|')
  })
})