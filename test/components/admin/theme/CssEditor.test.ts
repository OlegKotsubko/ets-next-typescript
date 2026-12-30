import { describe, it, expect } from 'vitest'
import { css } from '@codemirror/lang-css'
import { EditorState } from '@codemirror/state'
import { cssProblems } from '@/components/admin/theme/CssEditor'
import { EXAMPLE_CSS } from '@/lib/tournamentTheme/css'

const problems = (doc: string) => cssProblems(EditorState.create({ doc, extensions: [css()] }), 10_000)

describe('cssProblems', () => {
  it('finds none in valid CSS, the example included', () => {
    expect(problems('')).toEqual([])
    expect(problems(EXAMPLE_CSS)).toEqual([])
  })
  it('reads a long stylesheet to the end before judging it', () => {
    const long = '.a { color: red; }\n'.repeat(8000)
    expect(problems(long)).toEqual([])
    expect(problems(`${long}.b { color: red`).length).toBeGreaterThan(0)
  })
  it('marks an unclosed block', () => {
    expect(problems(':root { --color-primary: #fff;').length).toBeGreaterThan(0)
  })
})
