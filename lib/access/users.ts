import { and, eq, inArray, notInArray } from 'drizzle-orm'
import { isAPIError } from 'better-auth/api'
import { db } from '@/db'
import { projectMembers, projects } from '@/db/schema'

/** Makes these the user's tournaments; ids of tournaments that are gone are skipped. */
export async function setTournaments(userId: string, projectIds: number[]): Promise<void> {
  await db.delete(projectMembers).where(and(
    eq(projectMembers.userId, userId),
    projectIds.length ? notInArray(projectMembers.projectId, projectIds) : undefined,
  ))
  if (projectIds.length === 0) return
  const existing = await db.select({ id: projects.id }).from(projects).where(inArray(projects.id, projectIds))
  if (existing.length === 0) return
  await db.insert(projectMembers).values(existing.map(({ id }) => ({ userId, projectId: id }))).onConflictDoNothing()
}

/** Runs a better-auth call, turning its refusal (email taken, for example) into our error response. */
export async function refusable<T>(call: () => Promise<T>): Promise<T | Response> {
  try {
    return await call()
  } catch (err) {
    if (!isAPIError(err)) throw err
    return Response.json({ error: err.body?.message ?? err.message }, { status: err.statusCode })
  }
}
