import { describe, it, expect } from 'vitest'
import { updateRundownOverlaySchema as s } from '@/db/schemas/rundown-overlays'

describe('updateRundownOverlaySchema — More settings', () => {
  it('accepts the media urls and cut points', () => {
    expect(s.parse({ inMixer: '/media/a.webm', inTransitionCutPoint: 500 }))
      .toEqual({ inMixer: '/media/a.webm', inTransitionCutPoint: 500 })
  })
  it("normalises '' to null for urls and cut points", () => {
    expect(s.parse({ outMixer: '', backgroundImage: '', outTransitionCutPoint: '' }))
      .toEqual({ outMixer: null, backgroundImage: null, outTransitionCutPoint: null })
  })
  it('rejects a negative cut point', () => {
    expect(s.safeParse({ inTransitionCutPoint: -1 }).success).toBe(false)
  })
  it('accepts an explicit null to clear', () => {
    expect(s.parse({ backgroundVideo: null })).toEqual({ backgroundVideo: null })
  })
})
