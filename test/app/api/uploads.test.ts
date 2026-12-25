// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const getSessionMock = vi.fn()
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: (...a: unknown[]) => getSessionMock(...a) } } }))

const dbMock = { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn() }
vi.mock('@/db', () => ({ db: dbMock }))

// Mirror the real putObject's return contract without touching the filesystem —
// otherwise every run litters public/media with fixtures.
const putObjectMock = vi.fn(async (key: string, bytes: ArrayBuffer, _mimeType: string) => ({
  url: `/media/${key}`,
  sizeBytes: bytes.byteLength,
}))
vi.mock('@/lib/storage', () => ({ putObject: (...a: [string, ArrayBuffer, string]) => putObjectMock(...a) }))

const route = await import('@/app/api/projects/[projectId]/uploads/route')
const P = (o: Record<string, string>) => ({ params: Promise.resolve<any>(o) })

function upload(file?: File) {
  const fd = new FormData()
  if (file) fd.append('file', file)
  return new Request('http://localhost/x', { method: 'POST', body: fd })
}
const png = (name = 'a.png') => new File([new Uint8Array([1, 2, 3])], name, { type: 'image/png' })

describe('POST /api/projects/[projectId]/uploads', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getSessionMock.mockResolvedValue({ user: { id: 'u1' } })
  })

  it('401s without a session', async () => {
    getSessionMock.mockResolvedValue(null)
    const res = await route.POST(upload(png()), P({ projectId: '4' }))
    expect(res.status).toBe(401)
  })

  it('stores the file and returns where it landed', async () => {
    const res = await route.POST(upload(png('logo.png')), P({ projectId: '4' }))
    expect(res.status).toBe(201)
    const body = await res.json()
    expect(body.url).toMatch(/^\/media\/4\/[0-9a-f-]{36}-logo\.png$/)
    expect(body).toMatchObject({ mimeType: 'image/png', sizeBytes: 3, name: 'logo.png' })
  })

  it('a storage failure comes back as JSON with the reason, not a bare 500', async () => {
    putObjectMock.mockRejectedValueOnce(new Error('S3_ENDPOINT must not include a path (found "/ets-media")'))
    const res = await route.POST(upload(png()), P({ projectId: '4' }))
    expect(res.status).toBe(500)
    expect((await res.json()).error).toMatch(/storage.*S3_ENDPOINT must not include a path/i)
    expect(dbMock.insert).not.toHaveBeenCalled()
  })

  it('inserts no row — the entity form does that on submit', async () => {
    await route.POST(upload(png()), P({ projectId: '4' }))
    expect(dbMock.insert).not.toHaveBeenCalled()
  })

  it('400s when no file is attached', async () => {
    const res = await route.POST(upload(), P({ projectId: '4' }))
    expect(res.status).toBe(400)
  })

  it('rejects a non-image/video with the reason', async () => {
    const pdf = new File([new Uint8Array([1])], 'x.pdf', { type: 'application/pdf' })
    const res = await route.POST(upload(pdf), P({ projectId: '4' }))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/image and video/)
  })

  it('keeps the project id from the URL, not the form', async () => {
    const fd = new FormData()
    fd.append('file', png())
    fd.append('projectId', '999')
    const res = await route.POST(new Request('http://localhost/x', { method: 'POST', body: fd }), P({ projectId: '4' }))
    expect((await res.json()).url).toContain('/media/4/')
  })
})
