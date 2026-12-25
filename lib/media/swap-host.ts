// Pure helpers for scripts/swap-media-host.ts — the day a custom domain
// replaces the r2.dev address, every saved media address moves to the new origin.

const trimSlash = (s: string) => s.replace(/\/+$/, '')

/** Moves an address on `from` to `to`; any other address is returned unchanged. */
export function swapOrigin(url: string, from: string, to: string): string {
  const old = `${trimSlash(from)}/`
  return url.startsWith(old) ? `${trimSlash(to)}/${url.slice(old.length)}` : url
}

const USAGE = 'Usage: npx tsx scripts/swap-media-host.ts <old-origin> <new-origin> [--dry-run]'

export type SwapArgs = { from: string; to: string; dryRun: boolean }

export function parseSwapArgs(argv: string[]): SwapArgs {
  const dryRun = argv.includes('--dry-run')
  const rest = argv.filter((a) => a !== '--dry-run')
  const flag = rest.find((a) => a.startsWith('--'))
  if (flag) throw new Error(`Unknown argument: ${flag}\n${USAGE}`)
  if (rest.length !== 2) throw new Error(USAGE)
  const [from, to] = rest
  for (const origin of [from, to]) {
    if (!/^https?:\/\/\S+$/i.test(origin)) throw new Error(`Not an http(s) address: ${origin}\n${USAGE}`)
  }
  return { from, to, dryRun }
}
