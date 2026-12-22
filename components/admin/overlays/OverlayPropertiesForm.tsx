'use client'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Accordion, AccordionDetails, AccordionSummary, Box, Button, Dialog, DialogActions,
  DialogContent, DialogContentText, DialogTitle, FormControlLabel, MenuItem, Switch, TextField, Typography,
} from '@mui/material'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import type { RundownOverlay } from '@/store/apis/rundownOverlaysApi'
import { describeModel, getOverlayModel } from '@/lib/overlays/catalog'
import { OverlayWidgetFields } from './OverlayWidgetFields'
import { OverlayThumbnail } from './OverlayThumbnail'
import { OVERLAY_COLOR_OPTIONS } from './overlayColors'

const LAYERS = [1, 2, 3, 4, 5, 6, 7]
const DISPLAY_FILTERS = ['', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']

const sectionSx = {
  bgcolor: 'background.neutral',
  backgroundImage: 'none',
  '&::before': { display: 'none' },
  borderRadius: '4px',
} as const

// Port of etalon PropertyChoiceForm: name / layer / color beside the preview,
// collapsible sections below, then Delete · Cancel · SAVE centered.
// One SAVE persists both the settings and the widget fields; the widget
// fields are validated against the overlay's model first, so an invalid field
// blocks the save and is shown inline.
export function OverlayPropertiesForm({
  overlay, onSaveSettings, onSaveWidget, onDelete, onCancel,
}: {
  overlay: RundownOverlay
  onSaveSettings: (patch: Partial<RundownOverlay>) => void
  onSaveWidget: (widget: Record<string, unknown>) => void
  onDelete: () => void
  onCancel: () => void
}) {
  const [widgetName, setWidgetName] = useState(overlay.widgetName)
  const [layer, setLayer] = useState(overlay.layer)
  const [color, setColor] = useState(overlay.color)
  const [displayFilter, setDisplayFilter] = useState(overlay.displayFilter ?? '')
  const [isFullscreen, setIsFullscreen] = useState(overlay.isFullscreen)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const zodModel = getOverlayModel(overlay.model)
  const hasFields = describeModel(overlay.model).length > 0
  const { control, handleSubmit } = useForm({
    resolver: zodModel ? zodResolver(zodModel as never) : undefined,
    defaultValues: overlay.data.widget,
  })

  const save = handleSubmit((widget) => {
    onSaveSettings({
      widgetName, layer, color, displayFilter, isFullscreen,
    })
    onSaveWidget(widget as Record<string, unknown>)
  })

  return (
    <Box component="form"
      noValidate
      onSubmit={save}
      sx={{ maxWidth: 856, mx: 'auto' }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <TextField variant="filled"
            label="Widget name"
            value={widgetName}
            onChange={(e) => setWidgetName(e.target.value)} />
          <TextField select
            variant="filled"
            label="Layer"
            value={layer}
            onChange={(e) => setLayer(Number(e.target.value))}>
            {LAYERS.map((n) => (
              <MenuItem key={n}
                value={n}>
                {n}
              </MenuItem>
            ))}
          </TextField>
          <TextField select
            variant="filled"
            label="Color"
            value={color}
            onChange={(e) => setColor(Number(e.target.value))}>
            {OVERLAY_COLOR_OPTIONS.map(({ id, name, hex }) => (
              <MenuItem key={id}
                value={id}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Box sx={{ width: 16, height: 16, bgcolor: hex, flexShrink: 0 }} />
                  {name}
                </Box>
              </MenuItem>
            ))}
          </TextField>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <OverlayThumbnail src={overlay.previewImg}
            label={overlay.category ?? overlay.model}
            width={376}
            height={212} />
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, my: 3 }}>
        {hasFields ? (
          <Accordion defaultExpanded
            disableGutters
            sx={sectionSx}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="h5">
                Fields
              </Typography>
            </AccordionSummary>
            <AccordionDetails>
              <OverlayWidgetFields model={overlay.model}
                control={control} />
            </AccordionDetails>
          </Accordion>
        ) : null}
        <Accordion disableGutters
          sx={sectionSx}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="h5">
              More settings
            </Typography>
          </AccordionSummary>
          <AccordionDetails sx={{
            display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3, alignItems: 'center',
          }}>
            <TextField select
              variant="filled"
              label="Display filter"
              value={displayFilter}
              onChange={(e) => setDisplayFilter(e.target.value)}>
              {DISPLAY_FILTERS.map((v) => (
                <MenuItem key={v || 'default'}
                  value={v}>
                  {v || 'default'}
                </MenuItem>
              ))}
            </TextField>
            <FormControlLabel label="Is fullscreen"
              labelPlacement="start"
              sx={{ justifySelf: 'start', ml: 0, gap: 1 }}
              control={<Switch checked={isFullscreen}
                onChange={(e) => setIsFullscreen(e.target.checked)} />} />
          </AccordionDetails>
        </Accordion>
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'center', gap: 2 }}>
        <Button color="error"
          onClick={() => setConfirmDelete(true)}>
          Delete
        </Button>
        <Button size="large"
          onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit"
          variant="contained"
          size="large">
          Save
        </Button>
      </Box>

      <Dialog open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        slotProps={{ paper: { sx: { bgcolor: 'background.neutral', backgroundImage: 'none' } } }}>
        <DialogTitle sx={{ bgcolor: 'background.shark' }}>
          Delete rundown template?
        </DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <DialogContentText sx={{ color: 'background.porcelain' }}>
            {`Are you sure you want to delete "${overlay.widgetName}" from this rundown?`}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)}>
            Cancel
          </Button>
          <Button color="error"
            variant="contained"
            onClick={() => {
              setConfirmDelete(false)
              onDelete()
            }}>
            Yes, delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
