import {Frustum,Matrix4,PerspectiveCamera} from 'three'
import type {LevelIndex} from '../../../shared/level.ts'
import {roomAt,type Room} from '../../../shared/site.ts'
import type {Bundle,Progress,Quality} from '../assets.ts'
import {reverseProjection} from '../depth.ts'
import {prepareScene,startEarly} from '../open-scene.ts'
import {leafPhases} from '../page-view.ts'
import {pixelRatio,raster,type Sizing} from '../raster.ts'
import {Rig,finalMinute,type Shot} from '../set.ts'
import {Visibility} from '../visibility.ts'
import {type acquire,Mips} from './device.ts'
import {Displays,portraits} from './displays.ts'
import {type RoomTarget,type Finishing} from './finish.ts'
import {mesh} from './mesh.ts'
import {Pages} from './pages.ts'
import {pipelines,type Pipelines} from './pipelines.ts'
import {records} from './records.ts'
import {surfaces,type Surfaces} from './surfaces.ts'
import {Uniforms} from './uniforms.ts'

export type Options = {fourK:boolean,sizing:Sizing,phoneURL:string,touch:boolean,software?:boolean,direct:boolean,duringFilm:()=>boolean}
type Hardware = NonNullable<Awaited<ReturnType<typeof acquire>>>
const stallLimit = 12_000

export class NativeCamera {
  readonly renderer = 'webgpu'
  readonly level: LevelIndex
  readonly limit: number
  readonly q: Quality
  readonly options: Options
  readonly pages: Pages
  readonly portraits: ReturnType<typeof portraits>
  rig: Rig
  w = 0
  h = 0
  lost = false
  private disposed = false
  private pending = 0
  private lastCompletion = 0
  private canvas: HTMLCanvasElement
  private context: GPUCanvasContext
  private device: GPUDevice
  private small: boolean
  private pipeline: Pipelines
  private output?: ReturnType<Finishing['resize']>
  private geo: ReturnType<typeof mesh>
  private uniforms: Uniforms
  private visibility: Visibility
  private displays: Displays
  private evidence: ReturnType<typeof records>
  private camera = new PerspectiveCamera(69,1,.041,94)
  private test = new Frustum()
  private projection = new Matrix4()
  private clip = new Matrix4()
  private flip = new Matrix4().makeScale(1,-1,1)
  private reflected = new Matrix4()
  private lens = new Float32Array(12)
  private torch = 0
  private reportLoss = () => {
    if (this.disposed || this.lost) return
    this.lost = true
    this.canvas.dispatchEvent(new Event('graphicslost'))
  }

  private constructor(canvas: HTMLCanvasElement, q: Quality,opts: Options,gpu: Hardware,
                      b: Bundle,t: Surfaces,mips: Mips,p: Pipelines) {
    const {device:d,small,format} = gpu
    this.device = d
    this.small = small
    this.limit = d.limits.maxTextureDimension2D
    this.q = q
    this.canvas = canvas
    this.options = opts
    this.level = b.level
    this.rig = new Rig(b.level)
    this.pipeline = p
    this.visibility = new Visibility(undefined,b)
    this.pages = new Pages(d,mips,t.catalog,small)
    this.displays = new Displays(d,mips,small,opts.fourK)
    this.uniforms = new Uniforms(b,t,q)
    this.geo = mesh(d,b,t,this.displays,this.pages,p,this.uniforms)
    this.evidence = records(d,mips,p.labels,small,b.level.lamps)
    this.portraits = portraits(d,mips,!small && b.used.has(117))
    const context = canvas.getContext('webgpu')
    if (!context) throw Error('Unable to present the facility.')
    this.context = context
    context.configure({device:d,format,alphaMode:'opaque'})
    this.allocateOutput()
  }

