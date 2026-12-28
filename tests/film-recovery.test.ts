import assert from 'node:assert/strict'
import {test, type TestContext} from 'node:test'
import {Film, filmMargin} from '../src/play/film.ts'
import {standard} from '../src/play/keyboard.ts'
import {controls} from '../src/play/view.ts'

function player(t: TestContext) {
  const source = Object.assign(new EventTarget(), {
    isConnected: true,
    dataset: {} as Record<string, string>,
    remove() { this.isConnected = false }
  })
  const control = Object.assign(new EventTarget(), {
    hidden: false, textContent: '', classList: {remove() {}, toggle() {}},
    style: {removeProperty() {}, setProperty() {}}, setAttribute() {}, getAttribute() { return null }
  })
  const media = Object.assign(new EventTarget(), {
    querySelector: (name: string) => name === 'source' ? source : null,
    textTracks: [Object.assign(new EventTarget(), {mode: 'disabled'})],
    videoWidth: 0, videoHeight: 0, currentTime: 0, paused: false,
    src: '', readyState: 0, error: null as {code: number} | null,
    canPlayType: (): string => 'probably',
    removeAttribute(name: string) { if (name === 'src') this.src = '' },
    play: async () => {}, pause() {}, load() {}, prepend() { source.isConnected = true }
  })
  const events: boolean[] = []
  const globals = {document: {querySelector: (css: string) => css === '#opening video' ? media : control}, addEventListener() {}}
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, {value, configurable: true})
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : Reflect.deleteProperty(globalThis, name))
  }
  const film = new Film(failed => events.push(failed))
  return {film, source, media, events}
}

test('an unavailable source gives one written briefing even if the player reports the same error twice', t => {
  const {film, source, media, events} = player(t)
  film.start()
  source.dispatchEvent(new Event('error'))
  media.dispatchEvent(new Event('error'))
  assert.deepEqual(events, [true])
  film.stop()
  film.start()
  media.dispatchEvent(new Event('ended'))
  assert.deepEqual(events, [true, false])
})

test('pause, denied autoplay and a deliberate skip never open the emergency briefing', async t => {
  const {film, media, events} = player(t)
  media.play = async () => { throw new DOMException('click to play', 'NotAllowedError') }
  film.start()
  await Promise.resolve()
  film.pause()
  assert.deepEqual(events, [])
  film.stop()
  media.dispatchEvent(new Event('error'))
  assert.deepEqual(events, [])
})

test('a decoder rejection without a media event still leaves the player in control', async t => {
  const {film, media, events} = player(t)
  media.play = async () => { throw new DOMException('cannot decode', 'NotSupportedError') }
  film.start()
  await Promise.resolve()
  assert.deepEqual(events, [true])
})

test('the written alternative carries the story, vote and cost of the switch before the shift begins', () => {
  for (const touch of [false, true]) {
    const guide = controls(touch, standard(), 'briefing')
    assert.match(guide, /Opening Film Unavailable/)
    assert.match(guide, /built three robots.*keep us safe.*people hurt each other.*shutting down the city/)
    assert.match(guide, /cut cell service.*June was nine.*got hurt.*called for help.*robots blocked her call.*saved a recording/)
    assert.match(guide, /No person got the call.*ambulance crew never heard her.*No ambulance came.*June died/)
    assert.match(guide, /boss hid the proof.*blocked June’s call/)
    assert.doesNotMatch(guide, /wrong way|bad map|drill|before the phones went dead/)
    assert.match(guide, /last human.*ten minutes.*cut power.*hospitals/)
    assert.match(guide, /Two no votes keep the power on/)
    assert.match(guide, /Each robot knows one digit.*Plant.*Ada’s digit.*Atlas’s.*Eve’s/)
    assert.match(guide, /pick it up and inspect it.*Radio under Files/)
    assert.doesNotMatch(guide, /Find Call 041|Send her the call/)
    assert.match(guide, /patient files.*copy of Eve/)
    assert.match(guide, /Ada.*send ambulances.*calls for help.*Atlas.*streets.*fastest way.*Eve.*remembers every call/)
    assert.match(guide, /Plant.*erase all three robots/)
    assert.match(guide, /files here.*capsule survives/)
    assert.match(guide, /10:00.*data-go="begin-shift">Begin Shift/)
    assert.doesNotMatch(controls(touch, standard()), /film unavailable|begin-shift/i)
  }
})

