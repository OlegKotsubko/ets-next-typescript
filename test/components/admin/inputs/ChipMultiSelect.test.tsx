import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ChipMultiSelect } from '@/components/admin/inputs/ChipMultiSelect'

const options = [
  { value: '1', label: 'Jake', imageUrl: '/jake.png' },
  { value: '2', label: 'Kaash Paige', imageUrl: null },
  { value: '3', label: 'Sunny', imageUrl: null },
]

describe('ChipMultiSelect', () => {
  it('shows a chip per selected value, and a missing value by its raw text', () => {
    render(<ChipMultiSelect label="Players"
      options={options}
      value={['1', 'gone']}
      onChange={vi.fn()} />)
    expect(screen.getByText('Jake')).toBeInTheDocument()
    expect(screen.getByText('gone')).toBeInTheDocument()
    expect(screen.getByLabelText('Players')).toBeInTheDocument()
  })

  it('removes a value with the chip ✕', async () => {
    const onChange = vi.fn()
    render(<ChipMultiSelect label="Players"
      options={options}
      value={['1', '2']}
      onChange={onChange} />)
    await userEvent.click(screen.getByLabelText('Remove Jake'))
    expect(onChange).toHaveBeenCalledWith(['2'])
  })

  it('adds a value picked from the list', async () => {
    const onChange = vi.fn()
    render(<ChipMultiSelect label="Players"
      options={options}
      value={['1']}
      onChange={onChange} />)
    await userEvent.click(screen.getByLabelText('Players'))
    await userEvent.click(await screen.findByRole('option', { name: 'Sunny' }))
    expect(onChange).toHaveBeenCalledWith(['1', '3'])
  })
})
