'use client'
import { useCallback, useRef, useState } from 'react'
import { Alert, Box } from '@mui/material'
import {
  useListMidiNotesQuery, useListMidiSendersQuery, useReorderMidiNotesMutation, type MidiNote,
} from '@/store/apis/midiNotesApi'
import type { AirChange } from '@/lib/broadcast/airChanges'
import { HEADER_HEIGHT } from '@/lib/theme'
import { useFollowSender } from '@/lib/midi/useFollowSender'
import { useMidiChoice } from '@/lib/midi/useMidiChoice'
import { useMidiOutputs } from '@/lib/midi/useMidiOutputs'
import { MidiNoteList } from './MidiNoteList'
import { MidiNoteForm } from './MidiNoteForm'
import { MidiSettings } from './MidiSettings'
import { MidiLog, type MidiLogEntry } from './MidiLog'

const LIT_MS = 500
const LOG_LIMIT = 200

// Port of etalon pages/midi/Midi.js: the note list, the note form over the log,
// and the connection settings. While connected, the page plays the notes that
// match what the followed user does on air (docs/midi.md).
export function MidiWorkspace({ projectId }: { projectId: string }) {
  // Titles and notes change on other pages too: read them anew on every visit.
  const { data: notes = [], isError } = useListMidiNotesQuery(projectId, { refetchOnMountOrArgChange: true })
  const { data: senders = [] } = useListMidiSendersQuery(projectId, { refetchOnMountOrArgChange: true })
  const [reorder] = useReorderMidiNotesMutation()

  const { status: midi, devices, send } = useMidiOutputs()
  const [choice, choose] = useMidiChoice(projectId)
  const { deviceId, channel, sender } = choice
  const [connected, setConnected] = useState(false)

  const [editing, setEditing] = useState<MidiNote | null>(null)
  const [log, setLog] = useState<MidiLogEntry[]>([])
  const [lit, setLit] = useState<number[]>([])
  const seq = useRef(0)

  const play = useCallback((note: MidiNote) => {
    const sent = send(deviceId, channel, note.note, note.velocity)
    seq.current += 1
    const entry = { key: seq.current, time: new Date().toLocaleTimeString(), sent, note }
    setLog((prev) => [entry, ...prev].slice(0, LOG_LIMIT))
    if (!sent) return
    setLit((prev) => [...prev, note.id])
    // One entry per play, so a repeated note stays lit for its last one.
    setTimeout(() => setLit((prev) => {
      const i = prev.indexOf(note.id)
      return prev.filter((_, at) => at !== i)
    }), LIT_MS)
  }, [send, deviceId, channel])

  const onChanges = useCallback((changes: AirChange[]) => {
    for (const { overlayId, action } of changes) {
      notes.filter((n) => n.overlayId === overlayId && n.action === action).forEach(play)
    }
  }, [notes, play])
  const follow = useFollowSender(projectId, connected ? sender : null, onChanges)

  return (
    // One screen under the app header, so a long log scrolls inside its panel.
    <Box sx={{
      p: 2, height: { md: `calc(100vh - ${HEADER_HEIGHT}px)` }, minHeight: { md: 640 }, display: 'flex', flexDirection: 'column', gap: 2,
    }}>
      {isError ? (
        <Alert severity="error">
          Failed to load the MIDI notes — please refresh.
        </Alert>
      ) : null}
      <Box sx={{
        flex: 1,
        minHeight: 0,
        display: 'grid',
        gap: 3,
        gridTemplateColumns: { xs: '1fr', md: '1.25fr 1fr 0.75fr', xl: '640px 1fr 380px' },
      }}>
        <MidiNoteList notes={notes}
          senders={senders}
          selectedId={editing?.id ?? null}
          litIds={lit}
          canTest={devices.some((d) => d.id === deviceId)}
          onEdit={(note) => setEditing((cur) => (cur?.id === note.id ? null : note))}
          onTest={play}
          onReorder={(orderedIds) => reorder({ projectId, orderedIds })} />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, minHeight: 0 }}>
          <MidiNoteForm key={editing?.id ?? 'new'}
            projectId={projectId}
            note={editing}
            senders={senders}
            onClose={() => setEditing(null)} />
          <MidiLog entries={log}
            onClear={() => setLog([])} />
        </Box>
        <MidiSettings midi={midi}
          devices={devices}
          senders={senders}
          choice={choice}
          onChoose={choose}
          follow={follow}
          onConnect={() => setConnected(true)}
          onDisconnect={() => setConnected(false)} />
      </Box>
    </Box>
  )
}
