import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { CustomFieldsField } from '@/components/admin/crud/CustomFieldsField'

const RANK = { name: 'Rank', value: '1' }

describe('CustomFieldsField', () => {
  it('adds a row, and leaves it out until something is typed', () => {
    const onChange = vi.fn()
    render(<CustomFieldsField value={[RANK]}
      onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add field' }))
    expect(onChange).toHaveBeenLastCalledWith([RANK])
    fireEvent.change(screen.getAllByLabelText('Name')[1], { target: { value: 'Hometown' } })
    fireEvent.change(screen.getAllByLabelText('Value')[1], { target: { value: 'Kyiv' } })
    expect(onChange).toHaveBeenLastCalledWith([RANK, { name: 'Hometown', value: 'Kyiv' }])
  })
  it('keeps a value typed without a name, so validation can report it', () => {
    const onChange = vi.fn()
    render(<CustomFieldsField value={[]}
      onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add field' }))
    fireEvent.change(screen.getByLabelText('Value'), { target: { value: 'Kyiv' } })
    expect(onChange).toHaveBeenLastCalledWith([{ name: '', value: 'Kyiv' }])
  })
  it('removes a row and shows an error', () => {
    const onChange = vi.fn()
    render(<CustomFieldsField value={[RANK]}
      onChange={onChange}
      error="Bad name" />)
    expect(screen.getByText('Bad name')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Remove field' }))
    expect(onChange).toHaveBeenLastCalledWith([])
  })
})
