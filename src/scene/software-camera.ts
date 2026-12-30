import {DataUtils,Frustum,Matrix4,PerspectiveCamera} from 'three'
import {ACTOR,AMBIENT,DISPLAY,LETTERS,SKY,STRIDE,TAPE,WINDOW,type LevelIndex} from '../../shared/level.ts'
import {plates,PRINT} from '../../shared/plates.ts'
import {isSheet,sheetID,surfaceID} from '../../shared/surface-id.ts'
import {sheets} from '../../shared/library.ts'
import {drawScreenBank,panelState,SCREEN_W,SCREEN_H} from '../../shared/readout.ts'
import {props,isNote} from '../../shared/room-notes.ts'
import {remaining} from '../../shared/story/core.ts'
import type {Bundle,Progress,Quality} from './assets.ts'
import {openScene} from './open-scene.ts'
import {phoneAsset} from './phone-pack.ts'
import {recordMesh,recordStride} from './record-mesh.ts'
import {print} from './record-labels.ts'
import {Rig,type Shot} from './set.ts'
import {Visibility} from './visibility.ts'
import type {Options} from './webgpu/camera.ts'
import {project,Raster,sample,type Sample} from './software-raster.ts'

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
  readonly lost = false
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
  private raster!: Raster
  private camera = new PerspectiveCamera(69,1,.041,94)
  private clip = new Matrix4()
  private transform = new Matrix4()
  private test = new Frustum()
  private visibility: Visibility
  private bytes: Uint8Array
  private points: Float32Array
  private indices: Uint32Array
  private corners: Uint8Array
  private uv: Uint16Array
  private documents = recordMesh()
  private images: (ImageData|undefined)[] = []
  private panel = surface(2*SCREEN_W,2*SCREEN_H)
  private current = ''
  private previous = -Infinity
  private a=sample()
  private b=sample()
  private c=sample()

  private constructor(canvas:HTMLCanvasElement,q:Quality,options:Options,b:Bundle) {
    const screen=canvas.getContext('2d',{alpha:false})
    if (!screen) throw Error('Unable to present the facility.')
    this.screen=screen
    this.q=q
    this.options=options
    this.level=b.level
    this.rig=new Rig(this.level)
    this.visibility=new Visibility(undefined,b)
    this.bytes=b.vertices
    this.points=new Float32Array(b.vertices.buffer,b.vertices.byteOffset,b.vertices.byteLength/4)
    this.uv=new Uint16Array(b.vertices.buffer,b.vertices.byteOffset,b.vertices.byteLength/2)
    this.indices=b.indices
    this.corners=b.corners
    this.resize()
  }

  static async ready(canvas:HTMLCanvasElement,q:Quality,on:Progress,options:Options) {
    const b=await openScene(on,undefined,options.phoneURL,true)
    const camera=new SoftwareCamera(canvas,q,options,b)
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
          camera.images[id]=ctx.getImageData(0,0,w,h)
        } finally {img.close()}
        if (n%8===0) on(.16+.72*n/items.length,'Loading physical surfaces')
      }
    }
    await Promise.all([read(),read()])
    const c=surface(512,512)
    for (const [i,{id}] of camera.documents.pieces.entries()) {
      print(c,id)
      camera.images[2048+i]=c.getImageData(0,0,512,512)
    }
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
    this.raster=new Raster(this.frame)
  }

  private screens(shot:Shot) {
    const {story:s,time,tapeTime}=shot
    const key=panelState(s,tapeTime)+'/'+Math.ceil(remaining(s))
    if (key===this.current) return
    this.current=key
    const ctx=this.panel
    for (const bank of [0,1]) {
      drawScreenBank(ctx,s,time,bank,.5,tapeTime)
      this.images[bank?AMBIENT:DISPLAY]=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height)
    }
    this.images[TAPE]=this.images[AMBIENT]
  }

  private place(out:Sample,id:number,layer:number) {
    const index=id*8,p=this.points,uv=this.uv
    project(out,this.transform.elements,p[index],p[index+1],p[index+2])
    const u=uv[2*index+8],v=uv[2*index+9]
    out.u=isSheet(layer)?DataUtils.fromHalfFloat(u):u/65535
    out.v=isSheet(layer)?DataUtils.fromHalfFloat(v):v/65535
  }

  private faces(first:number,n:number,kind:number,dim:number) {
    const {a,b,c,bytes:v,corners,indices,rig,raster:r}=this
    const fade=(1-.94*rig.blackout)*dim
    r.opacity=kind===1?.12:kind===2?.999:1
    for (let j=first;j<first+n;j+=3) {
      const id=indices[j],o=id*STRIDE,bus=v[o+30],layer=surfaceID(v[o+15],bus)
      this.place(a,id,layer)
      this.place(b,indices[j+1],layer)
      this.place(c,indices[j+2],layer)
      if ((a.w<.041&&b.w<.041&&c.w<.041) ||
          (a.x>a.w&&b.x>b.w&&c.x>c.w) || (a.y>a.w&&b.y>b.w&&c.y>c.w) ||
          (a.x< -a.w&&b.x< -b.w&&c.x< -c.w) || (a.y< -a.w&&b.y< -b.w&&c.y< -c.w)) continue
      r.repeat=isSheet(layer)
      r.image=this.images[layer]
      const power=rig.circuits[bus&31]??1
      if (layer===SKY || layer===ACTOR || layer===DISPLAY || layer===AMBIENT || layer===TAPE) {
        r.red=r.green=r.blue=layer===SKY?212:230*power
      } else if (layer===WINDOW) {
        r.red=110;r.green=153;r.blue=187
      } else {
        const emission=power*v[o+29]/32
        const k=id*4
        r.red=v[o+24]*(fade*(.22+corners[k]/135)+emission)
        r.green=v[o+25]*(fade*(.24+corners[k+1]/135)+emission)
        r.blue=v[o+26]*(fade*(.26+corners[k+2]/135)+emission)
      }
      r.triangle(a,b,c)
    }
  }

  private evidence(shot:Shot) {
    const {a,b,c,raster:r}=this
    const {vertices:v,indices,pieces}=this.documents
    const corner=(out:Sample,i:number)=>{
      const k=indices[i]*recordStride
      project(out,this.clip.elements,v[k],v[k+1],v[k+2])
      out.u=v[k+6]
      out.v=v[k+7]
    }
    r.opacity=1
    r.repeat=false
    for (const [layer,{id,first,count}] of pieces.entries()) {
      const prop=props[id]
      if (!this.rig.rooms.has(prop.room)) continue
      const reading=shot.inspectedFile===id
      if (!reading && !isNote(id) && shot.story.inventory.includes(id)) continue
      for (let j=first;j<first+count;j+=3) {
        const k=indices[j]*recordStride
        if (v[k+12]<0) continue
        corner(a,j);corner(b,j+1);corner(c,j+2)
        if (v[k+12]>.5) {
          r.image=this.images[2048+layer]
          r.red=r.green=r.blue=reading?255:220
        } else {
          r.image=undefined
          r.red=Math.sqrt(v[k+8])*205
          r.green=Math.sqrt(v[k+9])*205
          r.blue=Math.sqrt(v[k+10])*205
        }
        r.triangle(a,b,c)
      }
    }
  }

  draw(shot:Shot,interactive=false) {
    const {frame}=shot
    const {rig,camera,visibility,test,clip}=this
    rig.frame(shot)
    const now=performance.now()
    if (interactive && now-this.previous<1000/30) return
    this.previous=now
    this.screens(shot)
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
    this.raster.clear()
    for (const kind of [0,3,2,1]) {
      if (kind===2) this.evidence(shot)
      let dim=1
      visibility.rangesFor(kind,(room,pose)=>{
        this.transform.multiplyMatrices(clip,pose)
        dim=rig.dim.get(room)??1
      },(first,count)=>this.faces(first,count,kind,dim))
    }
    this.screen.putImageData(this.frame,0,0)
  }
  async presented() {}
  dispose() {
    this.images=[]
    this.panel.canvas.width=1
  }
}
