'use client'
import { useState } from 'react'
import { Box, Button, Stack, Typography, LinearProgress, Link } from '@mui/material'

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function isImage(url: string): boolean {
  return /\.(png|jpe?g|gif|webp|avif|svg)(\?|#|$)/i.test(url)
}

function isVideo(url: string): boolean {
  return /\.(webm|mp4|mov|m4v|ogv)(\?|#|$)/i.test(url)
}

export type UploadedMeta = { url: string; name: string; mimeType: string; sizeBytes: number }

/**
 * Uploads the chosen file immediately and holds the resulting URL as the field's
 * value, so the surrounding entity form still submits a plain string and its Zod
 * schema is unchanged. `onUploaded` lets the form fill in sibling fields (the
 * asset's name) from the file's own metadata.
 */
export function FileField({
  label, value, onChange, onUploaded, projectId, accept = 'image/*,video/*', error,
}: {
  label: string
  value: string | null
  onChange: (_url: string) => void
  onUploaded?: (_meta: UploadedMeta) => void
  projectId: string
  accept?: string
  error?: string
}) {
  const [uploading, setUploading] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [meta, setMeta] = useState<UploadedMeta | null>(null)

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setFailure(null)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch(`/api/projects/${projectId}/uploads`, { method: 'POST', body: formData })
      const body = await res.json()
      if (!res.ok) {
        // The server's own message ("larger than 100MB", "only image and video
        // files") is the useful one — surface it rather than a generic failure.
        setFailure(body?.error ?? `upload failed (${res.status})`)
        return
      }
      setMeta(body)
      onChange(body.url)
      onUploaded?.(body)
    } catch {
      setFailure('upload failed — check the connection and try again')
    } finally {
      setUploading(false)
      // Let the same file be re-picked after a failure.
      e.target.value = ''
    }
  }

  const message = failure ?? error

  return (
    <Box>
      <Typography variant="caption"
        color="text.secondary">
        {label}
      </Typography>
      <Stack direction="row"
        spacing={2}
        alignItems="center"
        sx={{ mt: 0.5 }}>
        <Button component="label"
          variant="outlined"
          disabled={uploading}>
          {uploading ? 'Uploading…' : 'Choose file'}
          <input type="file"
            hidden
            accept={accept}
            onChange={handleChange} />
        </Button>
        {value && isImage(value) && (
          <Box component="img"
            src={value}
            alt=""
            sx={{ width: 64, height: 36, objectFit: 'cover', borderRadius: 1 }} />
        )}
        {value && isVideo(value) && (
          // First frame as the thumbnail (#t= makes Safari paint one too);
          // hovering plays it, so a stinger can be checked without leaving the form.
          <Box component="video"
            src={`${value}#t=0.1`}
            muted
            playsInline
            loop
            preload="metadata"
            onMouseEnter={(e) => { e.currentTarget.play().catch(() => {}) }}
            onMouseLeave={(e) => { e.currentTarget.pause() }}
            sx={{ width: 128, height: 72, objectFit: 'cover', borderRadius: 1, bgcolor: 'common.black', flexShrink: 0 }} />
        )}
        {value && (
          <Box sx={{ minWidth: 0 }}>
            <Link href={value}
              target="_blank"
              rel="noreferrer"
              variant="body2"
              sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {meta?.name ?? value}
            </Link>
            {meta && (
              <Typography variant="caption"
                color="text.secondary">
                {`${meta.mimeType} · ${humanSize(meta.sizeBytes)}`}
              </Typography>
            )}
          </Box>
        )}
      </Stack>
      {uploading && <LinearProgress sx={{ mt: 1 }} />}
      {message && (
        <Typography variant="caption"
          color="error"
          sx={{ display: 'block', mt: 0.5 }}>
          {message}
        </Typography>
      )}
    </Box>
  )
}
