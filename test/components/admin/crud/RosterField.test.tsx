import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'

vi.mock('@/store/apis/playersApi', () => ({
  useListPlayersQuery: () => ({ data: ['Ann', 'Bob', 'Cat', 'Dan'].map((nickname, i) => ({ id: i + 1, nickname })) }),
}))
const { RosterField } = await import('@/components/admin/crud/RosterField')

const m = (playerId: number, isCaptain = false) => ({ playerId, isCaptain, isStandIn: false })
function setup(value = [m(1, true), m(2), m(3)]) {
  const onChange = vi.fn()
  render(<RosterField projectId="3"
    value={value}
    onChange={onChange} />)
  return onChange
}
const seats = () => screen.queryAllByTestId('roster-row').map((r) => (
  `${within(r).getByTestId('seat').textContent} ${within(r).getByRole('combobox').textContent}`
))
function drag(from: string, toRow: number) {
  const dataTransfer = { effectAllowed: '', setDragImage: vi.fn() }
  const row = screen.getAllByTestId('roster-row')[toRow]
  fireEvent.dragStart(screen.getByRole('button', { name: from }), { dataTransfer })
  fireEvent.dragOver(row, { dataTransfer })
  fireEvent.drop(row, { dataTransfer })
}

describe('RosterField seating', () => {
  it('numbers the players by seat', () => {
    setup()
    expect(seats()).toEqual(['1 Ann', '2 Bob', '3 Cat'])
  })
  it('dragging a player to another seat reorders the roster and keeps their flags', () => {
    const onChange = setup()
    drag('Move Ann', 2)
    expect(seats()).toEqual(['1 Bob', '2 Cat', '3 Ann'])
    expect(onChange).toHaveBeenLastCalledWith([m(2), m(3), m(1, true)])
  })
  it('dropping a player on their own seat changes nothing', () => {
    const onChange = setup()
    drag('Move Bob', 1)
    expect(onChange).not.toHaveBeenCalled()
  })
  it('something else dragged over the roster is ignored', () => {
    const onChange = setup()
    const row = screen.getAllByTestId('roster-row')[0]
    expect(fireEvent.dragOver(row)).toBe(true) // not cancelled, so not a drop target
    fireEvent.drop(row)
    expect(onChange).not.toHaveBeenCalled()
  })
  it('arrow keys on the handle move a player one seat, stopping at the ends', () => {
    const onChange = setup()
    const cat = screen.getByRole('button', { name: 'Move Cat' })
    fireEvent.keyDown(cat, { key: 'ArrowDown' })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.keyDown(cat, { key: 'ArrowUp' })
    expect(seats()).toEqual(['1 Ann', '2 Cat', '3 Bob'])
  })
  it('a row without a player takes no seat, as it is not saved', () => {
    const onChange = setup([m(1), m(2)])
    fireEvent.click(screen.getByRole('button', { name: 'Add member' }))
    fireEvent.keyDown(screen.getByRole('button', { name: 'Move empty row' }), { key: 'ArrowUp' })
    expect(screen.getAllByTestId('seat').map((s) => s.textContent)).toEqual(['1', '–', '2'])
    expect(onChange).toHaveBeenLastCalledWith([m(1), m(2)])
  })
  it('a player already on the roster cannot be picked for a second seat', () => {
    setup()
    fireEvent.mouseDown(screen.getAllByRole('combobox')[0])
    expect(screen.getByRole('option', { name: 'Bob' })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('option', { name: 'Ann' })).not.toHaveAttribute('aria-disabled')
    expect(screen.getByRole('option', { name: 'Dan' })).not.toHaveAttribute('aria-disabled')
  })
})
