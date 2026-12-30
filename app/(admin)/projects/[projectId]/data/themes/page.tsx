'use client'
import { use, useState } from 'react'
import {
  Alert, Box, LinearProgress, Snackbar, Typography,
} from '@mui/material'
import { PageHeader } from '@/components/admin/crud/PageHeader'
import { CssPanel } from '@/components/admin/theme/CssPanel'
import { FontsPanel, type Notify } from '@/components/admin/theme/FontsPanel'
import { useGetThemeQuery } from '@/store/apis/themeApi'

export default function ThemePage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params)
  const { data: theme, isError } = useGetThemeQuery(projectId)
  const [notice, setNotice] = useState<{ text: string; severity: 'success' | 'error' } | null>(null)
  const [open, setOpen] = useState(false)

  const notify: Notify = (text, severity = 'success') => {
    setNotice({ text, severity })
    setOpen(true)
  }

  return (
    <Box>
      <PageHeader title="Theme"
        entity="Theme" />
      <Typography color="text.secondary"
        sx={{ mb: 3 }}>
        Used by this tournament&apos;s Preview and Air. Reload them to see changes.
      </Typography>
      {theme ? (
        <Box key={projectId}
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' },
            gap: 4,
            alignItems: 'start',
          }}>
          <CssPanel projectId={projectId}
            theme={theme}
            onSaved={() => notify('CSS saved. Reload Preview and Air to see it.')} />
          <FontsPanel projectId={projectId}
            theme={theme}
            notify={notify} />
        </Box>
      ) : isError ? (
        <Alert severity="error">
          Failed to load the theme — please refresh.
        </Alert>
      ) : (
        <LinearProgress aria-label="Loading theme" />
      )}
      <Snackbar open={open}
        autoHideDuration={4000}
        onClose={() => setOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Alert severity={notice?.severity}
          variant="filled"
          onClose={() => setOpen(false)}>
          {notice?.text}
        </Alert>
      </Snackbar>
    </Box>
  )
}
