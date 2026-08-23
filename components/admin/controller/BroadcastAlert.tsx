'use client'
import { Alert, Snackbar } from '@mui/material'
import { useDispatch, useSelector } from 'react-redux'
import { dismissBroadcastFailure } from '@/store/broadcastFeedbackSlice'
import type { RootState } from '@/store'

// The controller's one place for "that press did not land". Publishing is
// fire-and-forget, so without this a failed take is indistinguishable from a
// dead button. Errors persist until dismissed — an operator mid-show should not
// have a broadcast failure time out behind their back.
export function BroadcastAlert() {
  const failure = useSelector((s: RootState) => s.broadcastFeedback.failure)
  const dispatch = useDispatch()

  return (
    <Snackbar open={!!failure}
      key={failure?.at}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      onClose={(_, reason) => { if (reason !== 'clickaway') dispatch(dismissBroadcastFailure()) }}>
      <Alert severity="error"
        variant="filled"
        onClose={() => dispatch(dismissBroadcastFailure())}>
        {failure?.message}
      </Alert>
    </Snackbar>
  )
}
