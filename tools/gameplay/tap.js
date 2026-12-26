/* In the private capture profile only. Sink a copy of this tab's game mixer.
 * Never write into outputs. The player's original audio path stays intact. */
class Tap extends AudioWorkletProcessor {
  constructor() {
    super()
    this.next = new Int16Array(8192)
    this.used = 0
    this.rendered = 0
    this.port.onmessage = () => {
      this.send()
      this.port.postMessage(null)
      this.finished = true
    }
  }
  send() {
    if (!this.used) return
    const data = this.next
    this.port.postMessage({data, start: this.start, samples: this.used,
      quantum: this.quantum, offset: this.rendered}, [data.buffer])
    this.rendered += this.used / 2
    this.used = 0
    this.next = new Int16Array(8192)
  }
  process([input], outputs) {
    if (this.finished) return false
    // A newly activated Chromium worklet can report the module-load frame
    // for only its first quantum. Never smear that stamp across a full block.
    if (this.used && currentFrame !== this.start + this.used / 2) this.send()
    const left = input[0], right = input[1] || left
    const frames = outputs[0][0].length
    this.quantum ??= frames
    if (!this.ready) {
      if (this.expected === currentFrame) {
        this.ready = true
        this.port.postMessage('ready')
      }
      this.expected = currentFrame + frames
    }
    for (let i = 0; i < frames; i++) {
      if (!this.used) this.start = currentFrame + i
      this.next[this.used++] = left ? Math.round(Math.max(-1, Math.min(1, left[i])) * 32767) : 0
      this.next[this.used++] = right ? Math.round(Math.max(-1, Math.min(1, right[i])) * 32767) : 0
      if (this.used === this.next.length) this.send()
    }
    return true
  }
}
registerProcessor('kestrel-programme', Tap)
