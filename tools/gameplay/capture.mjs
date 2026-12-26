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
  const NativeContext = window.AudioContext
  const modules = new WeakMap()
  let active = false
  const now = () => performance.timeOrigin + performance.now()
  const frame = ctx => Math.round(ctx.currentTime * ctx.sampleRate)

  // The radio creates its context long before its first reply. Load the
  // worklet while the line is idle, without changing the player's graph.
  function prime(ctx) {
    if (!modules.has(ctx)) {
      const loaded = ctx.audioWorklet.addModule(worklet)
      loaded.catch(() => {}) // Report the failure when this track is used.
      modules.set(ctx, loaded)
    }
    return modules.get(ctx)
  }
  window.AudioContext = new Proxy(NativeContext, {
    construct(target, args, ctor) {
      const ctx = Reflect.construct(target, args, ctor)
      if (active) prime(ctx)
      return ctx
    }
  })

  function clock(track) {
    const ctx = track.ctx
    const sample = ctx.getOutputTimestamp()
    if (sample.contextTime > 0 && sample.performanceTime > 0 && ctx.state === 'running' &&
        performance.timeOrigin + sample.performanceTime >= track.resumed) {
      track.anchors.push([sample.contextTime * ctx.sampleRate, performance.timeOrigin + sample.performanceTime])
    }
  }
  async function tap(track) {
    const ctx = track.ctx
    await prime(ctx)
    track.loaded = frame(ctx)
    const node = new AudioWorkletNode(ctx, 'kestrel-programme', {
      numberOfOutputs: 1, outputChannelCount: [1], channelCountMode: 'explicit', channelCount: 2
    })
    track.node = node
    node.onprocessorerror = () => { track.error = 'Audio tap processor failed' }
    track.state = () => {
      const time = now()
      track.states.push({state: ctx.state, frame: frame(ctx), time, anchor: track.anchors.length})
      if (ctx.state === 'running') track.resumed = time
    }
    ctx.addEventListener('statechange', track.state)
    let primed
    track.primed = new Promise(resolve => { primed = resolve })
    track.ended = new Promise(resolve => {
      node.port.onmessage = ({data}) => {
        if (data === 'ready') return primed()
        if (!data) return resolve(true)
        track.blocks.push(data)
      }
    })
    for (const [source, out] of track.sources) original.call(source, node, out)
    original.call(node, ctx.destination)
    clock(track)
    track.timer = setInterval(() => clock(track), 250)
  }
  function attach(t) {
    return t.ready ??= tap(t).catch(error => { t.error = error.message })
  }

  AudioNode.prototype.connect = function(...args) {
    const result = original.apply(this, args)
    const ctx = this.context
    if (ctx instanceof NativeContext && args[0] === ctx.destination) {
      let t = contexts.get(ctx)
      if (!t) {
        t = {ctx, sources: new Map(), blocks: [], anchors: [], states: [], resumed: 0, connected: frame(ctx)}
        contexts.set(ctx, t)
      }
      const output = args[1] || 0
      t.sources.set(this, output)
      if (t.node) original.call(this, t.node, output)
      if (active) attach(t)
    }
    return result
  }

  window.__programme = {
    async waitForTap(ctx) {
      const t = contexts.get(ctx)
      if (!active || !t) throw Error('Synthetic caller has no active audio tap')
      let timer
      try {
        await Promise.race([
          attach(t).then(() => {
            if (t.error) throw Error('Synthetic caller audio tap failed: ' + t.error)
            return t.primed
          }),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('Synthetic caller audio tap startup timed out')), 1500)
          })
        ])
      } finally { clearTimeout(timer) }
    },
    async begin() {
      active = true
      await Promise.all([...contexts.values()].map(attach))
      return now()
    },
    async end() {
      const end = now()
      active = false
      AudioNode.prototype.connect = original
      window.AudioContext = NativeContext
      const tracks = []
      for (const t of contexts.values()) {
        await t.ready
        clearInterval(t.timer)
        clock(t)
        if (t.node) {
          t.ctx.removeEventListener('statechange', t.state)
          t.node.port.postMessage('stop')
          const flushed = await Promise.race([t.ended, new Promise(resolve => setTimeout(resolve, 900))])
          if (!flushed) t.error ??= 'Audio tap did not flush'
          t.node.disconnect()
          for (const [source] of t.sources) {
            try { source.disconnect(t.node) } catch { /* already disconnected */ }
          }
        }
        tracks.push({rate: t.ctx.sampleRate, blocks: t.blocks.length, start: t.blocks[0]?.start, anchors: t.anchors,
          spans: t.blocks.map(b => [b.start, b.samples / 2, b.offset]), states: t.states, connected: t.connected,
          loaded: t.loaded, closed: frame(t.ctx), quantum: t.blocks[0]?.quantum, error: t.error})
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
      return buffer
    }
  }
}

