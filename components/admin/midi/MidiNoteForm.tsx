'use client'
import { useState } from 'react'
import {
  Alert, Box, Button, Card, MenuItem, TextField,
} from '@mui/material'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { ConfirmDeleteDialog } from '@/components/admin/crud/ConfirmDeleteDialog'
import { PanelHeader, scrollSx } from '@/components/admin/controller/ControllerPrimitives'
import { OVERLAY_COLOR_OPTIONS } from '@/components/admin/overlays/overlayColors'
import { midiNoteSchema } from '@/db/schemas/midi-notes'
import { getErrorMessage } from '@/lib/errors/getErrorMessage'
import { midiActions } from '@/lib/midi/actions'
import {
  useCreateMidiNoteMutation, useDeleteMidiNoteMutation, useListMidiTitlesQuery, useUpdateMidiNoteMutation,
  type MidiNote, type MidiSender,
} from '@/store/apis/midiNotesApi'

type Values = {
  name: string
  color: number
  sender: string
  overlayId: number | ''
  action: string
  note: number | ''
  velocity: number | ''
}
const formSchema = midiNoteSchema.extend({ sender: z.string().min(1, 'Pick a sender') })
const EMPTY: Values = { name: '', color: 1, sender: '', overlayId: '', action: '', note: '', velocity: 100 }

