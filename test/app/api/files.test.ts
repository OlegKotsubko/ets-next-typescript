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

const route = await import('@/app/api/files/route')

function upload(file?: File) {
  const fd = new FormData()
  if (file) fd.append('file', file)
  return new Request('http://localhost/api/files', { method: 'POST', body: fd })
}
const png = (name = 'a.png') => new File([new Uint8Array([1, 2, 3])], name, { type: 'image/png' })

describe('POST /api/files', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'superadmin' } })
  })

  it('401s without a session', async () => {
    getSessionMock.mockResolvedValue(null)
    expect((await route.POST(upload(png()))).status).toBe(401)
    expect(putObjectMock).not.toHaveBeenCalled()
  })

  it('400s without a file or with a non-media file', async () => {
    expect((await route.POST(upload())).status).toBe(400)
    const txt = new File(['x'], 'a.txt', { type: 'text/plain' })
    expect((await route.POST(upload(txt))).status).toBe(400)
  })

  it('stores the file under the shared assets/ folder and returns its address', async () => {
    const res = await route.POST(upload(png('logo.png')))
    expect(res.status).toBe(201)
    const body = await res.json()
    expect(body.url).toMatch(/^\/media\/assets\/[0-9a-f-]{36}-logo\.png$/)
    expect(body).toMatchObject({ mimeType: 'image/png', sizeBytes: 3, name: 'logo.png' })
  })

  it('answers a storage failure as JSON', async () => {
    putObjectMock.mockRejectedValueOnce(new Error('boom'))
    const res = await route.POST(upload(png()))
    expect(res.status).toBe(500)
    expect((await res.json()).error).toMatch(/storage failed/)
  })
})
