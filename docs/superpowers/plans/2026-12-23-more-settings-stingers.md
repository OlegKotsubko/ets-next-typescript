# More settings: stingers, cut points & backgrounds — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Operators set per-template in/out stingers, cut points and a background bed in the rundown editor's "More settings", and `/preview` + `/air` play them like the etalon.

**Architecture:** The seven `rundown_overlays` columns already exist. The PATCH schema accepts them, and the form edits them with option lists fetched by the page. `toOverlayPayload` adds host-level stinger fields and `data.background`. `OverlayHost` runs the in/out stinger lifecycle, and overlays opt into the bed through a shared `<TitleBackground>`.

**Tech Stack:** Next.js 16 · React 19 · Zod · MUI (admin) · SCSS modules + GSAP (broadcast) · Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-23-more-settings-stingers-design.md`

## Global Constraints

- Branch `feature/more-settings-stingers` (already checked out, cut from `feature/rundown-form-drop-fields`).
- **No migration.** The columns `in_mixer`, `out_mixer`, `inner_mixer`, `in_transition_cut_point`, `out_transition_cut_point`, `background_video` and `background_image` already exist.
- Cut points are **milliseconds**. `resolveCutPoint`: `null`/`undefined` → half the duration, otherwise `min(cutPoint, duration)`. `0` means "at once" (deliberate: the spec's `??` is used, not the etalon's falsy check).
- Broadcast fails clear: a stinger that errors or gives no metadata within **1000 ms** never blocks show or hide.
- Out-stinger removal fallback = video duration + **0.5 s**. The existing 2 s `EXIT_TIMEOUT_MS` still applies when there's no stinger or it fails.
- Stinger `<video>`: `muted autoPlay playsInline preload="auto"`, `position: fixed; inset: 0; 1920×1080`, `zIndex: 1000`.
- Overlays: `.module.scss` + CSS variables only, no MUI, no inline hex. The overlay component contract stays a single `data` prop.
- Inner Mixer is stored and edited only. No playback this pass.
- Never run `next build` (the dev server may be running). Verify with `npx vitest run`, `npx tsc --noEmit -p .` and `npx eslint <files>`.

## Review Focus

1. **A saved URL that is no longer in the tournament's list** (video deleted or renamed): the select still shows it, labelled with the URL's file name, and saving keeps it. *(Task 2 test)*
2. **The overlay is hidden while its in-stinger is still before the cut point**: it is removed at once, no out-stinger plays, and nothing is left mounted. *(Task 5 test)*
3. **A stinger URL that 404s / errors**: the overlay shows immediately on show and leaves via the normal exit on hide. *(Task 5 tests)*
4. **A cut point longer than the video**: it is capped at the video's duration, so the overlay still appears. *(Task 3 test)*
5. **A template re-taken during its out-stinger**: the out video unmounts and the overlay stays visible at full opacity. *(Task 5 test)*

---

### Task 1: API accepts the More-settings fields

**Files:**
- Modify: `db/schemas/rundown-overlays.ts` (`updateRundownOverlaySchema`)
- Modify: `store/apis/rundownOverlaysApi.ts` (`RundownOverlay` type)
- Test: `test/db/rundown-overlay-update-schema.test.ts` (create)

**Interfaces:**
- Produces: `RundownOverlay` gains `inMixer`, `outMixer`, `innerMixer`, `backgroundVideo`, `backgroundImage: string | null` and `inTransitionCutPoint`, `outTransitionCutPoint: number | null`. The PATCH body accepts the same keys.

- [ ] **Step 1: Write the failing tests**

```ts
import { updateRundownOverlaySchema as s } from '@/db/schemas/rundown-overlays'
it('accepts the media urls and cut points', () => {
  expect(s.parse({ inMixer: '/media/a.webm', inTransitionCutPoint: 500 }))
    .toEqual({ inMixer: '/media/a.webm', inTransitionCutPoint: 500 })
})
it("normalises '' to null for urls and cut points", () => {
  expect(s.parse({ outMixer: '', backgroundImage: '', outTransitionCutPoint: '' }))
    .toEqual({ outMixer: null, backgroundImage: null, outTransitionCutPoint: null })
})
it('rejects a negative cut point', () => {
  expect(s.safeParse({ inTransitionCutPoint: -1 }).success).toBe(false)
})
it('accepts an explicit null to clear', () => {
  expect(s.parse({ backgroundVideo: null })).toEqual({ backgroundVideo: null })
})
```

- [ ] **Step 2: Run** `npx vitest run test/db/rundown-overlay-update-schema.test.ts`. Expected: FAIL (the keys are stripped).
- [ ] **Step 3: Implement.** Add the seven optional keys. Use a shared `mediaUrl = z.preprocess(v => v === '' ? null : v, z.string().min(1).nullable()).optional()` and a matching `cutPoint` built on `z.coerce.number().min(0)` with the same `''` → `null` preprocessing. Add the seven fields to `RundownOverlay`. The PATCH route spreads `fields` into `set`, so it needs no change.
- [ ] **Step 4: Run** the test, then `npx vitest run test/db test/components/admin/overlays`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(rundowns): accept stinger, cut point and background fields on PATCH`

