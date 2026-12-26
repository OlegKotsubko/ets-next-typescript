'use client'
import { useState } from 'react'
import { Box } from '@mui/material'
import { getPack } from '@/lib/overlays/catalog'

const BADGE = 28

// One tournament pack: its configured image (overlays/<pack>/pack.ts), or a
// text chip when the pack has no config or its image fails to load (the file is
// not in the bucket yet), so there is never a broken image.
function PackBadge({ name }: { name: string }) {
  const pack = getPack(name)
  const [failed, setFailed] = useState(false)
  if (!pack || failed) {
    return (
      <Box component="span"
        sx={{
          px: 0.75, borderRadius: '2px', bgcolor: 'background.neutral', fontSize: 11, lineHeight: `${BADGE}px`,
        }}>
        {pack?.title ?? name}
      </Box>
    )
  }
  return (
    <Box component="img"
      src={pack.imageUrl}
      alt={pack.title}
      title={pack.title}
      onError={() => setFailed(true)}
      sx={{ width: BADGE, height: BADGE, objectFit: 'contain', borderRadius: '2px' }} />
  )
}

export function PackBadges({ packs }: { packs: string[] }) {
  if (packs.length === 0) return null
  return (
    <Box sx={{
      position: 'absolute', right: 12, bottom: 12, display: 'flex', gap: 0.5, alignItems: 'center',
    }}>
      {packs.map((name) => <PackBadge key={name}
        name={name} />)}
    </Box>
  )
}