// Port of etalon MidiForm: pick a sender, one of their titles and what happens
// to it on air; that plays the note. Mounted fresh per note.
export function MidiNoteForm({
  projectId, note, senders, onClose,
}: {
  projectId: string
  /** The note being edited, or null when adding one. */
  note: MidiNote | null
  senders: MidiSender[]
  onClose: () => void
}) {
  const [create] = useCreateMidiNoteMutation()
  const [update] = useUpdateMidiNoteMutation()
  const [remove] = useDeleteMidiNoteMutation()
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const {
    control, handleSubmit, setValue, getValues, getFieldState, reset, watch, formState,
  } = useForm<Values>({
    resolver: zodResolver(formSchema as any),
    defaultValues: note ? { ...note, sender: note.senderId ?? '' } : EMPTY,
  })
  const { isSubmitting, dirtyFields } = formState
  const [sender, overlayId] = watch(['sender', 'overlayId'])
  const { currentData: titles = [], isError: titlesFailed } = useListMidiTitlesQuery(
    { projectId, sender },
    { skip: !sender, refetchOnMountOrArgChange: true },
  )
  const title = titles.find((t) => t.id === overlayId)
  const actions = title ? midiActions(title.model) : []

  // A new note is named after its title and action until someone types a name.
  function suggestName() {
    if (note || dirtyFields.name || getFieldState('name').isDirty) return
    const label = titles.find((t) => t.id === getValues('overlayId'))?.label
    const action = getValues('action')
    setValue('name', label && action ? `${label} ${action.toUpperCase()}` : '')
  }

  async function save({ sender: keptSender, ...data }: Values) {
    setError(null)
    try {
      // The resolver has turned the empty strings away.
      const input = data as Parameters<typeof create>[0]['data']
      if (note) {
        await update({ projectId, id: note.id, data: input }).unwrap()
        onClose()
      } else {
        await create({ projectId, data: input }).unwrap()
        // The next note is usually for the same sender.
        reset({ ...EMPTY, color: data.color, sender: keptSender })
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save the note — please try again.'))
    }
  }

  function cancel() {
    setError(null)
    reset(EMPTY)
    onClose()
  }

  const numberField = (name: 'note' | 'velocity', label: string, min: number) => (
    <Controller name={name}
      control={control}
      render={({ field, fieldState }) => (
        <TextField {...field}
          variant="filled"
          type="number"
          label={label}
          slotProps={{ htmlInput: { min, max: 127, step: 1 } }}
          error={!!fieldState.error}
          helperText={fieldState.error?.message ?? `${min}–127`} />
      )} />
  )

  return (
    <Card sx={{ flexShrink: 0, bgcolor: 'background.neutral' }}>
      <PanelHeader title={note ? 'Edit MIDI' : 'Create MIDI'} />
      <Box component="form"
        noValidate
        aria-label={note ? 'Edit MIDI' : 'Create MIDI'}
        onSubmit={handleSubmit(save)}
        sx={{ p: 2, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, ...scrollSx }}>
        <Controller name="name"
          control={control}
          render={({ field, fieldState }) => (
            <TextField {...field}
              variant="filled"
              label="Name"
              error={!!fieldState.error}
              helperText={fieldState.error?.message}
              sx={{ gridColumn: '1 / -1' }} />
          )} />
        <Controller name="color"
          control={control}
          render={({ field }) => (
            <TextField {...field}
              select
              variant="filled"
              label="Color">
              {OVERLAY_COLOR_OPTIONS.map(({ id, name, hex }) => (
                <MenuItem key={id}
                  value={id}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Box sx={{ width: 16, height: 16, bgcolor: hex, flexShrink: 0 }} />
                    {name}
                  </Box>
                </MenuItem>
              ))}
            </TextField>
          )} />
        <Controller name="sender"
          control={control}
          render={({ field, fieldState }) => (
            <TextField {...field}
              select
              variant="filled"
              label="Sender"
              value={senders.some((s) => s.id === field.value) ? field.value : ''}
              error={!!fieldState.error}
              helperText={fieldState.error?.message}
              onChange={(e) => {
                field.onChange(e)
                setValue('overlayId', '')
                setValue('action', '')
                suggestName()
              }}>
              {senders.map((s) => (
                <MenuItem key={s.id}
                  value={s.id}>
                  {s.name}
                </MenuItem>
              ))}
            </TextField>
          )} />
        <Controller name="overlayId"
          control={control}
          render={({ field, fieldState }) => (
            <TextField {...field}
              select
              variant="filled"
              label="Overlay"
              disabled={!sender}
              value={title ? field.value : ''}
              error={!!fieldState.error || titlesFailed}
              helperText={fieldState.error?.message ?? (titlesFailed ? 'Could not load the titles' : undefined)}
              onChange={(e) => {
                field.onChange(e)
                const next = titles.find((t) => t.id === getValues('overlayId'))
                if (next && !midiActions(next.model).includes(getValues('action'))) setValue('action', '')
                suggestName()
              }}>
              {titles.length === 0 ? (
                <MenuItem disabled
                  value="">
                  This user has no titles here
                </MenuItem>
              ) : null}
              {titles.map((t) => (
                <MenuItem key={t.id}
                  value={t.id}>
                  {t.label}
                </MenuItem>
              ))}
            </TextField>
          )} />
        <Controller name="action"
          control={control}
          render={({ field, fieldState }) => (
            <TextField {...field}
              select
              variant="filled"
              label="Action"
              disabled={!title}
              value={actions.includes(field.value) ? field.value : ''}
              error={!!fieldState.error}
              helperText={fieldState.error?.message}
              onChange={(e) => {
                field.onChange(e)
                suggestName()
              }}>
              {actions.map((a) => (
                <MenuItem key={a}
                  value={a}>
                  {a.toUpperCase()}
                </MenuItem>
              ))}
            </TextField>
          )} />
        {numberField('note', 'Note', 0)}
        {numberField('velocity', 'Velocity', 1)}
        {error ? (
          <Alert severity="error"
            sx={{ gridColumn: '1 / -1' }}>
            {error}
          </Alert>
        ) : null}
        <Box sx={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'center', gap: 2 }}>
          {note ? (
            <Button color="error"
              onClick={() => setDeleting(true)}>
              Delete
            </Button>
          ) : null}
          <Button onClick={cancel}>
            Cancel
          </Button>
          <Button type="submit"
            variant="contained"
            disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save'}
          </Button>
        </Box>
      </Box>
      <ConfirmDeleteDialog open={deleting}
        title="Delete MIDI note?"
        description={`"${note?.name}" will be permanently deleted.`}
        onClose={() => setDeleting(false)}
        onConfirm={async () => {
          await remove({ projectId, id: note!.id }).unwrap()
          onClose()
        }} />
    </Card>
  )
}
