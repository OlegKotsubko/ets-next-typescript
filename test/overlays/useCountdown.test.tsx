import {
  describe, it, expect, beforeEach, afterEach, vi,
} from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useCountdown, type OverlayCommand } from '@/lib/overlays/useCountdown'

// Commands arrive stamped with the publish time; a new `at` re-fires the action
// even when it repeats (start → stop → start).
let clock = 0
const cmd = (action: string): OverlayCommand => ({ action, at: (clock += 1) })

describe('useCountdown', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const setup = (widget: Record<string, unknown> = { minutes: 1, seconds: 5 }) => renderHook(
    ({ command }: { command?: OverlayCommand }) => useCountdown(widget, command),
    { initialProps: {} as { command?: OverlayCommand } },
  )

  const tick = (seconds: number) => act(() => { vi.advanceTimersByTime(seconds * 1000) })

  it('seeds from hours/minutes/seconds and holds until started', () => {
    const { result } = setup()
    expect(result.current.total).toBe(65)
    tick(3)
    expect(result.current.total).toBe(65)
  })

  it('counts down once started', () => {
    const { result, rerender } = setup()
    rerender({ command: cmd('start') })
    tick(5)
    expect(result.current.total).toBe(60)
  })

  it('stop pauses where it is; a later start resumes', () => {
    const { result, rerender } = setup()
    rerender({ command: cmd('start') })
    tick(5)
    rerender({ command: cmd('stop') })
    tick(10)
    expect(result.current.total).toBe(60)
    rerender({ command: cmd('start') })
    tick(2)
    expect(result.current.total).toBe(58)
  })

  it('reset stops and restores the authored value', () => {
    const { result, rerender } = setup()
    rerender({ command: cmd('start') })
    tick(5)
    rerender({ command: cmd('reset') })
    expect(result.current.total).toBe(65)
    tick(10)
    expect(result.current.total).toBe(65)
  })

  it('floors at zero instead of going negative', () => {
    const { result, rerender } = setup({ seconds: 2 })
    rerender({ command: cmd('start') })
    tick(10)
    expect(result.current.total).toBe(0)
  })

  it('formats hh:mm:ss, dropping the hours group when the countdown is under an hour', () => {
    const { result } = renderHook(() => useCountdown({ minutes: 5, seconds: 5 }))
    expect(result.current.display).toBe('05:05')
    const withHours = renderHook(() => useCountdown({ hours: 1, minutes: 2, seconds: 3 }))
    expect(withHours.result.current.display).toBe('01:02:03')
  })

  it('re-seeds on a live_update of the authored time while stopped', () => {
    const { result, rerender } = renderHook(
      ({ widget }) => useCountdown(widget),
      { initialProps: { widget: { minutes: 1 } as Record<string, unknown> } },
    )
    expect(result.current.total).toBe(60)
    rerender({ widget: { minutes: 2 } })
    expect(result.current.total).toBe(120)
  })

  it('keeps counting through a live_update that does not change the time', () => {
    const { result, rerender } = renderHook(
      ({ widget, command }: { widget: Record<string, unknown>; command?: OverlayCommand }) => useCountdown(widget, command),
      { initialProps: { widget: { minutes: 1 } as Record<string, unknown>, command: undefined as OverlayCommand | undefined } },
    )
    rerender({ widget: { minutes: 1 }, command: cmd('start') })
    tick(5)
    // a label-only edit re-renders with a new widget object — the clock must not jump back
    rerender({ widget: { minutes: 1, label: 'SOON' }, command: undefined })
    expect(result.current.total).toBe(55)
    tick(5)
    expect(result.current.total).toBe(50)
  })
})
