'use client'
import { useState } from 'react'
import {
  Alert, Button, Dialog, DialogActions, DialogContent, TextField,
} from '@mui/material'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { changePasswordSchema } from '@/db/schemas/users'
import { getErrorMessage } from '@/lib/errors/getErrorMessage'
import { useChangeMyPasswordMutation } from '@/store/apis/usersApi'
import { ClosableDialogTitle } from './ClosableDialogTitle'

const schema = changePasswordSchema.extend({ repeat: z.string() })
  .refine((v) => v.newPassword === v.repeat, { path: ['repeat'], message: 'The passwords do not match' })
type Values = z.infer<typeof schema>

/** Superadmins only: changes your own password and signs you out on every other device. */
export function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const [change] = useChangeMyPasswordMutation()
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) })

  async function save({ currentPassword, newPassword }: Values) {
    setError(null)
    try {
      await change({ currentPassword, newPassword }).unwrap()
      setDone(true)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not change the password — please try again.'))
    }
  }

  const field = (name: keyof Values, label: string, autoComplete: string) => (
    <TextField label={label}
      type="password"
      autoComplete={autoComplete}
      error={!!errors[name]}
      helperText={errors[name]?.message}
      {...register(name)} />
  )

  return (
    <Dialog open
      onClose={onClose}
      maxWidth="xs"
      fullWidth>
      <ClosableDialogTitle onClose={onClose}>
        Change password
      </ClosableDialogTitle>
      {done ? (
        <DialogContent>
          <Alert severity="success">
            Your password is changed. Other devices are signed out.
          </Alert>
        </DialogContent>
      ) : (
        <form noValidate
          onSubmit={handleSubmit(save)}>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            {error ? (
              <Alert severity="error">
                {error}
              </Alert>
            ) : null}
            {field('currentPassword', 'Current password', 'current-password')}
            {field('newPassword', 'New password', 'new-password')}
            {field('repeat', 'Repeat new password', 'new-password')}
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit"
              variant="contained"
              disabled={isSubmitting}>
              Save
            </Button>
          </DialogActions>
        </form>
      )}
    </Dialog>
  )
}
