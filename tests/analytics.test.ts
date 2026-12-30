import assert from 'node:assert/strict'
import {test, type TestContext} from 'node:test'
import {enableAnalytics, publicPage} from '../src/analytics.ts'
import {GameAnalytics} from '../src/play/game-analytics.ts'
import {newIncident} from '../shared/story/core.ts'
import {Radio} from '../src/radio/index.ts'

const site = 'https://stoptheblackout.com'

test('analytics stays on the two production sites and honors browser privacy signals', () => {
  for (const origin of [site, 'https://the-last-human-sage.vercel.app']) {
    for (const path of ['/', '/index.html', '/landing.html']) {
      const url = new URL(origin + path + '?seed=41&token=sensitive#notes')
      assert.equal(publicPage(url, {}), path === '/landing.html' ? path : '/')
      assert.equal(publicPage(url, {globalPrivacyControl: true}), undefined)
      assert.equal(publicPage(url, {doNotTrack: '1'}), undefined)
    }
    assert.equal(publicPage(new URL(origin + '/unlisted'), {}), undefined)
  }
  for (const origin of ['http://localhost:4177', 'http://127.0.0.1:8123', 'file://',
    'http://stoptheblackout.com', 'https://stoptheblackout.com.local', 'https://preview.vercel.app']) {
    assert.equal(publicPage(new URL(origin + '/'), {}), undefined)
  }
})

function stub(t: TestContext, key: string, value: unknown) {
  const before = Object.getOwnPropertyDescriptor(globalThis, key)
  Object.defineProperty(globalThis, key, {configurable: true, value})
  t.after(() => {
    if (before) Object.defineProperty(globalThis, key, before)
    else Reflect.deleteProperty(globalThis, key)
  })
}

test('SDK queues one explicit pageview and redacts query and fragment for events and views', t => {
  const location = new URL(site + '/index.html?seed=147&private=test#notes')
  const win: {location: URL; va?: () => void; vaq?: [string, unknown][]} = {location}
  const scripts: {src: string; dataset: Record<string, string>}[] = []
  stub(t, 'window', win)
  stub(t, 'navigator', {})
  stub(t, 'document', {
    createElement: () => ({dataset: {}}),
    head: {querySelector: () => null, appendChild: (script: typeof scripts[number]) => scripts.push(script)}
  })
  const send = enableAnalytics()
  assert(send)
  assert.equal(scripts.length, 1)
  assert.equal(scripts[0].src, '/_vercel/insights/script.js')
  assert.equal(scripts[0].dataset.disableAutoTrack, '1')
  assert.deepEqual(win.vaq?.map(([type]) => type), ['beforeSend', 'pageview'])
  assert.deepEqual(win.vaq?.[1][1], {path: '/', route: '/'})
  const redact = win.vaq?.[0][1] as (e: unknown) => unknown
  for (const type of ['event', 'pageview']) {
    assert.deepEqual(redact({type, url: location.href}), {type, url: site + '/'})
  }
  send('Landing play')
  assert.equal(win.vaq?.at(-1)?.[0], 'event')
  assert.doesNotMatch(JSON.stringify(win.vaq), /private|seed|notes|147/)
  win.va = () => { throw new Error('Blocked') }
  assert.doesNotThrow(() => send('First discovery'))
  assert.equal(enableAnalytics(), undefined)
})

test('local and opted-out games do not load the collection script', t => {
  let inspections = 0
  const location = new URL('http://localhost:4177/')
  const nav = {globalPrivacyControl: false}
  stub(t, 'window', {location})
  stub(t, 'navigator', nav)
  stub(t, 'document', {get head() { inspections++; return undefined }})
  assert.equal(enableAnalytics(), undefined)
  location.href = site
  nav.globalPrivacyControl = true
  assert.equal(enableAnalytics(), undefined)
  assert.equal(inspections, 0)
})

function collect() {
  const events: [string, unknown][] = []
  const metrics = new GameAnalytics((name, data) => events.push([name, data]))
  return {events, metrics, names: () => events.map(e => e[0])}
}

