'use client'
import { useState } from 'react'
import { Box, Button } from '@mui/material'

// One overlay's declared thread-widget actions. `start` + `stop` collapse into a
// single toggle (the etalon's DefaultThreadWidgetButtons); every other declared
// action renders as its own button. Running state is local to the controller —
// the renderer owns the actual clock, and nothing about it is persisted.
export function ThreadWidgetButtons({
  actions, onAction,
}: {
  actions: readonly string[]
  onAction: (action: string) => void
}) {
  const [running, setRunning] = useState(false)
  const isToggle = actions.includes('start') && actions.includes('stop')

  const fire = (action: string) => {
    if (action === 'start') setRunning(true)
    if (action === 'stop' || action === 'reset') setRunning(false)
    onAction(action)
  }

  return (
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
      {isToggle ? (
        <Button size="small"
          variant="contained"
          color={running ? 'primary' : 'success'}
          onClick={() => fire(running ? 'stop' : 'start')}>
          {running ? 'Stop' : 'Start'}
        </Button>
      ) : null}
      {actions
        .filter((a) => !(isToggle && (a === 'start' || a === 'stop')))
        .map((a) => (
          <Button key={a}
            size="small"
            variant="outlined"
            color={a === 'reset' ? 'warning' : 'primary'}
            onClick={() => fire(a)}>
            {a.charAt(0).toUpperCase() + a.slice(1)}
          </Button>
        ))}
    </Box>
  )
}
