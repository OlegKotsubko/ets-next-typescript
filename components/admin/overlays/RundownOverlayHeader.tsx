'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Box, Button, Card, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  IconButton, TextField, Tooltip, Typography,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import EditIcon from '@mui/icons-material/Edit'
import ImageIcon from '@mui/icons-material/Image'
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight'
import type { Rundown } from '@/lib/entities/rundowns'
import { useDeleteRundownMutation, useUpdateRundownMutation } from '@/store/apis/rundownsApi'
import { MediaField } from '@/components/admin/media/MediaField'

const dialogPaper = { paper: { sx: { bgcolor: 'background.neutral', backgroundImage: 'none' } } }

function RundownImage({ src }: { src: string | null }) {
  return (
    <Box sx={{
      width: 140,
      height: 140,
      flexShrink: 0,
      p: 2,
      borderRadius: '2px',
      bgcolor: 'background.default',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}>
      {src ? (
        <Box component="img"
          src={src}
          alt=""
          sx={{ width: '100%', height: '100%', objectFit: 'contain' }} />
      ) : (
        <ImageIcon sx={{ fontSize: 120, color: 'background.porcelain' }} />
      )}
    </Box>
  )
}

// Port of etalon RundownOverlayHeader + EditRundown: the clickable rundown
// banner (image, name with a hover pen, × back to the listing, GET STARTED →
// controller). Clicking it opens the edit dialog (rename / delete).
export function RundownOverlayHeader({ rundown, projectId }: { rundown: Rundown; projectId: string }) {
  const router = useRouter()
  const [editOpen, setEditOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [name, setName] = useState(rundown.name)
  const [image, setImage] = useState<string | null>(rundown.image)
  const [uploading, setUploading] = useState(false)
  const [updateRundown, { isLoading: isSaving }] = useUpdateRundownMutation()
  const [deleteRundown] = useDeleteRundownMutation()
  const listHref = `/projects/${projectId}/rundowns`

  function openEdit() {
    setName(rundown.name)
    setImage(rundown.image)
    setUploading(false)
    setEditOpen(true)
  }
  async function save() {
    // Send the image only when it changed (null removes it).
    const data = image === rundown.image ? { name } : { name, image }
    await updateRundown({ projectId, id: rundown.id, data }).unwrap()
    setEditOpen(false)
  }
  async function remove() {
    setConfirmOpen(false)
    await deleteRundown({ projectId, id: rundown.id }).unwrap()
    router.push(listHref)
  }

  return (
    <>
      <Card role="button"
        tabIndex={0}
        aria-label="Edit rundown"
        onClick={openEdit}
        onKeyDown={(e) => { if (e.key === 'Enter') openEdit() }}
        sx={{
          cursor: 'pointer',
          position: 'relative',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 2,
          width: '100%',
          px: { xs: 2, lg: 11 },
          py: { xs: 2, lg: 3 },
          bgcolor: 'background.shark',
          '&::before': {
            content: '""', position: 'absolute', top: 0, left: 0, bottom: 0, width: 4, bgcolor: 'background.neutral',
          },
        }}>
        <Box sx={{
          position: 'absolute', top: 8, right: 8, zIndex: 1,
        }}>
          <Tooltip title="To rundowns listing">
            <IconButton component={Link}
              href={listHref}
              aria-label="To rundowns listing"
              onClick={(e) => e.stopPropagation()}>
              <CloseIcon />
            </IconButton>
          </Tooltip>
        </Box>
        <Box sx={{
          display: 'flex', alignItems: 'center', gap: 4, minWidth: 0,
        }}>
          <RundownImage src={rundown.image} />
          <Typography variant="h3"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              minWidth: 0,
              '& .pen': { opacity: 0, transition: (t) => t.transitions.create(['opacity']) },
              '&:hover .pen': { opacity: 1 },
            }}>
            <Box component="span"
              sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {rundown.name}
            </Box>
            <EditIcon className="pen" />
          </Typography>
        </Box>
        <Button component={Link}
          href={`/projects/${projectId}/rundowns/${rundown.id}/controller`}
          onClick={(e: React.MouseEvent) => e.stopPropagation()}
          variant="contained"
          size="large"
          endIcon={<KeyboardArrowRightIcon />}
          sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
          Get Started
        </Button>
      </Card>

      <Dialog open={editOpen}
        onClose={() => setEditOpen(false)}
        fullWidth
        maxWidth="sm"
        slotProps={dialogPaper}>
        <DialogTitle sx={{ bgcolor: 'background.shark' }}>
          Edit rundown
        </DialogTitle>
        <DialogContent sx={{
          display: 'flex', flexDirection: 'column', gap: 3, px: 3, py: '16px !important',
        }}>
          <TextField variant="filled"
            fullWidth
            label="Rundown name"
            value={name}
            onChange={(e) => setName(e.target.value)} />
          <MediaField projectId={projectId}
            label="Rundown image"
            kind="image"
            shape="square"
            value={image}
            onChange={(next) => setImage(next as string | null)}
            onBusyChange={setUploading} />
        </DialogContent>
        <DialogActions sx={{ p: 1, height: 58 }}>
          <Button color="error"
            sx={{ mr: 'auto' }}
            onClick={() => {
              setEditOpen(false)
              setConfirmOpen(true)
            }}>
            Delete
          </Button>
          <Button onClick={() => setEditOpen(false)}>
            Cancel
          </Button>
          <Button variant="contained"
            color="secondary"
            disabled={!name.trim() || isSaving || uploading}
            onClick={save}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        slotProps={dialogPaper}>
        <DialogTitle sx={{ bgcolor: 'background.shark' }}>
          Delete rundown?
        </DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <DialogContentText sx={{ color: 'background.porcelain' }}>
            {`Are you sure you want to delete ${rundown.name}? Any of its titles on air will be taken off.`}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmOpen(false)}>
            Cancel
          </Button>
          <Button color="error"
            variant="contained"
            onClick={remove}>
            Yes, delete
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
