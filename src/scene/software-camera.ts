import {Frustum,Matrix4,PerspectiveCamera} from 'three'
import {ACTOR,LETTERS,SKY,type LevelIndex} from '../../shared/level.ts'
import {plates,PRINT} from '../../shared/plates.ts'
import {sheetID} from '../../shared/surface-id.ts'
import {sheets} from '../../shared/library.ts'
import {drawScreenBank,panelState,SCREEN_W,SCREEN_H} from '../../shared/readout.ts'
import {props,isNote,readables} from '../../shared/room-notes.ts'
import {remaining} from '../../shared/story/core.ts'
import type {Bundle,Progress,Quality} from './assets.ts'
import {openScene} from './open-scene.ts'
import {phoneAsset} from './phone-pack.ts'
import {print} from './record-labels.ts'
import {Rig,type Shot} from './set.ts'
import {Visibility} from './visibility.ts'
import type {Options} from './webgpu/camera.ts'
import {pixelsOf} from './software-raster.ts'
import {SoftwareScene,type Group,type Model,type Picture,type Pixels} from './software-scene.ts'

function surface(w:number,h:number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d',{willReadFrequently:true})!
}

// Older WebViews can expose no adapter at all. Use the small edition,
// with its own visibility, live instruments and baked corner lighting.
// All collision, investigation and negotiation still use the same world.
export class SoftwareCamera {
  readonly renderer = 'software'
  readonly limit = 1024
  lost = false
  readonly portraits = {suspend(){}}
  readonly pages = {warm(_now:number){}}
  readonly q: Quality
  readonly options: Options
  readonly level: LevelIndex
  rig: Rig
  w = 0
  h = 0
  private screen: CanvasRenderingContext2D
  private frame!: ImageData
  private worker?: Worker
  private local?: SoftwareScene
  private pending?: Promise<void>
  private finish?: () => void
  private queued?: Shot
  private guard?: number
  private camera = new PerspectiveCamera(69,1,.041,94)
  private clip = new Matrix4()
  private transform = new Matrix4()
  private test = new Frustum()
  private visibility: Visibility
  private panel = surface(2*SCREEN_W,2*SCREEN_H)
  private current = ''
  private previous = -Infinity
  private constructor(canvas:HTMLCanvasElement,q:Quality,options:Options,b:Bundle) {
    const screen=canvas.getContext('2d',{alpha:false})
    if (!screen) throw Error('Unable to present the facility.')
    this.screen=screen
    this.q=q
    this.options=options
    this.level=b.level
    this.rig=new Rig(this.level)
    this.visibility=new Visibility(undefined,b,'software')
    this.resize()
  }

  static async ready(canvas:HTMLCanvasElement,q:Quality,on:Progress,options:Options,archive?:Blob) {
    const b=await openScene(on,undefined,archive??options.phoneURL,'software')
    const camera=new SoftwareCamera(canvas,q,options,b)
    const images:Model['images']=[]
    const items:[number,string][]=[
      [LETTERS,'/site/lettering.webp'],[ACTOR,'/instruments/studio.webp'],[SKY,'/materials/forest.sky.webp']
    ]
    sheets.forEach((name,i)=>{if (b.used.has(sheetID(i))) items.push([sheetID(i),'/materials/'+name+'.color.webp'])})
    plates.forEach((name,i)=>{if (b.used.has(PRINT+i)) items.push([PRINT+i,'/plates/'+name+'.webp'])})
    let n=0
    async function read() {
      const ctx=surface(1,1)
      while (n<items.length) {
        const [id,path]=items[n++]
        const img=await createImageBitmap(phoneAsset(b.phone!,path))
        try {
          const {width:w,height:h}=img
          if (ctx.canvas.width!==w || ctx.canvas.height!==h) {
            ctx.canvas.width=w
            ctx.canvas.height=h
          }
          ctx.clearRect(0,0,w,h)
          ctx.drawImage(img,0,0)
          images[id]=pixelsOf(ctx.getImageData(0,0,w,h))
        } finally {img.close()}
        if (n%8===0) on(.16+.72*n/items.length,'Loading physical surfaces')
      }
    }
    await Promise.all([read(),read()])
    const c=surface(512,512)
    for (const [i,id] of readables.entries()) {
      print(c,id)
      images[2048+i]=pixelsOf(c.getImageData(0,0,512,512))
    }
    await camera.connect({vertices:b.vertices,indices:b.indices,corners:b.corners,images})
    return camera
  }

  resize() {
    const {canvas}=this.screen
    const rect=canvas.getBoundingClientRect()
    const x=rect.width||innerWidth,y=rect.height||innerHeight
    const k=Math.min(this.limit/Math.max(x,y),Math.sqrt(210000/(x*y)))
    const w=Math.max(4,Math.round(x*k)),h=Math.max(4,Math.round(y*k))
    if (w===this.w && h===this.h) return
    this.w=canvas.width=w
    this.h=canvas.height=h
    this.frame=this.screen.createImageData(w,h)
  }