---

### Task 2: "More settings" form

**Files:**
- Create: `components/admin/overlays/MediaSelect.tsx`
- Modify: `components/admin/overlays/OverlayPropertiesForm.tsx`
- Modify: `app/(admin)/projects/[projectId]/rundowns/[rundownId]/page.tsx`
- Test: `test/components/admin/overlays/MediaSelect.test.tsx` (create), `test/components/admin/overlays/OverlayPropertiesForm.test.tsx`

**Interfaces:**
- Consumes: the `RundownOverlay` fields (Task 1); `useListVideosQuery(projectId)` → `Video[]` (`videoType: 'mixer' | 'background'`); `useListAssetsQuery(projectId)` → `Asset[]` (`assetType: 'decor' | 'background'`).
- Produces:
  - `export type MediaOption = { name: string; url: string }`
  - `export type MediaOptions = { mixers: MediaOption[]; backgroundVideos: MediaOption[]; backgroundImages: MediaOption[] }`
  - `MediaSelect({ label, value, options, kind, onChange }: { label: string; value: string | null; options: MediaOption[]; kind: 'video' | 'image'; onChange: (url: string | null) => void })`
  - `OverlayPropertiesForm` gains the prop `media: MediaOptions`. `onSave`'s patch adds all seven fields.

- [ ] **Step 1: Write the failing tests**
  - `MediaSelect`:
    - `'lists a None entry plus each option by name'`
    - `'choosing None calls onChange(null)'`
    - `'a value missing from options is still shown, labelled by its file name'`: value `'/media/old-stinger.webm'`, options `[]` → the text `old-stinger.webm` is displayed.
    - `'▶ opens a preview: <video> for kind video, <img> for kind image, with the selected url'`
    - `'▶ is disabled when the value is null'`
  - `OverlayPropertiesForm` (pass `media` fixtures and set the overlay's seven fields to `null` in the fixture):
    - `'SAVE persists only the settings'`: update the expected object to include all seven fields as `null`.
    - `'More settings saves a picked mixer and a typed cut point'`: open the accordion, type `400` in "In Cut Point", pick `Whoosh` from "Mixer In" → `onSave` is called with an object containing `{ inMixer: '/media/whoosh.webm', inTransitionCutPoint: 400 }`.
    - `'an emptied cut point saves null'`
- [ ] **Step 2: Run** `npx vitest run test/components/admin/overlays`. Expected: FAIL.
- [ ] **Step 3: Implement `MediaSelect`.**
  - Use a filled MUI `TextField select` and an `IconButton` with `PlayCircleOutlineIcon`.
  - ▶ opens a `Dialog` styled like the existing delete dialog: a `<video controls autoPlay muted>` or an `<img>` at max 800px wide.
- [ ] **Step 4: Implement the form.**
  - "More settings" gets two columns, matching the etalon `AdditionalSettings.js`:
    - **Left:** rows of `[cut point 120px | MediaSelect]` for In/Out, then Inner Mixer.
    - **Right:** Background Video, Background Image, Display filter, Is fullscreen.
  - Cut points are `type="number"` inputs held as strings and saved as `''` → `null`, else `Number`.
  - Mixers use `media.mixers`, Background Video uses `media.backgroundVideos`, Background Image uses `media.backgroundImages`.
- [ ] **Step 5: Wire the page.** Call `useListVideosQuery(projectId)` and `useListAssetsQuery(projectId)`, then build `MediaOptions` by filtering on `videoType` / `assetType === 'background'` and mapping to `{ name, url }`. Pass it as `media`.
- [ ] **Step 6: Run** the overlay tests, `npx tsc --noEmit -p .`, and `npx eslint` on the changed files. Expected: PASS, with no new lint warnings.
- [ ] **Step 7: Commit** `feat(rundowns): More settings — mixers, cut points, backgrounds with preview`

---

### Task 3: Broadcast payload carries stingers and background

**Files:**
- Create: `lib/broadcast/resolveCutPoint.ts`
- Modify: `lib/broadcast/types.ts`, `lib/broadcast/payload.ts`
- Test: `test/broadcast/resolveCutPoint.test.ts`, `test/broadcast/payload.test.ts` (create)

**Interfaces:**
- Produces:
  - `OverlayPayload` gains the optional fields `inMixer?: string | null`, `outMixer?: string | null`, `inCutPoint?: number | null` and `outCutPoint?: number | null`. Its `data` gains `background?: OverlayBackground`.
  - `export type OverlayBackground = { video: string | null; image: string | null }` in `lib/broadcast/types.ts`.
  - `resolveCutPoint(cutPoint: number | null | undefined, durationSec: number): number` returns ms.
  - `toOverlayPayload(row)`: its `Row` adds the seven columns (`innerMixer` is not sent). It sets `data.background` only when the video or the image is non-null.

- [ ] **Step 1: Write the failing tests**
  - `resolveCutPoint(null, 2) === 1000`, `resolveCutPoint(undefined, 3) === 1500`, `resolveCutPoint(400, 2) === 400`, `resolveCutPoint(5000, 2) === 2000`, `resolveCutPoint(0, 2) === 0`.
  - `toOverlayPayload`:
    - A row with `inMixer: '/m/in.webm', inTransitionCutPoint: 300, outMixer: null, backgroundImage: '/m/bg.png'` → the payload has `inMixer: '/m/in.webm', inCutPoint: 300, outMixer: null` and `data.background` equal to `{ video: null, image: '/m/bg.png' }`.
    - A row with no background → `'background' in payload.data === false`.
- [ ] **Step 2: Run** `npx vitest run test/broadcast`. Expected: FAIL.
- [ ] **Step 3: Implement.** The preview/air routes already pass the full `select()` row, so they need no change.
- [ ] **Step 4: Run** `npx vitest run test/broadcast` and `npx tsc --noEmit -p .`. Expected: PASS. The existing liveReducer tests still pass, because `live_update` spreads `o.data` and so keeps `background`.
- [ ] **Step 5: Commit** `feat(broadcast): payload carries in/out stingers, cut points and background`

---

### Task 4: `<TitleBackground>` and the overlays that use it

**Files:**
- Create: `components/broadcast/TitleBackground.tsx`, `components/broadcast/TitleBackground.module.scss`
- Modify: `overlays/general/Intro/index.tsx` + `.module.scss`, `overlays/general/Scoreboard/index.tsx` + `.module.scss`, `overlays/general/OpeningTimer/index.tsx`
- Test: `test/components/broadcast/TitleBackground.test.tsx` (create), `test/overlays/opening-timer-bed.test.tsx`

**Interfaces:**
- Consumes: `OverlayBackground` (Task 3).
- Produces: `TitleBackground({ background }: { background?: OverlayBackground })`. It renders nothing when both are null or it is undefined. It renders `<img aria-hidden>` and/or `<video muted autoPlay loop playsInline aria-hidden>`, absolutely filling the parent with `object-fit: cover`. The video sits over the image.

- [ ] **Step 1: Write the failing tests**
  - TitleBackground:
    - `'renders nothing without a background'`
    - `'renders the image'`
    - `'renders the video looping and muted'`
    - `'renders both with the video above the image'` (the DOM order is img then video)
  - OpeningTimer bed: `'a template background overrides the tournament bed'`. With the MediaProvider bed present and `data.background = { video: '/m/own.webm', image: null }`, only `/m/own.webm` is rendered as a video.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement `TitleBackground`.**
- [ ] **Step 4: Add it to the overlays.**
  - **Intro and Scoreboard:** add it as the first child of `.root`. Give `.root` `isolation: isolate`, and give the bed `z-index: -1` so it sits under the content and inside the overlay's own stacking context. Scoreboard's `position: fixed` root already acts as the containing block.
  - **OpeningTimer** *(my call)*: when `data.background` has a video or image, render `<TitleBackground>` instead of the tournament `bed`/`still`. Otherwise keep the current tournament bed. Each component's `data` type widens to include `background?: OverlayBackground`.
- [ ] **Step 5: Run** `npx vitest run test/components/broadcast test/overlays` and `npx tsc --noEmit -p .`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(overlays): per-template background bed via TitleBackground`

---

### Task 5: In/out stingers in `OverlayHost`

**Files:**
- Create: `components/broadcast/StingerVideo.tsx`
- Modify: `components/broadcast/OverlayCanvas.tsx` (`OverlayHost`)
- Test: `test/components/broadcast/OverlayCanvas.test.tsx` (add a `describe('stingers')`)

**Interfaces:**
- Consumes: the `OverlayPayload` stinger fields and `resolveCutPoint` (Task 3).
- Produces: `StingerVideo({ src, onDuration, onEnded, onFail }: { src: string; onDuration: (sec: number) => void; onEnded?: () => void; onFail: () => void })`. It calls `onFail` on `error` and when no `loadedmetadata` arrives within 1000 ms. It carries `data-testid="stinger"` and `data-src={src}`.

**Behaviour.** Tests use fake timers. Drive the video with `fireEvent.loadedMetadata` after defining `duration` on the element, `fireEvent.ended` and `fireEvent.error`.
- **No `inMixer`:** unchanged. The overlay renders and its enter animation runs on mount.
- **With `inMixer`:**
  - On show, the overlay content is **not** rendered and a stinger is.
  - After metadata (duration 2 s, `inCutPoint` null), the content appears at 1000 ms and `animationIn` runs then (not before).
  - On `ended`, the stinger unmounts.
- **`inMixer` fails** (error, or no metadata after 1000 ms): the content appears immediately.
- **Hidden before reveal:** the host is removed on the next tick, no out-stinger mounts, and `animationOut` is not called.
- **With `outMixer`, on hide:**
  - `animationOut` and the out-stinger start together.
  - At the out cut point, the host wrapper's opacity goes to 0 (a GSAP `to` with 0.1 s, or a direct style set; assert `style.opacity === '0'`).
  - It is removed on `ended`, or at duration + 500 ms if `ended` never fires. `animationOut`'s `onComplete` does **not** remove it early.
- **`outMixer` fails:** the existing exit path applies (`onComplete`, or the 2 s fallback).
- **Re-taken mid-out-stinger:** the out-stinger unmounts and the wrapper's opacity is restored to `''`.

- [ ] **Step 1: Write the failing tests**, one `it` per behaviour above, named after it.
- [ ] **Step 2: Run** `npx vitest run test/components/broadcast/OverlayCanvas.test.tsx`. Expected: the new tests FAIL and the existing ones PASS.
- [ ] **Step 3: Implement `StingerVideo`.**
- [ ] **Step 4: Implement the host lifecycle.**
  - Track a `revealed` state (initially `!overlay.inMixer`) and render `<Component>` only when revealed.
  - Call `useEnterAnimation(ref, model, { skip: leaving || !revealed })`.
  - Render the in-stinger while `inMixer` is set and it hasn't ended or failed.
  - On leave with `outMixer`: mount the out-stinger, and on duration schedule the fade and the removal fallback.
  - Clear every timer on cleanup. The existing `revert()`-on-retake path must still run.
- [ ] **Step 5: Run** `npx vitest run test/components/broadcast` and `npx tsc --noEmit -p .`. Expected: PASS, including the existing StrictMode and exit tests.
- [ ] **Step 6: Commit** `feat(broadcast): play in/out stinger mixers at their cut points`

---

### Task 6: Docs and full verification

**Files:**
- Modify: `docs/preview-air.md` ("Stingers & mixers"), `docs/titles-system.md` ("Animations & mixers"), `docs/roadmap.md`

- [ ] **Step 1: Update the docs.**
  - `in/out_mixer` + cut points and `background_*` are built: point to `OverlayHost` and `TitleBackground`.
  - Correct the inner mixer: it is a slide-transition stinger played on a `next` event, **not** a looping bed, and is stored only.
  - `play_mixer` / the controller Stinger stays on the roadmap.
- [ ] **Step 2: Run** the full suite `npx vitest run`, then `npx tsc --noEmit -p .` and `npx eslint .`. Expected: all PASS, with no new lint errors.
- [ ] **Step 3: Commit** `docs: stingers, cut points and backgrounds are built; inner mixer is a slide transition`
