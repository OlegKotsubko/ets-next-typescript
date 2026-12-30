import { describe, it, expect } from 'vitest'
import { getOverlayModel, describeModel, isDeclaredAction } from '@/lib/overlays/catalog'
import { totalSeconds } from '@/lib/overlays/useCountdown'

describe('timer widget model', () => {
  it('defaults to a 5-minute countdown split across hours/minutes/seconds', () => {
    expect(getOverlayModel('general-opening-timer')!.parse({}))
      .toEqual({ hours: 0, minutes: 5, seconds: 0, text: 'STARTS IN', sub_text: '' })
  })

  it('drops the old flat duration field', () => {
    expect(describeModel('general-opening-timer').map((f) => f.name))
      .toEqual(['hours', 'minutes', 'seconds', 'text', 'sub_text'])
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

describe('timer with sponsors model', () => {
  const key = 'general-opening-timer-sponsors'

  it('is the opening timer plus two rows for the sponsors', () => {
    const own = describeModel(key).slice(5)
    expect(describeModel(key).slice(0, 5)).toEqual(describeModel('general-opening-timer'))
    expect(own.map((f) => [f.name, f.row, f.span])).toEqual([
      ['sponsors', 4, 6], ['rotation_interval', 5, 3], ['sponsors_per_slide', 5, 3],
    ])
    expect(isDeclaredAction(key, 'start')).toBe(true)
  })
  it('the sponsor fields cannot change while live', () => {
    expect(describeModel(key).slice(5).some((f) => f.can_live_update)).toBe(false)
  })
  it('refuses more sponsors per slide than are picked', () => {
    const model = getOverlayModel(key)!
    const r = model.safeParse({ sponsors: [1, 2], sponsors_per_slide: 3 })
    expect(r.error?.issues.map((i) => [i.path, i.message])).toEqual([
      [['sponsors_per_slide'], 'Only 2 sponsors are picked — use 2 or less'],
    ])
    expect(model.safeParse({ sponsors: [1], sponsors_per_slide: 2 }).error?.issues[0].message)
      .toBe('Only 1 sponsor is picked — use 1')
    expect(model.safeParse({ sponsors: [1, 2], sponsors_per_slide: 2 }).success).toBe(true)
  })
  it('with no sponsors picked the group size does not matter', () => {
    expect(getOverlayModel(key)!.safeParse({ sponsors: [], sponsors_per_slide: 3 }).success).toBe(true)
  })
  it('bounds the rotation and the group size', () => {
    const model = getOverlayModel(key)!
    expect(model.parse({})).toMatchObject({ sponsors: [], rotation_interval: 10, sponsors_per_slide: 1 })
    for (const bad of [
      { rotation_interval: 0 }, { rotation_interval: 1.5 }, { sponsors_per_slide: 0 },
      { sponsors_per_slide: 7, sponsors: [1, 2, 3, 4, 5, 6, 7] },
    ]) {
      expect(model.safeParse(bad).success).toBe(false)
    }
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
