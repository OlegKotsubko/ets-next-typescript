import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm } from 'react-hook-form'
import { orderFields, OverlayWidgetFields } from '@/components/admin/overlays/OverlayWidgetFields'
import type { FieldDescriptor } from '@/lib/overlays/widget-schema'

const f = (name: string, extra: Partial<FieldDescriptor> = {}): FieldDescriptor => ({
  name, input_type: 'text', label: name, required: false, can_live_update: false, ...extra,
})

const listTeams = vi.fn((_projectId: string) => ({ data: [
  { id: 1, name: 'Alpha' },
  { id: 2, name: 'Bravo', logos: [{ photoType: 'logo', url: '/plain.png' }, { photoType: 'ets_logo', url: '/ets.png' }] },
],
}))
vi.mock('@/store/apis/teamsApi', () => ({ useListTeamsQuery: (p: string) => listTeams(p) }))

vi.mock('@/lib/overlays/catalog', () => ({
  describeModel: (model: string) => (model === 'board' ? [
    f('left_team', { input_type: 'team', label: 'Left team', required: true }),
  ] : [
    f('label', { can_live_update: true }),
    f('seconds', { input_type: 'number' }),
    f('players', { input_type: 'selectmulti', label: 'Players', choices: [['1', 'Kaash Paige'], ['2', 'Sunny']] }),
  ]),
}))

function Harness({ locked = false }: { locked?: boolean }) {
  const { control } = useForm<Record<string, unknown>>({ defaultValues: { label: 'GO', seconds: 5, players: ['1'] } })
  return <OverlayWidgetFields model="x"
    projectId="3"
    control={control as never}
    locked={locked} />
}

describe('orderFields', () => {
  it('pulls hours / minutes / seconds to the front, in that order', () => {
    const out = orderFields([f('label'), f('seconds'), f('hours'), f('minutes')])
    expect(out.map((x) => x.name)).toEqual(['hours', 'minutes', 'seconds', 'label'])
  })
  it('leaves the order alone unless all three timer fields exist', () => {
    const fields = [f('label'), f('seconds')]
    expect(orderFields(fields)).toBe(fields)
  })
})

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
