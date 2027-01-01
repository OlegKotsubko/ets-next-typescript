'use client'
import { createContext, useCallback, useContext, type ReactNode } from 'react'
import { can, type Area, type Role } from '@/lib/access/roles'

// The signed-in user's roles, for hiding what they cannot open. Hiding is a
// courtesy: the server checks every request (lib/access/authorize.ts).
const RolesContext = createContext<readonly Role[]>([])

export function RolesProvider({ roles, children }: { roles: readonly Role[]; children: ReactNode }) {
  return (
    <RolesContext.Provider value={roles}>
      {children}
    </RolesContext.Provider>
  )
}

export function useCan(): (area: Area) => boolean {
  const roles = useContext(RolesContext)
  return useCallback((area) => can(roles, area), [roles])
}
