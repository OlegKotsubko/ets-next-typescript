'use client'
import { use, useMemo, useState } from 'react'
import { Box, Typography } from '@mui/material'
import { listOverlays } from '@/lib/overlays/catalog'
import { draftOverlay } from '@/lib/overlays/draftOverlay'
import { getErrorMessage } from '@/lib/errors/getErrorMessage'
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
import type { MediaOptions } from '@/components/admin/media/types'
import { useListVideosQuery } from '@/store/apis/videosApi'
import { useListAssetsQuery } from '@/store/apis/assetsApi'
import type { Video } from '@/lib/entities/videos'
import type { Asset } from '@/lib/entities/assets'

// Port of etalon pages/rundown/Rundown.js: the overlay listing on the left,
// the rundown header over either the template grid (nothing selected) or the
// selected overlay's properties form on the right.
export default function RundownEditorPage({ params }: { params: Promise<{ projectId: string; rundownId: string }> }) {
  const { projectId, rundownId } = use(params)
  const { data: project } = useGetProjectQuery(projectId)
  const { data: rundown } = useGetRundownQuery({ projectId, id: Number(rundownId) })
  const { data: overlays = [] } = useListRundownOverlaysQuery({ projectId, rundownId })
  const [createOverlay, { isLoading: creating }] = useCreateRundownOverlayMutation()
  const [updateOverlay, { isLoading: updating }] = useUpdateRundownOverlayMutation()
  const [deleteOverlay] = useDeleteRundownOverlayMutation()
  const [reorderOverlays] = useReorderRundownOverlaysMutation()

  const { data: videos = [] } = useListVideosQuery(projectId) as { data?: Video[] }
  const { data: assets = [] } = useListAssetsQuery(projectId) as { data?: Asset[] }

  const catalog = listOverlays(project?.overlayPacks ?? [])
  // The tournament's media, split the way the More-settings pickers need it.
  const media = useMemo<MediaOptions>(() => {
    const pick = (rows: { name: string; url: string }[]) => rows.map(({ name, url }) => ({ name, url }))
    return {
      mixers: pick(videos.filter((v) => v.videoType === 'mixer')),
      backgroundVideos: pick(videos.filter((v) => v.videoType === 'background')),
      backgroundImages: pick(assets.filter((a) => a.assetType === 'background')),
    }
  }, [videos, assets])

  const [selectedId, setSelectedId] = useState<number | null>(null)
  // A template picked from the grid: only in the form until Save adds it.
  const [draft, setDraft] = useState<RundownOverlay | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [activeColors, setActiveColors] = useState<Set<number>>(new Set())
  const editing = draft ?? overlays.find((o) => o.id === selectedId) ?? null

  function toggleColor(color: number) {
    setActiveColors((prev) => {
      const next = new Set(prev)
      if (next.has(color)) next.delete(color)
      else next.add(color)
      return next
    })
  }
  function select(id: number | null) {
    setSelectedId(id)
    setDraft(null)
    setSaveError(null)
  }
  function pick(model: string) {
    const entry = catalog.find((e) => e.model === model)
    if (entry) setDraft(draftOverlay(entry))
  }
  // Save closes the form and returns to the template listing (etalon
  // behaviour); on a failed save the form stays open with the reason.
  async function save(o: RundownOverlay, settings: Partial<RundownOverlay>) {
    setSaveError(null)
    try {
      if (o === draft) {
        await createOverlay({ projectId, rundownId, data: { ...settings, model: o.model } }).unwrap()
      } else {
        await updateOverlay({ projectId, rundownId, overlayId: o.id, data: settings as Record<string, unknown> }).unwrap()
      }
      // Something else may have been opened while this was saving.
      setDraft((cur) => (cur === o ? null : cur))
      setSelectedId((cur) => (cur === o.id ? null : cur))
    } catch (err) {
      setSaveError(getErrorMessage(err, 'The template was not saved. Check that it has a name, then try again.'))
    }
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
          onSelect={select}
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
          {editing ? (
            <OverlayPropertiesForm key={draft ? `new-${draft.model}` : editing.id}
              overlay={editing}
              media={media}
              saving={creating || updating}
              error={saveError}
              onSave={(settings) => save(editing, settings)}
              onDelete={draft ? undefined : () => remove(editing.id)}
              onCancel={() => select(null)} />
          ) : (
            <OverlayTemplateGrid entries={catalog}
              onPick={pick} />
          )}
        </Box>
      </Box>
    </Box>
  )
}
