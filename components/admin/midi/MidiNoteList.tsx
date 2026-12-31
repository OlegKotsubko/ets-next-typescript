'use client'
import { useState } from 'react'
import {
  Box, Button, Card, IconButton, Tooltip, Typography,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import CreateIcon from '@mui/icons-material/Create'
import { PanelHeader, scrollSx } from '@/components/admin/controller/ControllerPrimitives'
import { OverlayColorFilter } from '@/components/admin/overlays/OverlayColorFilter'
import { overlayColor } from '@/components/admin/overlays/overlayColors'
import { moveItem } from '@/lib/moveItem'
import type { MidiNote, MidiSender } from '@/store/apis/midiNotesApi'

function Fact({ label, value }: { label: string; value: string | number }) {
  return (
    <Typography variant="body2"
      component="span">
      <Box component="span"
        sx={{ color: 'text.secondary', mr: 0.5 }}>
        {`${label}:`}
      </Box>
      {value}
    </Typography>
  )
}

// Port of etalon MidiListing + MidiTemplate. Like the rundown's own list,
// dragging is off while a color filter narrows it.
export function MidiNoteList({
  notes, senders, selectedId, litIds, canTest, onEdit, onTest, onReorder,
}: {
  notes: MidiNote[]
  senders: MidiSender[]
  selectedId: number | null
  /** Notes sent a moment ago. */
  litIds: number[]
  canTest: boolean
  onEdit: (note: MidiNote) => void
  onTest: (note: MidiNote) => void
  onReorder: (orderedIds: number[]) => void
}) {
  const [colors, setColors] = useState<Set<number>>(new Set())
  const [dragId, setDragId] = useState<number | null>(null)
  const [overId, setOverId] = useState<number | null>(null)
  const filtering = colors.size > 0
  const visible = filtering ? notes.filter((n) => colors.has(n.color)) : notes

  function toggle(color: number) {
    const next = new Set(colors)
    if (!next.delete(color)) next.add(color)
    setColors(next)
  }

  function drop(targetId: number) {
    const ids = notes.map((n) => n.id)
    const next = moveItem(ids, ids.indexOf(dragId ?? -1), ids.indexOf(targetId))
    if (next !== ids) onReorder(next)
    setDragId(null)
    setOverId(null)
  }

  return (
    <Card sx={{
      display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, bgcolor: 'background.neutral',
    }}>
      <PanelHeader title="Midi">
        <OverlayColorFilter active={colors}
          colors={notes.map((n) => n.color)}
          onToggle={toggle}
          onReset={() => setColors(new Set())} />
      </PanelHeader>
      <Box sx={{
        flex: 1, minHeight: 0, p: 1, display: 'flex', flexDirection: 'column', gap: 1, ...scrollSx,
      }}>
        {visible.length === 0 ? (
          <Typography color="text.secondary"
            sx={{ p: 2 }}>
            {filtering ? 'No notes for this color.' : 'No notes yet — add the first one on the right.'}
          </Typography>
        ) : null}
        {visible.map((n) => {
          const selected = n.id === selectedId
          const lit = litIds.includes(n.id)
          return (
            <Box key={n.id}
              data-testid={`midi-note-${n.id}`}
              data-lit={lit}
              draggable={!filtering}
              onDragStart={(e) => {
                setDragId(n.id)
                e.dataTransfer.effectAllowed = 'move'
              }}
              onDragOver={(e) => {
                if (dragId == null) return
                e.preventDefault()
                if (overId !== n.id) setOverId(n.id)
              }}
              onDrop={(e) => {
                e.preventDefault()
                drop(n.id)
              }}
              onDragEnd={() => {
                setDragId(null)
                setOverId(null)
              }}
              sx={{
                display: 'grid',
                gridTemplateColumns: 'auto minmax(0, 1fr) auto 24px',
                alignItems: 'center',
                gap: 2,
                flexShrink: 0,
                py: 1,
                px: 2,
                borderLeft: `4px solid ${overlayColor(n.color)}`,
                borderRadius: '2px',
                bgcolor: 'background.default',
                cursor: filtering ? 'default' : 'grab',
                opacity: dragId === n.id ? 0.5 : 1,
                outline: overId === n.id && dragId !== n.id ? '2px dashed' : 'none',
                outlineColor: 'primary.main',
              }}>
              <Tooltip title={selected ? 'Stop editing' : 'Edit'}>
                <IconButton aria-label={`${selected ? 'Stop editing' : 'Edit'} ${n.name}`}
                  onClick={() => onEdit(n)}
                  sx={{ width: 40, height: 40, borderRadius: '2px', bgcolor: 'background.neutral' }}>
                  {selected ? <CloseIcon /> : <CreateIcon />}
                </IconButton>
              </Tooltip>
              <Box sx={{ minWidth: 0 }}>
                <Typography noWrap
                  title={n.name}
                  sx={{ fontSize: 18, fontWeight: 700 }}>
                  {n.name}
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1.5 }}>
                  <Fact label="Note"
                    value={n.note} />
                  <Fact label="Velocity"
                    value={n.velocity} />
                  <Fact label="Action"
                    value={n.action.toUpperCase()} />
                  <Fact label="Sender"
                    value={senders.find((s) => s.id === n.senderId)?.name ?? '—'} />
                </Box>
              </Box>
              <Button size="small"
                variant="contained"
                color="secondary"
                aria-label={`Test ${n.name}`}
                disabled={!canTest}
                onClick={() => onTest(n)}>
                Test
              </Button>
              <Box sx={{
                width: 24,
                height: 24,
                borderRadius: '50%',
                bgcolor: lit ? 'success.main' : 'background.jumbo',
              }} />
            </Box>
          )
        })}
      </Box>
    </Card>
  )
}
