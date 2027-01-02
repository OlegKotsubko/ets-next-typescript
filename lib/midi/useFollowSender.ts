'use client'
import { useEffect, useRef, useState } from 'react'
import type { AirChange } from '@/lib/broadcast/airChanges'
import { openStream } from '@/lib/broadcast/openStream'

/** `lost`: the connection dropped. `refused`: the server said no (signed out, or restarting). Both are retried. */
export type FollowStatus = 'off' | 'connecting' | 'connected' | 'lost' | 'refused'

/** Hears what `sender` changes on air while it is set; null disconnects. */
export function useFollowSender(
  projectId: string,
  sender: string | null,
  onChanges: (changes: AirChange[]) => void,
): FollowStatus {
  const [status, setStatus] = useState<FollowStatus>('connecting')
  // Editing a note mid-show changes the callback; it must not drop the connection.
  const latest = useRef(onChanges)
  useEffect(() => { latest.current = onChanges }, [onChanges])

  useEffect(() => {
    if (!sender) return undefined
    const close = openStream(`/api/projects/${projectId}/midi-notes/stream?sender=${encodeURIComponent(sender)}`, (sse) => {
      sse.addEventListener('open', () => setStatus('connected'))
      sse.addEventListener('error', () => setStatus(sse.readyState === EventSource.CLOSED ? 'refused' : 'lost'))
      sse.addEventListener('changes', (ev) => latest.current(JSON.parse((ev as MessageEvent).data)))
    })
    return () => {
      close()
      setStatus('connecting')
    }
  }, [projectId, sender])

  return sender ? status : 'off'
}
