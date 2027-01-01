import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type { ChangePasswordInput, CreateUserInput, UpdateUserInput } from '@/db/schemas/users'
import type { Role } from '@/lib/access/roles'

export type User = {
  id: string
  name: string
  email: string
  roles: Role[]
  blocked: boolean
  projectIds: number[]
}

export const usersApi = createApi({
  reducerPath: 'usersApi',
  baseQuery: fetchBaseQuery({ baseUrl: '/api' }),
  tagTypes: ['User'],
  endpoints: (b) => ({
    listUsers: b.query<User[], void>({ query: () => '/users', providesTags: ['User'] }),
    createUser: b.mutation<void, CreateUserInput>({
      query: (body) => ({ url: '/users', method: 'POST', body }),
      invalidatesTags: ['User'],
    }),
    updateUser: b.mutation<void, { id: string; data: UpdateUserInput }>({
      query: ({ id, data }) => ({ url: `/users/${id}`, method: 'PATCH', body: data }),
      // Also after a failure: the account may be saved and only its password refused.
      invalidatesTags: ['User'],
    }),
    changeMyPassword: b.mutation<void, ChangePasswordInput>({
      query: (body) => ({ url: '/users/me/password', method: 'POST', body }),
    }),
    deleteUser: b.mutation<void, string>({
      query: (id) => ({ url: `/users/${id}`, method: 'DELETE' }),
      invalidatesTags: ['User'],
    }),
  }),
})

export const {
  useListUsersQuery, useCreateUserMutation, useUpdateUserMutation, useDeleteUserMutation, useChangeMyPasswordMutation,
} = usersApi
