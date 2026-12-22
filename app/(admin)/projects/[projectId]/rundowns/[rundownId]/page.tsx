'use client'
import { use, useState } from 'react'
import { Box, Typography } from '@mui/material'
import { listOverlays } from '@/lib/overlays/catalog'
import { useGetProjectQuery } from '@/store/apis/projectsApi'
import { useGetRundownQuery } from '@/store/apis/rundownsApi'
import {
  useListRundownOverlaysQuery, useCreateRundownOverlayMutation, useUpdateRundownOverlayMutation,
  useDeleteRundownOverlayMutation, useReorderRundownOverlaysMutation, type RundownOverlay,
} from '@/store/apis/rundownOverlaysApi'
import { RundownOverlayListing } from '@/components/admin/overlays/RundownOverlayListing'
import { RundownOverlayHeader } from '@/components/admin/overlays/RundownOverlayHeader'
import { OverlayTemplateGrid } from '@/components/admin/overlays/OverlayTemplateGrid'
import { OverlayPropertiesForm } from '@/components/admin/overlays/OverlayPropertiesForm'

// Port of etalon pages/rundown/Rundown.js: the overlay listing on the left,
// the rundown header over either the template grid (nothing selected) or the
// selected overlay's properties form on the right.
export default function RundownEditorPage({ params }: { params: Promise<{ projectId: string; rundownId: string }> }) {
  const { projectId, rundownId } = use(params)
  const { data: project } = useGetProjectQuery(projectId)
  const { data: rundown } = useGetRundownQuery({ projectId, id: Number(rundownId) })
  const { data: overlays = [] } = useListRundownOverlaysQuery({ projectId, rundownId })
  const [createOverlay] = useCreateRundownOverlayMutation()
  const [updateOverlay] = useUpdateRundownOverlayMutation()
  const [deleteOverlay] = useDeleteRundownOverlayMutation()
  const [reorderOverlays] = useReorderRundownOverlaysMutation()

  const catalog = listOverlays(project?.overlayPacks ?? [])

  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [activeColors, setActiveColors] = useState<Set<number>>(new Set())
  const selected = overlays.find((o) => o.id === selectedId) ?? null

  function toggleColor(color: number) {
    setActiveColors((prev) => {
      const next = new Set(prev)
      if (next.has(color)) next.delete(color)
      else next.add(color)
      return next
    })
  }
  async function add(model: string) {
    const created = await createOverlay({ projectId, rundownId, data: { model } }).unwrap()
    setSelectedId(created.id)
  }
  function saveSettings(o: RundownOverlay, patch: Partial<RundownOverlay>) {
    updateOverlay({ projectId, rundownId, overlayId: o.id, data: patch as Record<string, unknown> })
  }
  function saveWidget(o: RundownOverlay, widget: Record<string, unknown>) {
    updateOverlay({ projectId, rundownId, overlayId: o.id, data: { widget } })
  }
  async function remove(id: number) {
    await deleteOverlay({ projectId, rundownId, overlayId: id })
    setSelectedId((cur) => (cur === id ? null : cur))
  }

  return (
    <Box sx={{
      p: 2,
      height: '100%',
      display: 'grid',
      gap: 3,
      gridTemplateColumns: { xs: '1fr', md: '400px minmax(0, 1024px)', lg: '496px minmax(0, 1024px)' },
    }}>
      <Box sx={{ minHeight: 0 }}>
        <RundownOverlayListing overlays={overlays}
          activeColors={activeColors}
          selectedId={selectedId}
          onToggleColor={toggleColor}
          onResetColors={() => setActiveColors(new Set())}
          onSelect={setSelectedId}
          onReorder={(orderedIds) => reorderOverlays({ projectId, rundownId, orderedIds })} />
      </Box>
      <Box sx={{ minHeight: 0, overflowY: 'auto', pb: 10 }}>
        {rundown ? (
          <RundownOverlayHeader key={rundown.id}
            rundown={rundown}
            projectId={projectId} />
        ) : (
          <Typography color="text.secondary">
            Loading rundown…
          </Typography>
        )}
        <Box sx={{ py: 3 }}>
          {selected ? (
            <OverlayPropertiesForm key={selected.id}
              overlay={selected}
              onSaveSettings={(patch) => saveSettings(selected, patch)}
              onSaveWidget={(widget) => saveWidget(selected, widget)}
              onDelete={() => remove(selected.id)}
              onCancel={() => setSelectedId(null)} />
          ) : (
            <OverlayTemplateGrid entries={catalog}
              onPick={add} />
          )}
        </Box>
      </Box>
    </Box>
  )
}
