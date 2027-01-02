const isDev = process.env.NODE_ENV === 'development'

// Scripts only from our own server (Next's inline ones need 'unsafe-inline').
// Images, videos, fonts and a theme's CSS may come from any address, because
// operators paste them.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline' https:",
  "img-src 'self' data: blob: http: https:",
  "media-src 'self' data: blob: http: https:",
  "font-src 'self' data: http: https:",
  "connect-src 'self' http: https:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // The controller shows /preview and /air in frames; no other site may.
  "frame-ancestors 'self'",
].join('; ')

// Files uploaded without a bucket are served from our own address. An SVG (or a
// renamed HTML file) opened there must not run scripts as the signed-in user.
const uploadsCsp = "sandbox; default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'"

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // The deploy workflow's build: one folder that runs without node_modules.
  output: process.env.BUILD_STANDALONE ? 'standalone' : undefined,
  // AGENTS.md is ours: `next dev` would add its own blocks to it.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Nothing uses next/image, and its public address has had critical holes.
  images: { unoptimized: true },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      // Last: for the same header the later rule wins.
      { source: '/media/:path*', headers: [{ key: 'Content-Security-Policy', value: uploadsCsp }] },
      // /%6dedia/… serves the same files but does not match the rule above. No
      // page of ours has a % in its path.
      { source: '/:path(.*%.*)', headers: [{ key: 'Content-Security-Policy', value: uploadsCsp }] },
    ]
  },
}
export default nextConfig