  static async ready(canvas: HTMLCanvasElement,q: Quality,on: Progress,opts: Options,gpu: Hardware,compact?: ()=>Promise<Blob>) {
    const {device:d,small} = gpu
    let camera: NativeCamera | undefined
    let openingAssets = false
    try {
      d.pushErrorScope('out-of-memory')
      d.pushErrorScope('validation')
      const mips = new Mips(d)
      const early = !small && startEarly(opts.direct||opts.duringFilm(),document.hidden,navigator)
      const compile = pipelines(d,gpu.format,small)
      // A rejected pipeline must not leave a competing scene transfer
      // running into the recovery attempt.
      void compile.catch(()=>{})
      openingAssets = true
      const [b,t] = await prepareScene(on,undefined,early,
        (source,controller,report)=>surfaces(d,mips,source,q,controller,report),
        stale=>stale?.dispose(),undefined,small ? (await compact?.() ?? opts.phoneURL) : undefined,'webgpu')
      openingAssets = false
      on(.91,'Focusing the camera')
      const p = await compile
      camera = new NativeCamera(canvas,q,opts,gpu,b,t,mips,p)
      const validation = await d.popErrorScope()
      const memory = await d.popErrorScope()
      if (validation || memory) {
        if (import.meta.env.DEV) console.warn((validation??memory)!.message)
        throw Error('Unable to display the facility.')
      }
      d.addEventListener('uncapturederror',camera.reportLoss)
      void d.lost.then(camera.reportLoss)
      on(.97,'Entering the facility')
      return camera
    } catch (error) {
      if (camera) camera.dispose()
      else d.destroy()
      // A pipeline or presentation failure can precede device.lost.
      // Don't repeat a missing or invalid scene download on a new device.
      if (openingAssets && !(error instanceof DOMException &&
          ['OperationError','InvalidStateError','OutOfMemoryError'].includes(error.name))) throw error
      canvas.dispatchEvent(new Event('graphicslost'))
      throw Error('Unable to display the facility.')
    }
  }

  resize() {
    if (this.lost || this.disposed) return
    try { this.allocateOutput() }
    catch { this.reportLoss() }
  }

  private allocateOutput() {
    const quality = this.small ? 'compact' : this.q
    const ratio = pixelRatio(quality,devicePixelRatio)
    const rect = this.canvas.getBoundingClientRect()
    const [w,h] = raster(Math.floor((rect.width||innerWidth)*ratio),Math.floor((rect.height||innerHeight)*ratio),
      quality,this.options.fourK,this.limit,this.options.sizing)
    if (this.w===w && this.h===h) return
    this.output?.dispose()
    this.canvas.width = this.w = w
    this.canvas.height = this.h = h
    this.output = this.pipeline.post.resize(w,h,!this.small)
  }

  private pass(cmd: GPUCommandEncoder,target: RoomTarget,shot: Shot,mirror: boolean,floor?: GPUTexture) {
    const {rig,camera,clip,test,visibility,geo,uniforms,pipeline:p} = this
    const {w,h} = target
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    if (mirror) clip.multiply(this.flip)
    let projection = clip
    if (mirror) {
      // Clip the reflected view to the real floor. Preserve the original
      // frustum for conservative room, door and cabinet occlusion.
      const up = camera.matrixWorld.elements
      const ty = Math.tan(camera.fov*Math.PI/360)
      const scale = 1.99/Math.max(.03,up[9]+ty*(Math.abs(up[5])+Math.abs(up[1])*camera.aspect))
      projection = this.reflected.copy(clip)
      const m = projection.elements
      m[2]=-m[3];m[6]=scale-m[7];m[10]=-m[11];m[14]=-.024*scale-m[15]
    }
    reverseProjection(projection,this.projection)
    test.setFromProjectionMatrix(clip)
    rig.visibility(shot,test)
    visibility.begin(rig,test,clip,camera.position,mirror)
    const frame = uniforms.frame(rig,shot,this.projection,clip,w,h,mirror,!!floor,this.displays,this.pages,this.torch)
    const pass = cmd.beginRenderPass({
      colorAttachments:[{view:target.color.view,loadOp:'clear',storeOp:'store',clearValue:[.003,.005,.009,1]}],
      depthStencilAttachment:{view:target.depth.view,depthLoadOp:'clear',depthStoreOp:mirror?'discard':'store',depthClearValue:0}
    })
    const programs = mirror ? p.mirror! : p.primary
    const draw = (encoder: GPURenderPassEncoder,kind: number,program: GPURenderPipeline,survey=false) => {
      encoder.setPipeline(program)
      let last: GPUBindGroup | undefined
      const bind = (room: Room,pose: Matrix4) => {
        const movie = this.portraits.forRoom(room)
        if (!survey) {
          const images = geo.images(floor,movie)
          if (images!==last) encoder.setBindGroup(1,images)
          last = images
        }
        const offset = uniforms.batch(rig,shot,room,pose,kind,!!movie,this.portraits.waiting)
        encoder.setBindGroup(0,geo.group,[frame,offset])
      }
      visibility.rangesFor(kind,bind,(first,count) => encoder.drawIndexed(count,1,first))
    }
    geo.bind(pass)
    draw(pass,0,programs[0])
    draw(pass,3,programs[0])
    this.evidence(pass,shot,rig,this.projection,test,mirror,this.h,this.torch)
    geo.bind(pass)
    draw(pass,2,programs[2])
    draw(pass,1,programs[1])
    pass.end()
    if (mirror) return false
    return this.pages.probe(cmd,clip.elements,w,h,leafPhases(shot.walking.doors,rig.bridge),survey => {
      geo.bind(survey)
      draw(survey,0,p.opaque,true)
      draw(survey,1,p.wet,true)
    })
  }

