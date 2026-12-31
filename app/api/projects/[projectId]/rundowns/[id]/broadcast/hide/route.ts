import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { rundowns } from '@/db/schema'
import { sessionUser } from '@/lib/crud/sessionUser'
import { publish } from '@/lib/broadcast/bus'
import type { Channel } from '@/lib/broadcast/types'

export const runtime = 'nodejs'

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string; id: string }> }) {
  const user = await sessionUser(req)
  if (user instanceof Response) return user
  const { id } = await params
  const { overlayId, channel } = await req.json() as { overlayId: number; channel: Channel }
  const [rundown] = await db.select().from(rundowns).where(eq(rundowns.id, Number(id)))
  if (!rundown) return Response.json({ error: 'Rundown not found' }, { status: 404 })
  const by = { userId: user.id, projectId: rundown.projectId }
  publish(rundown.uuid, channel === 'preview' ? 'preview' : 'air', { type: 'hide', data: { id: Number(overlayId) } }, by)
  return new Response(null, { status: 200 })
}
