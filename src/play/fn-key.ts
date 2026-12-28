import {fnKeyHeader, fnKeyPath, fnKeyProtocol} from '../../shared/fn-key.ts'

export class FnKey {
  private connection?: AbortController
  private readonly change: (pressed: boolean, cancelled?: boolean) => void

  constructor(change: (pressed: boolean, cancelled?: boolean) => void) {
    this.change = change
  }

  watch(active: boolean) {
    if (!active) {
      this.connection?.abort()
      this.connection = undefined
    } else if (!this.connection) {
      const connection = this.connection = new AbortController()
      void this.listen(connection.signal)
    }
  }

  private async listen(signal: AbortSignal) {
    let armed = false
    let pressed = false
    try {
      const response = await fetch(fnKeyPath, {
        headers: {[fnKeyHeader]: fnKeyProtocol}, signal, mode: 'same-origin', credentials: 'omit', cache: 'no-store'
      })
      if (!response.ok || !response.body) return
      const reader = response.body.getReader()
      for (;;) {
        const {value, done} = await reader.read()
        if (done || signal.aborted) break
        for (const state of value) {
          if (state === 48) armed = true
          if (!armed || (state !== 48 && state !== 49) || pressed === (state === 49)) continue
          pressed = state === 49
          this.change(pressed)
        }
      }
    } catch {
      // The native helper is optional. Browser key events and Talk still work.
    } finally {
      if (pressed) this.change(false, true)
    }
  }
}
