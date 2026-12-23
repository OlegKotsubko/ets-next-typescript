import { describe, it, expect } from 'vitest'
import { resolveCutPoint } from '@/lib/broadcast/resolveCutPoint'

describe('resolveCutPoint (ms)', () => {
  it('defaults to half the video when unset', () => {
    expect(resolveCutPoint(null, 2)).toBe(1000)
    expect(resolveCutPoint(undefined, 3)).toBe(1500)
  })
  it('uses the cut point as given', () => {
    expect(resolveCutPoint(400, 2)).toBe(400)
  })
  it('caps a cut point longer than the video at its duration', () => {
    expect(resolveCutPoint(5000, 2)).toBe(2000)
  })
  it('treats 0 as "at once", not as unset', () => {
    expect(resolveCutPoint(0, 2)).toBe(0)
  })
})
