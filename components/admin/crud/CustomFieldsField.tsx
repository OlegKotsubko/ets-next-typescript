'use client'
import { useState } from 'react'
import { Box, Button, FormHelperText, IconButton, TextField, Typography } from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import type { CustomField } from '@/db/schemas/customFields'

// Edits a record's own { name, value } list. Local row state holds blank rows
// just added; onChange emits every row with something typed in it, including one
// missing its name, so validation reports it instead of it vanishing on save.
// The parent keys this field by the edited entity so state re-inits on row switch.
export function CustomFieldsField({
  value, onChange, label = 'Custom fields', error,
}: {
  value: CustomField[]
  onChange: (next: CustomField[]) => void
  label?: string
  error?: string
}) {
  const [rows, setRows] = useState<CustomField[]>(() => value ?? [])

  function commit(next: CustomField[]) {
    setRows(next)
    onChange(next.filter((r) => r.name.trim() || r.value.trim()))
  }

  function edit(index: number, patch: Partial<CustomField>) {
    commit(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  }

  return (
    <Box>
      <Typography variant="caption"
        color="text.secondary">
        {label}
      </Typography>
      {rows.map((row, i) => (
        <Box key={i}
          sx={{ display: 'flex', gap: 1, mt: 1 }}>
          <TextField size="small"
            label="Name"
            value={row.name}
            onChange={(e) => edit(i, { name: e.target.value })} />
          <TextField size="small"
            fullWidth
            label="Value"
            value={row.value}
            onChange={(e) => edit(i, { value: e.target.value })} />
          <IconButton aria-label="Remove field"
            onClick={() => commit(rows.filter((_, idx) => idx !== i))}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Box>
      ))}
      {error && <FormHelperText error>
        {error}
      </FormHelperText>}
      <Button size="small"
        onClick={() => commit([...rows, { name: '', value: '' }])}
        sx={{ mt: 1 }}>
        Add field
      </Button>
    </Box>
  )
}
