import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { rundowns, rundownOverlays } from '@/db/schema'
import { sessionUser } from '@/lib/crud/sessionUser'
import { getSnapshot, publish } from '@/lib/broadcast/bus'
import { upsertById } from '@/lib/broadcast/liveReducer'
import { prepareTake } from '@/lib/broadcast/take'
import { parseStinger, playStinger, withoutMixers } from '@/lib/broadcast/stinger'

export const runtime = 'nodejs'

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string; id: string }> }) {
  const user = await sessionUser(req)
  if (user instanceof Response) return user
  const { projectId, id } = await params
  const body = await req.json() as { overlayId: number; stinger?: unknown }
  const { overlayId } = body
  const parsedStinger = parseStinger(body.stinger)
  if (!parsedStinger.ok) return Response.json({ error: 'stinger must be a URL string' }, { status: 400 })

  const [rundown] = await db.select().from(rundowns).where(eq(rundowns.id, Number(id)))
  if (!rundown) return Response.json({ error: 'Rundown not found' }, { status: 404 })
  const [overlay] = await db.select().from(rundownOverlays).where(eq(rundownOverlays.id, Number(overlayId)))
  if (!overlay) return Response.json({ error: 'Overlay not found' }, { status: 404 })

  const take = await prepareTake(Number(projectId), overlay)
  if (!take.ok) return take.response
  const { payload } = take
  // Full-screen take clears the current air set first (the take rule).
  const base = payload.isFullscreen ? [] : getSnapshot(rundown.uuid, 'air')
  const stinger = payload.isFullscreen ? parsedStinger.stinger : undefined
  if (stinger) playStinger(rundown.uuid, 'air', stinger)
  const by = { userId: user.id, projectId: rundown.projectId }
  publish(rundown.uuid, 'air', { type: 'air', data: upsertById(base, stinger ? withoutMixers(payload) : payload) }, by)
  return new Response(null, { status: 200 })
}
