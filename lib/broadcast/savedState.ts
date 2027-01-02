import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import type { OverlayPayload } from './types'

// What is out on every rundown, kept in one small file so that a restart
// (a deploy in a timeout) does not clear the screen. LIVE_STATE_FILE must lie
// outside the release folder; unset, as in development, nothing is kept.
type Live = [key: string, titles: OverlayPayload[]][]

function isLiveState(value: unknown): value is Live {
  return Array.isArray(value) && value.every((e) => Array.isArray(e) && typeof e[0] === 'string' && Array.isArray(e[1]))
}

export function loadLive(): Live {
  const file = process.env.LIVE_STATE_FILE
  if (!file) return []
  try {
    const saved: unknown = JSON.parse(readFileSync(file, 'utf8'))
    if (!isLiveState(saved)) throw new Error('not a saved state')
    return saved
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') console.error('[live] could not restore what was on air:', err)
    return []
  }
}

/** Written at once, whole or not at all: the server may be stopped right after. Never throws. */
export function saveLive(live: Live): void {
  const file = process.env.LIVE_STATE_FILE
  if (!file) return
  try {
    writeFileSync(`${file}.new`, JSON.stringify(live))
    renameSync(`${file}.new`, file)
  } catch (err) {
    console.error('[live] could not save what is on air:', err)
  }
}
