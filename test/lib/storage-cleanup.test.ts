// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const send = vi.fn(async (_cmd: unknown) => ({}))
const S3Client = vi.fn(function S3Client() { return { send } })
const PutObjectCommand = vi.fn(function PutObjectCommand(input: unknown) { return { kind: 'put', input } })
const DeleteObjectCommand = vi.fn(function DeleteObjectCommand(input: unknown) { return { kind: 'delete', input } })
vi.mock('@aws-sdk/client-s3', () => ({ S3Client, PutObjectCommand, DeleteObjectCommand }))

// db.execute answers the "is this address still used by any row?" query.
const execute = vi.fn(async (_q: unknown) => ({ rows: [] as unknown[] }))
vi.mock('@/db', () => ({ db: { execute } }))

const FULL = {
  S3_ENDPOINT: 'https://acct.r2.cloudflarestorage.com',
  S3_BUCKET: 'ets-media',
  S3_ACCESS_KEY_ID: 'key-id',
  S3_SECRET_ACCESS_KEY: 'secret',
  MEDIA_PUBLIC_URL: 'https://pub-1.r2.dev',
}
const NAMES = Object.keys(FULL)
const mine = (key: string) => `https://pub-1.r2.dev/${key}`

async function load(env: Record<string, string> = FULL) {
  vi.resetModules()
  for (const n of NAMES) delete process.env[n]
  Object.assign(process.env, env)
  return import('@/lib/storage/cleanup')
}
const deletedKeys = () => DeleteObjectCommand.mock.calls.map(([input]) => (input as { Key: string }).Key)

describe('deleteUnreferencedMedia', () => {
  beforeEach(() => { vi.clearAllMocks(); execute.mockResolvedValue({ rows: [] }) })
  afterEach(() => { for (const n of NAMES) delete process.env[n] })

  it('deletes the bucket object when no row uses its address any more', async () => {
    const { deleteUnreferencedMedia } = await load()
    await deleteUnreferencedMedia(1, [mine('1/a.png')])
    expect(deletedKeys()).toEqual(['1/a.png'])
    expect(DeleteObjectCommand).toHaveBeenCalledWith({ Bucket: 'ets-media', Key: '1/a.png' })
  })
  it('keeps the object while another row still uses it (a library video picked as a mixer)', async () => {
    execute.mockResolvedValue({ rows: [{ hit: 1 }] })
    const { deleteUnreferencedMedia } = await load()
    await deleteUnreferencedMedia(1, [mine('1/a.mp4')])
    expect(DeleteObjectCommand).not.toHaveBeenCalled()
  })
  it('checks every row-bearing column in one query', async () => {
    const { deleteUnreferencedMedia } = await load()
    await deleteUnreferencedMedia(1, [mine('1/a.png')])
    expect(execute).toHaveBeenCalledTimes(1)
  })
  it('only ever deletes our own bucket: local paths and other hosts are left alone, with no lookup', async () => {
    const { deleteUnreferencedMedia } = await load()
    await deleteUnreferencedMedia(1, ['/media/1/a.png', 'https://cdn.example.com/a.png', 'https://pub-1.r2.dev.evil.com/a.png'])
    expect(execute).not.toHaveBeenCalled()
    expect(DeleteObjectCommand).not.toHaveBeenCalled()
  })
  it('never deletes outside the tournament\'s own folder, however the address is written', async () => {
    const { deleteUnreferencedMedia } = await load()
    await deleteUnreferencedMedia(1, [
      '2/a.png', 'assets/shared.png', '11/a.png', '1', '1/../2/a.png', '1/%2e%2e/2/a.png', '1/..\\2/a.png', '/1/a.png',
    ].map(mine))
    expect(execute).not.toHaveBeenCalled()
    expect(DeleteObjectCommand).not.toHaveBeenCalled()
  })
  it('ignores empty values and handles each address once', async () => {
    const { deleteUnreferencedMedia } = await load()
    await deleteUnreferencedMedia(1, [null, undefined, '', mine('1/a.png'), mine('1/a.png')])
    expect(deletedKeys()).toEqual(['1/a.png'])
  })
  it('does nothing when no bucket is configured', async () => {
    const { deleteUnreferencedMedia } = await load({})
    await deleteUnreferencedMedia(1, [mine('1/a.png')])
    expect(execute).not.toHaveBeenCalled()
    expect(DeleteObjectCommand).not.toHaveBeenCalled()
  })
  it('never throws: a failed delete is logged, and the others still run', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    send.mockRejectedValueOnce(new Error('boom'))
    const { deleteUnreferencedMedia } = await load()
    await expect(deleteUnreferencedMedia(1, [mine('1/a.png'), mine('1/b.png')])).resolves.toBeUndefined()
    expect(deletedKeys()).toEqual(['1/a.png', '1/b.png'])
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })
  it('never throws when the lookup itself fails, and then deletes nothing', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    execute.mockRejectedValueOnce(new Error('db down'))
    const { deleteUnreferencedMedia } = await load()
    await expect(deleteUnreferencedMedia(1, [mine('1/a.png')])).resolves.toBeUndefined()
    expect(DeleteObjectCommand).not.toHaveBeenCalled()
    spy.mockRestore()
  })
})

describe('mediaUrlsOf', () => {
  it('reads the media columns of the deleted row, by table', async () => {
    const { mediaUrlsOf } = await load()
    const schema = await import('@/db/schema')
    expect(mediaUrlsOf(schema.assets, { id: 1, name: 'x', url: mine('1/a.png') })).toEqual([mine('1/a.png')])
    expect(mediaUrlsOf(schema.rundownOverlays, {
      id: 2, inMixer: mine('1/in.webm'), outMixer: null, innerMixer: null,
      backgroundVideo: mine('1/bg.mp4'), backgroundImage: null, previewImg: '/overlays/previews/t.jpg',
    }).sort()).toEqual([mine('1/bg.mp4'), mine('1/in.webm')].sort())
  })
  it('a table that holds no media gives nothing', async () => {
    const { mediaUrlsOf } = await load()
    const schema = await import('@/db/schema')
    expect(mediaUrlsOf(schema.themes, { id: 1, css: 'x' })).toEqual([])
  })
})
