'use client'
import { useCallback, useEffect, useRef, useState } from 'react'

export type MidiDevice = { id: string; name: string }
export type MidiStatus = 'pending' | 'ready' | 'insecure' | 'unsupported' | 'denied'

const NOTE_ON = 0x90

/** The MIDI devices this browser can send to. Asks for permission on mount. */
export function useMidiOutputs() {
  const access = useRef<MIDIAccess | null>(null)
  const [status, setStatus] = useState<MidiStatus>('pending')
  const [devices, setDevices] = useState<MidiDevice[]>([])

  useEffect(() => {
    let left = false
    async function open(): Promise<MidiStatus> {
      if (!window.isSecureContext) return 'insecure'
      if (!navigator.requestMIDIAccess) return 'unsupported'
      try {
        const midi = await navigator.requestMIDIAccess()
        if (left) return 'ready'
        access.current = midi
        const list = () => setDevices(Array.from(midi.outputs.values())
          .filter((o) => o.state === 'connected')
          .map((o) => ({ id: o.id, name: o.name ?? o.id })))
        list()
        midi.onstatechange = list
        return 'ready'
      } catch {
        return 'denied'
      }
    }
    open().then((s) => { if (!left) setStatus(s) })
    return () => {
      left = true
      if (access.current) access.current.onstatechange = null
    }
  }, [])

  /** Sends one Note On; `channel` is 1–16. False when the device did not get it. */
  const send = useCallback((deviceId: string, channel: number, note: number, velocity: number): boolean => {
    const output = access.current?.outputs.get(deviceId)
    if (!output || output.state !== 'connected') return false
    try {
      output.send([NOTE_ON + channel - 1, note, velocity])
      return true
    } catch {
      return false
    }
  }, [])

  return { status, devices, send }
}