  get saturated() { return this.pending >= 2 }

  draw(shot: Shot,interactive = false) {
    if (this.lost || this.disposed) return
    this.rig.frame(shot)
    // Bound work in flight even on a severely throttled GPU. Input,
    // negotiation and actor state still advance on every animation tick.
    if (interactive && this.saturated) {
      if (!document.hidden && performance.now()-this.lastCompletion>stallLimit) this.reportLoss()
      return
    }
    try { this.encode(shot) }
    catch (error) {
      if (import.meta.env.DEV) console.warn(error)
      this.reportLoss()
    }
  }

  private encode(shot: Shot) {
    const {camera,device:d,rig} = this
    const {frame,story} = shot
    this.pages.warm(performance.now())
    this.portraits.update(roomAt(frame.x,frame.z)??shot.walking.room,shot.lowMotion)
    this.displays.update(shot)
    this.torch = shot.torch===undefined ? (shot.walking.room==='compute'?.55:.42)*rig.blackout : +shot.torch
    camera.position.set(frame.x,frame.y,frame.z)
    camera.rotation.set(frame.pitch,-frame.yaw,frame.roll,'YXZ')
    camera.aspect = this.w/this.h
    camera.fov = (shot.fov??(camera.aspect<1.1?80:66))+frame.rush*3.9
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    const output = this.output!
    const cmd = d.createCommandEncoder()
    this.uniforms.used = 0
    let floor: GPUTexture | undefined
    if (output.mirror && frame.pitch<camera.fov*.00873) {
      this.pass(cmd,output.mirror,shot,true)
      floor = output.mirror.color.image
      this.pipeline.post.mirrors.make(floor,0,cmd)
    }
    const read = this.pass(cmd,output.primary,shot,false,floor)
    this.geo.flush()
    this.lens.set([this.w,this.h,shot.time,(shot.emergency??0)*(1-rig.blackout),1.34,shot.intro??1,
      .38,finalMinute(story),2*Math.tan(camera.fov*Math.PI/360)/this.h,this.small ? 0 : 2])
    output.draw(cmd,this.context.getCurrentTexture().createView(),this.lens)
    d.queue.submit([cmd.finish()])
    if (read) this.pages.submitted()
    if (this.pending++ === 0) this.lastCompletion = performance.now()
    void d.queue.onSubmittedWorkDone().then(()=>{
      this.pending--
      this.lastCompletion = performance.now()
    },this.reportLoss)
  }

  async presented() {
    // Don't start the shift behind an unresponsive first frame. A hidden
    // tab can legitimately suspend its GPU queue until it is visible.
    let guard: number | undefined
    const stalled = new Promise<void>(resolve=>{
      guard = window.setInterval(()=>{
        if (!this.disposed && document.hidden) return
        this.reportLoss()
        resolve()
      },stallLimit)
    })
    try { await Promise.race([this.device.queue.onSubmittedWorkDone(),stalled]) }
    catch { this.reportLoss() }
    finally { clearInterval(guard) }
    if (this.lost) throw Error('Interrupted while entering the facility.')
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.device.removeEventListener('uncapturederror',this.reportLoss)
    this.portraits.dispose()
    this.pages.dispose()
    this.displays.dispose()
    this.output?.dispose()
    this.context.unconfigure()
    this.device.destroy()
  }
}
