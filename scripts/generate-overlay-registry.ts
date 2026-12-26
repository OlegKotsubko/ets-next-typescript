import { writeFileSync } from 'node:fs'
import { scanOverlayDirs, scanPackDirs, buildSources } from '../lib/overlays/codegen'

const dirs = scanOverlayDirs()
const { catalog, components, packs } = buildSources(dirs, scanPackDirs())
writeFileSync('lib/overlays/catalog.generated.ts', catalog)
writeFileSync('lib/overlays/components.generated.ts', components)
writeFileSync('lib/overlays/packs.generated.ts', packs)
console.log(`Generated overlay registry for ${dirs.length} overlays: ${dirs.map((d) => `${d.category}/${d.template}`).join(', ')}`)
