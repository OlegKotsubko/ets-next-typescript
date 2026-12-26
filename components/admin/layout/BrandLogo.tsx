// The D\TS wordmark: an SVG image (public/brand/logo.svg), so its colours live
// in the file, not in code.
export function BrandLogo({ height = 28 }: { height?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a small static SVG, nothing to optimise
    <img src="/brand/logo.svg"
      alt="D\TS"
      height={height}
      style={{ display: 'block', height, width: 'auto' }} />
  )
}
