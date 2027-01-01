// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const getSessionMock = vi.fn()
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: (...a: unknown[]) => getSessionMock(...a) } } }))
const dbMock = { select: vi.fn(), insert: vi.fn(), delete: vi.fn() }
vi.mock('@/db', () => ({ db: dbMock }))
const putObject = vi.fn(async (key: string, bytes: ArrayBuffer, _type: string) => ({ url: `/media/${key}`, sizeBytes: bytes.byteLength }))
const readObject = vi.fn()
vi.mock('@/lib/storage', () => ({ putObject, readObject }))
const cleanup = vi.fn(async (_projectId: number, _urls: unknown) => undefined)
vi.mock('@/lib/storage/cleanup', () => ({ deleteUnreferencedMedia: cleanup }))

const theme = await import('@/app/api/projects/[projectId]/theme/route')
const fonts = await import('@/app/api/projects/[projectId]/theme/fonts/route')
const font = await import('@/app/api/projects/[projectId]/theme/fonts/[id]/route')
const sheet = await import('@/app/api/broadcast/[rundownUuid]/theme/styles.css/route')
const file = await import('@/app/api/broadcast/[rundownUuid]/theme/fonts/[id]/route')

const P = (o: Record<string, string>) => ({ params: Promise.resolve<any>(o) })
const req = (method = 'GET', body?: BodyInit) => new Request('http://localhost/x', { method, body })
const rows = (r: unknown[]) => ({ from: () => ({ where: () => Object.assign(Promise.resolve(r), { orderBy: async () => r }) }) })
const select = (...results: unknown[][]) => results.forEach((r) => dbMock.select.mockReturnValueOnce(rows(r)))
function insert(row: unknown = {}) {
  const onConflictDoUpdate = vi.fn((_o: unknown) => Object.assign(Promise.resolve(), { returning: async () => [row] }))
  const values = vi.fn((_v: unknown) => ({ onConflictDoUpdate }))
  dbMock.insert.mockReturnValue({ values })
  return { values, onConflictDoUpdate }
}
const woff2 = (name = 'Mont.woff2') => {
  const body = new FormData()
  body.append('file', new File([new Uint8Array([0x77, 0x4f, 0x46, 0x32, 1])], name))
  return body
}
const saved = { id: 7, projectId: 3, name: 'Mont.woff2', url: '/media/3/fonts/new.woff2', sizeBytes: 5 }

beforeEach(() => {
  vi.resetAllMocks()
  putObject.mockImplementation(async (key, bytes) => ({ url: `/media/${key}`, sizeBytes: bytes.byteLength }))
  getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'superadmin' } })
})