// Chromium can hold currentFrame fixed for several render quanta on
// wake. Only join a run when both surrounding timestamps and every
// independent sample counter agree. Never invent a replacement stamp.
function* clockBlocks({spans, quantum}) {
  for (let i = 0; i < spans.length; i++) {
    const [at, count, offset] = spans[i]
    const before = spans[i - 1]
    if (before && count === quantum && at + count === before[0] + before[1]) {
      let j = i + 1
      while (spans[j]?.[0] === at && spans[j][1] === quantum &&
             spans[j][2] === offset + (j - i) * quantum) j++
      const frames = (j - i) * quantum
      if (spans[j]?.[0] === at + count + frames && spans[j][2] === offset + frames) {
        yield {i, at, offset, count: frames, end: spans[j][0], repeats: j - i}
        i = j - 1
        continue
      }
    }
    yield {i, at, offset, count, end: at + count, repeats: 0}
  }
}

// Keep the raw, interleaved stereo bytes and every reported timestamp.
export function describeTrack(track, pcm) {
  const {spans, loaded, quantum} = track
  track.samples = pcm.length / 4
  track.gaps = []
  track.repeats = []
  delete track.startup
  let previous = track.start
  for (const {i, at, end, repeats} of clockBlocks(track)) {
    if (repeats) track.repeats.push([i, repeats])
    else if (at !== previous) {
      // Chromium can date the very first quantum before the tap even
      // existed. Preserve those bytes for inspection. Exclude them from
      // playback only when the whole quantum is demonstrably silent.
      if (i === 1 && spans[0][1] === quantum && track.start <= loaded && at >= loaded &&
          at > previous && pcm.subarray(0, quantum * 4).every(x => x === 0)) track.startup = quantum
      else track.gaps.push([previous, at - previous])
    }
    previous = end
  }
}

// AudioContext time stops during suspend(). Each uninterrupted recording
// interval needs its own wall-clock anchors, even inside a single PCM block.
export function trackParts(t) {
  if (t.error) throw Error(t.error)
  if (!t.spans) return [{start: t.start, samples: t.samples, offset: 0, anchors: t.anchors}] // earlier takes
  assert.equal(t.spans.length, t.blocks)
  assert.equal(t.start, t.spans[0]?.[0])
  assert(t.blocks || t.closed === t.loaded, 'Running audio tap produced no blocks')
  if (t.startup) assert(t.blocks > 1 && t.startup === t.quantum && t.spans[0][1] === t.quantum,
    'Invalid audio startup interval')
  let previous = t.start, rendered = 0
  const spans = []
  for (const {i, at, count, end, repeats, offset} of clockBlocks(t)) {
    assert.equal(offset, rendered, 'Dropped or duplicated worklet message')
    assert(Number.isSafeInteger(at) && at >= 0 && (repeats ? end - count === previous : at >= previous),
      'Overlapping audio blocks at frame ' + at)
    assert(Number.isSafeInteger(count) && count > 0 && end <= t.closed, 'Invalid audio block length')
    if (i || !t.startup) {
      if (!spans.length || at > previous) spans.push({start: at, offset, samples: 0})
      spans.at(-1).samples += count
    }
    previous = end
    rendered += count
  }
  assert.equal(rendered, t.samples, 'Raw audio length differs from the capture log')
  const cuts = t.states.filter(s => s.state !== 'running')
  cuts.push({frame: Infinity, anchor: t.anchors.length})
  const parts = []
  let first = 0, anchor = 0
  for (const cut of cuts) {
    assert(cut.frame >= first && cut.anchor >= anchor && cut.anchor <= t.anchors.length, 'Invalid suspension boundary')
    const anchors = t.anchors.slice(anchor, cut.anchor)
    for (const span of spans) {
      const start = Math.max(first, span.start)
      const samples = Math.min(cut.frame, span.start + span.samples) - start
      if (samples > 0) parts.push({start, samples, offset: span.offset + start - span.start, anchors})
    }
    first = cut.frame
    anchor = cut.anchor
  }
  return parts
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
    async stop({aborted = false} = {}) {
      assert(start && new URL(page.url()).origin === url.origin)
      await session.send('Page.stopScreencast')
      const {end, tracks} = await page.evaluate(() => window.__programme.end())
      session.off('Page.screencastFrame', frame)
      while (outstanding) await new Promise(r => setTimeout(r, 8))
      const doc = {start, end, viewport, marks, tracks, frames, peak, errors}
      if (aborted) doc.aborted = true
      const save = () => writeFile(join(dir, 'take.json'), JSON.stringify(doc, null, 1))
      await save()
      for (let i = 0; i < tracks.length; i++) {
        const t = tracks[i]
        const parts = []
        try {
          for (let at = 0; at < t.blocks; at += 32) {
            const data = await page.evaluate(([i, at]) => window.__programme.read(i, at), [i, at])
            parts.push(Buffer.from(data, 'base64'))
          }
        } catch (e) {
          t.error = e.message
        }
        const pcm = Buffer.concat(parts)
        await writeFile(join(dir, 'channel-' + i + '.s16le'), pcm)
        describeTrack(t, pcm)
      }
      // Leave every source channel and its timing log available even if a
      // different channel fails integrity checks.
      await save()
      for (const [i, t] of tracks.entries()) {
        try { trackParts(t) }
        catch (e) { errors.push('Track ' + i + ': ' + e.message) }
      }
      if (frames.length <= 2) errors.push('No continuous picture was captured')
      if (!tracks.some(t => t.samples > 0 && t.anchors.length > 0)) errors.push('No clocked audio was captured')
      if (errors.length) { await save(); throw Error(errors.join('\n')) }
      return doc
    }
  }
}
