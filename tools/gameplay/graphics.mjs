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
  const software=mode==='software'||mode==='direct'||mode==='emulated'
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
  let hold = mode==='reload'||mode==='handoff',release
  const resumeTransfer = new Promise(resolve=>{release=resolve})
  let voiceReady
  const voiceGate = new Promise(resolve=>{voiceReady=resolve})
  const takes=[]
  if (mode==='handoff') await context.route(/\/assets\/ada-(first|after)-1-[^/]+\.mp3$/,async route=>{
    const line=route.request().url().includes('ada-first-')?'skip':'watched'
    takes.push(line)
    if(line==='skip')await voiceGate
    await route.continue().catch(()=>{})
  })
  let downloads = 0
  await context.route('**/assets/phone-*.bin',async route=>{
    downloads++
    if (hold) await resumeTransfer
    await route.continue().catch(()=>{}) // The interrupted document has closed.
  })
  await page.addInitScript(mode=>{
    const stats = window.stats = {gl:0,frames:0,mic:0,devices:0,bufferBytes:0,workers:0,posted:0}
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type,...args) {
      if (type.includes('webgl')) stats.gl++
      return get.call(this,type,...args)
    }
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async()=>{
      stats.mic++
      throw Error('Unrequested microphone')
    }
    if (mode==='software'||mode==='direct'||mode==='emulated') {
      const gpu=mode==='emulated'?{requestAdapter:async()=>({
        info:{isFallbackAdapter:true},
        requestDevice:async()=>{stats.devices++;throw Error('Emulated device requested')}
      })}:undefined
      Object.defineProperty(navigator,'gpu',{value:gpu})
      const put=CanvasRenderingContext2D.prototype.putImageData
      CanvasRenderingContext2D.prototype.putImageData=function(...args){
        if(this.canvas.id==='view') stats.frames++
        return put.apply(this,args)
      }
      const WorkerClass=window.Worker
      window.Worker=class extends WorkerClass {
        constructor(url,options) {
          const drawing=options?.name==='Kestrel picture'
          if (drawing && mode==='direct') throw new Error('Module worker blocked')
          super(url,options)
          if (!drawing) return
          stats.workers++
          const send=this.postMessage.bind(this)
          this.postMessage=(value,...args)=>{
            if (mode==='software' && value.data && ++stats.posted===1) window.releasePicture=()=>send(value,...args)
            else send(value,...args)
          }
        }
      }
    }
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
    const transfer = mode==='handoff' ? page.waitForRequest('**/assets/phone-*.bin') : undefined
    await tap('[data-go="start"]')
    if (transfer) {
      await transfer
      assert.equal(await page.locator('body').getAttribute('data-stage'),'opening')
      await page.setViewportSize({width:844,height:390})
    }
    await tap('[data-go="skip-film"]')
    if (mode==='handoff') {
      const waiting=async()=>{
        assert.equal(await page.locator('body').getAttribute('data-stage'),'wait')
        const {entry,checkpoint,mic}=await snapshot()
        assert(entry && !checkpoint && !mic)
        assert(await page.locator('#hud').isHidden())
      }
      await waiting()
      hold=false
      release()
      await page.waitForFunction(()=>document.querySelector('#entry-progress').value>=.97,null,{timeout:60_000})
      assert.deepEqual([...takes].sort(),['skip','watched'])
      await waiting()
      voiceReady()
    } else if (hold) {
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
    if (mode==='software') {
      await page.waitForFunction(()=>window.releasePicture!==undefined)
      assert.equal(await page.locator('body').getAttribute('data-stage'),'wait')
      assert.equal((await snapshot()).frames,0)
      await page.setViewportSize({width:820,height:390})
      await page.evaluate(()=>window.releasePicture())
    }
    await play()
    const first = await snapshot()
    assert(downloads>0)
    assert.equal(first.renderer,software?'software':'webgpu')
    assert.equal(first.devices,software?0:mode==='shader'?2:1)
    if (software) {
      assert(first.frames>0)
      assert.equal(first.workers,mode==='direct'?0:1)
      assert.equal(downloads,1)
      if (mode==='software') {
        assert(first.posted>=2)
        assert(await page.locator('#view').evaluate(canvas=>canvas.width>canvas.height))
      }
      await page.waitForFunction(n=>window.stats.frames>n+1,first.frames)
    }
    assert(first.checkpoint && !first.entry)
    if (mode==='shader') assert.equal(downloads,1,'reuse the scene across camera retries')
    if (mode==='handoff') {
      assert.equal(downloads,1)
      assert(first.frames>0)
      assert(await page.locator('#view').evaluate(canvas=>canvas.width>canvas.height&&!canvas.inert))
      assert.equal(takes.length,2)
    }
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
    voiceReady()
    release()
    await context.close()
  }
}

try {
  for (const mode of ['handoff','reload','shader','software','direct','emulated']) await scenario(mode)
} finally { await browser.close() }
