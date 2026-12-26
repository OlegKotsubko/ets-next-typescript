'use client'
import { Avatar, Box } from '@mui/material'
import { getPackLogo } from '@/lib/overlays/catalog'

function initials(text: string): string {
  return text.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')
}

// A tournament's logo in a square tile (etalon header/gallery style): the logo of
// its first selected overlay pack (a file in public/overlays/<pack>/, UI only —
// an image or a looping webm), else the title's initials (also what shows if an
// image cannot be loaded).
export function TournamentLogo({
  title, packs = [], size = 40,
}: { title: string; packs?: string[]; size?: number }) {
  const logo = getPackLogo(packs)
  const tile = {
    width: size,
    height: size,
    flexShrink: 0,
    borderRadius: '2px',
    bgcolor: 'background.paper',
  }
  if (logo?.kind === 'video') {
    return (
      <Box sx={{ ...tile, p: 0.5, display: 'flex' }}>
        <video src={logo.url}
          aria-label={title}
          autoPlay
          loop
          muted
          playsInline
          style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
      </Box>
    )
  }
  return (
    <Avatar variant="square"
      src={logo?.url}
      alt={title}
      slotProps={{ img: { style: { objectFit: 'contain' } } }}
      sx={{
        ...tile,
        p: logo ? 0.5 : 0,
        color: 'text.primary',
        fontSize: Math.round(size * 0.4),
        fontWeight: 700,
      }}>
      {initials(title)}
    </Avatar>
  )
}
