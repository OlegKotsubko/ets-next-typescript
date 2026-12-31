import type { BroadcastEvent, OverlayPayload } from './types'

// `on`, `off`, `update`, or an action the title declares (start, stop, next…).
export type AirChange = { overlayId: number; action: string }

/**
 * What an event did to the titles on air, given the set before and after it.
 * Titles that leave come first: a cue for the old title must not follow the
 * one for its replacement.
 */
export function airChanges(before: OverlayPayload[], after: OverlayPayload[], e: BroadcastEvent): AirChange[] {
  const has = (set: OverlayPayload[], id: number) => set.some((o) => o.id === id)
  if (e.type === 'live_update' || e.type === 'event') {
    if (!has(after, e.data.id)) return []
    return [{ overlayId: e.data.id, action: e.type === 'event' ? e.data.action : 'update' }]
  }
  return [
    ...before.filter((o) => !has(after, o.id)).map((o) => ({ overlayId: o.id, action: 'off' })),
    ...after.filter((o) => !has(before, o.id)).map((o) => ({ overlayId: o.id, action: 'on' })),
  ]
}
