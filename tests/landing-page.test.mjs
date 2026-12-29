import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'

const root = new URL('../', import.meta.url)
const read = (file) => readFileSync(new URL(file, root), 'utf8')
const page = read('landing.html')
const code = ['main', 'stage', 'audio', 'shaders'].map((f) => read('src/landing/' + f + '.ts'))

test('Play is an ordinary link to the game in the first HTML', () => {
  assert.match(page, /<a id="play" href="\/index\.html">/)
  assert.doesNotMatch(page, /<(video|audio)\b|autoplay/)
})

test('the landing page never asks for a microphone or camera and ships no film', () => {
  for (const source of [page, ...code]) assert.doesNotMatch(source, /getUserMedia|\.mp4/)
})

test('every layer of the scene exists and stays light', () => {
  const layers = [...code[1].matchAll(/'\.\/art\/([\w-]+\.webp)'/g)].map((m) => m[1])
  assert.equal(layers.length, 9)
  let total = 0
  for (const name of layers) {
    const file = new URL('src/landing/art/' + name, root)
    assert(existsSync(file), name)
    total += statSync(file).size
  }
  assert(total < 1_100_000, 'Layers weigh ' + total)
})
