// What one address may ask of the public broadcast pages, which have no login.
// Set far above a real show: a studio's machines all share one address. Kept in
// memory, like the bus. A flood from many addresses is for the network in front
// of the server to stop (docs/deployment.md §4).
export const MAX_REQUESTS_PER_MINUTE = 600
export const MAX_STREAMS_PER_IP = 200
const MAX_STREAMS = 2000

/** The visitor's address as our own proxy saw it: the last one, as a visitor can send others before it. */
export function clientIp(headers: Headers): string {
  return headers.get('x-forwarded-for')?.split(',').pop()?.trim() || 'direct'
}

const MINUTE = 60_000
let windowStart = 0
const requests = new Map<string, number>()

/** Counts a request; true when this address has made too many in the current minute. */
export function overRequestLimit(ip: string): boolean {
  const now = Date.now()
  if (now - windowStart >= MINUTE) {
    windowStart = now
    requests.clear()
  }
  const made = (requests.get(ip) ?? 0) + 1
  requests.set(ip, made)
  return made > MAX_REQUESTS_PER_MINUTE
}

const streams = new Map<string, number>()
let openStreams = 0

/** Counts a stream in; returns what to call once when it ends, or null when there are too many. */
export function takeStream(ip: string): (() => void) | null {
  const held = streams.get(ip) ?? 0
  if (held >= MAX_STREAMS_PER_IP || openStreams >= MAX_STREAMS) return null
  streams.set(ip, held + 1)
  openStreams += 1
  return () => {
    openStreams -= 1
    const left = streams.get(ip)! - 1
    if (left > 0) streams.set(ip, left)
    else streams.delete(ip)
  }
}

export function resetLimits(): void {
  windowStart = 0
  requests.clear()
  streams.clear()
  openStreams = 0
}
