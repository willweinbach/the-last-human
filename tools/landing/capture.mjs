/** Render the gallery through Kestrel's location scout. No radio or player state.
 * A loop starts at its widest shot and returns on a slightly different arc.
 * Run with the local Playwright browsers and FFmpeg (see docs/Landing.md). */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { art, work, fps, camera, checkVideo, encode, rgbToVideo } from './video.mjs'
import { chromium } from 'playwright'
import sharp from 'sharp'
import { createGame } from '../../server/game.ts'
import { artSlot } from '../art-slot.mjs'
import { shot as portrait } from '../portraits/encode.mjs'
import { cut } from '../portraits/cut.ts'

const takes = {
  // [eye x,y,z, target x,y,z, vertical field of view]
  negotiate: [
    [-0.92, 1.48, -17.72, -0.26, 1.21, -19.31, 38],
    [-0.21, 1.28, -18.02, -0.37, 1.2, -19.28, 38]
  ],
  explore: [
    [-0.25, 1.32, 11.87, 0.08, 1.74, -8.45, 50],
    [0.23, 1.56, 5.22, 0.31, 1.7, -7.82, 49]
  ],
  investigate: [
    [-8.8, 1.28, 5.84, -10.1, 1.09, 6.54, 40],
    [-9.12, 1.22, 6.86, -10.08, 1.05, 6.55, 39]
  ],
  override: [
    [18.18, 1.47, 7.25, 19.88, 1.37, 6.6, 46],
    [18.83, 1.28, 6.39, 19.92, 1.39, 6.61, 42]
  ]
}
const width = 3840, height = 2160
const supersample = process.argv.includes('--supersample') ? 2 : 1
const count = fps * 8
// Use exactly eight seconds of Ada's original animation at camera speed.
// This section starts at the same pose as the in-game loop (frame 64).
const ada = cut(13, 109).loop
assert.equal(ada.length, count)
const monitorRoot = process.env.LANDING_PORTRAITS || 'Cinema/work/signal-native'
const check = process.argv.includes('--check')
const sample = process.env.FRAME === undefined ? null : Number(process.env.FRAME)
if (sample !== null) assert(check && Number.isInteger(sample) && sample >= 0 && sample < count,
  'Use FRAME=0…191 with --check')
const folder = check ? join(work, 'lenses') : art
const release = await artSlot('landing-cameras')
let server, browser
try {
  await mkdir(folder, { recursive: true })
  server = await createGame({ dev: true, port: 0 })
  browser = await chromium.launch({
    channel: 'chromium',
    args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist']
  })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  await page.goto(server.url + '/lab.html?still&q=high&poster&fourK=1')
  await page.waitForFunction(() => document.title.startsWith('Scout '), undefined, { timeout: 90000 })
  if ((await page.title()) !== 'Scout ready') throw Error(await page.locator('output').textContent())
  // Measure the drawing buffer independently from the browser viewport.
  await page.evaluate(({ width, height, supersample }) => {
    lab.camera.resize(width, height, supersample)
  }, { width, height, supersample })
  assert.deepEqual(await page.evaluate(() => [lab.gl.drawingBufferWidth, lab.gl.drawingBufferHeight]),
    [width * supersample, height * supersample])
  for (const [id, [start, end]] of Object.entries(takes)) {
    if (process.env.TAKE && id !== process.env.TAKE) continue
    console.log('Shooting', id)
    await page.evaluate(async (position) => {
      const { camera, gl } = lab
      lab.put(...position)
      for (let i = 0; i < 3; i++) {
        lab.shot(0)
        gl.flush()
        const deadline = performance.now() + 8000
        while (camera.pages.busy && performance.now() < deadline) {
          await new Promise(requestAnimationFrame)
          camera.pages.frame(5)
        }
        camera.pages.observed = -Infinity
      }
    }, start)
    // Save the original camera frames. The trailer uses two of these takes
    // directly, without decoding or scaling a compressed gallery file.
    if (!check) await mkdir(camera(id), { recursive: true })
    for (let i = sample ?? 0; i < count; i += sample !== null ? count : check ? count / 4 : 1) {
      const theta = (i * Math.PI * 2) / count
      const position = start.map((v, k) => v + (end[k] - v) * 0.5 * (1 - Math.cos(theta)))
      position[1] += Math.sin(theta) * 0.052
      // Drive the monitor from the matching DCI exposure. The normal
      // reduced-motion scout samples a 672 × 378 cell in the relay sheet.
      let monitor = null
      if (id === 'negotiate') {
        const plate = await portrait(monitorRoot, 'ada', ada[i])
        monitor = (await plate.png({ compressionLevel: 2 }).toBuffer()).toString('base64')
      }
      const frame = await page.evaluate(
        async ({ position, dt, monitor }) => {
          lab.put(...position)
          const { gl, camera: { portraits } } = lab
          if (!monitor) lab.shot(dt)
          else {
            const image = new Image()
            image.src = 'data:image/png;base64,' + monitor
            await image.decode()
            const texture = gl.createTexture()
            if (!texture || image.naturalWidth < 2560 || image.naturalHeight < 1440)
              throw Error('Missing full-size dispatch portrait')
            const live = portraits.forRoom
            let used = false
            try {
              gl.activeTexture(gl.TEXTURE0)
              gl.bindTexture(gl.TEXTURE_2D, texture)
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
              gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
              gl.generateMipmap(gl.TEXTURE_2D)
              // Only the scout's ops monitor sees this texture. The renderer
              // still supplies perspective, glass, lighting and reflections.
              portraits.forRoom = room => {
                if (room !== 'ops') return live.call(portraits, room)
                used = true
                return texture
              }
              lab.shot(dt)
              if (!used) throw Error('Dispatch monitor outside the camera')
            } finally {
              portraits.forRoom = live
              gl.deleteTexture(texture)
            }
          }
          if (gl.getError()) throw Error('Gallery camera failed')
          return lab.camera.canvas.toDataURL('image/png').split(',')[1]
        },
        { position, dt: 1 / fps, monitor }
      )
      const source = Buffer.from(frame, 'base64')
      if (source.readUInt32BE(16) !== width * supersample || source.readUInt32BE(20) !== height * supersample)
        throw Error('Camera resolution changed during ' + id)
      // Resolve the metalwork, cable runs and small lettering together, once,
      // before encoding. Gallery, poster and trailer share the same UHD frame.
      const png = supersample === 1 ? source : await sharp(source)
        .removeAlpha().resize(width, height, { kernel: sharp.kernel.lanczos3 })
        .png({ compressionLevel: 2 }).toBuffer()
      if (!check) await writeFile(join(camera(id), String(i).padStart(4, '0') + '.png'), png)
      if (check || i === 0)
        await sharp(png)
          .webp({ quality: 94, smartSubsample: true })
          .toFile(join(folder, id + (check ? i : '') + '.webp'))
      if ((i + 1) % fps === 0) console.log(id, i + 1, 'of', count)
    }
    if (!check) {
      const next = join(camera(id), 'take.mp4')
      execFileSync('ffmpeg', [
        '-v', 'error', '-nostdin', '-xerror', '-y', '-threads', '2', '-framerate', String(fps),
        '-start_number', '0', '-i', join(camera(id), '%04d.png'), '-frames:v', String(count),
        '-an', '-filter_threads', '2', '-vf', rgbToVideo, ...encode, next
      ], { stdio: 'inherit' })
      checkVideo(next, width, height, count)
      await rename(next, join(folder, id + '.mp4'))
    }
  }
} finally {
  await browser?.close()
  await server?.close()
  release()
}
