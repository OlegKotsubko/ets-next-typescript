// What one address may ask of the public broadcast pages, which have no login.
// Set far above a real show: a studio's machines all share one address. Kept in
// memory, like the bus. A flood from many addresses is for the network in front
// of the server to stop (docs/deployment.md §4).
export const MAX_REQUESTS_PER_MINUTE = 600
export const MAX_STREAMS_PER_IP = 200
export const MAX_STREAMS = 2000

// One IPv6 visitor owns a whole /64 network (the first four groups), so that is
// what counts as their address.
function visitorOf(ip: string): string {
  const v4 = /^::ffff:(\d+(?:\.\d+){3})$/i.exec(ip)?.[1]
  if (v4 || !ip.includes(':')) return v4 ?? ip
  const [head, tail = []] = ip.split('::').map((side) => side.split(':').filter(Boolean))
  const zeros = Array<string>(Math.max(0, 8 - head.length - tail.length)).fill('0')
  return [...head, ...zeros, ...tail].slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(':')
}

/** The visitor's address as our own proxy saw it: the last one, as a visitor can send others before it. */
export function clientIp(headers: Headers): string {
  return visitorOf(headers.get('x-forwarded-for')?.split(',').pop()?.trim() || 'direct')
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

/**
 * Counts a stream in for `who` (an address, or a user's id when signed in);
 * returns what to call once when it ends, or null when there are too many.
 * Signed-in streams stay out of the total, so the public cannot use up their room.
 */
export function takeStream(who: string, signedIn = false): (() => void) | null {
  const held = streams.get(who) ?? 0
  if (held >= MAX_STREAMS_PER_IP || (!signedIn && openStreams >= MAX_STREAMS)) return null
  streams.set(who, held + 1)
  if (!signedIn) openStreams += 1
  return () => {
    if (!signedIn) openStreams -= 1
    const left = streams.get(who)! - 1
    if (left > 0) streams.set(who, left)
    else streams.delete(who)
  }
}

export function resetLimits(): void {
  windowStart = 0
  requests.clear()
  streams.clear()
  openStreams = 0
}
