'use client'
import { Avatar } from '@mui/material'

function initials(text: string): string {
  return text.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')
}

// A tournament's logo in a square tile (etalon header/gallery style); falls
// back to the title's initials when no logo has been uploaded.
export function TournamentLogo({
  title, logoUrl, size = 40,
}: { title: string; logoUrl?: string | null; size?: number }) {
  return (
    <Avatar variant="square"
      src={logoUrl ?? undefined}
      alt={title}
      slotProps={{ img: { style: { objectFit: 'contain' } } }}
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        p: logoUrl ? 0.5 : 0,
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
