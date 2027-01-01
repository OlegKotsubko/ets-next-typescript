import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { RolesProvider } from '@/components/admin/access/RolesContext'
import { ProjectCard } from '@/components/admin/projects/ProjectCard'
import { ProjectNavigation } from '@/components/admin/projects/ProjectNavigation'
import type { Project } from '@/store/apis/projectsApi'

vi.mock('@/lib/overlays/packs.generated', () => ({
  packs: [
    { name: 'general', title: 'General', logoUrl: '/overlays/general/logo.png', logoKind: 'image' },
    { name: 'clip', title: 'Clip', logoUrl: '/overlays/clip/logo.webm', logoKind: 'video' },
    { name: 'bare', title: 'Bare', logoUrl: null, logoKind: 'image' },
  ],
}))

const project = {
  id: 7, title: 'Adrenaline Tricking League', status: 'ongoing', overlayPacks: [],
} as unknown as Project

describe('ProjectCard', () => {
  it('links into the project landing page and shows id, status and title', () => {
    render(<ProjectCard project={project} />)
    expect(screen.getByRole('link', { name: 'Adrenaline Tricking League' })).toHaveAttribute('href', '/projects/7')
    expect(screen.getByText('7')).toBeInTheDocument()
    expect(screen.getByText('ongoing')).toBeInTheDocument()
  })

  describe('logo', () => {
    const packed = (over: Partial<Project>) => ({ ...project, overlayPacks: ['general'], ...over }) as Project

    it("shows the first selected pack's logo image", () => {
      render(<ProjectCard project={packed({})} />)
      expect(screen.getByRole('img', { name: project.title })).toHaveAttribute('src', '/overlays/general/logo.png')
    })

    it('plays a webm pack logo as a muted looping video', () => {
      const { container } = render(<ProjectCard project={packed({ overlayPacks: ['clip'] })} />)
      const video = container.querySelector('video')!
      expect(video).toHaveAttribute('src', '/overlays/clip/logo.webm')
      expect(video.muted).toBe(true)
      expect(video.loop).toBe(true)
    })

    it('shows initials when no selected pack has a logo', () => {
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
  it('links Data to the data page and Overlays to the rundowns; MIDI to its page; no Bluetooth tile', () => {
    render(
      <RolesProvider roles={['superadmin']}>
        <ProjectNavigation projectId="7" />
      </RolesProvider>,
    )
    expect(screen.getByRole('link', { name: 'Data' })).toHaveAttribute('href', '/projects/7/data')
    expect(screen.getByRole('link', { name: 'Overlays' })).toHaveAttribute('href', '/projects/7/rundowns')
    expect(screen.getByRole('link', { name: 'MIDI' })).toHaveAttribute('href', '/projects/7/midi')
    expect(screen.queryByText(/bluetooth/i)).toBeNull()
  })

  it('keeps a tile outside the user\'s roles in view, but not as a link', () => {
    render(
      <RolesProvider roles={['title', 'midi']}>
        <ProjectNavigation projectId="7" />
      </RolesProvider>,
    )
    expect(screen.getAllByRole('link').map((l) => l.textContent)).toEqual(['Overlays', 'MIDI'])
    expect(screen.getByLabelText('Data (no access)')).toHaveAttribute('aria-disabled', 'true')
  })
})
