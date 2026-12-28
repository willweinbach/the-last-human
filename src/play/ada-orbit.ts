import {Matrix4, PerspectiveCamera} from 'three'
import {MeshoptDecoder} from 'meshoptimizer/decoder'
import {Program, Target} from '../scene/gpu.ts'
import {fetchLocal, handle, required} from '../scene/assets.ts'
import fullscreen from '../scene/full.vert?raw'
import sculpture from './ada.bin?url'
import vertex from './ada.vert?raw'
import fragment from './ada.frag?raw'
import interference from './ada-signal.frag?raw'

const stride = 24

// Packed by tools/ada-mesh.mjs from Cinema/Ada.blend.
async function readAda(signal: AbortSignal) {
  const response = await fetchLocal(sculpture, signal)
  const data = new Uint8Array(await response.arrayBuffer())
  const [magic, vertices, count, compressed] = new Uint32Array(data.buffer, 0, 4)
  if (magic !== 0x32414441 || !vertices || vertices > 1_000_000 || !count || count > 3_000_000 || count % 3 || compressed + 16 >= data.length)
    throw Error('Invalid Ada sculpture')
  await MeshoptDecoder.ready
  signal.throwIfAborted()
  const points = new Uint8Array(vertices * stride)
  const indices = new Uint8Array(count * 4)
  MeshoptDecoder.decodeVertexBuffer(points, vertices, stride, data.subarray(16, 16 + compressed))
  MeshoptDecoder.decodeIndexBuffer(indices, count, 4, data.subarray(16 + compressed))
  return {points, indices, count}
}

async function loadMap(name: string, signal: AbortSignal) {
  const response = await fetchLocal('/materials/' + name + '.color.webp', signal)
  return createImageBitmap(await response.blob(), {colorSpaceConversion: 'none'})
}

function studio(canvas: HTMLCanvasElement, mesh: Awaited<ReturnType<typeof readAda>>, maps: ImageBitmap[]) {
  const gl = required(canvas.getContext('webgl2', {alpha: false, antialias: false, depth: false}), 'title graphics')
  const poster = canvas.parentElement!
  const signal = new Program(gl, fullscreen, interference)
  const program = new Program(gl, vertex, fragment).bind()
  const points = required(gl.createBuffer(), 'Ada vertices')
  const faces = required(gl.createBuffer(), 'Ada faces')
  gl.bindBuffer(gl.ARRAY_BUFFER, points)
  gl.bufferData(gl.ARRAY_BUFFER, mesh.points, gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW)
  function attribute(id: number, size: number, type: GLenum, offset: number, normalize = false) {
    gl.enableVertexAttribArray(id)
    gl.vertexAttribPointer(id, size, type, normalize, stride, offset)
  }
  attribute(0, 3, gl.SHORT, 0)
  attribute(1, 2, gl.UNSIGNED_BYTE, 6)
  attribute(2, 3, gl.BYTE, 8, true)
  attribute(3, 1, gl.UNSIGNED_BYTE, 11, true)
  attribute(4, 3, gl.SHORT, 12, true)
  attribute(5, 2, gl.UNSIGNED_BYTE, 18, true)
  attribute(6, 4, gl.UNSIGNED_BYTE, 20, true)
  const textures = maps.map((bitmap, i) => {
    const texture = handle(gl)
    program.sampler(i === 0 ? 'scratches' : 'scuffs', i, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    return texture
  })
  gl.enable(gl.CULL_FACE)
  const camera = new PerspectiveCamera(37, 1, .4, 25)
  camera.up.set(0, 0, 1)
  const clip = new Matrix4()
  let portrait: Target | undefined
  return {
    draw(time: number) {
      // Only the portrait needs multisampling. The final pass fills the whole screen.
      const scale = Math.min(devicePixelRatio, 2, 1680 / poster.clientWidth, 3200 / canvas.clientWidth, 3200 / canvas.clientHeight)
      const width = Math.round(poster.clientWidth * scale)
      const height = Math.round(poster.clientHeight * scale)
      const screenWidth = Math.round(canvas.clientWidth * scale)
      const screenHeight = Math.round(canvas.clientHeight * scale)
      if (!width || !height || !screenWidth || !screenHeight) return
      if (screenWidth !== canvas.width || screenHeight !== canvas.height) {
        canvas.width = screenWidth
        canvas.height = screenHeight
      }
      if (!portrait || portrait.w !== width || portrait.h !== height) {
        portrait?.dispose()
        gl.activeTexture(gl.TEXTURE2)
        portrait = new Target(gl, width, height, false, true, true, 4)
        camera.setViewOffset(width, width, 0, 0, width, height)
      }
      // Linger on the face. Ease back around the cable loom to keep the ring in frame.
      const phase = 1.18 - time * Math.PI / 11
      const angle = phase - .54 * Math.sin(phase)
      const rear = (1 - Math.cos(angle)) / 2
      const radius = 5.64 + 1.15 * rear
      const lift = .32 + .58 * Math.sin(phase * 2 - .75)
      camera.position.set(-.03 + radius * Math.sin(angle), .51 - radius * Math.cos(angle), lift - .32)
      camera.lookAt(-.03, .51, -.32)
      camera.updateMatrixWorld()
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      portrait.bind()
      gl.enable(gl.DEPTH_TEST)
      program.bind()
      program.matrix('clip', clip)
      program.xyz('eye', camera.position.x, camera.position.y, camera.position.z)
      program.f('time', time)
      // A short displacement followed by a weaker reverse pulse. Vary the
      // location and timing without tying a burst to any particular frame rate.
      const cycle = Math.floor(time + .44)
      const age = time + .44 - cycle - .14 * (1 + Math.sin(6.1 + cycle * 4.31))
      const pulse = age < 0 || age >= .095 ? 0 : age < .055 ? 1 : -.43
      const heightOffset = -.16 + .64 * Math.sin(cycle * 2.79 + .48)
      const direction = cycle % 2 ? -1 : 1
      program.xy('slip', heightOffset, pulse * direction)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      if (pulse) gl.drawElementsInstanced(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0, 3)
      else gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0)
      portrait.resolve()

      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, screenWidth, screenHeight)
      gl.disable(gl.DEPTH_TEST)
      signal.bind()
      signal.sampler('portrait', 2, portrait.tex)
      gl.generateMipmap(gl.TEXTURE_2D)
      signal.sampler('depthMap', 3, portrait.depth!)
      // Follow the face through the close pass, then the nearer hemisphere on the way around.
      signal.xyz('lens', camera.near, camera.far, Math.hypot(radius, lift) - 1.13 + .63 * rear)
      signal.xy('screenSize', screenWidth, screenHeight)
      signal.f('time', time)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      gl.deleteBuffer(points)
      gl.deleteBuffer(faces)
      textures.forEach(texture => gl.deleteTexture(texture))
      gl.useProgram(null)
      portrait?.dispose()
      signal.dispose()
      program.dispose()
      canvas.width = canvas.height = 1
    }
  }
}