test('radio only reports the first applied player turn, never the prompt, cue or transcript', async t => {
  const {metrics, events, names} = collect()
  const story = newIncident(725746)
  const radio = new Radio(story, {audible: false, onPlayerTurn: (id, via) => metrics.contact(id, via)})
  t.after(() => radio.dispose())
  metrics.request('begin')
  await radio.enable()
  metrics.ready(false, false, false)
  radio.tune('ada')
  assert(!radio.send('    '))
  assert.deepEqual(names(), ['Shift requested', 'Shift started'])
  assert(radio.send('I need an ambulance. My name is Dana.'))
  assert(radio.send('Please help me now.'))
  metrics.contact('eve', 'voice')
  assert.deepEqual(events.slice(2), [['First conversation', {agent: 'ada', input: 'text'}]])
  assert.doesNotMatch(JSON.stringify(events), /Dana|ambulance|help|725746|story|words|voice/)
})

test('restoring, retrying and returning from a report cannot double count progress', () => {
  const {metrics, events, names} = collect()
  metrics.request('resume')
  metrics.loadFailed(false)
  metrics.ready(true, true, true)
  metrics.ready(false, false, false)
  metrics.contact('atlas', 'voice')
  metrics.vote('eve')
  metrics.discovery()
  metrics.end('released', 600)
  metrics.end('released', 600)
  metrics.quit(600)
  assert.deepEqual(names(), ['Shift requested', 'Load failed', 'Shift resumed', 'Shift ended'])
  assert.deepEqual(events.at(-1)?.[1], {outcome: 'blackout', method: 'timeout', elapsed: '10m', contacted: true})
  metrics.request('replay')
  metrics.ready(false, false, false)
  metrics.contact('atlas', 'voice')
  metrics.vote('atlas')
  metrics.vote('ada')
  metrics.discovery()
  metrics.discovery()
  metrics.end('isolated', 111)
  assert.deepEqual(names().slice(4), ['Shift requested', 'Shift started', 'First conversation',
    'First no vote', 'First discovery', 'Shift ended'])
  assert.deepEqual(events.at(-1)?.[1], {outcome: 'daybreak', method: 'two_votes', elapsed: '1-3m', contacted: true})
  metrics.request('new_case')
  metrics.ready(false, false, false)
  metrics.end('shutdown', 420)
  assert.deepEqual(events.at(-1)?.[1], {outcome: 'daybreak', method: 'switch', elapsed: '5-10m', contacted: false})
})

test('explicit quit is separate from finishing and an interrupted load', () => {
  const {metrics, names} = collect()
  metrics.request('begin')
  metrics.loadFailed(false)
  metrics.quit(0)
  metrics.ready(false, false, false)
  metrics.loadFailed(true)
  metrics.quit(77)
  metrics.quit(77)
  metrics.end('released', 600)
  assert.deepEqual(names(), ['Shift requested', 'Load failed', 'Shift started', 'Load failed', 'Shift quit'])
})

test('rebuffering, pause, failure, bypass and replay are distinct from natural film completion', () => {
  const {metrics, events, names} = collect()
  metrics.openFilm('first-call', false)
  metrics.playing()
  metrics.playing()
  metrics.closeFilm('completed', 30)
  metrics.closeFilm('failed', 0)
  metrics.playing()
  metrics.bypass('daybreak')
  metrics.openFilm('daybreak', true)
  metrics.playing()
  metrics.closeFilm('skipped', 6.7)
  metrics.openFilm('blackout', false)
  metrics.closeFilm('failed', 0)
  metrics.openFilm('blackout', true)
  metrics.closeFilm('skipped', 0)
  assert.deepEqual(names(), ['Film started', 'Film completed', 'Film bypassed', 'Film started',
    'Film skipped', 'Film failed', 'Film skipped'])
  assert.deepEqual(events[4][1], {film: 'daybreak', replay: true, at: '5-15s'})
  assert.deepEqual(events[6][1], {film: 'blackout', replay: true, at: 'before_start'})
})
