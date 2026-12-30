'use client'
import { useState } from 'react'
import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText,
} from '@mui/material'
import { ClosableDialogTitle } from '@/components/admin/layout/ClosableDialogTitle'
import { getErrorMessage } from '@/lib/errors/getErrorMessage'

// Asks before a row is deleted. `onConfirm` must reject on failure (pass an
// RTK `.unwrap()`ed promise) so the error stays visible in the dialog.
export function ConfirmDeleteDialog({
  open, title, description, onConfirm, onClose,
}: {
  open: boolean
  title: string
  description: string
  onConfirm: () => Promise<unknown>
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function close() {
    if (busy) return
    setError(null)
    onClose()
  }

  async function confirm() {
    setBusy(true)
    setError(null)
    try {
      await onConfirm()
      onClose()
    } catch (err) {
      setError(getErrorMessage(err, 'Delete failed — please try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open}
      onClose={close}
      maxWidth="xs"
      fullWidth>
      <ClosableDialogTitle onClose={close}
        disabled={busy}>
        {title}
      </ClosableDialogTitle>
      <DialogContent>
        <DialogContentText>
          {description}
        </DialogContentText>
        {error && (
          <Alert severity="error"
            sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={close}
          disabled={busy}>
          Cancel
        </Button>
        <Button color="error"
          variant="contained"
          onClick={confirm}
          disabled={busy}>
          Delete
        </Button>
      </DialogActions>
    </Dialog>
  )
}
