import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { defaultWidget, getOverlayModel } from '@/lib/overlays/catalog'
import { getOverlayRender } from '@/lib/overlays/render'

const KEY = 'general-roster'
const Title = getOverlayRender(KEY)!
const player = (seat: number, over = {}) => ({
  id: 100 - seat, seat, nickname: `P${seat}`, firstName: null, lastName: null, country: null,
  isCaptain: false, isStandIn: false, photos: {}, ...over,
})
function mount(players: unknown[], widget: Record<string, unknown> = {}, logo: string | null = null) {
  const team = { id: 1, name: 'Alpha', logo, players }
  return render(<Title.Component data={{ widget: { ...defaultWidget(KEY), ...widget }, teams: { team } }} />)
}
const names = () => screen.getAllByTestId('nickname').map((n) => n.textContent)

describe('Roster', () => {
  it('shows the team and its players in seat order', () => {
    mount([player(1), player(2), player(3)], {}, '/a.png')
    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.getByAltText('Alpha')).toHaveAttribute('src', '/a.png')
    expect(names()).toEqual(['P1', 'P2', 'P3'])
  })
  it('stops at "players on screen", so the substitutes at the end stay hidden', () => {
    mount([1, 2, 3, 4, 5, 6, 7].map((s) => player(s)))
    expect(names()).toEqual(['P1', 'P2', 'P3', 'P4', 'P5'])
  })
  it('draws the roster photo, else the avatar, else a placeholder', () => {
    mount([
      player(1, { photos: { avatar: '/1a.png', roster: '/1r.png' } }),
      player(2, { photos: { avatar: '/2a.png' } }),
      player(3, { photos: { left: '/3l.png' } }),
    ])
    expect(screen.getAllByRole('img').map((i) => i.getAttribute('src'))).toEqual(['/1r.png', '/2a.png'])
    expect(screen.getAllByTestId('no-photo')).toHaveLength(1)
  })
  it('marks only the captain', () => {
    mount([player(1), player(2, { isCaptain: true })])
    expect(screen.getAllByLabelText('Captain')).toHaveLength(1)
    expect(screen.getByLabelText('Captain').parentElement).toHaveTextContent('P2')
  })
  it('needs a team, and 1 to 10 players on screen', () => {
    const model = getOverlayModel(KEY)!
    expect(model.parse({ team: 1 })).toEqual({ team: 1, players_on_screen: 5 })
    expect(model.safeParse({}).success).toBe(false)
    expect(model.safeParse({ team: 1, players_on_screen: 0 }).success).toBe(false)
    expect(model.safeParse({ team: 1, players_on_screen: 11 }).success).toBe(false)
  })
})
