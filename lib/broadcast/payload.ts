import type { OverlayPayload } from './types'

type Row = {
  id: number
  model: string
  category: string | null
  template: string | null
  layer: number
  displayFilter: string | null
  isFullscreen: boolean
  inMixer: string | null
  outMixer: string | null
  inTransitionCutPoint: number | null
  outTransitionCutPoint: number | null
  backgroundVideo: string | null
  backgroundImage: string | null
  data: { widget: Record<string, unknown> }
}

// innerMixer is not sent: it is stored only until slide transitions are built.
export function toOverlayPayload(row: Row): OverlayPayload {
  const hasBackground = row.backgroundVideo !== null || row.backgroundImage !== null
  return {
    id: row.id,
    model: row.model,
    category: row.category,
    template: row.template,
    layer: row.layer,
    displayFilter: row.displayFilter,
    isFullscreen: row.isFullscreen,
    inMixer: row.inMixer,
    outMixer: row.outMixer,
    inCutPoint: row.inTransitionCutPoint,
    outCutPoint: row.outTransitionCutPoint,
    data: {
      widget: row.data?.widget ?? {},
      ...(hasBackground ? { background: { video: row.backgroundVideo, image: row.backgroundImage } } : {}),
    },
  }
}
