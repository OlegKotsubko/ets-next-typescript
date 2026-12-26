import { Box } from '@mui/material'
import { isVideo } from './mediaType'
import type { MediaKind } from './types'

export const PLACEHOLDER = {
  wide: '/placeholders/image-wide.png',
  square: '/placeholders/image-square.png',
} as const

export const SIZE = {
  wide: { width: 192, height: 108 },
  square: { width: 120, height: 120 },
} as const

export type Shape = keyof typeof SIZE

/** Small previews for tight rows (the controller's stinger picker). */
export const COMPACT_SIZE = {
  wide: { width: 96, height: 54 },
  square: { width: 56, height: 56 },
} as const

export const sizeOf = (shape: Shape, compact: boolean) => (compact ? COMPACT_SIZE[shape] : SIZE[shape])

/** A file's preview: an image, or a video thumbnail that plays while hovered. */
export function MediaPreview({
  url, kind, label, shape, compact = false,
}: { url: string; kind: MediaKind | 'any'; label: string; shape: Shape; compact?: boolean }) {
  const box = {
    ...sizeOf(shape, compact), objectFit: 'cover', borderRadius: 1, bgcolor: 'common.black', flexShrink: 0,
  } as const
  if (kind === 'video' || (kind === 'any' && isVideo(url))) {
    return (
      // First frame as the thumbnail (#t= makes Safari paint one too).
      <Box component="video"
        src={`${url}#t=0.1`}
        muted
        playsInline
        loop
        preload="metadata"
        onMouseEnter={(e) => { e.currentTarget.play().catch(() => {}) }}
        onMouseLeave={(e) => { e.currentTarget.pause() }}
        sx={box} />
    )
  }
  return (
    <Box component="img"
      src={url}
      alt={label}
      sx={box} />
  )
}
