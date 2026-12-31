import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { getOverlayRender } from '@/lib/overlays/render'
import { defaultWidget } from '@/lib/overlays/catalog'

const MODELS = ['general-text', 'general-hud', 'general-opening-timer', 'general-opening-timer-sponsors', 'general-intro',
  'general-roster']
const sampleTeams = {
  left_team: { id: 1, name: 'Team A', logo: '/a.png' },
  right_team: { id: 2, name: 'Team B', logo: null },
}

describe('overlay render', () => {
  for (const model of MODELS) {
    it(`${model} mounts with default widget + sample data`, () => {
      const r = getOverlayRender(model)!
      const widget = defaultWidget(model)
      const { container } = render(<r.Component data={{ widget, teams: sampleTeams }} />)
      expect(container.firstChild).toBeTruthy()
    })
  }

  it('text overlay renders its widget text', () => {
    const r = getOverlayRender('general-text')!
    render(<r.Component data={{ widget: { text: 'Hello world' } }} />)
    expect(screen.getByText('Hello world')).toBeInTheDocument()
  })

  it('HUD renders the resolved team names and the widget scores', () => {
    const r = getOverlayRender('general-hud')!
    const widget = { left_team: 1, right_team: 2, left_score: 1, right_score: 2 }
    render(<r.Component data={{ widget, teams: sampleTeams }} />)
    expect(screen.getByText('Team A')).toBeInTheDocument()
    expect(screen.getByText('Team B')).toBeInTheDocument()
    expect(screen.getByText('1 : 2')).toBeInTheDocument()
  })

  it('HUD shows a team logo only when the team has one', () => {
    const r = getOverlayRender('general-hud')!
    render(<r.Component data={{ widget: { left_score: 0, right_score: 0 }, teams: sampleTeams }} />)
    expect(screen.getAllByRole('img').map((i) => i.getAttribute('src'))).toEqual(['/a.png'])
  })

  it('opening timer renders the authored hours/minutes/seconds', () => {
    const r = getOverlayRender('general-opening-timer')!
    render(<r.Component data={{ widget: { hours: 0, minutes: 5, seconds: 5, text: 'STARTS IN' } }} />)
    expect(screen.getByText('05:05')).toBeInTheDocument()
    expect(screen.getByText('STARTS IN')).toBeInTheDocument()
  })

  it('opening timer shows the hours group only when the countdown needs it', () => {
    const r = getOverlayRender('general-opening-timer')!
    render(<r.Component data={{ widget: { hours: 1, minutes: 2, seconds: 3, text: 'X' } }} />)
    expect(screen.getByText('01:02:03')).toBeInTheDocument()
  })

  it('opening timer draws the sub text only when there is one', () => {
    const r = getOverlayRender('general-opening-timer')!
    const { container, rerender } = render(<r.Component data={{ widget: { text: 'X', sub_text: 'Grand final' } }} />)
    expect(screen.getByText('Grand final')).toBeInTheDocument()
    rerender(<r.Component data={{ widget: { text: 'X', sub_text: '' } }} />)
    expect(container.querySelector('[data-anim="label"]')!.children).toHaveLength(1)
  })

  // The renderer drives exits through these; a gsap Timeline must really expose
  // them or a departing overlay would hang until the safety timeout.
  it('every overlay animation returns a timeline the renderer can drive', () => {
    for (const model of MODELS) {
      const r = getOverlayRender(model)!
      const el = document.createElement('div')
      document.body.appendChild(el)
      for (const timeline of [r.animationIn(el), r.animationOut(el)]) {
        expect(typeof timeline.eventCallback).toBe('function')
        expect(typeof timeline.revert).toBe('function')
      }
    }
  })
})
