'use client'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import {
  Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  FormControl, FormHelperText, InputLabel, ListItemText, MenuItem, OutlinedInput, Select, TextField,
} from '@mui/material'
import { createProjectSchema, projectStatus } from '@/db/schemas/projects'
import { listCategories } from '@/lib/overlays/catalog'
import { getErrorMessage } from '@/lib/errors/getErrorMessage'
import { FileField } from '@/components/admin/crud/FileField'
import { TournamentLogo } from './TournamentLogo'

type FormIn = z.input<typeof createProjectSchema>
export type TournamentSettingsValues = z.output<typeof createProjectSchema>

// Inline editor for a tournament's own fields (title, status, overlay packs, logo),
// shown on the Data overview. Validates with the API's own schema. With
// `onDelete`, also offers a confirmed "Delete tournament".
export function TournamentSettingsForm({
  projectId, initial, onSubmit, onDelete,
}: {
  projectId: string
  initial: TournamentSettingsValues
  // Must reject on failure (pass an RTK `.unwrap()`ed promise).
  onSubmit: (values: TournamentSettingsValues) => Promise<unknown>
  // Must reject on failure; the caller navigates away on success.
  onDelete?: () => Promise<unknown>
}) {
  const packs = listCategories()
  // A tournament may reference a pack folder that no longer exists; keep it
  // selectable so saving doesn't silently drop it.
  const packOptions = Array.from(new Set([...packs, ...initial.overlayPacks]))
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  async function remove() {
    if (!onDelete) return
    setIsDeleting(true)
    try {
      await onDelete()
    } catch (err) {
      setConfirmDelete(false)
      setResult({ ok: false, message: getErrorMessage(err, 'Deleting the tournament failed — please try again.') })
    } finally {
      setIsDeleting(false)
    }
  }

  const {
    control, handleSubmit, reset, watch, formState: { isDirty, isSubmitting },
  } = useForm<FormIn, unknown, TournamentSettingsValues>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: initial,
  })
  const titleValue = watch('title')

  async function submit(values: TournamentSettingsValues) {
    setResult(null)
    const cleaned = { ...values, title: values.title.trim() }
    try {
      await onSubmit(cleaned)
      reset(cleaned)
      setResult({ ok: true, message: 'Tournament saved.' })
    } catch (err) {
      setResult({ ok: false, message: getErrorMessage(err, 'Saving the tournament failed — please try again.') })
    }
  }

  return (
    <Box component="form"
      noValidate
      onSubmit={handleSubmit(submit)}
      aria-label="Tournament settings"
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: '1fr', md: '2fr 1fr 2fr' },
        alignItems: 'start',
      }}>
      <Controller name="title"
        control={control}
        render={({ field, fieldState }) => (
          <TextField {...field}
            label="Title"
            required
            error={!!fieldState.error}
            helperText={fieldState.error ? 'Title is required (max 200 characters).' : ' '} />
        )} />

      <Controller name="status"
        control={control}
        render={({ field }) => (
          <TextField {...field}
            select
            label="Status"
            helperText=" ">
            {projectStatus.options.map((s) => (
              <MenuItem key={s}
                value={s}
                sx={{ textTransform: 'capitalize' }}>
                {s}
              </MenuItem>
            ))}
          </TextField>
        )} />

      <Controller name="overlayPacks"
        control={control}
        render={({ field }) => {
          const value = field.value ?? []
          return (
            <FormControl>
              <InputLabel id="tournament-overlay-packs-label">
                Overlay packs
              </InputLabel>
              <Select multiple
                labelId="tournament-overlay-packs-label"
                value={value}
                onChange={(e) => field.onChange(typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value)}
                onBlur={field.onBlur}
                input={<OutlinedInput label="Overlay packs" />}
                renderValue={(v) => (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {(v as string[]).map((p) => <Chip key={p}
                      size="small"
                      label={p} />)}
                  </Box>
                )}>
                {packOptions.length === 0 ? (
                  <MenuItem disabled
                    value="">
                    No overlay packs found
                  </MenuItem>
                ) : packOptions.map((p) => (
                  <MenuItem key={p}
                    value={p}>
                    <Checkbox checked={value.includes(p)} />
                    <ListItemText primary={p}
                      secondary={packs.includes(p) ? undefined : 'folder not found'} />
                  </MenuItem>
                ))}
              </Select>
              <FormHelperText>
                Which overlay packs appear in this tournament&apos;s rundown editor.
              </FormHelperText>
            </FormControl>
          )
        }} />

      <Controller name="logoUrl"
        control={control}
        render={({ field }) => (
          <Box sx={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'flex-end', gap: 2, flexWrap: 'wrap' }}>
            <TournamentLogo title={titleValue || initial.title}
              logoUrl={field.value}
              size={64} />
            <FileField label="Logo"
              projectId={projectId}
              accept="image/*"
              value={field.value ?? null}
              onChange={(url) => field.onChange(url)} />
            {field.value && (
              <Button color="error"
                onClick={() => field.onChange(null)}>
                Remove logo
              </Button>
            )}
          </Box>
        )} />

      <Box sx={{
        gridColumn: '1 / -1',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 2,
      }}>
        {onDelete ? (
          <Button color="error"
            sx={{ mr: 'auto' }}
            onClick={() => setConfirmDelete(true)}>
            Delete tournament
          </Button>
        ) : null}
        {result && (
          <Alert severity={result.ok ? 'success' : 'error'}
            sx={{ flex: 1, py: 0 }}>
            {result.message}
          </Alert>
        )}
        <Button disabled={!isDirty || isSubmitting}
          onClick={() => {
            reset()
            setResult(null)
          }}>
          Reset
        </Button>
        <Button type="submit"
          variant="contained"
          disabled={!isDirty || isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save'}
        </Button>
      </Box>

      <Dialog open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        slotProps={{ paper: { sx: { bgcolor: 'background.neutral', backgroundImage: 'none' } } }}>
        <DialogTitle sx={{ bgcolor: 'background.shark' }}>
          Delete tournament?
        </DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <DialogContentText sx={{ color: 'background.porcelain' }}>
            {`Are you sure you want to delete "${initial.title}"? This removes its rundowns and data.`}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)}>
            Cancel
          </Button>
          <Button color="error"
            variant="contained"
            disabled={isDeleting}
            onClick={remove}>
            Yes, delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