  private screens(shot:Shot) {
    const {story:s,time,tapeTime}=shot
    const key=panelState(s,tapeTime)+'/'+Math.ceil(remaining(s))
    if (key===this.current) return
    this.current=key
    const ctx=this.panel, panels:Pixels[]=[]
    for (const bank of [0,1]) {
      drawScreenBank(ctx,s,time,bank,.5,tapeTime)
      panels.push(pixelsOf(ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height)))
    }
    return panels
  }

  draw(shot:Shot,interactive=false) {
    if (this.lost) return
    this.rig.frame(shot)
    if (this.pending) {
      // Never build a backlog of stale viewpoints. A mandatory draw for
      // entry, pause or inspection replaces any earlier queued viewpoint.
      if (!interactive) this.queued=shot
      return
    }
    const now=performance.now()
    if (interactive && now-this.previous<1000/30) return
    this.paint(shot)
  }

  private paint(shot:Shot) {
    this.previous=performance.now()
    const {frame}=shot
    const {rig,camera,visibility,test,clip}=this
    camera.position.set(frame.x,frame.y,frame.z)
    camera.rotation.set(frame.pitch,-frame.yaw,frame.roll,'YXZ')
    camera.aspect=this.w/this.h
    camera.fov=(shot.fov??(camera.aspect<1.1?80:66))+frame.rush*3.9
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    test.setFromProjectionMatrix(clip)
    rig.visibility(shot,test)
    visibility.begin(rig,test,clip,camera.position,false)
    const groups:Group[][]=[[],[],[],[]]
    for (const kind of [0,3,2,1]) {
      let ranges:number[]
      visibility.rangesFor(kind,(room,pose)=>{
        const matrix=this.transform.multiplyMatrices(clip,pose).elements.slice()
        ranges=[]
        groups[kind].push({matrix,dim:rig.dim.get(room)??1,ranges})
      },(first,count)=>ranges.push(first,count))
    }
    const labels=readables.map(id=>{
      if (!rig.rooms.has(props[id].room)) return 0
      if (shot.inspectedFile===id) return 2
      return !isNote(id) && shot.story.inventory.includes(id) ? 0 : 1
    })
    const picture:Picture={
      width:this.w,height:this.h,data:this.frame.data,panels:this.screens(shot),
      groups,clip:clip.elements,labels,blackout:rig.blackout,circuits:rig.circuits
    }
    if (this.local) {
      this.local.draw(picture)
      this.screen.putImageData(this.frame,0,0)
      return
    }
    this.pending=new Promise(resolve=>{this.finish=resolve})
    this.guard=window.setInterval(()=>{if (!document.hidden) this.failed()},12000)
    try {
      const transfer:Transferable[]=[picture.data.buffer]
      for (const panel of picture.panels??[]) transfer.push(panel.data.buffer)
      this.worker!.postMessage(picture,transfer)
    } catch { this.failed() }
  }

  private async connect(model:Model) {
    const worker=await rasterWorker()
    if (worker) {
      // Wait for the module before transferring ownership. A blocked
      // worker should still leave the original mesh available locally.
      worker.onerror=e=>{e.preventDefault();this.failed()}
      worker.onmessageerror=()=>this.failed()
      worker.onmessage=({data}:MessageEvent<Pick<Picture,'width'|'height'|'data'>>)=>{
        if (this.worker!==worker || this.lost) return
        try {
          if (data.width===this.w && data.height===this.h) {
            this.frame=new ImageData(data.data,this.w,this.h)
            if (!this.queued) this.screen.putImageData(this.frame,0,0)
          }
          const next=this.queued
          this.release()
          if (next) this.paint(next)
        } catch { this.failed() }
      }
      const buffers=new Set<Transferable>([model.vertices.buffer,model.indices.buffer,model.corners.buffer])
      for (const image of model.images) if (image) buffers.add(image.data.buffer)
      try {
        worker.postMessage(model,[...buffers])
        this.worker=worker
        return
      } catch { worker.terminate() }
    }
    this.local=new SoftwareScene(model)
  }

  private release() {
    clearInterval(this.guard)
    this.finish?.()
    this.pending=this.finish=this.queued=undefined
  }

  private failed() {
    if (this.lost || !this.worker) return
    workerFailed=true
    this.lost=true
    this.dispose()
    this.screen.canvas.dispatchEvent(new Event('graphicslost'))
  }

  async presented() {
    while (this.pending) await this.pending
  }

  dispose() {
    this.worker?.terminate()
    this.worker=this.local=undefined
    this.release()
    this.panel.canvas.width=1
  }
}

let workerFailed=false
async function rasterWorker() {
  if (workerFailed) return
  let worker:Worker
  try {
    worker=new Worker(new URL('./software-worker.ts',import.meta.url),{type:'module',name:'Kestrel picture'})
  } catch { return }
  const ready=await new Promise<boolean>(resolve=>{
    const timer=setTimeout(()=>resolve(false),4000)
    worker.onerror=e=>{e.preventDefault();clearTimeout(timer);resolve(false)}
    worker.onmessage=()=>{clearTimeout(timer);resolve(true)}
  })
  if (ready) return worker
  worker.terminate()
}
