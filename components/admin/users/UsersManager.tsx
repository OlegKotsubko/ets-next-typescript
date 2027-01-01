'use client'
import { useState } from 'react'
import {
  Alert, Box, Button, Chip, Link as MuiLink, Paper, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import { ConfirmDeleteDialog } from '@/components/admin/crud/ConfirmDeleteDialog'
import { ROLE_LABELS } from '@/lib/access/roles'
import { useListProjectsQuery } from '@/store/apis/projectsApi'
import { useDeleteUserMutation, useListUsersQuery, type User } from '@/store/apis/usersApi'
import { UserFormDialog } from './UserFormDialog'

// Accounts, their roles and their tournaments. Superadmins only (docs/auth.md).
export function UsersManager({ myId }: { myId: string }) {
  const { data: users = [], isError } = useListUsersQuery(undefined, { refetchOnMountOrArgChange: true })
  const { data: projects = [] } = useListProjectsQuery()
  const [remove] = useDeleteUserMutation()
  const [editing, setEditing] = useState<User | 'new' | null>(null)
  const [deleting, setDeleting] = useState<User | null>(null)

  const tournaments = (u: User) => (u.roles.includes('superadmin')
    ? 'All'
    : projects.filter((p) => u.projectIds.includes(p.id)).map((p) => p.title).join(', ') || 'None')

  return (
    <Box component="main"
      sx={{ maxWidth: 1416, mx: 'auto', p: { xs: 2, md: 4 } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 2 }}>
        <Typography variant="h4"
          component="h1">
          Users
        </Typography>
        <Button variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setEditing('new')}>
          Add user
        </Button>
      </Box>
      {isError ? (
        <Alert severity="error"
          sx={{ mb: 2 }}>
          Failed to load users — please refresh.
        </Alert>
      ) : null}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              {['Name', 'Email', 'Roles', 'Tournaments', 'Status'].map((h) => (
                <TableCell key={h}>
                  {h}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id}
                hover>
                <TableCell>
                  <MuiLink component="button"
                    type="button"
                    color="inherit"
                    onClick={() => setEditing(u)}>
                    {u.name}
                  </MuiLink>
                  {u.id === myId ? ' (you)' : ''}
                </TableCell>
                <TableCell>
                  {u.email}
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {u.roles.map((r) => (
                      <Chip key={r}
                        size="small"
                        color={r === 'superadmin' ? 'secondary' : 'default'}
                        label={ROLE_LABELS[r]} />
                    ))}
                  </Box>
                </TableCell>
                <TableCell>
                  {tournaments(u)}
                </TableCell>
                <TableCell>
                  <Chip size="small"
                    variant="outlined"
                    color={u.blocked ? 'error' : 'success'}
                    label={u.blocked ? 'Blocked' : 'Active'} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {editing ? (
        <UserFormDialog user={editing === 'new' ? null : editing}
          isMe={editing !== 'new' && editing.id === myId}
          projects={projects}
          onClose={() => setEditing(null)}
          onDelete={() => setDeleting(editing as User)} />
      ) : null}
      <ConfirmDeleteDialog open={deleting !== null}
        title="Delete user?"
        description={`${deleting?.name} will be deleted together with all their rundowns and templates and their MIDI
          notes. Titles they have on air are taken off. This cannot be undone. To only stop them signing in, block
          them instead.`}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          await remove(deleting!.id).unwrap()
          setEditing(null)
        }} />
    </Box>
  )
}
