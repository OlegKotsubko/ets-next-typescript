import { and, eq, inArray, type SQL } from 'drizzle-orm'
import { db } from '@/db'
import { rundownOverlays, rundowns } from '@/db/schema'
import { publish } from '@/lib/broadcast/bus'
import { deleteUnreferencedMedia, mediaUrlsOf } from '@/lib/storage/cleanup'
import type { AppUser } from './authorize'

// Ids from the address are never enough on their own: a rundown must belong to
// that tournament and that person, an overlay to that rundown.

/** The rundowns this person works with here: those they created, superadmins included. */
export const ownRundowns = (user: AppUser, projectId: string) => and(
  eq(rundowns.projectId, Number(projectId)),
  eq(rundowns.userId, user.id),
)

/** The rundown in the address, or undefined when it is not theirs to open. */
export async function findRundown(user: AppUser, projectId: string, rundownId: string) {
  const [row] = await db.select().from(rundowns)
    .where(and(eq(rundowns.id, Number(rundownId)), ownRundowns(user, projectId)))
  return row as typeof row | undefined
}

export async function findOverlay(rundownId: string, overlayId: number) {
  const [row] = await db.select().from(rundownOverlays)
    .where(and(eq(rundownOverlays.id, Number(overlayId)), eq(rundownOverlays.rundownId, Number(rundownId))))
  return row as typeof row | undefined
}

/** Clears preview and air of these rundowns; `by` is whoever caused it. */
function takeOff(rows: { uuid: string; projectId: number }[], by: AppUser): void {
  rows.forEach(({ uuid, projectId }) => {
    publish(uuid, 'preview', { type: 'hide_all' })
    publish(uuid, 'air', { type: 'hide_all' }, { userId: by.id, projectId })
  })
}

/** For a user who was just blocked: nobody else can open their rundowns to press Hide. */
export async function takeOffUser(userId: string, by: AppUser): Promise<void> {
  takeOff(await db.select({ uuid: rundowns.uuid, projectId: rundowns.projectId }).from(rundowns)
    .where(eq(rundowns.userId, userId)), by)
}

/**
 * Deletes the matching rundowns with their templates and files. Nobody could
 * press Hide afterwards, so whatever is on preview or air is taken off. `by` is
 * whoever pressed Delete; the caller has checked that they may.
 */
export async function deleteRundowns(which: SQL, by: AppUser): Promise<void> {
  const overlays = await db.delete(rundownOverlays)
    .where(inArray(rundownOverlays.rundownId, db.select({ id: rundowns.id }).from(rundowns).where(which)))
    .returning()
  const removed = await db.delete(rundowns).where(which).returning()

  const media = new Map<number, string[]>()
  const collect = (projectId: number, urls: string[]) => media.set(projectId, [...media.get(projectId) ?? [], ...urls])
  overlays.forEach((row) => collect(row.projectId, mediaUrlsOf(rundownOverlays, row)))
  removed.forEach((row) => collect(row.projectId, mediaUrlsOf(rundowns, row)))
  takeOff(removed, by)
  for (const [projectId, urls] of media) await deleteUnreferencedMedia(projectId, urls)
}
