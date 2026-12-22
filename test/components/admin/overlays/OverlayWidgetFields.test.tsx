import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { orderFields, OverlayWidgetFields } from '@/components/admin/overlays/OverlayWidgetFields'
import type { FieldDescriptor } from '@/lib/overlays/widget-schema'

const f = (name: string, extra: Partial<FieldDescriptor> = {}): FieldDescriptor => ({
  name, input_type: 'text', label: name, required: false, can_live_update: false, ...extra,
})

vi.mock('@/lib/overlays/catalog', () => ({
  describeModel: () => [
    f('label', { can_live_update: true }),
    f('seconds', { input_type: 'number' }),
    f('players', { input_type: 'selectmulti', label: 'Players', choices: [['1', 'Kaash Paige'], ['2', 'Sunny']] }),
  ],
}))

function Harness({ locked = false }: { locked?: boolean }) {
  const { control } = useForm<Record<string, unknown>>({ defaultValues: { label: 'GO', seconds: 5, players: ['1'] } })
  return <OverlayWidgetFields model="x"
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
