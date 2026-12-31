// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Deliberately NOT mocking @/lib/auth: this route is public, and a test that
// never supplies a session is the proof. If someone adds requireSession later,
// these tests fail with a 401.
const dbMock = { select: vi.fn() }
vi.mock('@/db', () => ({ db: dbMock }))

const route = await import('@/app/api/broadcast/[rundownUuid]/media/route')
const P = (o: Record<string, string>) => ({ params: Promise.resolve<any>(o) })
const req = () => new Request('http://localhost/api/broadcast/rd-uuid/media')

const rows = (r: unknown[]) => ({ from: () => ({ where: () => Promise.resolve(r) }) })

// getRundownMediaManifest selects in a fixed order: rundown, then
// assets / videos / rundown_overlays.
function mockManifest(opts: {
  rundown?: unknown
  assets?: unknown[]
  videos?: unknown[]
  overlays?: unknown[]
}) {
  dbMock.select.mockReturnValueOnce(rows(opts.rundown ? [opts.rundown] : []))
  if (!opts.rundown) return
  dbMock.select
    .mockReturnValueOnce(rows(opts.assets ?? []))
    .mockReturnValueOnce(rows(opts.videos ?? []))
    .mockReturnValueOnce(rows(opts.overlays ?? []))
}

describe('GET /api/broadcast/[rundownUuid]/media', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns the project manifest without any session', async () => {
    mockManifest({
      rundown: { id: 4, projectId: 3 },
      assets: [{ id: 1, name: 'ring', url: '/media/3/ring.png', assetType: 'decor', mimeType: 'image/png', sizeBytes: 10 }],
      videos: [{ id: 2, name: 'stinger', url: '/media/3/s.webm', videoType: 'mixer' }],
    })
    const res = await route.GET(req(), P({ rundownUuid: 'rd-uuid' }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.projectId).toBe(3)
    expect(body.assets).toHaveLength(1)
    expect(body.videos[0].videoType).toBe('mixer')
  })

  it('404s for an unknown rundown uuid', async () => {
    mockManifest({})
    const res = await route.GET(req(), P({ rundownUuid: 'nope' }))
    expect(res.status).toBe(404)
  })

  it('sends no-store so a reloaded browser source never gets a stale manifest', async () => {
    mockManifest({ rundown: { id: 4, projectId: 3 } })
    const res = await route.GET(req(), P({ rundownUuid: 'rd-uuid' }))
    expect(res.headers.get('Cache-Control')).toContain('no-store')
  })

  it('flattens, dedupes and drops nulls from the rundown overlay media columns', async () => {
    mockManifest({
      rundown: { id: 4, projectId: 3 },
      overlays: [
        { inMixer: '/media/3/in.webm', outMixer: null, innerMixer: null, backgroundVideo: '/media/3/bed.webm', backgroundImage: null },
        { inMixer: '/media/3/in.webm', outMixer: '/media/3/out.webm', innerMixer: null, backgroundVideo: null, backgroundImage: '' },
      ],
    })
    const res = await route.GET(req(), P({ rundownUuid: 'rd-uuid' }))
    const { overlayMedia } = await res.json()
    expect(overlayMedia.sort()).toEqual(['/media/3/bed.webm', '/media/3/in.webm', '/media/3/out.webm'])
  })

  it('adds the logos of the sponsors its titles have picked', async () => {
    mockManifest({
      rundown: { id: 4, projectId: 3 },
      overlays: [{ model: 'general-opening-timer-sponsors', data: { widget: { sponsors: [1, 2] } } }],
    })
    dbMock.select.mockReturnValueOnce(rows([{ url: '/media/3/acme.png' }, { url: null }]))
    const res = await route.GET(req(), P({ rundownUuid: 'rd-uuid' }))
    expect((await res.json()).overlayMedia).toEqual(['/media/3/acme.png'])
  })

  it('adds the photos of the players its titles draw, one per player', async () => {
    mockManifest({
      rundown: { id: 4, projectId: 3 },
      overlays: [
        { model: 'general-roster', data: { widget: { team: 1 } } },
        { model: 'general-hud', data: { widget: { left_team: 2, right_team: 3 } } }, // draws no players
      ],
    })
    const members = [{ teamId: 1, id: 8, nickname: 'Ann' }, { teamId: 1, id: 9, nickname: 'Bob' }]
    dbMock.select
      .mockReturnValueOnce({ from: () => ({ innerJoin: () => ({ where: () => ({ orderBy: () => Promise.resolve(members) }) }) }) })
      .mockReturnValueOnce(rows([
        { playerId: 8, photoType: 'avatar', url: '/media/3/ann-a.png' },
        { playerId: 8, photoType: 'roster', url: '/media/3/ann-r.png' },
      ]))
    const res = await route.GET(req(), P({ rundownUuid: 'rd-uuid' }))
    expect((await res.json()).overlayMedia).toEqual(['/media/3/ann-r.png'])
  })
})
