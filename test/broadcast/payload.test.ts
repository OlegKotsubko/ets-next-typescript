import { describe, it, expect } from 'vitest'
import { toOverlayPayload } from '@/lib/broadcast/payload'

const row = {
  id: 7, model: 'general-intro', category: 'general', template: 'Intro', layer: 2,
  displayFilter: null, isFullscreen: true, data: { widget: { heading: 'Hi' } },
  inMixer: null, outMixer: null, innerMixer: null,
  inTransitionCutPoint: null, outTransitionCutPoint: null,
  backgroundVideo: null, backgroundImage: null,
}

describe('toOverlayPayload', () => {
  it('carries the stingers, cut points and the background', () => {
    // A full select row also carries innerMixer, which must not be forwarded.
    const full = {
      ...row, inMixer: '/m/in.webm', inTransitionCutPoint: 300, innerMixer: '/m/inner.webm', backgroundImage: '/m/bg.png',
    }
    const p = toOverlayPayload(full)
    expect(p).toMatchObject({ inMixer: '/m/in.webm', inCutPoint: 300, outMixer: null, outCutPoint: null })
    expect(p.data.background).toEqual({ video: null, image: '/m/bg.png' })
    expect('innerMixer' in p).toBe(false)
  })
  it('omits data.background when neither bed is set', () => {
    expect('background' in toOverlayPayload(row).data).toBe(false)
  })
})
