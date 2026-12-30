'use client'
import { useEffect, useRef, useState } from 'react'
import {
  Box, Button, LinearProgress, Stack, Typography,
} from '@mui/material'
import { LibraryDialog } from './LibraryDialog'
import { MediaPreview, PLACEHOLDER, sizeOf, type Shape } from './MediaPreview'
import { useMediaUpload } from './useMediaUpload'
import type { LibraryItem, MediaKind, UploadedMeta } from './types'

const ACCEPT: Record<MediaKind | 'any', string> = { image: 'image/*', video: 'video/*', any: 'image/*,video/*' }

function fileName(url: string) {
  return url.split('/').pop() || url
}

/**
 * The one way to set an image or video in the admin: upload a file, or pick one
 * from the project's library. The value is the file's URL (or, with
 * `valueAs="id"`, a library row's id — a sponsor's video). There is no URL text
 * box. `onBusyChange` lets a form hold its Submit while a file is uploading.
 */
export function MediaField({
  projectId, label, kind, shape, value, valueAs = 'url', library, onChange, onBusyChange, error, disabled = false,
  required = false, compact = false,
}: {
  projectId: string
  label: string
  kind: MediaKind | 'any'
  shape: Shape
  value: string | number | null
  valueAs?: 'url' | 'id'
  /** Files the operator may pick instead of uploading; omit for upload only. */
  library?: LibraryItem[]
  onChange: (next: string | number | null, item?: LibraryItem | UploadedMeta) => void
  onBusyChange?: (busy: boolean) => void
  error?: string
  disabled?: boolean
  /** Marked with an asterisk; the file can be replaced but not removed. */
  required?: boolean
  /** A smaller preview, for tight rows. */
  compact?: boolean
}) {
  const {
    upload, uploading, error: uploadError, clearError,
  } = useMediaUpload(projectId)
  const [libraryOpen, setLibraryOpen] = useState(false)
  const idMode = valueAs === 'id'

  // The callbacks are read through refs: a parent usually hands a fresh function
  // each render, which must neither re-fire the busy effect (an endless render
  // loop) nor leave an upload finishing into a stale closure.
  const onChangeRef = useRef(onChange)
  const onBusyRef = useRef(onBusyChange)
  const uploadingRef = useRef(false)
  useEffect(() => {
    onChangeRef.current = onChange
    onBusyRef.current = onBusyChange
    uploadingRef.current = uploading
  })

  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    onBusyRef.current?.(uploading)
  }, [uploading])
  // Leaving mid-upload (a dialog closed) must not leave the form believing it is busy.
  useEffect(() => () => {
    if (uploadingRef.current) onBusyRef.current?.(false)
  }, [])

  const picked = idMode ? library?.find((i) => i.id === value) : undefined
  const url = idMode ? (picked?.url ?? null) : (typeof value === 'string' ? value : null)
  const hasValue = idMode ? value !== null : url !== null
  const message = uploadError ?? error

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    const meta = await upload(file)
    if (meta) onChangeRef.current(meta.url, meta)
    // Let the same file be picked again after a failure.
    input.value = ''
  }

  function pick(item: LibraryItem) {
    setLibraryOpen(false)
    clearError()
    onChange(idMode ? (item.id ?? null) : item.url, item)
  }

  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption"
        color="text.secondary">
        {required ? `${label} *` : label}
      </Typography>
      <Stack direction="row"
        spacing={2}
        alignItems="flex-start"
        sx={{ mt: 0.5 }}>
        {url ? (
          <MediaPreview url={url}
            kind={kind}
            label={label}
            shape={shape}
            compact={compact} />
        ) : (
          <Box component="img"
            src={PLACEHOLDER[shape]}
            alt={`${label} placeholder`}
            sx={{
              ...sizeOf(shape, compact), objectFit: 'cover', borderRadius: 1, flexShrink: 0,
            }} />
        )}
        <Stack spacing={1}
          alignItems="flex-start"
          sx={{ minWidth: 0 }}>
          {hasValue && (
            <Typography variant="body2"
              noWrap
              sx={{ maxWidth: 'min(260px, 100%)' }}>
              {picked?.name ?? (url ? fileName(url) : '')}
            </Typography>
          )}
          <Stack direction="row"
            spacing={1}
            flexWrap="wrap"
            useFlexGap>
            {!idMode && (
              <Button component="label"
                variant="outlined"
                size="small"
                disabled={disabled || uploading}>
                {uploading ? 'Uploading…' : (hasValue ? 'Replace' : 'Upload')}
                <input type="file"
                  hidden
                  accept={ACCEPT[kind]}
                  onChange={handleFile} />
              </Button>
            )}
            {library && (
              <Button variant="outlined"
                size="small"
                disabled={disabled || uploading}
                onClick={() => setLibraryOpen(true)}>
                {hasValue ? 'Library' : 'Choose from library'}
              </Button>
            )}
            {hasValue && !required && (
              <Button color="error"
                size="small"
                disabled={disabled || uploading}
                onClick={() => onChange(null)}>
                Remove
              </Button>
            )}
          </Stack>
        </Stack>
      </Stack>
      {uploading && <LinearProgress sx={{ mt: 1 }} />}
      {message && (
        <Typography variant="caption"
          color="error"
          sx={{ display: 'block', mt: 0.5 }}>
          {message}
        </Typography>
      )}
      {library && (
        <LibraryDialog open={libraryOpen}
          title={label}
          kind={kind}
          items={library}
          current={url}
          onPick={pick}
          onClose={() => setLibraryOpen(false)} />
      )}
    </Box>
  )
}
