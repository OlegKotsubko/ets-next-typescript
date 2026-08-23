import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { rundowns, rundownOverlays } from '@/db/schema'
import { requireSession } from '@/lib/crud/requireSession'
import { publish } from '@/lib/broadcast/bus'
import { isDeclaredAction } from '@/lib/overlays/catalog'

export const runtime = 'nodejs'

// Thread-widget actions (a timer's start/stop/reset, a listing's next). Only the
// actions an overlay DECLARES in its model.ts get through — the universal ones
// (air/preview/hide/update) have their own routes and are rejected here.
// Published on BOTH channels: an overlay may be staged and on air at once, and
// the operator drives one clock, not two.
export async function POST(req: Request, { params }: { params: Promise<{ projectId: string; id: string }> }) {
  const unauthorized = await requireSession(req)
  if (unauthorized) return unauthorized
  const { id } = await params
  const { overlayId, action } = await req.json() as { overlayId: number; action: string }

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
  publish(rundown.uuid, 'preview', { type: 'event', data })
  publish(rundown.uuid, 'air', { type: 'event', data })
  return new Response(null, { status: 200 })
}
