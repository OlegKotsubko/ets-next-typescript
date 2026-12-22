import { Box, Card, Typography } from '@mui/material'
import SettingsIcon from '@mui/icons-material/Settings'
import CloseIcon from '@mui/icons-material/Close'
import FilterListSharpIcon from '@mui/icons-material/FilterListSharp'
import LayersSharpIcon from '@mui/icons-material/LayersSharp'
import ViewQuiltSharpIcon from '@mui/icons-material/ViewQuiltSharp'
import type { RundownOverlay } from '@/store/apis/rundownOverlaysApi'
import { MetaItem, WidgetButton } from '@/components/admin/controller/ControllerPrimitives'
import { overlayColor } from './overlayColors'
import { OverlayThumbnail } from './OverlayThumbnail'

// Port of etalon RundownOverlayCard: 2px color stripe, 128×72 preview, name over
// category / layer / filter meta, and the 72px settings toggle that opens the
// overlay in the properties form (× while it is the one being edited).
export function OverlayCard({ overlay, selected, onSelect }: {
  overlay: RundownOverlay
  selected: boolean
  onSelect: () => void
}) {
  const category = overlay.category ?? overlay.model
  return (
    <Card sx={{
      p: 1, borderRadius: '2px', position: 'relative', bgcolor: 'background.default',
    }}>
      <Box sx={{
        position: 'absolute', left: 0, top: 0, bottom: 0, width: 2, bgcolor: overlayColor(overlay.color),
      }} />
      <Box sx={{ display: 'flex' }}>
        <Box sx={{
          display: 'flex', flexGrow: 1, gap: 2, minWidth: 0,
        }}>
          <Box sx={{ flexShrink: 0 }}>
            <OverlayThumbnail src={overlay.previewImg}
              label={category}
              width={128}
              height={72} />
          </Box>
          <Box sx={{
            display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minWidth: 0,
          }}>
            <Typography noWrap>
              {overlay.widgetName}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <MetaItem text={category}>
                <ViewQuiltSharpIcon />
              </MetaItem>
              <MetaItem text={String(overlay.layer)}>
                <LayersSharpIcon />
              </MetaItem>
              {overlay.displayFilter ? (
                <MetaItem text={String(overlay.displayFilter)}>
                  <FilterListSharpIcon />
                </MetaItem>
              ) : null}
            </Box>
          </Box>
        </Box>
        <WidgetButton aria-label={selected ? `Close ${overlay.widgetName} settings` : `Edit ${overlay.widgetName} settings`}
          isActive={selected}
          activeColor="background.neutral"
          onClick={onSelect}>
          {selected ? <CloseIcon fontSize="large" /> : <SettingsIcon fontSize="large" />}
        </WidgetButton>
      </Box>
    </Card>
  )
}
