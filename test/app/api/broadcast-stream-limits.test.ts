// @vitest-environment node
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest'
import { drizzle } from 'drizzle-orm/pg-proxy'

const UUID = '3f0e2c1a-5b1d-4c55-9a41-0d6c9d7e8f10'
const lookup = vi.fn(async (): Promise<{ rows: unknown[] }> => ({ rows: [[1]] }))
vi.mock('@/db', () => ({ db: drizzle(() => lookup()) }))

const { GET } = await import('@/app/api/broadcast/[rundownUuid]/stream/route')
const { isLive, publish, resetBus } = await import('@/lib/broadcast/bus')
const { MAX_STREAMS, MAX_STREAMS_PER_IP, resetLimits, takeStream } = await import('@/lib/access/limits')

const open = (uuid = UUID, { ip = '10.0.0.1', signal }: { ip?: string; signal?: AbortSignal } = {}) => GET(
  new Request('http://localhost/x?channel=air', { headers: { 'x-forwarded-for': ip }, signal }),
  { params: Promise.resolve({ rundownUuid: uuid }) },
)
const text = async (reader: ReadableStreamDefaultReader<Uint8Array>) => new TextDecoder().decode((await reader.read()).value)

describe('who may hold a broadcast stream open', () => {
  beforeEach(() => {
    resetBus()
    resetLimits()
    lookup.mockReset().mockResolvedValue({ rows: [[1]] })
  })
  afterEach(() => { vi.useRealTimers() })

  it('refuses an id that is no rundown, and remembers nothing about it', async () => {
    lookup.mockResolvedValue({ rows: [] })
    expect((await open()).status).toBe(404)
    expect((await open('made-up')).status).toBe(404)
    expect(lookup).toHaveBeenCalledTimes(1) // not for something that is not even a uuid
    expect(isLive(UUID)).toBe(false)
  })

  it('still opens when the database is down: a refused stream never reconnects', async () => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    lookup.mockRejectedValue(new Error('down'))
    expect((await open()).status).toBe(200)
  })

  it('still opens when the database does not answer', async () => {
    vi.useFakeTimers()
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    lookup.mockReturnValue(new Promise(() => {}))
    const res = open()
    await vi.advanceTimersByTimeAsync(3000)
    expect((await res).status).toBe(200)
  })

  it('does not ask the database about a rundown that is already live', async () => {
    publish(UUID, 'preview', { type: 'preview', data: [{ id: 1, layer: 1 } as never] })
    await open()
    expect(lookup).not.toHaveBeenCalled()
  })

  it('forgets a rundown once its last viewer leaves', async () => {
    const leave = new AbortController()
    await open(UUID, { signal: leave.signal })
    expect(isLive(UUID)).toBe(true)
    leave.abort()
    expect(isLive(UUID)).toBe(false)
  })

  it('leaves nothing behind when the viewer left during the lookup', async () => {
    await open(UUID, { signal: AbortSignal.abort() })
    expect(isLive(UUID)).toBe(false)
  })

  it('sends a heartbeat every 15 seconds', async () => {
    vi.useFakeTimers()
    const reader = (await open()).body!.getReader()
    await text(reader) // the snapshot
    await vi.advanceTimersByTimeAsync(15_000)
    expect(await text(reader)).toBe(': beat\n\n')
    await reader.cancel()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('tells one address over its limit to retry, without touching the others', async () => {
    const leave = new AbortController()
    for (let i = 0; i < MAX_STREAMS_PER_IP; i++) await open(UUID, { signal: leave.signal })
    const refused = await open()
    // An error status would make the browser give up for good.
    expect(refused.status).toBe(200)
    expect(await refused.text()).toBe('retry: 10000\n\n')
    const other = (await open(UUID, { ip: '10.0.0.2' })).body!.getReader()
    expect(await text(other)).toContain('event: air')
    leave.abort()
    expect(await text((await open()).body!.getReader())).toContain('event: air')
  })

  it('keeps room for signed-in users when the public streams are used up', () => {
    for (let i = 0; i < MAX_STREAMS; i++) takeStream(`10.1.${i >> 8}.${i & 255}`)
    expect(takeStream('10.9.9.9')).toBeNull()
    expect(takeStream('anna', true)).not.toBeNull()
  })

  it('drops a viewer that stopped reading instead of queueing forever', async () => {
    const res = await open()
    for (let i = 0; i < 2000; i++) publish(UUID, 'air', { type: 'hide_all' })
    expect(isLive(UUID)).toBe(false)
    await expect(res.text()).rejects.toThrow()
  })
})
