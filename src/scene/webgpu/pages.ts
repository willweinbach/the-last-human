import {SURFACE_CAPACITY} from '../../../shared/surface-id.ts'
import {area, decodePage, pageH, pageW, PagePlan, temporaryPageError, urlFor, type Catalog} from '../paging.ts'
import {probeDue} from '../page-view.ts'
import {Mips, texture, upload} from './device.ts'
import {depthFormat} from './finish.ts'

type Entry = {id:number, color:ImageBitmap, finish:ImageBitmap}
function close(item: Entry) {
  item.color.close()
  item.finish.close()
}

// Only a completed map is read. The next frame and the radio never wait
// on this copy, and a slow adapter can have at most one read in flight.
export class Pages {
  private d: GPUDevice
  private mips: Mips
  private plan: PagePlan
  private pending = new Set<number>()
  private ready: Entry[] = []
  private failed = new Map<number,number>()
  private stop = new AbortController()
  private last = new Float32Array(16)
  private observed = -Infinity
  private leaves = -1
  private resolution = 0
  private busy = false
  private read: GPUBuffer
  private demand: GPUTexture
  private draw: GPURenderPassDescriptor
  private capacity: number
  readonly index: GPUTexture
  readonly native: GPUTexture
  readonly relief: GPUTexture
  readonly width: number
  readonly height: number
  constructor(device: GPUDevice, mips: Mips, catalog: Catalog, small: boolean) {
    this.d = device
    this.mips = mips
    this.capacity = small ? 2 : 4
    this.width = small ? 128 : 256
    this.height = small ? 80 : 144
    this.plan = new PagePlan(small ? 6 : 36,catalog)
    this.index = texture(device,area,SURFACE_CAPACITY,1,1,'rg8uint')
    this.native = texture(device,pageW,pageH,this.plan.capacity,3)
    this.relief = texture(device,pageW,pageH,this.plan.capacity,3)
    const size = [this.width,this.height]
    this.demand = device.createTexture({size,format:'rgba8unorm',
      usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC})
    const depth = device.createTexture({size,format:depthFormat,usage:GPUTextureUsage.RENDER_ATTACHMENT})
    this.draw = {colorAttachments:[{view:this.demand.createView(),loadOp:'clear',storeOp:'store'}],
      depthStencilAttachment:{view:depth.createView(),depthLoadOp:'clear',depthStoreOp:'discard',depthClearValue:0}}
    this.read = device.createBuffer({size:this.width*this.height*4,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST})
  }
  probe(cmd: GPUCommandEncoder,clip: ArrayLike<number>,w: number,h: number,leaves: number,
        render: (pass: GPURenderPassEncoder) => void) {
    const now = performance.now()
    const changed = this.leaves!==leaves || this.resolution!==w*65536+h
    if (this.busy || !this.plan.catalog.length || !probeDue(now-this.observed,changed,this.last,clip)) return false
    this.last.set(clip)
    this.resolution = w*65536+h
    this.observed = now
    this.leaves = leaves
    const pass = cmd.beginRenderPass(this.draw)
    render(pass)
    pass.end()
    cmd.copyTextureToBuffer({texture:this.demand},{buffer:this.read,bytesPerRow:this.width*4},[this.width,this.height])
    this.busy = true
    return true
  }
  submitted() {
    void this.read.mapAsync(GPUMapMode.READ).then(() => {
      try {
        if (!this.stop.signal.aborted) this.plan.observe(new Uint8Array(this.read.getMappedRange()))
      } finally {this.read.unmap()}
      this.fetchMissing()
    }).catch(() => { /* Keep the base materials available during device loss. */ })
      .finally(() => {this.busy=false})
  }
  private fetchMissing() {
    const {plan,pending,failed,ready} = this
    const {signal} = this.stop
    if (signal.aborted) return
    for (const id of plan.order) {
      if (pending.size>=this.capacity) break
      if (plan.current.has(id) || pending.has(id) || (failed.get(id)??0)>performance.now()) continue
      pending.add(id)
      void (async () => {
        try {
          const response = await fetch(urlFor(plan.catalog,id),{signal})
          if (!response.ok) {
            failed.set(id,temporaryPageError(response) ? performance.now()+4000 : Infinity)
            pending.delete(id)
            return
          }
          const item = {id,...await decodePage(await response.arrayBuffer())}
          if (signal.aborted || !plan.wanted.has(id)) {close(item); pending.delete(id)}
          else ready.push(item)
        } catch {
          failed.set(id,performance.now()+5000)
          pending.delete(id)
        }
      })()
    }
  }
  warm(now: number) {
    if (this.stop.signal.aborted) return
    const {plan} = this
    while (this.ready.length) {
      const item = this.ready.shift()!
      this.pending.delete(item.id)
      try {
        const slot = plan.slotFor(item.id,now)
        if (slot<0) continue
        upload(this.d,this.native,item.color,slot)
        upload(this.d,this.relief,item.finish,slot)
        this.mips.make(this.native,slot)
        this.mips.make(this.relief,slot)
        break
      } finally {close(item)}
    }
    plan.advance(now)
    if (plan.modified) {
      this.d.queue.writeTexture({texture:this.index},plan.table,{bytesPerRow:area*2},[area,SURFACE_CAPACITY])
      plan.modified=false
    }
    if (this.pending.size<this.capacity) this.fetchMissing()
  }
  dispose() {
    this.stop.abort()
    for (const entry of this.ready.splice(0)) close(entry)
  }
}
