import { followUser } from '@/lib/broadcast/bus'
import { requireSession } from '@/lib/crud/requireSession'

export const runtime = 'nodejs' // shares the in-process bus with the publishers

// What `?sender=` changes on air, as it happens. Nothing is replayed on
// connect: a cue for something already on air would come late.
export async function GET(req: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const unauthorized = await requireSession(req)
  if (unauthorized) return unauthorized
  const { projectId } = await params
  const sender = new URL(req.url).searchParams.get('sender')
  if (!sender) return Response.json({ error: 'sender is required' }, { status: 400 })

  const stream = new ReadableStream({
    start(controller) {
      const enc = new TextEncoder()
      controller.enqueue(enc.encode(': following\n\n')) // opens the stream at once
      const unfollow = followUser({ userId: sender, projectId: Number(projectId) }, (changes) => {
        controller.enqueue(enc.encode(`event: changes\ndata: ${JSON.stringify(changes)}\n\n`))
      })
      req.signal.addEventListener('abort', () => {
        unfollow()
        try { controller.close() } catch { /* already closed */ }
      })
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  })
}
