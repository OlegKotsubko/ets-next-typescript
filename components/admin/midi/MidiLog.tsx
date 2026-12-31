'use client'
import { Box, Button, Card, Typography } from '@mui/material'
import { PanelHeader, scrollSx } from '@/components/admin/controller/ControllerPrimitives'
import type { MidiNote } from '@/store/apis/midiNotesApi'

export type MidiLogEntry = { key: number; time: string; sent: boolean; note: MidiNote }

// Port of etalon MidiLogMonitor: what this page sent, newest first.
export function MidiLog({ entries, onClear }: { entries: MidiLogEntry[]; onClear: () => void }) {
  return (
    <Card sx={{
      flex: 1, minHeight: 200, maxHeight: { xs: 400, md: 'none' }, display: 'flex', flexDirection: 'column', bgcolor: 'background.default',
    }}>
      <PanelHeader title="Log Monitor">
        <Button size="small"
          disabled={entries.length === 0}
          onClick={onClear}>
          Clear
        </Button>
      </PanelHeader>
      <Box role="log"
        aria-label="Sent notes"
        sx={{ flex: 1, minHeight: 0, p: 2, ...scrollSx }}>
        {entries.map(({ key, time, sent, note }) => (
          <Typography key={key}
            variant="body2"
            color={sent ? 'text.secondary' : 'error'}
            sx={{ mb: 1 }}>
            {`${time} ${note.name} — note ${note.note}, velocity ${note.velocity}${sent ? '' : ' — NOT SENT, no device'}`}
          </Typography>
        ))}
      </Box>
    </Card>
  )
}
