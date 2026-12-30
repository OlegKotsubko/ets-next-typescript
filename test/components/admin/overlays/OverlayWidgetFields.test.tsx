import { describe, it, expect, vi } from 'vitest'
import {
  render, screen, waitFor, within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { OpeningTimerSponsors } from '@/models/OpeningTimerSponsors'
import { OverlayWidgetFields } from '@/components/admin/overlays/OverlayWidgetFields'
import type { FieldDescriptor } from '@/lib/overlays/widget-schema'

const f = (name: string, extra: Partial<FieldDescriptor> = {}): FieldDescriptor => ({
  name, input_type: 'text', label: name, required: false, can_live_update: false, row: 1, column: 1, span: 6, ...extra,
})

const listTeams = vi.fn((_projectId: string) => ({ data: [
  { id: 1, name: 'Alpha' },
  { id: 2, name: 'Bravo', logos: [{ photoType: 'logo', url: '/plain.png' }, { photoType: 'ets_logo', url: '/ets.png' }] },
],
}))
vi.mock('@/store/apis/teamsApi', () => ({ useListTeamsQuery: (p: string) => listTeams(p) }))

const listSponsors = vi.fn((_projectId: string): { data?: unknown[] } => ({ data: [
  { id: 1, name: 'Acme', logoUrl: '/acme.png' },
  { id: 2, name: 'Globex', logoUrl: null },
],
}))
vi.mock('@/store/apis/sponsorsApi', () => ({ useListSponsorsQuery: (p: string) => listSponsors(p) }))

const MODELS: Record<string, FieldDescriptor[]> = {
  board: [f('left_team', { input_type: 'team', label: 'Left team', required: true })],
  timer: [f('sponsors', { input_type: 'sponsors', label: 'Sponsors' })],
  x: [
    f('label', { can_live_update: true, span: 3 }),
    f('seconds', { input_type: 'number', column: 4, span: 3 }),
    f('players', {
      input_type: 'selectmulti', label: 'Players', choices: [['1', 'Kaash Paige'], ['2', 'Sunny']], row: 2,
    }),
  ],
}
vi.mock('@/lib/overlays/catalog', () => ({ describeModel: (model: string) => MODELS[model] }))

function Harness({ locked = false }: { locked?: boolean }) {
  const { control } = useForm<Record<string, unknown>>({ defaultValues: { label: 'GO', seconds: 5, players: ['1'] } })
  return <OverlayWidgetFields model="x"
    projectId="3"
    control={control as never}
    locked={locked} />
}

describe('OverlayWidgetFields', () => {
  it('renders a multi-select as chips with the choice labels', () => {
    render(<Harness />)
    expect(screen.getByText('Kaash Paige')).toBeInTheDocument()
    expect(screen.queryByText('Sunny')).toBeNull()
  })

  it('while live, only live-updatable fields stay editable', () => {
    render(<Harness locked />)
    expect(screen.getByLabelText('label')).toBeEnabled()
    expect(screen.getByLabelText('seconds')).toBeDisabled()
  })

  it('places each field where its model puts it on the grid', () => {
    render(<Harness />)
    const cell = (label: string) => getComputedStyle(screen.getByLabelText(label).closest('[data-field]')!)
    expect([cell('seconds').gridRow, cell('seconds').gridColumn]).toEqual(['1', '4/span 3'])
    expect([cell('Players').gridRow, cell('Players').gridColumn]).toEqual(['2', '1/span 6'])
  })

  it('everything is editable when not live', () => {
    render(<Harness />)
    expect(screen.getByLabelText('seconds')).toBeEnabled()
  })
})

describe('OverlayWidgetFields — team picker', () => {
  function TeamHarness({ onValues }: { onValues: (v: Record<string, unknown>) => void }) {
    const { control, watch } = useForm<Record<string, unknown>>({ defaultValues: {} })
    onValues(watch())
    return <OverlayWidgetFields model="board"
      projectId="3"
      control={control as never} />
  }

  it('lists the tournament teams by name and stores the picked team id', async () => {
    const user = userEvent.setup()
    let values: Record<string, unknown> = {}
    render(<TeamHarness onValues={(v) => { values = v }} />)
    expect(listTeams).toHaveBeenCalledWith('3')
    await user.click(screen.getByRole('combobox', { name: 'Left team' }))
    const options = within(screen.getByRole('listbox')).getAllByRole('option').map((o) => o.textContent)
    expect(options).toEqual(['Alpha', 'Bravo'])
    await user.click(screen.getByRole('option', { name: 'Bravo' }))
    expect(values.left_team).toBe(2)
  })

  it('shows the on-air logo beside each team, in the list and once picked', async () => {
    const user = userEvent.setup()
    render(<TeamHarness onValues={() => {}} />)
    const combobox = screen.getByRole('combobox', { name: 'Left team' })
    await user.click(combobox)
    expect(screen.getByRole('option', { name: 'Alpha' }).querySelector('img')).toHaveAttribute('src', '/placeholders/image-square.png')
    expect(screen.getByRole('option', { name: 'Bravo' }).querySelector('img')).toHaveAttribute('src', '/ets.png')
    await user.click(screen.getByRole('option', { name: 'Bravo' }))
    expect(combobox).toHaveTextContent('Bravo')
    expect(combobox.querySelector('img')).toHaveAttribute('src', '/ets.png')
  })
})

describe('OverlayWidgetFields — sponsors picker', () => {
  let values: Record<string, unknown> = {}
  function SponsorsHarness({ picked = [], locked = false }: { picked?: number[]; locked?: boolean }) {
    const { control, watch } = useForm<Record<string, unknown>>({ defaultValues: { sponsors: picked } })
    values = watch()
    return <OverlayWidgetFields model="timer"
      projectId="3"
      control={control as never}
      locked={locked} />
  }
  const openList = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('combobox', { name: 'Sponsors' }))

  it('lists the tournament sponsors and stores their ids in the picked order', async () => {
    const user = userEvent.setup()
    render(<SponsorsHarness />)
    expect(listSponsors).toHaveBeenCalledWith('3')
    await openList(user)
    await user.click(screen.getByRole('option', { name: 'Globex' }))
    await user.click(screen.getByRole('option', { name: 'Acme' }))
    expect(values.sponsors).toEqual([2, 1])
  })
  it('shows the logo on the picked chip', () => {
    render(<SponsorsHarness picked={[1]} />)
    expect(screen.getByText('Acme').parentElement!.querySelector('img')).toHaveAttribute('src', '/acme.png')
  })
  it('names a deleted sponsor and lets the operator remove it', async () => {
    const user = userEvent.setup()
    render(<SponsorsHarness picked={[1, 9]} />)
    expect(screen.getByText('Deleted sponsor')).toBeInTheDocument()
    await user.click(screen.getByLabelText('Remove Deleted sponsor'))
    expect(values.sponsors).toEqual([1])
  })
  it('calls nothing deleted while the list is still loading', () => {
    listSponsors.mockReturnValueOnce({})
    render(<SponsorsHarness picked={[1]} />)
    expect(screen.queryByText('Deleted sponsor')).toBeNull()
  })
  it('is locked while the title is live', () => {
    render(<SponsorsHarness locked />)
    expect(screen.getByRole('combobox', { name: 'Sponsors' })).toBeDisabled()
  })
})

describe('OverlayWidgetFields — a rule across two fields', () => {
  it('the error on one field goes away once the other is corrected', async () => {
    MODELS.real = OpeningTimerSponsors.fields
    function Form() {
      const { control, handleSubmit } = useForm<Record<string, unknown>>({
        resolver: zodResolver(OpeningTimerSponsors.model as never),
        defaultValues: { sponsors: [1], sponsors_per_slide: 2 },
      })
      return (
        <form onSubmit={handleSubmit(() => {})}>
          <OverlayWidgetFields model="real"
            projectId="3"
            control={control as never} />
          <button type="submit">
            Stage
          </button>
        </form>
      )
    }
    const user = userEvent.setup()
    render(<Form />)
    await user.click(screen.getByRole('button', { name: 'Stage' }))
    expect(await screen.findByText('Only 1 sponsor is picked — use 1')).toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: 'Sponsors' }))
    await user.click(screen.getByRole('option', { name: 'Globex' }))
    await waitFor(() => expect(screen.queryByText(/Only 1 sponsor/)).toBeNull())
  })
})
