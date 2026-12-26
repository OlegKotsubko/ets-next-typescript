import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TournamentSettingsForm } from '@/components/admin/projects/TournamentSettingsForm'

const initial = { title: 'First Tournament', status: 'draft' as const, overlayPacks: [] as string[] }

describe('TournamentSettingsForm', () => {
  it('shows the current values with Save disabled until something changes', () => {
    render(<TournamentSettingsForm
      initial={initial}
      onSubmit={vi.fn()} />)
    expect(screen.getByLabelText(/title/i)).toHaveValue('First Tournament')
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('submits the edited, trimmed values and confirms', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<TournamentSettingsForm
      initial={initial}
      onSubmit={onSubmit} />)
    const title = screen.getByLabelText(/title/i)
    await userEvent.clear(title)
    await userEvent.type(title, '  Winter Cup  ')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ title: 'Winter Cup', status: 'draft', overlayPacks: [] }))
    expect(await screen.findByText('Tournament saved.')).toBeInTheDocument()
  })

  it('blocks an empty title', async () => {
    const onSubmit = vi.fn()
    render(<TournamentSettingsForm
      initial={initial}
      onSubmit={onSubmit} />)
    await userEvent.clear(screen.getByLabelText(/title/i))
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText(/title is required/i)).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('shows the server error when saving fails', async () => {
    const onSubmit = vi.fn().mockRejectedValue({ data: { message: 'Not allowed' } })
    render(<TournamentSettingsForm
      initial={initial}
      onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText(/title/i), '!')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Not allowed')).toBeInTheDocument()
  })

  it('offers no delete unless the caller passes onDelete', () => {
    render(<TournamentSettingsForm
      initial={initial}
      onSubmit={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Delete tournament' })).toBeNull()
  })

  it('deletes only after confirmation', async () => {
    const user = userEvent.setup()
    const onDelete = vi.fn().mockResolvedValue(undefined)
    render(<TournamentSettingsForm
      initial={initial}
      onSubmit={vi.fn()}
      onDelete={onDelete} />)
    await user.click(screen.getByRole('button', { name: 'Delete tournament' }))
    expect(onDelete).not.toHaveBeenCalled()
    expect(screen.getByText(/delete "First Tournament"/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(onDelete).toHaveBeenCalledTimes(1)
  })

  it('shows the server error when deleting fails', async () => {
    const user = userEvent.setup()
    const onDelete = vi.fn().mockRejectedValue({ data: { message: 'Not allowed' } })
    render(<TournamentSettingsForm
      initial={initial}
      onSubmit={vi.fn()}
      onDelete={onDelete} />)
    await user.click(screen.getByRole('button', { name: 'Delete tournament' }))
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(await screen.findByText('Not allowed')).toBeInTheDocument()
  })
})
