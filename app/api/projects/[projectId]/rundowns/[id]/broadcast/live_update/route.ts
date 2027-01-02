import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { rundownOverlays } from '@/db/schema'
import { authorize } from '@/lib/access/authorize'
import { findOverlay, findRundown } from '@/lib/access/rundown'
import { publish } from '@/lib/broadcast/bus'
import { describeModel } from '@/lib/overlays/catalog'

export const runtime = 'nodejs'

// Publishes a live_update on BOTH channels (an overlay may be on preview and/or
// air); the renderer merges by id where present. Only can_live_update fields pass.
export async function POST(req: Request, { params }: { params: Promise<{ projectId: string; id: string }> }) {
  const { projectId, id } = await params
  const user = await authorize(req, 'rundowns', projectId)
  if (user instanceof Response) return user
  const { overlayId, widget } = await req.json() as { overlayId: number; widget: Record<string, unknown> }

  const rundown = await findRundown(user, projectId, id)
  if (!rundown) return Response.json({ error: 'Rundown not found' }, { status: 404 })
  const overlay = await findOverlay(id, overlayId)
  if (!overlay) return Response.json({ error: 'Overlay not found' }, { status: 404 })

  // Persist the edit into the authored row so it survives a hide → re-show,
  // merged over the stored widget (the operator may send a partial set).
  const merged = { ...(overlay.data?.widget ?? {}), ...widget }
  await db.update(rundownOverlays)
    .set({ data: { widget: merged }, updatedAt: new Date() })
    .where(eq(rundownOverlays.id, overlay.id))

  const liveFields = new Set(describeModel(overlay.model).filter((f) => f.can_live_update).map((f) => f.name))
  const filtered = Object.fromEntries(Object.entries(widget).filter(([k]) => liveFields.has(k)))
  const data = { id: Number(overlayId), widget: filtered }
  const by = { userId: user.id, projectId: rundown.projectId }
  publish(rundown.uuid, 'preview', { type: 'live_update', data }, by)
  publish(rundown.uuid, 'air', { type: 'live_update', data }, by)
  return new Response(null, { status: 200 })
}
