import { Box, IconButton, Tooltip } from '@mui/material'
import CancelSharpIcon from '@mui/icons-material/CancelSharp'
import { OVERLAY_COLOR_OPTIONS } from './overlayColors'

// Port of etalon ColorFilter: 24px square swatches (outlined when active) plus
// a "reset filter" tile while any color is active. Pass `colors` to show only
// the colors actually in use (the etalon hides the filter when < 2 are).
export function OverlayColorFilter({
  active, onToggle, onReset, colors,
}: {
  active: Set<number>
  onToggle: (color: number) => void
  onReset?: () => void
  colors?: Iterable<number>
}) {
  const shown = colors
    ? OVERLAY_COLOR_OPTIONS.filter((c) => new Set(colors).has(c.id))
    : OVERLAY_COLOR_OPTIONS
  if (colors && shown.length < 2) return null

  return (
    <Box sx={{ display: 'flex', gap: 1 }}>
      {active.size && onReset ? (
        <Tooltip title="Reset filter">
          <IconButton aria-label="Reset filter"
            onClick={onReset}
            sx={{
              width: 24, height: 24, borderRadius: '2px', bgcolor: 'background.jumbo', fontSize: 18,
            }}>
            <CancelSharpIcon fontSize="inherit" />
          </IconButton>
        </Tooltip>
      ) : null}
      {shown.map(({ id, name, hex }) => {
        const isActive = active.has(id)
        return (
          <Tooltip key={id}
            title={name}>
            <IconButton aria-label={`Color ${id}`}
              aria-pressed={isActive}
              onClick={() => onToggle(id)}
              sx={{
                width: 24,
                height: 24,
                p: 0,
                borderRadius: '2px',
                bgcolor: hex,
                border: '2px solid',
                borderColor: isActive ? 'action.active' : 'transparent',
                '&:hover': { bgcolor: hex, opacity: isActive ? 0.9 : 0.8 },
              }} />
          </Tooltip>
        )
      })}
    </Box>
  )
}
