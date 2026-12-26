export type MediaKind = 'image' | 'video'

/** One file in a project's library (a Data → Assets or Videos row). `id` is absent for ad-hoc options. */
export type LibraryItem = { id?: number; name: string; url: string }

export type UploadedMeta = { url: string; name: string; mimeType: string; sizeBytes: number }

/** A pickable file in an overlay's media pickers (no row id needed). */
export type MediaOption = LibraryItem
export type MediaOptions = {
  mixers: MediaOption[]
  backgroundVideos: MediaOption[]
  backgroundImages: MediaOption[]
}
