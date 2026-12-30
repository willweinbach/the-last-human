import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync, gzipSync} from 'node:zlib'
import {MeshoptSimplifier} from 'meshoptimizer'
import sharp from 'sharp'
import {packCorners} from '../../shared/corner-light.ts'
import {lightPackage} from '../../shared/fixture-depth.ts'
import {LETTERS, STRIDE, TAPE, sheets, type LevelIndex} from '../../shared/level.ts'
import {plates, PRINT} from '../../shared/plates.ts'
import {sheetID, surfaceID} from '../../shared/surface-id.ts'
import {includeFinishes} from '../../src/scene/assets.ts'
import {phoneColor, phoneDetail, phoneMagic} from '../../src/scene/phone-pack.ts'
import {equalFaceData} from '../../src/scene/gpu.ts'
import {trayLight} from '../../src/scene/receipt.ts'
import {readScene} from '../../src/scene/stream.ts'
import {packScene} from './pack-scene.ts'

type Mesh = {level: LevelIndex, vertices: Uint8Array, indices: Uint32Array, corners: Uint8Array}

// Simplify static scenery offline, before an iPhone has to allocate any
// buffers. Keep actors, glass, decals and the topology of every instrument
// and light. Collision, navigation, triggers and poses come from the same
// level index. Each surviving vertex takes its own original baked sample.
export async function phoneMesh(source: Mesh) {
  await MeshoptSimplifier.ready
  const {level, vertices, indices, corners} = source
  const batches: LevelIndex['batches'] = []
  const candidates: Uint32Array[] = []
  const surviving = new Set<number>()
  const surface = (i: number) => surfaceID(vertices[i * STRIDE + 15], vertices[i * STRIDE + 30])
  const parts: {remap: Uint32Array, faces: Uint32Array}[] = []
  const pos = new Float32Array(vertices.buffer, vertices.byteOffset, vertices.length / 4)
  const paper = level.actors.find(a => a.spec.type === 'station' && a.spec.id === 'signature' && a.spec.part === 'paper')
  let nVerts = 0, nIndices = 0
  for (const b of level.batches) {
    const original = indices.slice(b.first, b.first + b.count)
    for (let i = 0; i < original.length; i++) {
      original[i] -= b.start
      if (original[i] >= b.vertices) throw Error('Triangle crosses a scene batch')
    }
    let faces: Uint32Array = original
    const [lo, hi] = b.bounds
    const tray = paper && b.room === paper.room && paper.p.every((p, k) => p >= lo[k] - .3 && p <= hi[k] + .3)
    if (b.mode === 'surface' && b.actor === undefined && !tray && original.length >= 60) {
      // Pruning a disconnected component can remove even a locked vertex.
      // Separate live faces first, so an indicator never disappears with a bolt.
      const detail = new Uint32Array(original.length)
      const lit = (i: number) => {
        const id = surface(b.start + i)
        return (id >= LETTERS && id <= TAPE) || (vertices[(b.start + i) * STRIDE + 30] & 31)
      }
      let count = 0
      for (let j = 0; j < original.length; j += 3) {
        if (!lit(original[j])) {
          detail[count++] = original[j]
          detail[count++] = original[j+1]
          detail[count++] = original[j+2]
        }
      }
      const positions = pos.subarray(b.start * 8, (b.start + b.vertices) * 8)
      if (count) {
        const [smaller] = MeshoptSimplifier.simplify(detail.subarray(0, count), positions, 8,
          3 * Math.ceil(count / 36), .036, ['ErrorAbsolute', 'Prune'])
        const kept = new Uint32Array(original.length)
        kept.set(smaller)
        let end = smaller.length
        for (let j = 0; j < original.length; j += 3) {
          if (lit(original[j])) {
            kept[end++] = original[j]
            kept[end++] = original[j+1]
            kept[end++] = original[j+2]
          }
        }
        faces = kept.subarray(0, end)
      }
    }
    candidates.push(faces)
    for (let j = 0; j < faces.length; j += 3) surviving.add(surface(b.start + faces[j]))
  }
  // Give a print or a finish that would be lost entirely its original
  // triangles back. Keep the batch manifest (and every actor index) stable.
  for (const [i, b] of level.batches.entries()) {
    const candidate = candidates[i]
    const kept = new Uint32Array(b.count)
    kept.set(candidate)
    let end = candidate.length
    for (let j = b.first; j < b.first + b.count; j += 3) {
      if (!surviving.has(surface(indices[j])))
        for (let v = 0; v < 3; v++) kept[end++] = indices[j+v] - b.start
    }
    if (!end) for (let j = 0; j < b.count; j++) kept[end++] = indices[b.first + j] - b.start
    const faces = kept.subarray(0, end)
    const [remap, count] = MeshoptSimplifier.compactMesh(faces)
    parts.push({remap, faces})
    batches.push({...b, start: nVerts, vertices: count, first: nIndices, count: faces.length})
    nVerts += count
    nIndices += faces.length
  }
  const out = {level: {...level, nVerts, nIndices, batches}, vertices: new Uint8Array(nVerts * STRIDE),
    corners: new Uint8Array(nVerts * 4), indices: new Uint32Array(nIndices)}
  for (const [i, {remap, faces}] of parts.entries()) {
    const a = level.batches[i], b = batches[i]
    for (let j = 0; j < remap.length; j++) {
      if (remap[j] === 0xffffffff) continue
      const from = a.start + j, to = b.start + remap[j]
      out.vertices.set(vertices.subarray(from * STRIDE, (from + 1) * STRIDE), to * STRIDE)
      out.corners.set(corners.subarray(from * 4, (from + 1) * 4), to * 4)
    }
    for (let j = 0; j < faces.length; j++) out.indices[b.first + j] = b.start + faces[j]
  }
  assert(equalFaceData(out.vertices, out.indices), 'Phone triangles cross a finish or circuit')
  return out
}

