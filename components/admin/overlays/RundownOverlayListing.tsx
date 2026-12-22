'use client'
import { useState } from 'react'
import { Box, Card, Typography } from '@mui/material'
import type { RundownOverlay } from '@/store/apis/rundownOverlaysApi'
import { scrollSx } from '@/components/admin/controller/ControllerPrimitives'
import { OverlayColorFilter } from './OverlayColorFilter'
import { OverlayCard } from './OverlayCard'

/** Exported for testing: move `dragId` to `targetId`'s slot. */
export function reorderIds(ids: number[], dragId: number, targetId: number): number[] {
  const from = ids.indexOf(dragId)
  const to = ids.indexOf(targetId)
  if (from < 0 || to < 0 || from === to) return ids
  const next = ids.filter((id) => id !== dragId)
  next.splice(to, 0, dragId)
  return next
}

// Port of etalon RundownOverlayListing: "Templates" header with the color
// filter over a neutral, scrolling list of overlay cards. Drag a card to
// reorder (the etalon's react-beautiful-dnd, done with native drag events);
// like the etalon, reordering is off while a color filter narrows the list.
export function RundownOverlayListing({
  overlays, activeColors, selectedId,
  onToggleColor, onResetColors, onSelect, onReorder,
}: {
  overlays: RundownOverlay[]
  activeColors: Set<number>
  selectedId: number | null
  onToggleColor: (color: number) => void
  onResetColors: () => void
  onSelect: (id: number | null) => void
  onReorder: (orderedIds: number[]) => void
}) {
  const [dragId, setDragId] = useState<number | null>(null)
  const [overId, setOverId] = useState<number | null>(null)
  const filtering = activeColors.size > 0
  const visible = filtering ? overlays.filter((o) => activeColors.has(o.color)) : overlays

  function drop(targetId: number) {
    if (dragId != null) {
      const ids = overlays.map((o) => o.id)
      const next = reorderIds(ids, dragId, targetId)
      if (next !== ids) onReorder(next)
    }
    setDragId(null)
    setOverId(null)
  }

  return (
    <Card elevation={12}
      sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <Card square
        sx={{
          px: 2,
          py: 1,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexShrink: 0,
          bgcolor: 'background.paper',
          boxShadow: 'none',
        }}>
        <Typography variant="h4">
          Templates
        </Typography>
        <OverlayColorFilter active={activeColors}
          colors={overlays.map((o) => o.color)}
          onToggle={onToggleColor}
          onReset={onResetColors} />
      </Card>
      <Box sx={{
        flex: 1,
        minHeight: 0,
        bgcolor: 'background.neutral',
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        p: 2,
        ...scrollSx,
      }}>
        {visible.length === 0 ? (
          <Typography color="text.secondary"
            variant="body2">
            {filtering ? 'No overlays for this color.' : 'No overlays yet — pick a template on the right.'}
          </Typography>
        ) : null}
        {visible.map((o) => (
          <Box key={o.id}
            data-testid={`overlay-row-${o.id}`}
            draggable={!filtering}
            onDragStart={(e) => {
              setDragId(o.id)
              e.dataTransfer.effectAllowed = 'move'
            }}
            onDragOver={(e) => {
              if (dragId == null) return
              e.preventDefault()
              if (overId !== o.id) setOverId(o.id)
            }}
            onDrop={(e) => {
              e.preventDefault()
              drop(o.id)
            }}
            onDragEnd={() => {
              setDragId(null)
              setOverId(null)
            }}
            sx={{
              cursor: filtering ? 'default' : 'grab',
              opacity: dragId === o.id ? 0.5 : 1,
              outline: overId === o.id && dragId !== o.id ? '2px dashed' : 'none',
              outlineColor: 'primary.main',
              borderRadius: '2px',
            }}>
            <OverlayCard overlay={o}
              selected={o.id === selectedId}
              onSelect={() => onSelect(o.id === selectedId ? null : o.id)} />
          </Box>
        ))}
      </Box>
    </Card>
  )
}
