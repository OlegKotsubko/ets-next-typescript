# Titles / Overlays System

An **overlay** (historically "title") is a React component that renders one broadcast graphic — a lower-third, scoreboard, player card, sponsor bug, timer. Overlays are **global**, organized by **pack (a top-level `overlays/` folder = `category`) / template (widget)** (see [projects-system.md](./projects-system.md#overlays-are-global-organized-by-pack--template)); the same component renders in the operator preview (`/preview`) and on air (`/air`). The etalon ships **277 overlays across 27 packs**.

> **Terminology.** "Overlay" and "title" are the same thing. Each overlay's registry key is its kebab-cased **`model`** string (e.g. `ggl-scoreboard`), stored on `rundown_overlays.model` and used to look the component up at render time.

## Anatomy of an overlay

Each overlay is a folder under `overlays/<CATEGORY>/<TEMPLATE>/`:

```
overlays/GGL/Scoreboard/
├── index.tsx          # the React render component (data prop only)
├── model.ts           # the widget schema — operator-editable fields
├── settings.ts        # presentation: model key, preview image map, color, full-screen, mixers
├── animationIn.ts     # GSAP enter timeline
├── animationOut.ts    # GSAP exit timeline (optional; without it the title fades out in 0.3 s)
└── Scoreboard.module.scss
```

### `model.ts` — the widget schema

The Zod schema describes every field the operator can edit for this overlay. It is used in two places:

1. **The admin edit form** — the schema is serialized to plain-JSON **field descriptors** (the "widget schema") that the operator form renders from.
2. **Server-side validation** — writes to `rundown_overlay_data.data.widget` are validated against the schema at the API boundary (on save).

> The SSE payload is **not** re-validated against `model.ts` — the server assembles and pushes the render payload; the renderer draws it. (An earlier version of this doc claimed three-point validation including SSE; that was wrong.)

Each field carries the widget-schema attributes the real system exposes at `GET {model}/{id}/widget`:

```ts
// the descriptor each field serializes to
type FieldDescriptor = {
  input_type: 'text' | 'number' | 'select' | 'selectmulti' | 'checkbox' | 'list_object' | 'team' | 'sponsors';
  label: string;
  required: boolean;
  default?: unknown;
  choices?: [value: string, label: string][];   // for select / selectmulti
  min?: number; max?: number;                     // number only — mirrors the Zod bound onto the input
  can_live_update: boolean;                       // may this field change while on air?
  row: number; column: number; span: number;      // place in the 6-column form, from the model's rows
};
```

`can_live_update` is load-bearing: the controller disables non-live fields once an overlay is on air, and only live fields are sent on a `live_update` (see [rundowns.md](./rundowns.md#edit-while-on-air)).

**One model holds the fields, the form layout and the buttons.** `defineModel` (`lib/overlays/widget-schema.ts`) takes **rows** of fields. The fields of a row share the 6-column grid equally, so a row holds 1, 2, 3 or 6 of them; any other count, or a name used twice, throws. The same model feeds the operator's form, the thread widget's buttons and the validation of what Preview and Air receive.

```ts
// models/OpeningTimer.ts
export const OpeningTimer = defineModel({
  fields: [
    [number('hours', { … }), number('minutes', { … }), number('seconds', { … })],
    [text('text', { default: 'STARTS IN', canLiveUpdate: true })],
    [text('sub_text', { default: '', canLiveUpdate: true })],
  ],
  // Thread-widget buttons; the universal ones (air/preview/hide/update) are implicit.
  actions: ['start', 'stop', 'reset'],
});

// overlays/general/OpeningTimer/model.ts
export const { model, fields, actions } = OpeningTimer;
export type Data = z.infer<typeof model>;
```

**Extending a model.** `extend` returns a new model with the parent's rows and buttons first and its own below; the parent is unchanged:

```ts
// models/OpeningTimerSponsors.ts
export const OpeningTimerSponsors = OpeningTimer.extend({
  fields: [
    [sponsors('sponsors')],
    [number('rotation_interval', { … }), number('sponsors_per_slide', { … })],
  ],
});
```

**Rules across fields.** `check` receives the whole widget and returns a message per field that breaks a rule, or nothing; `extend` keeps the parent's check and adds its own. A message refuses the take and shows on that field, like any other invalid value. OpeningTimerSponsors uses it: `sponsors_per_slide` cannot be more than the number of picked sponsors (with none picked it does not matter).

Models that titles share live in top-level `models/<Type>.ts`; a model only one title uses stays in that title's `model.ts`. Declared actions are also the `/broadcast/event` allow-list — see [preview-air.md](./preview-air.md#thread-widget-actions-event).

**Team fields.** `team()` (`input_type: 'team'`) picks one of the tournament's teams (Data → Teams). The controller card renders it as a select fed by the teams list; the widget stores only the **team id**. On every take, `prepareTake` (`lib/broadcast/take.ts`) validates the widget against the model and resolves each team field to `{ id, name, logo, players }` (`lib/broadcast/teams.ts`; the logo is the team's `ets_logo`, else its `logo`), delivered as **`data.teams[<field name>]`**. `players` is the roster in seat order (`lib/broadcast/lineups.ts`): `{ id, seat, nickname, firstName, lastName, country, isCaptain, isStandIn, photos }`, with `photos` keyed by photo type. A title that draws players declares `team('team', { needsPlayers: true })`: a team without players is then refused on its field, and the players' photos (`lineupPhoto`: `roster`, else `avatar`) are preloaded by the broadcast page. The line-up is looked up on every take, so reseating a team reaches a title already on air only when it is taken again. A required team that is empty fails with *Choose a team*; an id that no longer belongs to the tournament fails with *Team not found — pick it again*. Either way the take is refused (400 `field_mapping`) and the card opens on the error, so the title never reaches the canvas. A renamed team shows its new name on the next take.

**Sponsor fields.** `sponsors()` (`input_type: 'sponsors'`) picks any number of the tournament's sponsors (Data → Sponsors). The widget stores their ids in the picked order, and a take resolves them to **`data.sponsors[<field name>] = [{ id, name, logo }]`** in that order (`lib/broadcast/sponsors.ts`). A sponsor that no longer exists refuses the take, and its chip reads *Deleted sponsor*. The field never live-updates, because only a take resolves ids. **OpeningTimerSponsors** uses it: the logos rotate in groups of `sponsors_per_slide` every `rotation_interval` seconds (`lib/overlays/useSlides.ts`), independently of the countdown.

**Hud** (`overlays/general/Hud/model.ts`, key `general-hud`; formerly the general Scoreboard, renamed by migration `0007`) is the first model built this way: `left_team` / `right_team` (required, not live-updatable) and `left_score` / `right_score` (whole numbers ≥ 0, default 0, live-updatable so the score changes while on air).

**New overlays start from declared defaults.** Placing an overlay in a rundown stores `defaultWidget(model)` (every field's `default`), not `model.parse({})`: a model with required fields, like Hud's teams, is not valid until the operator fills it in on the controller.

### `index.tsx` — the render component

```tsx
// overlays/GGL/Scoreboard/index.tsx
import styles from './Scoreboard.module.scss';

export default function Scoreboard({ data }: { data: ScoreboardData }) {
  // data.widget = operator-edited fields; data.participants / data.sponsors = collected payload
  return <div className={styles.root}>{data.widget.title_text}</div>;
}
```

An overlay:
- Receives a single `data` prop = `{ widget, …collected }` (its edited fields plus the server-collected render context — participants, sponsors, tournament logo).
- Renders absolutely-positioned content onto a transparent canvas of the title's own size: 1920×1080 unless `settings.ts` declares `size`.
- Uses **only SCSS modules + CSS variables** — never raw hex, never MUI. Colors and fonts come from the tournament's theme CSS ([projects-system.md](./projects-system.md#theming)).

### `settings.ts` — presentation

Author-time presentation, read from the registry by `model` key (never in the SSE payload): the `model` string, a `preview` thumbnail map (keyed by theme), the UI `color`, whether it's a full-screen splash, and its default background/mixer beds.

```ts
// overlays/general/OpeningTimer/settings.ts
export default {
  model: 'general-opening-timer',
  preview: { default: 'https://<media-host>/assets/<uuid>-timer.jpg' },  // thumbnail in the picker (optional)
  color: 4,                                              // 1..7 UI tag color
  isFullscreen: false,
  // size: { width: 1536, height: 2112 },               // only for another screen; omit for 1920×1080
};
```

`preview.default` is used **verbatim as an `<img src>`** (`OverlayThumbnail`), so it must be a servable path, not a bare filename. Two rules:

- **Never put it under `/projects/`.** `proxy.ts` matches `/projects/:path*` and redirects anything below it to `/login` — including static files in `public/projects/`. A preview there 307s instead of loading; a *broadcast* asset there breaks on air, since `/air` and `/preview` are unauthenticated. Put overlay-shipped assets somewhere else in `public/` (or upload it with the header's File Management and use that address).
- **`previewImg` is snapshotted at placement time.** Adding an overlay to a rundown copies `entry.preview?.default` into `rundown_overlays.previewImg`; changing `settings.ts` afterwards does **not** update rows already placed.

A template with no `preview` (or an empty one) shows the wide placeholder (`public/placeholders/image-wide.png`). Thumbnails render at 128×72 — ship a file sized for that, not the 1920×1080 master.

### Animations & mixers

Each overlay ships **GSAP** enter/exit timelines (`animationIn.ts` / `animationOut.ts`) (`animationOut.ts` is optional: without it codegen writes `animationOut: null` and `render.ts` plays `fadeOut`, 0.3 s; after adding or removing the file, run `titles:generate`) keyed off the render's `onShow` flag: enter on show, exit-then-clear on hide. Video **stinger mixers** (`in_mixer` / `out_mixer` + cut points on the `rundown_overlays` row) are played by the canvas host around the reveal — overlays need no code for them. A background bed (`background_video` / `background_image`) arrives as `data.background`; an overlay that wants it places `<TitleBackground background={data.background} />` inside its root (with `isolation: isolate` on that root). The controller's global stinger (`play_mixer`) covers fullscreen takes and suppresses those per-template mixers. `inner_mixer` (a slide-transition stinger) is not built yet. See [preview-air.md](./preview-air.md#stingers--mixers).

## Styling rules

1. **SCSS modules only** — no MUI, no Tailwind, no inline hex.
2. **Colors/fonts from CSS variables** set by the tournament's theme (`var(--color-primary)`, `var(--font-display)`).
3. **Position absolutely** onto the transparent canvas (`fixed`, corners) — no root flex/grid.
4. **`font-display: block`** so a broadcast frame never paints a fallback font.
5. **Self-contained** — an overlay imports only from its own folder.

## Discovery & registry

Overlays are discovered into a registry keyed by `model`. The etalon uses `require.context` over `overlays/`; the monolith uses **build-time codegen** (a Node script emits static imports), because neither `import.meta.glob` nor `require.context` works under both Turbopack and Vitest. The registry composes each overlay's `{ Component, model, actions, settings }` and is consulted by: the "add overlay" picker (`listOverlays(project.overlayPacks)` — `category ∈ overlayPacks`), the API validator (`getOverlayModel()` to validate `data.widget`; `isDeclaredAction()` to reject an unknown thread-widget action), and the broadcast pages (`getOverlay().Component`).

## Adding a new overlay

1. `mkdir overlays/<CATEGORY>/<TEMPLATE>/`.
2. Write `model.ts` with `defineModel`, or re-export (or `extend`) a shared one from `models/`.
3. Write `index.tsx` (+ `.module.scss`), `settings.ts`, `animationIn.ts`. Add `animationOut.ts` only for an exit other than the default 0.3 s fade.
4. Regenerate the registry (`npm run titles:generate`, run automatically by `predev`/`prebuild`).

**No migration** — overlay config lives in `rundown_overlay_data.data.widget`.

## Editing an overlay's model

Adding **optional** fields is safe. Removing/narrowing a field breaks existing `data.widget` for that overlay; add-optional → backfill → tighten, as usual.
