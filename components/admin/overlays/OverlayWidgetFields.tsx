'use client'
import { Controller, type Control } from 'react-hook-form'
import {
  Box, Checkbox, FormControlLabel, MenuItem, TextField,
} from '@mui/material'
import { ChipMultiSelect } from '@/components/admin/inputs/ChipMultiSelect'
import { describeModel } from '@/lib/overlays/catalog'
import { useListTeamsQuery } from '@/store/apis/teamsApi'
import { ImageCell } from '@/components/admin/crud/ImageCell'
import { onAirLogo, type Team } from '@/lib/entities/teams'
import type { FieldDescriptor } from '@/lib/overlays/widget-schema'

const TIMER_FIELDS = ['hours', 'minutes', 'seconds']
const isTimerField = (name: string) => TIMER_FIELDS.includes(name)

/**
 * Exported for testing — the etalon DefaultWidget field order: when a model
 * has all of hours / minutes / seconds, they lead (in that order) so they sit
 * together on the first row; every other field keeps its declared order.
 */
export function orderFields(fields: FieldDescriptor[]): FieldDescriptor[] {
  const timer = TIMER_FIELDS.map((n) => fields.find((f) => f.name === n))
  if (timer.some((f) => !f)) return fields
  return [...(timer as FieldDescriptor[]), ...fields.filter((f) => !isTimerField(f.name))]
}

// Column span on the etalon's 6-column grid.
function spanOf(f: FieldDescriptor): number {
  if (f.input_type === 'selectmulti' || f.input_type === 'list_object') return 6
  if (isTimerField(f.name)) return 2
  return 3
}

// Port of etalon DefaultWidget: the overlay widget-schema inputs as filled
// fields on a 6-column grid (timer fields in thirds, multi-selects full width,
// the rest in halves), rendered against a caller-owned RHF form. Sharing the
// `control` lets a parent (a controller card) submit the current values
// directly — so staging always uses what the operator just typed.
// `locked` (the overlay is live) disables every field that cannot live-update.
export function OverlayWidgetFields({
  model, projectId, control, locked = false,
}: {
  model: string
  /** The tournament whose teams a `team` field picks from. */
  projectId: string
  // Third generic (transformed values) is `unknown` when a zod resolver is set.
  control: Control<Record<string, unknown>, unknown, unknown>
  locked?: boolean
}) {
  const fields = orderFields(describeModel(model))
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
            sx={{ gridColumn: `span ${spanOf(f)}` }}>
            <Controller name={f.name}
              control={control}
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
                      size="small"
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
                      size="small"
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
                    size="small"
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
      size="small"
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
