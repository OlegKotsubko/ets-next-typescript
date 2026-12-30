'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Box, Typography } from '@mui/material'
import { MediaField } from '@/components/admin/media/MediaField'

type Photo = { photoType: string; url: string }

// One square upload field per photo type; value is an array of { photoType, url }
// for the types that have a file. `onBusyChange` reports whether ANY type is
// uploading.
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

  // An upload finishes long after it was started, so changes are applied to the
  // LATEST value, not the one this render saw: two uploads in flight must both land.
  const latest = useRef<Photo[]>(value ?? [])
  useEffect(() => { latest.current = value ?? [] })
  function setUrl(photoType: string, url: string | null) {
    const next = new Map(latest.current.map((p) => [p.photoType, p.url]))
    if (url) next.set(photoType, url)
    else next.delete(photoType)
    onChange([...next.entries()].map(([photoType, url]) => ({ photoType, url })))
  }

  const [busy, setBusy] = useState<Record<string, boolean>>({})
  const anyBusy = Object.values(busy).some(Boolean)
  const onBusyRef = useRef(onBusyChange)
  useEffect(() => { onBusyRef.current = onBusyChange })
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    onBusyRef.current?.(anyBusy)
  }, [anyBusy])
  const busyHandlers = useMemo(() => Object.fromEntries(photoTypes.map((pt) => [
    pt, (b: boolean) => setBusy((prev) => (!!prev[pt] === b ? prev : { ...prev, [pt]: b })),
  ])), [photoTypes])

  return (
    <Box>
      <Typography variant="caption"
        color="text.secondary">
        {label}
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(220px, 100%), 1fr))', gap: 2, mt: 1 }}>
        {photoTypes.map((pt) => (
          <MediaField key={pt}
            projectId={projectId}
            label={pt}
            kind="image"
            shape="square"
            compact
            value={byType.get(pt) ?? null}
            onChange={(url) => setUrl(pt, url as string | null)}
            onBusyChange={busyHandlers[pt]} />
        ))}
      </Box>
    </Box>
  )
}
