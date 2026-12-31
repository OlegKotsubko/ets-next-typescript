import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  publish, subscribe, getSnapshot, resetBus, followUser,
} from '@/lib/broadcast/bus'
import type { OverlayPayload } from '@/lib/broadcast/types'

const ov: OverlayPayload = {
  id: 1, model: 'general-text', category: 'general', template: 'Text', layer: 1,
  displayFilter: null, isFullscreen: false, data: { widget: { text: 'hi' } },
}

describe('broadcast bus', () => {
  beforeEach(() => resetBus())

  it('delivers events to subscribers of the same key', () => {
    const seen: string[] = []
    subscribe('u1', 'air', (e) => seen.push(e.type))
    publish('u1', 'air', { type: 'air', data: [ov] })
    expect(seen).toEqual(['air'])
  })
  it('does not cross channels or uuids', () => {
    const seen: string[] = []
    subscribe('u1', 'preview', (e) => seen.push(e.type))
    publish('u1', 'air', { type: 'air', data: [ov] })
    publish('u2', 'preview', { type: 'air', data: [ov] })
    expect(seen).toEqual([])
  })
  it('keeps a snapshot reduced from events (for replay)', () => {
    publish('u1', 'air', { type: 'air', data: [ov] })
    expect(getSnapshot('u1', 'air').map((o) => o.id)).toEqual([1])
    publish('u1', 'air', { type: 'hide_all' })
    expect(getSnapshot('u1', 'air')).toEqual([])
  })
  it('unsubscribe stops delivery', () => {
    const seen: string[] = []
    const off = subscribe('u1', 'air', (e) => seen.push(e.type))
    off()
    publish('u1', 'air', { type: 'hide_all' })
    expect(seen).toEqual([])
  })
})

describe('following a user', () => {
  beforeEach(() => resetBus())
  const anna = { userId: 'anna', projectId: 3 }

  it('delivers what that user changes on air, across their rundowns', () => {
    const seen: unknown[] = []
    followUser(anna, (c) => seen.push(c))
    publish('u1', 'air', { type: 'air', data: [ov] }, anna)
    publish('u2', 'air', { type: 'air', data: [{ ...ov, id: 2 }] }, anna)
    publish('u1', 'air', { type: 'hide_all' }, anna)
    expect(seen).toEqual([
      [{ overlayId: 1, action: 'on' }], [{ overlayId: 2, action: 'on' }], [{ overlayId: 1, action: 'off' }],
    ])
  })
  it('stays silent for other users, other tournaments, preview and empty changes', () => {
    const follower = vi.fn()
    followUser(anna, follower)
    publish('u1', 'air', { type: 'air', data: [ov] }, { userId: 'ben', projectId: 3 })
    publish('u2', 'air', { type: 'air', data: [ov] }, { userId: 'anna', projectId: 4 })
    publish('u3', 'preview', { type: 'preview', data: [ov] }, anna)
    publish('u4', 'air', { type: 'hide_all' }, anna)
    publish('u5', 'air', { type: 'air', data: [ov] })
    expect(follower).not.toHaveBeenCalled()
  })
  it('a failing follower stops neither the broadcast nor the other followers', () => {
    const viewer = vi.fn()
    const other = vi.fn()
    subscribe('u1', 'air', viewer)
    followUser(anna, () => { throw new Error('closed') })
    followUser(anna, other)
    expect(() => publish('u1', 'air', { type: 'air', data: [ov] }, anna)).not.toThrow()
    expect(viewer).toHaveBeenCalledTimes(1)
    expect(other).toHaveBeenCalledTimes(1)
  })
  it('stops after unfollowing', () => {
    const follower = vi.fn()
    followUser(anna, follower)()
    publish('u1', 'air', { type: 'air', data: [ov] }, anna)
    expect(follower).not.toHaveBeenCalled()
  })
})
