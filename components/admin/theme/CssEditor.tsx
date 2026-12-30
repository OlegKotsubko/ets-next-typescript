'use client'
import { useCallback } from 'react'
import CodeMirror, { type ViewUpdate } from '@uiw/react-codemirror'
import { css } from '@codemirror/lang-css'
import { ensureSyntaxTree } from '@codemirror/language'
import { diagnosticCount, linter, lintGutter, type Diagnostic } from '@codemirror/lint'
import type { EditorState } from '@codemirror/state'
import { oneDark } from '@codemirror/theme-one-dark'
import { EditorView } from '@codemirror/view'

/**
 * Where the CSS parser could not follow the text (first 50). Only a finished
 * parse counts: a half-read stylesheet looks like one with a missing bracket.
 */
export function cssProblems(state: EditorState, timeoutMs = 500): Diagnostic[] {
  const found: Diagnostic[] = []
  ensureSyntaxTree(state, state.doc.length, timeoutMs)?.iterate({
    enter(node) {
      if (!node.type.isError || found.length >= 50) return
      found.push({
        from: node.from,
        to: Math.max(node.to, Math.min(node.from + 1, state.doc.length)),
        severity: 'warning',
        message: 'The browser may skip this part: check for a missing bracket, colon or semicolon.',
      })
    },
  })
  return found
}

const EXTENSIONS = [
  css(),
  lintGutter(),
  linter((view) => cssProblems(view.state)),
  EditorView.lineWrapping,
  EditorView.contentAttributes.of({ 'aria-label': 'Theme CSS' }),
]

export type CssEditorProps = {
  value: string
  onChange: (value: string) => void
  /** Cmd/Ctrl+S inside the editor. */
  onSave: () => void
  onProblems: (count: number) => void
  /** Hands out a function that inserts text at the cursor. */
  onReady: (insert: (text: string) => void) => void
}

export default function CssEditor({
  value, onChange, onSave, onProblems, onReady,
}: CssEditorProps) {
  const reportProblems = useCallback((update: ViewUpdate) => {
    onProblems(diagnosticCount(update.state))
  }, [onProblems])

  return (
    <div onKeyDown={(e) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.code !== 'KeyS') return
      e.preventDefault() // the browser's own "save page"
      onSave()
    }}>
      <CodeMirror value={value}
        height="min(60vh, 640px)"
        theme={oneDark}
        extensions={EXTENSIONS}
        onChange={onChange}
        onUpdate={reportProblems}
        onCreateEditor={(view) => onReady((text) => {
          view.dispatch(view.state.replaceSelection(text))
          view.focus()
        })} />
    </div>
  )
}
