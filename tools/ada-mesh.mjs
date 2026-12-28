/** Rebuild the title sculpture from the game root with node tools/ada-mesh.mjs. */
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { execFile } from 'node:child_process'
import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { promisify } from 'node:util'
import assert from 'node:assert/strict'

const work = '.local/ada-export/'
const baseStride = 20
const bytes = view => new Uint8Array(view.buffer, view.byteOffset, view.byteLength)

async function blender(scene, ...args) {
  const { stdout } = await promisify(execFile)('blender', [
    '-b', '--factory-startup', '--disable-autoexec', ...scene,
    '-t', args.includes('--light') ? '1' : '4', '--python-exit-code', '1',
    '-P', 'tools/ada-mesh.py', '--', ...args
  ])
  console.log(stdout.trim())
}

function optimize() {
  const stride = baseStride
  const source = readFileSync(work + 'vertices')
  const stream = readFileSync(work + 'indices')
  const indices = new Uint32Array(stream.buffer, stream.byteOffset, stream.length / 4)
  const count = source.length / stride
  const positions = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    for (let axis = 0; axis < 3; axis++) {
      positions[3 * i + axis] = source.readInt16LE(i * stride + 2 * axis) / 4096
      normals[3 * i + axis] = source.readInt8(i * stride + 8 + axis) / 127
    }
  }
  // Quantization occasionally puts touching wires at identical coordinates.
  // Keep them independent through simplification, preserving cable phase and IDs.
  const remapped = MeshoptSimplifier.generatePositionRemap(positions, 3)
  const locked = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    const a = i * stride, b = remapped[i] * stride
    if (source[a + 19] !== source[b + 19] || source[a + 7] !== source[b + 7]) {
      locked[i] = locked[remapped[i]] = 1
    }
  }
  const [triangles, error] = MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, normals, 3,
    [.012, .012, .012], locked, 465000 * 3, .001, ['PreserveFolds'])
  const [remap, size] = MeshoptEncoder.reorderMesh(triangles, true, false)
  const packed = Buffer.alloc(size * stride)
  for (let i = 0; i < count; i++) {
    if (remap[i] !== 0xffffffff) source.copy(packed, remap[i] * stride, i * stride, (i + 1) * stride)
  }
  console.log({ vertices: size, triangles: triangles.length / 3, error })
  writeFileSync(work + 'optimized', packed)
  writeFileSync(work + 'triangles', bytes(triangles))
}

function encode() {
  const base = readFileSync(work + 'optimized')
  const indices = readFileSync(work + 'triangles')
  const vertexCount = base.length / baseStride
  const lights = [0, 1, 2, 3].map(channel => readFileSync(work + 'light-' + channel))
  for (const light of lights) {
    assert.equal(light.length, vertexCount)
    assert(light.includes(0) && light.includes(255))
  }
  // ADA2 appends four UNORM8 visibilities to the original 20-byte vertex.
  const stride = baseStride + lights.length
  const packed = Buffer.alloc(vertexCount * stride)
  for (let i = 0; i < vertexCount; i++) {
    base.copy(packed, i * stride, i * baseStride, (i + 1) * baseStride)
    for (let c = 0; c < lights.length; c++) packed[i * stride + baseStride + c] = lights[c][i]
  }
  const indexCount = indices.length / 4
  const vertices = MeshoptEncoder.encodeVertexBufferLevel(packed, vertexCount, stride, 3)
  const triangles = MeshoptEncoder.encodeIndexBuffer(indices, indexCount, 4)

  // Verify the quantized data, especially that each cable retains its own surface identity.
  const decoded = Buffer.alloc(packed.length)
  const order = new Uint32Array(indexCount)
  MeshoptDecoder.decodeVertexBuffer(decoded, vertexCount, stride, vertices)
  MeshoptDecoder.decodeIndexBuffer(bytes(order), indexCount, 4, triangles)
  assert(packed.equals(decoded))
  let rimCount = 0
  for (let i = 0; i < packed.length; i += stride) {
    const length = Math.hypot(decoded.readInt8(i + 8), decoded.readInt8(i + 9), decoded.readInt8(i + 10))
    assert(Math.abs(length - 127) < 1)
    if (decoded[i + 7] !== 0) assert.equal(decoded[i + 18], 0)
    else if (decoded[i + 18] === 255) rimCount++
  }
  assert(rimCount > 0)
  for (let j = 0; j < indexCount; j += 3) {
    const first = order[j] * stride
    assert(decoded[first + 6] <= 5 && decoded[first + 7] <= 7)
    for (let k = 1; k < 3; k++) {
      const other = order[j + k] * stride
      assert.equal(decoded.readUInt16LE(first + 6), decoded.readUInt16LE(other + 6))
      assert.equal(decoded[first + 19], decoded[other + 19])
    }
  }
  const header = bytes(new Uint32Array([0x32414441, vertexCount, indexCount, vertices.length]))
  writeFileSync(work + 'ada.bin', Buffer.concat([header, vertices, triangles]))
  renameSync(work + 'ada.bin', 'src/play/ada.bin')
  console.log('Ada mesh bytes', header.length + vertices.length + triangles.length)
}

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
await blender(['Cinema/Ada.blend'])
optimize()
await blender([], '--visibility')
// One single-threaded BVH bake per emitter.
await Promise.all([0, 1, 2, 3].map(channel => blender([], '--light', String(channel))))
encode()
