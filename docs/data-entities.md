# Data Entities

The **Data** section of a tournament is CRUD for the entities below. In the real system these live in shared **weplay microservices** (managed by the `react-backoffice` CMS) and are consumed by the ETS apps; the monolith **absorbs them as local `project_id`-scoped Postgres tables** with the same field shapes the frontend uses.

All entities share the patterns:

- One Drizzle table; every row carries `project_id` (the tournament — see [database.md](./database.md#multi-tenancy-the-project_id-fk-isolation-pattern)).
- One Zod schema per entity (admin form + API validator).
- One RTK Query slice per entity ([state-management.md](./state-management.md)).
- One REST group: `GET/POST/PATCH/DELETE /api/projects/[projectId]/<entity>[/[id]]`.

`[projectId]` is the **tournament id** (integer). See [database.md](./database.md#identity-model).

## The admin UI

Every Data page shares one frame (`app/(admin)/projects/[projectId]/data/layout.tsx` → `components/admin/layout/DataShell.tsx`), modelled on the `react-backoffice` layout: a **section sidebar**, **breadcrumbs** (Tournaments › tournament › Data › section), and a padded panel.

- **Overview** (`/data`) — the tournament's own **settings form** (title, status, overlay packs; `components/admin/projects/TournamentSettingsForm.tsx`) above links to each section.
- **Sections** render through the generic `CrudPage` (Theme has its own page): a page header with **search** and **Add**, a DataGrid that starts with the **ID**, then the record's picture (`listImage` in the entity definition: avatar, logo, photo or file preview; a placeholder when there is none), then its name, sorted by ID by default (the list `GET`s order by id too, so pickers match), paging (25 per page), and a right-aligned **Delete** icon (Assets and Videos also have **Copy URL**, from `copyUrl` in the entity definition). Clicking a row opens the record at `/data/<section>/<id>` and **Add** at `/data/<section>/new`, in place of the table (`components/admin/crud/EntityForm.tsx`). The section's `layout.tsx` renders `CrudPage`, which picks table or form from the `[id]` param, so the table keeps its page, sorting and search; the `page.tsx` files are empty. Theme has no record page. The form: text and lists in the left column, images and videos in the right, Delete / Cancel / Save pinned at the top. Delete asks for confirmation; a failure stays in the dialog, success shows a notice.
- `CrudPage` looks hooks up by name from the entity def — `useList<Plural>Query`, `use{Create,Update,Delete}<Entity>Mutation`. An irregular plural must be declared (e.g. `pluralName: 'Matches'`); `test/lib/crud/crudPageHooks.test.ts` fails if a def and its API disagree.

## Conventions

- **`socialLinks`** — every person/team entity carries social links. The operator edits a list of `{ type, link }` rows; they are stored as a `{ type: link }` map (`jsonb`).
- **`customFields`** — players, teams, talents and sponsors each carry operator-defined extras, added with **Add field** in the form. They are stored on that record as an ordered `[{ name, value }]` list (`custom_fields`, `jsonb`), so a new field needs no migration, and adding one to a record does not affect any other. Names are required (≤60) and unique within the record, ignoring case; values are text (≤500, may be empty). Validation: `db/schemas/customFields.ts`. No title reads them yet.
- **Required fields.** Player: nickname. Team: name (≥2). Talent: nickname. Sponsor: name and logo. Asset and video: name and file. The rules live in the Zod schemas (`requiredText`, `requiredMedia`), which the form and the API share; spaces alone do not count. `required: true` in the entity definition only adds the asterisk (and removes a media field's Remove). The database column `sponsors.logo_url` is still nullable, so an older sponsor without a logo keeps showing but needs one on its next edit.
- **Emptying an optional field clears it.** The optional text and date helpers (`db/schemas/helpers.ts`) turn `''` into `null`, which empties the column on `PATCH`; an absent field is left as it was.
- **Images are URLs, sometimes typed.** Player and team images are multiple, distinguished by a **photo type**, so they live in child tables (`player_photos`, `team_logos`) rather than a fixed set of columns. Sponsor/talent images are single URL fields.
- **No discipline.** There is no `tags`/disciplines vocabulary — it was removed. Tournaments select overlays by `overlayPacks` (see [projects-system.md](./projects-system.md#which-overlays-a-tournament-can-use)); players and teams carry no discipline field.

## Players

Absorbed from `player-management-service`.

```ts
export const players = pgTable('players', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  nickname: text('nickname').notNull(),                // required, ≤25
  firstName: text('first_name'),                       // ≤25
  lastName: text('last_name'),                         // ≤25
  game: text('game'),                                  // plain text, ≤60
  country: text('country'),
  birthDate: date('birth_date'),
  socialLinks: jsonb('social_links').$type<Record<string, string>>().notNull().default({}),
  customFields: jsonb('custom_fields').$type<CustomField[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => [index('players_project_idx').on(t.projectId)]);

// One player has many photos, keyed by type.
export const playerPhotoType = pgEnum('player_photo_type',
  ['avatar', 'left', 'right', 'roster', 'left_lg', 'right_lg', 'statistics']);

export const playerPhotos = pgTable('player_photos', {
  id: serial('id').primaryKey(),
  playerId: integer('player_id').notNull().references(() => players.id, { onDelete: 'cascade' }),
  photoType: playerPhotoType('photo_type').notNull(),
  url: text('url').notNull(),
}, (t) => [uniqueIndex('player_photos_unique').on(t.playerId, t.photoType)]);
```

```ts
export const createPlayerSchema = z.object({
  nickname: requiredText('Nickname', { max: 25 }),
  firstName: optionalText(25),
  lastName: optionalText(25),
  game: optionalText(60),
  country: optionalText(),
  birthDate: optionalDate,
  socialLinks: z.record(z.string(), z.string()).default({}),
  customFields: customFieldsSchema.optional(),
});
```

## Teams

Absorbed from `team-management-service`. A team has logos (by type) and a roster (with captain / stand-in flags) whose **order is the seating**: seat 1 is the leftmost player as seen on screen. The team form reorders it by dragging a row's handle (or the arrow keys on it), and `rosterRows` (`lib/entities/teams.ts`) numbers `seat` from the submitted order. Substitutes go last; a five-player title reads seats 1–5.

```ts
export const teams = pgTable('teams', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),                        // required, ≥2
  country: text('country'),
  socialLinks: jsonb('social_links').$type<Record<string, string>>().notNull().default({}),
  customFields: jsonb('custom_fields').$type<CustomField[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => [index('teams_project_idx').on(t.projectId)]);

export const teamLogoType = pgEnum('team_logo_type', ['logo', 'ets_logo', 'ets_graphics']);

export const teamLogos = pgTable('team_logos', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  photoType: teamLogoType('photo_type').notNull(),
  url: text('url').notNull(),
});

export const teamPlayers = pgTable('team_players', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  playerId: integer('player_id').notNull().references(() => players.id, { onDelete: 'cascade' }),
  isCaptain: boolean('is_captain').notNull().default(false),
  isStandIn: boolean('is_stand_in').notNull().default(false),
  seat: integer('seat').notNull().default(0),          // from 1; written from the roster's order
}, (t) => [uniqueIndex('team_players_unique').on(t.teamId, t.playerId)]);
```

The team edit form fans out to team logos and roster members alongside the team row (mirroring the backoffice composite update). Because `PATCH` rewrites a child list wholesale, the list `GET`s (`/teams`, `/players`) return each row **with** its children (`logos` + `roster`, `photos`): the edit form is seeded from the list, and a row without them would reopen empty and wipe them on save. Image URLs validate with `mediaUrl` (absolute http(s) — what an R2 upload returns — **or** a root-relative `/media/…` path, which only the offline local fallback produces).

## Talents

Casters / hosts / analysts, from `talent-management-service`: `{ nickname, photoUrl, socialLinks, customFields }`. Rendered by talent overlays (either flat `nickname_1..N` widget fields or a `talents: [...]` array).

## Sponsors

From `sponsor-management-service`: `{ name, logo (url), video, customFields }`. Duplicate names allowed. Rendered by sponsor / sponsor-video overlays.

## Theme

**One per tournament**: the CSS its `/preview` and `/air` pages load, plus the fonts that CSS uses.

```ts
export const themes = pgTable('themes', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id').notNull().unique().references(() => projects.id, { onDelete: 'cascade' }),
  css: text('css').notNull().default(''),              // ≤200,000 characters
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const themeFonts = pgTable('theme_fonts', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),                        // the file name the CSS refers to; unique per tournament
  url: text('url').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
```

- **Page** (`/data/themes`, `components/admin/theme/`): the CSS is typed into a code editor (CodeMirror) and kept with **Save** (or Cmd/Ctrl+S); leaving with unsaved text asks first (closing the tab and links; not the browser's Back button). **Add font** uploads `woff2` / `woff` / `ttf` (≤10 MB, checked by extension and first bytes) at once; each font shows its file name with **Copy path** and **Delete**.
- **CSS names fonts by file name**: Copy path gives `fonts/<name>`, to paste into `url("…")`. The folder does not matter; a font uploaded under the same name replaces the old one and the CSS keeps working. The page warns about fonts the CSS names that are not added. Matching lives in `lib/tournamentTheme/css.ts`.
- **API:** `GET`/`PUT /api/projects/[projectId]/theme`, `POST …/theme/fonts`, `DELETE …/theme/fonts/[id]`.
- How it reaches the broadcast pages: [projects-system.md](./projects-system.md#theming).

## Assets & Videos

From `tournament-assets` and `tournament-videos`. Assets carry an `asset_type` (`decor` | `background`) and, for video assets, a `video_type` (`mixer` | `background`). Videos/mixers are the stinger and background-loop clips overlays reference.

### Image and video fields

Every image or video in the admin is a `MediaField` (`components/admin/media/MediaField.tsx`): the operator uploads a file or picks one from the project's library (Data → Assets for images, Data → Videos for videos). There is no URL text box. The exception is the live-ops pickers (the controller's stinger and an overlay's *More settings* mixers and backgrounds): they keep the etalon's compact select with a ▶ preview (`components/admin/media/PreviewSelect.tsx`) and pick from the library only. The saved value is the file's URL, except a sponsor's `videoId`, which is a library row's id.

- Entity forms declare it with `widget: 'media'` in the entity definition (`mediaKind`, `shape`, optional `library`, `valueAs`, `required`); `CrudPage` renders it. A sponsor's logo and the Assets and Videos files are `required` (replace, no Remove). Assets and Videos have no library, since they are the library.
- Inline uploads are not added to the library; they only set that field.
- Remove saves `null`, so the update schemas accept `null` for these columns (talent `photoUrl`, a sponsor's `videoId`, a rundown's `image`).
- Uploading goes to `POST /api/projects/[projectId]/uploads`; a form's Save waits while any file is uploading.
- An empty field shows the D\TS placeholders in `public/placeholders/`.

## API route pattern

Every entity follows the same five Route Handlers (Players shown; substitute table + schema for others):

```ts
// app/api/projects/[projectId]/players/route.ts
export async function GET(req, { params }) {
  const { projectId } = await params;
  const user = await authorize(req, 'library', projectId);
  if (user instanceof Response) return user;
  return Response.json(await db.select().from(players).where(eq(players.projectId, projectId)));
}

export async function POST(req, { params }) {
  const { projectId } = await params;
  const user = await authorize(req, 'data', projectId);
  if (user instanceof Response) return user;
  const parsed = createPlayerSchema.parse(await req.json());
  const [row] = await db.insert(players).values({ ...parsed, projectId }).returning();
  return Response.json(row, { status: 201 });
}
```

`PATCH`/`DELETE` (under `[id]`) always filter on `and(eq(table.id, id), eq(table.projectId, projectId))`, so an id guessed from another tournament never matches.

## Admin UI conventions

Each entity gets a page under `/projects/[projectId]/data/<entity>`:

- **List view** — MUI `DataGrid`, sortable, row edit/delete.
- **Create / edit form** — in the page, two columns (one on narrow screens), fields derived from the Zod schema (Formik-style in the etalon; React Hook Form + `zodResolver` in the monolith).
- **Dates** (`widget: 'date'`, a player's birth date) — the browser's own date picker; the value is `YYYY-MM-DD`.
- **Social links** — repeatable `{ type, link }` rows.
- **Image fields** — upload / pick a URL; player/team images are typed (photo type).
