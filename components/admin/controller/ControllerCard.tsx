'use client'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Box, Button, Card, Chip, Collapse, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  IconButton, Tooltip, Typography,
} from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import DeleteForeverIcon from '@mui/icons-material/DeleteForever'
import CreateIcon from '@mui/icons-material/Create'
import CloseIcon from '@mui/icons-material/Close'
import VisibilityIcon from '@mui/icons-material/Visibility'
import FilterListSharpIcon from '@mui/icons-material/FilterListSharp'
import LayersSharpIcon from '@mui/icons-material/LayersSharp'
import ViewQuiltSharpIcon from '@mui/icons-material/ViewQuiltSharp'
import { useDeleteRundownOverlayMutation, type RundownOverlay } from '@/store/apis/rundownOverlaysApi'
import {
  usePreviewMutation, useHideMutation, useLiveUpdateMutation,
} from '@/store/apis/broadcastApi'
import { describeModel, getOverlayModel } from '@/lib/overlays/catalog'
import type { RootState } from '@/store'
import { overlayColor } from '@/components/admin/overlays/overlayColors'
import { OverlayThumbnail } from '@/components/admin/overlays/OverlayThumbnail'
import { OverlayWidgetFields } from '@/components/admin/overlays/OverlayWidgetFields'
import { cardButtonId } from './buttonIds'
import { MetaItem, WidgetButton } from './ControllerPrimitives'
import { useControllerStinger } from './StingerContext'

