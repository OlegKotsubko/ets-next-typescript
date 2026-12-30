import { z } from 'zod'

// Media lives either in object storage / a remote CDN (an absolute http(s) URL)
// or on the app's own disk under public/ (a root-relative path like
// /media/1/stinger.mp4 — what lib/storage's putObject returns). A bare
// z.string().url() rejects the second, which locks out every locally stored
// file; z.string().min(1) accepts anything, including typos that only surface
// as a missing graphic on air. This accepts exactly the two real shapes.
export const requiredMedia = (label: string) => {
  const missing = `${label} is required`
  return z.string({ required_error: missing, invalid_type_error: missing }).min(1, missing).refine(
    (v) => v.startsWith('/') || /^https?:\/\/\S+$/i.test(v),
    { message: 'must be an absolute http(s) URL or a root-relative path (/media/…)' },
  )
}

export const mediaUrl = requiredMedia('File')
