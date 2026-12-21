import { describe, it, expect } from 'vitest'
import { projectsApi } from '@/store/apis/projectsApi'

describe('projectsApi', () => {
  it('exposes list + CRUD endpoints and no favourites', () => {
    const names = Object.keys(projectsApi.endpoints)
    expect(names).toContain('listProjects')
    expect(names).not.toContain('setFavourite')
    expect(names).not.toContain('unsetFavourite')
    expect(names).toEqual(expect.arrayContaining(['createProject', 'updateProject', 'deleteProject']))
  })
})
