import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type { ThemeFont, TournamentTheme } from '@/lib/tournamentTheme/types'

const tag = (projectId: string) => [{ type: 'Theme' as const, id: projectId }]

// One theme per tournament: its CSS, and the fonts the CSS names.
export const themeApi = createApi({
  reducerPath: 'themeApi',
  baseQuery: fetchBaseQuery({ baseUrl: '/api' }),
  tagTypes: ['Theme'],
  endpoints: (b) => ({
    getTheme: b.query<TournamentTheme, string>({
      query: (projectId) => `/projects/${projectId}/theme`,
      providesTags: (_r, _e, projectId) => tag(projectId),
    }),
    saveThemeCss: b.mutation<{ css: string }, { projectId: string; css: string }>({
      query: ({ projectId, css }) => ({ url: `/projects/${projectId}/theme`, method: 'PUT', body: { css } }),
      // Written straight into the cache: a refetch would leave a moment in which
      // the editor compares its text with the CSS from before the save.
      async onQueryStarted({ projectId }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled
          dispatch(themeApi.util.updateQueryData('getTheme', projectId, (theme) => { theme.css = data.css }))
        } catch {
          // The page shows the error; the saved CSS is unchanged.
        }
      },
    }),
    addThemeFont: b.mutation<ThemeFont, { projectId: string; file: File }>({
      query: ({ projectId, file }) => {
        const body = new FormData()
        body.append('file', file)
        return { url: `/projects/${projectId}/theme/fonts`, method: 'POST', body }
      },
      invalidatesTags: (_r, _e, { projectId }) => tag(projectId),
    }),
    deleteThemeFont: b.mutation<void, { projectId: string; id: number }>({
      query: ({ projectId, id }) => ({ url: `/projects/${projectId}/theme/fonts/${id}`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, { projectId }) => tag(projectId),
    }),
  }),
})

export const {
  useGetThemeQuery, useSaveThemeCssMutation, useAddThemeFontMutation, useDeleteThemeFontMutation,
} = themeApi
