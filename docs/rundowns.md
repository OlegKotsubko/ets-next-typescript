# Rundowns (the Overlays section)

> **This is the "Overlays" workspace section.** A rundown is an operator's ordered list of **overlays** (titles) for a broadcast; the editor builds the list and the **controller** drives it live. Tables: `rundowns`, `rundown_overlays`, `rundown_overlay_data` (see [database.md](./database.md#5-rundowns--overlays--overlay-data)). The graphics themselves are the global overlay components — see [titles-system.md](./titles-system.md).

## Whose rundown it is

A rundown, with its templates, belongs to whoever created it (`rundowns.user_id`). Everyone sees and controls only their own, superadmins included, so several people can work on the same tournament at once; anyone else's answers 404. The one exception is the MIDI page, which lists the names of a sender's titles to tie notes to. Players, teams, sponsors, media and the theme are shared by the whole tournament.

Each rundown has its own Preview and Air addresses, so OBS/vMix needs one browser source **per operator's rundown**.

## Data model

Three tables (full column lists in [database.md](./database.md#5-rundowns--overlays--overlay-data)):

- **`rundowns`** — `{ id, project_id, user_id, name, image }`.
- **`rundown_overlays`** — a placed overlay instance: `model` (kebab registry key), `category`/`template`, `widget_name`, `layer` (1–7), `color` (1–7), `display_filter` (`''`|`1`–`10`), `is_fullscreen`, `has_next_button`, `order`, `preview_img`, the stinger **mixers** (`in_mixer`/`out_mixer`/`inner_mixer` + cut points), and `background_video`/`background_image`.
- **`rundown_overlay_data`** — per `(overlay, display, user)`: `{ data: { widget: {…}, …collected }, is_preview, is_air }`. The operator's edited field values live in `data.widget`; the rest is the render payload assembled server-side (participants, sponsors).

`project_id` is denormalized onto `rundown_overlays` so items can be filtered by tournament without joining through `rundowns`.

> **Current state (broadcast MVP live).** The **editor** stores authored widget values **inline** on `rundown_overlays.data.widget` (a port of the etalon's `Rundown.js` two-pane screen — left: the **Templates** listing with preview thumbnails, a color filter over the colors in use, and **drag-to-reorder** (off while filtering); right: the rundown **banner** (image, name, × back to the rundown list, **Get started** → controller; clicking it opens the *Edit rundown* dialog to rename or delete) over either the "Select your template." grid or the selected overlay's properties form. That form has name / layer / color beside the preview, then **More settings**:
  - **Left:** In / Out cut points beside **Mixer In** / **Out Mixer**, and **Inner Mixer**.
  - **Right:** **Background Video** / **Background Image**, display filter, full-screen.

  Each media picker has a ▶ preview dialog with a close button. Then come Delete (confirmed) · Cancel · **Save**. Save closes the form back to the template listing; on failure the form stays open and shows an error. **Clicking a template in the grid only opens this form** (`lib/overlays/draftOverlay.ts`): the overlay is added to the rundown by Save, and Cancel leaves nothing behind. As in the etalon there is **no Fields section**: widget values are edited on the controller card. The editor is reachable by clicking a rundown card on the rundown list (the controller is then one click away via **Get started**; the list is the etalon's card grid with **Add new rundown**, which creates "New Rundown N" and opens it here, or the "Whoops!" empty state); the header's **Overlays** tab also returns to the rundown list). The **controller** (below) is now **live** at `…/rundowns/[rundownId]/controller`: a port of the etalon's `35% 22% 43%` two-row grid — overlay listing spanning both rows (color filter, per-card widget form) / the **thread** (preview list · **HIDE / AIR** switcher · air list, spanning both rows; the etalon's Match panel is dropped) / the preview monitor over the toggleable air monitor. It has no title bar of its own: the app header shows the rundown name, which links back to the editor. Staging submits the card's current field values; **AIR** takes the whole staged set to air; edits are written back to `rundown_overlays.data.widget` (so they survive a hide → re-show). Broadcast is addressed by the **rundown's `uuid`** — there is **no** display entity to pick. Each live overlay appears in the thread as a widget card (layer, display filter, name, a × that hides it from preview — or from air + preview in the air list) carrying its declared thread-widget actions (a timer's start/stop/reset; reset is disabled while the timer runs, as in the etalon) — see [preview-air.md](./preview-air.md#thread-widget-actions-event). Publishing is fire-and-forget, so every `broadcastApi` rejection is caught by one store middleware and surfaced as a snackbar; a **404** additionally marks that overlay's card `Deleted — refresh` and disables its buttons, since a cached listing can outlive the row it points at. Live on-air state is **transient in the in-process bus**. Stinger mixers and backgrounds are built (see [preview-air.md](./preview-air.md)); the per-broadcast `rundown_overlay_data` table and inner-mixer playback remain deferred ([roadmap.md](./roadmap.md)). See [preview-air.md](./preview-air.md).

## Why overlay config is JSONB

Overlay field shapes vary wildly (a lower-third vs. a scoreboard vs. a timer), and there are hundreds of overlays. A table per overlay type would force a migration for every new overlay. Instead, each overlay declares a **widget schema** (its operator-editable fields — `input_type`, `choices`, `default`, `required`, `can_live_update`; see [titles-system.md](./titles-system.md#modelts--the-widget-schema)), and the operator's values land in `rundown_overlay_data.data.widget`, validated against that schema at the API boundary. Adding or editing an overlay needs **no migration**.

## Creating a rundown

From `/projects/[projectId]/rundowns`: **Add new rundown** → `POST /api/projects/[projectId]/rundowns` `{ name: "New Rundown N" }` (N = count + 1, as in the etalon; rename it from the editor's banner) → navigate to the editor at `/projects/[projectId]/rundowns/[rundownId]`.

## The overlay editor

At `/projects/[projectId]/rundowns/[rundownId]` the operator **builds** the rundown:

- **Add an overlay** — pick from the overlays available to the tournament's discipline plus the cross-discipline `general` set (see [projects-system.md](./projects-system.md#which-overlays-a-tournament-can-use)). Set its `widget_name`, `layer`, `color`, `display_filter`, `is_fullscreen`, and under **More settings** its mixers (`in_mixer` / `out_mixer` with cut points, `inner_mixer`) and `background_video` / `background_image`, each picked from the tournament's Videos / Assets.
- **Configure it** — a form generated from the overlay's widget schema (generic `DefaultWidget`, or one of ~50 bespoke forms via a `CustomWidgetFormSwitcher` in the etalon; React Hook Form + `zodResolver` in the monolith). As in the etalon, this form lives on the overlay's **controller card**, not in the editor. Fields flagged `can_live_update` can be changed while the overlay is on air.
- **Delete a rundown** — also deletes its templates and their files, and takes whatever it has on preview or air off, since nobody could hide it afterwards (`deleteRundowns` in `lib/access/rundown.ts`).
- **Reorder / remove** — drag to reorder (`order`), delete to remove. `POST …/rundown-overlays/reorder` `{ rundown_overlay_ids: [...] }` rewrites `order`.

## The controller (live)

At `/projects/[projectId]/rundowns/[rundownId]/controller` the operator drives the show. The etalon layout (`Controller.js`) is a scaled grid of **ControllerListing** / **ControllerThread** / **ControllerPreview** + **ControllerAir** / **ControllerMatch** / **ControllerSidebar**. The monolith ships the same grid minus the sidebar and the match panel (matches are dropped): listing (color filter + per-card widget form) · **thread** (the global **stinger** row: a switch and a mixer picker, kept per rundown in this browser and sent with stage and AIR, which plays over the whole canvas on a fullscreen take (`play_mixer`). Below it come the preview list, HIDE/AIR and the air list; the thread spans both rows) · preview over air (Air toggle, off by default). All publisher routes live under `/api/projects/[projectId]/rundowns/[id]/broadcast/` and address the bus by the rundown's uuid.

The switcher is **preview → air**, a composition of many overlays (not one-at-a-time):

| Action | Route (`…/rundowns/[id]/broadcast/…`) | Effect |
|---|---|---|
| **Stage** an overlay to preview | `POST /preview` `{ overlayId, widget? }` | Validates the submitted `widget` against the overlay model, **persists** it to `rundown_overlays.data.widget`, publishes `preview`. Field errors return as `field_mapping[]`. |
| **AIR** (take the staged set) | `POST /air_all` | Publishes the whole current **preview** snapshot to `air` at once. A set with a fullscreen title replaces air; one without is added to what is on air ([the take rule](./preview-air.md#the-full-screen-clears-air-rule-the-take)). |
| **Take** one overlay | `POST /air` `{ overlayId }` | Publishes `air` for a single overlay; a full-screen take first clears the air set. |
| **Hide** | `POST /hide` `{ overlayId, channel }` | Publishes `hide` on the named channel. |
| **Hide all** | `POST /hide_all` `{ channel }` | Clears a channel (the controller's master Hide fires this for both `air` and `preview`). |
| **Update live** while on air | `POST /live_update` `{ overlayId, widget }` | Sends only `can_live_update` fields; **persists** the merge; publishes `live_update` on both channels (merged by id). |
| **Thread-widget action** | `POST /event` `{ overlayId, action, channel }` | Fires an action the overlay **declares** in its `model.ts` (a timer's `start`/`stop`/`reset`, a listing's `next`); undeclared actions return `400`. Published only on `channel` (the thread list it was pressed in). See [preview-air.md](./preview-air.md#thread-widget-actions-event). |

Overlays carry an explicit **`layer` (1–7)** for z-order and a **`display_filter`** so a take routes only to the filtered browser sources that match (`?filter=N`). See [preview-air.md](./preview-air.md) for the SSE side and the full-screen-clears-air rule.

### Button ids for outside systems

Broadcasters bind hardware buttons to the controller page, so its buttons carry fixed DOM ids (`components/admin/controller/buttonIds.ts`). The names are the etalon's; treat them as a public contract. `{id}` is the overlay's id in this rundown.

| Button | `id` |
|---|---|
| Main **Hide** / **AIR** | `Hide_Main_Button` / `Air_Main_Button` |
| Tile: stage to preview, or hide from preview when staged | `{id}_widget-preview-button` |
| Tile: hide (air + preview), present only while on air | `{id}_widget-air-button` |
| Thread: **Start** / **Stop** (one button that switches) | `{id}_{preview\|air}_thread-widget-start-button` |
| Thread: **Reset**, **Next**, any other declared action | `{id}_{preview\|air}_thread-widget-{action}-button` |
| Thread: × (hide) | `{id}_{preview\|air}_thread-widget-hide-button` |

- An id that starts with a digit is not a valid `#id` selector: use `document.getElementById(...)` or `[id="…"]`.
- Thread buttons exist only while the title is on that channel, and a tile hidden by the colour filter is not on the page. Look a button up on each press rather than keeping a reference.
- The etalon gave the thread's × the tile's id; here it has its own, so every id is unique.

## Edit-while-on-air

Operators expect to tweak text mid-show (as in vMix/Wirecast). A field's **`can_live_update`** flag gates this: editing such a field while the overlay is on air sends a `live_update` (not a full re-take), and the on-air render merges the new `data.widget` in place without replaying the enter animation.

## Roadmap

Scheduled / timed transitions, transition animations between overlays, and multi-*channel* rundowns (independent air buses) are not in the core. **MIDI** notes sent when titles go on air have their own page: [midi.md](./midi.md).
