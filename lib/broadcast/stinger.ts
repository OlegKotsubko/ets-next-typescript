import { z } from 'zod'
import { publish, type Actor } from './bus'
import type { Channel, OverlayPayload } from './types'

// The controller's global stinger (etalon user settings `mixer`): a video URL
// the take routes receive with the request. Absent / empty = off.
const stingerSchema = z.string().max(2048).optional()

/** `{ ok: false }` when the body carries something that is not a URL string. */
export function parseStinger(value: unknown): { ok: true; stinger: string | undefined } | { ok: false } {
  const r = stingerSchema.safeParse(value ?? undefined)
  if (!r.success) return { ok: false }
  return { ok: true, stinger: r.data || undefined }
}

// While the global stinger covers the change, a template's own in/out mixers
// would play a second transition on top of it (etalon manager.py nulls them).
export function withoutMixers(p: OverlayPayload): OverlayPayload {
  return { ...p, inMixer: null, outMixer: null }
}

/** Publishes `play_mixer` ahead of the set it covers. Not part of the snapshot. */
export function playStinger(uuid: string, channel: Channel, mixer: string, by: Actor): void {
  publish(uuid, channel, { type: 'play_mixer', data: { mixer } }, by)
}
