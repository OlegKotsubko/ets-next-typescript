import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { projectMembers } from '@/db/schema'
import { auth } from '@/lib/auth'
import { SIGNED_OUT_MESSAGE } from '@/lib/auth-guard'
import { BLOCKED_MESSAGE, isBlocked } from './blocked'
import { can, parseRoles, type Area, type Role } from './roles'

export type AppUser = { id: string; name: string; email: string; roles: Role[] }

/** The signed-in user with their roles, read afresh from the database, or null. */
export async function getUser(headers: Headers): Promise<AppUser | null> {
  const session = await auth.api.getSession({ headers })
  if (!session) return null
  const { id, name, email, role } = session.user
  return { id, name, email, roles: parseRoles(role) }
}

/** Whether they work in this tournament: superadmins in all, others where assigned. */
export async function worksIn(user: AppUser, projectId: string | number): Promise<boolean> {
  if (can(user.roles, 'admin')) return true
  const [member] = await db.select({ userId: projectMembers.userId }).from(projectMembers)
    .where(and(eq(projectMembers.userId, user.id), eq(projectMembers.projectId, Number(projectId))))
  return Boolean(member)
}

/**
 * The guard of every signed-in route: the user, or the 401/403 to return.
 * Pass the tournament whenever the route has one.
 */
export async function authorize(req: Request, area: Area, projectId?: string): Promise<AppUser | Response> {
  const user = await getUser(req.headers)
  if (!user) {
    // Always JSON: the browser reports a body it cannot parse as a lost server.
    return Response.json({ error: await isBlocked(req.headers) ? BLOCKED_MESSAGE : SIGNED_OUT_MESSAGE }, { status: 401 })
  }
  if (!can(user.roles, area) || (projectId !== undefined && !await worksIn(user, projectId))) {
    return Response.json({ error: 'You have no access to this' }, { status: 403 })
  }
  return user
}
