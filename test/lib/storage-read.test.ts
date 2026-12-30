// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { join } from 'node:path'

const send = vi.fn(async (_c: unknown) => ({ Body: { transformToByteArray: async () => new Uint8Array([9]) } }))
const S3Client = vi.fn(function S3Client() { return { send } })
const GetObjectCommand = vi.fn(function GetObjectCommand(input: unknown) { return { input } })
vi.mock('@aws-sdk/client-s3', () => ({ S3Client, GetObjectCommand }))
const readFile = vi.fn(async (_p: string) => Buffer.from([1, 2]))
vi.mock('node:fs/promises', () => ({ readFile }))

const FULL: Record<string, string> = {
  S3_ENDPOINT: 'https://acct.r2.cloudflarestorage.com', S3_BUCKET: 'b', S3_ACCESS_KEY_ID: 'k',
  S3_SECRET_ACCESS_KEY: 's', MEDIA_PUBLIC_URL: 'https://pub-1.r2.dev',
}
const load = async (env: Record<string, string> = {}) => {
  vi.resetModules()
  for (const n of Object.keys(FULL)) delete process.env[n]
  Object.assign(process.env, env)
  return (await import('@/lib/storage')).readObject
}

describe('readObject', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => { for (const n of Object.keys(FULL)) delete process.env[n] })

  it('reads our own bucket', async () => {
    const read = await load(FULL)
    expect(await read('https://pub-1.r2.dev/3/fonts/a.woff2')).toEqual(new Uint8Array([9]))
    expect(GetObjectCommand).toHaveBeenCalledWith({ Bucket: 'b', Key: '3/fonts/a.woff2' })
  })
  it('reads a local upload', async () => {
    const read = await load()
    expect(await read('/media/3/fonts/a.woff2')).toEqual(new Uint8Array([1, 2]))
    expect(readFile).toHaveBeenCalledWith(join(process.cwd(), 'public/media/3/fonts/a.woff2'))
  })
  it('reads nothing else: another host, or a path out of the media folder', async () => {
    const read = await load(FULL)
    for (const url of ['https://evil.test/a', '/media/../../.env', '/etc/passwd', 'media/a']) expect(await read(url)).toBeNull()
    expect(send).not.toHaveBeenCalled()
    expect(readFile).not.toHaveBeenCalled()
  })
})
