/** Browser checks for the landing page, on the shipped Vite output.
 *
 * node tools/landing/verify.mjs             # After npm run build
 * ENGINE=webkit node tools/landing/verify.mjs
 *
 * Starts a private offline server. Never records audio or opens a paid radio. */
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
import { createGame } from '../../server/game.ts'

const safari = process.env.ENGINE === 'webkit'
const folder = '.local/landing-review/' + (safari ? 'webkit' : 'chromium')
await mkdir(folder, { recursive: true })
const server = await createGame({ dev: false, port: 0, landing: true })
const browser = await (safari ? webkit : chromium).launch(
  safari ? {} : { channel: 'chromium', args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] }
)
const desktop = { viewport: { width: 1440, height: 810 } }
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }

async function scene(name, options, script, run) {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  page.setDefaultTimeout(9000)
  const problems = [], requests = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('request', (request) => requests.push(request))
  page.on('response', (r) => r.status() > 399 && problems.push(r.status() + ' ' + new URL(r.url()).pathname))
  if (script) await page.addInitScript(script)
  await page.goto(server.url + '/')
  const media = () => requests.filter((r) => /\.(mp3|mp4)/.test(r.url())).length
  const save = (tag) => page.screenshot({ path: `${folder}/${name}-${tag}.png` })
  const fly = async (to) => {
    await page.evaluate((v) => scrollTo(0, v * document.documentElement.scrollHeight), to)
    await page.waitForTimeout(1300)
  }
  const enter = async (act) => {
    const start = Date.now()
    await act()
    await page.waitForURL('**/index.html', { waitUntil: 'commit' })
    return Date.now() - start
  }
  await run({ page, media, save, fly, enter, requests, live: () => page.waitForSelector('html.live') })
  assert.deepEqual(problems, [], name)
  await context.close()
  console.log('passed', name)
}
const noGraphics = () => {
  Object.defineProperty(navigator, 'gpu', {value:undefined})
}
const captureDevice = () => {
  const request = GPUAdapter.prototype.requestDevice
  GPUAdapter.prototype.requestDevice = async function (...args) {
    const device = await request.apply(this,args)
    window.destroyTestDevice = () => device.destroy()
    return device
  }
}
const onScreen = async (page, selector) => {
  const box = await page.locator(selector).boundingBox()
  const { width, height } = page.viewportSize()
  assert(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, selector)
  assert(box.width >= 44 && box.height >= 44, selector + ' is too small to touch')
}

