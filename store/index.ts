import { combineReducers, configureStore } from '@reduxjs/toolkit'
import { setupListeners } from '@reduxjs/toolkit/query'
import editor from './editorSlice'
import broadcastFeedback from './broadcastFeedbackSlice'
import { broadcastErrorMiddleware } from './broadcastErrorMiddleware'
import { assetsApi } from './apis/assetsApi'
import { playersApi } from './apis/playersApi'
import { talentsApi } from './apis/talentsApi'
import { teamsApi } from './apis/teamsApi'
import { sponsorsApi } from './apis/sponsorsApi'
import { videosApi } from './apis/videosApi'
import { projectsApi } from './apis/projectsApi'
import { rundownsApi } from './apis/rundownsApi'
import { themeApi } from './apis/themeApi'
import { rundownOverlaysApi } from './apis/rundownOverlaysApi'
import { broadcastApi } from './apis/broadcastApi'
import { midiNotesApi } from './apis/midiNotesApi'
import { usersApi } from './apis/usersApi'

const rootReducer = combineReducers({
  editor,
  broadcastFeedback,
  [assetsApi.reducerPath]: assetsApi.reducer,
  [playersApi.reducerPath]: playersApi.reducer,
  [talentsApi.reducerPath]: talentsApi.reducer,
  [teamsApi.reducerPath]: teamsApi.reducer,
  [sponsorsApi.reducerPath]: sponsorsApi.reducer,
  [videosApi.reducerPath]: videosApi.reducer,
  [projectsApi.reducerPath]: projectsApi.reducer,
  [rundownsApi.reducerPath]: rundownsApi.reducer,
  [themeApi.reducerPath]: themeApi.reducer,
  [rundownOverlaysApi.reducerPath]: rundownOverlaysApi.reducer,
  [broadcastApi.reducerPath]: broadcastApi.reducer,
  [midiNotesApi.reducerPath]: midiNotesApi.reducer,
  [usersApi.reducerPath]: usersApi.reducer,
})

const entityMiddleware = [
  assetsApi.middleware,
  playersApi.middleware,
  talentsApi.middleware,
  teamsApi.middleware,
  sponsorsApi.middleware,
  videosApi.middleware,
  projectsApi.middleware,
  rundownsApi.middleware,
  themeApi.middleware,
  rundownOverlaysApi.middleware,
  broadcastApi.middleware,
  midiNotesApi.middleware,
  usersApi.middleware,
] as any[]

export const store = configureStore({
  reducer: rootReducer,

  middleware: (getDefault) => getDefault().concat(...entityMiddleware, broadcastErrorMiddleware) as any,
})

setupListeners(store.dispatch)

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
