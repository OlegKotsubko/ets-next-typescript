import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sources(path)
    return /\.tsx?$/.test(name) ? [path] : []
  })
}

// MediaField is the one way to set an image or video. The three components it
// replaced must not come back.
describe('old media widgets', () => {
  it('are gone', () => {
    for (const file of [
      'components/admin/crud/FileField.tsx',
      'components/admin/crud/AssetPickerField.tsx',
      'components/admin/overlays/MediaSelect.tsx',
    ]) expect(existsSync(file)).toBe(false)
  })
  it('are not referenced by the app', () => {
    const hits = [...sources('components'), ...sources('app'), ...sources('lib')]
      .filter((f) => /\b(FileField|AssetPickerField|MediaSelect)\b|widget: 'file'|'asset-picker'/.test(readFileSync(f, 'utf8')))
    expect(hits).toEqual([])
  })
})
