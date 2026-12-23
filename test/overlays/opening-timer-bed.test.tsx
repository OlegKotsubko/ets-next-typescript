import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { getOverlayRender } from '@/lib/overlays/render'
import { MediaProvider } from '@/components/broadcast/MediaProvider'
import settings from '@/overlays/general/OpeningTimer/settings'

const widget = { hours: 0, minutes: 5, seconds: 0, label: 'STARTS IN' }

function mount(ui: React.ReactElement) {
  return render(ui)
}

function Timer() {
  const r = getOverlayRender('general-opening-timer')!
  return <r.Component data={{ widget }} />
}

function mockManifest(videos: unknown[], assets: unknown[] = []) {
  vi.stubGlobal('fetch', vi.fn(async () => ({
    ok: true,
    json: async () => ({ projectId: 1, assets, videos, theme: null, overlayMedia: [] }),
  } as unknown as Response)))
}

const bgAsset = (url: string) => ({
  id: 1, name: 'bg', url, assetType: 'background', mimeType: 'image/png', sizeBytes: 10,
})

describe('OpeningTimer background bed', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('a template background overrides the tournament bed', async () => {
    mockManifest([{ id: 1, name: 'bed', url: '/media/1/tournament-bed.mp4', videoType: 'background' }])
    const r = getOverlayRender('general-opening-timer')!
    const { container } = mount(<MediaProvider rundownUuid="rd">
      <r.Component data={{ widget, background: { video: '/m/own.webm', image: null } }} />
    </MediaProvider>)
    await waitFor(() => expect(container.querySelector('video')).not.toBeNull())
    // Give the manifest a chance to land; the tournament bed must still not appear.
    await new Promise((res) => { setTimeout(res, 20) })
    const srcs = Array.from(container.querySelectorAll('video')).map((v) => v.getAttribute('src'))
    expect(srcs).toEqual(['/m/own.webm'])
  })

  it('renders no video at all when the project has no background loop', () => {
    mockManifest([])
    const { container } = mount(<MediaProvider rundownUuid="rd">
      <Timer />
    </MediaProvider>)
    // A missing bed must be an absent element, never a <video> with no src.
    expect(container.querySelector('video')).toBeNull()
    expect(screen.getByText('STARTS IN')).toBeInTheDocument()
  })

  it('renders the project background loop behind the clock', async () => {
    mockManifest([{ id: 1, name: 'bed', url: '/media/1/player-score-bed.mp4', videoType: 'background' }])
    const { container } = mount(<MediaProvider rundownUuid="rd">
      <Timer />
    </MediaProvider>)
    await waitFor(() => expect(container.querySelector('video')).not.toBeNull())
    const video = container.querySelector('video')!
    expect(video).toHaveAttribute('src', '/media/1/player-score-bed.mp4')
    // muted is what makes autoplay legal in a browser source; loop keeps the
    // bed alive for as long as the operator holds the timer up.
    expect(video).toHaveAttribute('loop')
    expect((video as HTMLVideoElement).muted).toBe(true)
  })

  it('ignores mixer videos — only the background loop becomes a bed', async () => {
    mockManifest([{ id: 2, name: 'stinger', url: '/media/1/s.mp4', videoType: 'mixer' }])
    const { container } = mount(<MediaProvider rundownUuid="rd">
      <Timer />
    </MediaProvider>)
    await new Promise((r) => setTimeout(r, 0))
    expect(container.querySelector('video')).toBeNull()
  })

  it('renders standalone, outside any MediaProvider', () => {
    // The /dev/overlays harness mounts overlays bare; it must not throw.
    const { container } = mount(<Timer />)
    expect(screen.getByText('STARTS IN')).toBeInTheDocument()
    expect(container.querySelector('video')).toBeNull()
  })

  it('renders an uploaded background image as a still bed', async () => {
    mockManifest([], [bgAsset('/media/1/uploaded-bg.png')])
    const { container } = mount(<MediaProvider rundownUuid="rd">
      <Timer />
    </MediaProvider>)
    await waitFor(() => expect(container.querySelector('img')).not.toBeNull())
    expect(container.querySelector('img')).toHaveAttribute('src', '/media/1/uploaded-bg.png')
  })

  it('ignores decor assets — only background ones become a bed', async () => {
    mockManifest([], [{ ...bgAsset('/media/1/decor.png'), assetType: 'decor' }])
    const { container } = mount(<MediaProvider rundownUuid="rd">
      <Timer />
    </MediaProvider>)
    await new Promise((r) => setTimeout(r, 0))
    expect(container.querySelector('img')).toBeNull()
  })

  it('layers a video bed over a still when the project has both', async () => {
    mockManifest(
      [{ id: 1, name: 'bed', url: '/media/1/bed.mp4', videoType: 'background' }],
      [bgAsset('/media/1/still.png')],
    )
    const { container } = mount(<MediaProvider rundownUuid="rd">
      <Timer />
    </MediaProvider>)
    await waitFor(() => expect(container.querySelector('video')).not.toBeNull())
    expect(container.querySelector('img')).toHaveAttribute('src', '/media/1/still.png')
    expect(container.querySelector('video')).toHaveAttribute('src', '/media/1/bed.mp4')
  })

  it('fills the logo slot from the asset named "logo", whatever its type', async () => {
    mockManifest([], [{ ...bgAsset('/media/1/logo.png'), id: 9, name: 'logo', assetType: 'decor' }])
    const { container } = mount(<MediaProvider rundownUuid="rd">
      <Timer />
    </MediaProvider>)
    await waitFor(() => expect(container.querySelector('[data-anim="logo"]')).not.toBeNull())
    expect(container.querySelector('[data-anim="logo"]')).toHaveAttribute('src', '/media/1/logo.png')
  })

  it('matches the logo name case-insensitively', async () => {
    mockManifest([], [{ ...bgAsset('/media/1/l.png'), id: 9, name: '  Logo ', assetType: 'decor' }])
    const { container } = mount(<MediaProvider rundownUuid="rd">
      <Timer />
    </MediaProvider>)
    await waitFor(() => expect(container.querySelector('[data-anim="logo"]')).not.toBeNull())
  })

  it('renders without a logo when no asset carries that name', async () => {
    mockManifest([], [{ ...bgAsset('/media/1/x.png'), id: 9, name: 'sponsor-bug', assetType: 'decor' }])
    const { container } = mount(<MediaProvider rundownUuid="rd">
      <Timer />
    </MediaProvider>)
    await new Promise((r) => setTimeout(r, 0))
    expect(container.querySelector('[data-anim="logo"]')).toBeNull()
    expect(screen.getByText('STARTS IN')).toBeInTheDocument()
  })

  it('keeps the logo out of the animation targets, so the timelines are unchanged', async () => {
    mockManifest([], [{ ...bgAsset('/media/1/logo.png'), id: 9, name: 'logo', assetType: 'decor' }])
    const { container } = mount(<MediaProvider rundownUuid="rd">
      <Timer />
    </MediaProvider>)
    await waitFor(() => expect(container.querySelector('[data-anim="logo"]')).not.toBeNull())
    const r = getOverlayRender('general-opening-timer')!
    const root = container.firstElementChild as HTMLElement
    const tl = r.animationIn(root) as unknown as { getChildren: () => unknown[] }
    // The logo carries a data-anim hook for later, but animationIn still drives
    // only the label and the clock — adding a third tween is a deliberate change.
    expect(tl.getChildren()).toHaveLength(2)
  })

  it('serves its preview from outside the auth-gated /projects/ path', () => {
    // proxy.ts matches `/projects/:path*` and 307s anything under it to /login,
    // which would break the thumbnail (and any broadcast-facing asset).
    expect(settings.preview?.default).toBeDefined()
    expect(settings.preview!.default.startsWith('/projects/')).toBe(false)
  })
})