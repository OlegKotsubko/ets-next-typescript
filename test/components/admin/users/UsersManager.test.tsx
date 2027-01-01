import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UsersManager } from '@/components/admin/users/UsersManager'
import type { User } from '@/store/apis/usersApi'

// Long click-throughs: allow for a busy machine running the whole suite.
vi.setConfig({ testTimeout: 15_000 })

const create = vi.fn()
const update = vi.fn()
const remove = vi.fn()
const users: User[] = [
  { id: 'boss', name: 'Boss', email: 'boss@x.tv', roles: ['superadmin'], blocked: false, projectIds: [] },
  { id: 'anna', name: 'Anna', email: 'anna@x.tv', roles: ['title', 'midi'], blocked: true, projectIds: [3] },
]
vi.mock('@/store/apis/usersApi', () => ({
  useListUsersQuery: () => ({ data: users }),
  useCreateUserMutation: () => [create],
  useUpdateUserMutation: () => [update],
  useDeleteUserMutation: () => [remove],
}))
vi.mock('@/store/apis/projectsApi', () => ({
  useListProjectsQuery: () => ({ data: [{ id: 3, title: 'Major' }, { id: 4, title: 'Minor' }] }),
}))
const button = (name: string) => screen.getByRole('button', { name })
const row = (name: RegExp) => within(screen.getByRole('row', { name }))

describe('UsersManager', () => {
  beforeEach(() => {
    [create, update, remove].forEach((m) => m.mockReset().mockReturnValue({ unwrap: () => Promise.resolve() }))
    render(<UsersManager myId="boss" />)
  })

  it('lists roles, tournaments and status', () => {
    expect(row(/Boss/).getByText('All')).toBeInTheDocument()
    expect(row(/Anna/).getByText('Title operator')).toBeInTheDocument()
    expect(row(/Anna/).getByText('MIDI operator')).toBeInTheDocument()
    expect(row(/Anna/).getByText('Major')).toBeInTheDocument()
    expect(row(/Anna/).getByText('Blocked')).toBeInTheDocument()
  })

  it('adds a user with several roles and a tournament', async () => {
    await userEvent.click(button('Add user'))
    await userEvent.click(button('Save'))
    expect(await screen.findByText('Pick at least one role')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Name'), 'ben@x.tv')
    await userEvent.type(screen.getByLabelText('Email'), 'ben@x.tv')
    await userEvent.type(screen.getByLabelText('Password'), 'long-enough')
    expect(await screen.findByText(/Enter a name, not an email/)).toBeInTheDocument()
    await userEvent.clear(screen.getByLabelText('Name'))
    await userEvent.type(screen.getByLabelText('Name'), 'Ben')
    await userEvent.click(screen.getByLabelText(/^Data operator/))
    await userEvent.click(screen.getByLabelText(/^Title operator/))
    await userEvent.click(screen.getByLabelText('Tournaments'))
    await userEvent.click(await screen.findByRole('option', { name: 'Minor' }))
    await userEvent.click(button('Save'))
    await waitFor(() => expect(create).toHaveBeenCalledWith({
      name: 'Ben', email: 'ben@x.tv', password: 'long-enough', roles: ['title', 'data'], projectIds: [4],
    }))
  })

  it('edits a user, keeping the password unless a new one is typed', async () => {
    await userEvent.click(button('Anna'))
    await userEvent.click(screen.getByLabelText(/^Blocked/))
    await userEvent.click(button('Save'))
    await waitFor(() => expect(update).toHaveBeenCalledWith({
      id: 'anna',
      data: {
        name: 'Anna', email: 'anna@x.tv', roles: ['title', 'midi'], projectIds: [3], blocked: false, password: '',
      },
    }))
  })

  it('does not let you block, delete or demote yourself', async () => {
    await userEvent.click(button('Boss'))
    expect(screen.getByLabelText(/^Superadmin/)).toBeDisabled()
    expect(screen.queryByLabelText(/^Blocked/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
  })

  it('shows why a user could not be saved', async () => {
    update.mockReturnValue({ unwrap: () => Promise.reject({ data: { error: 'User already exists. Use another email.' } }) })
    await userEvent.click(button('Anna'))
    await userEvent.click(button('Save'))
    expect(await screen.findByText('User already exists. Use another email.')).toBeInTheDocument()
  })

  it('deletes a user after asking', async () => {
    await userEvent.click(button('Anna'))
    await userEvent.click(button('Delete'))
    const ask = (await screen.findByText('Delete user?')).closest('[role=dialog]') as HTMLElement
    expect(ask).toHaveTextContent(/rundowns and templates/)
    await userEvent.click(within(ask).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(remove).toHaveBeenCalledWith('anna'))
  })
})