export function phoneArchive(entries: Map<string, Uint8Array>) {
  const directory = Buffer.from(JSON.stringify(Array.from(entries, ([path, data]) => [path, data.length])))
  const header = Buffer.alloc(8)
  header.writeUInt32LE(phoneMagic)
  header.writeUInt32LE(directory.length, 4)
  return Buffer.concat([header, directory, ...entries.values()])
}

// These are four independent fields, not translucent artwork. Avoid
// weighting RGB by the shadow/contact channel during minification.
async function halfField(path: string) {
  const {data, info: {width, height, channels}} = await sharp(path).raw().toBuffer({resolveWithObject: true})
  assert(channels === 4 && !(width % 2) && !(height % 2))
  const row = width * 4
  for (let y = 0, out = 0; y < data.length; y += row * 2) {
    for (let x = y; x < y + row; x += 8) {
      for (let k = x; k < x + 4; k++)
        data[out++] = (data[k] + data[k+4] + data[k+row] + data[k+row+4] + 2) >> 2
    }
  }
  return sharp(data.subarray(0, data.length / 4), {raw: {width: width / 2, height: height / 2, channels}})
    .webp({lossless: true, effort: 2}).toBuffer()
}

export async function phoneScene(root: string) {
  const local = (path: string) => join(root, path)
  const scene = await readScene(new Response(new Uint8Array(readFileSync(local('/site/kestrel.lh')))))
  const source = gunzipSync(readFileSync(local('/site/corners.lh')))
  const {level} = scene
  assert.equal(source.subarray(0, 8).toString('hex'), level.manifest)
  assert.equal(level.prints, plates.join(','))
  assert.equal(level.schema, sheets.join(','))
  const {corners, depth} = lightPackage(new Uint8Array(source.subarray(8)), level.nVerts, level.lamps.length)
  assert(depth)
  const mesh = await phoneMesh({...scene, corners})
  assert.deepEqual(trayLight(mesh), trayLight({...scene, corners}))
  const packed = await packScene(mesh.level, mesh.vertices, new Uint8Array(mesh.indices.buffer), true)
  const lighting = gzipSync(Buffer.concat([source.subarray(0, 8), packCorners(mesh.corners),
    source.subarray(8 + 4 + level.nVerts * 4)]))
  const items = new Map<string, Uint8Array>([['/site/kestrel.lh', packed], ['/site/corners.lh', lighting]])
  const used = new Set<number>()
  for (let j = 15; j < mesh.vertices.length; j += STRIDE) used.add(surfaceID(mesh.vertices[j], mesh.vertices[j + 15]))
  includeFinishes(used)
  const resize = (file: string, width: number, height = width) =>
    sharp(local(file)).resize(width, height, {fit: 'fill'}).webp({quality: 91, effort: 2}).toBuffer()
  items.set('/site/lettering.webp', await sharp(local('/site/lettering.webp')).resize(2048).webp({lossless: true}).toBuffer())
  for (const path of ['/site/irradiance-half.webp', '/site/gloss.webp']) items.set(path, await halfField(local(path)))
  items.set('/materials/forest.sky.webp', await resize('/materials/forest.sky.webp', 1280, 720))
  items.set('/instruments/studio.webp', await resize('/instruments/studio.webp', 640, 1080))
  const queue: [string, string, number][] = []
  sheets.forEach((name, i) => {
    if (!used.has(sheetID(i))) return
    for (const kind of ['color', 'detail']) {
      const path = '/materials/' + name + '.' + kind + '.webp'
      queue.push([path, path, kind === 'color' ? phoneColor : phoneDetail])
    }
  })
  plates.forEach((name, i) => {
    if (used.has(PRINT + i)) queue.push(['/plates/' + name + '.webp', '/surfaces/' + name + '/base.webp', phoneColor])
  })
  for (let i = 0; i < queue.length; i += 4) {
    const jobs = queue.slice(i, i + 4)
    const images = await Promise.all(jobs.map(([, source, size]) => resize(source, size)))
    jobs.forEach(([path], j) => items.set(path, images[j]))
  }
  const mb = (mesh.vertices.length + mesh.indices.byteLength + mesh.corners.length) / 1048576
  console.log('Phone scene:', mesh.level.nVerts, 'vertices,', Math.ceil(mb), 'MiB mesh,', items.size, 'entries')
  return phoneArchive(items)
}
