// When, in ms from the start of a stinger, the overlay swaps in (or out).
// Unset → the stinger's midpoint (etalon helpers/resolveCutPoint). Capped at
// the video's length so a too-large value can never strand the overlay.
// 0 is a real value ("at once"), unlike the etalon's falsy check.
export function resolveCutPoint(cutPoint: number | null | undefined, durationSec: number): number {
  const durationMs = durationSec * 1000
  if (cutPoint === null || cutPoint === undefined) return durationMs / 2
  return Math.min(cutPoint, durationMs)
}
