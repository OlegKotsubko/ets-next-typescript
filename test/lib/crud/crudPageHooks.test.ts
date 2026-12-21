import { describe, it, expect } from 'vitest'
import { entityPlural } from '@/lib/entities/types'
import { playersEntityDef } from '@/lib/entities/players'
import { teamsEntityDef } from '@/lib/entities/teams'
import { talentsEntityDef } from '@/lib/entities/talents'
import { sponsorsEntityDef } from '@/lib/entities/sponsors'
import { matchesEntityDef } from '@/lib/entities/matches'
import { bracketsEntityDef } from '@/lib/entities/brackets'
import { assetsEntityDef } from '@/lib/entities/assets'
import { videosEntityDef } from '@/lib/entities/videos'
import { playersApi } from '@/store/apis/playersApi'
import { teamsApi } from '@/store/apis/teamsApi'
import { talentsApi } from '@/store/apis/talentsApi'
import { sponsorsApi } from '@/store/apis/sponsorsApi'
import { matchesApi } from '@/store/apis/matchesApi'
import { bracketsApi } from '@/store/apis/bracketsApi'
import { assetsApi } from '@/store/apis/assetsApi'
import { videosApi } from '@/store/apis/videosApi'

// CrudPage resolves its hooks by name from the entity def; a wrong plural
// ("Matchs") crashed the Matches page with "useListQuery is not a function".
const PAIRS = [
  [playersEntityDef, playersApi],
  [teamsEntityDef, teamsApi],
  [talentsEntityDef, talentsApi],
  [sponsorsEntityDef, sponsorsApi],
  [matchesEntityDef, matchesApi],
  [bracketsEntityDef, bracketsApi],
  [assetsEntityDef, assetsApi],
  [videosEntityDef, videosApi],
] as const

describe('CrudPage hook names', () => {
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
