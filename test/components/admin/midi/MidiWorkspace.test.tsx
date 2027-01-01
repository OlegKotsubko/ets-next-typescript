import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MidiWorkspace } from '@/components/admin/midi/MidiWorkspace'
import type { MidiNote } from '@/store/apis/midiNotesApi'
import { FakeEventSource } from '@/test/fixtures/fakeEventSource'

// Long click-throughs: allow for a busy machine running the whole suite.
vi.setConfig({ testTimeout: 15_000 })

const create = vi.fn()
const update = vi.fn()
const remove = vi.fn()
const reorder = vi.fn()
const done = () => ({ unwrap: () => Promise.resolve() })
let notes: MidiNote[] = []
const titles: Record<string, { id: number; model: string; label: string }[]> = {
  anna: [
    { id: 9, model: 'general-opening-timer', label: 'Finals - Timer' },
    { id: 10, model: 'general-text', label: 'Finals - Intro' },
  ],
  ben: [],
}
const senders = [{ id: 'anna', name: 'Anna' }, { id: 'ben', name: 'Ben' }]
vi.mock('@/store/apis/midiNotesApi', () => ({
  useListMidiNotesQuery: () => ({ data: notes }),
  useListMidiSendersQuery: () => ({ data: senders }),
  useListMidiTitlesQuery: ({ sender }: { sender: string }) => ({ currentData: titles[sender] }),
  useCreateMidiNoteMutation: () => [create],
  useUpdateMidiNoteMutation: () => [update],
  useDeleteMidiNoteMutation: () => [remove],
  useReorderMidiNotesMutation: () => [reorder],
}))

const note = (id: number, over: Partial<MidiNote> = {}): MidiNote => ({
  id, overlayId: 9, name: `Note ${id}`, color: 1, action: 'on', note: id, velocity: 100, senderId: 'anna', ...over,
})
let device: { id: string; name: string; state: string; send: ReturnType<typeof vi.fn> }
let access: { outputs: Map<string, typeof device>; onstatechange: null | (() => void) }

async function pick(field: string, option: string, scope = screen.getByRole('form')) {
  await userEvent.click(within(scope).getByLabelText(field))
  await userEvent.click(await screen.findByRole('option', { name: option }))
}
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const change = (overlayId: number, action: string) => act(() => FakeEventSource.last.emit('changes', [{ overlayId, action }]))
async function openPage({ connect = false } = {}) {
  localStorage.setItem('ets.midi.3', JSON.stringify({ sender: 'anna', deviceId: 'd', channel: 2 }))
  render(<MidiWorkspace projectId="3" />)
  await waitFor(() => expect(button('Connect')).toBeEnabled())
  if (connect) {
    await userEvent.click(button('Connect'))
    act(() => FakeEventSource.last.emit('open'))
  }
}

beforeEach(() => {
  localStorage.clear()
  notes = [];
  [create, update, remove, reorder].forEach((m) => m.mockReset().mockImplementation(done))
  device = { id: 'd', name: 'Lights', state: 'connected', send: vi.fn() }
  access = { outputs: new Map([['d', device]]), onstatechange: null }
  vi.stubGlobal('isSecureContext', true)
  vi.stubGlobal('EventSource', FakeEventSource)
  FakeEventSource.opened = 0
  Object.defineProperty(navigator, 'requestMIDIAccess', { configurable: true, value: () => Promise.resolve(access) })
})
afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'requestMIDIAccess')
})

describe('following a user', () => {
  it('plays every note tied to what the sender did, and logs it', async () => {
    notes = [note(1), note(2), note(3, { action: 'off' }), note(4, { overlayId: 10 })]
    await openPage({ connect: true })
    expect(screen.getByText('CONNECTED')).toBeInTheDocument()
    change(9, 'on')
    expect(device.send.mock.calls).toEqual([[[0x91, 1, 100]], [[0x91, 2, 100]]])
    expect(screen.getByTestId('midi-note-1')).toHaveAttribute('data-lit', 'true')
    expect(screen.getByTestId('midi-note-3')).toHaveAttribute('data-lit', 'false')
    expect(within(screen.getByRole('log')).getByText(/Note 2 — note 2, velocity 100$/)).toBeInTheDocument()
    await userEvent.click(button('Clear'))
    expect(screen.getByRole('log')).toBeEmptyDOMElement()
  })

  it('locks the settings while connected and plays nothing after Disconnect', async () => {
    notes = [note(1)]
    await openPage({ connect: true })
    expect(screen.getByLabelText('MIDI device')).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(button('Disconnect'))
    change(9, 'on')
    expect(device.send).not.toHaveBeenCalled()
    expect(screen.getByText('DISCONNECTED')).toBeInTheDocument()
  })

  it('warns when the device is unplugged and marks what was not sent', async () => {
    notes = [note(1)]
    await openPage({ connect: true })
    device.state = 'disconnected'
    act(() => access.onstatechange?.())
    expect(screen.getByText(/device is unplugged/)).toBeInTheDocument()
    change(9, 'on')
    expect(within(screen.getByRole('log')).getByText(/NOT SENT/)).toBeInTheDocument()
    expect(screen.getByTestId('midi-note-1')).toHaveAttribute('data-lit', 'false')
  })

  it('cannot connect or test without a device', async () => {
    notes = [note(1)]
    access.outputs.clear()
    render(<MidiWorkspace projectId="3" />)
    expect(await screen.findByText(/No MIDI devices found/)).toBeInTheDocument()
    expect(button('Connect')).toBeDisabled()
    expect(button('Test Note 1')).toBeDisabled()
  })
})

