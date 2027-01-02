'use client'
import { useState } from 'react'
import {
  Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, FormControl, FormControlLabel, FormGroup,
  FormHelperText, FormLabel, Switch, TextField, Typography,
} from '@mui/material'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { ChipMultiSelect } from '@/components/admin/inputs/ChipMultiSelect'
import { ClosableDialogTitle } from '@/components/admin/layout/ClosableDialogTitle'
import { createUserSchema, updateUserSchema, type UpdateUserInput } from '@/db/schemas/users'
import { ROLE_LABELS, ROLES, type Role } from '@/lib/access/roles'
import { getErrorMessage } from '@/lib/errors/getErrorMessage'
import type { Project } from '@/store/apis/projectsApi'
import { useCreateUserMutation, useUpdateUserMutation, type User } from '@/store/apis/usersApi'

const ROLE_HINTS: Record<Role, string> = {
  superadmin: 'everything, in every tournament, and users',
  title: 'rundowns and the controller',
  midi: 'the MIDI page',
  data: 'players, teams, sponsors, media and theme',
}

export function UserFormDialog({
  user, isMe, projects, onClose, onDelete,
}: {
  /** The account being edited, or null when adding one. */
  user: User | null
  isMe: boolean
  projects: Project[]
  onClose: () => void
  onDelete: () => void
}) {
  const [create] = useCreateUserMutation()
  const [update] = useUpdateUserMutation()
  const [error, setError] = useState<string | null>(null)
  const {
    control, register, handleSubmit, watch, formState: { errors, isSubmitting },
  } = useForm<UpdateUserInput>({
    resolver: zodResolver((user ? updateUserSchema : createUserSchema) as typeof updateUserSchema),
    defaultValues: {
      name: '', email: '', roles: [], projectIds: [], blocked: false, ...user, password: '',
    },
  })
  const isSuperadmin = watch('roles').includes('superadmin')

  async function save(data: UpdateUserInput) {
    setError(null)
    try {
      if (user) await update({ id: user.id, data }).unwrap()
      else await create(data).unwrap()
      onClose()
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save the user — please try again.'))
    }
  }

  return (
    <Dialog open
      onClose={onClose}
      maxWidth="sm"
      fullWidth>
      <ClosableDialogTitle onClose={onClose}>
        {user ? 'Edit user' : 'Add user'}
      </ClosableDialogTitle>
      <form noValidate
        autoComplete="off"
        onSubmit={handleSubmit(save)}>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          {error ? (
            <Alert severity="error">
              {error}
            </Alert>
          ) : null}
          <TextField label="Name"
            error={!!errors.name}
            helperText={errors.name?.message ?? 'Other users see this name'}
            {...register('name')} />
          <TextField label="Email"
            type="email"
            error={!!errors.email}
            helperText={errors.email?.message}
            {...register('email')} />
          {isMe ? (
            <Typography variant="body2"
              color="text.secondary">
              Change your own password in the account menu, top right.
            </Typography>
          ) : (
            <TextField label={user ? 'New password' : 'Password'}
              // Shown as typed: whoever adds the account has to pass it on.
              autoComplete="off"
              error={!!errors.password}
              helperText={errors.password?.message ?? (user
                ? 'Leave empty to keep the current one. A new one signs the user out.'
                : 'Pass it on to the user; only a superadmin can change it')}
              {...register('password')} />
          )}
          <Controller name="roles"
            control={control}
            render={({ field, fieldState }) => (
              <FormControl component="fieldset"
                error={!!fieldState.error}>
                <FormLabel component="legend">
                  Roles
                </FormLabel>
                <FormGroup>
                  {ROLES.map((role) => (
                    <FormControlLabel key={role}
                      label={`${ROLE_LABELS[role]} — ${ROLE_HINTS[role]}`}
                      disabled={isMe && role === 'superadmin'}
                      control={(
                        <Checkbox checked={field.value.includes(role)}
                          onChange={(_e, on) => field.onChange(ROLES.filter((r) => (r === role ? on : field.value.includes(r))))} />
                      )} />
                  ))}
                </FormGroup>
                {fieldState.error ? (
                  <FormHelperText>
                    {fieldState.error.message}
                  </FormHelperText>
                ) : null}
              </FormControl>
            )} />
          {isSuperadmin ? (
            <Typography variant="body2"
              color="text.secondary">
              Superadmins work in every tournament.
            </Typography>
          ) : (
            <Controller name="projectIds"
              control={control}
              render={({ field }) => (
                <ChipMultiSelect label="Tournaments"
                  options={projects.map((p) => ({ value: String(p.id), label: p.title }))}
                  value={field.value.map(String)}
                  onChange={(next) => field.onChange(next.map(Number))}
                  helperText={field.value.length ? undefined : 'Without a tournament the user sees nothing'} />
              )} />
          )}
          {user && !isMe ? (
            <Controller name="blocked"
              control={control}
              render={({ field }) => (
                <FormControlLabel label="Blocked — cannot sign in, titles are taken off air"
                  control={(
                    <Switch checked={field.value}
                      onChange={(_e, on) => field.onChange(on)} />
                  )} />
              )} />
          ) : null}
        </DialogContent>
        <DialogActions>
          {user && !isMe ? (
            <Button color="error"
              onClick={onDelete}
              sx={{ mr: 'auto' }}>
              Delete
            </Button>
          ) : null}
          <Button onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit"
            variant="contained"
            disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
