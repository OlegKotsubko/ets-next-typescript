# Architecture

## What ETS does

ETS ("Esports Titles System") produces broadcast graphics — lower-thirds, scoreboards, player cards, sponsor bugs, timers, brackets — for live esports streams. An operator enters a **tournament**, builds a **rundown** of **overlays** (titles), and drives them live; OBS or vMix consumes the rundown's public browser-source URL (`/air/[rundownUuid]`), which renders the live composition on a transparent 1920×1080 canvas fed by Server-Sent Events.

> **This app is a monolith consolidation of three legacy projects.** See [Legacy provenance](#legacy-provenance) at the bottom. The data model and features below are the **real** system (the React frontend `ets-react-poc` is the authority); the runtime is a **Next.js 16 + Postgres re-platform** of it.

## High-level shape

```
                        ┌─────────────────────────────┐
                        │  Operator UI (Next.js pages)│  ←─ MUI + RTK Query
                        │  /projects/[id]/rundowns/... │
                        │  …/controller (live control) │
                        └───────────────┬─────────────┘
                                        │ fetch + mutate
                        ┌───────────────▼─────────────┐
                        │      Next.js API routes      │
                        │  /api/projects/[id]/…  (Node)│
                        └────┬───────────────────┬─────┘
                             │ Drizzle           │ broadcast event bus
                             │                   │ (in-process pub/sub, per rundown+channel)
                       ┌─────▼─────┐      ┌──────▼──────────────────────┐
                       │   Neon    │      │  SSE endpoints               │
                       │ Postgres  │      │  /api/broadcast/[rundownUuid]│
                       └───────────┘      │    /stream?channel=…         │
                                          └──────────┬───────────────┘
                                                     │ EventSource
                                  ┌──────────────────┴──────────────────┐
                          ┌───────▼────────┐                    ┌────────▼───────┐
                          │ /preview/[uuid]│                    │ /air/[uuid]    │
                          │ (browser source)│                   │ (browser source)│
                          │ transparent 1920×1080, GSAP, SCSS overlays          │
                          └────────────────┘                    └────────────────┘
                                  └──────────── shown in OBS/vMix ────────┘
```

Broadcast output is addressed by the **rundown's public UUID**: one rundown can feed several **filtered browser sources** (each overlay carries a `display_filter`, matched against the page's `?filter=N`). There is no separate display entity — see the divergence note in [preview-air.md](./preview-air.md).

## Route map

`[projectId]` identifies the **tournament**; `[rundownUuid]` is the rundown's unguessable public token (treated as a share link, not a secret). Every signed-in page shares the app header (`components/admin/layout/AppHeader.tsx`): logo → gallery, the **Data / Overlays / MIDI / Bluetooth** tabs, the current rundown (links to its editor), the tournament logo + title, and an account menu with **Log out**.

| Route | Auth | Purpose |
|---|---|---|
| `/login` | public | Email + password sign-in (session cookie). See [auth.md](./auth.md). |
| `/projects` | protected | **Tournament gallery** — the project cards and **Add project** (title, status, `overlayPacks`; everything incl. the logo is edited — and the tournament deleted — on the Data overview). |
| `/projects/[projectId]` | protected | **Workspace picker** (etalon `Navigation`) — Data · Overlays · MIDI · Bluetooth tiles; MIDI / Bluetooth inert until built. |
| `/projects/[projectId]/data` | protected | **Data overview** — the tournament's own settings form (title, status, overlay packs, logo) and links to each section. |
| `/projects/[projectId]/data/<section>` | protected | CRUD for the entities absorbed from the backoffice: Players, Teams, Talents, Sponsors, Themes, Matches, Brackets, Assets, Videos — a section sidebar, breadcrumbs, search, paging, and delete confirmation. See [data-entities.md](./data-entities.md). |
| `/projects/[projectId]/rundowns` | protected | List / create / rename / delete rundowns. |
| `/projects/[projectId]/rundowns/[rundownId]` | protected | **Overlay editor** — build the rundown's ordered overlay list, configure each. See [rundowns.md](./rundowns.md). |
| `/projects/[projectId]/rundowns/[rundownId]/controller` | protected | **Live control panel** — stage → AIR-all, per-overlay show/hide, live-update. |
| `/projects/[projectId]/midi` | — | *Not built* (header tab disabled). Map MIDI notes → overlay/event actions. See [roadmap.md](./roadmap.md). |
| `/projects/[projectId]/bluetooth` | — | *Not built* (header tab disabled). Pair BLE heart-rate straps → heart-rate overlays. |
| `/preview/[rundownUuid]` | public | Operator preview channel for a rundown. See [preview-air.md](./preview-air.md). |
| `/air/[rundownUuid]` | public | On-air channel — OBS/vMix browser source (add `?filter=N` to route by `display_filter`). |
| `/api/projects/[projectId]/...` | protected | REST endpoints, all `project_id`-scoped (broadcast publishers under `…/rundowns/[id]/broadcast/…`). |
| `/api/broadcast/[rundownUuid]/stream?channel=preview\|air` | public | SSE endpoint. |

