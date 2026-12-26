'use client'
import { useRef, useState } from 'react'
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogContent, DialogTitle, IconButton, Tooltip, Typography,
} from '@mui/material'
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined'
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined'
import CheckIcon from '@mui/icons-material/Check'
import CloseIcon from '@mui/icons-material/Close'
import { useMediaUpload } from '@/components/admin/media/useMediaUpload'
import { MediaPreview } from '@/components/admin/media/MediaPreview'
import type { UploadedMeta } from '@/components/admin/media/types'
import { copyText } from '@/lib/clipboard'

// A relative address (local-storage mode) is copied as a full one.
const fullUrl = (url: string) => (url.startsWith('/') ? `${window.location.origin}${url}` : url)

// File Management: uploads files into the shared `assets/` folder of the bucket
// and offers each one's public address to copy. Only this session's uploads are
// shown (the bucket is never listed); deleting is done by hand in the bucket.
export function FileManagerDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { upload, uploading, error, clearError } = useMediaUpload(null)
  const [files, setFiles] = useState<UploadedMeta[]>([])
  const [copied, setCopied] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)

  async function onPick(list: FileList | null) {
    if (!list) return
    for (const file of Array.from(list)) {
      const meta = await upload(file)
      if (meta) setFiles((prev) => [meta, ...prev])
    }
    if (input.current) input.current.value = ''
  }

  async function copy(url: string) {
    if (await copyText(fullUrl(url))) setCopied(url)
  }

  return (
    <Dialog open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        File Management
        <IconButton aria-label="Close"
          onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography variant="body2"
          color="text.secondary">
          Files are saved to the shared assets folder. Copy a file&apos;s address to use it anywhere.
        </Typography>
        <Box>
          <input ref={input}
            hidden
            multiple
            type="file"
            accept="image/*,video/*"
            data-testid="file-input"
            onChange={(e) => { clearError(); onPick(e.target.files) }} />
          <Button variant="contained"
            disabled={uploading}
            startIcon={uploading ? <CircularProgress size={18} /> : <CloudUploadOutlinedIcon />}
            onClick={() => input.current?.click()}>
            {uploading ? 'Uploading…' : 'Choose files'}
          </Button>
        </Box>
        {error && <Alert severity="error">
          {error}
        </Alert>}
        {files.map((f) => (
          <Box key={f.url}
            sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <MediaPreview url={f.url}
              kind="any"
              label={f.name}
              shape="square"
              compact />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap>
                {f.name}
              </Typography>
              <Typography variant="caption"
                color="text.secondary"
                noWrap
                component="div">
                {fullUrl(f.url)}
              </Typography>
            </Box>
            <Tooltip title={copied === f.url ? 'Copied' : 'Copy path'}>
              <IconButton aria-label={`Copy path of ${f.name}`}
                onClick={() => copy(f.url)}>
                {copied === f.url ? <CheckIcon color="success" /> : <ContentCopyOutlinedIcon />}
              </IconButton>
            </Tooltip>
          </Box>
        ))}
      </DialogContent>
    </Dialog>
  )
}
