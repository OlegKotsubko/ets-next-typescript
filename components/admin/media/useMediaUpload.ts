'use client'
import { useCallback, useState } from 'react'
import type { UploadedMeta } from './types'

/**
 * Uploads one file to the project's storage (no database row; with a null
 * `projectId`, to the shared File Management `assets/` folder) and tracks the
 * request. Resolves to the stored file's meta, or null after setting `error`
 * to the server's own reason ("larger than 100MB", "only image and video
 * files …") or a connection message.
 */
export function useMediaUpload(projectId: string | null) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const upload = useCallback(async (file: File): Promise<UploadedMeta | null> => {
    setUploading(true)
    setError(null)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch(projectId === null ? '/api/files' : `/api/projects/${projectId}/uploads`, { method: 'POST', body: formData })
      const body = await res.json()
      if (!res.ok) {
        setError(body?.error ?? `upload failed (${res.status})`)
        return null
      }
      return body as UploadedMeta
    } catch {
      setError('upload failed — check the connection and try again')
      return null
    } finally {
      setUploading(false)
    }
  }, [projectId])

  const clearError = useCallback(() => setError(null), [])

  return {
    upload, uploading, error, clearError,
  }
}
