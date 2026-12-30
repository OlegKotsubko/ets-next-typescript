import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { ConfirmDeleteDialog } from '@/components/admin/crud/ConfirmDeleteDialog'

describe('ConfirmDeleteDialog', () => {
  it('the cross closes it without deleting', () => {
    const onClose = vi.fn()
    const onConfirm = vi.fn()
    render(<ConfirmDeleteDialog open
      title="Delete Player?"
      description=""
      onConfirm={onConfirm}
      onClose={onClose} />)
    expect(screen.getByRole('dialog', { name: 'Delete Player?' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledOnce()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('the cross is off while the delete is running', async () => {
    render(<ConfirmDeleteDialog open
      title="Delete Player?"
      description=""
      onConfirm={() => new Promise(() => {})}
      onClose={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled())
  })
})
