const RETRY_MS = 2000

/**
 * An event stream that always comes back. A browser retries a dropped
 * connection on its own but gives up for good after an error status, which is
 * what the proxy answers while the app restarts: an OBS source would stay dead
 * until someone reloads it. `listen` gets every source opened. Returns what
 * closes it.
 */
export function openStream(url: string, listen: (source: EventSource) => void): () => void {
  let source: EventSource
  let retry: ReturnType<typeof setTimeout> | undefined
  const open = () => {
    source = new EventSource(url)
    listen(source)
    source.addEventListener('error', () => {
      if (source.readyState !== EventSource.CLOSED) return
      clearTimeout(retry)
      retry = setTimeout(open, RETRY_MS)
    })
  }
  open()
  return () => {
    clearTimeout(retry)
    source.close()
  }
}
