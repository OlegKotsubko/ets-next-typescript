'use client'
import { Controller, useFormState, type Control } from 'react-hook-form'
import {
  Box, Checkbox, FormControlLabel, MenuItem, TextField,
} from '@mui/material'
import { ChipMultiSelect, type ChipOption } from '@/components/admin/inputs/ChipMultiSelect'
import { describeModel } from '@/lib/overlays/catalog'
import { useListTeamsQuery } from '@/store/apis/teamsApi'
import { useListSponsorsQuery } from '@/store/apis/sponsorsApi'
import { ImageCell } from '@/components/admin/crud/ImageCell'
import type { Sponsor } from '@/lib/entities/sponsors'
import { onAirLogo, type Team } from '@/lib/entities/teams'

// Port of etalon DefaultWidget: the overlay widget-schema inputs as filled
// fields on a 6-column grid, each where its title model puts it (defineModel),
// rendered against a caller-owned RHF form. Sharing the
// `control` lets a parent (a controller card) submit the current values
// directly — so staging always uses what the operator just typed.
// `locked` (the overlay is live) disables every field that cannot live-update.
export function OverlayWidgetFields({
  model, projectId, control, locked = false,
}: {
  model: string
  /** The tournament whose teams and sponsors the fields pick from. */
  projectId: string
  // Third generic (transformed values) is `unknown` when a zod resolver is set.
  control: Control<Record<string, unknown>, unknown, unknown>
  locked?: boolean
}) {
  const fields = describeModel(model)
  // After a refused stage, any change re-checks every field: a model's rule may
  // put its error on one field while the operator fixes it in another.
  const { isSubmitted } = useFormState({ control })
  const rules = isSubmitted ? { deps: fields.map((f) => f.name) } : undefined
  return (
    <Box sx={{
      display: 'grid',
      gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
      columnGap: 1,
      rowGap: 1,
      width: '100%',
    }}>
      {fields.map((f) => {
        const disabled = locked && !f.can_live_update
        return (
          <Box key={f.name}
            data-field={f.name}
            sx={{ gridRow: String(f.row), gridColumn: `${f.column}/span ${f.span}` }}>
            <Controller name={f.name}
              control={control}
              rules={rules}
              render={({ field, fieldState }) => {
                // The error line appears only with an error, keeping the rows
                // tight; a failed stage opens the fields, so the shift is expected.
                const helperText = fieldState.error?.message
                if (f.input_type === 'checkbox') {
                  return (
                    <FormControlLabel label={f.label}
                      disabled={disabled}
                      sx={{ height: 56 }}
                      control={<Checkbox checked={Boolean(field.value)}
                        onChange={(e) => field.onChange(e.target.checked)} />} />
                  )
                }
                if (f.input_type === 'select') {
                  return (
                    <TextField select
                      fullWidth
                      variant="filled"
                      label={f.label}
                      disabled={disabled || !(f.choices ?? []).length}
                      value={field.value ?? ''}
                      onChange={field.onChange}
                      error={!!fieldState.error}
                      helperText={helperText}>
                      {(f.choices ?? []).map(([v, l]) => (
                        <MenuItem key={v}
                          value={v}>
                          {l}
                        </MenuItem>
                      ))}
                    </TextField>
                  )
                }
                if (f.input_type === 'team') {
                  return (
                    <TeamSelect projectId={projectId}
                      label={f.label}
                      disabled={disabled}
                      value={field.value}
                      onChange={field.onChange}
                      error={fieldState.error?.message} />
                  )
                }
                if (f.input_type === 'sponsors') {
                  return (
                    <SponsorsSelect projectId={projectId}
                      label={f.label}
                      disabled={disabled}
                      value={Array.isArray(field.value) ? (field.value as number[]) : []}
                      onChange={field.onChange}
                      error={fieldState.error?.message} />
                  )
                }
                if (f.input_type === 'selectmulti') {
                  const choices = f.choices ?? []
                  const value = Array.isArray(field.value) ? (field.value as string[]) : []
                  return (
                    <ChipMultiSelect label={f.label}
                      options={choices.map(([v, l]) => ({ value: v, label: l }))}
                      value={value}
                      onChange={field.onChange}
                      disabled={disabled || !choices.length}
                      error={!!fieldState.error}
                      helperText={helperText} />
                  )
                }
                if (f.input_type === 'list_object') {
                  const text = typeof field.value === 'string' ? field.value : JSON.stringify(field.value ?? [], null, 2)
                  return (
                    <TextField fullWidth
                      variant="filled"
                      label={`${f.label} (JSON)`}
                      multiline
                      minRows={3}
                      disabled={disabled}
                      value={text}
                      onChange={(e) => field.onChange(e.target.value)}
                      error={!!fieldState.error}
                      helperText={helperText} />
                  )
                }
                const isNumber = f.input_type === 'number'
                return (
                  <TextField fullWidth
                    variant="filled"
                    label={f.label}
                    type={isNumber ? 'number' : 'text'}
                    disabled={disabled}
                    // Mirror the model's Zod bounds onto the input (a timer's
                    // hours 0–24, minutes/seconds 0–59) so the stepper clamps too.
                    slotProps={isNumber ? { htmlInput: { min: f.min, max: f.max } } : undefined}
                    value={field.value ?? ''}
                    onChange={field.onChange}
                    error={!!fieldState.error}
                    helperText={helperText} />
                )
              }} />
          </Box>
        )
      })}
    </Box>
  )
}

