import {ACTOR,AMBIENT,DISPLAY,SKY,STRIDE,TAPE,WINDOW} from '../../shared/level.ts'
import {isSheet,surfaceID} from '../../shared/surface-id.ts'
import type {Bundle} from './assets.ts'
import {recordMesh,recordStride} from './record-mesh.ts'
import {project,Raster,sample,softwareVertices,type Sample,type pixelsOf} from './software-raster.ts'

export type Pixels = ReturnType<typeof pixelsOf>
export type Model = Pick<Bundle,'vertices'|'indices'|'corners'> & {images:(Pixels|undefined)[]}
export type Group = {matrix:number[],dim:number,ranges:number[]}
export type Picture = {
  width:number, height:number, data:Uint8ClampedArray<ArrayBuffer>
  groups:Group[][], clip:number[], labels:number[], panels?:Pixels[]
  blackout:number, circuits:Float32Array
}

// Only geometry, visible draw ranges, lighting and rendered labels cross
// the worker boundary. The simulation, input and audio stay on the page.
export class SoftwareScene {
  private bytes:Uint8Array
  private indices:Uint32Array
  private corners:Uint8Array
  private images:Model['images']
  private points:Float32Array
  private documents=recordMesh()
  private a=sample()
  private b=sample()
  private c=sample()
  private transform!:number[]
  private clip!:number[]
  private circuits!:Float32Array
  private blackout=0
  private width=0
  private height=0
  private raster!:Raster

  constructor(model:Model) {
    this.bytes=model.vertices
    this.indices=model.indices
    this.corners=model.corners
    this.images=model.images
    this.points=softwareVertices(model.vertices)
  }

  private place(out:Sample,id:number) {
    const index=id*8,p=this.points
    project(out,this.transform,p[index],p[index+1],p[index+2])
    out.u=p[index+4]
    out.v=p[index+5]
  }

  private faces(first:number,n:number,kind:number,dim:number) {
    const {a,b,c,bytes:v,corners,indices,raster:r}=this
    const fade=(1-.94*this.blackout)*dim
    r.opacity=kind===1?.12:kind===2?.999:1
    for (let j=first;j<first+n;j+=3) {
      const id=indices[j],o=id*STRIDE,bus=v[o+30],layer=surfaceID(v[o+15],bus)
      this.place(a,id)
      this.place(b,indices[j+1])
      this.place(c,indices[j+2])
      if ((a.w<.041&&b.w<.041&&c.w<.041) ||
          (a.x>a.w&&b.x>b.w&&c.x>c.w) || (a.y>a.w&&b.y>b.w&&c.y>c.w) ||
          (a.x< -a.w&&b.x< -b.w&&c.x< -c.w) || (a.y< -a.w&&b.y< -b.w&&c.y< -c.w)) continue
      r.repeat=isSheet(layer)
      r.image=this.images[layer]
      const power=this.circuits[bus&31]??1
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

  private evidence(labels:number[]) {
    const {a,b,c,raster:r}=this
    const {vertices:v,indices,pieces}=this.documents
    const corner=(out:Sample,i:number)=>{
      const k=indices[i]*recordStride
      project(out,this.clip,v[k],v[k+1],v[k+2])
      out.u=v[k+6]
      out.v=v[k+7]
    }
    r.opacity=1
    r.repeat=false
    for (const [layer,{first,count}] of pieces.entries()) {
      if (!labels[layer]) continue
      const reading=labels[layer]===2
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

  draw(picture:Picture) {
    const {width,height,panels,groups}=picture
    if (width!==this.width || height!==this.height) {
      this.width=width
      this.height=height
      this.raster=new Raster(picture)
    }
    if (panels) {
      this.images[DISPLAY]=panels[0]
      this.images[TAPE]=this.images[AMBIENT]=panels[1]
    }
    this.clip=picture.clip
    this.circuits=picture.circuits
    this.blackout=picture.blackout
    this.raster.clear(picture.data)
    for (const kind of [0,3,2,1]) {
      if (kind===2) this.evidence(picture.labels)
      for (const {matrix,dim,ranges} of groups[kind]) {
        this.transform=matrix
        for (let i=0;i<ranges.length;i+=2) this.faces(ranges[i],ranges[i+1],kind,dim)
      }
    }
    this.raster.finish()
  }
}
