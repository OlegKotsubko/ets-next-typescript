# Roadmap

## Core — what this monolith builds

The core is everything described in the rest of the docs:

- **Authentication.** Email + password (session cookie) via better-auth; no public sign-up. Superadmins manage accounts, roles and assigned tournaments on `/users`. See [auth.md](./auth.md). *(The etalon's **guest-user** flow — a guest lands on their rundown's controller — is not built yet.)*
- **Tournaments.** `/projects` is a **tournament gallery** — browse, create, and enter (via the Data · Overlays · MIDI workspace picker); a tournament's fields (incl. logo) are also edited on its Data overview. See [projects-system.md](./projects-system.md#projects-are-tournaments).
- **Tournament workspace.** App-header tabs: **Data**, **Overlays**, **MIDI**.
- **MIDI.** A MIDI operator follows a user and sends notes to a device when that user puts titles on air. See [midi.md](./midi.md).
- **Data CRUD.** Players (+ typed photos), Teams (+ logos, roster with captain/stand-in), Talents, Sponsors, Theme, Assets, Videos — all `project_id`-scoped. Videos are **uploaded** like assets: a *Choose file* button (the name is filled from the file) and a thumbnail of the uploaded clip that plays on hover. See [data-entities.md](./data-entities.md).
- **Overlays (rundowns).** Build a rundown of overlays; reorder; delete. The editor's properties form follows the etalon: name, `layer` and `color`, then **More settings**. Its left column holds the In / Out cut points beside **Mixer In** / **Out Mixer**, plus **Inner Mixer**. Its right column holds **Background Video** / **Background Image**, then `display_filter` and `is_fullscreen`. Every media picker has a ▶ preview dialog. **Save** closes the form back to the template listing. As in the etalon, the editor has **no Fields section**: an overlay's **widget schema** fields (`input_type`/`choices`/`can_live_update`) are filled in on its controller card. See [rundowns.md](./rundowns.md), [titles-system.md](./titles-system.md).
- **Controller.** Preview → air switching with a layered composition, per-overlay hide / hide-air, live-update (only `can_live_update` fields), thread-widget actions, and the full-screen-clears-air rule. The thread's **global stinger** (a switch and a mixer picker) is the operator's choice per rundown, kept in this browser. It is sent with stage and **AIR**, and plays over the whole canvas on fullscreen takes. See [rundowns.md](./rundowns.md#the-controller-live).
- **Broadcast.** Output addressed by the **rundown's `uuid`** (there is no display entity); `/preview/[rundownUuid]` and `/air/[rundownUuid]` render a set of overlays on a transparent 1920×1080 canvas with GSAP animations, driven by SSE; `display_filter` + `?filter=N` routes one rundown to many browser sources. Built:
  - **Per-template stingers.** In/out stinger mixers with cut points: the content mounts at the in cut point, and fades out at the out cut point. A stinger that fails to load never holds the picture back.
  - **Hud model** (formerly Scoreboard). Left/right team pickers (from Data → Teams, resolved to name + logo on each take) and manual left/right scores that update live. A Hud without both teams is refused on preview/air.
  - **Roster.** A full-screen line-up of one team: logo, name and the first *Players on screen* seats (default 5) with photo, nickname and captain mark. A team without players is refused on preview/air.
  - **Background beds.** An overlay opts in with `<TitleBackground>`: Intro, OpeningTimer and Roster do; Hud is never fullscreen, so it has none.
  - **The controller's global stinger** (`play_mixer`). It covers the whole canvas and cuts to the new set at its midpoint.
  - **Interrupted takes.** A take that lands mid-animation kills that animation and fades the title out in 0.3 s. A hide during the entrance skips `animationOut` and the out-stinger. A re-take during the exit then mounts a fresh copy, which enters again.

  *(Not built yet: inner-mixer slide transitions (`inner_mixer` is stored but not played), and participant payload collection.)* See [preview-air.md](./preview-air.md).
- **Theming.** Each tournament has one theme, CSS typed in Data → Theme plus uploaded fonts, loaded by its Preview and Air pages. See [projects-system.md](./projects-system.md#theming).
- **Deployment.** A single always-on Node server (Hetzner) behind Caddy, with Neon (or self-hosted) Postgres and object-storage media. See [deployment.md](./deployment.md).

## Roadmap — real subsystems, staged for a later pass

These are **shipped features in the etalon** (`ets-react-poc`) and its Django backend, deferred from the first monolith pass but documented as intended work (source pointers in parentheses):

- **MIDI input.** D\TS already *sends* MIDI notes when titles go on air ([midi.md](./midi.md)). The other direction, a hardware controller whose pads run titles, never existed in the etalon and is only an idea. Until then an outside device can press the controller's buttons by their fixed ids ([rundowns.md](./rundowns.md)).
- **WebSocket timer.** A countdown/stopwatch synced to overlay timers over a dedicated WebSocket (start/stop/reset/resume/tick). (`ws v1/timer/`, `TimerConsumer`)
- **MRI (Marvel Rivals) live data.** The overlay connects **directly** to a proxy's draft/stats SSE streams (bypassing the ETS backend), with an operator-set **`delay` buffer** to line graphics up with delayed broadcast video; big-integer `room_id` must be preserved as a string. (`api/mri.js`, `hooks/useDraftStream`, `useMriStatsFields`)

## Dropped

Real in the etalon, but decided against for the monolith (2026-12-24):

- **Matches, brackets and seatings.** The tables, API routes, Data pages and the controller's Match panel are removed (migration `0006`). Overlays that need teams pick them in their own widget fields instead. Seating lives on the team now: the roster's order (see [data-entities.md](./data-entities.md#teams)).
- **Bluetooth heart-rate.** No section, tab or tile.
- **ATEM camera switching.** It was driven by match seatings, so it goes with them.

## Deferred entirely (not in the etalon, or explicitly out)

- Scheduled / timed transitions; transition animations between overlays.
- Multi-*channel* rundowns (independent air buses).
- Multi-user concurrent editing; roles that differ per tournament; audit log.
- Cross-instance broadcast bus (Redis / Postgres `LISTEN`) for multi-instance deploys. See [preview-air.md](./preview-air.md#caveat-single-server-pubsub).

## When the core ships

An operator can:

1. Sign in.
2. Enter a tournament from the gallery.
3. Add players, teams, talents, sponsors.
4. Build a rundown of overlays and configure them.
5. Point OBS at the rundown's `/air/<rundownUuid>`, and run the show from the controller.
