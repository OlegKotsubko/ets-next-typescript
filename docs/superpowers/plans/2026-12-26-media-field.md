# MediaField Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One `MediaField` (upload, or pick from the project's library) replaces every image/video URL field, upload widget and media select in the admin.

**Architecture:** A shared upload hook and a library hook feed one `MediaField` component plus a library dialog. The saved value stays a plain URL string (a library row's `id` only for the sponsor video), so Zod schemas, `lib/storage/cleanup.ts` and the host swap are untouched. The entity forms (`CrudPage`) get one `'media'` widget; the overlay-properties form and controller use the same component.

**Tech stack:** React 19, MUI, RTK Query (`useListAssetsQuery`, `useListVideosQuery`), react-hook-form, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-26-media-field-design.md`

## Global constraints

- Upload only: no pasting URLs anywhere. Inline uploads are NOT added to the library (operator decision).
- Upload goes to the existing `POST /api/projects/[projectId]/uploads` (returns `{ url, sizeBytes, mimeType, name }`; errors are `{ error }` JSON). No new route.
- Placeholders: `/placeholders/image-wide.png` (`shape="wide"`), `/placeholders/image-square.png` (`shape="square"`). Already in `public/placeholders/`.
- `.env` is never read or edited. No `next build` while `next dev` runs. No `db:migrate` (no schema change).
- Production code only after a test that failed first. ESLint max line 140. Components follow the repo style: `<Box component="img" …>` props one per line.
- Run `npx vitest run`, `npx tsc --noEmit`, `npx eslint components app lib test` before each commit.

## Review Focus

- A saved URL whose library row was deleted stays shown and saved (library dialog lists it as "(current)").
- A form must not submit while an upload runs (`onBusyChange` blocks the form's submit).
- A rejected upload leaves the field's value unchanged and shows the server's message.
- The same file can be picked again after a failure.
- The sponsor video stores a video `id`, and shows the picked video's preview when editing a saved sponsor.
- Removing a rundown image or logo saves `null` and the API accepts it.

## Tasks

### Task 1: Upload and library hooks

**Files:**
- Create: `components/admin/media/types.ts`, `components/admin/media/useMediaUpload.ts`, `components/admin/media/useProjectLibrary.ts`
- Test: `test/components/admin/media/useMediaUpload.test.tsx`, `test/components/admin/media/useProjectLibrary.test.tsx`

**Interfaces:**
- Produces:
  - `type MediaKind = 'image' | 'video'`
  - `type LibraryItem = { id?: number; name: string; url: string }`
  - `type UploadedMeta = { url: string; name: string; mimeType: string; sizeBytes: number }`
  - `useMediaUpload(projectId: string): { upload(file: File): Promise<UploadedMeta | null>; uploading: boolean; error: string | null; clearError(): void }`. Returns `null` on failure and sets `error` to the server's `error` text, `upload failed (<status>)`, or `upload failed — check the connection and try again` (network failure).
  - `useProjectLibrary(projectId: string, kind: MediaKind, opts?: { videoType?: 'mixer' | 'background'; assetType?: 'decor' | 'background' }): LibraryItem[]` — images from `useListAssetsQuery` (those whose `mimeType` starts `image/`, or whose url matches an image extension when `mimeType` is null), videos from `useListVideosQuery`; filtered by `opts`; mapped to `{ id, name, url }`.

- [ ] **Step 1: Write failing tests.** `useMediaUpload` (renderHook, stubbed `fetch`): success returns the meta and clears a previous error; a 400 `{ error: 'only image and video files are accepted' }` returns `null` with that message; a thrown fetch sets the connection message; `uploading` is true while pending. `useProjectLibrary` (mock the two api modules like `test/components/admin/overlays/*` do): `kind="image"` returns only image assets, `kind="video"` with `videoType: 'mixer'` returns only mixer videos.
- [ ] **Step 2: Run, expect FAIL** (`npx vitest run test/components/admin/media`): modules not found.
- [ ] **Step 3: Implement** the three files. Move the fetch/JSON/error logic out of `components/admin/crud/FileField.tsx` (same messages) into `useMediaUpload`.
- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `feat(media): shared upload and library hooks`.

### Task 2: LibraryDialog and MediaField

**Files:**
- Create: `components/admin/media/LibraryDialog.tsx`, `components/admin/media/MediaField.tsx`
- Test: `test/components/admin/media/MediaField.test.tsx`

**Interfaces:**
- Consumes: Task 1 types and `useMediaUpload`.
- Produces:
  - `LibraryDialog({ open, kind, items, current, onPick(item: LibraryItem), onClose })`: a thumbnail grid (image `<img>` or video thumbnail), each tile a button named by the item's `name`; a `current` URL absent from `items` is appended as `{ name: '<file name> (current)', url: current }`.
  - `MediaField` props: `{ projectId: string; label: string; kind: MediaKind | 'any'; shape: 'wide' | 'square'; value: string | number | null; valueAs?: 'url' | 'id'; library?: LibraryItem[]; onChange(next: string | number | null, item?: LibraryItem | UploadedMeta): void; onBusyChange?(busy: boolean): void; error?: string; disabled?: boolean }`.
  - Behaviour: empty → the shape's placeholder + **Upload** and (when `library` is given) **Choose from library**; uploading → disabled buttons + `LinearProgress`, `onBusyChange(true/false)`; filled → image preview, or a video thumbnail that plays on hover; **Replace** (upload), **Library**, **Remove** (`onChange(null)`). `valueAs: 'id'` (the sponsor video): `value` is a library row id, the preview/name come from the matching `library` item, `onChange` emits the item's `id`, and **Upload** is hidden.
  - The file input's `accept` follows `kind` (`image/*` or `video/*`).

- [ ] **Step 1: Write failing tests** (`MediaField.test.tsx`, stubbed `fetch`): wide and square empty states render the matching placeholder `src`; picking a file calls `onChange('<url>', meta)` and shows no URL text box anywhere; a rejected upload shows the server message and does not call `onChange`; re-picking the same file after a failure works (`input.value` reset); **Remove** calls `onChange(null)`; with `library`, opening the dialog and clicking an item calls `onChange(item.url, item)`; a saved `value` missing from `library` appears in the dialog as "(current)"; no `library` prop → no **Choose from library** button; `valueAs: 'id'` shows the matching item's preview and emits the id and has no **Upload**; `onBusyChange` is called `true` then `false` around an upload.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** both components. Reuse the image/video detection helpers from `FileField.tsx` (`isImage`, `isVideo`) by moving them into `components/admin/media/mediaType.ts`.
- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `feat(media): MediaField and library dialog`.

### Task 3: Entity forms use MediaField

**Files:**
- Modify: `lib/entities/types.ts`, `lib/entities/assets.ts`, `lib/entities/videos.ts`, `lib/entities/sponsors.ts`, `lib/entities/talents.ts`, `components/admin/crud/CrudPage.tsx`, `components/admin/crud/TypedImagesField.tsx`
- Test: `test/components/admin/crud/CrudPage.test.tsx` (extend), `test/components/admin/crud/TypedImagesField.test.tsx` (new)

**Interfaces:**
- Consumes: `MediaField`, `useProjectLibrary`.
- Produces: `FieldDef.widget` gains `'media'` and loses `'file'` and `'asset-picker'`; new optional `FieldDef` members `mediaKind?: MediaKind`, `shape?: 'wide' | 'square'`, `library?: false | { source: 'assets' | 'videos'; videoType?: …; assetType?: … }` (default: no library), `valueAs?: 'url' | 'id'`. `autoNameField` stays (filled from the uploaded meta's `name`).
- `TypedImagesField({ projectId, photoTypes, value, onChange, label })` renders one square `MediaField` (no library) per type; a type with no value is omitted from the array, as now.
- Entity definitions: the Assets page holds both images and videos, so `FieldDef.mediaKind` is `MediaKind | 'any'`; `'any'` accepts `image/*,video/*` and previews by the stored file's type (`MediaField.kind` takes the same `'any'`). Assets `url` → `{ widget: 'media', mediaKind: 'any', shape: 'wide', autoNameField: 'name' }`; videos `url` → `mediaKind: 'video'`; sponsors `logoUrl` → image/square, `videoId` → `{ mediaKind: 'video', shape: 'wide', library: { source: 'videos' }, valueAs: 'id' }`; talents `photoUrl` → image/square.

- [ ] **Step 1: Write failing tests.** `CrudPage.test`: the Sponsors form has no "Logo URL" text box, shows a **Upload** in the logo field, and a "Video" field with **Choose from library** and no **Upload**; the Assets form still auto-fills `name` after an upload. `TypedImagesField.test`: three types render three fields; an upload sets that type's `{ photoType, url }`; Remove drops it.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** In `CrudPage`, one `field.widget === 'media'` branch renders `MediaField` (library from `useProjectLibrary` when `field.library`); pass `onBusyChange` to a local `busyCount` state that disables the dialog's submit button; remove the `'file'` and `'asset-picker'` branches; pass `projectId` to `TypedImagesField`. Sponsor `videoId` saved as a number (react-hook-form value is the id).
- [ ] **Step 4: Run the CRUD tests and the whole suite, expect PASS.**
- [ ] **Step 5: Commit** `feat(media): data forms use MediaField`.

### Task 4: Tournament logo and rundown image

**Files:**
- Modify: `components/admin/projects/TournamentSettingsForm.tsx`, `components/admin/overlays/RundownOverlayHeader.tsx`, `db/schemas/rundowns.ts`
- Test: `test/components/admin/projects/TournamentSettingsForm.test.tsx` (adjust), `test/components/admin/overlays/RundownOverlayHeader.test.tsx` (new), `test/app/api/rundowns.test.ts` (extend)

**Interfaces:**
- Produces: `updateRundownSchema` accepts `image: null` (so a rundown image can be removed); `createRundownSchema` unchanged. The tournament form's logo uses `MediaField` (`image`, `square`, no library) and keeps the "Remove" behaviour via `onChange(null)`; the rundown edit dialog gets a `MediaField` (`image`, `square`) that saves `{ name, image }`.

- [ ] **Step 1: Write failing tests.** `rundowns.test` (API): PATCH `{ image: null }` returns 200 and the row's `image` is `null`. `RundownOverlayHeader.test`: opening the edit dialog shows an image field; after an upload, **Save** calls the update mutation with `{ name, image: '<url>' }`; Save is disabled while uploading. `TournamentSettingsForm.test`: the logo field shows an **Upload** button and **Remove** sets `logoUrl` to `null` (adjust the existing assertions that looked for the old "Choose file" button).
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** In `db/schemas/rundowns.ts` make `image` in the update schema `mediaUrl.nullable().optional()` (leave create as is).
- [ ] **Step 4: Run, expect PASS.** Also confirm that deleting a rundown image cleans its bucket file (`createCrudHandlers` is generic; no change expected — verify by reading `test/app/api/media-delete.test.ts`).
- [ ] **Step 5: Commit** `feat(media): logo and rundown image use MediaField`.

### Task 5: Overlay properties and controller stinger

**Files:**
- Modify: `components/admin/overlays/OverlayPropertiesForm.tsx`, `components/admin/controller/ControllerThread.tsx`, `app/(admin)/projects/[projectId]/rundowns/[rundownId]/page.tsx` (pass `projectId` down if the form lacks it)
- Test: `test/components/admin/overlays/OverlayPropertiesForm.test.tsx`, `test/components/admin/controller/ControllerThread.test.tsx` (adjust)

**Interfaces:**
- Consumes: `MediaField` with `library` taken from the existing `MediaOptions` / `mixers` props (mapped to `LibraryItem[]`, no ids).
- Produces: `OverlayPropertiesForm` and `ControllerThread` take `projectId: string` (the latter already does); the five pickers (Mixer In/Out/Inner, Background video/image) and the "Stinger video" are `MediaField`s: `kind` video or image, `shape="wide"`, uploads allowed.

- [ ] **Step 1: Update the failing tests.** The two existing tests that open the old combobox (`getByRole('combobox', { name: 'Mixer In' })`, `'Stinger video'`) now click **Choose from library** inside the field labelled the same, pick "Whoosh", and expect the same saved url; add one test that an uploaded stinger is saved as the picked field's value.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** Replace each `MediaSelect` with `MediaField` (label unchanged; the controller's stinger keeps `disabled={!setting.enabled}`); thread `projectId` into `OverlayPropertiesForm` from the rundown page.
- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `feat(media): stinger and background pickers use MediaField`.

### Task 6: Remove the old components, docs, final checks

**Files:**
- Delete: `components/admin/crud/FileField.tsx`, `components/admin/crud/AssetPickerField.tsx`, `components/admin/overlays/MediaSelect.tsx` and their tests (`FileField.test.tsx`, `AssetPickerField.test.tsx`, `MediaSelect.test.tsx`)
- Modify: `docs/data-entities.md`, `docs/branding.md` (placeholders), `CLAUDE.md` (one line), imports of `MediaOption`/`MediaOptions` (move the types to `components/admin/media/types.ts` before deleting `MediaSelect.tsx`)

- [ ] **Step 1: Write a failing guard test** (`test/components/admin/media/no-old-media-widgets.test.ts`): no file under `components/` or `app/` references `FileField`, `AssetPickerField`, `MediaSelect`, or `widget: 'file'`, `'asset-picker'`.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Delete, retarget imports, update docs.** Every behaviour the three deleted test files covered must already be covered by Tasks 1-5 tests; if one is not, port that test first.
- [ ] **Step 4: Run** the full `npx vitest run`, `npx tsc --noEmit`, `npx eslint components app lib test`: all green.
- [ ] **Step 5: Commit** `refactor(media): remove FileField, AssetPickerField and MediaSelect`.
- [ ] **Step 6: Operator check** (manual, after restarting dev): upload a team logo, a sponsor logo and video pick, the tournament logo, a rundown image, a stinger; each shows a preview and survives a reload; the placeholders show when empty.