export class AdaOrbit {
  private motion = matchMedia('(prefers-reduced-motion: reduce)')
  private load?: AbortController
  private scene?: ReturnType<typeof studio>
  private lost = false
  private last = 0
  private time = 0
  private canvas = document.querySelector<HTMLCanvasElement>('#ada-orbit')!

  constructor() {
    this.canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      this.lost = true
      this.stop()
    })
    this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false })
  }

  private async start() {
    const request = this.load = new AbortController()
    try {
      const [mesh, scratches, scuffs] = await Promise.all([
        readAda(request.signal),
        loadMap('swirls', request.signal),
        loadMap('scuff', request.signal)
      ])
      try {
        if (!request.signal.aborted) this.scene = studio(this.canvas, mesh, [scratches, scuffs])
      } finally {
        scratches.close()
        scuffs.close()
      }
    } catch (error) {
      // A missing model or unavailable WebGL leaves the still portrait and menu usable.
      if (!request.signal.aborted) console.warn('Using the still portrait of Ada.', error)
    }
  }

  frame(now: number, paused: boolean, reduced: boolean) {
    if (reduced || this.motion.matches) {
      if (this.load) this.stop()
      return
    }
    if (this.lost || document.hidden || paused) {
      this.last = 0
      return
    }
    if (!this.load) void this.start()
    if (!this.scene || now - this.last < 1000 / 60 - 1) return
    if (this.last) this.time += Math.min(.1, (now - this.last) / 1000)
    this.last = now
    if (this.canvas.hidden) this.canvas.hidden = false
    try {
      this.scene.draw(this.time)
    } catch (error) {
      // A device may run out of framebuffer space on resize. Don't retry every frame.
      this.clearScene()
      console.warn('Using the still portrait of Ada.', error)
    }
  }

  stop() {
    this.load?.abort()
    this.load = undefined
    this.clearScene()
  }

  private clearScene() {
    this.scene?.dispose()
    this.scene = undefined
    this.canvas.hidden = true
    this.time = this.last = 0
  }
}
