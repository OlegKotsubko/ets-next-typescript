'use client'
import { Button, Card, Tooltip, Typography } from '@mui/material'
import { PanelHeader } from './ControllerPrimitives'

// Middle-column bottom: the etalon's ControllerMatch in its "no match
// selected" state. Match/participant payload collection is deferred
// (docs/roadmap.md), so the match picker behind "View matches" is inert.
export function ControllerMatch() {
  return (
    <Card elevation={0}
      sx={{
        display: 'flex', flexDirection: 'column', borderRadius: '4px', height: '100%', minHeight: 0,
      }}>
      <PanelHeader title="Match" />
      <Card elevation={1}
        square
        sx={{
          display: 'flex',
          flex: 1,
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          textAlign: 'center',
          p: 1,
        }}>
        <Typography variant="h4"
          fontSize={32}
          gutterBottom>
          🔍 Explore Matches
        </Typography>
        <Typography sx={{ mb: 6 }}>
          Select a match to see detailed information! 👇
        </Typography>
        <Tooltip title="Match selection is not built yet">
          <span>
            <Button variant="contained"
              size="large"
              disabled>
              View matches
            </Button>
          </span>
        </Tooltip>
      </Card>
    </Card>
  )
}
