import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type { MidiNoteInput } from '@/db/schemas/midi-notes'

/** `senderId` is whoever created the title's rundown (null: that account is gone). */
export type MidiNote = MidiNoteInput & { id: number; senderId: string | null }
export type MidiSender = { id: string; name: string }
export type MidiTitle = { id: number; model: string; label: string }

type Ctx = { projectId: string }
const tag = (projectId: string) => [{ type: 'MidiNote' as const, id: `LIST:${projectId}` }]

export const midiNotesApi = createApi({
  reducerPath: 'midiNotesApi',
  baseQuery: fetchBaseQuery({ baseUrl: '/api' }),
  tagTypes: ['MidiNote'],
  endpoints: (b) => ({
    listMidiNotes: b.query<MidiNote[], string>({
      query: (projectId) => `/projects/${projectId}/midi-notes`,
      providesTags: (_r, _e, projectId) => tag(projectId),
    }),
    createMidiNote: b.mutation<void, Ctx & { data: MidiNoteInput }>({
      query: ({ projectId, data }) => ({ url: `/projects/${projectId}/midi-notes`, method: 'POST', body: data }),
      invalidatesTags: (_r, _e, { projectId }) => tag(projectId),
    }),
    updateMidiNote: b.mutation<void, Ctx & { id: number; data: MidiNoteInput }>({
      query: ({ projectId, id, data }) => ({ url: `/projects/${projectId}/midi-notes/${id}`, method: 'PATCH', body: data }),
      invalidatesTags: (_r, _e, { projectId }) => tag(projectId),
    }),
    deleteMidiNote: b.mutation<void, Ctx & { id: number }>({
      query: ({ projectId, id }) => ({ url: `/projects/${projectId}/midi-notes/${id}`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, { projectId }) => tag(projectId),
    }),
    reorderMidiNotes: b.mutation<void, Ctx & { orderedIds: number[] }>({
      query: ({ projectId, orderedIds }) => ({
        url: `/projects/${projectId}/midi-notes/reorder`, method: 'POST', body: { orderedIds },
      }),
      invalidatesTags: (_r, _e, { projectId }) => tag(projectId),
    }),
    listMidiSenders: b.query<MidiSender[], string>({
      query: (projectId) => `/projects/${projectId}/users`,
    }),
    listMidiTitles: b.query<MidiTitle[], Ctx & { sender: string }>({
      query: ({ projectId, sender }) => ({ url: `/projects/${projectId}/midi-notes/titles`, params: { sender } }),
    }),
  }),
})

export const {
  useListMidiNotesQuery, useCreateMidiNoteMutation, useUpdateMidiNoteMutation, useDeleteMidiNoteMutation,
  useReorderMidiNotesMutation, useListMidiSendersQuery, useListMidiTitlesQuery,
} = midiNotesApi
