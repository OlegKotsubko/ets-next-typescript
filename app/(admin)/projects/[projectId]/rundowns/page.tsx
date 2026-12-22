'use client'
import { use, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Alert, Box, Button, Card, Container, Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import { useListRundownsQuery, useCreateRundownMutation } from '@/store/apis/rundownsApi'
import { getErrorMessage } from '@/lib/errors/getErrorMessage'
import type { Rundown } from '@/lib/entities/rundowns'
import { RundownCard } from '@/components/admin/rundowns/RundownCard'

// Port of etalon pages/rundowns/Rundowns.js (+ CreateNewRundown,
// RundownEmptyState): a grid of rundown cards with "Add new rundown" under it,
// or the "Whoops!" empty state. Adding creates "New Rundown N" and opens it in
// the editor; rename / delete live in the editor's Edit-rundown dialog.
export default function RundownsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = use(params)
  const router = useRouter()
  const { data: rundowns = [], isLoading, isError } = useListRundownsQuery(projectId)
  const [createRundown, { isLoading: isCreating }] = useCreateRundownMutation()
  const [createError, setCreateError] = useState<string | null>(null)

  async function add() {
    setCreateError(null)
    try {
      const created = await createRundown({
        projectId, data: { name: `New Rundown ${rundowns.length + 1}` },
      }).unwrap() as Rundown
      router.push(`/projects/${projectId}/rundowns/${created.id}`)
    } catch (err) {
      setCreateError(getErrorMessage(err, 'Failed to create rundown.'))
    }
  }

  const addButton = (
    <Button variant="contained"
      color="secondary"
      size="large"
      startIcon={<AddIcon />}
      disabled={isCreating}
      onClick={add}>
      Add new rundown
    </Button>
  )
  const errors = (
    <>
      {isError ? (
        <Alert severity="error"
          sx={{ mb: 2 }}>
          Failed to load rundowns — please refresh.
        </Alert>
      ) : null}
      {createError ? (
        <Alert severity="error"
          sx={{ mb: 2 }}>
          {createError}
        </Alert>
      ) : null}
    </>
  )

  if (isLoading) return null

  if (!isError && rundowns.length === 0) {
    return (
      <Container sx={{ pt: 30, pb: 4 }}>
        {errors}
        <Card sx={{ maxWidth: 900, mx: 'auto' }}>
          <Box sx={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            px: 5,
            py: 14,
            bgcolor: 'background.paper',
            textAlign: 'center',
          }}>
            <Box sx={{
              position: 'absolute', top: 0, left: 0, bottom: 0, width: 4, bgcolor: 'background.neutral',
            }} />
            <Typography variant="h2"
              sx={{ fontSize: 64, mb: 0 }}>
              Whoops!
            </Typography>
            <Box sx={{ mt: 5, mb: 8 }}>
              <Typography>
                There is nothing here yet
              </Typography>
              <Typography>
                Add your first rundown
              </Typography>
            </Box>
            {addButton}
          </Box>
        </Card>
      </Container>
    )
  }

  return (
    <Container sx={{ pt: 23, pb: 4 }}>
      {errors}
      <Box sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(248px, 1fr))',
        gap: 3,
        mb: 6,
      }}>
        {rundowns.map((r: Rundown) => (
          <RundownCard key={r.id}
            rundown={r}
            projectId={projectId} />
        ))}
      </Box>
      <Box sx={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2,
      }}>
        {addButton}
      </Box>
    </Container>
  )
}
