import { authorize } from '@/lib/access/authorize'
import { findRundown } from '@/lib/access/rundown'
import { publish } from '@/lib/broadcast/bus'
import type { Channel } from '@/lib/broadcast/types'

export const runtime = 'nodejs'

export async function POST(req: Request, { params }: { params: Promise<{ projectId: string; id: string }> }) {
  const { projectId, id } = await params
  const user = await authorize(req, 'rundowns', projectId)
  if (user instanceof Response) return user
  const { overlayId, channel } = await req.json() as { overlayId: number; channel: Channel }
  const rundown = await findRundown(user, projectId, id)
  if (!rundown) return Response.json({ error: 'Rundown not found' }, { status: 404 })
  const by = { userId: user.id, projectId: rundown.projectId }
  publish(rundown.uuid, channel === 'preview' ? 'preview' : 'air', { type: 'hide', data: { id: Number(overlayId) } }, by)
  return new Response(null, { status: 200 })
}