describe('admin theme routes', () => {
  it('401 without a session, touching nothing', async () => {
    getSessionMock.mockResolvedValue(null)
    const all = [
      await theme.GET(req(), P({ projectId: '3' })),
      await theme.PUT(req('PUT', '{"css":""}'), P({ projectId: '3' })),
      await fonts.POST(req('POST', woff2()), P({ projectId: '3' })),
      await font.DELETE(req('DELETE'), P({ projectId: '3', id: '7' })),
    ]
    expect(all.map((r) => r.status)).toEqual([401, 401, 401, 401])
    expect(putObject).not.toHaveBeenCalled()
  })

  it('GET is empty before anything is saved', async () => {
    select([], [])
    expect(await (await theme.GET(req(), P({ projectId: '3' }))).json()).toEqual({ css: '', fonts: [] })
  })

  it.each(['a { b: c }', ''])('PUT saves %j for the tournament in the URL', async (css) => {
    const { values } = insert()
    const res = await theme.PUT(req('PUT', JSON.stringify({ css, projectId: 9 })), P({ projectId: '3' }))
    expect(await res.json()).toEqual({ css })
    expect(values).toHaveBeenCalledWith({ projectId: 3, css })
  })

  it('PUT refuses CSS that is too long, with the reason', async () => {
    const res = await theme.PUT(req('PUT', JSON.stringify({ css: 'a'.repeat(200_001) })), P({ projectId: '3' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/200,000/)
  })

  it('POST stores a font under the tournament, by its file name', async () => {
    select([])
    const { values } = insert(saved)
    const res = await fonts.POST(req('POST', woff2()), P({ projectId: '3' }))
    expect(res.status).toBe(201)
    expect(putObject).toHaveBeenCalledWith(expect.stringMatching(/^3\/fonts\/[0-9a-f-]{36}\.woff2$/), expect.anything(), 'font/woff2')
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ projectId: 3, name: 'Mont.woff2', sizeBytes: 5 }))
    expect(cleanup).not.toHaveBeenCalled()
  })

  it('POST with a name already used replaces the font and drops the old file', async () => {
    select([{ ...saved, url: '/media/3/fonts/old.woff2' }])
    insert(saved)
    await fonts.POST(req('POST', woff2()), P({ projectId: '3' }))
    expect(cleanup).toHaveBeenCalledWith(3, ['/media/3/fonts/old.woff2'])
  })

  it('POST refuses a file that is not a font, storing nothing', async () => {
    const body = new FormData()
    body.append('file', new File(['hello'], 'fake.woff2'))
    const res = await fonts.POST(req('POST', body), P({ projectId: '3' }))
    expect(res.status).toBe(400)
    expect(putObject).not.toHaveBeenCalled()
  })

  it('DELETE removes the row and its file; 404 when it is not this tournament\'s', async () => {
    const returning = vi.fn().mockResolvedValueOnce([saved]).mockResolvedValueOnce([])
    dbMock.delete.mockReturnValue({ where: () => ({ returning }) })
    expect((await font.DELETE(req('DELETE'), P({ projectId: '3', id: '7' }))).status).toBe(204)
    expect(cleanup).toHaveBeenCalledWith(3, [saved.url])
    expect((await font.DELETE(req('DELETE'), P({ projectId: '4', id: '7' }))).status).toBe(404)
  })
})

// No session is supplied to these: they are public, like the media manifest.
describe('public theme routes', () => {
  const rundown = [{ id: 1, projectId: 3 }]
  beforeEach(() => getSessionMock.mockResolvedValue(null))

  it('serves the CSS with the fonts linked, never cached', async () => {
    select(rundown, [{ css: 'x: url("fonts/Mont.woff2")' }], [saved])
    const res = await sheet.GET(req(), P({ rundownUuid: 'rd' }))
    expect(res.headers.get('Content-Type')).toContain('text/css')
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(await res.text()).toBe('x: url("/api/broadcast/rd/theme/fonts/7?v=new.woff2")')
  })

  it('serves empty CSS when there is no theme, and 404 for an unknown rundown', async () => {
    select(rundown, [], [])
    const res = await sheet.GET(req(), P({ rundownUuid: 'rd' }))
    expect([res.status, await res.text()]).toEqual([200, ''])
    select([])
    expect((await sheet.GET(req(), P({ rundownUuid: 'nope' }))).status).toBe(404)
  })

  it('serves a font of the rundown\'s tournament', async () => {
    select(rundown, [], [saved])
    readObject.mockResolvedValue(new Uint8Array([1, 2]))
    const res = await file.GET(req(), P({ rundownUuid: 'rd', id: '7' }))
    expect(readObject).toHaveBeenCalledWith(saved.url)
    expect(res.headers.get('Content-Type')).toBe('font/woff2')
    expect(res.headers.get('Cache-Control')).toContain('immutable')
    expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([1, 2])
  })

  it('does not serve another tournament\'s font', async () => {
    select(rundown, [], [saved])
    expect((await file.GET(req(), P({ rundownUuid: 'rd', id: '8' }))).status).toBe(404)
    expect(readObject).not.toHaveBeenCalled()
  })

  it('reports a storage failure without caching it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    select(rundown, [], [saved])
    readObject.mockRejectedValue(new Error('down'))
    const res = await file.GET(req(), P({ rundownUuid: 'rd', id: '7' }))
    expect(res.status).toBe(502)
    expect(res.headers.get('Cache-Control')).toBeNull()
  })
})
