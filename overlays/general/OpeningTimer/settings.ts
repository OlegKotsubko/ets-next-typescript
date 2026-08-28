import type { OverlaySettings } from '@/lib/overlays/types'

const settings: OverlaySettings = {
  model: 'general-opening-timer',
  // Authoring metadata, not tournament content: the operator sees this in the
  // template grid when picking a title, so it ships with the overlay and is
  // served straight from public/. Keyed by theme; `default` is the fallback.
  // NOT under /projects/ — proxy.ts matches `/projects/:path*` and would 307
  // the file to /login.
  preview: { default: '/overlays/previews/timer.jpg' },
  color: 4,
  isFullscreen: false,
  widgetName: 'Opening Timer',
}
export default settings