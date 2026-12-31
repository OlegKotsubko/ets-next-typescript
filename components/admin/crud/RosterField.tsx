'use client'
import { useRef, useState } from 'react'
import {
  Box, Button, IconButton, MenuItem, TextField, Checkbox, FormControlLabel, Typography,
} from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import { useListPlayersQuery } from '@/store/apis/playersApi'
import type { Player } from '@/lib/entities/players'
import type { TeamRosterMember } from '@/lib/entities/teams'
import { moveItem } from '@/lib/moveItem'

// `key` follows a row while it moves, so React keeps its inputs and focus.
type Row = TeamRosterMember & { key: number }

// Edits a team's roster (team_players), picking from the project's players.
// The order is the seating: drag a row by its handle, or press the arrow keys
// on it. Rows without a player take no seat and are not saved. Local row state
// layered over the controlled value; the parent keys this field by the edited team.
export function RosterField({
  projectId, value, onChange, label = 'Roster',
}: {
  projectId: string
  value: TeamRosterMember[]
  onChange: (next: TeamRosterMember[]) => void
  label?: string
}) {
  const { data: players = [] } = useListPlayersQuery(projectId)
  const [rows, setRows] = useState<Row[]>(() => (value ?? []).map((r, key) => ({ ...r, key })))
  const nextKey = useRef(rows.length)
  const [dragKey, setDragKey] = useState<number | null>(null)
  const [overKey, setOverKey] = useState<number | null>(null)

  function commit(next: Row[]) {
    setRows(next)
    onChange(next.filter((r) => r.playerId)
      .map(({ playerId, isCaptain, isStandIn }) => ({ playerId, isCaptain, isStandIn })))
  }

  function patch(key: number, p: Partial<TeamRosterMember>) {
    commit(rows.map((r) => (r.key === key ? { ...r, ...p } : r)))
  }

  function move(from: number, to: number) {
    const next = moveItem(rows, from, to)
    if (next !== rows) commit(next)
  }

  function endDrag() {
    setDragKey(null)
    setOverKey(null)
  }

  const seated = rows.filter((r) => r.playerId)
  const nameOf = (row: Row) => (
    row.playerId ? players.find((p: Player) => p.id === row.playerId)?.nickname ?? 'player' : 'empty row'
  )

  return (
    <Box>
      <Typography variant="caption"
        color="text.secondary">
        {label}
        {' '}
        — in seat order, left to right as seen on screen. Drag to reseat.
      </Typography>
      {rows.map((row, i) => (
        <Box key={row.key}
          data-testid="roster-row"
          onDragOver={(e) => {
            if (dragKey == null) return
            e.preventDefault()
            if (overKey !== row.key) setOverKey(row.key)
          }}
          onDrop={(e) => {
            if (dragKey == null) return
            e.preventDefault()
            move(rows.findIndex((r) => r.key === dragKey), i)
            endDrag()
          }}
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1,
            mt: 1,
            alignItems: 'center',
            opacity: dragKey === row.key ? 0.5 : 1,
            outline: overKey === row.key && dragKey !== row.key ? '2px dashed' : 'none',
            outlineColor: 'primary.main',
            borderRadius: '2px',
          }}>
          {/* A span, because Firefox does not drag <button>s. */}
          <IconButton component="span"
            size="small"
            disableRipple
            draggable
            aria-label={`Move ${nameOf(row)}`}
            onDragStart={(e: React.DragEvent<HTMLElement>) => {
              setDragKey(row.key)
              e.dataTransfer.effectAllowed = 'move'
              const line = e.currentTarget.parentElement
              if (line) e.dataTransfer.setDragImage(line, 0, 0)
            }}
            onDragEnd={endDrag}
            onKeyDown={(e: React.KeyboardEvent) => {
              const step = { ArrowUp: -1, ArrowDown: 1 }[e.key]
              if (!step) return
              e.preventDefault()
              move(i, i + step)
            }}
            sx={{ cursor: 'grab' }}>
            <DragIndicatorIcon fontSize="small" />
          </IconButton>
          <Typography data-testid="seat"
            sx={{ minWidth: 20, textAlign: 'center' }}>
            {row.playerId ? seated.indexOf(row) + 1 : '–'}
          </Typography>
          <TextField select
            label="Player"
            value={row.playerId || ''}
            onChange={(e) => patch(row.key, { playerId: Number(e.target.value) })}
            sx={{ minWidth: 180 }}>
            <MenuItem value="">
              Empty
            </MenuItem>
            {players.map((p: Player) => (
              <MenuItem key={p.id}
                value={p.id}
                disabled={p.id !== row.playerId && seated.some((r) => r.playerId === p.id)}>
                {p.nickname}
              </MenuItem>
            ))}
          </TextField>
          <FormControlLabel label="Captain"
            control={(
              <Checkbox checked={row.isCaptain}
                onChange={(e) => patch(row.key, { isCaptain: e.target.checked })} />
            )} />
          <FormControlLabel label="Stand-in"
            control={(
              <Checkbox checked={row.isStandIn}
                onChange={(e) => patch(row.key, { isStandIn: e.target.checked })} />
            )} />
          <IconButton aria-label="Remove member"
            onClick={() => commit(rows.filter((r) => r.key !== row.key))}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Box>
      ))}
      <Button size="small"
        onClick={() => {
          commit([...rows, { key: nextKey.current, playerId: 0, isCaptain: false, isStandIn: false }])
          nextKey.current += 1
        }}
        sx={{ mt: 1 }}>
        Add member
      </Button>
    </Box>
  )
}
