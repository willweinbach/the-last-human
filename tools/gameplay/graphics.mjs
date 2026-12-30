/**
 * Run against a built player with --offline --port 0. Requires a real
 * WebGPU adapter for the native checks. No keys, mic input or debug API.
 * node tools/gameplay/graphics.mjs http://127.0.0.1:PORT [chromium|webkit]
 */
import assert from 'node:assert/strict'
import {chromium, devices, webkit} from 'playwright'
import {path, protocol} from '../../shared/radio/wire.ts'

const [origin,engine='chromium'] = process.argv.slice(2)
assert.match(origin ?? '', /^http:\/\/127\.0\.0\.1:\d{1,5}\/?$/, 'Supply an offline loopback game URL')
assert(['chromium','webkit'].includes(engine))
const radio = await fetch(new URL(path,origin),{headers:{'x-kestrel-radio':protocol},redirect:'error'})
assert.deepEqual(await radio.json(),{online:false},'Use --offline')
const browser = await (engine==='webkit' ? webkit.launch() : chromium.launch({channel:'chromium'}))

async function scenario(mode) {
  const context = await browser.newContext(devices[engine==='webkit' ? 'iPhone 13' : 'Pixel 7'])
  const page = await context.newPage()
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  const tap = selector=>page.locator(selector+':visible').first().tap()
  const play = ()=>page.locator('body[data-stage="play"] #hud').waitFor({timeout:60_000})
  const snapshot = ()=>page.evaluate(()=>({
    ...window.stats,renderer:document.querySelector('#view').dataset.renderer,
    checkpoint:!!sessionStorage['kestrel.shift.v1'],entry:!!sessionStorage['kestrel.intro.v1']
  }))
  let hold = mode==='reload',release
  const resumeTransfer = new Promise(resolve=>{release=resolve})
  let downloads = 0
  await context.route('**/assets/phone-*.bin',async route=>{
    downloads++
    if (hold) await resumeTransfer
    await route.continue().catch(()=>{}) // The interrupted document has closed.
  })
  await page.addInitScript(mode=>{
    const stats = window.stats = {gl:0,frames:0,mic:0,devices:0,bufferBytes:0}
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type,...args) {
      if (type.includes('webgl')) stats.gl++
      return get.call(this,type,...args)
    }
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async()=>{
      stats.mic++
      throw Error('Unrequested microphone')
    }
    if (mode==='software') Object.defineProperty(navigator,'gpu',{value:undefined})
    if (!window.GPUAdapter) return
    const request = GPUAdapter.prototype.requestDevice
    GPUAdapter.prototype.requestDevice = async function(...args) {
      const d = window.testDevice = await request.apply(this,args)
      if (++stats.devices===1 && mode==='shader') {
        d.createRenderPipelineAsync = async()=>{throw Error('Test pipeline failure')}
      }
      return d
    }
    const create = GPUDevice.prototype.createBuffer
    GPUDevice.prototype.createBuffer = function(options) {
      stats.bufferBytes+=options.size
      return create.call(this,options)
    }
    const present = GPUCanvasContext.prototype.getCurrentTexture
    GPUCanvasContext.prototype.getCurrentTexture = function() {
      stats.frames++
      return present.call(this)
    }
  },mode)
  try {
    await page.goto(new URL('/?seed=4831',origin).href,{waitUntil:'domcontentloaded'})
    await tap('[data-go="start"]')
    await tap('[data-go="skip-film"]')
    if (hold) {
      await page.locator('body[data-stage="wait"]').waitFor({state:'attached'})
      assert((await snapshot()).entry)
      await page.reload({waitUntil:'domcontentloaded'})
      const retry = '#recovery [data-go="retry"]'
      await page.locator(retry).waitFor()
      assert.equal(await page.locator(retry).textContent(),'Resume Shift')
      assert.equal((await snapshot()).devices,0)
      hold = false
      release()
      await tap(retry)
    }
    await play()
    const first = await snapshot()
    assert(downloads>0)
    assert.equal(first.renderer,mode==='software'?'software':'webgpu')
    assert.equal(first.devices,mode==='software'?0:mode==='shader'?2:1)
    assert(first.checkpoint && !first.entry)
    if (mode==='reload') {
      assert(first.frames>0 && first.bufferBytes>0 && first.bufferBytes<192*1024*1024)
      await page.evaluate(()=>window.testDevice.destroy())
      await page.waitForFunction(()=>window.stats.devices>1)
      await play()
      const after = await snapshot()
      assert(after.frames>first.frames && after.checkpoint)
      assert.equal(after.renderer,'webgpu')
      assert.equal(await page.locator('body').getAttribute('data-menu'),'pause')
      await tap('[data-go="resume"]')
      await page.waitForFunction(()=>!document.body.dataset.menu)
    }
    const end = await snapshot()
    assert.equal(end.gl,0)
    assert.equal(end.mic,0)
    assert.deepEqual(errors,[])
    console.log('PASS',engine,mode,end.renderer,end.devices,'devices')
  } finally {
    release()
    await context.close()
  }
}

try {
  for (const mode of ['reload','shader','software']) await scenario(mode)
} finally { await browser.close() }
