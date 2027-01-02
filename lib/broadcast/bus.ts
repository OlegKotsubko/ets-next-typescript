import { airChanges, type AirChange } from './airChanges'
import { applyEvent } from './liveReducer'
import { loadLive, saveLive } from './savedState'
import type { BroadcastEvent, Channel, OverlayPayload } from './types'

type Entry = { subs: Set<(e: BroadcastEvent) => void>; snapshot: OverlayPayload[] }
const channels = new Map<string, Entry>(loadLive().map(([key, snapshot]) => [key, { subs: new Set(), snapshot }]))

function keyOf(uuid: string, channel: Channel) {
  return `${uuid}:${channel}`
}
function ensure(uuid: string, channel: Channel): Entry {
  const k = keyOf(uuid, channel)
  let e = channels.get(k)
  if (!e) {
    e = { subs: new Set(), snapshot: [] }
    channels.set(k, e)
  }
  return e
}
// Nothing to show and nobody watching: forget it, or the map grows for good.
function prune(uuid: string, channel: Channel): void {
  const k = keyOf(uuid, channel)
  const e = channels.get(k)
  if (e && e.subs.size === 0 && e.snapshot.length === 0) channels.delete(k)
}

/** Whether a rundown has titles out or someone watching, so it is known to exist. */
export function isLive(uuid: string): boolean {
  return channels.has(keyOf(uuid, 'preview')) || channels.has(keyOf(uuid, 'air'))
}

// Who pressed the button, and in which tournament. A MIDI page follows a user,
// not a rundown (docs/midi.md).
export type Actor = { userId: string; projectId: number }
type Follower = (changes: AirChange[]) => void
const followers = new Map<string, Set<Follower>>()
const actorKey = ({ userId, projectId }: Actor) => `${projectId}:${userId}`

/** Hears what `actor` changes on air, in any rundown of that tournament. */
export function followUser(actor: Actor, cb: Follower): () => void {
  const k = actorKey(actor)
  const set = followers.get(k) ?? new Set()
  followers.set(k, set.add(cb))
  return () => {
    set.delete(cb)
    if (set.size === 0 && followers.get(k) === set) followers.delete(k)
  }
}

// Users blocked or deleted since the server started. A press may pass its access check just
// before the block and get here after it; no request outlives a restart.
const blocked = new Set<string>()

export function setBlocked(userId: string, on: boolean): void {
  if (on) blocked.add(userId)
  else blocked.delete(userId)
}

/**
 * Pass `by` for anything a person pressed: a blocked user can only take titles
 * off. Hiding stays open because it also cleans up after someone else, and the
 * superadmin doing that may be blocked meanwhile.
 */
export function publish(uuid: string, channel: Channel, event: BroadcastEvent, by?: Actor): void {
  const hides = event.type === 'hide' || event.type === 'hide_all'
  if (by && blocked.has(by.userId) && !hides) return
  const e = ensure(uuid, channel)
  const before = e.snapshot
  e.snapshot = applyEvent(before, event)
  for (const cb of e.subs) cb(event)
  prune(uuid, channel)
  if (before.length > 0 || e.snapshot.length > 0) {
    saveLive([...channels].filter(([, c]) => c.snapshot.length > 0).map(([key, c]) => [key, c.snapshot]))
  }

  const listening = by && channel === 'air' ? followers.get(actorKey(by)) : undefined
  if (!listening) return
  const changes = airChanges(before, e.snapshot, event)
  if (changes.length === 0) return
  for (const cb of listening) {
    // A broken follower must never fail the take it is told about.
    try { cb(changes) } catch (err) { console.error('MIDI follower failed', err) }
  }
}

export function subscribe(uuid: string, channel: Channel, cb: (e: BroadcastEvent) => void): () => void {
  const e = ensure(uuid, channel)
  e.subs.add(cb)
  return () => {
    e.subs.delete(cb)
    prune(uuid, channel)
  }
}

export function getSnapshot(uuid: string, channel: Channel): OverlayPayload[] {
  return channels.get(keyOf(uuid, channel))?.snapshot ?? []
}

export function resetBus(): void {
  channels.clear()
  followers.clear()
  blocked.clear()
}
