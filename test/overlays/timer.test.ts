import { describe, it, expect } from 'vitest'
import { getOverlayModel, describeModel, isDeclaredAction } from '@/lib/overlays/catalog'
import { splitSeconds, totalSeconds } from '@/lib/overlays/useCountdown'

describe('timer widget model', () => {
  it('defaults to a 5-minute countdown split across hours/minutes/seconds', () => {
    expect(getOverlayModel('general-opening-timer')!.parse({}))
      .toEqual({ hours: 0, minutes: 5, seconds: 0, label: 'STARTS IN' })
  })

  it('drops the old flat duration field', () => {
    expect(describeModel('general-opening-timer').map((f) => f.name))
      .toEqual(['hours', 'minutes', 'seconds', 'label'])
  })

  it('every field is live-updatable', () => {
    expect(describeModel('general-opening-timer').every((f) => f.can_live_update)).toBe(true)
  })

  it('bounds hours to 24 and minutes/seconds to 59 (etalon parity)', () => {
    const model = getOverlayModel('general-opening-timer')!
    expect(model.safeParse({ hours: 25 }).success).toBe(false)
    expect(model.safeParse({ minutes: 60 }).success).toBe(false)
    expect(model.safeParse({ seconds: 60 }).success).toBe(false)
    expect(model.safeParse({ hours: 24, minutes: 59, seconds: 59 }).success).toBe(true)
  })

  it('declares start/stop/reset as thread-widget actions', () => {
    for (const a of ['start', 'stop', 'reset']) {
      expect(isDeclaredAction('general-opening-timer', a)).toBe(true)
    }
    expect(isDeclaredAction('general-opening-timer', 'explode')).toBe(false)
  })
})

describe('totalSeconds', () => {
  it('folds hours/minutes/seconds into one count', () => {
    expect(totalSeconds({ hours: 1, minutes: 2, seconds: 3 })).toBe(3723)
  })
  it('treats missing / non-numeric parts as zero', () => {
    expect(totalSeconds({ minutes: 5 })).toBe(300)
    expect(totalSeconds({})).toBe(0)
    expect(totalSeconds({ minutes: 'x' })).toBe(0)
  })
  it('coerces numeric strings (the admin number input yields strings)', () => {
    expect(totalSeconds({ hours: '0', minutes: '10', seconds: '30' })).toBe(630)
  })
})

describe('splitSeconds', () => {
  it('splits a flat second count into hours/minutes/seconds', () => {
    expect(splitSeconds(305)).toEqual({ hours: 0, minutes: 5, seconds: 5 })
    expect(splitSeconds(3723)).toEqual({ hours: 1, minutes: 2, seconds: 3 })
  })

  it('round-trips through totalSeconds', () => {
    for (const n of [0, 1, 59, 60, 599, 3600, 86399]) {
      expect(totalSeconds(splitSeconds(n))).toBe(n)
    }
  })

  it('clamps to the model bounds (24:59:59) instead of emitting an invalid hours value', () => {
    expect(splitSeconds(999999)).toEqual({ hours: 24, minutes: 59, seconds: 59 })
  })

  it('floors fractions and floors garbage at zero', () => {
    expect(splitSeconds(90.7)).toEqual({ hours: 0, minutes: 1, seconds: 30 })
    expect(splitSeconds(-5)).toEqual({ hours: 0, minutes: 0, seconds: 0 })
    expect(splitSeconds('abc')).toEqual({ hours: 0, minutes: 0, seconds: 0 })
  })
})