> **Overlays = the operator-facing name for a rundown's titles.** The underlying tables are `rundowns` / `rundown_overlays`. "Title" and "overlay" are used interchangeably (see [titles-system.md](./titles-system.md)).

## Data flow at a glance

1. **Author entity data (Data section).** Players, teams, talents, sponsors, brackets/matches, themes are edited through `/api/projects/[projectId]/...` and stored in Postgres, `project_id`-scoped. See [data-entities.md](./data-entities.md), [state-management.md](./state-management.md).
2. **Build a rundown.** A rundown is an ordered list of `rundown_overlays`; each names an overlay (`model` — the kebab registry key), its `layer`/`color`/`display_filter`/`is_fullscreen`/mixers, and its operator-edited config (`data.widget`). See [rundowns.md](./rundowns.md).
3. **Drive the show (controller).** Staging an overlay publishes to the **preview** channel; taking publishes to **air**. The publisher route looks up the rundown's uuid and pushes a `preview`/`air`/`live_update`/`hide` event over the in-process bus, keyed by `(rundownUuid, channel)`. The MVP payload is `data.widget` (written back to `rundown_overlays` so edits persist); a fullscreen take with the controller's stinger on publishes `play_mixer` first; match/participant/sponsor collection is deferred.
4. **OBS receives a frame update.** The rundown's `/air` or `/preview` page subscribes via `EventSource`, filters the set by `display_filter` against its `?filter=` param, matches `model` to its overlay component, runs the GSAP in/out animation, and renders the payload.

## Cross-cutting decisions

Reused across docs; each is detailed in the file noted.

1. **Tournaments (authored in-app); overlays are global, organized by pack** ([projects-system.md](./projects-system.md), [database.md](./database.md)). A "project" **is a tournament** — the operator browses/enters it and **creates/edits/deletes** it (title, status, `overlayPacks`, logo); there is no `project_mode`/`project_label`. Overlay components are **global**, organized by **pack (a top-level `overlays/` folder = `category`) / template (widget)**; a tournament's `overlayPacks[]` selects which packs' titles it can use — no discipline, no `general` fallback.
2. **`project_id` FK isolation, enforced by URL routing** ([database.md](./database.md)). Every entity row has a `project_id` column; every entity route lives under `/api/projects/[projectId]/...`, so scoping is structural and the project id is never trusted from the request body.
3. **Overlay config is JSONB, validated at the API boundary** ([titles-system.md](./titles-system.md), [rundowns.md](./rundowns.md)). Each overlay's operator-editable fields (a **widget schema**: `input_type`, `choices`, `default`, `required`, `can_live_update`) drive the admin form and validate writes into `rundown_overlays.data.widget`. Adding/editing an overlay needs no migration.
4. **SSE, not WebSockets, for the live composition** ([preview-air.md](./preview-air.md)). One-way server→client carries `air`/`preview`/`hide`/`hide_all`/`live_update`/`event` plus `play_mixer` (the global stinger); `display_change` is deferred. WebSockets are used only for the timer and heart-rate subsystems (roadmap).
5. **The rundown is the broadcast unit** ([preview-air.md](./preview-air.md)). Output is addressed by the rundown's `uuid` (the etalon's display entity was dropped); `display_filter` + the page's `?filter=N` route overlays to specific browser sources so one rundown drives many outputs.
6. **Split UI: MUI for admin, SCSS + GSAP for overlays** ([tech-stack.md](./tech-stack.md), [titles-system.md](./titles-system.md)). Admin pages use MUI; overlay components use SCSS modules + runtime theme CSS variables, with GSAP in/out animations and video stinger mixers.

## Roadmap subsystems

Real, shipped in the etalon, staged for the monolith: **MIDI** control surfaces, **Bluetooth heart-rate**, the **WebSocket timer**, **MRI** (Marvel Rivals) proxy draft/stats streams, **ATEM camera switching** (seating), and **API-driven themes**. See [roadmap.md](./roadmap.md).

## Legacy provenance

This monolith consolidates three projects; knowing which area came from where helps when reconciling behavior:

- **`esports-titles-system-react`** (Django/DRF) — the direct ancestor of **rundowns, overlays, displays, the widget/data serializer split, SSE preview/air, MIDI, seating**.
- **`ets-react-poc`** (React 18) — the **etalon**: operator UI, the controller, the broadcast renderer (GSAP + mixers), routes, and the authoritative data shapes.
- **`react-backoffice`** (React 16) — the CRUD admin for the shared weplay microservices (**tournaments, players, teams, sponsors, talents, brackets**); those entity services are **absorbed into the monolith as local `project_id`-scoped tables**.
