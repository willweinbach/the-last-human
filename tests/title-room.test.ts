import assert from 'node:assert/strict'
import {test, type TestContext} from 'node:test'
import {readFileSync} from 'node:fs'
import {TitleRoom, titleMotion} from '../src/play/title-room.ts'

function setup(t: TestContext) {
  const vertical = {matches: false}, motion = {matches: false}, image = {complete: true}
  const window = new EventTarget()
  class Video {
    src = ''
    paused = true
    muted = false
    loop = false
    removed = false
    unloaded = false
    played = 0
    running = false
    onplaying?: () => void
    onerror?: () => void
    classList = {add: () => { this.running = true }}
    play() {
      this.played++
      this.paused = false
      return Promise.resolve()
    }
    pause() { this.paused = true }
    removeAttribute(name: string) { if (name === 'src') this.src = '' }
    load() { this.unloaded = !this.src }
    remove() { this.removed = true }
  }
  const videos: Video[] = []
  const poster = {
    querySelector(name: string) { return name === 'img' ? image : {media: 'orientation'} },
    append(v: Video) { videos.push(v) }
  }
  const document = Object.assign(new EventTarget(), {
    createElement(name: string) { assert.equal(name, 'video'); return new Video() },
    hidden: false
  })
  const matchMedia = (name: string) => name === 'orientation' ? vertical : motion
  for (const [key, value] of Object.entries({window, document, matchMedia})) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, {configurable: true, value})
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old)
      else Reflect.deleteProperty(globalThis, key)
    })
  }
  const room = new TitleRoom(poster as unknown as HTMLElement, 'wide', 'tall')
  return {room, videos, vertical, motion, image, document, window, Video}
}

test('the first image has priority over movement and a quick start needs no title movie', t => {
  const {room, videos, image} = setup(t)
  room.frame(1, false, false)
  room.frame(290, false, false)
  room.stop()
  assert.equal(videos.length, 0)
  image.complete = false
  room.frame(1200, false, false)
  room.frame(2400, false, false)
  assert.equal(videos.length, 0)
  image.complete = true
  room.frame(3000, false, false)
  const [v] = videos
  assert.equal(v.src, 'wide')
  assert(v.muted && v.loop && !v.running)
  v.onplaying!()
  room.frame(4000, false, false)
  assert(v.running)
  assert.equal(v.played, 1)
  room.stop()
  assert(v.paused && v.unloaded && v.removed)
})

test('the menu honors reduced motion, background tabs, settings and orientation changes', t => {
  const {room, videos, motion, vertical, document, window} = setup(t)
  motion.matches = true
  room.frame(1, false, false)
  room.frame(3000, false, false)
  assert.equal(videos.length, 0)
  motion.matches = false
  room.frame(3100, false, false)
  room.frame(3800, false, false)
  const [wide] = videos
  room.frame(3900, true, false)
  assert(wide.paused)
  room.frame(4000, false, false)
  assert(!wide.paused)
  document.hidden = true
  document.dispatchEvent(new Event('visibilitychange'))
  assert(wide.paused)
  document.hidden = false
  vertical.matches = true
  room.frame(5000, false, false)
  assert(wide.removed && wide.unloaded)
  room.frame(5800, false, false)
  assert.equal(videos[1].src, 'tall')
  room.frame(5900, false, true)
  assert(videos[1].removed && videos[1].unloaded)
  room.frame(6000, false, false)
  room.frame(6600, false, false)
  window.dispatchEvent(new Event('pagehide'))
  assert(videos[2].removed && videos[2].unloaded)
})

test('a blocked menu loop leaves the still in place without retrying every frame', t => {
  const {room, videos} = setup(t)
  room.frame(1, false, false)
  room.frame(500, false, false)
  videos[0].onerror!()
  assert(videos[0].removed)
  for (let i = 600; i < 10000; i += 50) room.frame(i, false, false)
  assert.equal(videos.length, 1)
  assert(titleMotion(false))
  assert(!titleMotion(true))
  assert(!titleMotion(false, {saveData: true}))
  for (const effectiveType of ['slow-2g', '2g', '3g']) assert(!titleMotion(false, {effectiveType}))
})

test('a rejected play request cannot remove the new camera or start an autoplay retry loop', async t => {
  const {room, videos, vertical, Video} = setup(t)
  let decline!: () => void
  Video.prototype.play = function () {
    this.paused = false
    return new Promise<void>((_, reject) => { decline = () => reject(new Error('Blocked')) })
  }
  room.frame(1, false, false)
  room.frame(500, false, false)
  const old = decline
  vertical.matches = true
  room.frame(600, false, false)
  room.frame(1100, false, false)
  old()
  await Promise.resolve()
  assert(videos[0].removed && !videos[1].removed)
  decline()
  await Promise.resolve()
  assert(videos[1].removed && videos[1].unloaded)
  room.frame(1200, false, false)
  room.frame(2100, false, false)
  assert.equal(videos.length, 2)
})

test('both menu shots have fast-start silent video, with a still for each camera', () => {
  for (const name of ['shift', 'shift-portrait']) {
    const movie = readFileSync(new URL('../src/play/' + name + '.mp4', import.meta.url))
    const image = readFileSync(new URL('../src/play/' + name + '.webp', import.meta.url))
    assert.equal(movie.toString('ascii', 4, 8), 'ftyp')
    const start = movie.indexOf('moov'), end = movie.indexOf('mdat')
    assert(start >= 0 && end > start)
    const metadata = movie.subarray(start, end)
    assert(metadata.includes('vide') && !metadata.includes('soun'))
    // The silent H.264 print has one video track. Check its sample count
    // and dimensions so a draft still cannot stand in for a camera roll.
    const sizes = metadata.indexOf('stsz')
    const avc = metadata.indexOf('avc1', metadata.indexOf('stsd'))
    assert(sizes > 0 && avc > 0)
    assert.equal(metadata.readUInt32BE(sizes + 12), 192)
    assert.deepEqual([metadata.readUInt16BE(avc + 28), metadata.readUInt16BE(avc + 30)],
      name === 'shift' ? [1920, 1080] : [1080, 1920])
    assert(movie.byteLength < 5 * 1024 ** 2)
    assert.equal(image.toString('ascii', 8, 12), 'WEBP')
    assert(image.byteLength < 300 * 1024)
  }
})
