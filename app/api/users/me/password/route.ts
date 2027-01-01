import { changePasswordSchema } from '@/db/schemas/users'
import { authorize } from '@/lib/access/authorize'
import { auth } from '@/lib/auth'

// Your own password. Superadmins only, like every password: they set everyone
// else's on /users.
export async function POST(req: Request) {
  const me = await authorize(req, 'admin')
  if (me instanceof Response) return me
  const parsed = changePasswordSchema.safeParse(await req.json())
  if (!parsed.success) return Response.json(parsed.error.flatten(), { status: 400 })
  // Signs out the other devices and gives this one a new session, whose cookie
  // is in the response.
  return auth.api.changePassword({
    body: { ...parsed.data, revokeOtherSessions: true }, headers: req.headers, asResponse: true,
  })
}
