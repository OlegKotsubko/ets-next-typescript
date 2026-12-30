import { describe, it, expect } from 'vitest'
import { entityPlural } from '@/lib/entities/types'
import { DATA_SECTIONS } from '@/lib/dataSections'
import { playersEntityDef } from '@/lib/entities/players'
import { teamsEntityDef } from '@/lib/entities/teams'
import { talentsEntityDef } from '@/lib/entities/talents'
import { sponsorsEntityDef } from '@/lib/entities/sponsors'
import { assetsEntityDef } from '@/lib/entities/assets'
import { videosEntityDef } from '@/lib/entities/videos'
import { playersApi } from '@/store/apis/playersApi'
import { teamsApi } from '@/store/apis/teamsApi'
import { talentsApi } from '@/store/apis/talentsApi'
import { sponsorsApi } from '@/store/apis/sponsorsApi'
import { assetsApi } from '@/store/apis/assetsApi'
import { videosApi } from '@/store/apis/videosApi'

// CrudPage resolves its hooks by name from the entity def; a wrong plural
// (e.g. "Matchs" for an irregular plural) crashes the page with
// "useListQuery is not a function".
const PAIRS = [
  [playersEntityDef, playersApi],
  [teamsEntityDef, teamsApi],
  [talentsEntityDef, talentsApi],
  [sponsorsEntityDef, sponsorsApi],
  [assetsEntityDef, assetsApi],
  [videosEntityDef, videosApi],
] as const

describe('CrudPage hook names', () => {
  it('every plural is its section address (CrudPage links to /data/<plural>)', () => {
    const slugs = DATA_SECTIONS.map((s) => s.slug as string)
    for (const [def] of PAIRS) expect(slugs).toContain(entityPlural(def).toLowerCase())
  })
  it.each(PAIRS.map(([def, api]) => [def.entityName, def, api] as const))(
    '%s api exposes every hook CrudPage looks up',
    (_name, def, api) => {
      const hooks = api as unknown as Record<string, unknown>
      const plural = entityPlural(def)
      for (const name of [
        `useList${plural}Query`,
        `useCreate${def.entityName}Mutation`,
        `useUpdate${def.entityName}Mutation`,
        `useDelete${def.entityName}Mutation`,
      ]) {
        expect(typeof hooks[name], name).toBe('function')
      }
    },
  )
})
