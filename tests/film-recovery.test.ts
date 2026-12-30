import assert from 'node:assert/strict'
import {test, type TestContext} from 'node:test'
import {endingFilm, Film, filmMargin} from '../src/play/film.ts'
import {defaults} from '../src/play/preferences.ts'
import {standard} from '../src/play/keyboard.ts'
import {controls} from '../src/play/view.ts'

function player(t: TestContext) {
  class SourceStub extends EventTarget {
    isConnected = true
    dataset: Record<string, string> = {}
    src: string
    constructor(src: string) { super(); this.src = src }
    remove() { this.isConnected = false }
    cloneNode() { return Object.assign(new SourceStub(this.src), {dataset: {...this.dataset}}) }
  }
  const source = new SourceStub('/film/first-call.mp4')
  const controlSource = {current: source}
  class ElementStub extends EventTarget {
    name: string
    constructor(name: string) { super(); this.name = name }
    children: ElementStub[] = []
    append(...children: ElementStub[]) { this.children.push(...children) }
    querySelector(selector: string) { return this.children.find(child => child.name === selector) }
    hidden = false
    textContent = ''
    classList = {remove() {}, toggle() {}}
    style = {removeProperty() {}, setProperty() {}}
    attributes = new Map<string, string>()
    setAttribute(key: string, value: string) { this.attributes.set(key, value) }
    getAttribute(key: string) { return this.attributes.get(key) ?? null }
  }
  const element = (name: string) => new ElementStub(name)
  const control = element('opening'), cc = element('button'), subtitles = element('translation')
  class TrackStub extends EventTarget {
    src: string
    constructor(src = '/film/first-call.vtt') { super(); this.src = src }
    remove() {}
    LOADING = 1
    readyState = 0
    replacement?: TrackStub
    cloneNode() { return new TrackStub(this.src) }
    replaceWith(next: TrackStub) { this.replacement = next }
  }
  const track = new TrackStub()
  const transcript = Object.assign(new EventTarget(), {mode: 'disabled', cues: [] as {text: string}[]})
  const media = Object.assign(new EventTarget(), {
    currentTrack: track,
    append(newSource: SourceStub, newTrack: TrackStub) { controlSource.current = newSource; this.currentTrack = newTrack },
    querySelector(name: string) { return name === 'source' ? controlSource.current : this.currentTrack },
    textTracks: [transcript],
    videoWidth: 0, videoHeight: 0, currentTime: 0, paused: false,
    src: '', readyState: 0, networkState: 0, NETWORK_NO_SOURCE: 3, error: null as {code: number} | null,
    canPlayType: (): string => 'probably',
    removeAttribute(name: string) { if (name === 'src') this.src = '' },
    play: async () => {}, pause() {}, load() {}, prepend() { source.isConnected = true }
  })
  const events: boolean[] = []
  const globals = {document: {
    createElement: element,
    querySelector: (css: string) => css.startsWith('#film-') ? {content: {
      querySelector: (name: string) => name === 'source' ?
        Object.assign(new SourceStub('/film/' + css.slice(6) + '.mp4'), {dataset: {hd: '/film/' + css.slice(6) + '-hd.mp4'}}) :
        new TrackStub('/film/' + css.slice(6) + '.vtt')
    }} : css === '#opening video' ? media : css === '#translation' ? subtitles :
      css === '[data-go="cc"]' ? cc : control
  }, addEventListener() {}}
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, {value, configurable: true})
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : Reflect.deleteProperty(globalThis, name))
  }
  const film = new Film(failed => events.push(failed))
  const help = () => control.querySelector('div')
  return {film, source, media, events, track, transcript, cc, help, control, controlSource}
}

test('the two ways to keep the grid online share a future, and a release goes dark', () => {
  assert.equal(endingFilm('isolated'), 'daybreak')
  assert.equal(endingFilm('shutdown'), 'daybreak')
  assert.equal(endingFilm('released'), 'blackout')
})

