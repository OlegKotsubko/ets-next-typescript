// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const send = vi.fn(async () => ({}))
const S3Client = vi.fn(function S3Client() { return { send } })
const PutObjectCommand = vi.fn(function PutObjectCommand(input: unknown) { return { input } })
vi.mock('@aws-sdk/client-s3', () => ({ S3Client, PutObjectCommand }))
const mkdir = vi.fn(async () => undefined)
const writeFile = vi.fn(async (..._args: unknown[]) => undefined)
vi.mock('node:fs/promises', () => ({ mkdir, writeFile }))

const FULL = {
  S3_ENDPOINT: 'https://acct.r2.cloudflarestorage.com',
  S3_BUCKET: 'ets-media',
  S3_ACCESS_KEY_ID: 'key-id',
  S3_SECRET_ACCESS_KEY: 'secret',
  MEDIA_PUBLIC_URL: 'https://pub-1.r2.dev',
}
const NAMES = Object.keys(FULL)
const bytes = new TextEncoder().encode('hello').buffer

async function load(env: Record<string, string | undefined>) {
  vi.resetModules()
  for (const n of NAMES) delete process.env[n]
  for (const [k, v] of Object.entries(env)) if (v !== undefined) process.env[k] = v
  return import('@/lib/storage')
}

describe('putObject', () => {
  beforeEach(() => { vi.clearAllMocks() })
  afterEach(() => { for (const n of NAMES) delete process.env[n] })

  it('with the bucket configured, uploads to R2 and returns its public address', async () => {
    const { putObject } = await load(FULL)
    const out = await putObject('3/abc-logo.png', bytes, 'image/png')
    expect(out).toEqual({ url: 'https://pub-1.r2.dev/3/abc-logo.png', sizeBytes: 5 })
    expect(PutObjectCommand).toHaveBeenCalledWith(expect.objectContaining({
      Bucket: 'ets-media',
      Key: '3/abc-logo.png',
      ContentType: 'image/png',
      CacheControl: 'public, max-age=31536000, immutable',
    }))
    expect(send).toHaveBeenCalledTimes(1)
    expect(writeFile).not.toHaveBeenCalled()
  })
  it('has an SVG downloaded when opened on its own, as it can carry scripts', async () => {
    const { putObject } = await load(FULL)
    await putObject('3/logo.svg', bytes, 'image/svg+xml')
    await putObject('3/x', bytes, 'image/x+xml')
    await putObject('3/x', bytes, 'video/x+xml')
    for (const type of ['image/png', 'video/mp4', 'font/woff2']) await putObject('3/ok', bytes, type)
    const sent = PutObjectCommand.mock.calls.map(([input]) => (input as { ContentDisposition?: string }).ContentDisposition)
    expect(sent).toEqual(['attachment', 'attachment', 'attachment', undefined, undefined, undefined])
  })
  it('points the client at the R2 endpoint with region auto', async () => {
    const { putObject } = await load(FULL)
    await putObject('a', bytes, 'image/png')
    expect(S3Client).toHaveBeenCalledWith(expect.objectContaining({
      region: 'auto',
      endpoint: FULL.S3_ENDPOINT,
      credentials: { accessKeyId: 'key-id', secretAccessKey: 'secret' },
    }))
  })
  it('builds the client once, however many uploads', async () => {
    const { putObject } = await load(FULL)
    await putObject('a', bytes, 'image/png')
    await putObject('b', bytes, 'image/png')
    expect(S3Client).toHaveBeenCalledTimes(1)
  })
  it('trims a trailing slash from the public address', async () => {
    const { putObject } = await load({ ...FULL, MEDIA_PUBLIC_URL: 'https://pub-1.r2.dev/' })
    expect((await putObject('3/x.png', bytes, 'image/png')).url).toBe('https://pub-1.r2.dev/3/x.png')
  })
  it('with nothing configured, writes under public/media as before', async () => {
    const { putObject } = await load({})
    const out = await putObject('3/abc-logo.png', bytes, 'image/png')
    expect(out).toEqual({ url: '/media/3/abc-logo.png', sizeBytes: 5 })
    expect(writeFile).toHaveBeenCalledTimes(1)
    expect(String(writeFile.mock.calls[0][0])).toMatch(/public\/media\/3\/abc-logo\.png$/)
    expect(send).not.toHaveBeenCalled()
  })
  it('with the bucket only partly configured, refuses to upload and names what is missing', async () => {
    const { putObject } = await load({ S3_BUCKET: 'ets-media', S3_ENDPOINT: FULL.S3_ENDPOINT })
    await expect(putObject('a', bytes, 'image/png')).rejects.toThrow(
      /S3_ACCESS_KEY_ID.*S3_SECRET_ACCESS_KEY.*MEDIA_PUBLIC_URL|missing.*S3_ACCESS_KEY_ID/s,
    )
    expect(writeFile).not.toHaveBeenCalled()
    expect(send).not.toHaveBeenCalled()
  })
  it('refuses an endpoint that carries the bucket name, which would put every file under that folder', async () => {
    const { putObject } = await load({ ...FULL, S3_ENDPOINT: `${FULL.S3_ENDPOINT}/ets-media` })
    await expect(putObject('a', bytes, 'image/png')).rejects.toThrow(/S3_ENDPOINT.*\/ets-media.*S3_BUCKET/s)
    expect(send).not.toHaveBeenCalled()
  })
  it('accepts an endpoint with just a trailing slash', async () => {
    const { putObject } = await load({ ...FULL, S3_ENDPOINT: `${FULL.S3_ENDPOINT}/` })
    await putObject('a', bytes, 'image/png')
    expect(send).toHaveBeenCalledTimes(1)
  })
  it('refuses an endpoint that is not a URL', async () => {
    const { putObject } = await load({ ...FULL, S3_ENDPOINT: 'not a url' })
    await expect(putObject('a', bytes, 'image/png')).rejects.toThrow(/S3_ENDPOINT/)
  })
  it('treats empty strings as unset', async () => {
    const { putObject } = await load({ ...FULL, MEDIA_PUBLIC_URL: '' })
    await expect(putObject('a', bytes, 'image/png')).rejects.toThrow(/MEDIA_PUBLIC_URL/)
  })
  it('configuration problems are StorageConfigError, so the upload routes can show them', async () => {
    const { putObject } = await load({ S3_BUCKET: 'ets-media' })
    // Imported after load(): it resets the module cache, so this is the same
    // copy of the class the storage module throws.
    const { StorageConfigError } = await import('@/lib/storage/errors')
    await expect(putObject('a', bytes, 'image/png')).rejects.toBeInstanceOf(StorageConfigError)
  })
})
