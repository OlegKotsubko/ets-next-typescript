'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Box, Button, MenuItem, TextField, Typography } from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { HEADER_HEIGHT } from '@/lib/theme'
import type { EntityDef, FieldDef } from '@/lib/entities/types'
import { MediaWidget } from './MediaWidget'
import { SocialLinksField } from './SocialLinksField'
import { CustomFieldsField } from './CustomFieldsField'
import { TypedImagesField } from './TypedImagesField'
import { RosterField } from './RosterField'

const isMedia = (f: FieldDef) => f.widget === 'media' || f.widget === 'typed-images'

/**
 * Adds or edits one record, in the page (not a dialog). Text and lists sit in
 * the left column, images and videos in the right one; Save and Cancel stay in
 * view while scrolling. Mounted fresh per record, so it seeds itself once.
 */
export function EntityForm<TRow extends { id: number }>({
  projectId, entityDef, row, title, onSave, onCancel, onDelete,
}: {
  projectId: string
  entityDef: EntityDef<TRow>
  /** The record being edited, or null when adding one. */
  row: TRow | null
  title: string
  onSave: (data: Record<string, unknown>) => Promise<void>
  onCancel: () => void
  /** Asks to delete the record; omit when adding one. */
  onDelete?: () => void
}) {
  // Which media fields are mid-upload; Save waits for all of them.
  const [busyFields, setBusyFields] = useState<Record<string, boolean>>({})
  const setFieldBusy = useCallback((name: string, busy: boolean) => {
    setBusyFields((prev) => (!!prev[name] === busy ? prev : { ...prev, [name]: busy }))
  }, [])
  const uploading = Object.values(busyFields).some(Boolean)

  const {
    control, handleSubmit, setValue, getValues, formState: { isSubmitting },
  } = useForm<Record<string, any>>({
    resolver: zodResolver(entityDef.createSchema as any),
    // Empty DB columns come back as null, which an untouched optional field's
    // schema may reject; leave them out so any null in the form is a deliberate clear.
    defaultValues: Object.fromEntries(Object.entries(row ?? {}).filter(([, v]) => v !== null)),
  })

  // The table may have been scrolled down to the record's row.
  const top = useRef<HTMLFormElement>(null)
  useEffect(() => { top.current?.scrollIntoView?.({ block: 'start' }) }, [])

  function submit(data: Record<string, unknown>) {
    // While editing, null means the operator emptied the field and it clears the
    // saved value; on create there is nothing to clear.
    return onSave(Object.fromEntries(
      Object.entries(data).filter(([, v]) => v !== '' && (v !== null || row !== null)),
    ))
  }

  function renderField(field: FieldDef) {
    return (
      <Controller
        key={field.name}
        name={field.name}
        control={control}
        render={({ field: rhf, fieldState }) => {
          if (field.widget === 'select') {
            return (
              <TextField
                select
                size="small"
                label={field.label}
                value={rhf.value ?? ''}
                onChange={rhf.onChange}
                error={!!fieldState.error}
                helperText={fieldState.error?.message}
              >
                {field.options?.map((o) => <MenuItem key={o.value}
                  value={o.value}>
                  {o.label}
                </MenuItem>)}
              </TextField>
            )
          }
          if (field.widget === 'media') {
            return <MediaWidget projectId={projectId}
              field={field}
              value={rhf.value ?? null}
              onChange={(next, item) => {
                rhf.onChange(next)
                // Save the operator typing a name for every upload —
                // but never overwrite one they already entered.
                const target = field.autoNameField
                if (target && item && 'mimeType' in item && !getValues(target)) setValue(target, item.name)
              }}
              onBusyChange={setFieldBusy}
              error={fieldState.error?.message} />
          }
          if (field.widget === 'social-links') {
            return <SocialLinksField label={field.label}
              value={rhf.value ?? {}}
              onChange={rhf.onChange} />
          }
          if (field.widget === 'custom-fields') {
            return <CustomFieldsField label={field.label}
              value={rhf.value ?? []}
              onChange={rhf.onChange}
              error={fieldState.error?.message} />
          }
          if (field.widget === 'typed-images') {
            return <TypedImagesField projectId={projectId}
              label={field.label}
              onBusyChange={(busy) => setFieldBusy(field.name, busy)}
              photoTypes={field.photoTypes ?? []}
              value={rhf.value ?? []}
              onChange={rhf.onChange} />
          }
          if (field.widget === 'roster') {
            return <RosterField label={field.label}
              projectId={projectId}
              value={rhf.value ?? []}
              onChange={rhf.onChange} />
          }
          if (field.widget === 'date') {
            // The browser's own picker: it reads and writes YYYY-MM-DD, as the
            // date columns do, whatever format it displays.
            return (
              <TextField
                size="small"
                type="date"
                required={field.required}
                label={field.label}
                value={rhf.value ?? ''}
                onChange={rhf.onChange}
                error={!!fieldState.error}
                helperText={fieldState.error?.message}
                slotProps={{ inputLabel: { shrink: true } }}
                // Without this the calendar icon and popup are drawn for a light page.
                sx={{ '& input': { colorScheme: (t) => t.palette.mode } }}
              />
            )
          }
          return (
            <TextField
              size="small"
              required={field.required}
              label={field.label}
              value={rhf.value ?? ''}
              onChange={rhf.onChange}
              multiline={field.widget === 'textarea'}
              error={!!fieldState.error}
              helperText={fieldState.error?.message}
            />
          )
        }}
      />
    )
  }

  const column = { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 } as const

  return (
    <Box component="form"
      ref={top}
      aria-label={title}
      // Zod reports problems under each field; the browser's own bubbles stay off.
      noValidate
      onSubmit={handleSubmit(submit)}
      sx={{ scrollMarginTop: HEADER_HEIGHT + 24 }}>
      <Box sx={{
        position: 'sticky',
        top: HEADER_HEIGHT,
        zIndex: 2,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 2,
        mx: { xs: -2, md: -3 },
        px: { xs: 2, md: 3 },
        py: 1.5,
        mb: 3,
        bgcolor: 'background.paper',
        borderBottom: 1,
        borderColor: 'divider',
      }}>
        <Typography component="h1"
          noWrap
          sx={{ fontSize: 24, fontWeight: 700, minWidth: 0 }}>
          {title}
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          {onDelete && (
            <Button color="error"
              startIcon={<DeleteIcon />}
              onClick={onDelete}>
              Delete
            </Button>
          )}
          <Button onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit"
            variant="contained"
            disabled={uploading || isSubmitting}>
            Save
          </Button>
        </Box>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }, gap: 3 }}>
        <Box sx={column}>
          {entityDef.fields.filter((f) => !isMedia(f)).map(renderField)}
        </Box>
        <Box sx={column}>
          {entityDef.fields.filter(isMedia).map(renderField)}
        </Box>
      </Box>
    </Box>
  )
}