// A team's name beside the logo its title will show on air.
function TeamLabel({ team, logoSize }: { team: Team; logoSize: number }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      <ImageCell url={onAirLogo(team.logos)}
        shape="square"
        fit="contain"
        height={logoSize} />
      <Box component="span"
        sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {team.name}
      </Box>
    </Box>
  )
}

// A `team` field: one of the tournament's teams (Data → Teams), stored by id.
function TeamSelect({
  projectId, label, disabled, value, onChange, error,
}: {
  projectId: string
  label: string
  disabled: boolean
  value: unknown
  onChange: (id: number) => void
  error?: string
}) {
  const { data: teams = [] } = useListTeamsQuery(projectId) as { data?: Team[] }
  // Show the stored id only once it is a known team, so MUI never warns about
  // an out-of-range value while the list loads (or after a team is deleted).
  const picked = teams.find((t) => t.id === value)
  return (
    <TextField select
      fullWidth
      variant="filled"
      label={label}
      disabled={disabled}
      value={picked ? picked.id : ''}
      // A smaller logo once picked, so the field keeps its height.
      slotProps={{ select: { renderValue: () => picked && <TeamLabel team={picked}
        logoSize={20} /> } }}
      onChange={(e) => onChange(Number(e.target.value))}
      error={!!error}
      helperText={error ?? (teams.length ? undefined : 'No teams yet — add them in Data → Teams')}>
      {teams.map((t) => (
        <MenuItem key={t.id}
          value={t.id}>
          <TeamLabel team={t}
            logoSize={28} />
        </MenuItem>
      ))}
    </TextField>
  )
}

// A `sponsors` field: some of the tournament's sponsors (Data → Sponsors),
// stored as ids in the picked order, which is their order on screen.
function SponsorsSelect({
  projectId, label, disabled, value, onChange, error,
}: {
  projectId: string
  label: string
  disabled: boolean
  value: number[]
  onChange: (ids: number[]) => void
  error?: string
}) {
  const { data } = useListSponsorsQuery(projectId) as { data?: Sponsor[] }
  const options: ChipOption[] = (data ?? []).map((s) => ({ value: String(s.id), label: s.name, imageUrl: s.logoUrl }))
  // Only a loaded list can tell that a picked sponsor is gone. Until then its
  // chip has no name yet.
  const unknown = value.filter((id) => !data?.some((s) => s.id === id))
    .map((id) => ({ value: String(id), label: data ? 'Deleted sponsor' : '…' }))
  return (
    <ChipMultiSelect label={label}
      options={[...options, ...unknown]}
      value={value.map(String)}
      onChange={(ids) => onChange(ids.map(Number))}
      disabled={disabled}
      error={!!error}
      helperText={error ?? (data && !data.length ? 'No sponsors yet — add them in Data → Sponsors' : undefined)} />
  )
}