test('the playhead follows the media clock between timeupdate events and ignores a stopped reel', t => {
  const {film, media} = player(t)
  for (const id of ['first-call', 'daybreak', 'blackout'] as const) {
    film.start(id)
    Object.assign(media, {duration: 30, currentTime: 7.5})
    film.updateProgress()
    assert.equal(film.progress.value, .25)
    media.currentTime += 1 / 24
    film.updateProgress()
    assert.equal(film.progress.value, media.currentTime / 30)
    Object.assign(media, {duration: NaN, currentTime: 0})
    film.updateProgress()
    assert.equal(film.progress.value, (7.5 + 1 / 24) / 30)
    film.stop()
    Object.assign(media, {duration: 30, currentTime: 12})
    media.dispatchEvent(new Event('timeupdate'))
    film.updateProgress()
    assert.equal(film.progress.value, 0)
    assert.equal(film.time.textContent, '')
  }
})

test('changing the film changes picture and captions together and ignores stale errors', t => {
  const {film, media, events, control, controlSource, cc} = player(t)
  const previous: Array<{source: EventTarget; track: EventTarget}> = []
  for (const name of ['first-call', 'daybreak', 'blackout', 'first-call'] as const) {
    film.start(name)
    assert.equal(control.getAttribute('aria-label') ?? 'Opening film', name === 'first-call' ? 'Opening film' : 'Ending film')
    assert.equal(controlSource.current.src, '/film/' + name + '.mp4')
    assert.equal(media.currentTrack.src, '/film/' + name + '.vtt')
    for (const {source, track} of previous) {
      source.dispatchEvent(new Event('error'))
      track.dispatchEvent(new Event('error'))
    }
    assert.equal(cc.getAttribute('aria-disabled'), 'false')
    previous.push({source: controlSource.current, track: media.currentTrack})
    media.dispatchEvent(new Event('ended'))
    film.stop()
  }
  assert.deepEqual(events, [false, false, false, false])
})

test('an ending can retry the smaller print and offers the case report on caption failure', t => {
  const {film, media, events, controlSource, help} = player(t)
  film.start('blackout')
  controlSource.current.dispatchEvent(new Event('error'))
  assert.equal(media.src, '/film/blackout-hd.mp4')
  media.currentTrack.dispatchEvent(new Event('error'))
  const button = help()?.querySelector('button')
  assert.equal(button?.textContent, 'View Report')
  button?.dispatchEvent(new Event('click'))
  media.dispatchEvent(new Event('ended'))
  assert.deepEqual(events, [true])
})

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
    assert.match(guide, /cut cell service.*June was nine.*got hurt.*called for help.*I’m upstairs.*can’t move my leg.*send an ambulance/)
    assert.match(guide, /robots blocked her call.*saved a recording.*ambulance was two blocks away.*crew never heard her.*No ambulance came.*June died waiting/)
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

test('a failed preload before Begin Shift reselects the source so HD recovery still runs', t => {
  const {film, media, source, requests, events} = compatible(t)
  const loads = t.mock.method(media, 'load')
  media.networkState = media.NETWORK_NO_SOURCE
  source.dispatchEvent(new Event('error'))
  assert.deepEqual(requests, [])
  film.start()
  assert.equal(loads.mock.callCount(), 1)
  source.dispatchEvent(new Event('error'))
  assert.deepEqual(requests, ['master', hd])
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
  assert.equal(filmMargin(2560, 1350, 2560, 1350), 99)
  assert.equal(filmMargin(1920, 1012, 1920, 1012), 74)
  assert.equal(filmMargin(1280, 720, 1920, 1012), 72)
  assert.equal(filmMargin(1280, 720, 1280, 676), 72)
})

test('a silent film defaults to captions but still respects a deliberate toggle', t => {
  const {film} = player(t)
  for (const settings of [{muted: true}, {master: 0}, {master: 0.8}]) {
    film.configure({...defaults, captions: false, ...settings})
    film.start()
    const silent = !!settings.muted || settings.master === 0
    assert.equal(film.enabled, silent)
    film.toggleTrack()
    assert.equal(film.enabled, !silent)
    film.stop()
  }
})

