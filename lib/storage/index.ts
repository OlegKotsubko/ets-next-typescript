// Storage abstraction — where uploaded media lands. The DB stores only the
// returned URL.
//
// - All five variables below set → Cloudflare R2 (S3 API). The saved URL is the
//   bucket's public address, so dev and prod read the same file.
// - None set → public/media on this machine (tests, offline work).
// - Only some set → an error naming the rest. Never a silent local fallback:
//   a row saved as /media/… from a half-configured machine is exactly the
//   "file exists only on my laptop" problem this module exists to end.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join, dirname, normalize, sep } from 'node:path'
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { StorageConfigError } from './errors'

export type StoredObject = { url: string; sizeBytes: number }

const VARIABLES = [
  'S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'MEDIA_PUBLIC_URL',
] as const

type StorageConfig = {
  endpoint: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
  publicUrl: string
}

// The dashboard shows the S3 address with the bucket name on the end
// (…r2.cloudflarestorage.com/ets-media). Used as the endpoint, the SDK puts
// that path in front of every key, so files land in a folder the public
// address does not serve. Refuse it rather than store files in the wrong place.
function checkEndpoint(endpoint: string): void {
  let path: string
  try {
    path = new URL(endpoint).pathname
  } catch {
    throw new StorageConfigError(`S3_ENDPOINT is not a URL: "${endpoint}"`)
  }
  if (path !== '/') {
    throw new StorageConfigError(
      `S3_ENDPOINT must not include a path (found "${path}"): use just the origin, `
      + 'https://<account-id>.r2.cloudflarestorage.com — the bucket name goes in S3_BUCKET.',
    )
  }
}

function readConfig(): StorageConfig | null {
  const set = VARIABLES.filter((name) => Boolean(process.env[name]))
  if (set.length === 0) return null
  if (set.length < VARIABLES.length) {
    const missing = VARIABLES.filter((name) => !process.env[name])
    throw new StorageConfigError(`Media storage is partly configured; missing: ${missing.join(', ')}`)
  }
  checkEndpoint(process.env.S3_ENDPOINT!)
  return {
    endpoint: process.env.S3_ENDPOINT!,
    bucket: process.env.S3_BUCKET!,
    accessKeyId: process.env.S3_ACCESS_KEY_ID!,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    publicUrl: process.env.MEDIA_PUBLIC_URL!.replace(/\/+$/, ''),
  }
}

let client: S3Client | undefined
function s3(config: StorageConfig): S3Client {
  client ??= new S3Client({
    region: 'auto', // required by the SDK, not used by R2
    endpoint: config.endpoint,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  })
  return client
}

/** True for an address inside OUR bucket (under MEDIA_PUBLIC_URL); false when no bucket is configured. */
export function isBucketUrl(url: string): boolean {
  const config = readConfig()
  const prefix = config ? `${config.publicUrl}/` : null
  return prefix !== null && url.startsWith(prefix) && url.length > prefix.length
}

/**
 * True for a file in this folder of our bucket. An address that is not in its
 * plain form (`..`, encoded dots, backslashes) is in no folder.
 */
export function isInBucketFolder(url: string, folder: string): boolean {
  const config = readConfig()
  if (!config || !isBucketUrl(url) || !URL.canParse(url) || new URL(url).href !== url) return false
  return url.startsWith(`${config.publicUrl}/${folder}/`)
}

/** Deletes the bucket object behind one of our public addresses; false (and no call) for anything else. */
export async function deleteObjectByUrl(url: string): Promise<boolean> {
  const config = readConfig()
  if (!config || !isBucketUrl(url)) return false
  const key = url.slice(config.publicUrl.length + 1)
  await s3(config).send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }))
  return true
}

/**
 * The bytes behind an address `putObject` returned: our bucket, or public/media
 * on this machine. Null for any other address — this never fetches a URL.
 */
export async function readObject(url: string): Promise<Uint8Array | null> {
  const config = readConfig()
  if (config && isBucketUrl(url)) {
    const key = url.slice(config.publicUrl.length + 1)
    const res = await s3(config).send(new GetObjectCommand({ Bucket: config.bucket, Key: key }))
    return res.Body ? res.Body.transformToByteArray() : null
  }
  const root = join(process.cwd(), 'public', 'media') + sep
  const abs = normalize(join(process.cwd(), 'public', url))
  if (!url.startsWith('/media/') || !abs.startsWith(root)) return null
  return new Uint8Array(await readFile(abs))
}

// Types a browser only ever shows. Anything else (SVG, other XML) may carry scripts.
const SCRIPT_FREE_RE = /^(image\/(png|jpeg|gif|webp|avif)|(video|font)\/[\w.-]+)$/

let warnedLocal = false

export async function putObject(key: string, bytes: ArrayBuffer, mimeType: string): Promise<StoredObject> {
  const config = readConfig()
  if (config) {
    await s3(config).send(new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: new Uint8Array(bytes),
      ContentType: mimeType,
      // Pages still show it as an image; opened on its own it is downloaded.
      ...(SCRIPT_FREE_RE.test(mimeType) ? {} : { ContentDisposition: 'attachment' }),
      // Keys carry a random UUID, so a key's content never changes.
      CacheControl: 'public, max-age=31536000, immutable',
    }))
    return { url: `${config.publicUrl}/${key}`, sizeBytes: bytes.byteLength }
  }

  if (!warnedLocal) {
    warnedLocal = true
    console.warn('[storage] No bucket configured — writing uploads to public/media on this machine only.')
  }
  const rel = join('media', key)
  const abs = join(process.cwd(), 'public', rel)
  await mkdir(dirname(abs), { recursive: true })
  await writeFile(abs, Buffer.from(bytes))
  return { url: `/${rel}`, sizeBytes: bytes.byteLength }
}
