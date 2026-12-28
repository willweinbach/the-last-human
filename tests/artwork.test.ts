import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sheets} from '../shared/library.ts'
import {plates} from '../shared/plates.ts'
import {productionSource, sourceReference} from '../tools/source-registry.ts'

test('the source checks use the active artwork for every resident material and plate', () => {
  const materials = JSON.parse(readFileSync('design/materials.json', 'utf8')).surfaces
  const prints = JSON.parse(readFileSync('design/plates.json', 'utf8')).plates
  const ids = (rows: {id: string}[]) => rows.map(row => row.id).sort()
  assert.deepEqual(ids(materials), [...sheets].sort())
  assert.deepEqual(ids(prints), [...plates].sort())
  const active = []
  for (const {id, sourceDigest, width, height, renderer} of [...materials, ...prints]) {
    const source = productionSource(id)
    assert(source, id)
    assert.deepEqual([source.sourceDigest, source.width, source.height], [sourceDigest, width, height], id)
    const record = sourceReference(id, sourceDigest, width, height)
    assert(record.verified4K, id)
    if ('renderer' in record) {
      active.push(id)
      assert.equal(record.renderer, renderer)
      assert.throws(() => sourceReference(id, '0'.repeat(64), width, height), /Unverified artwork/)
    }
  }
  assert.deepEqual(active.sort(), ['bayPerforated', 'consentForm', 'longNote', 'order041', 'oxideWind'])
})
