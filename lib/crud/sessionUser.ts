import { auth } from '@/lib/auth'

/** The signed-in user, or the 401 Response to return when there is none. */
export async function sessionUser(req: Request): Promise<{ id: string } | Response> {
  const session = await auth.api.getSession({ headers: req.headers })
  if (!session) return new Response('Unauthorized', { status: 401 })
  return { id: session.user.id }
}
