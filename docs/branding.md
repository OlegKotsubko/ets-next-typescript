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

Each title pack (a top-level `overlays/<pack>/` folder) may have a `pack.ts`:

```ts
export default { title: 'General', imageUrl: 'https://<media-host>/brand/general.svg' }
```

`npm run titles:generate` bakes these into `lib/overlays/packs.generated.ts`; `getPack(name)` reads them. A tournament card shows one small badge per pack in its `overlayPacks`: the pack's image, or a text chip with the folder name when the pack has no `pack.ts`. If the image fails to load, the badge shows the chip.

The image address is hardcoded on purpose. The file is uploaded to the media bucket by hand; the source for `general` is `brand/general-pack.svg` (upload it as `brand/general.svg`). After a custom domain replaces `r2.dev`, update the address in `pack.ts` (`scripts/swap-media-host.ts` only rewrites database rows).

## Empty-image placeholders

`public/placeholders/image-wide.png` and `image-square.png` are the images an empty `MediaField` shows (`components/admin/media/MediaPreview.tsx`).
