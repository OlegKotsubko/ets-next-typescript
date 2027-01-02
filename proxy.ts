import { NextResponse, type NextRequest } from 'next/server'
import { getSessionCookie } from 'better-auth/cookies'
import { clientIp, overRequestLimit } from '@/lib/access/limits'
import { guardRequest, SIGNED_OUT_MESSAGE } from '@/lib/auth-guard'
import { retryLater } from '@/lib/broadcast/sse'

// Open to anyone, and each request may cost a database query.
const PUBLIC_RE = /^\/(air|preview|api\/broadcast)\//

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl
  if (PUBLIC_RE.test(pathname)) {
    if (!overRequestLimit(clientIp(req.headers))) return NextResponse.next()
    return pathname.endsWith('/stream') ? retryLater() : new Response('Too many requests', { status: 429 })
  }
  const decision = guardRequest(pathname, Boolean(getSessionCookie(req)))
  if (decision === 'unauthorized') {
    return NextResponse.json({ error: SIGNED_OUT_MESSAGE }, { status: 401 })
  }
  if (decision === 'redirect-login') {
    const url = req.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = {
  matcher: [
    '/projects/:path*', '/users/:path*', '/api/projects/:path*', '/api/files/:path*', '/api/users/:path*',
    '/air/:path*', '/preview/:path*', '/api/broadcast/:path*',
  ],
}
