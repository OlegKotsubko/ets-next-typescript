'use client'
import { Avatar } from '@mui/material'
import { getPackLogo } from '@/lib/overlays/catalog'

function initials(text: string): string {
  return text.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')
}

// A tournament's logo in a square tile (etalon header/gallery style): its own
// logo, else the image of its first selected overlay pack (UI only), else the
// title's initials (also what shows if the image cannot be loaded).
export function TournamentLogo({
  title, logoUrl, packs = [], size = 40,
}: { title: string; logoUrl?: string | null; packs?: string[]; size?: number }) {
  const src = logoUrl || getPackLogo(packs)
  return (
    <Avatar variant="square"
      src={src ?? undefined}
      alt={title}
      slotProps={{ img: { style: { objectFit: 'contain' } } }}
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        p: src ? 0.5 : 0,
        borderRadius: '2px',
        bgcolor: 'background.paper',
        color: 'text.primary',
        fontSize: Math.round(size * 0.4),
        fontWeight: 700,
      }}>
      {initials(title)}
    </Avatar>
  )
}
