type Listener = (ev: MessageEvent) => void

/** Stands in for the browser's EventSource: `last` is the newest one opened. */
export class FakeEventSource {
  static CLOSED = 2
  static last: FakeEventSource
  static opened = 0
  readyState = 0
  listeners = new Map<string, Listener[]>()
  constructor(public url: string) {
    FakeEventSource.last = this
    FakeEventSource.opened += 1
  }
  addEventListener(type: string, cb: Listener) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), cb])
  }
  close() { this.readyState = 2 }
  /** A closed source delivers nothing, like the real one. */
  emit(type: string, data: unknown = null) {
    if (this.readyState === 2 && type !== 'error') return
    for (const cb of this.listeners.get(type) ?? []) cb({ data: JSON.stringify(data) } as MessageEvent)
  }
}
