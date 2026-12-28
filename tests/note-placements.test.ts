import assert from 'node:assert/strict'
import {createReadStream, existsSync} from 'node:fs'
import {test} from 'node:test'
import {createGunzip} from 'node:zlib'
import type {LevelIndex} from '../shared/level.ts'
import {noteApproach, notePlacements} from '../shared/note-placements.ts'
import {Wayfinding} from '../shared/paths.ts'
import {locations, spawn} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {basis, heading, HEIGHT, Walking} from '../shared/walk.ts'
import {inReach, nearDiscovery, pickDiscovery} from '../src/play/aim.ts'

const building = new URL('../public/site/kestrel.lh', import.meta.url)

// The collision data is in the header. Leave the full vertex and index
// buffers compressed, and allow source-only checkouts to test aiming too.
async function readFloor() {
  const input = createReadStream(building)
  try {
    const chunks: Buffer[] = []
    let bytes = 0, end = 16
    for await (const chunk of input.pipe(createGunzip())) {
      chunks.push(chunk)
      bytes += chunk.length
      if (bytes < end) continue
      const data = Buffer.concat(chunks)
      end = 16 + data.readUInt32LE(4)
      if (bytes >= end) return (JSON.parse(data.toString('utf8', 16, end)) as LevelIndex).solids
    }
    throw Error('Incomplete site header')
  } finally {
    input.destroy()
  }
}

test('each room has a readable note in reach at eye level, clear of other interactions', async () => {
  const story = newIncident(41)
  const walk = new Walking(existsSync(building) ? await readFloor() : [])
  const field = new Wayfinding(walk)
  for (const room of locations) {
    const {p, height} = notePlacements[room]
    const [x, z] = noteApproach[room]
    const path = field.plan([spawn.x, spawn.z], [x, z], story.gates)
    assert.deepEqual(path.at(-1), [x, z], room)
    assert.ok(walk.clear(x, z), room)
    walk.set(x, z, heading(p[0] - x, p[2] - z))
    assert.equal(walk.room, room)
    assert.ok(Math.abs(p[1] - HEIGHT) < height / 2, room)
    for (const touch of [false, true]) {
      assert.equal(inReach(story, walk, touch), undefined, room)
      assert.equal(nearDiscovery(story, walk, touch), room)
      assert.equal(pickDiscovery(walk, story, basis(walk.yaw), touch), room)
    }
    walk.yaw += Math.PI
    assert.notEqual(nearDiscovery(story, walk, true, room), room)
  }
})