// Port of etalon ControllerCard (+ Body / AllButtons / Form) and useWidget.
// Live state (staged / on-air) is derived from the rundown's SSE sets, not a
// persisted flag. The card owns one RHF form, so Stage / Live-update always
// submit the operator's CURRENT field values (etalon: the Preview button IS the
// form submit).
export function ControllerCard({
  overlay, projectId, rundownId, isPreview, isAir,
}: {
  overlay: RundownOverlay
  projectId: string
  rundownId: string | number
  isPreview: boolean
  isAir: boolean
}) {
  const [open, setOpen] = useState(false)
  // Set when a publish came back 404: the cached list still shows this overlay
  // but the row is gone, so every button on the card is a no-op until reload.
  const isStale = useSelector((st: RootState) => st.broadcastFeedback.staleOverlayIds.includes(overlay.id))
  const stageTitle = isStale
    ? 'This overlay was deleted — refresh the page'
    : (isPreview ? 'Hide from preview' : 'Stage to preview')
  const [preview] = usePreviewMutation()
  const { activeStinger } = useControllerStinger()
  const [hide] = useHideMutation()
  const [liveUpdate] = useLiveUpdateMutation()
  const [deleteOverlay] = useDeleteRundownOverlayMutation()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const ctx = { projectId, rundownId }
  const isLive = isPreview || isAir

  // Live-update only applies to models that declare at least one such field.
  const hasLiveField = describeModel(overlay.model).some((f) => f.can_live_update)
  const zodModel = getOverlayModel(overlay.model)
  const { control, handleSubmit } = useForm({
    resolver: zodModel ? zodResolver(zodModel as never) : undefined,
    defaultValues: overlay.data.widget,
  })

  // Stage the current field values to preview (validates + persists server-side).
  // An invalid form opens the fields so the operator sees why nothing staged
  // (etalon ControllerCardForm: `!isValid && isSubmitting → toggleSettings(true)`).
  const stage = handleSubmit(
    (values) => { preview({ ...ctx, overlayId: overlay.id, widget: values as Record<string, unknown>, stinger: activeStinger }) },
    () => setOpen(true),
  )
  // Etalon toggle: staging when idle, hiding from preview when already staged.
  const onStageToggle = () => {
    if (isPreview) hide({ ...ctx, overlayId: overlay.id, channel: 'preview' })
    else stage()
  }
  // Push the current field values to whatever is already on air (live_update).
  const onLive = handleSubmit((values) => {
    liveUpdate({ ...ctx, overlayId: overlay.id, widget: values as Record<string, unknown> })
  })

  async function hideEverything() {
    await hide({ ...ctx, overlayId: overlay.id, channel: 'air' })
    await hide({ ...ctx, overlayId: overlay.id, channel: 'preview' })
  }

  const category = overlay.category ?? overlay.model

  return (
    <Box>
      <Card sx={{
        position: 'relative',
        borderRadius: '2px',
        py: 1,
        pl: 1.5,
        pr: 1,
        transition: 'background 0.3s ease-in-out',
        bgcolor: 'background.default',
      }}>
        <Box sx={{
          position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: overlayColor(overlay.color),
        }} />
        <Box sx={{ display: 'flex', gap: 1 }}>
          <WidgetButton aria-label={open ? 'Close fields' : 'Edit fields'}
            onClick={() => setOpen((v) => !v)}>
            {open ? <CloseIcon fontSize="large" /> : <CreateIcon fontSize="large" />}
          </WidgetButton>
          <Box sx={{
            display: 'flex', justifyContent: 'space-between', flexGrow: 1, gap: 2, minWidth: 0,
          }}>
            <Box sx={{ display: 'flex', gap: { xs: 1, lg: 2 }, minWidth: 0 }}>
              <Box sx={{ display: { xs: 'none', lg: 'block' }, flexShrink: 0 }}>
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
                  {isStale ? (
                    <Chip size="small"
                      color="error"
                      label="Deleted — refresh" />
                  ) : null}
                </Box>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Tooltip title={stageTitle}>
                {/* span: MUI needs a live element to hang the tooltip on when
                    the button inside is disabled. */}
                <span>
                  <WidgetButton id={cardButtonId(overlay.id, 'preview')}
                    aria-label={isPreview ? 'Hide from preview' : 'Stage to preview'}
                    disabled={isStale}
                    isActive={isPreview}
                    activeColor="secondary.main"
                    onClick={onStageToggle}>
                    <VisibilityIcon fontSize="large" />
                  </WidgetButton>
                </span>
              </Tooltip>
              {isAir ? (
                <Tooltip title="Hide (air + preview)">
                  <span>
                    <WidgetButton id={cardButtonId(overlay.id, 'air')}
                      aria-label="Hide"
                      disabled={isStale}
                      isActive
                      activeColor="warning.main"
                      onClick={hideEverything}>
                      <CloseIcon fontSize="large"
                        sx={{ color: 'background.paper' }} />
                    </WidgetButton>
                  </span>
                </Tooltip>
              ) : null}
            </Box>
          </Box>
        </Box>
      </Card>
      <Collapse in={open}>
        {/* Etalon ControllerCardForm + DefaultWidget + BaseWidget: the fields,
            then delete (locked while live) · UPDATE (live-update). */}
        <Card elevation={0}
          square
          sx={{ bgcolor: 'background.shark' }}>
          <Box sx={{ px: 1, pt: 1 }}>
            <OverlayWidgetFields model={overlay.model}
              projectId={projectId}
              control={control}
              locked={isLive} />
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box sx={{ p: 0.5 }}>
              <Tooltip title={isLive ? 'Hide it before deleting' : 'Delete from this rundown'}>
                <span>
                  <IconButton aria-label={`Delete ${overlay.widgetName}`}
                    disabled={isLive || isStale}
                    onClick={() => setConfirmDelete(true)}
                    sx={{
                      borderRadius: '2px',
                      color: 'background.jumbo',
                      '&:hover': { color: 'background.porcelain' },
                    }}>
                    {isLive ? <DeleteForeverIcon /> : <DeleteIcon />}
                  </IconButton>
                </span>
              </Tooltip>
            </Box>
            {hasLiveField ? (
              <Box sx={{ pr: 1, py: 1 }}>
                <Button variant="contained"
                  disabled={isStale || !isLive}
                  onClick={onLive}>
                  Update
                </Button>
              </Box>
            ) : null}
          </Box>
        </Card>
      </Collapse>
      <Dialog open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        slotProps={{ paper: { sx: { bgcolor: 'background.neutral', backgroundImage: 'none' } } }}>
        <DialogTitle sx={{ bgcolor: 'background.shark' }}>
          Confirm deleting
        </DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <DialogContentText sx={{ color: 'background.porcelain' }}>
            {`Please confirm deleting "${overlay.widgetName}" from this rundown.`}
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
              deleteOverlay({ projectId, rundownId: String(rundownId), overlayId: overlay.id })
            }}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
