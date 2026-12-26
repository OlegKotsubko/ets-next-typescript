import { Box } from '@mui/material'
import { PLACEHOLDER } from '@/components/admin/media/MediaPreview'

// An overlay's thumbnail (settings.ts `preview`); the wide placeholder image
// when it has none.
export function OverlayThumbnail({
  src, label, width = 128, height = 72,
}: {
  src?: string | null
  label: string
  width?: number
  height?: number
}) {
  return (
    <Box component="img"
      src={src || PLACEHOLDER.wide}
      alt={label}
      sx={{
        width, height, objectFit: src ? 'cover' : 'contain', borderRadius: 1, display: 'block',
      }} />
  )
}
