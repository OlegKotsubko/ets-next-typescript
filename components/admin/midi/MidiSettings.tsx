'use client'
import {
  Alert, Box, Button, Card, MenuItem, TextField, type AlertColor,
} from '@mui/material'
import { PanelHeader } from '@/components/admin/controller/ControllerPrimitives'
import type { MidiSender } from '@/store/apis/midiNotesApi'
import type { FollowStatus } from '@/lib/midi/useFollowSender'
import type { MidiChoice } from '@/lib/midi/useMidiChoice'
import type { MidiDevice, MidiStatus } from '@/lib/midi/useMidiOutputs'

const CHANNELS = Array.from({ length: 16 }, (_, i) => i + 1)

const CONNECTION: Record<FollowStatus, { severity: AlertColor; text: string }> = {
  off: { severity: 'warning', text: 'DISCONNECTED' },
  connecting: { severity: 'info', text: 'CONNECTING…' },
  connected: { severity: 'success', text: 'CONNECTED' },
  lost: { severity: 'error', text: 'CONNECTION LOST — reconnecting. Notes are not sent until it is back.' },
  refused: { severity: 'error', text: 'CONNECTION REFUSED — disconnect, check that you are signed in and not blocked, and connect again.' },
}
const NO_MIDI: Partial<Record<MidiStatus, string>> = {
  insecure: 'MIDI needs a secure address: open this page over HTTPS or on localhost.',
  unsupported: 'This browser has no MIDI support. Use Chrome, Edge or Firefox.',
  denied: 'The browser blocked MIDI. Allow MIDI devices in the site settings, then reload the page.',
}

// Port of etalon MidiSettings, without its display: the page follows a user.
export function MidiSettings({
  midi, devices, senders, choice, onChoose, follow, onConnect, onDisconnect,
}: {
  midi: MidiStatus
  devices: MidiDevice[]
  senders: MidiSender[]
  choice: MidiChoice
  onChoose: (patch: Partial<MidiChoice>) => void
  follow: FollowStatus
  onConnect: () => void
  onDisconnect: () => void
}) {
  const isOn = follow !== 'off'
  const hasDevice = devices.some((d) => d.id === choice.deviceId)
  const hasSender = senders.some((s) => s.id === choice.sender)
  const { severity, text } = CONNECTION[follow]
  const noMidi = NO_MIDI[midi]

  return (
    <Card sx={{ height: '100%', bgcolor: 'background.neutral' }}>
      <PanelHeader title="Settings" />
      <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Alert severity={severity}>
          {text}
        </Alert>
        {noMidi ? (
          <Alert severity="error">
            {noMidi}
          </Alert>
        ) : null}
        {isOn && !hasDevice ? (
          <Alert severity="error">
            The MIDI device is unplugged. Notes are not sent.
          </Alert>
        ) : null}
        <TextField select
          variant="filled"
          label="MIDI device"
          disabled={isOn}
          value={hasDevice ? choice.deviceId : ''}
          helperText={midi === 'ready' && devices.length === 0 ? 'No MIDI devices found. Plug one in.' : undefined}
          onChange={(e) => onChoose({ deviceId: e.target.value })}>
          {devices.map((d) => (
            <MenuItem key={d.id}
              value={d.id}>
              {d.name}
            </MenuItem>
          ))}
        </TextField>
        <TextField select
          variant="filled"
          label="Channel"
          disabled={isOn}
          value={choice.channel}
          onChange={(e) => onChoose({ channel: Number(e.target.value) })}>
          {CHANNELS.map((n) => (
            <MenuItem key={n}
              value={n}>
              {n}
            </MenuItem>
          ))}
        </TextField>
        <TextField select
          variant="filled"
          label="Sender"
          disabled={isOn}
          value={hasSender ? choice.sender : ''}
          helperText="Notes are sent when this user puts titles on air"
          onChange={(e) => onChoose({ sender: e.target.value })}>
          {senders.map((s) => (
            <MenuItem key={s.id}
              value={s.id}>
              {s.name}
            </MenuItem>
          ))}
        </TextField>
        <Button variant="contained"
          color={isOn ? 'warning' : 'primary'}
          disabled={!isOn && !(hasDevice && hasSender)}
          onClick={isOn ? onDisconnect : onConnect}
          sx={{ alignSelf: 'center' }}>
          {isOn ? 'Disconnect' : 'Connect'}
        </Button>
      </Box>
    </Card>
  )
}
