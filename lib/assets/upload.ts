import { putObject } from '@/lib/storage'
import { StorageConfigError } from '@/lib/storage/errors'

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

// What the operator is told about a failure the bucket itself reported. Fixed
// text, chosen by the SDK's error name: the SDK's own message can carry request
// ids and hostnames, which have no business in a browser.
const BUCKET_REASONS: Record<string, string> = {
  AccessDenied: 'access denied — check the API token and that it covers this bucket',
  InvalidAccessKeyId: 'the access key ID is not valid',
  SignatureDoesNotMatch: 'the secret access key is not valid',
  NoSuchBucket: 'the bucket does not exist — check S3_BUCKET',
}

/**
 * A failed storage write as JSON the upload form can show. Without it a thrown
 * error is a bare 500, the form's `res.json()` throws, and the operator sees
 * "check the connection" for what is really a bucket setting.
 *
 * Shown: our own StorageConfigError (variable names only) and a fixed
 * explanation for known bucket errors. Anything else is generic. The full
 * error goes to the server log under a short reference the message repeats.
 */
export function storageFailure(err: unknown): Response {
  const ref = crypto.randomUUID().slice(0, 8)
  console.error(`[upload] storage write failed (ref ${ref}):`, err)
  let reason = 'storage is unavailable or misconfigured'
  if (err instanceof StorageConfigError) reason = err.message
  else if (err instanceof Error && Object.hasOwn(BUCKET_REASONS, err.name)) reason = BUCKET_REASONS[err.name]
  return Response.json({ error: `storage failed: ${reason} (ref ${ref})` }, { status: 500 })
}

// Stores a file under `<folder>/<uuid>-<safe-name>` in the bucket (or public/media
// locally). `folder` is a project id for tournament media, or `assets` for the
// shared File Management folder.
export async function uploadToFolder(folder: string, file: File) {
  const key = `${folder}/${crypto.randomUUID()}-${sanitizeFileName(file.name)}`
  return putObject(key, await file.arrayBuffer(), file.type)
}

export async function uploadAsset(projectId: string, file: File) {
  return uploadToFolder(projectId, file)
}

// The shared, app-wide folder behind the header's File Management dialog.
export const SHARED_ASSETS_FOLDER = 'assets'
