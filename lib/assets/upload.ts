import { putObject } from '@/lib/storage'

// putObject buffers the whole file in memory before writing, so the cap is a
// memory ceiling as much as a policy one. Broadcast stingers are the large case.
export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024 // 100 MB

const ACCEPTED_PREFIXES = ['image/', 'video/'] as const

/**
 * Reduces whatever the browser reported to a single safe path segment.
 * `file.name` is attacker-controlled and lands in the storage key, so a name
 * like `../../../etc/x.png` must not be able to climb out of the media root.
 */
export function sanitizeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? ''
  const cleaned = base
    .replace(/[^\w.-]+/g, '-') // keep word chars, dot, dash
    .replace(/^[.-]+/, '') // no leading dots (hidden files, traversal fragments)
    .slice(0, 120)
  return cleaned || 'file'
}

/** Returns an error message when the file is not acceptable, otherwise null. */
export function validateUpload(file: File): string | null {
  if (file.size === 0) return 'file is empty'
  if (file.size > MAX_UPLOAD_BYTES) {
    return `file is larger than ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)}MB`
  }
  if (!ACCEPTED_PREFIXES.some((p) => file.type.startsWith(p))) {
    return 'only image and video files are accepted'
  }
  return null
}

export async function uploadAsset(projectId: string, file: File) {
  const key = `${projectId}/${crypto.randomUUID()}-${sanitizeFileName(file.name)}`
  return putObject(key, await file.arrayBuffer(), file.type)
}
