import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { rundowns, rundownOverlays } from '@/db/schema'
import { sessionUser } from '@/lib/crud/sessionUser'
import { publish } from '@/lib/broadcast/bus'
import { isDeclaredAction } from '@/lib/overlays/catalog'

export const runtime = 'nodejs'

// Thread-widget actions (a timer's start/stop/reset, a listing's next). Only the
// actions an overlay DECLARES in its model.ts get through — the universal ones
// (air/preview/hide/update) have their own routes and are rejected here.
// Published on ONE channel — the thread list the press came from (etalon
// `display_type`). An overlay staged and on air at once runs two independent
// clocks: rehearsing a timer on preview must not move the one on air.
const CHANNELS = ['preview', 'air'] as const
type Channel = typeof CHANNELS[number]
export async function POST(req: Request, { params }: { params: Promise<{ projectId: string; id: string }> }) {
  const user = await sessionUser(req)
  if (user instanceof Response) return user
  const { id } = await params
  const { overlayId, action, channel } = await req.json() as { overlayId: number; action: string; channel: Channel }
  if (!CHANNELS.includes(channel)) {
    return Response.json({ error: "channel must be 'preview' or 'air'" }, { status: 400 })
  }

  const [rundown] = await db.select().from(rundowns).where(eq(rundowns.id, Number(id)))
  if (!rundown) return Response.json({ error: 'Rundown not found' }, { status: 404 })
  const [overlay] = await db.select().from(rundownOverlays).where(eq(rundownOverlays.id, Number(overlayId)))
  if (!overlay) return Response.json({ error: 'Overlay not found' }, { status: 404 })
  if (!isDeclaredAction(overlay.model, action)) {
    return Response.json({ error: `Undeclared action '${action}' for ${overlay.model}` }, { status: 400 })
  }

  // The timestamp is the identity of this press: it re-fires an action the
  // renderer has already seen (start → stop → start).
  const data = { id: Number(overlayId), action, at: Date.now() }
  const by = { userId: user.id, projectId: rundown.projectId }
  publish(rundown.uuid, channel, { type: 'event', data }, by)
  return new Response(null, { status: 200 })
}
