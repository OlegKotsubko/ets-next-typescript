import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useBroadcastChannel } from '@/lib/broadcast/useBroadcastChannel'
import { useRundownLiveSets } from '@/lib/broadcast/useRundownLiveSets'
import { FakeEventSource } from '@/test/fixtures/fakeEventSource'

describe('useBroadcastChannel', () => {
  beforeEach(() => { FakeEventSource.opened = 0; vi.stubGlobal('EventSource', FakeEventSource) })
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

  it('surfaces each play_mixer as a new stinger cue', () => {
    const { result } = renderHook(() => useBroadcastChannel('rd', 'air', null))
    expect(result.current.stinger).toBeNull()
    act(() => { FakeEventSource.last.emit('play_mixer', { mixer: '/m/s.webm' }) })
    const first = result.current.stinger
    expect(first).toEqual({ src: '/m/s.webm', seq: expect.any(Number) })
    act(() => { FakeEventSource.last.emit('play_mixer', { mixer: '/m/s.webm' }) })
    expect(result.current.stinger?.seq).not.toBe(first?.seq)
  })

  it('still returns the live set', () => {
    const { result } = renderHook(() => useBroadcastChannel('rd', 'air', null))
    act(() => {
      FakeEventSource.last.emit('air', [{
        id: 1, model: 'm', category: null, template: null, layer: 1, displayFilter: null, isFullscreen: false, data: { widget: {} },
      }])
    })
    expect(result.current.overlays.map((o) => o.id)).toEqual([1])
  })

  const title = {
    id: 1, model: 'm', category: null, template: null, layer: 1, displayFilter: null, isFullscreen: false, data: { widget: {} },
  }
  /** What a browser does when a restarting server answers with an error: it gives up. */
  const giveUp = () => act(() => {
    FakeEventSource.last.readyState = FakeEventSource.CLOSED
    FakeEventSource.last.emit('error')
  })

  it('opens the stream again after the browser gave up, and keeps the picture meanwhile', () => {
    vi.useFakeTimers()
    const { result, unmount } = renderHook(() => useBroadcastChannel('rd', 'air', null))
    act(() => { FakeEventSource.last.emit('air', [title]) })
    for (let attempt = 2; attempt < 6; attempt++) {
      giveUp()
      expect(result.current.overlays).toHaveLength(1)
      act(() => { vi.advanceTimersByTime(2000) })
      expect(FakeEventSource.opened).toBe(attempt)
    }
    act(() => { FakeEventSource.last.emit('air', []) })
    expect(result.current.overlays).toEqual([])

    giveUp()
    unmount()
    act(() => { vi.advanceTimersByTime(60_000) })
    expect(FakeEventSource.opened).toBe(5)
  })

  it('leaves a dropped connection to the browser, which retries on its own', () => {
    vi.useFakeTimers()
    renderHook(() => useBroadcastChannel('rd', 'air', null))
    act(() => {
      FakeEventSource.last.emit('error')
      vi.advanceTimersByTime(60_000)
    })
    expect(FakeEventSource.opened).toBe(1)
  })

  it('the controller\'s buttons reconnect too', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useRundownLiveSets('rd'))
    giveUp() // the air one, opened last
    act(() => { vi.advanceTimersByTime(2000) })
    act(() => { FakeEventSource.last.emit('air', [title]) })
    expect([...result.current.airIds]).toEqual([1])
  })
})
