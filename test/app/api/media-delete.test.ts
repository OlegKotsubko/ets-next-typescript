// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const getSessionMock = vi.fn()
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: (...a: unknown[]) => getSessionMock(...a) } } }))
const dbMock = { select: vi.fn(), delete: vi.fn() }
vi.mock('@/db', () => ({ db: dbMock }))

// The real mediaUrlsOf (which columns hold media) with the bucket work stubbed.
const cleanup = vi.fn(async (_projectId: number, _urls: unknown[]) => undefined)
vi.mock('@/lib/storage/cleanup', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/storage/cleanup')>()),
  deleteUnreferencedMedia: (projectId: number, urls: unknown[]) => cleanup(projectId, urls),
}))

const assets = await import('@/app/api/projects/[projectId]/assets/[id]/route')
const teams = await import('@/app/api/projects/[projectId]/teams/[id]/route')
const players = await import('@/app/api/projects/[projectId]/players/[id]/route')
const overlay = await import('@/app/api/projects/[projectId]/rundowns/[id]/overlays/[overlayId]/route')

const P = (o: Record<string, string>) => ({ params: Promise.resolve<any>(o) })
const del = () => new Request('http://x', { method: 'DELETE' })
const deleted = (rows: unknown[]) => dbMock.delete.mockReturnValue({ where: () => ({ returning: () => Promise.resolve(rows) }) })
const childUrls = (rows: unknown[]) => dbMock.select.mockReturnValue({ from: () => ({ where: () => Promise.resolve(rows) }) })

describe('deleting a row also removes its files that nothing else uses', () => {
  beforeEach(() => { vi.clearAllMocks(); getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'superadmin' } }) })

  it('an asset: its url', async () => {
    deleted([{ id: 7, url: 'https://pub-1.r2.dev/1/a.png' }])
    const res = await assets.DELETE(del(), P({ projectId: '1', id: '7' }))
    expect(res.status).toBe(204)
    expect(cleanup).toHaveBeenCalledWith(1, ['https://pub-1.r2.dev/1/a.png'])
  })
  it('nothing is cleaned up when there was no such row', async () => {
    deleted([])
    const res = await assets.DELETE(del(), P({ projectId: '1', id: '7' }))
    expect(res.status).toBe(404)
    expect(cleanup).not.toHaveBeenCalled()
  })
  it('a placed overlay: its own background and mixers', async () => {
    childUrls([{ id: 1 }]) // the rundown it is in
    deleted([{
      id: 3, inMixer: 'https://pub-1.r2.dev/1/in.webm', outMixer: null, innerMixer: null,
      backgroundVideo: 'https://pub-1.r2.dev/1/bg.mp4', backgroundImage: null, previewImg: '/overlays/previews/t.jpg',
    }])
    const res = await overlay.DELETE(del(), P({ projectId: '1', id: '2', overlayId: '3' }))
    expect(res.status).toBe(204)
    expect((cleanup.mock.calls[0][1] as string[]).sort()).toEqual(
      ['https://pub-1.r2.dev/1/bg.mp4', 'https://pub-1.r2.dev/1/in.webm'],
    )
  })
  it('a team: its logos (read before the delete cascades them away)', async () => {
    childUrls([{ url: 'https://pub-1.r2.dev/1/l1.png' }, { url: 'https://pub-1.r2.dev/1/l2.png' }])
    deleted([{ id: 4 }])
    const res = await teams.DELETE(del(), P({ projectId: '1', id: '4' }))
    expect(res.status).toBe(204)
    expect(cleanup).toHaveBeenCalledWith(1, ['https://pub-1.r2.dev/1/l1.png', 'https://pub-1.r2.dev/1/l2.png'])
  })
  it('a team that does not exist: no cleanup', async () => {
    childUrls([])
    deleted([])
    expect((await teams.DELETE(del(), P({ projectId: '1', id: '4' }))).status).toBe(404)
    expect(cleanup).not.toHaveBeenCalled()
  })
  it('a player: its photos', async () => {
    childUrls([{ url: 'https://pub-1.r2.dev/1/p.jpg' }])
    deleted([{ id: 9 }])
    expect((await players.DELETE(del(), P({ projectId: '1', id: '9' }))).status).toBe(204)
    expect(cleanup).toHaveBeenCalledWith(1, ['https://pub-1.r2.dev/1/p.jpg'])
  })
})
