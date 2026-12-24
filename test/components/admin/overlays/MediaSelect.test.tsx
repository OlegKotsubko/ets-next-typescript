import { describe, it, expect, vi } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MediaSelect, type MediaOption } from '@/components/admin/overlays/MediaSelect'

const options: MediaOption[] = [
  { name: 'Whoosh', url: '/media/whoosh.webm' },
  { name: 'Flash', url: '/media/flash.webm' },
]

function renderSelect(over: Partial<Parameters<typeof MediaSelect>[0]> = {}) {
  const p = {
    label: 'Mixer In', value: null, options, kind: 'video' as const, onChange: vi.fn(), ...over,
  }
  render(<MediaSelect {...p} />)
  return p
}

async function openList(label: string) {
  await userEvent.setup().click(screen.getByRole('combobox', { name: label }))
  return within(screen.getByRole('listbox'))
}

describe('MediaSelect', () => {
  it('lists a None entry plus each option by name', async () => {
    renderSelect()
    const list = await openList('Mixer In')
    expect(list.getAllByRole('option').map((o) => o.textContent)).toEqual(['None', 'Whoosh', 'Flash'])
  })

  it('choosing None calls onChange(null)', async () => {
    const p = renderSelect({ value: '/media/whoosh.webm' })
    const list = await openList('Mixer In')
    await userEvent.setup().click(list.getByRole('option', { name: 'None' }))
    expect(p.onChange).toHaveBeenCalledWith(null)
  })

  it('choosing an option calls onChange with its url', async () => {
    const p = renderSelect()
    const list = await openList('Mixer In')
    await userEvent.setup().click(list.getByRole('option', { name: 'Flash' }))
    expect(p.onChange).toHaveBeenCalledWith('/media/flash.webm')
  })

  it('a value missing from options is still shown, labelled by its file name', () => {
    renderSelect({ value: '/media/old-stinger.webm', options: [] })
    expect(screen.getByRole('combobox', { name: 'Mixer In' })).toHaveTextContent('old-stinger.webm')
  })

  it('▶ opens a <video> preview for kind video', async () => {
    renderSelect({ value: '/media/whoosh.webm' })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Preview Mixer In' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog.querySelector('video')?.getAttribute('src')).toBe('/media/whoosh.webm')
  })

  it('▶ opens an <img> preview for kind image', async () => {
    renderSelect({ label: 'Background Image', kind: 'image', value: '/media/bg.png' })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Preview Background Image' }))
    expect(screen.getByRole('dialog').querySelector('img')?.getAttribute('src')).toBe('/media/bg.png')
  })

  it('the preview dialog has a close button that closes it', async () => {
    const user = userEvent.setup()
    renderSelect({ value: '/media/whoosh.webm' })
    await user.click(screen.getByRole('button', { name: 'Preview Mixer In' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close preview' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('▶ is disabled when the value is null', () => {
    renderSelect()
    expect(screen.getByRole('button', { name: 'Preview Mixer In' })).toBeDisabled()
  })
})
