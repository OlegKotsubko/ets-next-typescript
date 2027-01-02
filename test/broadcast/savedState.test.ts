// @vitest-environment node
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest'
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { OverlayPayload } from '@/lib/broadcast/types'

const ov = (id: number) => ({ id, model: 'general-text', layer: 1, data: { widget: { text: 'hi' } } }) as unknown as OverlayPayload
let dir: string
let file: string
/** The bus as a freshly started server has it. */
async function start() {
  vi.resetModules()
  return import('@/lib/broadcast/bus')
}

describe('what is on air across a restart', () => {
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'ets-live-'))
    file = join(dir, 'live.json')
    vi.stubEnv('LIVE_STATE_FILE', file)
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    rmSync(dir, { recursive: true })
  })

  it('comes back, with later edits and button presses', async () => {
    const before = await start()
    before.publish('u1', 'air', { type: 'air', data: [ov(1), ov(2)] })
    before.publish('u1', 'preview', { type: 'preview', data: [ov(3)] })
    before.publish('u1', 'air', { type: 'hide', data: { id: 2 } })
    before.publish('u1', 'air', { type: 'live_update', data: { id: 1, widget: { text: 'new' } } })
    before.publish('u1', 'air', { type: 'event', data: { id: 1, action: 'start', at: 5 } })

    const after = await start()
    expect(after.isLive('u1')).toBe(true)
    expect(after.getSnapshot('u1', 'preview')).toEqual([ov(3)])
    expect(after.getSnapshot('u1', 'air')).toEqual([
      { ...ov(1), data: { widget: { text: 'new' }, command: { action: 'start', at: 5 } } },
    ])
    expect(readdirSync(dir)).toEqual(['live.json'])
  })

  it('does not bring back what was hidden', async () => {
    const before = await start()
    before.publish('u1', 'air', { type: 'air', data: [ov(1)] })
    before.publish('u1', 'air', { type: 'hide_all' })
    expect((await start()).isLive('u1')).toBe(false)
  })

  it('starts empty from a damaged file', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const bad of ['{oops', '{"a":1}', '[["u1:air","x"]]']) {
      writeFileSync(file, bad)
      expect((await start()).getSnapshot('u1', 'air')).toEqual([])
    }
    expect(error).toHaveBeenCalledTimes(3)
    error.mockRestore()
  })

  it('a full disk never fails a take', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv('LIVE_STATE_FILE', join(dir, 'missing', 'live.json'))
    const bus = await start()
    const viewer = vi.fn()
    bus.subscribe('u1', 'air', viewer)
    expect(() => bus.publish('u1', 'air', { type: 'air', data: [ov(1)] })).not.toThrow()
    expect(viewer).toHaveBeenCalledTimes(1)
    expect(error).toHaveBeenCalled()
    error.mockRestore()
  })

  it('writes nothing when no file is set', async () => {
    vi.stubEnv('LIVE_STATE_FILE', '')
    ;(await start()).publish('u1', 'air', { type: 'air', data: [ov(1)] })
    expect(existsSync(file)).toBe(false)
  })
})
