'use client'
import Link from 'next/link'
import { Box, Card, Typography } from '@mui/material'
import ImageIcon from '@mui/icons-material/Image'
import ViewQuiltSharpIcon from '@mui/icons-material/ViewQuiltSharp'
import { getPack } from '@/lib/overlays/catalog'
import type { Rundown } from '@/lib/entities/rundowns'
import { useListRundownOverlaysQuery } from '@/store/apis/rundownOverlaysApi'
import { MetaItem } from '@/components/admin/controller/ControllerPrimitives'

// Port of etalon RundownCard: a shark card on a secondary-blue backing with an
// 8px rail, the 140×140 rundown image, the name, and the overlay packs it uses.
// The card opens the rundown's editor ("Select your template."); the controller
// is one click further, via the editor banner's Get Started.
// The pack's logo (public/overlays/<pack>/logo.*, image or looping webm) as the
// small marker beside its name; the generic icon when the pack has none.
function PackMark({ name }: { name: string }) {
  const pack = getPack(name)
  const style = { width: '100%', height: '100%', objectFit: 'contain' } as const
  if (pack?.logoUrl && pack.logoKind === 'video') {
    return <video src={pack.logoUrl}
      aria-label={pack.title}
      autoPlay
      loop
      muted
      playsInline
      style={style} />
  }
  if (pack?.logoUrl) return <Box component="img"
    src={pack.logoUrl}
    alt={pack.title}
    sx={style} />
  return <ViewQuiltSharpIcon />
}

export function RundownCard({ rundown, projectId }: { rundown: Rundown; projectId: string }) {
  const { data: overlays = [] } = useListRundownOverlaysQuery({ projectId, rundownId: String(rundown.id) })
  const categories = Array.from(new Set(overlays.map((o) => (o.category ?? o.model).toLowerCase())))
  const editorHref = `/projects/${projectId}/rundowns/${rundown.id}`

  return (
    <Box component={Link}
      href={editorHref}
      aria-label={rundown.name}
      sx={{
        display: 'block',
        height: '100%',
        bgcolor: 'secondary.main',
        borderRadius: 1,
        color: 'inherit',
        textDecoration: 'none',
      }}>
      <Card elevation={0}
        sx={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 2,
          height: '100%',
          minHeight: 360,
          p: 2,
          bgcolor: 'background.shark',
          transition: (t) => t.transitions.create(['transform', 'background-color']),
          '&:hover': {
            transform: 'translate(-8px, -8px)',
            bgcolor: 'background.neutral',
            '& .rail, & .picture': { bgcolor: 'background.shark' },
            '& .icon': { bgcolor: 'background.paper' },
          },
        }}>
        <Box className="rail"
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: 8,
            height: '100%',
            borderRadius: '2px 0 0 2px',
            bgcolor: 'background.neutral',
            transition: (t) => t.transitions.create(['background-color']),
          }} />
        <Box className="picture"
          sx={{
            width: 140,
            height: 140,
            p: 2,
            borderRadius: '2px',
            bgcolor: 'background.neutral',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: (t) => t.transitions.create(['background-color']),
          }}>
          {rundown.image ? (
            <Box component="img"
              src={rundown.image}
              alt=""
              sx={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          ) : (
            <ImageIcon sx={{ fontSize: 120, color: 'background.porcelain' }} />
          )}
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
          <Typography variant="h5"
            gutterBottom>
            {rundown.name}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            {categories.map((c) => (
              <MetaItem key={c}
                text={c}
                size={24}>
                <PackMark name={c} />
              </MetaItem>
            ))}
          </Box>
        </Box>
      </Card>
    </Box>
  )
}
