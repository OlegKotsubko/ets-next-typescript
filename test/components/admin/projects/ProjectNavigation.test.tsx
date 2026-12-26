import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { ProjectCard } from '@/components/admin/projects/ProjectCard'
import { ProjectNavigation } from '@/components/admin/projects/ProjectNavigation'
import type { Project } from '@/store/apis/projectsApi'

const project = {
  id: 7, title: 'Adrenaline Tricking League', status: 'ongoing', overlayPacks: [], logoUrl: null,
} as unknown as Project

describe('ProjectCard', () => {
  it('links into the project landing page and shows id, status and title', () => {
    render(<ProjectCard project={project} />)
    expect(screen.getByRole('link', { name: 'Adrenaline Tricking League' })).toHaveAttribute('href', '/projects/7')
    expect(screen.getByText('7')).toBeInTheDocument()
    expect(screen.getByText('ongoing')).toBeInTheDocument()
  })

  describe('pack badges', () => {
    const withLogo = { ...project, logoUrl: 'https://cdn.example/l.png', overlayPacks: ['general', 'mystery'] } as Project

    it('shows the pack image when the pack has a config, and a text chip when it has none', () => {
      render(<ProjectCard project={withLogo} />)
      expect(screen.getByRole('img', { name: 'General' })).toHaveAttribute('src', expect.stringMatching(/brand\/general\.svg$/))
      expect(screen.getByText('mystery')).toBeInTheDocument()
    })

    it('falls back to a text chip when the pack image fails to load', () => {
      render(<ProjectCard project={withLogo} />)
      fireEvent.error(screen.getByRole('img', { name: 'General' }))
      expect(screen.queryByRole('img', { name: 'General' })).toBeNull()
      expect(screen.getByText('General')).toBeInTheDocument()
    })
  })
})

describe('project landing page', () => {
  it('links Data to the data page and Overlays to the rundowns; MIDI is inert; no Bluetooth tile', () => {
    render(<ProjectNavigation projectId="7" />)
    expect(screen.getByRole('link', { name: 'Data' })).toHaveAttribute('href', '/projects/7/data')
    expect(screen.getByRole('link', { name: 'Overlays' })).toHaveAttribute('href', '/projects/7/rundowns')
    expect(screen.queryByRole('link', { name: /midi/i })).toBeNull()
    expect(screen.queryByText(/bluetooth/i)).toBeNull()
  })
})