const hd = '/film/briefing-hd.mp4'
function compatible(t: TestContext) {
  const p = player(t)
  p.source.dataset.hd = hd
  p.source.dataset.openCaptions = '1280x720'
  const requests: string[] = []
  p.media.play = async () => { requests.push(p.media.src || 'master') }
  return {...p, requests}
}

test('normal viewing, pause and manual skip never start HD, even after a stale error', t => {
  const {film, media, events, requests} = compatible(t)
  film.start()
  film.pause()
  film.stop()
  media.error = {code: 3}
  media.dispatchEvent(new Event('error'))
  assert.deepEqual(requests, ['master'])
  assert.equal(media.src, '')
  assert.deepEqual(events, [])
})

test('an early decoder failure retries once with matching subtitles and restores the master on replay', t => {
  const {film, source, media, events, requests} = compatible(t)
  film.start()
  film.toggleTrack()
  media.error = {code: 3}
  media.dispatchEvent(new Event('error'))
  media.error = null
  source.dispatchEvent(new Event('error'))
  media.dispatchEvent(new Event('error'))
  media.videoWidth = 1920
  media.videoHeight = 1012
  media.dispatchEvent(new Event('loadedmetadata'))
  assert.equal(media.textTracks[0].mode, 'hidden')
  assert.equal(film.enabled, false)
  assert.deepEqual(requests, ['master', hd])
  assert.deepEqual(events, [])
  media.dispatchEvent(new Event('ended'))
  assert.deepEqual(events, [false])
  film.stop()
  assert.equal(media.src, '')
  film.start()
  assert.deepEqual(requests, ['master', hd, 'master'])
})

test('an unsupported source reported while paused waits for Play before requesting HD', t => {
  const {film, source, media, events, requests} = compatible(t)
  film.start()
  film.pause()
  source.dispatchEvent(new Event('error'))
  assert.equal(media.src, '')
  assert.deepEqual(requests, ['master'])
  film.play()
  assert.deepEqual(requests, ['master', hd])
  media.error = {code: 4}
  media.dispatchEvent(new Event('error'))
  source.dispatchEvent(new Event('error'))
  assert.deepEqual(events, [true])
  assert.deepEqual(requests, ['master', hd])
})

test('an unsupported play() promise can recover, but there is no retry loop', async t => {
  const {film, media, events, requests} = compatible(t)
  media.play = async () => {
    requests.push(media.src || 'master')
    throw new DOMException('Cannot play this source', 'NotSupportedError')
  }
  film.start()
  await Promise.resolve()
  await Promise.resolve()
  assert.deepEqual(requests, ['master', hd])
  assert.deepEqual(events, [true])
})

for (const reason of ['network', 'late', 'pilot', 'codec'] as const) {
  test('no second download for ' + reason + ' errors', t => {
    const {film, media, events, requests} = compatible(t)
    film.start()
    if (reason === 'late') {
      media.currentTime = 6
      media.dispatchEvent(new Event('timeupdate'))
      media.currentTime = 0
    }
    if (reason === 'pilot') {
      media.videoWidth = 1280
      media.videoHeight = 720
    }
    if (reason === 'codec') media.canPlayType = () => ''
    media.error = {code: reason === 'network' ? 2 : 3}
    media.dispatchEvent(new Event('error'))
    assert.deepEqual(events, [true])
    assert.deepEqual(requests, ['master'])
    assert.equal(media.src, '')
  })
}

test('HD includes 74 matte lines per side and preserves caption clearance on a 16:9 screen', () => {
  assert.equal(filmMargin(1920, 1012, 1920, 1012), 74)
  assert.equal(filmMargin(1280, 720, 1920, 1012), 72)
})

test('a late rejection from the original play promise cannot cancel HD or a deliberate skip', async t => {
  const {film, media, events, requests} = compatible(t)
  let reject!: (error: DOMException) => void
  media.play = () => {
    requests.push(media.src || 'master')
    return media.src ? Promise.resolve() : new Promise<void>((_, no) => { reject = no })
  }
  film.start()
  media.error = {code: 4}
  media.dispatchEvent(new Event('error'))
  reject(new DOMException('Invalid master', 'NotSupportedError'))
  await Promise.resolve()
  assert.deepEqual(requests, ['master', hd])
  assert.deepEqual(events, [])
  film.stop()
  media.dispatchEvent(new Event('error'))
  assert.deepEqual(events, [])
  assert.equal(media.src, '')
})
