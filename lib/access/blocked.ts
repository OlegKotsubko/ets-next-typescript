import { eq } from 'drizzle-orm'
import { getSessionCookie } from 'better-auth/cookies'
import { db } from '@/db'
import { sessions, users } from '@/db/schema'

export const BLOCKED_MESSAGE = 'This account is blocked. Ask a superadmin to unblock it.'

// Blocking deletes the user's sessions, and with them the only link from the
// cookie in their browser to the account. Kept here (session token -> user id)
// so a page that is still open can say why it stopped working. Only words the
// refusal: after a restart it reads "signed out" instead.
const blockedSessions = new Map<string, string>()

/** Call before blocking, while the sessions still exist. */
export async function rememberSessions(userId: string): Promise<void> {
  const open = await db.select({ token: sessions.token }).from(sessions).where(eq(sessions.userId, userId))
  open.forEach(({ token }) => blockedSessions.set(token, userId))
}

/** Whether a request without a session comes from someone blocked while signed in. */
export async function isBlocked(headers: Headers): Promise<boolean> {
  const token = getSessionCookie(headers)?.split('.')[0] // the rest is its signature
  const userId = token && blockedSessions.get(token)
  if (!userId) return false
  const [user] = await db.select({ banned: users.banned }).from(users).where(eq(users.id, userId))
  return Boolean(user?.banned)
}
