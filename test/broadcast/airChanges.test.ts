import { describe, it, expect } from 'vitest'
import { airChanges } from '@/lib/broadcast/airChanges'
import { applyEvent } from '@/lib/broadcast/liveReducer'
import type { BroadcastEvent, OverlayPayload } from '@/lib/broadcast/types'

const ov = (id: number): OverlayPayload => ({
  id, model: 'general-text', category: 'general', template: 'Text', layer: 1,
  displayFilter: null, isFullscreen: false, data: { widget: {} },
})
const changes = (before: OverlayPayload[], e: BroadcastEvent) => airChanges(before, applyEvent(before, e), e)

describe('airChanges', () => {
  it('reports a title that appears as on', () => {
    expect(changes([], { type: 'air', data: [ov(1)] })).toEqual([{ overlayId: 1, action: 'on' }])
  })
  it('says nothing about a title that stays on air', () => {
    expect(changes([ov(1)], { type: 'air', data: [ov(1), ov(2)] })).toEqual([{ overlayId: 2, action: 'on' }])
  })
  it('reports replaced titles as off, before the new ones come on', () => {
    expect(changes([ov(1), ov(2)], { type: 'air', data: [ov(3)] })).toEqual([
      { overlayId: 1, action: 'off' }, { overlayId: 2, action: 'off' }, { overlayId: 3, action: 'on' },
    ])
  })
  it('reports a hidden title, and nothing when it was not on air', () => {
    expect(changes([ov(1)], { type: 'hide', data: { id: 1 } })).toEqual([{ overlayId: 1, action: 'off' }])
    expect(changes([ov(1)], { type: 'hide', data: { id: 9 } })).toEqual([])
  })
  it('reports every title on hide all', () => {
    expect(changes([ov(1), ov(2)], { type: 'hide_all' })).toEqual([
      { overlayId: 1, action: 'off' }, { overlayId: 2, action: 'off' },
    ])
  })
  it('reports updates and buttons only for a title on air', () => {
    const update = (id: number): BroadcastEvent => ({ type: 'live_update', data: { id, widget: {} } })
    const start = (id: number): BroadcastEvent => ({ type: 'event', data: { id, action: 'start', at: 1 } })
    expect(changes([ov(1)], update(1))).toEqual([{ overlayId: 1, action: 'update' }])
    expect(changes([ov(1)], start(1))).toEqual([{ overlayId: 1, action: 'start' }])
    expect(changes([ov(1)], update(2))).toEqual([])
    expect(changes([ov(1)], start(2))).toEqual([])
  })
  it('ignores the stinger', () => {
    expect(changes([ov(1)], { type: 'play_mixer', data: { mixer: '/s.webm' } })).toEqual([])
  })
})
