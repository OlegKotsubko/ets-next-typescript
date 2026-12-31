'use client'
import { useState } from 'react'
import { Box, Button } from '@mui/material'

// Port of the etalon's DefaultThreadWidgetButtons: one overlay's declared
// thread-widget actions as small contained buttons.
//   start/stop — one toggle: green "Start" when idle, blue "Stop" while running
//   reset      — orange, drawn first, disabled while the timer runs (stop first)
//   toggle     — on/off toggle
//   next       — green
// Any other declared action gets a plain button. Running state is local to the
// controller — the renderer owns the actual clock, and nothing is persisted.
export function ThreadWidgetButtons({
  actions, idOf, onAction,
}: {
  actions: readonly string[]
  /** The DOM id of an action's button. */
  idOf: (action: string) => string
  onAction: (action: string) => void
}) {
  const [running, setRunning] = useState(false)
  const [toggled, setToggled] = useState(false)
  const hasTimer = actions.includes('start') && actions.includes('stop')

  const fire = (action: string) => {
    if (action === 'start') setRunning(true)
    if (action === 'stop' || action === 'reset') setRunning(false)
    if (action === 'toggle') setToggled((v) => !v)
    onAction(action)
  }

  const buttons = actions.flatMap((a) => {
    if (hasTimer && a === 'stop') return [] // folded into the start toggle
    if (hasTimer && a === 'start') {
      return [(
        <Button key="start"
          id={idOf('start')}
          size="small"
          variant="contained"
          color={running ? 'primary' : 'success'}
          onClick={() => fire(running ? 'stop' : 'start')}>
          {running ? 'Stop' : 'Start'}
        </Button>
      )]
    }
    if (a === 'reset') {
      return [(
        <Button key="reset"
          id={idOf('reset')}
          size="small"
          variant="contained"
          color="warning"
          disabled={running}
          sx={{ order: -1 }}
          onClick={() => fire('reset')}>
          Reset
        </Button>
      )]
    }
    if (a === 'toggle') {
      return [(
        <Button key="toggle"
          id={idOf('toggle')}
          size="small"
          variant="contained"
          color={toggled ? 'primary' : 'warning'}
          onClick={() => fire('toggle')}>
          {toggled ? 'On' : 'Off'}
        </Button>
      )]
    }
    return [(
      <Button key={a}
        id={idOf(a)}
        size="small"
        variant="contained"
        color="success"
        onClick={() => fire(a)}>
        {a.charAt(0).toUpperCase() + a.slice(1)}
      </Button>
    )]
  })

  if (buttons.length === 0) return null

  return (
    <Box sx={{ display: 'flex', gap: 2, px: 1, pb: 1 }}>
      {buttons}
    </Box>
  )
}
