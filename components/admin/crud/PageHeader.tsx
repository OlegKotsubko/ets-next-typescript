'use client'
import { Box, Button, Divider, InputAdornment, TextField, Typography } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import SearchIcon from '@mui/icons-material/Search'

// Backoffice-style list header (react-backoffice components/PageHeader):
// the title on the left, search + "Add <entity>" on the right, a divider below.
export function PageHeader({
  title, entity, onAdd, search, onSearch,
}: {
  title: string
  entity: string
  onAdd?: () => void
  search?: string
  onSearch?: (query: string) => void
}) {
  return (
    <>
      <Box sx={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 2,
        pb: 2,
      }}>
        <Typography component="h1"
          sx={{ fontSize: 30, fontWeight: 700 }}>
          {title}
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
          {onSearch && (
            <TextField size="small"
              placeholder="Search"
              value={search ?? ''}
              onChange={(e) => onSearch(e.target.value)}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                },
                htmlInput: { 'aria-label': `Search ${title.toLowerCase()}` },
              }} />
          )}
          {onAdd && (
            <Button variant="contained"
              startIcon={<AddIcon />}
              onClick={onAdd}
              sx={{ height: 40 }}>
              {`Add ${entity}`}
            </Button>
          )}
        </Box>
      </Box>
      <Divider sx={{ mx: { xs: -2, md: -3 }, mb: 3 }} />
    </>
  )
}
