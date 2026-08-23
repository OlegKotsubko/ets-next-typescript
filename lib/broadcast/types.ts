export type Channel = 'preview' | 'air'

// `command` is a transient thread-widget action (start/stop/reset, next, …)
// stamped onto the overlay's data by the reducer; overlays read it off `data`,
// which keeps the component contract a single `data` prop.
export type OverlayCommand = { action: string; at: number }

export type OverlayPayload = {
  id: number
  model: string
  category: string | null
  template: string | null
  layer: number
  displayFilter: string | null
  isFullscreen: boolean
  data: { widget: Record<string, unknown>; command?: OverlayCommand }
}

export type BroadcastEvent =
  | { type: 'air'; data: OverlayPayload[] }
  | { type: 'preview'; data: OverlayPayload[] }
  | { type: 'hide'; data: { id: number } }
  | { type: 'hide_all' }
  | { type: 'live_update'; data: { id: number; widget: Record<string, unknown> } }
  | { type: 'event'; data: { id: number; action: string; at: number } }
