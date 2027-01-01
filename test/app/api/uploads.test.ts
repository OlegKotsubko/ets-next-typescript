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

import { StorageConfigError } from '@/lib/storage/errors'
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
    getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'superadmin' } })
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

  describe('a storage failure comes back as JSON, not a bare 500', () => {
    const fail = async (err: unknown) => {
      putObjectMock.mockRejectedValueOnce(err)
      const res = await route.POST(upload(png()), P({ projectId: '4' }))
      expect(dbMock.insert).not.toHaveBeenCalled()
      return { status: res.status, error: String((await res.json()).error) }
    }

    it('our own configuration errors pass through — they name only variables', async () => {
      const r = await fail(new StorageConfigError('S3_ENDPOINT must not include a path (found "/ets-media")'))
      expect(r.status).toBe(500)
      expect(r.error).toMatch(/storage failed: S3_ENDPOINT must not include a path/)
    })
    it('a known bucket error gets a fixed explanation, not the SDK message', async () => {
      const r = await fail(Object.assign(new Error('Access Denied. RequestId: 4F2A9C77'), { name: 'AccessDenied' }))
      expect(r.error).toMatch(/access denied.*token/i)
      expect(r.error).not.toContain('4F2A9C77')
    })
    it('anything else is generic, never leaks its message, and carries a reference for the log', async () => {
      const r = await fail(new Error('connect ECONNREFUSED 10.0.0.5:5432'))
      expect(r.error).toMatch(/^storage failed: .*\(ref [0-9a-f]{8}\)$/)
      expect(r.error).not.toContain('10.0.0.5')
    })
    it('logs the full error with the same reference', async () => {
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
      const boom = new Error('connect ECONNREFUSED 10.0.0.5:5432')
      const r = await fail(boom)
      const ref = /ref ([0-9a-f]{8})/.exec(r.error)![1]
      expect(spy).toHaveBeenCalledWith(expect.stringContaining(ref), boom)
      spy.mockRestore()
    })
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
