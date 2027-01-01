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
  removed.forEach((row) => {
    collect(row.projectId, mediaUrlsOf(rundowns, row))
    publish(row.uuid, 'preview', { type: 'hide_all' })
    publish(row.uuid, 'air', { type: 'hide_all' }, { userId: by.id, projectId: row.projectId })
  })
  for (const [projectId, urls] of media) await deleteUnreferencedMedia(projectId, urls)
}
