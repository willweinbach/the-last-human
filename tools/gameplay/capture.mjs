/* Chromium authoring only. Record one newly created loopback page. Capture
 * its compositor output and a parallel tap of its own Web Audio destination.
 * No display capture, desktop recording, microphone or system audio APIs. */
import assert from 'node:assert/strict'
import {mkdir, writeFile} from 'node:fs/promises'
import {join} from 'node:path'

function instrument({origin, worklet}) {
  if (window !== top || location.origin !== origin) return
  const contexts = new Map()
  const original = AudioNode.prototype.connect
  let active = false
  const now = () => performance.timeOrigin + performance.now()

  function clock(track) {
    const ctx = track.ctx
    const sample = ctx.getOutputTimestamp()
    if (sample.contextTime > 0 && sample.performanceTime > 0 && ctx.state === 'running') {
      track.anchors.push([sample.contextTime * ctx.sampleRate, performance.timeOrigin + sample.performanceTime])
    }
  }
  async function tap(track) {
    const ctx = track.ctx
    await ctx.audioWorklet.addModule(worklet)
    const node = new AudioWorkletNode(ctx, 'kestrel-programme', {
      numberOfOutputs: 1, outputChannelCount: [1], channelCountMode: 'explicit', channelCount: 2
    })
    track.node = node
    track.ended = new Promise(resolve => {
      node.port.onmessage = ({data}) => {
        if (!data) return resolve()
        track.blocks.push(data)
      }
    })
    for (const [source, out] of track.sources) original.call(source, node, out)
    original.call(node, ctx.destination)
    clock(track)
    track.timer = setInterval(() => clock(track), 250)
  }

  AudioNode.prototype.connect = function(...args) {
    const result = original.apply(this, args)
    const ctx = this.context
    if (ctx instanceof AudioContext && args[0] === ctx.destination) {
      let t = contexts.get(ctx)
      if (!t) {
        t = {ctx, sources: new Map(), blocks: [], anchors: []}
        contexts.set(ctx, t)
      }
      const output = args[1] || 0
      t.sources.set(this, output)
      if (t.node) original.call(this, t.node, output)
      if (active) t.ready ??= tap(t)
    }
    return result
  }

  window.__programme = {
    async begin() {
      active = true
      await Promise.all([...contexts.values()].map(t => t.ready ??= tap(t)))
      return now()
    },
    async end() {
      const end = now()
      active = false
      AudioNode.prototype.connect = original
      const tracks = []
      for (const t of contexts.values()) {
        await t.ready
        clearInterval(t.timer)
        clock(t)
        if (t.node) {
          if (t.ctx.state === 'running') {
            t.node.port.postMessage('stop')
            await Promise.race([t.ended, new Promise(resolve => setTimeout(resolve, 900))])
          }
          t.node.disconnect()
          for (const [source] of t.sources) {
            try { source.disconnect(t.node) } catch { /* already disconnected */ }
          }
        }
        tracks.push({rate: t.ctx.sampleRate, blocks: t.blocks.length, start: t.blocks[0]?.start, anchors: t.anchors})
      }
      return {tracks, end}
    },
    read(index, at) {
      const t = [...contexts.values()][index]
      const blocks = t.blocks.slice(at, at + 32)
      const data = new Int16Array(blocks.reduce((n, b) => n + b.samples, 0))
      let p = 0
      for (const block of blocks) {
        data.set(block.data.subarray(0, block.samples), p)
        p += block.samples
      }
      const bytes = new Uint8Array(data.buffer)
      let buffer = ''
      if (bytes.toBase64) buffer = bytes.toBase64()
      else {
        for (let i = 0; i < bytes.length; i += 8192)
          buffer += String.fromCharCode(...bytes.subarray(i, i + 8192))
        buffer = btoa(buffer)
      }
      return {data: buffer, spans: blocks.map(b => [b.start, b.samples / 2])}
    }
  }
}
export async function capture(page, home, dir, quality = 95) {
  const url = new URL(home)
  assert.equal(page.url(), 'about:blank')
  assert(['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname) && url.protocol === 'http:')
  const worklet = new URL('/assets/kestrel-tap.js', url).href
  await page.addInitScript(instrument, {origin: url.origin, worklet})
  const session = await page.context().newCDPSession(page)
  const frames = []
  const marks = []
  const errors = []
  let outstanding = 0, peak = 0
  const viewport = page.viewportSize()
  const folder = join(dir, 'frames')
  await mkdir(dir, {recursive:true})
  await mkdir(folder)
  let start
  const acknowledge = sessionId => session.send('Page.screencastFrameAck', {sessionId}).catch(e => errors.push(e.message))
  function frame({data, metadata, sessionId}) {
    const time = metadata.timestamp * 1000
    const id = String(frames.length).padStart(5, '0') + '.jpg'
    frames.push({time, id})
    outstanding++
    peak = Math.max(peak, outstanding)
    const slow = outstanding >= 6
    if (!slow) acknowledge(sessionId)
    writeFile(join(folder, id), Buffer.from(data, 'base64')).catch(e => errors.push(e.message)).finally(() => {
      outstanding--
      if (slow) acknowledge(sessionId)
    })
  }
  const mark = async name => marks.push({name, time: await page.evaluate(() => performance.timeOrigin + performance.now())})
  return {
    mark,
    async arm() {
      assert.equal(new URL(page.url()).origin, url.origin)
      await page.evaluate(() => window.__programme.begin())
    },
    async start() {
      assert.equal(new URL(page.url()).origin, url.origin)
      assert(!start)
      start = await page.evaluate(() => window.__programme.begin())
      session.on('Page.screencastFrame', frame)
      await session.send('Page.startScreencast', {
        format: 'jpeg', quality, maxWidth: viewport.width, maxHeight: viewport.height, everyNthFrame: 1
      })
    },
    async stop() {
      assert(start && new URL(page.url()).origin === url.origin)
      await session.send('Page.stopScreencast')
      const {end, tracks} = await page.evaluate(() => window.__programme.end())
      session.off('Page.screencastFrame', frame)
      for (let i = 0; i < tracks.length; i++) {
        const t = tracks[i]
        const parts = []
        let sample = t.start
        t.gaps = []
        for (let at = 0; at < t.blocks; at += 32) {
          const part = await page.evaluate(([i, at]) => window.__programme.read(i, at), [i, at])
          const pcm = Buffer.from(part.data, 'base64')
          let cursor = 0
          for (const [at, size] of part.spans) {
            assert(at >= sample && at - sample < t.rate)
            if (at > sample) {
              // Worklet activation may skip a render quantum. Preserve the
              // exact gap instead of shifting the following take out of sync.
              t.gaps.push([sample, at - sample])
              parts.push(Buffer.alloc((at - sample) * 4))
            }
            parts.push(pcm.subarray(cursor, cursor + size * 4))
            cursor += size * 4
            sample = at + size
          }
          assert.equal(cursor, pcm.length)
        }
        t.samples = parts.length ? sample - t.start : 0
        await writeFile(join(dir, 'channel-' + i + '.s16le'), Buffer.concat(parts))
      }
      while (outstanding) await new Promise(r => setTimeout(r, 8))
      const doc = {start, end, viewport, marks, tracks, frames, peak, errors}
      await writeFile(join(dir, 'take.json'), JSON.stringify(doc, null, 1))
      assert.equal(errors.length, 0)
      assert(frames.length > 2 && tracks.some(t => t.samples > 0 && t.anchors.length > 0))
      return doc
    }
  }
}
