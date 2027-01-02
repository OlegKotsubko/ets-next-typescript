import { eq } from 'drizzle-orm'
import { db } from '@/db'
import { rundowns } from '@/db/schema'
import { getSnapshot, isLive, subscribe } from '@/lib/broadcast/bus'
import { eventStream } from '@/lib/broadcast/sse'
import type { BroadcastEvent, Channel } from '@/lib/broadcast/types'

export const runtime = 'nodejs'

const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const LOOKUP_TIMEOUT_MS = 3000

/**
 * False only when the database says there is no such rundown. If it fails or is
 * slow the stream opens anyway: titles must play without it, and a browser
 * never retries a stream that was refused.
 */
async function mayExist(uuid: string): Promise<boolean> {
  if (isLive(uuid)) return true
  if (!UUID_RE.test(uuid)) return false
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('timed out')), LOOKUP_TIMEOUT_MS)
  })
  try {
    const rows = await Promise.race([
      db.select({ id: rundowns.id }).from(rundowns).where(eq(rundowns.uuid, uuid)),
      timeout,
    ])
    return rows.length > 0
  } catch (err) {
    console.error(`[stream] could not look up rundown ${uuid}:`, err)
    return true
  } finally {
    clearTimeout(timer)
  }
}

export async function GET(req: Request, { params }: { params: Promise<{ rundownUuid: string }> }) {
  const { rundownUuid } = await params
  const channel: Channel = new URL(req.url).searchParams.get('channel') === 'air' ? 'air' : 'preview'
  if (!await mayExist(rundownUuid)) return new Response('Not Found', { status: 404 })

  return eventStream(req, (send) => {
    const sendEvent = (type: string, data: unknown) => send(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`)
    // Replay the current set as one channel event, then stream live ones.
    sendEvent(channel, getSnapshot(rundownUuid, channel))
    return subscribe(rundownUuid, channel, (e: BroadcastEvent) => {
      sendEvent(e.type, 'data' in e ? e.data : {})
    })
  })
}
