import { describe, it, expect } from 'vitest'
import { backfillWidget } from '@/scripts/migrate-timer-duration'

describe('backfillWidget', () => {
  it('folds a flat duration into hours/minutes/seconds and drops the stale key', () => {
    expect(backfillWidget('general-opening-timer', { duration: 305, label: 'STARTS IN' }))
      .toEqual({ hours: 0, minutes: 5, seconds: 5, label: 'STARTS IN' })
  })

  it('coerces a stringified duration', () => {
    expect(backfillWidget('general-opening-timer', { duration: '3723' }))
      .toEqual({ hours: 1, minutes: 2, seconds: 3 })
  })

  it('leaves a row that never had a duration alone', () => {
    expect(backfillWidget('general-opening-timer', { hours: 0, minutes: 5, seconds: 0 })).toBeNull()
  })

  it('keeps already-authored h/m/s and only drops the stale duration', () => {
    expect(backfillWidget('general-opening-timer', { duration: 999, minutes: 10, label: 'X' }))
      .toEqual({ minutes: 10, label: 'X' })
  })

  it('ignores a non-timer overlay that happens to carry a duration field', () => {
    expect(backfillWidget('general-text', { duration: 42, text: 'hi' })).toBeNull()
  })

  it('is idempotent — a migrated row is left alone on a second run', () => {
    const once = backfillWidget('general-opening-timer', { duration: 305 })!
    expect(backfillWidget('general-opening-timer', once)).toBeNull()
  })

  it('produces a widget the overlay model accepts', async () => {
    const { getOverlayModel } = await import('@/lib/overlays/catalog')
    const next = backfillWidget('general-opening-timer', { duration: 999999, label: 'X' })!
    expect(getOverlayModel('general-opening-timer')!.safeParse(next).success).toBe(true)
  })
})