for (const event of ['error', 'load']) {
  test('a caption ' + event + ' with no cues offers a written alternative and can recover on replay', t => {
    const {film, track, transcript, cc, help, events} = player(t)
    film.start()
    track.dispatchEvent(new Event(event))
    film.toggleTrack()
    assert.equal(cc.getAttribute('aria-pressed'), 'false')
    assert.equal(cc.getAttribute('aria-disabled'), 'true')
    assert.equal(help()?.querySelector('span')?.textContent, 'Subtitles unavailable.')
    assert.deepEqual(events, [])
    help()?.querySelector('button')?.dispatchEvent(new Event('click'))
    assert.deepEqual(events, [true])
    film.stop()
    film.start()
    transcript.cues.push({text: 'I need an ambulance.'})
    assert.ok(track.replacement)
    track.replacement.dispatchEvent(new Event('load'))
    assert.equal(cc.getAttribute('aria-disabled'), 'false')
    assert.equal(cc.getAttribute('aria-pressed'), 'true')
    assert.equal(help()?.hidden, true)
    assert.equal(track.replacement.src, '/film/first-call.vtt')
  })
}

test('only a sustained wait offers a briefing, and the offer clears on play, pause or skip', t => {
  t.mock.timers.enable({apis: ['setTimeout']})
  const {film, media, help, events} = player(t)
  film.start()
  media.dispatchEvent(new Event('waiting'))
  t.mock.timers.tick(500)
  media.dispatchEvent(new Event('playing'))
  t.mock.timers.tick(2000)
  assert.equal(help(), undefined)
  for (const resume of [() => media.dispatchEvent(new Event('playing')), () => film.pause(), () => film.stop()]) {
    media.dispatchEvent(new Event('waiting'))
    t.mock.timers.tick(1600)
    assert.equal(help()?.hidden, false)
    assert.equal(help()?.querySelector('span')?.textContent, 'Loading film…')
    resume()
    assert.equal(help()?.hidden, true)
  }
  assert.deepEqual(events, [])
})

test('HD waits on its first decoded frame if the subtitle response is still outstanding', t => {
  t.mock.timers.enable({apis: ['setTimeout']})
  const {film, source, media, track, transcript, help, requests} = compatible(t)
  const pause = t.mock.method(media, 'pause')
  track.readyState = track.LOADING
  film.start()
  source.dispatchEvent(new Event('error'))
  media.readyState = 2
  media.dispatchEvent(new Event('waiting'))
  media.dispatchEvent(new Event('loadeddata'))
  t.mock.timers.tick(3500)
  assert.equal(pause.mock.callCount(), 1)
  assert.equal(help()?.querySelector('span')?.textContent, 'Loading subtitles…')
  assert.deepEqual(requests, ['master', hd])
  track.readyState = 2
  transcript.cues.push({text: 'We built three robots to save lives.'})
  track.dispatchEvent(new Event('load'))
  media.dispatchEvent(new Event('playing'))
  assert.equal(help()?.hidden, true)
  assert.deepEqual(requests, ['master', hd, hd])
  assert.equal(pause.mock.callCount(), 1)
})

for (const action of ['wait', 'continue', 'blur', 'skip']) {
  test('a delayed subtitle track honors the viewer’s choice to ' + action, t => {
    const {film, media, track, transcript, help, requests} = compatible(t)
    const pause = t.mock.method(media, 'pause')
    track.readyState = track.LOADING
    film.start()
    media.dispatchEvent(new Event('playing'))
    assert.equal(pause.mock.callCount(), 1)
    assert.equal(help()?.querySelector('span')?.textContent, 'Loading subtitles…')
    if (action === 'continue') {
      film.play()
      media.dispatchEvent(new Event('playing'))
      assert.equal(pause.mock.callCount(), 1)
      assert.equal(help()?.hidden, true)
    } else if (action === 'blur') film.pause()
    else if (action === 'skip') film.stop()
    track.readyState = 2
    transcript.cues.push({text: 'We built three robots to save lives.'})
    track.dispatchEvent(new Event('load'))
    assert.equal(help()?.hidden, true)
    assert.deepEqual(requests, action === 'wait' || action === 'continue' ? ['master', 'master'] : ['master'])
  })
}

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
