import { eq } from 'drizzle-orm'
import { rundowns } from '@/db/schema'
import { updateUserSchema } from '@/db/schemas/users'
import { authorize } from '@/lib/access/authorize'
import { rememberSessions } from '@/lib/access/blocked'
import { deleteRundowns, takeOffUser } from '@/lib/access/rundown'
import { refusable, setTournaments } from '@/lib/access/users'
import { auth } from '@/lib/auth'
import { setBlocked } from '@/lib/broadcast/bus'

type Params = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Params) {
  const me = await authorize(req, 'admin')
  if (me instanceof Response) return me
  const { id } = await params
  const parsed = updateUserSchema.safeParse(await req.json())
  if (!parsed.success) return Response.json(parsed.error.flatten(), { status: 400 })
  const {
    name, email, roles, blocked, password, projectIds,
  } = parsed.data
  // Nobody can lower or block themselves, so a superadmin always remains.
  if (id === me.id && (blocked || !roles.includes('superadmin'))) {
    return Response.json({ error: 'You cannot block yourself or give up your own superadmin role' }, { status: 400 })
  }

  const { headers } = req
  // Blocking also signs the user out everywhere.
  if (blocked) await rememberSessions(id)
  const updated = await refusable(() => auth.api.adminUpdateUser({
    body: {
      userId: id,
      data: {
        name, email, role: roles, banned: blocked, banReason: null, banExpires: null,
      },
    },
    headers,
  }))
  if (updated instanceof Response) return updated
  // Their presses stop reaching the bus first, so none still under way can put a title back.
  setBlocked(id, blocked)
  if (blocked) await takeOffUser(id, me)
  await setTournaments(id, projectIds)

  if (password) {
    const changed = await refusable(() => auth.api.setUserPassword({ body: { userId: id, newPassword: password }, headers }))
    if (changed instanceof Response) return changed
    // Whoever was signed in with the old password is out, except yourself.
    if (id !== me.id) await auth.api.revokeUserSessions({ body: { userId: id }, headers })
  }
  return Response.json({ id })
}

export async function DELETE(req: Request, { params }: Params) {
  const me = await authorize(req, 'admin')
  if (me instanceof Response) return me
  const { id } = await params
  if (id === me.id) return Response.json({ error: 'You cannot delete yourself' }, { status: 400 })
  // Rundowns first: once the account is gone they have no owner to find them
  // by. If the account then fails to delete, pressing Delete again finishes it.
  // A press still under way must not put a title back once they are gone.
  setBlocked(id, true)
  let gone = false
  try {
    await deleteRundowns(eq(rundowns.userId, id), me)
    const removed = await refusable(() => auth.api.removeUser({ body: { userId: id }, headers: req.headers }))
    if (removed instanceof Response) return removed
    gone = true
    return new Response(null, { status: 204 })
  } finally {
    if (!gone) setBlocked(id, false)
  }
}
