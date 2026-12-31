'use client'
import { useRef, useState } from 'react'
import { Box, Button, MenuItem, TextField, Typography } from '@mui/material'
import { listOverlays, listCategories, defaultWidget } from '@/lib/overlays/catalog'
import { DEFAULT_SIZE } from '@/lib/overlays/size'
import { getOverlayRender } from '@/lib/overlays/render'
import { useEnterAnimation } from '@/lib/overlays/useEnterAnimation'

// Dev-only harness to eyeball overlays with sample data + GSAP. The real
// /preview·/air SSE pages arrive with the broadcast pass.
// What the take routes resolve a HUD's team fields to (data.teams).
const samplePlayers = (firstId: number) => ['One', 'Two', 'Three', 'Four', 'Five'].map((nickname, i) => ({
  id: firstId + i, seat: i + 1, nickname, firstName: null, lastName: null, country: null,
  isCaptain: i === 0, isStandIn: false, photos: {},
}))
const sampleTeams = {
  team: { id: 1, name: 'Team Alpha', logo: null, players: samplePlayers(1) },
  left_team: { id: 1, name: 'Team Alpha', logo: null, players: samplePlayers(1) },
  right_team: { id: 2, name: 'Team Omega', logo: null, players: samplePlayers(6) },
}
// ... and a timer's sponsors (data.sponsors), enough to see them rotate.
const sampleSponsors = {
  sponsors: ['Acme', 'Globex', 'Initech'].map((name, i) => ({ id: i + 1, name, logo: null })),
}

// Placeholder theme variables (the active tournament theme supplies these on air).
const themeVars: React.CSSProperties = {
  ['--color-primary' as string]: '#ffffff',
  ['--color-accent' as string]: '#ffd400',
  ['--color-bg-accent' as string]: 'rgba(0,0,0,0.6)',
  ['--color-bg' as string]: 'rgba(10,10,20,0.92)',
  ['--font-display' as string]: 'system-ui, sans-serif',
}

export default function DevOverlaysPage() {
  const options = listOverlays(listCategories())
  const [model, setModel] = useState(options[0]?.model ?? '')
  const [nonce, setNonce] = useState(0)
  const stageRef = useRef<HTMLDivElement>(null)

  const render = getOverlayRender(model)
  const size = render?.size ?? DEFAULT_SIZE
  const widget = model ? defaultWidget(model) : {}

  // Replay on nonce. Shared with the broadcast canvas so the harness shows what
  // actually airs — animating here by hand is what made this page blink.
  useEnterAnimation(stageRef, model, { replayKey: nonce })

  function playOut() {
    const root = stageRef.current?.firstElementChild as HTMLElement | null
    if (root && render) render.animationOut(root)
  }

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4"
        sx={{ mb: 2 }}>
        Overlay preview (dev)
      </Typography>
      <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
        <TextField select
          label="Overlay"
          value={model}
          onChange={(e) => setModel(e.target.value)}
          sx={{ minWidth: 260 }}>
          {options.map((o) => (
            <MenuItem key={o.model}
              value={o.model}>
              {`${o.widgetName} (${o.category})`}
            </MenuItem>
          ))}
        </TextField>
        <Button variant="outlined"
          onClick={() => setNonce((n) => n + 1)}>
          Replay in
        </Button>
        <Button variant="outlined"
          onClick={playOut}>
          Play out
        </Button>
      </Box>

      {/* The title's own canvas scaled to 0.5; the transform also makes this box the
          containing block for the overlays' position: fixed. */}
      <Box sx={{
        width: size.width / 2,
        height: size.height / 2,
        position: 'relative',
        overflow: 'hidden',
        border: '1px solid #444',
        background: 'repeating-conic-gradient(#1e1e1e 0% 25%, #2a2a2a 0% 50%) 50% / 48px 48px',
      }}>
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            ...size,
            transform: 'scale(0.5)',
            transformOrigin: 'top left',
            ...themeVars,
          }}
        >
          <div ref={stageRef}
            key={`${model}-${nonce}`}>
            {render ? <render.Component data={{ widget, teams: sampleTeams, sponsors: sampleSponsors }} /> : null}
          </div>
        </div>
      </Box>
    </Box>
  )
}
