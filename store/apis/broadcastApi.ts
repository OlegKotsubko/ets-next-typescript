import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'

type Ctx = { projectId: string; rundownId: string | number }

export const broadcastApi = createApi({
  reducerPath: 'broadcastApi',
  baseQuery: fetchBaseQuery({ baseUrl: '/api' }),
  endpoints: (b) => ({
    // `stinger`: the controller's global stinger URL when it is on; the server
    // plays it only for fullscreen takes.
    preview: b.mutation<void, Ctx & { overlayId: number; widget?: Record<string, unknown>; stinger?: string }>({
      query: ({ projectId, rundownId, overlayId, widget, stinger }) => ({
        url: `/projects/${projectId}/rundowns/${rundownId}/broadcast/preview`, method: 'POST', body: { overlayId, widget, stinger },
      }),
    }),
    air: b.mutation<void, Ctx & { overlayId: number; stinger?: string }>({
      query: ({ projectId, rundownId, overlayId, stinger }) => ({
        url: `/projects/${projectId}/rundowns/${rundownId}/broadcast/air`, method: 'POST', body: { overlayId, stinger },
      }),
    }),
    airAll: b.mutation<void, Ctx & { stinger?: string }>({
      query: ({ projectId, rundownId, stinger }) => ({
        url: `/projects/${projectId}/rundowns/${rundownId}/broadcast/air_all`, method: 'POST', body: { stinger },
      }),
    }),
    hide: b.mutation<void, Ctx & { overlayId: number; channel: 'preview' | 'air' }>({
      query: ({ projectId, rundownId, overlayId, channel }) => ({
        url: `/projects/${projectId}/rundowns/${rundownId}/broadcast/hide`, method: 'POST', body: { overlayId, channel },
      }),
    }),
    hideAll: b.mutation<void, Ctx & { channel: 'preview' | 'air' }>({
      query: ({ projectId, rundownId, channel }) => ({
        url: `/projects/${projectId}/rundowns/${rundownId}/broadcast/hide_all`, method: 'POST', body: { channel },
      }),
    }),
    liveUpdate: b.mutation<void, Ctx & { overlayId: number; widget: Record<string, unknown> }>({
      query: ({ projectId, rundownId, overlayId, widget }) => ({
        url: `/projects/${projectId}/rundowns/${rundownId}/broadcast/live_update`, method: 'POST', body: { overlayId, widget },
      }),
    }),
    // A declared thread-widget action (a timer's start/stop/reset), sent to the
    // one channel whose thread list it was pressed in. The server rejects
    // anything the overlay's model.ts does not declare.
    event: b.mutation<void, Ctx & { overlayId: number; action: string; channel: 'preview' | 'air' }>({
      query: ({ projectId, rundownId, overlayId, action, channel }) => ({
        url: `/projects/${projectId}/rundowns/${rundownId}/broadcast/event`, method: 'POST', body: { overlayId, action, channel },
      }),
    }),
  }),
})

export const {
  usePreviewMutation, useAirMutation, useAirAllMutation, useHideMutation, useHideAllMutation, useLiveUpdateMutation,
  useEventMutation,
} = broadcastApi