const results = await Promise.allSettled([
  scene('desktop', desktop, () => {
    window.landingAudio = []
    window.Audio = class extends Audio {
      constructor(url) { super(url); window.landingAudio.push(this) }
    }
  }, async ({ page, media, save, fly, enter, requests, live }) => {
    await live()
    await page.waitForTimeout(1500)
    await save('roof')
    assert.equal(media(), 0, 'Media downloaded before Sound was pressed')
    let bytes = 0
    for (const r of requests) bytes += (await r.sizes().catch(() => ({ responseBodySize: 0 }))).responseBodySize
    console.log('entry weight', Math.round(bytes / 1000), 'KB in', requests.length, 'requests')
    if (!safari) assert(bytes < 2_400_000, 'Landing page grew to ' + bytes)
    assert(await page.locator('#machines').isHidden())
    await Promise.all([page.waitForRequest(/kestrel.*\.mp3/), page.locator('#sound').click()])
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'true')
    await fly(1)
    for (const name of ['eve', 'atlas', 'ada']) await onScreen(page, `[data-machine=${name}]`)
    await page.locator('[data-machine=atlas]').click()
    await page.waitForFunction(() => document.querySelector('#caption').textContent.includes('cell service'))
    assert.equal(await page.locator('html.won').count(), 0)
    await page.locator('[data-machine=ada]').focus()
    await page.keyboard.press('Enter')
    assert.equal(await page.locator('html.won').count(), 1)
    assert.equal(await page.locator('#machines [aria-pressed=true]').count(), 2)
    await page.waitForTimeout(700)
    await save('machines')
    await fly(0)
    await page.waitForFunction(() => window.landingAudio[0].volume > 0.67)
    assert.equal(await page.locator('#caption').textContent(), '')
    await fly(1)
    await page.locator('[data-machine=eve]').click()
    await page.locator('#sound').click()
    assert(await page.evaluate(() => window.landingAudio.every(clip => clip.paused)))
    assert.equal(await page.locator('#caption').textContent(), '')
    // Pause to the still, then resume with a fresh scene.
    await page.locator('#motion').click()
    assert.equal(await page.locator('html.live').count(), 0)
    assert(await page.locator('#title').isVisible())
    assert(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1))
    await page.locator('#motion').click()
    await live()
    await page.locator('#fly').click()
    await page.waitForFunction(() => scrollY > 900)
    await page.mouse.wheel(0, -10)
    const held = await page.evaluate(() => scrollY)
    await page.waitForTimeout(400)
    assert(Math.abs((await page.evaluate(() => scrollY)) - held) < 60, 'The flight ignored the wheel')
    const time = await enter(() => page.locator('#play').click())
    assert(time < 1200, 'Play took ' + time)
    console.log('play to game', time, 'ms, including the rush')
    // Coming back must not leave the page stuck in the rush.
    await page.goBack()
    await live()
    await page.waitForTimeout(500)
    await enter(() => page.keyboard.press('Enter'))
  }),
  scene('phone', phone, null, async ({ page, save, fly, enter, live }) => {
    await live()
    await page.waitForTimeout(1200)
    for (const s of ['#play', '#fly', '#sound', '#motion']) await onScreen(page, s)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
    await save('roof')
    await fly(1)
    await save('machines')
    await page.locator('[data-machine=eve]').tap()
    assert.equal(await page.locator('[data-machine=eve]').getAttribute('aria-pressed'), 'true')
    await enter(() => page.locator('#play').tap())
  }),
  scene('short', { ...phone, viewport: { width: 667, height: 375 } }, null, async ({ page, save, fly, live }) => {
    await live()
    await page.waitForTimeout(1000)
    for (const s of ['#play', '#fly', '#sound', '#motion']) await onScreen(page, s)
    const [title, play] = [await page.locator('#title').boundingBox(), await page.locator('#play').boundingBox()]
    assert(title.y >= 0 && title.y + title.height < play.y, 'Title and Play overlap')
    await save('roof')
    await fly(1)
    await save('machines')
  }),
  scene('reduced', { ...phone, reducedMotion: 'reduce' }, null, async ({ page, save, enter, requests }) => {
    await page.waitForTimeout(900)
    assert.equal(await page.locator('html.live, html.moving').count(), 0)
    assert(!requests.some((r) => /roof|head-|ring/.test(r.url())), 'Scene art fetched for a still page')
    await save('still')
    console.log('reduced motion play', await enter(() => page.locator('#play').tap()), 'ms')
  }),
  scene('tablet-still', { viewport: { width: 1024, height: 1024 }, reducedMotion: 'reduce' }, null, async ({ page, save }) => {
    await page.waitForTimeout(500)
    await save('still')
  }),
  scene('no-script', { ...desktop, javaScriptEnabled: false }, null, async ({ page, save, enter }) => {
    for (const s of ['#fly', '#sound', '#motion', '#machines']) assert(await page.locator(s).isHidden())
    await save('still')
    await enter(() => page.locator('#play').click())
  }),
  scene('no-webgpu', desktop, noGraphics, async ({ page, enter }) => {
    await page.waitForFunction(() => document.querySelector('#motion').hidden)
    assert.equal(await page.locator('html.live').count(), 0)
    await enter(() => page.locator('#play').click())
  }),
  scene('missing-layer', desktop, () => {
    const fetchLayer = window.fetch
    window.fetch = (input, ...args) =>
      String(input).includes('head-ada-') ? Promise.reject(Error('Layer unavailable')) : fetchLayer(input, ...args)
  }, async ({ page, enter }) => {
    await page.waitForFunction(() => document.querySelector('#motion').getAttribute('aria-pressed') === 'false')
    assert.equal(await page.locator('html.live').count(), 0)
    assert(await page.locator('#title').isVisible())
    await enter(() => page.locator('#play').click())
  }),
  scene('device-lost', desktop, captureDevice, async ({ page, enter, live }) => {
    await live()
    await page.evaluate(() => window.destroyTestDevice())
    await page.waitForFunction(() => !document.documentElement.classList.contains('live'))
    await enter(() => page.locator('#play').click())
  })
])
await browser.close()
await server.close?.()
const failed = results.filter((r) => r.status === 'rejected')
for (const { reason } of failed) console.error(reason)
console.log(failed.length ? failed.length + ' landing checks failed' : 'All landing checks passed')
process.exit(failed.length ? 1 : 0)
