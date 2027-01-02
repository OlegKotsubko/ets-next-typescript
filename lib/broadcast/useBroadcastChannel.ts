'use client'
import { useEffect, useRef, useState } from 'react'
import { applyEvent, filterByDisplay, sortByLayer } from './liveReducer'
import { openStream } from './openStream'
import type { BroadcastEvent, Channel, OverlayPayload, StingerCue } from './types'

export function useBroadcastChannel(
  uuid: string,
  channel: Channel,
  filter: string | null,
): { overlays: OverlayPayload[]; stinger: StingerCue | null } {
  const [set, setSet] = useState<OverlayPayload[]>([])
  const [stinger, setStinger] = useState<StingerCue | null>(null)
  const ref = useRef<OverlayPayload[]>([])

  useEffect(() => {
    const apply = (e: BroadcastEvent) => {
      ref.current = applyEvent(ref.current, e)
      setSet(ref.current)
    }
    const onSet = (ev: MessageEvent) => apply({ type: channel, data: JSON.parse(ev.data) })
    return openStream(`/api/broadcast/${uuid}/stream?channel=${channel}`, (sse) => {
      sse.addEventListener('air', onSet)
      sse.addEventListener('preview', onSet)
      sse.addEventListener('hide', (ev) => apply({ type: 'hide', data: JSON.parse((ev as MessageEvent).data) }))
      sse.addEventListener('hide_all', () => apply({ type: 'hide_all' }))
      sse.addEventListener('live_update', (ev) => apply({ type: 'live_update', data: JSON.parse((ev as MessageEvent).data) }))
      // Thread-widget actions (timer start/stop/reset): stamped onto the overlay's
      // data as `command`, which the overlay component reacts to.
      sse.addEventListener('event', (ev) => apply({ type: 'event', data: JSON.parse((ev as MessageEvent).data) }))
      // The controller's global stinger: each cue is new (seq), even for the same
      // video, so StingerCanvas replays it. It arrives just before the set it covers.
      sse.addEventListener('play_mixer', (ev) => {
        const { mixer } = JSON.parse((ev as MessageEvent).data) as { mixer: string }
        setStinger((prev) => ({ src: mixer, seq: (prev?.seq ?? 0) + 1 }))
      })
    })
  }, [uuid, channel])

  return { overlays: sortByLayer(filterByDisplay(set, filter)), stinger }
}
