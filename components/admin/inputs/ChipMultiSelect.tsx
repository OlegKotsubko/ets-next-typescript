'use client'
import { Autocomplete, Avatar, Box, Chip, TextField } from '@mui/material'
import CancelIcon from '@mui/icons-material/Cancel'

export type ChipOption = { value: string; label: string; imageUrl?: string | null }

// Etalon-style multi-select: the label sits above a row of rounded light-blue
// chips (optional avatar, name, round ✕), with an underline. Click the row to
// open the option list. Used by widget `selectmulti` fields and Data forms
// (e.g. a tournament's overlay packs). A selected value missing from `options`
// stays visible (shown by its value) so saving never silently drops it.
export function ChipMultiSelect({
  label, options, value, onChange, disabled = false, error = false, helperText, placeholder = '',
}: {
  label: string
  options: ChipOption[]
  value: string[]
  onChange: (next: string[]) => void
  disabled?: boolean
  error?: boolean
  helperText?: string
  placeholder?: string
}) {
  const byValue = new Map(options.map((o) => [o.value, o]))
  const optionOf = (v: string): ChipOption => byValue.get(v) ?? { value: v, label: v }
  const all = Array.from(new Set([...options.map((o) => o.value), ...value]))

  return (
    <Autocomplete multiple
      size="small"
      disableCloseOnSelect
      sx={{ '& .MuiFilledInput-root': { minHeight: 56, alignItems: 'flex-end' } }}
      options={all}
      value={value}
      disabled={disabled}
      getOptionLabel={(v) => optionOf(v).label}
      isOptionEqualToValue={(a, b) => a === b}
      onChange={(_e, next) => onChange(next)}
      renderOption={(props, v) => {
        const { key, ...rest } = props
        const o = optionOf(v)
        return (
          <Box component="li"
            key={key}
            {...rest}
            sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {o.imageUrl !== undefined && (
              <Avatar aria-hidden
                src={o.imageUrl ?? undefined}
                alt=""
                sx={{ width: 24, height: 24 }}>
                {o.label[0]}
              </Avatar>
            )}
            {o.label}
          </Box>
        )
      }}
      renderTags={(vals, getTagProps) => vals.map((v, index) => {
        const { key, onDelete, ...itemProps } = getTagProps({ index })
        const o = optionOf(v)
        return (
          <Chip key={key}
            {...itemProps}
            label={o.label}
            onDelete={onDelete}
            avatar={o.imageUrl !== undefined ? (
              <Avatar aria-hidden
                src={o.imageUrl ?? undefined}
                alt="">
                {o.label[0]}
              </Avatar>
            ) : undefined}
            deleteIcon={<CancelIcon aria-label={`Remove ${o.label}`} />}
            sx={{
              height: 28,
              borderRadius: 14,
              fontSize: 15,
              bgcolor: '#6FCBF5',
              color: '#1c1c1f',
              '& .MuiChip-avatar': { width: 22, height: 22, ml: '3px' },
              '& .MuiChip-deleteIcon': { fontSize: 22, mr: '3px', color: '#2b3a44', '&:hover': { color: '#000' } },
              '&.Mui-focusVisible': { bgcolor: '#8fd9f8' },
            }} />
        )
      })}
      renderInput={(params) => (
        <TextField {...params}
          variant="filled"
          label={label}
          placeholder={value.length ? '' : placeholder}
          error={error}
          helperText={helperText} />
      )} />
  )
}
