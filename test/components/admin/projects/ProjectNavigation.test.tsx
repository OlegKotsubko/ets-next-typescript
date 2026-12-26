import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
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

  describe('logo', () => {
    const packed = (over: Partial<Project>) => ({ ...project, logoUrl: null, overlayPacks: ['general'], ...over }) as Project

    it("falls back to the first selected pack's image when the tournament has no logo", () => {
      render(<ProjectCard project={packed({})} />)
      expect(screen.getByRole('img', { name: project.title })).toHaveAttribute('src', expect.stringMatching(/brand\/general\.png$/))
    })

    it("prefers the tournament's own logo over the pack image", () => {
      render(<ProjectCard project={packed({ logoUrl: 'https://cdn.example/own.png' })} />)
      expect(screen.getByRole('img', { name: project.title })).toHaveAttribute('src', 'https://cdn.example/own.png')
    })

    it('shows initials when neither a logo nor a pack image exists', () => {
      render(<ProjectCard project={packed({ overlayPacks: ['mystery'] })} />)
      expect(screen.queryByRole('img')).toBeNull()
      expect(screen.getByText('AT')).toBeInTheDocument()
    })

    it('no longer draws pack badges', () => {
      render(<ProjectCard project={packed({ overlayPacks: ['general', 'mystery'] })} />)
      expect(screen.queryByText('mystery')).toBeNull()
      expect(screen.queryByTitle('General')).toBeNull()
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
