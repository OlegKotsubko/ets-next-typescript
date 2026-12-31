'use client'
import { useCallback, useMemo, useSyncExternalStore } from 'react'

/** Whom to follow and where to send, kept in this browser for each tournament. */
export type MidiChoice = { sender: string; deviceId: string; channel: number }

const NONE: MidiChoice = { sender: '', deviceId: '', channel: 1 }
const CHANGE_EVENT = 'ets:midi-choice'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function parse(raw: string | null): MidiChoice {
  if (!raw) return NONE
  try {
    const v = JSON.parse(raw) as Partial<MidiChoice>
    return {
      sender: typeof v.sender === 'string' ? v.sender : NONE.sender,
      deviceId: typeof v.deviceId === 'string' ? v.deviceId : NONE.deviceId,
      channel: Number.isInteger(v.channel) && v.channel! >= 1 && v.channel! <= 16 ? v.channel! : NONE.channel,
    }
  } catch {
    return NONE
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => window.removeEventListener(CHANGE_EVENT, onChange)
}

export function useMidiChoice(projectId: string): [MidiChoice, (patch: Partial<MidiChoice>) => void] {
  const key = `ets.midi.${projectId}`
  const raw = useSyncExternalStore(subscribe, () => read(key), () => null)
  const choice = useMemo(() => parse(raw), [raw])
  const update = useCallback((patch: Partial<MidiChoice>) => {
    try {
      localStorage.setItem(key, JSON.stringify({ ...parse(read(key)), ...patch }))
    } catch {
      // Storage unavailable (private window): the choice cannot be made.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT))
  }, [key])
  return [choice, update]
}
