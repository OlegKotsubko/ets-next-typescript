import { followUser } from '@/lib/broadcast/bus'
import { eventStream } from '@/lib/broadcast/sse'
import { authorize } from '@/lib/access/authorize'

export const runtime = 'nodejs' // shares the in-process bus with the publishers

// What `?sender=` changes on air, as it happens. Nothing is replayed on
// connect: a cue for something already on air would come late.
export async function GET(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params
  const user = await authorize(req, 'midi', projectId)
  if (user instanceof Response) return user
  const sender = new URL(req.url).searchParams.get('sender')
  if (!sender) return Response.json({ error: 'sender is required' }, { status: 400 })

  return eventStream(req, (send) => {
    send(': following\n\n') // opens the stream at once
    return followUser({ userId: sender, projectId: Number(projectId) }, (changes) => {
      send(`event: changes\ndata: ${JSON.stringify(changes)}\n\n`)
    })
  }, user.id)
}
