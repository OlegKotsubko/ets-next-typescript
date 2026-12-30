'use client'
import { useMemo, useState, type FormEvent } from 'react'
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Box, Button, Dialog, DialogActions,
  DialogContent, DialogContentText, DialogTitle, FormControlLabel, MenuItem, Switch, TextField, Typography,
} from '@mui/material'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import type { RundownOverlay } from '@/store/apis/rundownOverlaysApi'
import { OverlayThumbnail } from './OverlayThumbnail'
import { PreviewSelect } from '@/components/admin/media/PreviewSelect'
import type { MediaOptions } from '@/components/admin/media/types'
import { OVERLAY_COLOR_OPTIONS } from './overlayColors'

const LAYERS = [1, 2, 3, 4, 5, 6, 7]
const DISPLAY_FILTERS = ['', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']

const sectionSx = {
  bgcolor: 'background.neutral',
  backgroundImage: 'none',
  '&::before': { display: 'none' },
  borderRadius: '4px',
} as const

type MediaKey = 'inMixer' | 'outMixer' | 'innerMixer' | 'backgroundVideo' | 'backgroundImage'
const MEDIA_KEYS: MediaKey[] = ['inMixer', 'outMixer', 'innerMixer', 'backgroundVideo', 'backgroundImage']
type CutKey = 'inTransitionCutPoint' | 'outTransitionCutPoint'

// Cut points are edited as text (so the field can be empty) and saved as ms.
const cutToText = (v: number | null) => (v === null ? '' : String(v))
const textToCut = (v: string) => (v.trim() === '' ? null : Number(v))

// Port of etalon PropertyChoiceForm: name / layer / color beside the preview,
// collapsible sections below, then Delete · Cancel · SAVE centered.
// Like the etalon, the editor holds only the template's settings — the
// widget fields (`data.widget`) are edited live from the controller card.
export function OverlayPropertiesForm({
  overlay, media, onSave, onDelete, onCancel, saving = false, error = null,
}: {
  overlay: RundownOverlay
  media: MediaOptions
  onSave: (patch: Partial<RundownOverlay>) => void
  /** Omit for a template that is not in the rundown yet: there is nothing to delete. */
  onDelete?: () => void
  onCancel: () => void
  saving?: boolean
  error?: string | null
}) {
  const [widgetName, setWidgetName] = useState(overlay.widgetName)
  const [layer, setLayer] = useState(overlay.layer)
  const [color, setColor] = useState(overlay.color)
  const [displayFilter, setDisplayFilter] = useState(overlay.displayFilter ?? '')
  const [isFullscreen, setIsFullscreen] = useState(overlay.isFullscreen)
  const [urls, setUrls] = useState<Record<MediaKey, string | null>>({
    inMixer: overlay.inMixer,
    outMixer: overlay.outMixer,
    innerMixer: overlay.innerMixer,
    backgroundVideo: overlay.backgroundVideo,
    backgroundImage: overlay.backgroundImage,
  })
  const [cuts, setCuts] = useState<Record<CutKey, string>>({
    inTransitionCutPoint: cutToText(overlay.inTransitionCutPoint),
    outTransitionCutPoint: cutToText(overlay.outTransitionCutPoint),
  })
  const [confirmDelete, setConfirmDelete] = useState(false)

  function save(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    onSave({
      widgetName,
      layer,
      color,
      displayFilter,
      isFullscreen,
      ...urls,
      inTransitionCutPoint: textToCut(cuts.inTransitionCutPoint),
      outTransitionCutPoint: textToCut(cuts.outTransitionCutPoint),
    })
  }

  const mediaSelect = (key: MediaKey, label: string, options: MediaOptions[keyof MediaOptions], kind: 'video' | 'image' = 'video') => (
    <PreviewSelect label={label}
      kind={kind}
      value={urls[key]}
      options={options}
      onChange={(url) => setUrls((prev) => ({ ...prev, [key]: url }))} />
  )
  const cutField = (key: CutKey, label: string) => (
    <TextField variant="filled"
      type="number"
      label={label}
      value={cuts[key]}
      slotProps={{ htmlInput: { min: 0, step: 1 } }}
      onChange={(e) => setCuts((prev) => ({ ...prev, [key]: e.target.value }))} />
  )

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
        <Accordion disableGutters
          sx={sectionSx}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="h5">
              More settings
            </Typography>
          </AccordionSummary>
          {/* Etalon AdditionalSettings: stingers + cut points on the left,
              background beds and routing on the right. */}
          <AccordionDetails sx={{
            display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3, alignItems: 'start',
          }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 2 }}>
                {cutField('inTransitionCutPoint', 'In Cut Point')}
                {mediaSelect('inMixer', 'Mixer In', media.mixers)}
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 2 }}>
                {cutField('outTransitionCutPoint', 'Out Cut Point')}
                {mediaSelect('outMixer', 'Out Mixer', media.mixers)}
              </Box>
              {mediaSelect('innerMixer', 'Inner Mixer', media.mixers)}
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {mediaSelect('backgroundVideo', 'Background Video', media.backgroundVideos)}
              {mediaSelect('backgroundImage', 'Background Image', media.backgroundImages, 'image')}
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
                sx={{ ml: 0, gap: 1 }}
                control={<Switch checked={isFullscreen}
                  onChange={(e) => setIsFullscreen(e.target.checked)} />} />
            </Box>
          </AccordionDetails>
        </Accordion>
      </Box>

      {error ? (
        <Alert severity="error"
          sx={{ mb: 2 }}>
          {error}
        </Alert>
      ) : null}
      <Box sx={{ display: 'flex', justifyContent: 'center', gap: 2 }}>
        {onDelete ? (
          <Button color="error"
            onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
        ) : null}
        <Button size="large"
          onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit"
          variant="contained"
          size="large"
          disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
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
              onDelete?.()
            }}>
            Yes, delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
