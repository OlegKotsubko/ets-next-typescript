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
})

describe('project landing page', () => {
  it('links Data to the data page and Overlays to the rundowns; MIDI / Bluetooth are inert', () => {
    render(<ProjectNavigation projectId="7" />)
    expect(screen.getByRole('link', { name: 'Data' })).toHaveAttribute('href', '/projects/7/data')
    expect(screen.getByRole('link', { name: 'Overlays' })).toHaveAttribute('href', '/projects/7/rundowns')
    expect(screen.queryByRole('link', { name: /midi/i })).toBeNull()
    expect(screen.queryByRole('link', { name: /bluetooth/i })).toBeNull()
  })
})
