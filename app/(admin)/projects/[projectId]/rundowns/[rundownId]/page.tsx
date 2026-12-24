'use client'
import { use, useMemo, useState } from 'react'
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
import type { MediaOptions } from '@/components/admin/overlays/MediaSelect'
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
  const [createOverlay] = useCreateRundownOverlayMutation()
  const [updateOverlay] = useUpdateRundownOverlayMutation()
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
  // Save closes the form and returns to the template listing (etalon
  // behaviour); on a failed save the form stays open.
  async function save(o: RundownOverlay, patch: Partial<RundownOverlay>) {
    try {
      await updateOverlay({ projectId, rundownId, overlayId: o.id, data: patch as Record<string, unknown> }).unwrap()
      setSelectedId(null)
    } catch {
      // keep the form open so the operator can retry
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
              media={media}
              onSave={(patch) => save(selected, patch)}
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
