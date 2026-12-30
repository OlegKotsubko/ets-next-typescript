'use client'
import { useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import {
  Alert, Box, Button, Skeleton, Typography,
} from '@mui/material'
import { useSaveThemeCssMutation } from '@/store/apis/themeApi'
import { getErrorMessage } from '@/lib/errors/getErrorMessage'
import { EXAMPLE_CSS, missingFonts } from '@/lib/tournamentTheme/css'
import type { TournamentTheme } from '@/lib/tournamentTheme/types'
import { useUnsavedGuard } from './useUnsavedGuard'

// The editor needs a browser, and only this page should pay for downloading it.
const CssEditor = dynamic(() => import('./CssEditor'), {
  ssr: false,
  loading: () => (
    <Skeleton variant="rounded"
      height={400} />
  ),
})

export function CssPanel({ projectId, theme, onSaved }: {
  projectId: string
  theme: TournamentTheme
  onSaved: () => void
}) {
  const [saveCss, { isLoading: saving }] = useSaveThemeCssMutation()
  // null = nothing typed since the last save, so the saved CSS shows.
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [problems, setProblems] = useState(0)
  const insert = useRef<((text: string) => void) | null>(null)

  const text = draft ?? theme.css
  const dirty = text !== theme.css
  const missing = missingFonts(text, theme.fonts)
  useUnsavedGuard(dirty)

  async function save() {
    if (!dirty || saving) return
    setError(null)
    try {
      await saveCss({ projectId, css: text }).unwrap()
      // Keep what was typed while the request was on its way.
      setDraft((now) => (now === text ? null : now))
      onSaved()
    } catch (err) {
      setError(getErrorMessage(err, 'Saving the CSS failed — please try again.'))
    }
  }

  return (
    <Box component="section"
      aria-labelledby="theme-css-heading"
      sx={{ minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
        <Typography id="theme-css-heading"
          variant="h6"
          sx={{ fontWeight: 700, mr: 'auto' }}>
          CSS
        </Typography>
        <Button size="small"
          onClick={() => insert.current?.(EXAMPLE_CSS)}>
          Insert example
        </Button>
        <Button size="small"
          disabled={!dirty || saving}
          onClick={() => { setDraft(null); setError(null) }}>
          Reset
        </Button>
        <Button size="small"
          variant="contained"
          disabled={!dirty || saving}
          onClick={save}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </Box>
      {error && (
        <Alert severity="error"
          sx={{ mb: 1.5 }}>
          {error}
        </Alert>
      )}
      <Box sx={{ borderRadius: 1, overflow: 'hidden', fontSize: 14 }}>
        <CssEditor value={text}
          onChange={setDraft}
          onSave={save}
          onProblems={setProblems}
          onReady={(fn) => { insert.current = fn }} />
      </Box>
      {missing.length > 0 && (
        <Alert severity="warning"
          sx={{ mt: 1.5 }}>
          {`The CSS uses ${missing.join(', ')}, which ${missing.length === 1 ? 'is' : 'are'} not added to Fonts.`}
        </Alert>
      )}
      {problems > 0 && (
        <Alert severity="warning"
          sx={{ mt: 1.5 }}>
          The CSS has syntax problems, marked in the editor. You can still save it; the browser skips the parts it does not understand.
        </Alert>
      )}
    </Box>
  )
}
