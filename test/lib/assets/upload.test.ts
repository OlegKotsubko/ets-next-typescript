// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const putObjectMock = vi.fn()
vi.mock('@/lib/storage', () => ({ putObject: (...a: unknown[]) => putObjectMock(...a) }))

const { sanitizeFileName, validateUpload, uploadAsset, MAX_UPLOAD_BYTES } = await import('@/lib/assets/upload')

// jsdom/node File with a controllable size — constructing a 100MB buffer is not
// worth the memory just to test a bound.
function fakeFile(name: string, type: string, size: number): File {
  return { name, type, size, arrayBuffer: async () => new ArrayBuffer(0) } as unknown as File
}

describe('sanitizeFileName', () => {
  it('strips directory components so a name cannot climb out of the media root', () => {
    expect(sanitizeFileName('../../../etc/passwd.png')).toBe('passwd.png')
    expect(sanitizeFileName('..\\..\\windows\\evil.jpg')).toBe('evil.jpg')
  })

  it('drops leading dots so an upload cannot become a hidden file', () => {
    expect(sanitizeFileName('.htaccess')).toBe('htaccess')
    expect(sanitizeFileName('..')).toBe('file')
  })

  it('replaces characters that have meaning in a path or URL', () => {
    expect(sanitizeFileName('my logo (final)?v=2.png')).toBe('my-logo-final-v-2.png')
  })

  it('keeps ordinary names intact', () => {
    expect(sanitizeFileName('Player_Score-01.mp4')).toBe('Player_Score-01.mp4')
  })

  it('never returns an empty segment', () => {
    expect(sanitizeFileName('///')).toBe('file')
    expect(sanitizeFileName('')).toBe('file')
  })
})

describe('validateUpload', () => {
  it('accepts images and videos', () => {
    expect(validateUpload(fakeFile('a.png', 'image/png', 10))).toBeNull()
    expect(validateUpload(fakeFile('a.mp4', 'video/mp4', 10))).toBeNull()
  })

  it('rejects anything else', () => {
    expect(validateUpload(fakeFile('a.pdf', 'application/pdf', 10))).toMatch(/image and video/)
    expect(validateUpload(fakeFile('a.sh', 'text/x-shellscript', 10))).toMatch(/image and video/)
  })

  it('rejects an empty file', () => {
    expect(validateUpload(fakeFile('a.png', 'image/png', 0))).toMatch(/empty/)
  })

  it('rejects a file over the cap', () => {
    expect(validateUpload(fakeFile('a.mp4', 'video/mp4', MAX_UPLOAD_BYTES + 1))).toMatch(/larger than/)
    expect(validateUpload(fakeFile('a.mp4', 'video/mp4', MAX_UPLOAD_BYTES))).toBeNull()
  })
})

describe('uploadAsset', () => {
  beforeEach(() => vi.clearAllMocks())

  it('builds a key under the project from a sanitized name', async () => {
    putObjectMock.mockResolvedValue({ url: '/media/x', sizeBytes: 0 })
    await uploadAsset('4', fakeFile('../evil.png', 'image/png', 1))
    const [key] = putObjectMock.mock.calls[0]
    expect(key).toMatch(/^4\/[0-9a-f-]{36}-evil\.png$/)
    expect(key).not.toContain('..')
  })
})
