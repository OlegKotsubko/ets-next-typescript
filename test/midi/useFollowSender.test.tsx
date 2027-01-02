import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useFollowSender } from '@/lib/midi/useFollowSender'
import { FakeEventSource } from '@/test/fixtures/fakeEventSource'

const on = [{ overlayId: 9, action: 'on' }]
const setup = (sender: string | null, onChanges = vi.fn()) => ({
  onChanges,
  ...renderHook((p: { sender: string | null; cb: typeof onChanges }) => useFollowSender('3', p.sender, p.cb), {
    initialProps: { sender, cb: onChanges },
  }),
})

describe('useFollowSender', () => {
  beforeEach(() => { FakeEventSource.opened = 0; vi.stubGlobal('EventSource', FakeEventSource) })
  afterEach(() => { vi.unstubAllGlobals() })

  it('opens nothing until there is a sender', () => {
    expect(setup(null).result.current).toBe('off')
    expect(FakeEventSource.opened).toBe(0)
  })

  it('hands over the sender\'s changes', () => {
    const { result, onChanges } = setup('ben@x')
    expect(FakeEventSource.last.url).toBe('/api/projects/3/midi-notes/stream?sender=ben%40x')
    act(() => FakeEventSource.last.emit('open'))
    expect(result.current).toBe('connected')
    act(() => FakeEventSource.last.emit('changes', on))
    expect(onChanges.mock.calls).toEqual([[on]])
  })

  it('uses the newest callback without reopening the connection', () => {
    const { rerender, onChanges } = setup('ben')
    const newer = vi.fn()
    rerender({ sender: 'ben', cb: newer })
    act(() => FakeEventSource.last.emit('changes', on))
    expect(FakeEventSource.opened).toBe(1)
    expect(onChanges).not.toHaveBeenCalled()
    expect(newer).toHaveBeenCalledTimes(1)
  })

  it('says when the connection is lost, comes back, or is refused, and keeps trying', () => {
    vi.useFakeTimers()
    const { result } = setup('ben')
    act(() => FakeEventSource.last.emit('open'))
    act(() => FakeEventSource.last.emit('error'))
    expect(result.current).toBe('lost')
    act(() => FakeEventSource.last.emit('open'))
    expect(result.current).toBe('connected')
    FakeEventSource.last.readyState = 2
    act(() => FakeEventSource.last.emit('error'))
    expect(result.current).toBe('refused')
    act(() => { vi.advanceTimersByTime(2000) })
    expect(FakeEventSource.opened).toBe(2)
    act(() => FakeEventSource.last.emit('open'))
    expect(result.current).toBe('connected')
    vi.useRealTimers()
  })

  it('stops on disconnect', () => {
    const { result, rerender, onChanges } = setup('ben')
    const source = FakeEventSource.last
    rerender({ sender: null, cb: onChanges })
    act(() => source.emit('changes', on))
    expect(onChanges).not.toHaveBeenCalled()
    expect(result.current).toBe('off')
  })
})
