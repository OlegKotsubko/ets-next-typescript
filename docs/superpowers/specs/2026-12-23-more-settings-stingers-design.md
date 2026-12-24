# More settings: stingers, cut points & backgrounds — design

**Date:** 2026-12-23 · **Scope:** pieces 1 (form) and 2 (in/out stingers + backgrounds on `/preview` + `/air`). Inner-mixer playback (piece 3) and the controller global Stinger / `play_mixer` (piece 4) are out of scope.

## Intent

Catch up with the etalon (`ets-react-poc` `AdditionalSettings.js`, `design/components/{Animation,VideoMixer,TitleBackground}`; server behaviour from `esports-titles-system-react` `core/overlays/manager.py`). Operators pick per-template stinger videos, cut points and a background bed in the rundown editor; the broadcast renderers play them.

**Non-goals:** inner-mixer playback, global Stinger, any new media entity. **Anti-goal:** a broken/missing stinger video must never keep an overlay from showing or from clearing (broadcast fails clear).

## Approaches

- **Backgrounds — A (chosen): per-overlay opt-in** via a shared `<TitleBackground>` placed inside the overlay's own animated root, as the etalon does. The bed animates with the overlay and only appears where the overlay design wants it.
- Backgrounds — B (rejected): `OverlayHost` draws the bed behind every overlay automatically. It wouldn't animate with the overlay and would fill the full canvas behind small overlays.
- Stingers: one sensible way. Handle them in `OverlayHost`, mirroring the etalon `<Animation>` wrapper.

## Design

1. **API.** `updateRundownOverlaySchema` gains `inMixer`, `outMixer`, `innerMixer`, `backgroundVideo`, `backgroundImage` (nullable strings; `''` → `null`) and `inTransitionCutPoint`, `outTransitionCutPoint` (nullable numbers ≥ 0, ms). No migration: the columns already exist.
2. **Form.** "More settings" uses the etalon layout: In Cut Point + Mixer In ▶ · Out Cut Point + Out Mixer ▶ · Inner Mixer ▶ | Background Video ▶ · Background Image ▶ · Display filter · Is fullscreen. Options come from `videosApi` (`videoType` mixer / background) and `assetsApi` (`assetType` background), each with a "none" entry. ▶ opens a dialog that plays the video or shows the image. Inner Mixer is stored only.
3. **Payload.** `OverlayPayload` gains `inMixer`, `outMixer`, `inCutPoint`, `outCutPoint` (host-level). Hide events stay `{id}`: the canvas already keeps the departing overlay's payload, so the out stinger is known client-side.
4. **Backgrounds in `data`** *(my call)*: overlay components take a single `data` prop, so the payload carries `data.background = { video, image }`. `<TitleBackground background={data.background} />` renders an absolutely positioned `<img>` and/or a muted looping `<video>`.
5. **Stingers in `OverlayHost`.** `resolveCutPoint` is ported as is (`cutPoint ?? duration/2`, capped at the duration).
   - **Show:** mount a full-screen muted autoplay webm (`position: fixed`, high z-index). Mount the overlay at the cut point, then run its enter animation. If the video errors or no metadata arrives within ~1s, show immediately.
   - **Hide:** start the exit animation and the out-stinger together, fade the overlay out at the out cut point, and remove it on `ended`. The fallback timer becomes duration + 0.5s, or the existing 2s when there's no stinger or the video fails.
6. **Overlays** *(my call)*: add `<TitleBackground>` to `general/Intro`, `general/OpeningTimer` and `general/Scoreboard` (their etalon equivalents use it), but not `general/Text`.
7. **Tests:** schema accepts and normalises the new fields; the form saves them; `resolveCutPoint`; `OverlayHost` shows without a stinger, waits for the cut point with one, and falls back on a video error.

## Left to the builder

Exact dialog styling, the metadata timeout value, and how `TitleBackground` is styled (SCSS module, no inline hex).

## Branch

`feature/more-settings-stingers`, cut from `feature/rundown-form-drop-fields` (it edits the same form).
