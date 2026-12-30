import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Suspense } from 'react'
import {
  act, fireEvent, render, screen, waitFor, within,
} from '@testing-library/react'
import type { CssEditorProps } from '@/components/admin/theme/CssEditor'

const theme = {
  css: 'a { src: url("fonts/Mont.woff2") }',
  fonts: [{ id: 7, name: 'Mont.woff2', url: '/media/x.woff2', sizeBytes: 38 * 1024 }],
}
const call = (result: () => Promise<unknown>) => vi.fn((_arg: unknown) => ({ unwrap: result }))
let save = call(async () => ({}))
let add = call(async () => ({}))
let remove = call(async () => undefined)
vi.mock('@/store/apis/themeApi', () => ({
  useGetThemeQuery: () => ({ data: theme, isError: false }),
  useSaveThemeCssMutation: () => [save, { isLoading: false }],
  useAddThemeFontMutation: () => [add],
  useDeleteThemeFontMutation: () => [remove],
}))
// The real editor needs a browser's layout; its own test covers its CSS check.
vi.mock('next/dynamic', () => ({
  default: () => function Editor({ value, onChange, onSave }: CssEditorProps) {
    return <textarea aria-label="Theme CSS"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onSave} />
  },
}))
const copyText = vi.fn(async (_t: string) => true)
vi.mock('@/lib/clipboard', () => ({ copyText: (t: string) => copyText(t) }))

const { default: ThemePage } = await import('@/app/(admin)/projects/[projectId]/data/themes/page')

async function open() {
  await act(async () => {
    render(<Suspense>
      <ThemePage params={Promise.resolve({ projectId: '3' })} />
      <a href="#elsewhere">
Elsewhere
      </a>
    </Suspense>)
  })
  return screen.getByLabelText('Theme CSS') as HTMLTextAreaElement
}
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } })
const button = (name: string | RegExp) => screen.getByRole('button', { name })

describe('Theme page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    save = call(async () => ({}))
    add = call(async () => ({}))
    remove = call(async () => undefined)
  })

  it('saves the edited CSS, by button or shortcut, only when it changed', async () => {
    const editor = await open()
    expect(button('Save')).toBeDisabled()
    fireEvent.keyDown(editor)
    expect(save).not.toHaveBeenCalled()
    type(editor, 'b {}')
    fireEvent.click(button('Save'))
    expect(save).toHaveBeenCalledWith({ projectId: '3', css: 'b {}' })
    expect(await screen.findByText(/CSS saved/)).toBeInTheDocument()
  })

  it('Reset brings the saved CSS back', async () => {
    const editor = await open()
    type(editor, 'b {}')
    fireEvent.click(button('Reset'))
    expect(editor.value).toBe(theme.css)
  })

  it('keeps the text and shows the reason when saving fails', async () => {
    save = call(async () => { throw { data: { error: 'The CSS can be at most 200,000 characters' } } })
    const editor = await open()
    type(editor, 'b {}')
    fireEvent.click(button('Save'))
    expect(await screen.findByText(/at most 200,000/)).toBeInTheDocument()
    expect(editor.value).toBe('b {}')
  })

  it('asks before following a link with unsaved CSS', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const editor = await open()
    const link = screen.getByText('Elsewhere')
    fireEvent.click(link)
    expect(confirm).not.toHaveBeenCalled()
    type(editor, 'b {}')
    expect(fireEvent.click(link)).toBe(false) // prevented
    expect(confirm).toHaveBeenCalledTimes(1)
  })

  it('warns about a font the CSS names that is not added', async () => {
    const editor = await open()
    expect(screen.queryByText(/not added to Fonts/)).toBeNull()
    type(editor, 'a { src: url(fonts/Inter.woff2) }')
    expect(screen.getByText(/uses Inter\.woff2, which is not added/)).toBeInTheDocument()
  })

  it('shows each font by file name and copies its path', async () => {
    await open()
    expect(screen.getByText('Mont.woff2')).toBeInTheDocument()
    expect(screen.getByText('38 KB')).toBeInTheDocument()
    fireEvent.click(button('Copy path of Mont.woff2'))
    expect(copyText).toHaveBeenCalledWith('fonts/Mont.woff2')
    expect(await screen.findByText('Copied fonts/Mont.woff2')).toBeInTheDocument()
  })

  it('uploads every picked font and names the ones that were refused', async () => {
    add = vi.fn((arg: unknown) => ({
      unwrap: async () => {
        if ((arg as { file: File }).file.name === 'bad.ttf') throw { data: { error: 'this is not a valid ttf font' } }
        return {}
      },
    }))
    await open()
    const files = [new File(['x'], 'bad.ttf'), new File(['x'], 'good.ttf')]
    fireEvent.change(screen.getByLabelText('Font files'), { target: { files } })
    await waitFor(() => expect(add).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('bad.ttf: this is not a valid ttf font')).toBeInTheDocument()
    await waitFor(() => expect(button('Add font')).toBeEnabled())
  })

  it('confirms before deleting a font, saying the CSS still uses it', async () => {
    await open()
    fireEvent.click(button('Delete Mont.woff2'))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent(/still uses it/)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(remove).toHaveBeenCalledWith({ projectId: '3', id: 7 }))
  })
})
