# MediaField: one upload component for every image and video

> **Status: draft, for the operator's approval (2026-12-26).** Decisions below marked "operator" were made in conversation; "my call" items are proposals.

## Why

Uploading and picking media is built three times (`FileField`, `AssetPickerField`, `MediaSelect`), and four URL fields have no upload at all: a player's photos and a team's logos are URL text boxes (`TypedImagesField`), a sponsor's logo and a talent's photo are text widgets, and a sponsor's video is a typed number. The rundown image has no editor. The operator wants one component, upload only, that can also pick from the project's library.

## Goals

- One `MediaField` for every place an image or video is set in the admin. (operator)
- Upload only: no pasting URLs. (operator)
- It can also pick a file from the project's library. (operator)
- The saved value stays a plain URL string, so Zod schemas, the delete cleanup (`lib/storage/cleanup.ts`) and the media host swap are untouched.
- The empty state uses the operator's two placeholders (`public/placeholders/image-wide.png`, `image-square.png`). (my call)

## Non-goals

- Image/video field types inside title widgets (`model.ts`). A later step. (operator)
- Registering inline uploads in the library. The library stays what the operator adds on the Data → Assets / Videos pages. (operator)
- Deleting a bucket file when a field's file is replaced (already a known gap, `docs/deployment.md` §6).

## Anti-goals

- A form that submits while an upload is still running, or saves a half-uploaded value.
- A saved library file silently dropped when its row is later deleted: a URL no longer in the list stays shown and saved (as `MediaSelect` does today).

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **Picked** | **One `MediaField` (props: `kind`, `shape`, `library`), uploads via the existing `/api/projects/[id]/uploads` route; the library is a dialog over the existing assets/videos queries.** | One place to fix. Library lists only curated rows. |
| | Same, but every upload also inserts an Assets/Videos row | Reusable everything, but the library fills with one-off files and rows need guessed names/types. Rejected by the operator. |
| | Keep three components, add upload to the URL fields | Smallest change, but keeps the duplicated upload code. Rejected. |

## Design

### The component (`components/admin/media/MediaField.tsx`)

Props: `projectId`, `kind: 'image' | 'video'`, `shape: 'wide' | 'square'`, `value: string | null`, `onChange(url | null, item?)`, `label`, `library?: LibraryItem[] | 'auto'`, `disabled`, `error`.

- **Empty:** the placeholder (wide or square), a caption with the label, buttons **Upload** and **Choose from library**.
- **Uploading:** progress bar, buttons disabled. The field reports `uploading` upward via an optional `onBusyChange(boolean)` so a form can block submit.
- **Filled:** image preview, or a video thumbnail that plays on hover (as `FileField` does now); **Replace** (upload), **Library**, **Remove**.
- **Failure:** the server's JSON `error` text, shown under the field (the `storageFailure` messages already come back as JSON).
- **Library dialog:** a thumbnail grid of this project's items of the right kind; click selects. Images come from Assets (`image/*`), videos from Videos (`useListVideosQuery`, filterable by `videoType` through the `library` prop). A saved URL not in the list is added as "(current)".
- The upload logic is a hook, `useMediaUpload(projectId)`, so `FileField`'s behaviour (and the one test file of it) moves into one place.

### Where it replaces what

| Today | New |
|---|---|
| Assets / Videos pages: `file` widget (`FileField`) | `MediaField` with `library` off (it would pick from itself); keeps `autoNameField` via the `onChange` item metadata |
| Tournament logo (`FileField` + Remove button) | `MediaField` `kind=image shape=square` |
| Players `photos`, teams `logos` (`TypedImagesField`) | one square `MediaField` per photo/logo type |
| Sponsors `logoUrl`, talents `photoUrl` (text widgets) | `MediaField` square |
| Sponsors `videoId` (typed number) | `MediaField` `kind=video`, library only (uploading would not create the `videos` row the id points at); stores the picked row's `id` from `item` |
| Overlay properties and controller stinger (`MediaSelect`) | `MediaField`, with `library` set to the right slice (mixers, background videos, background images) |
| `AssetPickerField` (unused by any entity) | deleted |
| Rundown image (no editor) | a `MediaField` in the rundown edit dialog (**builder: find where the dialog lives and whether the API already accepts `image`; `db/schemas/rundowns.ts` does**) |

### Entity widgets

`lib/entities/types.ts` `FieldDef.widget` gets `'media'` (with `kind`, `shape`, `libraryKind`), replacing `'file'` and `'asset-picker'`. `'typed-images'` stays as a widget name but renders `MediaField`s. `CrudPage` renders them.

### Backend

No new route. `/uploads` stays (returns `{ url, sizeBytes, mimeType, name }`, no row). Validation is unchanged: images and videos only, 100 MB cap. (Builder: make the accepted type follow `kind` on the client; the server keeps accepting both.)

## Tests (first, per the project's rule)

`useMediaUpload` (success, server error text, network failure); `MediaField` (empty placeholder per shape, upload sets the URL, remove clears, library pick sets the URL, a saved URL missing from the library stays, busy state); each entity form renders the field; the sponsor video stores an id; `MediaSelect` and `FileField` tests are ported, not dropped.

## Constraints

No `.env` access; no `next build` while dev runs; no `db:migrate` (no schema change here).

## Left to the builder

Placeholder rendering size and the library dialog's grid sizes; progress display (indeterminate is fine); where the rundown image editor goes.
