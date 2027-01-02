const PROTECTED_PREFIXES = ['/projects', '/users', '/api/projects', '/api/files', '/api/users']

export const SIGNED_OUT_MESSAGE = 'You are signed out. Sign in again.'

export type GuardDecision = 'allow' | 'redirect-login' | 'unauthorized'

// Optimistic check: proxy only sees whether the session cookie EXISTS.
// Real validation is lib/access (authorize / openPage) in every protected
// page / route handler (see docs/auth.md).
export function guardRequest(pathname: string, hasSessionCookie: boolean): GuardDecision {
  const isProtected = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  )
  if (!isProtected || hasSessionCookie) return 'allow'
  return pathname.startsWith('/api/') ? 'unauthorized' : 'redirect-login'
}
