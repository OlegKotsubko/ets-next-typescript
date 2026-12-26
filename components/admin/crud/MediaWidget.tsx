'use client'
import { useCallback } from 'react'
import { MediaField } from '@/components/admin/media/MediaField'
import { useProjectLibrary } from '@/components/admin/media/useProjectLibrary'
import type { FieldDef } from '@/lib/entities/types'
import type { LibraryItem, UploadedMeta } from '@/components/admin/media/types'

/** A 'media' entity field as a MediaField, with the project's library when the field asks for one. */
export function MediaWidget({
  projectId, field, value, onChange, onBusyChange, error,
}: {
  projectId: string
  field: FieldDef
  value: string | number | null
  onChange: (next: string | number | null, item?: LibraryItem | UploadedMeta) => void
  onBusyChange: (name: string, busy: boolean) => void
  error?: string
}) {
  const source = field.library?.source
  const items = useProjectLibrary(projectId, source === 'videos' ? 'video' : 'image', {
    assetType: field.library?.assetType, videoType: field.library?.videoType, skip: !field.library,
  })
  const busy = useCallback((b: boolean) => onBusyChange(field.name, b), [onBusyChange, field.name])

  return (
    <MediaField projectId={projectId}
      label={field.label}
      kind={field.mediaKind ?? 'any'}
      shape={field.shape ?? 'wide'}
      value={value}
      valueAs={field.valueAs}
      library={field.library ? items : undefined}
      removable={!field.required}
      onChange={onChange}
      onBusyChange={busy}
      error={error} />
  )
}
