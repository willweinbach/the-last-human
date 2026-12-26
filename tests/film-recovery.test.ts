import assert from 'node:assert/strict'
import {test, type TestContext} from 'node:test'
import {Film} from '../src/play/film.ts'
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
    style: {removeProperty() {}, setProperty() {}}, setAttribute() {}
  })
  const media = Object.assign(new EventTarget(), {
    querySelector: (name: string) => name === 'source' ? source : null,
    textTracks: [], videoWidth: 0, videoHeight: 0, currentTime: 0, paused: false,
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
    assert.match(guide, /Opening film unavailable/)
    assert.match(guide, /last human.*drill.*June.*ambulance.*dawn/)
    assert.match(guide, /ten minutes.*two.*patient files.*copy of Eve/)
    assert.match(guide, /Ada.*emergency calls.*Atlas.*audited.*Eve.*memory.*stay/)
    assert.match(guide, /Plant.*three agents.*local archive.*capsule survives/)
    assert.match(guide, /10:00.*data-go="begin-shift">Begin shift/)
    assert.doesNotMatch(controls(touch, standard()), /film unavailable|begin-shift/)
  }
})
