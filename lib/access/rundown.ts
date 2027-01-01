import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { rundownOverlays, rundowns } from '@/db/schema'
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
