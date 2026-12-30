import { Box } from '@mui/material'
import { isVideo } from '@/components/admin/media/mediaType'
import { PLACEHOLDER } from '@/components/admin/media/MediaPreview'
import type { ListImage } from '@/lib/entities/types'

const HEIGHT = 40
const RATIO = { square: 1, wide: 16 / 9 } as const
export const IMAGE_CELL_WIDTH = { square: HEIGHT, wide: Math.round(HEIGHT * RATIO.wide) } as const

/** A record's picture beside its name, in a table or a picker. Decorative (empty alt): the name says it. */
export function ImageCell({ url, shape, fit = 'cover', height = HEIGHT }: {
  url: string | null
  shape: ListImage<unknown>['shape']
  fit?: ListImage<unknown>['fit']
  height?: number
}) {
  const sx = {
    display: 'block',
    flexShrink: 0,
    width: Math.round(height * RATIO[shape]),
    height,
    borderRadius: 1,
    objectFit: url ? fit : 'cover',
  } as const
  if (url && isVideo(url)) {
    // First frame as the thumbnail (#t= makes Safari paint one too).
    return <Box component="video"
      src={`${url}#t=0.1`}
      muted
      playsInline
      preload="metadata"
      aria-hidden
      sx={sx} />
  }
  return <Box component="img"
    src={url ?? PLACEHOLDER[shape]}
    alt=""
    loading="lazy"
    sx={sx} />
}
