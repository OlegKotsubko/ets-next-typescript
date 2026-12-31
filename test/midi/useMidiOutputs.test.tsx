import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { useMidiOutputs } from '@/lib/midi/useMidiOutputs'

type FakeOutput = { id: string; name: string; state: string; send: ReturnType<typeof vi.fn> }
const output = (id: string): FakeOutput => ({ id, name: `Device ${id}`, state: 'connected', send: vi.fn() })

function stubMidi(outputs: Map<string, FakeOutput>) {
  const access = { outputs, onstatechange: null as null | (() => void) }
  vi.stubGlobal('isSecureContext', true)
  Object.defineProperty(navigator, 'requestMIDIAccess', { configurable: true, value: () => Promise.resolve(access) })
  return access
}

describe('useMidiOutputs', () => {
  beforeEach(() => { vi.stubGlobal('isSecureContext', true) })
  afterEach(() => {
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, 'requestMIDIAccess')
  })

  it('lists devices and sends a Note On with the channel in its first byte', async () => {
    const a = output('a')
    stubMidi(new Map([['a', a]]))
    const { result } = renderHook(() => useMidiOutputs())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.devices).toEqual([{ id: 'a', name: 'Device a' }])
    expect(result.current.send('a', 1, 12, 100)).toBe(true)
    expect(result.current.send('a', 16, 0, 127)).toBe(true)
    expect(a.send.mock.calls).toEqual([[[0x90, 12, 100]], [[0x9f, 0, 127]]])
  })

  it('follows devices being unplugged and plugged in', async () => {
    const a = output('a')
    const outputs = new Map([['a', a]])
    const access = stubMidi(outputs)
    const { result } = renderHook(() => useMidiOutputs())
    await waitFor(() => expect(result.current.devices).toHaveLength(1))
    a.state = 'disconnected'
    act(() => access.onstatechange?.())
    expect(result.current.devices).toEqual([])
    expect(result.current.send('a', 1, 12, 100)).toBe(false)
    expect(a.send).not.toHaveBeenCalled()
    outputs.set('b', output('b'))
    act(() => access.onstatechange?.())
    expect(result.current.devices.map((d) => d.id)).toEqual(['b'])
  })

  it('reports a note the device refused as not sent', async () => {
    const a = output('a')
    a.send.mockImplementation(() => { throw new Error('InvalidStateError') })
    stubMidi(new Map([['a', a]]))
    const { result } = renderHook(() => useMidiOutputs())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.send('a', 1, 12, 100)).toBe(false)
  })

  it('tells apart a plain-HTTP address, a browser without MIDI and a refused permission', async () => {
    const plain = renderHook(() => useMidiOutputs())
    await waitFor(() => expect(plain.result.current.status).toBe('unsupported'))
    vi.stubGlobal('isSecureContext', false)
    const insecure = renderHook(() => useMidiOutputs())
    await waitFor(() => expect(insecure.result.current.status).toBe('insecure'))
    vi.stubGlobal('isSecureContext', true)
    Object.defineProperty(navigator, 'requestMIDIAccess', { configurable: true, value: () => Promise.reject(new Error('no')) })
    const denied = renderHook(() => useMidiOutputs())
    await waitFor(() => expect(denied.result.current.status).toBe('denied'))
  })
})
