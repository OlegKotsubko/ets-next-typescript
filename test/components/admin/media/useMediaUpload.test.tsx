import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useMediaUpload } from '@/components/admin/media/useMediaUpload'

const png = () => new File([new Uint8Array([1, 2, 3])], 'logo.png', { type: 'image/png' })
const META = { url: 'https://cdn.example/1/a-logo.png', name: 'logo.png', mimeType: 'image/png', sizeBytes: 3 }

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn(async () => ({ ok: status < 400, status, json: async () => body } as unknown as Response))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('useMediaUpload', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('posts the file to the project upload route and returns the stored meta', async () => {
    const fetchMock = mockFetch(201, META)
    const { result } = renderHook(() => useMediaUpload('7'))
    let meta: unknown
    await act(async () => { meta = await result.current.upload(png()) })
    expect(meta).toEqual(META)
    expect(fetchMock).toHaveBeenCalledWith('/api/projects/7/uploads', expect.objectContaining({ method: 'POST' }))
    expect(result.current.error).toBeNull()
  })

  it("returns null and keeps the server's reason when the upload is rejected", async () => {
    mockFetch(400, { error: 'only image and video files are accepted' })
    const { result } = renderHook(() => useMediaUpload('7'))
    let meta: unknown = 'unset'
    await act(async () => { meta = await result.current.upload(png()) })
    expect(meta).toBeNull()
    expect(result.current.error).toBe('only image and video files are accepted')
  })

  it('falls back to the status when the error body has no message', async () => {
    mockFetch(500, {})
    const { result } = renderHook(() => useMediaUpload('7'))
    await act(async () => { await result.current.upload(png()) })
    expect(result.current.error).toBe('upload failed (500)')
  })

  it('reports a network failure without throwing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    const { result } = renderHook(() => useMediaUpload('7'))
    await act(async () => { await result.current.upload(png()) })
    expect(result.current.error).toBe('upload failed — check the connection and try again')
  })

  it('is uploading while the request is pending, and a new upload clears the old error', async () => {
    mockFetch(400, { error: 'nope' })
    const { result } = renderHook(() => useMediaUpload('7'))
    await act(async () => { await result.current.upload(png()) })
    expect(result.current.error).toBe('nope')

    let release: (r: Response) => void = () => {}
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((r) => { release = r })))
    let pending: Promise<unknown> = Promise.resolve()
    act(() => { pending = result.current.upload(png()) })
    await waitFor(() => expect(result.current.uploading).toBe(true))
    expect(result.current.error).toBeNull()
    await act(async () => {
      release({ ok: true, status: 201, json: async () => META } as unknown as Response)
      await pending
    })
    expect(result.current.uploading).toBe(false)
  })

  it('clearError drops the message', async () => {
    mockFetch(400, { error: 'nope' })
    const { result } = renderHook(() => useMediaUpload('7'))
    await act(async () => { await result.current.upload(png()) })
    act(() => result.current.clearError())
    expect(result.current.error).toBeNull()
  })
})
