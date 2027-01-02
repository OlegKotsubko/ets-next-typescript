import { clientIp, takeStream } from '@/lib/access/limits'

const HEADERS = {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
}
const HEARTBEAT_MS = 15_000
// A viewer this many messages behind has stopped reading.
const MAX_WAITING = 1000

/**
 * "Too many, try again in 10 s". Not an error status: after one of those a
 * browser never reconnects, and an OBS source would stay dead until reloaded.
 */
export function retryLater(): Response {
  return new Response('retry: 10000\n\n', { headers: HEADERS })
}

/**
 * An open event stream. `start` gets `send` for whole frames and returns what
 * to undo when the viewer leaves. The heartbeat keeps anything between us and
 * the viewer from closing a quiet stream. Pass `userId` when they are signed in.
 */
export function eventStream(
  req: Request,
  start: (send: (frame: string) => void) => () => void,
  userId?: string,
): Response {
  const release = userId ? takeStream(userId, true) : takeStream(clientIp(req.headers))
  if (!release) return retryLater()

  let end = () => {}
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const enc = new TextEncoder()
      let ended = false
      let stop = () => {}
      let beat: ReturnType<typeof setInterval> | undefined
      end = () => {
        if (ended) return
        ended = true
        clearInterval(beat)
        stop()
        release()
      }
      const send = (frame: string) => {
        if (ended) return
        if ((controller.desiredSize ?? 0) < -MAX_WAITING) {
          end()
          controller.error(new Error('The viewer stopped reading'))
          return
        }
        controller.enqueue(enc.encode(frame))
      }
      const leave = () => {
        end()
        try { controller.close() } catch { /* already closed */ }
      }

      // The viewer may have left while the route was still checking them.
      if (req.signal.aborted) {
        leave()
        return
      }
      stop = start(send)
      beat = setInterval(() => send(': beat\n\n'), HEARTBEAT_MS)
      req.signal.addEventListener('abort', leave)
    },
    cancel() { end() },
  })
  return new Response(stream, { headers: HEADERS })
}
