'use client'
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { Box } from '@mui/material'
import { useTheme } from '@mui/material/styles'

// The broadcast pages lay out in a hard 1920×1080 coordinate space (see
// OverlayCanvas and every overlay's .root). A fluid iframe would CROP that
// canvas to its own viewport, not shrink it — so the frame is always rendered
// full size and scaled down visually instead.
export const CANVAS_WIDTH = 1920
export const CANVAS_HEIGHT = 1080

/** Exported for testing: the factor that fits `canvasWidth` into `wrapperWidth`. */
export function scaleFor(wrapperWidth: number, canvasWidth = CANVAS_WIDTH): number {
  if (!wrapperWidth || !canvasWidth) return 0
  return wrapperWidth / canvasWidth
}

/**
 * A live broadcast page rendered as a scaled-down monitor.
 *
 * Port of the etalon's `ResponsiveIframe`, with its `window.resize` listener
 * replaced by a `ResizeObserver` on the wrapper: the frame also has to re-scale
 * when the container changes for reasons the window never sees — a panel
 * collapsing, the air monitor being toggled on, a split pane being dragged.
 */
export function ResponsiveIframe({
  src, title, isAir = false,
}: {
  src: string
  title: string
  isAir?: boolean
}) {
  const theme = useTheme()
  const wrapperRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)

  const rescale = useCallback(() => {
    const wrapper = wrapperRef.current
    const iframe = iframeRef.current
    if (!wrapper || !iframe) return
    // Transforms do not affect layout, so the iframe keeps reporting its full
    // 1920 here however many times this runs — the scale never compounds.
    const scale = scaleFor(wrapper.clientWidth, iframe.clientWidth || CANVAS_WIDTH)
    if (!scale) return // not laid out yet (hidden panel, jsdom)
    iframe.style.transform = `scale(${scale})`
  }, [])

  // Before paint, so the monitor never flashes at full size.
  useLayoutEffect(rescale, [rescale])

  useEffect(() => {
    const wrapper = wrapperRef.current
    if (!wrapper || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(rescale)
    observer.observe(wrapper)
    return () => observer.disconnect()
  }, [rescale])

  const dark = theme.palette.mode === 'dark'
  const checkA = dark ? '#2a2a2a' : '#e8e8e8'
  const checkB = dark ? '#202020' : '#f8f8f8'

  return (
    <Box ref={wrapperRef}
      sx={{
        overflow: 'hidden',
        aspectRatio: '16 / 9',
        border: '2px solid',
        borderColor: isAir ? 'error.main' : 'background.tundora',
        borderRadius: '4px',
      }}>
      <Box component="iframe"
        ref={iframeRef}
        title={title}
        src={src}
        sx={{
          width: CANVAS_WIDTH,
          height: CANVAS_HEIGHT,
          // Scale from the top-left; from the default centre the shrunken canvas
          // drifts out of the wrapper instead of sitting in its corner.
          transformOrigin: '0 0',
          border: 0,
          // A monitor, not a control surface — clicks belong to the controller
          // behind it, and a stray drag must not select inside the frame.
          pointerEvents: 'none',
          userSelect: 'none',
          // The broadcast canvas is transparent; the checkerboard is what makes
          // "nothing on air" distinguishable from "a black graphic on air".
          // Drawn in CSS rather than fetched, so the monitor has no dependency
          // on a remote image (the etalon hotlinked one).
          background: `conic-gradient(${checkA} 0 25%, ${checkB} 0 50%) 0 0 / 32px 32px`,
        }} />
    </Box>
  )
}
