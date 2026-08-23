'use client'
import { useEffect, useState } from 'react'

// A thread-widget action delivered over SSE, stamped with its publish time.
// `at` is what makes a repeated action (start → stop → start) re-fire.
export type OverlayCommand = { action: string; at: number }

const num = (v: unknown): number => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

// The authored hours/minutes/seconds folded into one count. Values arrive as
// strings from the admin number input, so coerce rather than trust the type.
export function totalSeconds(widget: Record<string, unknown>): number {
  return num(widget.hours) * 3600 + num(widget.minutes) * 60 + num(widget.seconds)
}

// The largest countdown the widget schema can express (hours ≤ 24, m/s ≤ 59).
const MAX_TOTAL = 24 * 3600 + 59 * 60 + 59

// The inverse of totalSeconds: a flat second count back into the authored
// fields, clamped so the result always validates against the model. Used to
// backfill rows written before the timer took hours/minutes/seconds.
export function splitSeconds(total: unknown): { hours: number; minutes: number; seconds: number } {
  const s = Math.min(Math.max(0, Math.floor(num(total))), MAX_TOTAL)
  return { hours: Math.floor(s / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 }
}

export function formatCountdown(total: number, withHours: boolean): string {
  const s = Math.max(0, Math.floor(total))
  const pad = (v: number) => String(v).padStart(2, '0')
  const mmss = `${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
  return withHours ? `${pad(Math.floor(s / 3600))}:${mmss}` : mmss
}

// `seed` remembers the authored time this clock was built from; `at` the last
// command already applied. Both live in state so the transitions below stay a
// pure function of (clock, command, seed) — no refs, no effect-driven writes.
type Clock = { total: number; running: boolean; seed: number; at?: number }

function reduceClock(clock: Clock, seed: number, command?: OverlayCommand): Clock {
  let next = clock
  // A live_update of the authored time re-seeds the clock — but only while the
  // timer is idle, so editing the label mid-countdown never jumps it back.
  if (next.seed !== seed) {
    next = { ...next, seed, total: next.running ? next.total : seed }
  }
  if (command && command.at !== next.at) {
    next = { ...next, at: command.at }
    if (command.action === 'start') next = { ...next, running: true }
    if (command.action === 'stop') next = { ...next, running: false }
    if (command.action === 'reset') next = { ...next, running: false, total: seed }
  }
  return next
}

// The countdown behind timer overlays: seeded from the widget's h/m/s, driven
// by the `start`/`stop`/`reset` thread-widget actions the controller publishes.
// Ticking is client-side — the server never streams per-second updates.
export function useCountdown(widget: Record<string, unknown>, command?: OverlayCommand) {
  const seed = totalSeconds(widget)
  const [clock, setClock] = useState<Clock>(() => ({ total: seed, running: false, seed }))

  // React's "adjust state when a prop changes" pattern: reduce during render
  // rather than in an effect, so the first paint after a press is already
  // correct. reduceClock is idempotent, so this settles in one extra render.
  const current = reduceClock(clock, seed, command)
  if (current !== clock) setClock(current)

  useEffect(() => {
    if (!current.running) return undefined
    const id = setInterval(() => {
      setClock((c) => (c.total > 0 ? { ...c, total: c.total - 1 } : c))
    }, 1000)
    return () => clearInterval(id)
  }, [current.running])

  return {
    total: current.total,
    running: current.running,
    // Hours show only when the authored time needs them, so the layout stays
    // stable as a 1h countdown crosses into minutes.
    display: formatCountdown(current.total, seed >= 3600),
  }
}