describe('the note list', () => {
  it('tests a note without being connected', async () => {
    notes = [note(1)]
    await openPage()
    await userEvent.click(button('Test Note 1'))
    expect(device.send).toHaveBeenCalledWith([0x91, 1, 100])
    expect(FakeEventSource.opened).toBe(0)
  })

  it('reorders by dragging, but not while filtered by color', async () => {
    notes = [note(1), note(2), note(3, { color: 4 })]
    await openPage()
    const row = (id: number) => screen.getByTestId(`midi-note-${id}`)
    fireEvent.dragStart(row(3), { dataTransfer: {} })
    fireEvent.dragOver(row(1))
    fireEvent.drop(row(1))
    expect(reorder).toHaveBeenCalledWith({ projectId: '3', orderedIds: [3, 1, 2] })
    await userEvent.click(button('Color 4'))
    expect(screen.queryByTestId('midi-note-1')).toBeNull()
    expect(row(3)).toHaveAttribute('draggable', 'false')
  })
})

describe('the note form', () => {
  it('builds a note from the sender\'s titles and names it', async () => {
    await openPage()
    await pick('Sender', 'Anna')
    await pick('Overlay', 'Finals - Timer')
    await userEvent.click(screen.getByLabelText('Action'))
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['ON', 'OFF', 'UPDATE', 'START', 'STOP', 'RESET'])
    await userEvent.click(screen.getByRole('option', { name: 'START' }))
    expect(screen.getByLabelText('Name')).toHaveValue('Finals - Timer START')
    await userEvent.type(screen.getByLabelText('Note'), '12')
    await userEvent.click(button('Save'))
    await waitFor(() => expect(create).toHaveBeenCalledWith({
      projectId: '3',
      data: { overlayId: 9, name: 'Finals - Timer START', color: 1, action: 'start', note: 12, velocity: 100 },
    }))
    // Ready for the next note of the same sender.
    await waitFor(() => expect(screen.getByLabelText('Note')).toHaveValue(null))
    expect(screen.getByLabelText('Name')).toHaveValue('')
    expect(within(screen.getByRole('form')).getByLabelText('Sender')).toHaveTextContent('Anna')
  })

  it('keeps a name that was typed, and drops an action the new title lacks', async () => {
    await openPage()
    await pick('Sender', 'Anna')
    await userEvent.type(screen.getByLabelText('Name'), 'Blackout')
    await pick('Overlay', 'Finals - Timer')
    await pick('Action', 'START')
    await pick('Overlay', 'Finals - Intro')
    expect(screen.getByLabelText('Name')).toHaveValue('Blackout')
    await userEvent.click(button('Save'))
    expect(await screen.findByText('Pick an action')).toBeInTheDocument()
    expect(screen.getByText('Enter 0–127')).toBeInTheDocument()
    expect(create).not.toHaveBeenCalled()
  })

  it('says when the sender has no titles', async () => {
    await openPage()
    await pick('Sender', 'Ben')
    await userEvent.click(screen.getByLabelText('Overlay'))
    expect(await screen.findByText('This user has no titles here')).toBeInTheDocument()
  })

  it('edits and deletes a saved note', async () => {
    notes = [note(1, { name: 'Lights up' })]
    await openPage()
    await userEvent.click(button('Edit Lights up'))
    await pick('Action', 'OFF')
    expect(screen.getByLabelText('Name')).toHaveValue('Lights up')
    await userEvent.click(button('Save'))
    await waitFor(() => expect(update).toHaveBeenCalledWith({
      projectId: '3', id: 1, data: { overlayId: 9, name: 'Lights up', color: 1, action: 'off', note: 1, velocity: 100 },
    }))
    expect(await screen.findByRole('form', { name: 'Create MIDI' })).toBeInTheDocument()

    await userEvent.click(button('Edit Lights up'))
    await userEvent.click(button('Delete'))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(remove).toHaveBeenCalledWith({ projectId: '3', id: 1 }))
  })

  it('shows why the server refused a note', async () => {
    update.mockImplementation(() => ({ unwrap: () => Promise.reject({ data: { error: 'This title is not in this tournament' } }) }))
    notes = [note(1)]
    await openPage()
    await userEvent.click(button('Edit Note 1'))
    await userEvent.click(button('Save'))
    expect(await screen.findByText('This title is not in this tournament')).toBeInTheDocument()
  })
})
