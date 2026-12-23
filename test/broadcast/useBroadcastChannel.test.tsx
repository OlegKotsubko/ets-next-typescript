import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useBroadcastChannel } from '@/lib/broadcast/useBroadcastChannel'

type Listener = (ev: MessageEvent) => void
class FakeEventSource {
  static last: FakeEventSource
  listeners = new Map<string, Listener[]>()
  constructor(public url: string) { FakeEventSource.last = this }
  addEventListener(type: string, cb: Listener) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), cb])
  }
  close() {}
  emit(type: string, data: unknown) {
    for (const cb of this.listeners.get(type) ?? []) cb({ data: JSON.stringify(data) } as MessageEvent)
  }
}

describe('useBroadcastChannel', () => {
  beforeEach(() => { vi.stubGlobal('EventSource', FakeEventSource) })
  afterEach(() => { vi.unstubAllGlobals() })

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
})
