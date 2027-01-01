import Link from 'next/link'
import { Box, Typography } from '@mui/material'

export function NoAccess() {
  return (
    <Box component="main"
      sx={{ textAlign: 'center', pt: 14, px: 2 }}>
      <Typography variant="h4"
        component="h1"
        gutterBottom>
        No access
      </Typography>
      <Typography color="text.secondary"
        sx={{ mb: 3 }}>
        Your account cannot open this page. Ask a superadmin if you need it.
      </Typography>
      <Link href="/projects">
        Back to tournaments
      </Link>
    </Box>
  )
}
