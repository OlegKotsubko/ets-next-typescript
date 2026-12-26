'use client'
import { Box, Typography } from '@mui/material'
import { MediaField } from '@/components/admin/media/MediaField'

type Photo = { photoType: string; url: string }

// One square upload field per photo type; value is an array of { photoType, url }
// for the types that have a file.
export function TypedImagesField({
  projectId, photoTypes, value, onChange, onBusyChange, label = 'Images',
}: {
  projectId: string
  photoTypes: string[]
  value: Photo[]
  onChange: (next: Photo[]) => void
  onBusyChange?: (busy: boolean) => void
  label?: string
}) {
  const byType = new Map((value ?? []).map((p) => [p.photoType, p.url]))

  function setUrl(photoType: string, url: string | null) {
    const next = new Map(byType)
    if (url) next.set(photoType, url)
    else next.delete(photoType)
    onChange([...next.entries()].map(([photoType, url]) => ({ photoType, url })))
  }

  return (
    <Box>
      <Typography variant="caption"
        color="text.secondary">
        {label}
      </Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
        {photoTypes.map((pt) => (
          <MediaField key={pt}
            projectId={projectId}
            label={pt}
            kind="image"
            shape="square"
            value={byType.get(pt) ?? null}
            onChange={(url) => setUrl(pt, url as string | null)}
            onBusyChange={onBusyChange} />
        ))}
      </Box>
    </Box>
  )
}
