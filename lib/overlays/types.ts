import type { ComponentType } from 'react'
import type { ZodTypeAny } from 'zod'
import type { OverlaySize } from './size'
import type { FieldDescriptor } from './widget-schema'

export type OverlaySettings = {
  model: string
  preview?: Record<string, string>
  color: number // 1..7 UI tag color
  isFullscreen: boolean
  size?: OverlaySize // the title's canvas in px; omit for 1920×1080
  widgetName?: string // default operator label
  allowedParticipantType?: 'team' | 'player'
}

export type OverlayData = { widget: Record<string, unknown> } & Record<string, unknown>
export type OverlayComponent = ComponentType<{ data: OverlayData }>
// The gsap Timeline an animation returns, narrowed to what callers need: the
// renderer waits on `onComplete` to unmount a departing overlay, and reverts
// the timeline if that overlay is re-taken mid-exit.
export type OverlayTimeline = {
  eventCallback: (type: string, callback: () => void) => unknown
  revert?: () => unknown
  kill?: () => unknown
}
export type OverlayAnimation = (root: HTMLElement) => OverlayTimeline

export type CatalogEntry = {
  model: string
  category: string
  template: string
  widgetName: string
  preview?: Record<string, string>
  color: number
  isFullscreen: boolean
  size: OverlaySize
  allowedParticipantType?: 'team' | 'player'
  zodModel: ZodTypeAny
  fields: FieldDescriptor[]
  actions: readonly string[]
}
