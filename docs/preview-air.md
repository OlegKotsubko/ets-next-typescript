# Preview & Air (the broadcast output)

`/preview/[rundownUuid]` and `/air/[rundownUuid]` are the **broadcast-output pages** — what OBS/vMix load as browser sources. They render a **transparent 1920×1080 canvas**, are **unauthenticated** (the rundown UUID is the token), and are driven entirely by **Server-Sent Events** — never a `data` prop, never Redux on the page. The canvas is **never responsive**: each title is positioned against a box of its own size (`contain: layout` in `OverlayCanvas`), not the window, and a smaller window crops it. That size is 1920×1080 unless the title's `settings.ts` declares `size`; the controller's monitors fit it whole.

> **Current state (broadcast MVP live).** Built: the in-process Node bus (`lib/broadcast/bus.ts`, keyed `rundownUuid:channel` with a snapshot for replay), the Node SSE route (`/api/broadcast/[rundownUuid]/stream`), the transparent `(broadcast)` renderer pages with a layer-sorted set + GSAP enter/exit, and the publisher routes (`preview`/`air`/`air_all`/`hide`/`hide_all`/`live_update`/`event`) under `/api/projects/[projectId]/rundowns/[id]/broadcast/`. The take rule (full-screen clears air), the whole-set **AIR-all** take, edit persistence (stage / `live_update` write back to `rundown_overlays.data.widget`), and `display_filter` client filtering are in. Thread-widget **`event`** actions are in (see below). Per-template **in/out stinger mixers** with cut points and **background beds** are in (see [Stingers & mixers](#stingers--mixers)). The controller's global stinger (`play_mixer`) is in too. **Deferred:** inner-mixer playback, `display_change`, participant/sponsor **payload collection** (the payload is `data.widget`, plus `data.teams` for overlays with team fields — see [titles-system.md](./titles-system.md#modelts--the-widget-schema)), and per-broadcast `rundown_overlay_data` overrides. The event set below documents the full target; the MVP implements `air`/`preview`/`hide`/`hide_all`/`live_update`/`event`.

## Addressing: the rundown

Output is addressed by the **rundown's** public `uuid` (see [database.md](./database.md#4-rundown-broadcast-addressing)). One rundown drives its broadcast directly — there is **no** display entity. Each overlay carries a **`display_filter`** (`''` = all, or `1`–`10`); the renderer filters the incoming set by the URL's `?filter=` param, so a single rundown can feed **several** filtered browser sources (e.g. a main-screen source and a secondary-screen source off the same rundown). The controller drives the rundown's channels directly — no display to pick.

> **Divergence from the etalon.** `ets-react-poc` addresses output by a **display** entity (a `Display` with its own uuid, one tournament → many displays, an operator-selected active display in Settings). The monolith deliberately collapses this to **rundown addressing** — the rundown *is* the broadcast unit — and keeps `display_filter` as the fan-out mechanism. The `displays` and `settings` tables were removed.

- Preview page: `GET /preview/[rundownUuid]`
- Air page: `GET /air/[rundownUuid]` (add `?filter=N` to render only overlays whose `display_filter` is `N`)
- SSE stream: `GET /api/broadcast/[rundownUuid]/stream?channel=preview|air`

## The event set

The stream carries (etalon `EventType`):

| Event | Meaning |
|---|---|
| `air` | The full current air set for the rundown (also used to (re)hydrate on connect). |
| `preview` | Stage an overlay on the preview channel. |
| `live_update` | Merge new `data.widget` into an already-live overlay by id (no re-enter animation). |
| `hide` | Remove one overlay from the channel (plays its exit animation). |
| `hide_all` | Clear the channel. |
| `play_mixer` | Play a full-screen stinger video over the canvas. |
| `event` | A declared overlay action (thread widget), e.g. a timer `start`/`stop`, or `next`. |
| `display_change` | The rundown's tournament changed (re-scope). |

Each `air`/`preview` message carries the overlay's `model`, `layer`, `category`, `template`, `display_filter`, mixers, and its collected `data` (`{ widget, participants, sponsors, … }`).

## Set-based rendering

A renderer draws a **set** of overlays, not one at a time. The client keeps a `Map<overlayId, LiveOverlay>` reducer:

- `air`/`preview` → set/replace; `live_update` → merge `data`; `event` → stamp `data.command`; `hide` → delete (after its exit animation, below); `hide_all` → clear.
- Filter incoming events by `display_filter` against the page's `?filter=` param (render only the overlays for this browser source).
- Sort by **`layer`** (1–7; higher on top) for z-order; each overlay renders at `style={{ zIndex: layer }}`.

The client **holds its set across EventSource auto-reconnects** and the reconnect re-hydrates from the current `air` snapshot, so a dropped connection is visually seamless.

### Enter and exit animations

Each overlay ships `animationIn.ts` / `animationOut.ts` — a function taking the element and returning a **gsap Timeline**. The renderer (`components/broadcast/OverlayCanvas.tsx`) plays them against the overlay's **own root**, not the host wrapper: the wrapper spans the full 1920×1080 canvas, so scaling *it* drags the content toward the canvas centre instead of its own box.

Exits need the overlay to outlive its removal from the set. When an id disappears from the incoming set, the canvas keeps that overlay mounted, plays `animationOut`, and unmounts it on the timeline's `onComplete`. Two rules keep this safe on air:

- **A stuck animation still clears.** If the timeline never completes, a `EXIT_TIMEOUT_MS` (2s) fallback removes the overlay anyway — the operator pressed hide, so it goes.
- **A take that lands mid-animation fades the title out in 0.3 s.** A hide while the entrance is still running kills it and fades the whole title out (`INTERRUPT_FADE_MS`, no `animationOut`, no out-stinger). A re-take while the exit is running kills the exit (and its out-stinger), fades the copy out the same way, then mounts a **fresh** copy under a new key that enters from scratch (its in-stinger, if any, plays again). An entrance therefore only ever runs on new DOM, never over a half-finished exit. A hide after the entrance has finished plays `animationOut` (+ out-stinger) as normal.

`live_update` re-renders without re-entering: the enter effect keys on the overlay's model, not its data.

> **Divergence from the etalon.** `ets-react-poc` passes animations a **ref array of inner nodes** (`({ elementsRef }) => timeline`) so a title can stagger its own pieces, and gates visibility on an `onShow` flag rather than mount/unmount — its `Animation` component plays the exit and then dispatches `clearStore`, i.e. the overlay removes *itself* from the store when its animation ends. The monolith keeps the simpler single-root contract and centralises the hold-until-complete in the canvas. In/out stinger mixers, which the etalon threads through the same timeline, are handled by the canvas host too (`OverlayHost`, below).

### Thread-widget actions (`event`)

An overlay's `model.ts` declares the actions its thread widget offers (`export const actions = ['start','stop','reset']`). The controller's **Thread** panel lists every overlay currently **staged or on air** whose model declares actions and posts presses to `…/broadcast/event` `{ overlayId, action, channel }`. The route rejects anything `isDeclaredAction()` does not know (400) — the universal actions (`air`/`preview`/`hide`/`update`) have their own routes and are never commands — then publishes on **that one channel** — the thread list (preview or air) the press came from, as the etalon's `display_type` did. An overlay staged and on air at once therefore runs two independent clocks: rehearsing a timer on preview never moves the one on air, and vice versa.

The reducer stamps the action onto the overlay's payload as **`data.command = { action, at }`**, so the component contract stays a single `data` prop. `at` is the publish timestamp and is the *identity of the press*: it re-fires an action the renderer has already applied (start → stop → start). The snapshot carries the last command, so an OBS source refresh re-applies it.

**Timers own their own clock.** `lib/overlays/useCountdown.ts` seeds from the widget's `hours`/`minutes`/`seconds`, ticks **client-side** (the server never streams per-second updates), and reacts to `start` / `stop` (pause where it is) / `reset` (stop and restore the authored value). A `live_update` that changes the authored time re-seeds the clock only while it is idle, so editing the label mid-countdown never jumps it back.

### The full-screen-clears-air rule (the take)

Taking a **full-screen** overlay (`is_fullscreen`) first hides everything currently on air, then shows the staged set — computed once, server-side, in the take handler (not in each renderer). Non-full-screen takes stack additively onto the current air set. The renderer just draws whatever set it is told.

**AIR** (`air_all`) applies the same rule to the whole staged preview set. If the set contains a fullscreen title, air becomes exactly that set. If it has none, its titles are added to what is already on air: a fullscreen title on air stays, with the new titles over it. A staged title that is already on air is updated, not doubled. Buttons pressed on preview are not taken along: a timer started on preview reaches air stopped, and one already on air keeps running as it was. An empty preview leaves air as it is. This differs from the etalon, which replaced air on every AIR.

## Stingers & mixers

Overlays reveal through **GSAP** enter/exit timelines and optional video **stinger mixers**:

- `in_mixer` / `out_mixer` + `in/out_transition_cut_point` (ms) — **built.** Set per template in the rundown editor's *More settings*; sent on the payload as `inMixer` / `outMixer` / `inCutPoint` / `outCutPoint`. `OverlayHost` (`components/broadcast/OverlayCanvas.tsx`) plays them full-canvas via `StingerVideo` (the etalon's `VideoMixer` + `Animation`):
  - **show** — the content mounts at the cut point (`resolveCutPoint`: unset → the stinger's midpoint, capped at its length, `0` = at once), then its enter animation runs;
  - **hide** — the exit animation and the out-stinger start together; the overlay goes transparent at the cut point and is removed on the video's `ended` (fallback: length + 0.5 s). Hidden before its reveal → removed at once.
  - **Fails clear:** a stinger that errors or reports no metadata within 1 s is skipped — the overlay shows / leaves on the normal path.
- `background_video` / `background_image` — **built.** Sent as `data.background = { video, image }`; overlays opt in with `<TitleBackground>` inside their own root (Intro and OpeningTimer — the template background is their only bed; there is no tournament-wide fallback). Hud is never fullscreen, so it has none.
- `inner_mixer` — **stored only.** Not a looping bed: in the etalon it is a slide-transition stinger played on a `next` event (the content advances at its midpoint), used by slide overlays (Schedule). Playback arrives with those overlays.
- `play_mixer` event — **built.** The controller's global *Stinger* (switch + mixer picker over the thread; remembered per rundown in the operator's browser, `components/admin/controller/StingerContext.tsx`) is sent as `stinger` with each stage (`preview`) and AIR (`air`, `air_all`) request. When the take includes a fullscreen template, the route publishes `play_mixer { mixer }` first and strips the templates' own `inMixer`/`outMixer`. The renderer (`StingerCanvas`) holds the current picture, plays the stinger full-canvas, cuts to the new set at its midpoint (departing overlays drop at once — no exit animation under the stinger) and removes the video on `ended` (fallback: length + 0.5 s). A stinger that fails to load cuts at once. `play_mixer` is transient: never in the snapshot.

Colors and fonts come from the tournament's theme CSS — see **Theme** below ([projects-system.md](./projects-system.md#theming)).

## Theme

The tournament's CSS and fonts ([data-entities.md](./data-entities.md#theme)) are linked in the page's first HTML by `components/broadcast/BroadcastTheme.tsx`, rendered from both pages' `layout.tsx`: the stylesheet, plus a `preload` for each font the CSS uses. It runs on every request (`connection()`), so a reload always gets the current theme. If the lookup fails or takes over 3 s, the page renders without a theme.

- `GET /api/broadcast/[rundownUuid]/theme/styles.css` — the CSS, with font file names replaced by the addresses below. `no-store`.
- `GET /api/broadcast/[rundownUuid]/theme/fonts/[id]?v=…` — a font, only of the rundown's own tournament. Cached for good; `v` changes when the font is replaced. Served from our own address because browsers refuse cross-origin fonts unless the bucket sends CORS headers.

Both are **public**, for the same reason as the media manifest below.

## Project media & prefetch

A broadcast page knows only its **rundown uuid**; it has no project context and no Redux store. `GET /api/broadcast/[rundownUuid]/media` is the read path back to the tournament's media:

```
{ projectId, assets[], videos[], overlayMedia[] }
```

**Public**, like the SSE stream beside it — an OBS browser source cannot carry a session cookie, so the unguessable uuid is the bearer token, granting exactly what `/air/[uuid]` already grants. Served `no-store`: an operator who adds an asset and refreshes the source must get the new manifest.

`overlayMedia` is the distinct, non-null set of `in_mixer` / `out_mixer` / `inner_mixer` / `background_video` / `background_image` values on this rundown's overlay rows, plus the logos of the sponsors those overlays have picked. They are the files the show pulls at take time, so they are warmed.

**Scope.** Project `assets` + `videos`. **Not** player photos, team logos, talent images, or sponsors no overlay has picked — those are per-entity and unbounded, and warming hundreds of player photos costs more than the stutter it prevents. Revisit when a match-payload pass makes it knowable which players a rundown will show.

### Warm-up

`MediaProvider` (wrapping `OverlayCanvas` on both `/air` and `/preview`) fetches the manifest on load and, via `lib/broadcast/useProjectMedia.ts`:

- **prepares the theme's fonts** — loads every font face the CSS declares (`document.fonts`), because the browser otherwise waits until some text uses it.
- **warms every file** — images through `decode()`, videos through a detached `<video preload="auto">` awaiting `canplaythrough` — holding references so the GC cannot evict a decode already paid for.

This complements rather than replaces the CDN advice in [deployment.md §6](./deployment.md#6-media-storage): a CDN speeds up the *second* play of a stinger, warm-up covers the *first* — which is the one that goes to air.

**Nothing is gated on it.** Children render immediately; failures are swallowed and capped by an 8s budget. Broadcast fails clear.

## Reload recovery

The stream **replays the current set** to every newly-connecting client (as `air`/`preview` events) before streaming live ones, so an OBS source refresh — or an operator reload — restores exactly what was on screen. State lives in process memory. With `LIVE_STATE_FILE` set (production), every change is also written to that one small file, so a restart brings back what was out (`lib/broadcast/savedState.ts`); without it, as in development, a restart clears the screen. Pages reopen a stream the browser has given up on (`lib/broadcast/openStream.ts`), so OBS survives a restart without a reload.

A made-up rundown id gets a 404; if the database cannot answer, the stream opens anyway, because a browser never retries a refused one. The bus forgets a rundown once nothing is out and nobody is watching. Limits per address: `docs/deployment.md` §4.

## The in-process bus

Publishing is an in-process pub/sub keyed by `(rundownUuid, channel)`, holding a stateful snapshot per key (for replay). The AIR/TAKE/preview/hide routes (Node — they need `auth` + `db`, and look up the rundown's uuid by its id) call `publish()`; the SSE stream `subscribe()`s and forwards.

A publish also names the signed-in user (`by`), so a MIDI page following that user hears what they changed on Air ([midi.md](./midi.md)), and a user who was just blocked or deleted can change nothing except hide ([auth.md](./auth.md)).

### Caveat: single-server pub/sub

The bus lives in process memory and only works when publisher and subscriber share one process — true in `next dev` and on a single always-on server. A multi-instance/serverless deployment needs a cross-instance broker (Redis pub/sub, Postgres `LISTEN/NOTIFY`); out of MVP scope.

### Caveat: the Edge/Node runtime split

If the SSE stream route is `runtime = 'edge'` while the publisher routes are Node, they compile to **separate bundles with separate module state** — a Node `publish()` never reaches the Edge subscriber, even in `next dev`. Resolve by keeping both in one runtime — make the SSE route **Node** (it's public, and Neon's HTTP driver runs on Node), which is exactly what an always-on-server deploy wants (no serverless ~10s cap; see [deployment.md](./deployment.md)). On serverless you'd instead accept ~10s reconnect churn (softened by the client holding its set across reconnects) or introduce the broker above. This must be settled before wiring the Node publisher.

## OBS / vMix setup

- Add a **Browser Source** pointing at `https://<host>/air/<rundownUuid>` (and a second at `/preview/<rundownUuid>` for the operator's preview monitor). Append `?filter=N` to route only the overlays whose `display_filter` is `N` to that source.
- Size **1920×1080**, or the title's own size if it declares one (give it its own source with `?filter=N`); leave the background transparent (the page paints none).
- Refreshing the source re-hydrates from the snapshot — nothing is lost.
