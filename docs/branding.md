# Branding: D\TS

The product is branded **D\TS** (a backslash after the D, in orange). The wordmark is "D\TS", not "D\ETS": the system is wider than esports, so the E is left out.

| Colour | Hex | Used for |
|---|---|---|
| Orange | `#FF653F` | the backslash, the favicon slash |
| Cream | `#E1DCC9` | wordmark text |
| Dark | `#1F150C` | favicon tile |
| Brown, black | `#412D15`, `#000000` | spare palette |

There are no brand colours in code. They live only in the image files below, and the admin theme (`lib/theme.ts`) has its own colours.

## Where it appears

- **Logo:** `public/brand/logo.svg` (letters drawn as shapes, no font needed), shown by `components/admin/layout/BrandLogo.tsx` in the app header and on the login page.
- **Favicon:** `app/(admin)/icon.svg` is the source. `app/(admin)/favicon.ico` (16/32/48), `app/(admin)/apple-icon.png` (180) and `public/brand/icon-192.png` / `icon-512.png` are rendered from it by `npx tsx scripts/generate-favicons.ts`; re-run it after changing the SVG. Broadcast pages (`/preview`, `/air`) have none on purpose.

## Pack config

Each title pack (a top-level `overlays/<pack>/` folder) has a `pack.ts` with its `title`, and **its logo lives in git** as `public/overlays/<pack>/logo.<ext>` (`png`, `jpg`, `jpeg`, `webp` or `webm`, first match in that order; served at `/overlays/<pack>/logo.<ext>`).

`npm run titles:generate` finds the logo file and bakes `logoUrl`/`logoKind` into `lib/overlays/packs.generated.ts`, so **adding or changing a logo file needs a re-run** (`dev`/`build` do it). `getPack(name)` reads the entry and `getPackLogo(packs)` returns the first selected pack's logo.

**The pack logo is the tournament's logo** wherever it appears (tournament card, app header). A tournament has no logo of its own: it shows the first selected pack that has a logo (a `webm` plays as a muted loop), else the title's initials (also shown if the image fails to load). UI only: broadcast titles never read it. Nothing is saved, so changing the file changes every tournament that uses the pack.

## Empty-image placeholders

`public/placeholders/image-wide.png` and `image-square.png` are the images an empty `MediaField` shows (`components/admin/media/MediaPreview.tsx`).
