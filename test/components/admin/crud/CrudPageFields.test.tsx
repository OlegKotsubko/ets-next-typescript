import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react'
import { playersEntityDef, type Player } from '@/lib/entities/players'
import { teamsEntityDef } from '@/lib/entities/teams'
import { talentsEntityDef } from '@/lib/entities/talents'
import { sponsorsEntityDef } from '@/lib/entities/sponsors'
import { CrudPage } from '@/components/admin/crud/CrudPage'

// The whole form renders per test, which is slow when the full suite runs in parallel.
vi.setConfig({ testTimeout: 20_000 })

vi.mock('@/components/admin/media/useProjectLibrary', () => ({ useProjectLibrary: () => [] }))

const nav = vi.hoisted(() => ({ params: {} as { id?: string }, push: vi.fn() }))
vi.mock('next/navigation', async (original) => ({
  ...await original<typeof import('next/navigation')>(),
  useParams: () => nav.params,
  useRouter: () => ({ push: nav.push }),
}))

// Surname is null, as the database returns an optional field never filled in.
const PLAYER: Player = {
  id: 1,
  projectId: 1,
  nickname: 'Sunny',
  firstName: 'Ann',
  lastName: null,
  game: 'Dota 2',
  country: 'UA',
  birthDate: '2000-01-02',
  socialLinks: {},
  customFields: [{ name: 'Rank', value: '1' }],
  photos: [],
  createdAt: '',
  updatedAt: '',
}

function openEdit(id: string | undefined = '1', list: object = { data: [PLAYER] }) {
  nav.params = { id }
  const update = vi.fn((_args: { data: Record<string, unknown> }) => ({ unwrap: async () => ({}) }))
  const create = vi.fn((_args: { data: Record<string, unknown> }) => ({ unwrap: async () => ({}) }))
  const remove = vi.fn((_args: { id: number }) => ({ unwrap: async () => ({}) }))
  const api = {
    useListPlayersQuery: () => list,
    useCreatePlayerMutation: () => [create],
    useUpdatePlayerMutation: () => [update],
    useDeletePlayerMutation: () => [remove],
  }
  render(<CrudPage projectId="1"
    entityDef={playersEntityDef}
    api={api} />)
  return { update, create, remove, save: () => fireEvent.click(screen.getByRole('button', { name: 'Save' })) }
}

describe('CrudPage text and custom fields', () => {
  it('saves an added custom field on a player whose surname is empty', async () => {
    const { update, save } = openEdit()
    fireEvent.click(screen.getByRole('button', { name: 'Add field' }))
    fireEvent.change(screen.getAllByLabelText('Value')[1], { target: { value: 'Kyiv' } })
    fireEvent.change(screen.getAllByLabelText('Name').at(-1)!, { target: { value: 'Hometown' } })
    save()
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 5000 })
    const { data } = update.mock.calls[0][0]
    expect(data.customFields).toEqual([{ name: 'Rank', value: '1' }, { name: 'Hometown', value: 'Kyiv' }])
    expect(data.lastName).toBeUndefined()
  })

  it('blocks Save on a repeated custom field name and says why', async () => {
    const { update, save } = openEdit()
    fireEvent.click(screen.getByRole('button', { name: 'Add field' }))
    fireEvent.change(screen.getAllByLabelText('Name').at(-1)!, { target: { value: 'rank' } })
    save()
    expect(await screen.findByText('Custom field "rank" is used twice', {}, { timeout: 5000 })).toBeInTheDocument()
    expect(update).not.toHaveBeenCalled()
  })

  it('emptying a text field saves null, so the old value is really cleared', async () => {
    const { update, save } = openEdit()
    fireEvent.change(screen.getByLabelText('Game'), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText(/birth date/i), { target: { value: '' } })
    save()
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 5000 })
    expect(update.mock.calls[0][0].data).toMatchObject({ game: null, birthDate: null, country: 'UA' })
  })

  it('opens a record at its own address in place of the table, and Cancel goes back', () => {
    openEdit()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('grid')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Edit Player "Sunny"' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(nav.push).toHaveBeenLastCalledWith('/projects/1/data/players')
  })

  it('without an id shows the table; Add goes to /new', () => {
    nav.params = {}
    render(<CrudPage projectId="1"
      entityDef={playersEntityDef}
      api={{
        useListPlayersQuery: () => ({ data: [PLAYER] }),
        useCreatePlayerMutation: () => [vi.fn()],
        useUpdatePlayerMutation: () => [vi.fn()],
        useDeletePlayerMutation: () => [vi.fn()],
      }} />)
    expect(screen.getByRole('grid')).toBeInTheDocument()
    expect(screen.getAllByRole('columnheader').slice(0, 3).map((h) => h.textContent)).toEqual(['ID', 'Avatar', 'Nickname'])
    expect(screen.getByRole('columnheader', { name: 'ID' })).toHaveAttribute('aria-sort', 'ascending')
    fireEvent.click(screen.getByRole('button', { name: 'Add Player' }))
    expect(nav.push).toHaveBeenLastCalledWith('/projects/1/data/players/new')
  })

  it('/new creates a record and returns to the table', async () => {
    const { create, save } = openEdit('new')
    fireEvent.change(screen.getByLabelText(/^Nickname/), { target: { value: 'Neo' } })
    nav.push.mockClear()
    save()
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/projects/1/data/players'), { timeout: 5000 })
    expect(create.mock.calls[0][0].data).toMatchObject({ nickname: 'Neo' })
  })

  it('waits for the list when opened directly, and says so when the id does not exist', () => {
    openEdit('1', { isFetching: true })
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    openEdit('99')
    expect(screen.getByText('There is no player "99" in this tournament.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Players' })).toHaveAttribute('href', '/projects/1/data/players')
  })

  it('Delete on the record page asks first, then deletes and returns to the table', async () => {
    const { remove } = openEdit()
    nav.push.mockClear()
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(remove).not.toHaveBeenCalled()
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/projects/1/data/players'), { timeout: 5000 })
    expect(remove).toHaveBeenCalledWith({ projectId: '1', id: 1 })
    expect(screen.getByText('Player "Sunny" has been deleted')).toBeInTheDocument()
  })

  it('a new record has no Delete', () => {
    openEdit('new')
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
  })

  it('birth date is a date picker that saves YYYY-MM-DD', async () => {
    const { update, save } = openEdit()
    const input = screen.getByLabelText('Birth date')
    expect(input).toHaveAttribute('type', 'date')
    expect(input).toHaveValue('2000-01-02')
    fireEvent.change(input, { target: { value: '1999-12-31' } })
    save()
    await waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 5000 })
    expect(update.mock.calls[0][0].data.birthDate).toBe('1999-12-31')
  })

  it('every person/brand entity ends with custom fields', () => {
    for (const def of [playersEntityDef, teamsEntityDef, talentsEntityDef, sponsorsEntityDef]) {
      expect(def.fields.at(-1)).toMatchObject({ name: 'customFields', widget: 'custom-fields' })
    }
  })
})
