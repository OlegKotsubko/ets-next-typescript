import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { rundownOverlays } from '@/db/schema'
import { authorize } from '@/lib/access/authorize'
import { findOverlay, findRundown } from '@/lib/access/rundown'
import { getSnapshot, publish } from '@/lib/broadcast/bus'
import { upsertById } from '@/lib/broadcast/liveReducer'
import { prepareTake } from '@/lib/broadcast/take'
import { parseStinger, playStinger, withoutMixers } from '@/lib/broadcast/stinger'

export const runtime = 'nodejs'

// Stage an overlay to the rundown's preview channel. The controller card sends
// the operator's currently-edited `widget` values (etalon: showPreview); when
// omitted we fall back to the authored row. Either way the values are
// validated against the overlay model and its team fields resolved (see
// prepareTake) — invalid fields come back as field_mapping[] for the form.
export async function POST(req: Request, { params }: { params: Promise<{ projectId: string; id: string }> }) {
  const { projectId, id } = await params
  const user = await authorize(req, 'rundowns', projectId)
  if (user instanceof Response) return user
  const body = await req.json() as { overlayId: number; widget?: Record<string, unknown>; stinger?: unknown }
  const { overlayId, widget } = body
  const parsedStinger = parseStinger(body.stinger)
  if (!parsedStinger.ok) return Response.json({ error: 'stinger must be a URL string' }, { status: 400 })

  const rundown = await findRundown(user, projectId, id)
  if (!rundown) return Response.json({ error: 'Rundown not found' }, { status: 404 })
  const overlay = await findOverlay(id, overlayId)
  if (!overlay) return Response.json({ error: 'Overlay not found' }, { status: 404 })

  const take = await prepareTake(Number(projectId), overlay, widget)
  if (!take.ok) return take.response
  const { payload } = take
  if (widget) {
    // Persist the edited values so a later hide → re-stage re-reads them
    // (edits must survive, not just live on the transient bus).
    await db.update(rundownOverlays)
      .set({ data: { widget: take.widget }, updatedAt: new Date() })
      .where(eq(rundownOverlays.id, overlay.id))
  }

  // A fullscreen take under the controller's stinger (etalon: preview with
  // user.settings.mixer): the stinger plays first and covers the change.
  const stinger = payload.isFullscreen ? parsedStinger.stinger : undefined
  const by = { userId: user.id, projectId: rundown.projectId }
  if (stinger) playStinger(rundown.uuid, 'preview', stinger, by)
  const set = upsertById(getSnapshot(rundown.uuid, 'preview'), stinger ? withoutMixers(payload) : payload)
  publish(rundown.uuid, 'preview', { type: 'preview', data: set }, by)
  return new Response(null, { status: 200 })
}
