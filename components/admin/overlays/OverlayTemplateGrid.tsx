import { Box, Card, Typography } from '@mui/material'
import type { CatalogEntry } from '@/lib/overlays/types'

function firstPreview(preview?: Record<string, string>): string | undefined {
  if (!preview) return undefined
  return Object.values(preview)[0]
}

// Port of etalon TemplateChoiceForm: "Select your template." over a 4-column
// grid of 16:9 previews with the template name centered underneath.
export function OverlayTemplateGrid({
  entries, onPick,
}: {
  entries: CatalogEntry[]
  onPick: (model: string) => void
}) {
  return (
    <Box>
      <Typography variant="h4"
        sx={{ pb: 2 }}>
        Select your template.
      </Typography>
      {entries.length === 0 ? (
        <Typography color="text.secondary">
          No overlay packs are enabled for this tournament.
        </Typography>
      ) : null}
      <Box sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)', lg: 'repeat(4, 1fr)' },
        gap: 3,
      }}>
        {entries.map((e) => {
          const src = firstPreview(e.preview)
          return (
            <Card key={e.model}
              component="button"
              type="button"
              onClick={() => onPick(e.model)}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 1,
                p: 1,
                cursor: 'pointer',
                border: 0,
                color: 'inherit',
                font: 'inherit',
                textAlign: 'center',
                transition: (t) => t.transitions.create(['background-color']),
                '&:hover': { bgcolor: 'background.neutral' },
              }}>
              {src ? (
                <Box component="img"
                  src={src}
                  alt=""
                  sx={{
                    display: 'block', width: '100%', aspectRatio: '16 / 9', objectFit: 'contain',
                  }} />
              ) : (
                <Box sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '100%',
                  aspectRatio: '16 / 9',
                  color: 'text.secondary',
                  fontSize: 12,
                }}>
                  {`No image for ${e.category}`}
                </Box>
              )}
              <Typography sx={{ width: '100%' }}>
                {e.widgetName}
              </Typography>
            </Card>
          )
        })}
      </Box>
    </Box>
  )
}
