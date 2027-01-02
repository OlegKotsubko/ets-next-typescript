import { authorize } from '@/lib/access/authorize'
import { findOverlay, findRundown } from '@/lib/access/rundown'
import { getSnapshot, publish } from '@/lib/broadcast/bus'
import { upsertById } from '@/lib/broadcast/liveReducer'
import { prepareTake } from '@/lib/broadcast/take'
import { parseStinger, playStinger, withoutMixers } from '@/lib/broadcast/stinger'

export const runtime = 'nodejs'

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string; id: string }> }) {
  const { projectId, id } = await params
  const user = await authorize(req, 'rundowns', projectId)
  if (user instanceof Response) return user
  const body = await req.json() as { overlayId: number; stinger?: unknown }
  const { overlayId } = body
  const parsedStinger = parseStinger(body.stinger)
  if (!parsedStinger.ok) return Response.json({ error: 'stinger must be a URL string' }, { status: 400 })

  const rundown = await findRundown(user, projectId, id)
  if (!rundown) return Response.json({ error: 'Rundown not found' }, { status: 404 })
  const overlay = await findOverlay(id, overlayId)
  if (!overlay) return Response.json({ error: 'Overlay not found' }, { status: 404 })

  const take = await prepareTake(Number(projectId), overlay)
  if (!take.ok) return take.response
  const { payload } = take
  // Full-screen take clears the current air set first (the take rule).
  const base = payload.isFullscreen ? [] : getSnapshot(rundown.uuid, 'air')
  const stinger = payload.isFullscreen ? parsedStinger.stinger : undefined
  const by = { userId: user.id, projectId: rundown.projectId }
  if (stinger) playStinger(rundown.uuid, 'air', stinger, by)
  publish(rundown.uuid, 'air', { type: 'air', data: upsertById(base, stinger ? withoutMixers(payload) : payload) }, by)
  return new Response(null, { status: 200 })
}
