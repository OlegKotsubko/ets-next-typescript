'use client'
import { use, useMemo, useState } from 'react'
import { Box, Typography } from '@mui/material'
import { useListRundownOverlaysQuery } from '@/store/apis/rundownOverlaysApi'
import { useGetRundownQuery } from '@/store/apis/rundownsApi'
import { useRundownLiveSets } from '@/lib/broadcast/useRundownLiveSets'
import { ControllerListing } from '@/components/admin/controller/ControllerListing'
import { ControllerThread } from '@/components/admin/controller/ControllerThread'
import { ControllerAir, ControllerPreview } from '@/components/admin/controller/ControllerMonitors'
import { BroadcastAlert } from '@/components/admin/controller/BroadcastAlert'
import { StingerProvider } from '@/components/admin/controller/StingerContext'
import { getCatalogEntry } from '@/lib/overlays/catalog'
import { coveringSize } from '@/lib/overlays/size'
import { useListVideosQuery } from '@/store/apis/videosApi'
import type { Video } from '@/lib/entities/videos'

// Etalon Controller.js grid: `35% 22% 43%` × two rows. The etalon's match
// panel under the thread is dropped (no matches), so the thread spans both rows.
//   listing (both rows) | thread (both rows: preview list · HIDE/AIR · air list) | preview
//                       |                                                       | air (toggle)
export default function ControllerPage({ params }: { params: Promise<{ projectId: string; rundownId: string }> }) {
  const { projectId, rundownId } = use(params)
  const { data: overlays = [] } = useListRundownOverlaysQuery({ projectId, rundownId })
  const { data: rundown } = useGetRundownQuery({ projectId, id: Number(rundownId) })
  const [filter, setFilter] = useState('')
  const [airVisible, setAirVisible] = useState(false)
  const { data: videos = [] } = useListVideosQuery(projectId) as { data?: Video[] }
  const mixers = useMemo(
    () => videos.filter((v) => v.videoType === 'mixer').map(({ name, url }) => ({ name, url })),
    [videos],
  )

  // Broadcast is addressed by the rundown's public uuid; the controller drives
  // it directly — no display entity to pick.
  const { previewIds, airIds } = useRundownLiveSets(rundown?.uuid ?? null)

  // Each monitor is as big as the titles its page draws (same display-filter
  // rule as the page: preview shows the unfiltered ones).
  const sizeOf = (ids: Set<number>, shownFilter: string) => coveringSize(overlays
    .filter((o) => ids.has(o.id) && (o.displayFilter ?? '') === shownFilter)
    .map((o) => getCatalogEntry(o.model)?.size))

  return (
    // The stinger choice is shared by the cards (stage) and the thread (AIR).
    <StingerProvider rundownId={rundownId}>
      <Box sx={{ p: 1, height: '100%', display: 'flex', flexDirection: 'column' }}>
        <BroadcastAlert />

        {!rundown ? (
          <Typography color="text.secondary"
            sx={{ p: 2 }}>
          Loading rundown…
          </Typography>
        ) : (
          <Box sx={{
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gap: 1,
            gridTemplateColumns: { xs: '1fr', lg: '35% minmax(0, 22%) minmax(0, 1fr)' },
            gridTemplateRows: { xs: 'auto', lg: 'minmax(0, 1fr) minmax(0, 1fr)' },
          }}>
            <Box sx={{ gridRow: { lg: '1 / 3' }, minHeight: 0 }}>
              <ControllerListing overlays={overlays}
                projectId={projectId}
                rundownId={rundownId}
                previewIds={previewIds}
                airIds={airIds} />
            </Box>
            <Box sx={{ gridRow: { lg: '1 / 3' }, minHeight: 0 }}>
              <ControllerThread overlays={overlays}
                projectId={projectId}
                rundownId={rundownId}
                previewIds={previewIds}
                airIds={airIds}
                mixers={mixers} />
            </Box>
            <Box sx={{ minHeight: 0 }}>
              <ControllerPreview uuid={rundown.uuid}
                size={sizeOf(previewIds, '')}
                filter={filter}
                onFilterChange={setFilter}
                airVisible={airVisible}
                onAirVisibleChange={setAirVisible} />
            </Box>
            <Box sx={{ gridRow: { lg: 2 }, gridColumn: { lg: 3 }, minHeight: 0 }}>
              {airVisible ? (
                <ControllerAir uuid={rundown.uuid}
                  size={sizeOf(airIds, filter)}
                  filter={filter}
                  isAir={airIds.size > 0} />
              ) : null}
            </Box>
          </Box>
        )}
      </Box>
    </StingerProvider>
  )
}
