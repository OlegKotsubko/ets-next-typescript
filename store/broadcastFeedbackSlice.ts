import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

// Ephemeral UI state (never server data): the last broadcast failure to show the
// operator, plus the overlays whose cards are known to be stale.
type BroadcastFeedbackState = {
  failure: { message: string; at: number } | null
  staleOverlayIds: number[]
}
const initialState: BroadcastFeedbackState = { failure: null, staleOverlayIds: [] }

const broadcastFeedbackSlice = createSlice({
  name: 'broadcastFeedback',
  initialState,
  reducers: {
    broadcastFailed(state, action: PayloadAction<{ message: string; stale: boolean; overlayId?: number }>) {
      // `at` re-triggers the snackbar when the same message repeats.
      state.failure = { message: action.payload.message, at: Date.now() }
      const { stale, overlayId } = action.payload
      if (stale && typeof overlayId === 'number' && !state.staleOverlayIds.includes(overlayId)) {
        state.staleOverlayIds.push(overlayId)
      }
    },
    dismissBroadcastFailure(state) {
      state.failure = null
    },
  },
})

export const { broadcastFailed, dismissBroadcastFailure } = broadcastFeedbackSlice.actions
export default broadcastFeedbackSlice.reducer
