import type { RundownOverlay } from '@/store/apis/rundownOverlaysApi'
import type { CatalogEntry } from './types'

/** What the form shows for a picked template before Save puts it in the rundown. */
export function draftOverlay(entry: CatalogEntry): RundownOverlay {
  return {
    id: 0,
    rundownId: 0,
    projectId: 0,
    model: entry.model,
    category: entry.category,
    template: entry.template,
    widgetName: entry.widgetName,
    layer: 1,
    color: 1,
    displayFilter: null,
    previewImg: entry.preview?.default ?? null,
    isFullscreen: entry.isFullscreen,
    hasNextButton: false,
    order: 0,
    inMixer: null,
    outMixer: null,
    innerMixer: null,
    inTransitionCutPoint: null,
    outTransitionCutPoint: null,
    backgroundVideo: null,
    backgroundImage: null,
    data: { widget: {} },
  }
}
